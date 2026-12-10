import React from 'react';
import {
  CoordFormat,
  DateTimeConfig,
  GpsData,
  WatermarkConfig,
  WatermarkScale,
} from '../types/camera';
import { formatCoordinates, formatDisplayDateTime } from '../utils/formatters';

interface WatermarkOverlayProps {
  gps: GpsData;
  coordFormat: CoordFormat;
  dateTimeConfig: DateTimeConfig;
  watermarkConfig: WatermarkConfig;
  liveNow: Date;
  fullscreen?: boolean;
}

function MiniCompassSvg({
  heading,
  scale,
}: {
  heading: number | null;
  scale: WatermarkScale;
}) {
  const sizeClass =
    scale === 'small'
      ? 'h-11 w-11'
      : scale === 'large'
        ? 'h-14 w-14'
        : 'h-12 w-12';

  return (
    <div
      className={`relative flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden rounded-lg border border-amber-500/45 bg-amber-500/15`}
    >
      <svg viewBox="0 0 48 48" className="h-full w-full" aria-hidden="true">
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
      <span className="pointer-events-none absolute top-0.5 font-mono text-[9px] font-bold tracking-tight text-white/80 tabular-nums">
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
  fullscreen = false,
}) => {
  if (!watermarkConfig.enabled) return null;

  const formattedTime = formatDisplayDateTime(dateTimeConfig, liveNow);
  const coordText = formatCoordinates(gps.latitude, gps.longitude, coordFormat);
  const altText =
    gps.altitude !== null ? `MDPL ${Math.round(gps.altitude)}m` : null;

  const sizeTokens: Record<
    WatermarkScale,
    { title: string; body: string; mono: string; timeLg: string }
  > = {
    small: {
      title: 'text-sm sm:text-base',
      body: 'text-xs',
      mono: 'text-xs',
      timeLg: 'text-xs sm:text-sm',
    },
    medium: {
      title: 'text-base sm:text-lg',
      body: 'text-xs sm:text-sm',
      mono: 'text-xs sm:text-sm',
      timeLg: 'text-sm sm:text-base',
    },
    large: {
      title: 'text-lg sm:text-xl',
      body: 'text-sm sm:text-base',
      mono: 'text-sm sm:text-base',
      timeLg: 'text-base sm:text-lg',
    },
  };

  const sz = sizeTokens[watermarkConfig.scale];

  if (watermarkConfig.style === 'strip') {
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';

    return (
      <div
        className={`pointer-events-none absolute inset-x-0 z-20 flex items-center justify-between gap-4 px-4 py-3 backdrop-blur-md transition-opacity duration-150 ${
          isTop
            ? fullscreen
              ? 'top-16 border-y border-amber-500/45 sm:top-[72px]'
              : 'top-0 border-b border-amber-500/45'
            : fullscreen
              ? 'bottom-36 border-y border-amber-500/45 sm:bottom-34'
              : 'bottom-0 border-t border-amber-500/45'
        }`}
        style={{
          backgroundColor: `rgba(10, 12, 16, ${Math.min(0.95, watermarkConfig.opacity + 0.08)})`,
          textShadow: '0 1px 3px rgba(0,0,0,0.75)',
        }}
      >
        <div className="flex min-w-0 items-center gap-3">
          {watermarkConfig.showCompassBadge && (
            <MiniCompassSvg
              heading={gps.heading}
              scale={watermarkConfig.scale}
            />
          )}
          <div className="min-w-0 space-y-0.5">
            <p className={`truncate font-display font-semibold text-white ${sz.title}`}>
              {gps.locationName || 'Lokasi Lapangan'}
            </p>
            {watermarkConfig.showAddress && gps.address && (
              <p className={`line-clamp-2 leading-snug text-zinc-100/90 ${sz.body}`}>
                {gps.address}
              </p>
            )}
            {watermarkConfig.showCoordinates && (
              <p className={`truncate font-mono font-medium text-amber-300 tabular-nums ${sz.mono}`}>
                {coordText}
                {watermarkConfig.showAltitude && altText ? ` · ${altText}` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="shrink-0 text-right">
          {watermarkConfig.showDateTime && (
            <>
              <p className={`font-mono font-semibold text-white tabular-nums ${sz.timeLg}`}>
                {formattedTime.timeLine}
              </p>
              <p className={`text-zinc-100/90 ${sz.body}`}>
                {formattedTime.dateLine}
              </p>
            </>
          )}
          {watermarkConfig.customNote.trim() && (
            <p className={`mt-0.5 max-w-[220px] truncate font-medium text-amber-200 ${sz.body}`}>
              {watermarkConfig.customNote.trim()}
            </p>
          )}
        </div>
      </div>
    );
  }

  const posClasses: Record<WatermarkConfig['position'], string> = fullscreen
    ? {
        'bottom-left': 'bottom-36 left-3 sm:bottom-34 sm:left-6',
        'bottom-right': 'bottom-36 right-3 sm:bottom-34 sm:right-6',
        'top-left': 'top-18 left-3 sm:top-20 sm:left-6',
        'top-right': 'top-18 right-3 sm:top-20 sm:right-6',
      }
    : {
        'bottom-left': 'bottom-3 left-3',
        'bottom-right': 'bottom-3 right-3',
        'top-left': 'top-3 left-3',
        'top-right': 'top-3 right-3',
      };

  if (watermarkConfig.style === 'minimal') {
    const isRight =
      watermarkConfig.position === 'bottom-right' ||
      watermarkConfig.position === 'top-right';

    return (
      <div
        className={`pointer-events-none absolute z-20 max-w-[92%] sm:max-w-[500px] rounded-xl border border-white/15 px-3.5 py-2.5 backdrop-blur-md transition-all duration-150 ${posClasses[watermarkConfig.position]} ${
          isRight ? 'text-right' : 'text-left'
        }`}
        style={{
          backgroundColor: `rgba(11, 12, 16, ${watermarkConfig.opacity})`,
          textShadow: '0 1px 4px rgba(0,0,0,0.85)',
        }}
      >
        {watermarkConfig.showDateTime && (
          <p className={`font-mono font-bold text-amber-300 tabular-nums ${sz.timeLg}`}>
            {formattedTime.combined}
          </p>
        )}
        <p className={`mt-0.5 font-display font-semibold text-white ${sz.title}`}>
          {gps.locationName || 'Lokasi Lapangan'}
        </p>
        {watermarkConfig.showAddress && gps.address && (
          <p className={`line-clamp-3 leading-snug text-white/95 ${sz.body}`}>
            {gps.address}
          </p>
        )}
        {watermarkConfig.showCoordinates && (
          <p className={`mt-0.5 font-mono font-medium text-white/90 tabular-nums ${sz.mono}`}>
            {coordText}
            {watermarkConfig.showAltitude && altText ? ` · ${altText}` : ''}
          </p>
        )}
        {watermarkConfig.customNote.trim() && (
          <p className={`mt-0.5 font-medium text-amber-200 ${sz.body}`}>
            {watermarkConfig.customNote.trim()}
          </p>
        )}
      </div>
    );
  }

  // Default: 'card'
  return (
    <div
      className={`pointer-events-none absolute z-20 max-w-[92%] sm:max-w-[520px] rounded-xl border border-white/15 px-3.5 py-3 backdrop-blur-md transition-all duration-150 ${posClasses[watermarkConfig.position]}`}
      style={{
        backgroundColor: `rgba(11, 12, 16, ${watermarkConfig.opacity})`,
        textShadow: '0 1px 3px rgba(0,0,0,0.75)',
      }}
    >
      <div className="flex items-center gap-3">
        {watermarkConfig.showCompassBadge && (
          <MiniCompassSvg
            heading={gps.heading}
            scale={watermarkConfig.scale}
          />
        )}
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className={`truncate font-display font-semibold text-white ${sz.title}`}>
            {gps.locationName || 'Lokasi Lapangan'}
          </p>
          {watermarkConfig.showAddress && gps.address && (
            <p className={`line-clamp-3 leading-snug text-zinc-100/90 ${sz.body}`}>
              {gps.address}
            </p>
          )}
          {watermarkConfig.showCoordinates && (
            <p className={`font-mono font-medium text-amber-300 tabular-nums ${sz.mono}`}>
              {coordText}
              {watermarkConfig.showAltitude && altText ? ` · ${altText}` : ''}
            </p>
          )}
          {watermarkConfig.showDateTime && (
            <p className={`font-mono font-medium text-white/95 tabular-nums ${sz.mono}`}>
              {formattedTime.combined}
            </p>
          )}
          {watermarkConfig.customNote.trim() && (
            <p className={`truncate font-medium text-amber-200/95 ${sz.body}`}>
              {watermarkConfig.customNote.trim()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
