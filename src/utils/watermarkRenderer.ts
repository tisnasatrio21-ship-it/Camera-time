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
  if (!text.trim()) return [];
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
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

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(cropWidth);
  canvas.height = Math.round(cropHeight);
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
  const scaleFactor =
    watermarkConfig.scale === 'small'
      ? 0.85
      : watermarkConfig.scale === 'large'
        ? 1.22
        : 1.0;

  const u = (minDim / 1000) * scaleFactor;
  const margin = Math.round(28 * u);
  const formattedTime = formatDisplayDateTime(dateTimeConfig, referenceDate);
  const coordText = formatCoordinates(gps.latitude, gps.longitude, coordFormat);
  const altText =
    gps.altitude !== null ? `MDPL ${Math.round(gps.altitude)}m` : null;

  if (watermarkConfig.style === 'strip') {
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';
    const barHeight = Math.round(
      (watermarkConfig.showAddress || watermarkConfig.customNote ? 116 : 86) * u
    );
    const barY = isTop ? 0 : canvas.height - barHeight;

    ctx.save();
    ctx.fillStyle = `rgba(10, 12, 16, ${Math.min(0.95, watermarkConfig.opacity + 0.08)})`;
    ctx.fillRect(0, barY, canvas.width, barHeight);

    // Subtle hairline separator
    ctx.fillStyle = 'rgba(245, 158, 11, 0.5)';
    ctx.fillRect(0, isTop ? barY + barHeight - 2 * u : barY, canvas.width, Math.max(1.5, 2 * u));

    const padX = Math.round(28 * u);
    const leftTextX =
      watermarkConfig.showCompassBadge ? padX + Math.round(74 * u) : padX;

    if (watermarkConfig.showCompassBadge) {
      const badgeSize = Math.round(58 * u);
      drawMiniCompassMapBadge(
        ctx,
        padX,
        barY + (barHeight - badgeSize) / 2,
        badgeSize,
        gps
      );
    }

    // Left block: Location name + address + coords
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    let curY = barY + Math.round(18 * u);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(24 * u)}px "Outfit", sans-serif`;
    ctx.fillText(gps.locationName || 'Lokasi Lapangan', leftTextX, curY);
    curY += Math.round(30 * u);

    if (watermarkConfig.showAddress && gps.address) {
      ctx.fillStyle = 'rgba(244, 244, 245, 0.78)';
      ctx.font = `400 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      const maxAddrW = canvas.width * 0.56 - leftTextX;
      const addrLines = wrapTextLines(ctx, gps.address, Math.max(180, maxAddrW), 1);
      if (addrLines[0]) {
        ctx.fillText(addrLines[0], leftTextX, curY);
        curY += Math.round(22 * u);
      }
    }

    if (watermarkConfig.showCoordinates) {
      ctx.fillStyle = '#FCD34D';
      ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      const metaParts = [
        coordText,
        watermarkConfig.showAltitude && altText ? altText : null,
      ].filter(Boolean);
      ctx.fillText(metaParts.join('  ·  '), leftTextX, curY);
    }

    // Right block: Date/time & custom note
    ctx.textAlign = 'right';
    const rightX = canvas.width - padX;
    let rightY = barY + Math.round(20 * u);

    if (watermarkConfig.showDateTime) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 ${Math.round(20 * u)}px "JetBrains Mono", monospace`;
      ctx.fillText(formattedTime.timeLine, rightX, rightY);
      rightY += Math.round(26 * u);

      ctx.fillStyle = 'rgba(244, 244, 245, 0.8)';
      ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      ctx.fillText(formattedTime.dateLine, rightX, rightY);
      rightY += Math.round(24 * u);
    }

    if (watermarkConfig.customNote.trim()) {
      ctx.fillStyle = 'rgba(252, 211, 77, 0.92)';
      ctx.font = `500 ${Math.round(15 * u)}px "DM Sans", sans-serif`;
      ctx.fillText(watermarkConfig.customNote.trim(), rightX, rightY);
    }

    ctx.restore();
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

    const lines: Array<{ text: string; font: string; color: string; lineH: number }> = [];

    if (watermarkConfig.showDateTime) {
      lines.push({
        text: formattedTime.combined,
        font: `700 ${Math.round(24 * u)}px "JetBrains Mono", monospace`,
        color: '#FBBF24',
        lineH: Math.round(30 * u),
      });
    }
    lines.push({
      text: gps.locationName || 'Lokasi Lapangan',
      font: `600 ${Math.round(21 * u)}px "Outfit", sans-serif`,
      color: '#FFFFFF',
      lineH: Math.round(26 * u),
    });
    if (watermarkConfig.showAddress && gps.address) {
      lines.push({
        text: gps.address,
        font: `400 ${Math.round(16 * u)}px "DM Sans", sans-serif`,
        color: 'rgba(255, 255, 255, 0.9)',
        lineH: Math.round(22 * u),
      });
    }
    if (watermarkConfig.showCoordinates) {
      const coordLine = [
        coordText,
        watermarkConfig.showAltitude && altText ? altText : null,
      ]
        .filter(Boolean)
        .join(' · ');
      lines.push({
        text: coordLine,
        font: `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`,
        color: 'rgba(255, 255, 255, 0.86)',
        lineH: Math.round(22 * u),
      });
    }
    if (watermarkConfig.customNote.trim()) {
      lines.push({
        text: watermarkConfig.customNote.trim(),
        font: `500 ${Math.round(15 * u)}px "DM Sans", sans-serif`,
        color: '#FDE68A',
        lineH: Math.round(21 * u),
      });
    }

    const totalH = lines.reduce((acc, item) => acc + item.lineH, 0);
    const anchorX = isRight ? canvas.width - margin : margin;
    let curY = isTop ? margin : canvas.height - margin - totalH;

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
    const pad = Math.round(18 * u);
    const badgeSize = watermarkConfig.showCompassBadge ? Math.round(68 * u) : 0;
    const badgeGap = watermarkConfig.showCompassBadge ? Math.round(16 * u) : 0;
    const maxCardW = Math.min(Math.round(560 * u), canvas.width - margin * 2);
    const textMaxW = maxCardW - pad * 2 - badgeSize - badgeGap;

    ctx.font = `400 ${Math.round(15 * u)}px "DM Sans", sans-serif`;
    const addressLines =
      watermarkConfig.showAddress && gps.address
        ? wrapTextLines(ctx, gps.address, textMaxW, 2)
        : [];

    ctx.font = `500 ${Math.round(15 * u)}px "DM Sans", sans-serif`;
    const noteLines = watermarkConfig.customNote.trim()
      ? wrapTextLines(ctx, watermarkConfig.customNote.trim(), textMaxW, 1)
      : [];

    const titleH = Math.round(28 * u);
    const addrH = addressLines.length * Math.round(20 * u);
    const coordH = watermarkConfig.showCoordinates ? Math.round(22 * u) : 0;
    const dateH = watermarkConfig.showDateTime ? Math.round(22 * u) : 0;
    const noteH = noteLines.length > 0 ? Math.round(22 * u) : 0;

    const textBlockH =
      titleH +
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
    const cardY = isTop ? margin : canvas.height - margin - cardH;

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

    // Location Title
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `600 ${Math.round(21 * u)}px "Outfit", sans-serif`;
    ctx.fillText(gps.locationName || 'Lokasi Lapangan', textX, curY);
    curY += titleH;

    // Address lines
    if (addressLines.length > 0) {
      ctx.fillStyle = 'rgba(244, 244, 245, 0.78)';
      ctx.font = `400 ${Math.round(15 * u)}px "DM Sans", sans-serif`;
      for (const line of addressLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(20 * u);
      }
      curY += Math.round(4 * u);
    }

    // Coordinates & Altitude
    if (watermarkConfig.showCoordinates) {
      ctx.fillStyle = '#FCD34D';
      ctx.font = `500 ${Math.round(15 * u)}px "JetBrains Mono", monospace`;
      const parts = [
        coordText,
        watermarkConfig.showAltitude && altText ? altText : null,
      ].filter(Boolean);
      ctx.fillText(parts.join(' · '), textX, curY);
      curY += Math.round(22 * u) + Math.round(4 * u);
    }

    // Date & Time
    if (watermarkConfig.showDateTime) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.font = `500 ${Math.round(15 * u)}px "JetBrains Mono", monospace`;
      ctx.fillText(formattedTime.combined, textX, curY);
      curY += Math.round(22 * u) + Math.round(2 * u);
    }

    // Custom Note
    if (noteLines.length > 0) {
      ctx.fillStyle = 'rgba(252, 211, 77, 0.85)';
      ctx.font = `500 ${Math.round(14 * u)}px "DM Sans", sans-serif`;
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
