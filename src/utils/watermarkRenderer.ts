import {
  CoordFormat,
  DateTimeConfig,
  GpsData,
  WatermarkConfig,
} from '../types/camera';
import { formatCoordinates, formatDisplayDateTime } from './formatters';

export interface RenderWatermarkParams {
  source: HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;
  sourceWidth: number;
  sourceHeight: number;
  cropX?: number;
  cropY?: number;
  cropWidth?: number;
  cropHeight?: number;
  mirror?: boolean;
  gps: GpsData;
  coordFormat: CoordFormat;
  dateTimeConfig: DateTimeConfig;
  watermarkConfig: WatermarkConfig;
  referenceDate?: Date;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  if (!text.trim() || maxLines <= 0) return [];
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (lines.length === maxLines - 1) {
        // On the final allowed line, append ellipsis if truncated
        let truncated = current ? `${current} ${word}` : word;
        while (
          truncated.length > 3 &&
          ctx.measureText(`${truncated}…`).width > maxWidth
        ) {
          truncated = truncated.slice(0, -1).trimEnd();
        }
        lines.push(`${truncated}…`);
        current = '';
        break;
      }
      if (current) lines.push(current);
      current = word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function drawMiniCompassMapBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  gps: GpsData
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, size * 0.18);
  ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
  ctx.lineWidth = Math.max(1, size * 0.025);
  ctx.stroke();

  // Clip inside badge for coordinate grid lines
  ctx.clip();

  // Subtle lat/lng grid lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = Math.max(1, size * 0.015);
  for (let i = 1; i <= 3; i++) {
    const offset = (size / 4) * i;
    ctx.beginPath();
    ctx.moveTo(x + offset, y);
    ctx.lineTo(x + offset, y + size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x, y + offset);
    ctx.lineTo(x + size, y + offset);
    ctx.stroke();
  }

  // Concentric radar circle
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.28, 0, Math.PI * 2);
  ctx.stroke();

  // Pin marker in center
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.03, size * 0.09, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0B0C0E';
  ctx.beginPath();
  ctx.arc(cx, cy - size * 0.03, size * 0.035, 0, Math.PI * 2);
  ctx.fill();

  // Cardinal label N/U
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.font = `700 ${Math.round(size * 0.14)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(gps.heading !== null ? `${Math.round(gps.heading)}°` : 'GPS', cx, y + size * 0.08);

  ctx.restore();
}

export function renderPhotoToDataUrl(params: RenderWatermarkParams): {
  dataUrl: string;
  width: number;
  height: number;
} {
  const {
    source,
    sourceWidth,
    sourceHeight,
    cropX = 0,
    cropY = 0,
    cropWidth = sourceWidth,
    cropHeight = sourceHeight,
    mirror = false,
    gps,
    coordFormat,
    dateTimeConfig,
    watermarkConfig,
    referenceDate = new Date(),
  } = params;

  const rawW = Math.max(1, Math.round(cropWidth));
  const rawH = Math.max(1, Math.round(cropHeight));
  const longEdge = Math.max(rawW, rawH);
  const minLongEdge = 1600;
  const scaleOut = longEdge < minLongEdge ? minLongEdge / longEdge : 1;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(rawW * scaleOut);
  canvas.height = Math.round(rawH * scaleOut);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Draw base frame
  ctx.save();
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(
    source,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    0,
    0,
    canvas.width,
    canvas.height
  );
  ctx.restore();

  if (!watermarkConfig.enabled) {
    return {
      dataUrl: canvas.toDataURL('image/jpeg', 0.92),
      width: canvas.width,
      height: canvas.height,
    };
  }

  const minDim = Math.min(canvas.width, canvas.height);
  const isPortrait = canvas.height > canvas.width;
  const scaleFactor =
    watermarkConfig.scale === 'small'
      ? 1.21
      : watermarkConfig.scale === 'large'
        ? 1.86
        : 1.52;

  // Balance scale slightly on narrow portrait frames while keeping full presence on landscape
  const u = (minDim / 1000) * scaleFactor * (isPortrait ? 0.94 : 1);
  const margin = Math.round((isPortrait ? 20 : 24) * u);
  const bottomLift = Math.round(canvas.height * 0.075);
  const formattedTime = formatDisplayDateTime(dateTimeConfig, referenceDate);
  const coordText = formatCoordinates(gps.latitude, gps.longitude, coordFormat);
  const altText =
    gps.altitude !== null ? `MDPL ${Math.round(gps.altitude)}m` : null;
  const activityText =
    watermarkConfig.showActivityNote !== false
      ? (watermarkConfig.activityNote ?? '').trim()
      : '';
  const activityLabel = activityText ? `Kegiatan: ${activityText}` : '';

  if (watermarkConfig.style === 'strip') {
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';
    const padX = Math.round((isPortrait ? 20 : 24) * u);
    const padY = Math.round(14 * u);
    const badgeSize = Math.round((isPortrait ? 58 : 62) * u);
    const badgeGap = Math.round(14 * u);
    const leftTextX =
      watermarkConfig.showCompassBadge ? padX + badgeSize + badgeGap : padX;

    if (isPortrait) {
      // Portrait Strip: Full-width stacked header + clean footer row so nothing ever collides
      const topMaxW = Math.max(140, canvas.width - leftTextX - padX);
      const fullInnerW = Math.max(180, canvas.width - padX * 2);

      ctx.font = `600 ${Math.round(23 * u)}px "Outfit", sans-serif`;
      const titleLines = wrapTextLines(
        ctx,
        gps.locationName || 'Lokasi Lapangan',
        topMaxW,
        2
      );

      ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      const activityLines = activityLabel
        ? wrapTextLines(ctx, activityLabel, topMaxW, 2)
        : [];

      ctx.font = `400 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      const addrLines =
        watermarkConfig.showAddress && gps.address
          ? wrapTextLines(ctx, gps.address, topMaxW, 3)
          : [];

      const coordMetaText = watermarkConfig.showCoordinates
        ? [coordText, watermarkConfig.showAltitude && altText ? altText : null]
            .filter(Boolean)
            .join(' · ')
        : '';

      ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      const coordW = coordMetaText ? ctx.measureText(coordMetaText).width : 0;

      const dateCombined = watermarkConfig.showDateTime
        ? formattedTime.combined
        : '';
      ctx.font = `600 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      const dateW = dateCombined ? ctx.measureText(dateCombined).width : 0;

      const noteText = watermarkConfig.customNote.trim();
      const canShareFooterRow =
        Boolean(coordMetaText && dateCombined) &&
        coordW + dateW + Math.round(20 * u) <= fullInnerW;

      ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      const coordLines = coordMetaText
        ? wrapTextLines(ctx, coordMetaText, canShareFooterRow ? coordW + 4 : fullInnerW, 2)
        : [];

      ctx.font = `600 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      const dateLines = dateCombined
        ? wrapTextLines(ctx, dateCombined, canShareFooterRow ? dateW + 4 : fullInnerW, 2)
        : [];

      ctx.font = `500 ${Math.round(15 * u)}px "DM Sans", sans-serif`;
      const noteLines = noteText ? wrapTextLines(ctx, noteText, fullInnerW, 1) : [];

      const titleH = titleLines.length * Math.round(29 * u);
      const actH = activityLines.length * Math.round(22 * u);
      const addrH = addrLines.length * Math.round(21 * u);
      const topContentH = Math.max(
        watermarkConfig.showCompassBadge ? badgeSize : 0,
        titleH +
          (actH > 0 ? actH + Math.round(2 * u) : 0) +
          (addrH > 0 ? addrH + Math.round(2 * u) : 0)
      );

      const footerRowsH = canShareFooterRow
        ? Math.round(24 * u) + (noteLines.length > 0 ? Math.round(22 * u) : 0)
        : coordLines.length * Math.round(22 * u) +
          dateLines.length * Math.round(22 * u) +
          noteLines.length * Math.round(21 * u);

      const hasFooter = footerRowsH > 0;
      const barHeight =
        padY * 2 + topContentH + (hasFooter ? Math.round(12 * u) + footerRowsH : 0);
      const barY = isTop ? 0 : Math.max(0, canvas.height - barHeight - bottomLift);

      ctx.save();
      ctx.fillStyle = `rgba(10, 12, 16, ${Math.min(0.95, watermarkConfig.opacity + 0.08)})`;
      ctx.fillRect(0, barY, canvas.width, barHeight);

      ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
      if (isTop) {
        ctx.fillRect(0, barY + barHeight - 2 * u, canvas.width, Math.max(1.5, 2 * u));
      } else {
        ctx.fillRect(0, barY, canvas.width, Math.max(1.5, 2 * u));
        ctx.fillRect(0, barY + barHeight - 2 * u, canvas.width, Math.max(1.5, 2 * u));
      }

      if (watermarkConfig.showCompassBadge) {
        drawMiniCompassMapBadge(
          ctx,
          padX,
          barY + padY + Math.max(0, (topContentH - badgeSize) / 2),
          badgeSize,
          gps
        );
      }

      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = Math.round(4 * u);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.round(1 * u);

      let curY = barY + padY;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 ${Math.round(23 * u)}px "Outfit", sans-serif`;
      for (const line of titleLines) {
        ctx.fillText(line, leftTextX, curY);
        curY += Math.round(29 * u);
      }

      if (activityLines.length > 0) {
        curY += Math.round(2 * u);
        ctx.fillStyle = '#FCD34D';
        ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
        for (const line of activityLines) {
          ctx.fillText(line, leftTextX, curY);
          curY += Math.round(22 * u);
        }
      }

      if (addrLines.length > 0) {
        curY += Math.round(2 * u);
        ctx.fillStyle = 'rgba(244, 244, 245, 0.9)';
        ctx.font = `400 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
        for (const line of addrLines) {
          ctx.fillText(line, leftTextX, curY);
          curY += Math.round(21 * u);
        }
      }

      if (hasFooter) {
        let footerY = barY + padY + topContentH + Math.round(10 * u);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.fillRect(padX, footerY - Math.round(5 * u), fullInnerW, Math.max(1, u));

        if (canShareFooterRow) {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#FCD34D';
          ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
          ctx.fillText(coordLines[0] || coordMetaText, padX, footerY);

          ctx.textAlign = 'right';
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `600 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
          ctx.fillText(dateLines[0] || dateCombined, canvas.width - padX, footerY);
          footerY += Math.round(24 * u);

          if (noteLines.length > 0) {
            ctx.textAlign = 'left';
            ctx.fillStyle = 'rgba(252, 211, 77, 0.94)';
            ctx.font = `500 ${Math.round(15 * u)}px "DM Sans", sans-serif`;
            ctx.fillText(noteLines[0], padX, footerY);
          }
        } else {
          ctx.textAlign = 'left';
          if (coordLines.length > 0) {
            ctx.fillStyle = '#FCD34D';
            ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
            for (const cl of coordLines) {
              ctx.fillText(cl, padX, footerY);
              footerY += Math.round(22 * u);
            }
          }
          if (dateLines.length > 0) {
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `600 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
            for (const dl of dateLines) {
              ctx.fillText(dl, padX, footerY);
              footerY += Math.round(22 * u);
            }
          }
          if (noteLines.length > 0) {
            ctx.fillStyle = 'rgba(252, 211, 77, 0.94)';
            ctx.font = `500 ${Math.round(15 * u)}px "DM Sans", sans-serif`;
            ctx.fillText(noteLines[0], padX, footerY);
          }
        }
      }

      ctx.restore();
    } else {
      // Landscape Strip: Sleek 2-column horizontal bar with explicit column collision prevention
      const rightX = canvas.width - padX;
      ctx.font = `600 ${Math.round(21 * u)}px "JetBrains Mono", monospace`;
      const timeW = watermarkConfig.showDateTime
        ? ctx.measureText(formattedTime.timeLine).width
        : 0;
      ctx.font = `500 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
      const dateW = watermarkConfig.showDateTime
        ? ctx.measureText(formattedTime.dateLine).width
        : 0;
      ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      const noteText = watermarkConfig.customNote.trim();
      const noteW = noteText ? Math.min(Math.round(320 * u), ctx.measureText(noteText).width) : 0;

      const rightColW = Math.max(timeW, dateW, noteW);
      const colGap = rightColW > 0 ? Math.round(28 * u) : 0;
      const maxLeftW = Math.max(200, rightX - rightColW - colGap - leftTextX);

      ctx.font = `600 ${Math.round(24 * u)}px "Outfit", sans-serif`;
      const titleLines = wrapTextLines(
        ctx,
        gps.locationName || 'Lokasi Lapangan',
        maxLeftW,
        1
      );

      ctx.font = `500 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
      const activityLines = activityLabel
        ? wrapTextLines(ctx, activityLabel, maxLeftW, 2)
        : [];

      ctx.font = `400 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
      const addrLines =
        watermarkConfig.showAddress && gps.address
          ? wrapTextLines(ctx, gps.address, maxLeftW, 3)
          : [];

      const coordMetaParts = [
        coordText,
        watermarkConfig.showAltitude && altText ? altText : null,
      ].filter(Boolean);
      ctx.font = `500 ${Math.round(17 * u)}px "JetBrains Mono", monospace`;
      const coordLines = watermarkConfig.showCoordinates
        ? wrapTextLines(ctx, coordMetaParts.join('  ·  '), maxLeftW, 1)
        : [];

      const leftBlockH =
        Math.round(30 * u) +
        (activityLines.length > 0 ? activityLines.length * Math.round(22 * u) + Math.round(2 * u) : 0) +
        (addrLines.length > 0 ? addrLines.length * Math.round(22 * u) + Math.round(2 * u) : 0) +
        (coordLines.length > 0 ? Math.round(22 * u) : 0);

      const rightBlockH =
        (watermarkConfig.showDateTime ? Math.round(52 * u) : 0) +
        (noteText ? Math.round(22 * u) : 0);

      const barHeight =
        padY * 2 +
        Math.max(
          watermarkConfig.showCompassBadge ? badgeSize : 0,
          leftBlockH,
          rightBlockH
        );
      const barY = isTop ? 0 : Math.max(0, canvas.height - barHeight - bottomLift);

      ctx.save();
      ctx.fillStyle = `rgba(10, 12, 16, ${Math.min(0.95, watermarkConfig.opacity + 0.08)})`;
      ctx.fillRect(0, barY, canvas.width, barHeight);

      ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
      if (isTop) {
        ctx.fillRect(0, barY + barHeight - 2 * u, canvas.width, Math.max(1.5, 2 * u));
      } else {
        ctx.fillRect(0, barY, canvas.width, Math.max(1.5, 2 * u));
        ctx.fillRect(0, barY + barHeight - 2 * u, canvas.width, Math.max(1.5, 2 * u));
      }

      if (watermarkConfig.showCompassBadge) {
        drawMiniCompassMapBadge(
          ctx,
          padX,
          barY + (barHeight - badgeSize) / 2,
          badgeSize,
          gps
        );
      }

      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = Math.round(4 * u);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.round(1 * u);
      let curY = barY + padY;

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 ${Math.round(24 * u)}px "Outfit", sans-serif`;
      ctx.fillText(titleLines[0] || 'Lokasi Lapangan', leftTextX, curY);
      curY += Math.round(30 * u);

      if (activityLines.length > 0) {
        ctx.fillStyle = '#FCD34D';
        ctx.font = `500 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
        for (const line of activityLines) {
          ctx.fillText(line, leftTextX, curY);
          curY += Math.round(22 * u);
        }
        curY += Math.round(2 * u);
      }

      if (addrLines.length > 0) {
        ctx.fillStyle = 'rgba(244, 244, 245, 0.88)';
        ctx.font = `400 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
        for (const line of addrLines) {
          ctx.fillText(line, leftTextX, curY);
          curY += Math.round(22 * u);
        }
        curY += Math.round(2 * u);
      }

      if (coordLines.length > 0) {
        ctx.fillStyle = '#FCD34D';
        ctx.font = `500 ${Math.round(17 * u)}px "JetBrains Mono", monospace`;
        ctx.fillText(coordLines[0], leftTextX, curY);
      }

      // Right block: Date/time & custom note
      ctx.textAlign = 'right';
      let rightY = barY + Math.max(padY, (barHeight - rightBlockH) / 2);

      if (watermarkConfig.showDateTime) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `600 ${Math.round(21 * u)}px "JetBrains Mono", monospace`;
        ctx.fillText(formattedTime.timeLine, rightX, rightY);
        rightY += Math.round(27 * u);

        ctx.fillStyle = 'rgba(244, 244, 245, 0.86)';
        ctx.font = `500 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
        ctx.fillText(formattedTime.dateLine, rightX, rightY);
        rightY += Math.round(25 * u);
      }

      if (noteText) {
        ctx.fillStyle = 'rgba(252, 211, 77, 0.94)';
        ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
        const wrappedNote = wrapTextLines(ctx, noteText, rightColW || 300, 1);
        ctx.fillText(wrappedNote[0] || noteText, rightX, rightY);
      }

      ctx.restore();
    }
  } else if (watermarkConfig.style === 'minimal') {
    ctx.save();
    const isRight =
      watermarkConfig.position === 'bottom-right' ||
      watermarkConfig.position === 'top-right';
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';

    ctx.textAlign = isRight ? 'right' : 'left';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = Math.round(8 * u);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(2 * u);

    const padX = Math.round(16 * u);
    const padY = Math.round(12 * u);
    const landscapeMaxW = Math.round(canvas.width * 0.56) - padX * 2;
    const maxContentW = isPortrait
      ? Math.max(160, canvas.width - margin * 2 - padX * 2)
      : Math.min(Math.round(640 * u), landscapeMaxW, canvas.width - margin * 2 - padX * 2);

    const lines: Array<{ text: string; font: string; color: string; lineH: number }> = [];

    if (watermarkConfig.showDateTime) {
      const dtFont = `700 ${Math.round(23 * u)}px "JetBrains Mono", monospace`;
      ctx.font = dtFont;
      const dtLines = wrapTextLines(ctx, formattedTime.combined, maxContentW, 2);
      for (const l of dtLines) {
        lines.push({
          text: l,
          font: dtFont,
          color: '#FCD34D',
          lineH: Math.round(29 * u),
        });
      }
    }
    const titleFont = `600 ${Math.round(22 * u)}px "Outfit", sans-serif`;
    ctx.font = titleFont;
    const minTitleLines = wrapTextLines(
      ctx,
      gps.locationName || 'Lokasi Lapangan',
      maxContentW,
      isPortrait ? 2 : 1
    );
    for (const tl of minTitleLines) {
      lines.push({
        text: tl,
        font: titleFont,
        color: '#FFFFFF',
        lineH: Math.round(28 * u),
      });
    }
    if (activityLabel) {
      const actFont = `500 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
      ctx.font = actFont;
      const actLines = wrapTextLines(ctx, activityLabel, maxContentW, 2);
      for (const al of actLines) {
        lines.push({
          text: al,
          font: actFont,
          color: '#FCD34D',
          lineH: Math.round(23 * u),
        });
      }
    }
    if (watermarkConfig.showAddress && gps.address) {
      const addrFont = `400 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
      ctx.font = addrFont;
      const minimalAddrLines = wrapTextLines(
        ctx,
        gps.address,
        maxContentW,
        isPortrait ? 4 : 3
      );
      for (const addrLine of minimalAddrLines) {
        lines.push({
          text: addrLine,
          font: addrFont,
          color: 'rgba(255, 255, 255, 0.94)',
          lineH: Math.round(23 * u),
        });
      }
    }
    if (watermarkConfig.showCoordinates) {
      const coordLine = [
        coordText,
        watermarkConfig.showAltitude && altText ? altText : null,
      ]
        .filter(Boolean)
        .join(' · ');
      const coordFont = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      ctx.font = coordFont;
      const coordLines = wrapTextLines(ctx, coordLine, maxContentW, 2);
      for (const cl of coordLines) {
        lines.push({
          text: cl,
          font: coordFont,
          color: 'rgba(255, 255, 255, 0.9)',
          lineH: Math.round(22 * u),
        });
      }
    }
    if (watermarkConfig.customNote.trim()) {
      lines.push({
        text: watermarkConfig.customNote.trim(),
        font: `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`,
        color: '#FDE68A',
        lineH: Math.round(22 * u),
      });
    }

    let maxLineW = 0;
    for (const line of lines) {
      ctx.font = line.font;
      const w = ctx.measureText(line.text).width;
      if (w > maxLineW) maxLineW = w;
    }

    const boxW = Math.min(canvas.width - margin * 2, Math.ceil(maxLineW) + padX * 2);
    const totalTextH = lines.reduce((acc, item) => acc + item.lineH, 0);
    const boxH = totalTextH + padY * 2;
    const boxX = isRight ? canvas.width - margin - boxW : margin;
    const boxY = isTop
      ? margin
      : Math.max(margin, canvas.height - margin - bottomLift - boxH);

    // Semi-transparent dark backdrop so text stays crisp on any background
    ctx.save();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, Math.round(12 * u));
    ctx.fillStyle = `rgba(11, 12, 16, ${watermarkConfig.opacity})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.stroke();
    ctx.restore();

    const anchorX = isRight ? boxX + boxW - padX : boxX + padX;
    let curY = boxY + padY;

    for (const line of lines) {
      ctx.font = line.font;
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, anchorX, curY);
      curY += line.lineH;
    }

    ctx.restore();
  } else {
    // Default: 'card' (Kartu Lapangan)
    ctx.save();
    const pad = Math.round((isPortrait ? 16 : 18) * u);
    const badgeSize = watermarkConfig.showCompassBadge
      ? Math.round((isPortrait ? 60 : 68) * u)
      : 0;
    const badgeGap = watermarkConfig.showCompassBadge ? Math.round(14 * u) : 0;
    const maxCardW = isPortrait
      ? Math.min(Math.round(760 * u), canvas.width - margin * 2)
      : Math.min(
          Math.round(700 * u),
          Math.round(canvas.width * 0.56),
          canvas.width - margin * 2
        );
    const textMaxW = Math.max(140, maxCardW - pad * 2 - badgeSize - badgeGap);

    ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
    const activityLines = activityLabel
      ? wrapTextLines(ctx, activityLabel, textMaxW, 2)
      : [];

    ctx.font = `400 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
    const addressLines =
      watermarkConfig.showAddress && gps.address
        ? wrapTextLines(ctx, gps.address, textMaxW, isPortrait ? 4 : 3)
        : [];

    ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
    const coordParts = [
      coordText,
      watermarkConfig.showAltitude && altText ? altText : null,
    ]
      .filter(Boolean)
      .join(' · ');
    const coordLines = watermarkConfig.showCoordinates
      ? wrapTextLines(ctx, coordParts, textMaxW, 2)
      : [];

    ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
    const dateLines = watermarkConfig.showDateTime
      ? wrapTextLines(ctx, formattedTime.combined, textMaxW, 2)
      : [];

    ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
    const noteLines = watermarkConfig.customNote.trim()
      ? wrapTextLines(ctx, watermarkConfig.customNote.trim(), textMaxW, 1)
      : [];

    const titleH = Math.round(30 * u);
    const actH = activityLines.length * Math.round(22 * u);
    const addrH = addressLines.length * Math.round(22 * u);
    const coordH = coordLines.length * Math.round(22 * u);
    const dateH = dateLines.length * Math.round(22 * u);
    const noteH = noteLines.length > 0 ? Math.round(22 * u) : 0;

    const textBlockH =
      titleH +
      (actH > 0 ? actH + Math.round(4 * u) : 0) +
      (addrH > 0 ? addrH + Math.round(4 * u) : 0) +
      (coordH > 0 ? coordH + Math.round(4 * u) : 0) +
      (dateH > 0 ? dateH + Math.round(4 * u) : 0) +
      (noteH > 0 ? noteH + Math.round(2 * u) : 0);

    const cardH = Math.max(badgeSize, textBlockH) + pad * 2;
    const cardW = maxCardW;

    const isRight =
      watermarkConfig.position === 'bottom-right' ||
      watermarkConfig.position === 'top-right';
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';

    const cardX = isRight ? canvas.width - margin - cardW : margin;
    const cardY = isTop
      ? margin
      : Math.max(margin, canvas.height - margin - bottomLift - cardH);

    // Card background
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, Math.round(14 * u));
    ctx.fillStyle = `rgba(11, 12, 16, ${watermarkConfig.opacity})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.stroke();

    if (watermarkConfig.showCompassBadge) {
      drawMiniCompassMapBadge(
        ctx,
        cardX + pad,
        cardY + (cardH - badgeSize) / 2,
        badgeSize,
        gps
      );
    }

    const textX = cardX + pad + badgeSize + badgeGap;
    let curY = cardY + pad;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = Math.round(4 * u);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(1 * u);

    // Location Title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(22 * u)}px "Outfit", sans-serif`;
    const titleLines = wrapTextLines(
      ctx,
      gps.locationName || 'Lokasi Lapangan',
      textMaxW,
      1
    );
    ctx.fillText(titleLines[0] || 'Lokasi Lapangan', textX, curY);
    curY += titleH;

    // Activity Description
    if (activityLines.length > 0) {
      ctx.fillStyle = '#FCD34D';
      ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      for (const line of activityLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(22 * u);
      }
      curY += Math.round(4 * u);
    }

    // Address lines
    if (addressLines.length > 0) {
      ctx.fillStyle = 'rgba(244, 244, 245, 0.9)';
      ctx.font = `400 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      for (const line of addressLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(22 * u);
      }
      curY += Math.round(4 * u);
    }

    // Coordinates & Altitude
    if (coordLines.length > 0) {
      ctx.fillStyle = '#FCD34D';
      ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      for (const line of coordLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(22 * u);
      }
      curY += Math.round(4 * u);
    }

    // Date & Time
    if (dateLines.length > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      for (const line of dateLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(22 * u);
      }
      curY += Math.round(2 * u);
    }

    // Custom Note
    if (noteLines.length > 0) {
      ctx.fillStyle = 'rgba(252, 211, 77, 0.92)';
      ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      ctx.fillText(noteLines[0], textX, curY);
    }

    ctx.restore();
  }

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.92),
    width: canvas.width,
    height: canvas.height,
  };
}

export function renderDataUrlWithWatermark(
  rawDataUrl: string,
  gps: GpsData,
  coordFormat: CoordFormat,
  dateTimeConfig: DateTimeConfig,
  watermarkConfig: WatermarkConfig,
  referenceDate: Date
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const result = renderPhotoToDataUrl({
          source: img,
          sourceWidth: img.naturalWidth,
          sourceHeight: img.naturalHeight,
          gps,
          coordFormat,
          dateTimeConfig,
          watermarkConfig,
          referenceDate,
        });
        resolve(result);
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error('Gagal memuat gambar'));
    img.src = rawDataUrl;
  });
}
