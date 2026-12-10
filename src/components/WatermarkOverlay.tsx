import React from 'react';
import {
  CoordFormat,
  DateTimeConfig,
  GpsData,
  WatermarkConfig,
} from '../types/camera';
import { formatCoordinates, formatDisplayDateTime } from '../utils/formatters';

interface WatermarkOverlayProps {
  gps: GpsData;
  coordFormat: CoordFormat;
  dateTimeConfig: DateTimeConfig;
  watermarkConfig: WatermarkConfig;
  liveNow: Date;
}

function MiniCompassSvg({ heading }: { heading: number | null }) {
  return (
    <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-amber-500/45 bg-amber-500/15 overflow-hidden">
      <svg
        viewBox="0 0 48 48"
        className="h-full w-full"
        aria-hidden="true"
      >
        {/* Coordinate grid */}
        <line x1="12" y1="0" x2="12" y2="48" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <line x1="24" y1="0" x2="24" y2="48" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <line x1="36" y1="0" x2="36" y2="48" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <line x1="0" y1="12" x2="48" y2="12" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <line x1="0" y1="24" x2="48" y2="24" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <line x1="0" y1="36" x2="48" y2="36" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        {/* Radar ring */}
        <circle
          cx="24"
          cy="25"
          r="12"
          fill="none"
          stroke="rgba(245,158,11,0.4)"
          strokeWidth="1"
        />
        {/* Location pin */}
        <circle cx="24" cy="25" r="4.2" fill="#F59E0B" />
        <circle cx="24" cy="25" r="1.6" fill="#0B0C0E" />
      </svg>
      <span className="pointer-events-none absolute top-0.5 font-mono text-[8px] font-bold tracking-tight text-white/75 tabular-nums">
        {heading !== null ? `${Math.round(heading)}°` : 'GPS'}
      </span>
    </div>
  );
}

export const WatermarkOverlay: React.FC<WatermarkOverlayProps> = ({
  gps,
  coordFormat,
  dateTimeConfig,
  watermarkConfig,
  liveNow,
}) => {
  if (!watermarkConfig.enabled) return null;

  const formattedTime = formatDisplayDateTime(dateTimeConfig, liveNow);
  const coordText = formatCoordinates(gps.latitude, gps.longitude, coordFormat);
  const altText =
    gps.altitude !== null ? `MDPL ${Math.round(gps.altitude)}m` : null;

  const scaleClass =
    watermarkConfig.scale === 'small'
      ? 'scale-[0.88]'
      : watermarkConfig.scale === 'large'
        ? 'scale-[1.06]'
        : 'scale-100';

  if (watermarkConfig.style === 'strip') {
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';

    return (
      <div
        className={`pointer-events-none absolute inset-x-0 z-20 flex items-center justify-between gap-4 px-4 py-2.5 backdrop-blur-sm transition-opacity duration-150 ${
          isTop
            ? 'top-0 border-b border-amber-500/45'
            : 'bottom-0 border-t border-amber-500/45'
        }`}
        style={{
          backgroundColor: `rgba(10, 12, 16, ${Math.min(0.95, watermarkConfig.opacity + 0.08)})`,
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          {watermarkConfig.showCompassBadge && (
            <MiniCompassSvg heading={gps.heading} />
          )}
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold text-white">
              {gps.locationName || 'Lokasi Lapangan'}
            </p>
            {watermarkConfig.showAddress && gps.address && (
              <p className="truncate text-[11px] text-zinc-200/80">
                {gps.address}
              </p>
            )}
            {watermarkConfig.showCoordinates && (
              <p className="truncate font-mono text-[11px] font-medium text-amber-300 tabular-nums">
                {coordText}
                {watermarkConfig.showAltitude && altText ? ` · ${altText}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0 text-right">
          {watermarkConfig.showDateTime && (
            <>
              <p className="font-mono text-xs font-semibold text-white tabular-nums">
                {formattedTime.timeLine}
              </p>
              <p className="text-[11px] text-zinc-200/80">
                {formattedTime.dateLine}
              </p>
            </>
          )}
          {watermarkConfig.customNote.trim() && (
            <p className="mt-0.5 max-w-[180px] truncate text-[11px] font-medium text-amber-200">
              {watermarkConfig.customNote.trim()}
            </p>
          )}
        </div>
      </div>
    );
  }

  const posClasses: Record<WatermarkConfig['position'], string> = {
    'bottom-left': 'bottom-3 left-3 origin-bottom-left',
    'bottom-right': 'bottom-3 right-3 origin-bottom-right',
    'top-left': 'top-3 left-3 origin-top-left',
    'top-right': 'top-3 right-3 origin-top-right',
  };

  if (watermarkConfig.style === 'minimal') {
    const isRight =
      watermarkConfig.position === 'bottom-right' ||
      watermarkConfig.position === 'top-right';

    return (
      <div
        className={`pointer-events-none absolute z-20 max-w-[82%] ${posClasses[watermarkConfig.position]} ${scaleClass} ${
          isRight ? 'text-right' : 'text-left'
        }`}
        style={{ textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}
      >
        {watermarkConfig.showDateTime && (
          <p className="font-mono text-xs font-bold text-amber-400 tabular-nums sm:text-sm">
            {formattedTime.combined}
          </p>
        )}
        <p className="font-display text-xs font-semibold text-white sm:text-sm">
          {gps.locationName || 'Lokasi Lapangan'}
        </p>
        {watermarkConfig.showAddress && gps.address && (
          <p className="line-clamp-1 text-[11px] text-white/90">
            {gps.address}
          </p>
        )}
        {watermarkConfig.showCoordinates && (
          <p className="font-mono text-[10px] font-medium text-white/85 tabular-nums sm:text-[11px]">
            {coordText}
            {watermarkConfig.showAltitude && altText ? ` · ${altText}` : ''}
          </p>
        )}
        {watermarkConfig.customNote.trim() && (
          <p className="text-[11px] font-medium text-amber-200">
            {watermarkConfig.customNote.trim()}
          </p>
        )}
      </div>
    );
  }

  // Default: 'card'
  return (
    <div
      className={`pointer-events-none absolute z-20 max-w-[86%] sm:max-w-[360px] rounded-xl border border-white/15 px-3 py-2.5 backdrop-blur-md transition-all duration-150 ${posClasses[watermarkConfig.position]} ${scaleClass}`}
      style={{
        backgroundColor: `rgba(11, 12, 16, ${watermarkConfig.opacity})`,
      }}
    >
      <div className="flex items-center gap-2.5">
        {watermarkConfig.showCompassBadge && (
          <MiniCompassSvg heading={gps.heading} />
        )}
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="truncate font-display text-xs font-semibold text-white sm:text-sm">
            {gps.locationName || 'Lokasi Lapangan'}
          </p>
          {watermarkConfig.showAddress && gps.address && (
            <p className="line-clamp-2 text-[11px] leading-snug text-zinc-200/80">
              {gps.address}
            </p>
          )}
          {watermarkConfig.showCoordinates && (
            <p className="truncate font-mono text-[10px] font-medium text-amber-300 tabular-nums sm:text-[11px]">
              {coordText}
              {watermarkConfig.showAltitude && altText ? ` · ${altText}` : ''}
            </p>
          )}
          {watermarkConfig.showDateTime && (
            <p className="truncate font-mono text-[10px] font-medium text-white/90 tabular-nums sm:text-[11px]">
              {formattedTime.combined}
            </p>
          )}
          {watermarkConfig.customNote.trim() && (
            <p className="truncate text-[11px] font-medium text-amber-200/90">
              {watermarkConfig.customNote.trim()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
