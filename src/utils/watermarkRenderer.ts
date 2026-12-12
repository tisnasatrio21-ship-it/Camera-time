import {
  CoordFormat,
  DateTimeConfig,
  GpsData,
  StaticMapType,
  WatermarkConfig,
} from '../types/camera';
import { formatDisplayDateTime, formatGpsMapLatLong } from './formatters';
import {
  getCachedGoogleStaticMap,
  loadGoogleStaticMap,
} from './googleStaticMap';

export const WATERMARK_LOGO_URL = '/assets/aistudio/logo_oke_f42fd7a0.jpg';

let cachedLogoImage: HTMLImageElement | null = null;
let logoLoadPromise: Promise<HTMLImageElement | null> | null = null;

export function ensureWatermarkLogoLoaded(): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  if (cachedLogoImage && cachedLogoImage.complete && cachedLogoImage.naturalWidth > 0) {
    return Promise.resolve(cachedLogoImage);
  }
  if (!logoLoadPromise) {
    logoLoadPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        cachedLogoImage = img;
        resolve(img);
      };
      img.onerror = () => {
        resolve(null);
      };
      img.src = WATERMARK_LOGO_URL;
    });
  }
  return logoLoadPromise;
}

if (typeof window !== 'undefined') {
  void ensureWatermarkLogoLoaded();
}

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

function drawGpsMapThumbnail(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  gps: GpsData,
  mapType: StaticMapType = 'roadmap'
) {
  ctx.save();
  const staticMap = getCachedGoogleStaticMap(gps.latitude, gps.longitude, mapType);
  const hasStaticMap =
    Boolean(staticMap?.image) &&
    Boolean(staticMap?.image.complete) &&
    (staticMap?.image.naturalWidth ?? 0) > 0;

  const radius = Math.round(size * (hasStaticMap ? 0.05 : 0.1));
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.fillStyle = '#ECE9E1';
  ctx.fill();

  // Clip inside square map box
  ctx.save();
  ctx.clip();

  const s = size / 100;

  if (hasStaticMap && staticMap) {
    ctx.drawImage(staticMap.image, x, y, size, size);
  } else {
    const shiftX = (((Math.abs(Math.round(gps.longitude * 10000)) % 14) - 7) * 0.9) * s;
    const shiftY = (((Math.abs(Math.round(gps.latitude * 10000)) % 14) - 7) * 0.9) * s;

    ctx.save();
    ctx.translate(x + shiftX, y + shiftY);

  // Park green blocks
  ctx.fillStyle = '#CBE6BA';
  ctx.beginPath();
  ctx.moveTo(-10 * s, 6 * s);
  ctx.lineTo(32 * s, 8 * s);
  ctx.lineTo(28 * s, 36 * s);
  ctx.lineTo(-10 * s, 32 * s);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#D5ECC6';
  ctx.beginPath();
  ctx.moveTo(66 * s, 64 * s);
  ctx.lineTo(110 * s, 62 * s);
  ctx.lineTo(110 * s, 110 * s);
  ctx.lineTo(62 * s, 110 * s);
  ctx.closePath();
  ctx.fill();

  // Blue canal / river curve
  ctx.strokeStyle = '#9DD3E8';
  ctx.lineWidth = 8 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12 * s, 78 * s);
  ctx.quadraticCurveTo(22 * s, 68 * s, 48 * s, 82 * s);
  ctx.quadraticCurveTo(80 * s, 94 * s, 114 * s, 74 * s);
  ctx.stroke();

  // City blocks
  ctx.fillStyle = '#E0DDD3';
  const blocks: Array<[number, number, number, number]> = [
    [38, 10, 20, 16],
    [68, 12, 22, 18],
    [10, 44, 22, 18],
    [58, 38, 20, 18],
    [36, 60, 18, 14],
  ];
  for (const [bx, by, bw, bh] of blocks) {
    drawRoundedRect(ctx, bx * s, by * s, bw * s, bh * s, 2 * s);
    ctx.fill();
  }

  // Secondary streets (casing + white fill)
  const drawLocalStreets = (color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * s;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10 * s, 36 * s);
    ctx.lineTo(110 * s, 30 * s);
    ctx.moveTo(-10 * s, 62 * s);
    ctx.lineTo(110 * s, 56 * s);
    ctx.moveTo(34 * s, -10 * s);
    ctx.lineTo(28 * s, 110 * s);
    ctx.moveTo(78 * s, -10 * s);
    ctx.lineTo(84 * s, 110 * s);
    ctx.stroke();
  };
  drawLocalStreets('#D2CEC3', 5.2);
  drawLocalStreets('#FFFFFF', 3.6);

  // Main arterial yellow/amber roads
  const drawMainRoad = (color: string, widthDiag: number, widthVert: number) => {
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = widthDiag * s;
    ctx.beginPath();
    ctx.moveTo(-10 * s, 20 * s);
    ctx.quadraticCurveTo(45 * s, 48 * s, 110 * s, 86 * s);
    ctx.stroke();

    ctx.lineWidth = widthVert * s;
    ctx.beginPath();
    ctx.moveTo(54 * s, -10 * s);
    ctx.lineTo(48 * s, 110 * s);
    ctx.stroke();
  };
  drawMainRoad('#DFA935', 7.5, 6.2);
  drawMainRoad('#FDE08D', 5.2, 4.2);

  ctx.restore();

  // Centered Red GPS Teardrop Pin
  const px = x + 50 * s;
  const py = y + 63 * s;

  // Shadow beneath pin
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(px, y + 64 * s, 7 * s, 2.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  // Red teardrop shape
  ctx.fillStyle = '#EA4335';
  ctx.strokeStyle = '#B91C1C';
  ctx.lineWidth = Math.max(1, 1.8 * s);
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.bezierCurveTo(px, py, x + 36 * s, y + 47.5 * s, x + 36 * s, y + 37 * s);
  ctx.bezierCurveTo(x + 36 * s, y + 29.2 * s, x + 42.3 * s, y + 23 * s, px, y + 23 * s);
  ctx.bezierCurveTo(x + 57.7 * s, y + 23 * s, x + 64 * s, y + 29.2 * s, x + 64 * s, y + 37 * s);
  ctx.bezierCurveTo(x + 64 * s, y + 47.5 * s, px, py, px, py);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner white dot
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(px, y + 36.5 * s, 5.3 * s, 0, Math.PI * 2);
  ctx.fill();

    // Subtle bottom-left "Peta" caption (only on fallback vector map)
    ctx.fillStyle = 'rgba(55, 65, 81, 0.9)';
    ctx.font = `600 ${Math.max(8, Math.round(9.5 * s))}px "DM Sans", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Peta', x + 6 * s, y + size - 4 * s);
  }

  // Top-right heading badge if available
  if (gps.heading !== null) {
    const hText = `${Math.round(gps.heading)}°`;
    ctx.font = `700 ${Math.max(8, Math.round(9 * s))}px "JetBrains Mono", monospace`;
    const hW = ctx.measureText(hText).width + 8 * s;
    const hH = 14 * s;
    drawRoundedRect(ctx, x + size - hW - 4 * s, y + 4 * s, hW, hH, 3 * s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fill();
    ctx.fillStyle = '#1F2937';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(hText, x + size - hW / 2 - 4 * s, y + 4 * s + hH / 2);
  }

  ctx.restore();

  // Outer crisp border
  drawRoundedRect(ctx, x, y, size, size, radius);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = Math.max(1, 1.5 * s);
  ctx.stroke();

  ctx.restore();
}

interface LogoBadgeMetrics {
  boxSize: number;
  slotWidth: number;
  totalHeight: number;
  label: string;
  labelFont: string;
  labelGap: number;
}

function getLogoBadgeMetrics(
  ctx: CanvasRenderingContext2D,
  boxSize: number,
  rawLabel: string
): LogoBadgeMetrics {
  const label = rawLabel.trim();
  const labelFontSize = Math.max(10, Math.round(boxSize * 0.25));
  const labelFont = `700 ${labelFontSize}px "Outfit", sans-serif`;
  if (!label || boxSize <= 0) {
    return {
      boxSize,
      slotWidth: boxSize,
      totalHeight: boxSize,
      label: '',
      labelFont,
      labelGap: 0,
    };
  }
  ctx.save();
  ctx.font = labelFont;
  const labelW = Math.ceil(ctx.measureText(label).width);
  ctx.restore();
  const labelGap = Math.max(3, Math.round(boxSize * 0.09));
  const labelH = Math.round(labelFontSize * 1.15);
  return {
    boxSize,
    slotWidth: Math.max(boxSize, labelW),
    totalHeight: boxSize + labelGap + labelH,
    label,
    labelFont,
    labelGap,
  };
}

function drawWatermarkLogoBadge(
  ctx: CanvasRenderingContext2D,
  slotX: number,
  y: number,
  metrics: LogoBadgeMetrics,
  logoImg: HTMLImageElement
) {
  const { boxSize, slotWidth, label, labelFont, labelGap } = metrics;
  const boxX = slotX + (slotWidth - boxSize) / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
  ctx.shadowBlur = Math.max(2, boxSize * 0.12);
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = Math.max(1, boxSize * 0.04);

  const radius = Math.max(4, Math.round(boxSize * 0.16));
  drawRoundedRect(ctx, boxX, y, boxSize, boxSize, radius);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = Math.max(1, boxSize * 0.03);
  ctx.stroke();

  ctx.clip();

  const pad = boxSize * 0.08;
  const inner = Math.max(4, boxSize - pad * 2);
  const scale = Math.min(inner / logoImg.naturalWidth, inner / logoImg.naturalHeight);
  const drawW = logoImg.naturalWidth * scale;
  const drawH = logoImg.naturalHeight * scale;
  const drawX = boxX + (boxSize - drawW) / 2;
  const drawY = y + (boxSize - drawH) / 2;
  ctx.drawImage(logoImg, drawX, drawY, drawW, drawH);

  ctx.restore();

  if (label) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = Math.max(2, Math.round(boxSize * 0.08));
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = labelFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(label, slotX + slotWidth / 2, y + boxSize + labelGap);
    ctx.restore();
  }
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
  const coordText = formatGpsMapLatLong(gps.latitude, gps.longitude, coordFormat);
  const altText =
    gps.altitude !== null ? `MDPL ${Math.round(gps.altitude)}m` : null;
  const activityText =
    watermarkConfig.showActivityNote !== false
      ? (watermarkConfig.activityNote ?? '').trim()
      : '';
  const activityLabel = activityText ? `Kegiatan: ${activityText}` : '';
  const activeLogo =
    watermarkConfig.showLogo !== false &&
    cachedLogoImage &&
    cachedLogoImage.complete &&
    cachedLogoImage.naturalWidth > 0
      ? cachedLogoImage
      : null;

  const activeLogoLabel = (watermarkConfig.logoText ?? 'PT Alas').trim();
  const mapType: StaticMapType = watermarkConfig.mapType ?? 'roadmap';

  if (watermarkConfig.style === 'strip') {
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';
    const padX = Math.round((isPortrait ? 20 : 24) * u);
    const padY = Math.round(14 * u);
    const badgeSize = Math.round((isPortrait ? 92 : 104) * u);
    const badgeGap = Math.round(16 * u);
    const leftTextX =
      watermarkConfig.showCompassBadge ? padX + badgeSize + badgeGap : padX;

    if (isPortrait) {
      // Portrait Strip: Full-width stacked header + clean footer row so nothing ever collides
      const stripLogoSize = activeLogo ? Math.round(42 * u) : 0;
      const stripLogoMetrics = activeLogo
        ? getLogoBadgeMetrics(ctx, stripLogoSize, activeLogoLabel)
        : null;
      const stripLogoSlotW = stripLogoMetrics ? stripLogoMetrics.slotWidth : 0;
      const stripLogoTotalH = stripLogoMetrics ? stripLogoMetrics.totalHeight : 0;
      const stripLogoGap = activeLogo ? Math.round(12 * u) : 0;
      const topMaxW = Math.max(
        140,
        canvas.width - leftTextX - padX - stripLogoSlotW - stripLogoGap
      );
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
        stripLogoTotalH,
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
        drawGpsMapThumbnail(
          ctx,
          padX,
          barY + padY + Math.max(0, (topContentH - badgeSize) / 2),
          badgeSize,
          gps,
          mapType
        );
      }

      if (activeLogo && stripLogoMetrics) {
        drawWatermarkLogoBadge(
          ctx,
          canvas.width - padX - stripLogoSlotW,
          barY + padY,
          stripLogoMetrics,
          activeLogo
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
      const stripLogoSize = activeLogo ? Math.round(52 * u) : 0;
      const stripLogoMetrics = activeLogo
        ? getLogoBadgeMetrics(ctx, stripLogoSize, activeLogoLabel)
        : null;
      const stripLogoSlotW = stripLogoMetrics ? stripLogoMetrics.slotWidth : 0;
      const stripLogoTotalH = stripLogoMetrics ? stripLogoMetrics.totalHeight : 0;
      const stripLogoGap = activeLogo ? Math.round(14 * u) : 0;
      const rightTextX = canvas.width - padX - stripLogoSlotW - stripLogoGap;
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
      const maxLeftW = Math.max(200, rightTextX - rightColW - colGap - leftTextX);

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
          stripLogoTotalH,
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
        drawGpsMapThumbnail(
          ctx,
          padX,
          barY + (barHeight - badgeSize) / 2,
          badgeSize,
          gps,
          mapType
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

      // Right block: Date/time, custom note & logo
      if (activeLogo && stripLogoMetrics) {
        drawWatermarkLogoBadge(
          ctx,
          canvas.width - padX - stripLogoSlotW,
          barY + Math.round((barHeight - stripLogoTotalH) / 2),
          stripLogoMetrics,
          activeLogo
        );
      }

      ctx.textAlign = 'right';
      let rightY = barY + Math.max(padY, (barHeight - rightBlockH) / 2);

      if (watermarkConfig.showDateTime) {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `600 ${Math.round(21 * u)}px "JetBrains Mono", monospace`;
        ctx.fillText(formattedTime.timeLine, rightTextX, rightY);
        rightY += Math.round(27 * u);

        ctx.fillStyle = 'rgba(244, 244, 245, 0.86)';
        ctx.font = `500 ${Math.round(17 * u)}px "DM Sans", sans-serif`;
        ctx.fillText(formattedTime.dateLine, rightTextX, rightY);
        rightY += Math.round(25 * u);
      }

      if (noteText) {
        ctx.fillStyle = 'rgba(252, 211, 77, 0.94)';
        ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
        const wrappedNote = wrapTextLines(ctx, noteText, rightColW || 300, 1);
        ctx.fillText(wrappedNote[0] || noteText, rightTextX, rightY);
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

    const minLogoSize = activeLogo ? Math.round(40 * u) : 0;
    const minLogoMetrics = activeLogo
      ? getLogoBadgeMetrics(ctx, minLogoSize, activeLogoLabel)
      : null;
    const minLogoSlotW = minLogoMetrics ? minLogoMetrics.slotWidth : 0;
    const minLogoTotalH = minLogoMetrics ? minLogoMetrics.totalHeight : 0;
    const minLogoGap = activeLogo ? Math.round(12 * u) : 0;
    const topHeaderMaxW = Math.max(120, maxContentW - minLogoSlotW - minLogoGap);

    const lines: Array<{ text: string; font: string; color: string; lineH: number }> = [];

    if (watermarkConfig.showDateTime) {
      const dtFont = `700 ${Math.round(23 * u)}px "JetBrains Mono", monospace`;
      ctx.font = dtFont;
      const dtLines = wrapTextLines(ctx, formattedTime.combined, topHeaderMaxW, 2);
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
      topHeaderMaxW,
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
    let measureY = 0;
    for (let idx = 0; idx < lines.length; idx++) {
      const line = lines[idx];
      ctx.font = line.font;
      const extraTopReserve =
        activeLogo && (idx < 2 || measureY < minLogoTotalH)
          ? minLogoSlotW + minLogoGap
          : 0;
      const w = ctx.measureText(line.text).width + extraTopReserve;
      if (w > maxLineW) maxLineW = w;
      measureY += line.lineH;
    }

    const boxW = Math.min(canvas.width - margin * 2, Math.ceil(maxLineW) + padX * 2);
    const totalTextH = lines.reduce((acc, item) => acc + item.lineH, 0);
    const boxH = Math.max(totalTextH, minLogoTotalH) + padY * 2;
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

    if (activeLogo && minLogoMetrics) {
      const minLogoX = isRight ? boxX + padX : boxX + boxW - padX - minLogoSlotW;
      drawWatermarkLogoBadge(ctx, minLogoX, boxY + padY, minLogoMetrics, activeLogo);
    }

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
    // Default: 'card' (GPS Map Camera layout: Left Square Map + Right Dark Translucent Info Panel)
    ctx.save();
    const padX = Math.round((isPortrait ? 16 : 20) * u);
    const padY = Math.round((isPortrait ? 13 : 15) * u);
    const mapSize = watermarkConfig.showCompassBadge
      ? Math.round((isPortrait ? 116 : 132) * u)
      : 0;
    const mapGap = watermarkConfig.showCompassBadge ? Math.round(10 * u) : 0;
    const maxTotalW = isPortrait
      ? Math.min(Math.round(820 * u), canvas.width - margin * 2)
      : Math.min(
          Math.round(800 * u),
          Math.round(canvas.width * 0.62),
          canvas.width - margin * 2
        );
    const infoCardW = Math.max(220, maxTotalW - mapSize - mapGap);
    const textMaxW = Math.max(150, infoCardW - padX * 2);

    const cardLogoSize = activeLogo ? Math.round((isPortrait ? 42 : 46) * u) : 0;
    const cardLogoMetrics = activeLogo
      ? getLogoBadgeMetrics(ctx, cardLogoSize, activeLogoLabel)
      : null;
    const cardLogoSlotW = cardLogoMetrics ? cardLogoMetrics.slotWidth : 0;
    const cardLogoTotalH = cardLogoMetrics ? cardLogoMetrics.totalHeight : 0;
    const brandReserveW = activeLogo
      ? cardLogoSlotW + Math.round(12 * u)
      : Math.round(74 * u);

    ctx.font = `700 ${Math.round(22 * u)}px "Outfit", sans-serif`;
    const titleLines = wrapTextLines(
      ctx,
      gps.locationName || 'Lokasi Lapangan',
      Math.max(110, textMaxW - brandReserveW),
      1
    );

    ctx.font = `400 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
    const addressLines =
      watermarkConfig.showAddress && gps.address
        ? wrapTextLines(ctx, gps.address, textMaxW, 3)
        : [];

    ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
    const activityLines = activityLabel
      ? wrapTextLines(ctx, activityLabel, textMaxW, 2)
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

    ctx.font = `500 ${Math.round(15.5 * u)}px "DM Sans", sans-serif`;
    const noteLines = watermarkConfig.customNote.trim()
      ? wrapTextLines(ctx, watermarkConfig.customNote.trim(), textMaxW, 1)
      : [];

    const titleH = Math.round(28 * u);
    const addrH = addressLines.length * Math.round(21.5 * u);
    const actH = activityLines.length * Math.round(21.5 * u);
    const coordH = coordLines.length * Math.round(21.5 * u);
    const dateH = dateLines.length * Math.round(21.5 * u);
    const noteH = noteLines.length > 0 ? Math.round(21 * u) : 0;

    const headerH = Math.max(titleH, cardLogoTotalH);
    const textBlockH =
      headerH +
      (addrH > 0 ? addrH + Math.round(3 * u) : 0) +
      (actH > 0 ? actH + Math.round(3 * u) : 0) +
      (coordH > 0 ? coordH + Math.round(3 * u) : 0) +
      (dateH > 0 ? dateH + Math.round(3 * u) : 0) +
      (noteH > 0 ? noteH + Math.round(2 * u) : 0);

    const infoCardH = Math.max(mapSize, textBlockH + padY * 2);
    const totalW = mapSize + mapGap + infoCardW;

    const isRight =
      watermarkConfig.position === 'bottom-right' ||
      watermarkConfig.position === 'top-right';
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';

    const groupX = isRight ? canvas.width - margin - totalW : margin;
    const groupY = isTop
      ? margin
      : Math.max(margin, canvas.height - margin - bottomLift - infoCardH);

    // Left: Square Street-Map Thumbnail (vertically centered beside info card)
    if (watermarkConfig.showCompassBadge) {
      drawGpsMapThumbnail(
        ctx,
        groupX,
        groupY + Math.round((infoCardH - mapSize) / 2),
        mapSize,
        gps,
        mapType
      );
    }

    // Right: Dark Translucent GPS Map Camera Info Card
    const cardX = groupX + mapSize + mapGap;
    const cardY = groupY;
    drawRoundedRect(ctx, cardX, cardY, infoCardW, infoCardH, Math.round(10 * u));
    ctx.fillStyle = `rgba(12, 14, 18, ${watermarkConfig.opacity})`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.stroke();

    const textX = cardX + padX;
    let curY = cardY + Math.max(padY, Math.round((infoCardH - textBlockH) / 2));
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = Math.round(4 * u);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(1 * u);

    // Top-right Logo Badge or fallback "GPS Map" text
    if (activeLogo && cardLogoMetrics) {
      drawWatermarkLogoBadge(
        ctx,
        cardX + infoCardW - padX - cardLogoSlotW,
        curY,
        cardLogoMetrics,
        activeLogo
      );
    } else {
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.font = `600 ${Math.round(12 * u)}px "DM Sans", sans-serif`;
      ctx.fillText('GPS Map', cardX + infoCardW - padX, curY + Math.round(3 * u));
    }

    // Location Title (top-aligned with logo stack)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(22 * u)}px "Outfit", sans-serif`;
    ctx.fillText(titleLines[0] || 'Lokasi Lapangan', textX, curY);
    curY += headerH;

    // Address lines
    if (addressLines.length > 0) {
      curY += Math.round(3 * u);
      ctx.fillStyle = 'rgba(244, 244, 245, 0.94)';
      ctx.font = `400 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      for (const line of addressLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(21.5 * u);
      }
    }

    // Activity Description
    if (activityLines.length > 0) {
      curY += Math.round(3 * u);
      ctx.fillStyle = '#FCD34D';
      ctx.font = `500 ${Math.round(16 * u)}px "DM Sans", sans-serif`;
      for (const line of activityLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(21.5 * u);
      }
    }

    // Lat / Long & Altitude
    if (coordLines.length > 0) {
      curY += Math.round(3 * u);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      for (const line of coordLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(21.5 * u);
      }
    }

    // Date & Time
    if (dateLines.length > 0) {
      curY += Math.round(3 * u);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.font = `500 ${Math.round(16 * u)}px "JetBrains Mono", monospace`;
      for (const line of dateLines) {
        ctx.fillText(line, textX, curY);
        curY += Math.round(21.5 * u);
      }
    }

    // Custom Note
    if (noteLines.length > 0) {
      curY += Math.round(2 * u);
      ctx.fillStyle = 'rgba(253, 230, 138, 0.95)';
      ctx.font = `500 ${Math.round(15.5 * u)}px "DM Sans", sans-serif`;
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

export async function renderDataUrlWithWatermark(
  rawDataUrl: string,
  gps: GpsData,
  coordFormat: CoordFormat,
  dateTimeConfig: DateTimeConfig,
  watermarkConfig: WatermarkConfig,
  referenceDate: Date
): Promise<{ dataUrl: string; width: number; height: number }> {
  await Promise.all([
    ensureWatermarkLogoLoaded(),
    watermarkConfig.enabled && watermarkConfig.showCompassBadge
      ? loadGoogleStaticMap(
          gps.latitude,
          gps.longitude,
          watermarkConfig.mapType ?? 'roadmap'
        )
      : Promise.resolve(null),
  ]);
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
