import React, { useEffect, useState } from 'react';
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
  compact = false,
}: {
  heading: number | null;
  scale: WatermarkScale;
  compact?: boolean;
}) {
  const sizeClass = compact
    ? 'h-[44px] w-[44px]'
    : scale === 'small'
      ? 'h-[50px] w-[50px]'
      : scale === 'large'
        ? 'h-[64px] w-[64px]'
        : 'h-[55px] w-[55px]';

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
      <span className="pointer-events-none absolute top-0.5 font-mono text-[10px] font-bold tracking-tight text-white/80 tabular-nums">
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
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1024, h: 768 }
  );

  useEffect(() => {
    const update = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  if (!watermarkConfig.enabled) return null;

  const isLandscape = viewport.w >= viewport.h;
  const isCompactLandscape = isLandscape && viewport.h <= 600;

  const formattedTime = formatDisplayDateTime(dateTimeConfig, liveNow);
  const coordText = formatCoordinates(gps.latitude, gps.longitude, coordFormat);
  const altText =
    gps.altitude !== null ? `MDPL ${Math.round(gps.altitude)}m` : null;

  const sizeTokens: Record<
    WatermarkScale,
    { title: string; body: string; mono: string; timeLg: string }
  > = isCompactLandscape
    ? {
        small: {
          title: 'text-[14px]',
          body: 'text-[12px]',
          mono: 'text-[12px]',
          timeLg: 'text-[13px]',
        },
        medium: {
          title: 'text-[16px]',
          body: 'text-[13px]',
          mono: 'text-[13px]',
          timeLg: 'text-[14px]',
        },
        large: {
          title: 'text-[18px]',
          body: 'text-[14px]',
          mono: 'text-[14px]',
          timeLg: 'text-[16px]',
        },
      }
    : {
        small: {
          title: 'text-[16px] sm:text-[18px]',
          body: 'text-[14px]',
          mono: 'text-[14px]',
          timeLg: 'text-[14px] sm:text-[16px]',
        },
        medium: {
          title: 'text-[18px] sm:text-[21px]',
          body: 'text-[14px] sm:text-[16px]',
          mono: 'text-[14px] sm:text-[16px]',
          timeLg: 'text-[16px] sm:text-[18px]',
        },
        large: {
          title: 'text-[21px] sm:text-[23px]',
          body: 'text-[16px] sm:text-[18px]',
          mono: 'text-[16px] sm:text-[18px]',
          timeLg: 'text-[18px] sm:text-[21px]',
        },
      };

  const sz = sizeTokens[watermarkConfig.scale];
  const activityText =
    watermarkConfig.showActivityNote !== false
      ? (watermarkConfig.activityNote ?? '').trim()
      : '';

  if (watermarkConfig.style === 'strip') {
    const isTop =
      watermarkConfig.position === 'top-left' ||
      watermarkConfig.position === 'top-right';

    const stripPosClass = isTop
      ? fullscreen
        ? isCompactLandscape
          ? 'top-13 left-0 right-24 border-y border-r rounded-r-xl border-amber-500/45'
          : 'inset-x-0 top-16 border-y border-amber-500/45 sm:top-[72px]'
        : 'inset-x-0 top-0 border-b border-amber-500/45'
      : fullscreen
        ? isCompactLandscape
          ? 'bottom-[7.5%] left-0 right-24 border-y border-r rounded-r-xl border-amber-500/45'
          : 'inset-x-0 bottom-[calc(7.5rem+1.5%)] border-y border-amber-500/45'
        : 'inset-x-0 bottom-[7.5%] border-y border-amber-500/45';

    return (
      <div
        className={`pointer-events-none absolute z-20 backdrop-blur-md transition-opacity duration-150 ${stripPosClass} ${
          isCompactLandscape ? 'px-4 py-2' : 'px-4 py-3 sm:px-5 sm:py-3.5'
        }`}
        style={{
          backgroundColor: `rgba(10, 12, 16, ${Math.min(0.95, watermarkConfig.opacity + 0.08)})`,
          textShadow: '0 1px 3px rgba(0,0,0,0.75)',
        }}
      >
        {isLandscape ? (
          /* Landscape Strip: 2-column horizontal bar */
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3.5">
              {watermarkConfig.showCompassBadge && (
                <MiniCompassSvg
                  heading={gps.heading}
                  scale={watermarkConfig.scale}
                  compact={isCompactLandscape}
                />
              )}
              <div className="min-w-0 space-y-0.5">
                <p className={`truncate font-display font-semibold text-white ${sz.title}`}>
                  {gps.locationName || 'Lokasi Lapangan'}
                </p>
                {activityText && (
                  <p className={`line-clamp-1 font-medium leading-snug text-amber-300 ${sz.body}`}>
                    Kegiatan: {activityText}
                  </p>
                )}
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
                <p className={`mt-0.5 max-w-[255px] truncate font-medium text-amber-200 ${sz.body}`}>
                  {watermarkConfig.customNote.trim()}
                </p>
              )}
            </div>
          </div>
        ) : (
          /* Portrait Strip: Full-width stacked header + clean bottom meta row */
          <div className="space-y-2">
            <div className="flex items-start gap-3">
              {watermarkConfig.showCompassBadge && (
                <MiniCompassSvg
                  heading={gps.heading}
                  scale={watermarkConfig.scale}
                />
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className={`line-clamp-2 font-display font-semibold leading-tight text-white ${sz.title}`}>
                  {gps.locationName || 'Lokasi Lapangan'}
                </p>
                {activityText && (
                  <p className={`line-clamp-2 font-medium leading-snug text-amber-300 ${sz.body}`}>
                    Kegiatan: {activityText}
                  </p>
                )}
                {watermarkConfig.showAddress && gps.address && (
                  <p className={`line-clamp-3 leading-snug text-zinc-100/90 ${sz.body}`}>
                    {gps.address}
                  </p>
                )}
              </div>
            </div>

            {(watermarkConfig.showCoordinates ||
              watermarkConfig.showDateTime ||
              watermarkConfig.customNote.trim()) && (
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-white/10 pt-1.5">
                {watermarkConfig.showCoordinates && (
                  <p className={`font-mono font-medium text-amber-300 tabular-nums ${sz.mono}`}>
                    {coordText}
                    {watermarkConfig.showAltitude && altText ? ` · ${altText}` : ''}
                  </p>
                )}
                {watermarkConfig.showDateTime && (
                  <p className={`font-mono font-semibold text-white tabular-nums ${sz.mono}`}>
                    {formattedTime.combined}
                  </p>
                )}
                {watermarkConfig.customNote.trim() && (
                  <p className={`w-full truncate font-medium text-amber-200 ${sz.body}`}>
                    {watermarkConfig.customNote.trim()}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  const posClasses: Record<WatermarkConfig['position'], string> = fullscreen
    ? isCompactLandscape
      ? {
          'bottom-left': 'bottom-[calc(0.75rem+7.5%)] left-3',
          'bottom-right': 'bottom-[calc(0.75rem+7.5%)] right-24',
          'top-left': 'top-14 left-3',
          'top-right': 'top-14 right-24',
        }
      : {
          'bottom-left': 'bottom-[calc(7.5rem+1.5%)] left-3 sm:left-6',
          'bottom-right': 'bottom-[calc(7.5rem+1.5%)] right-3 sm:right-6',
          'top-left': 'top-16 left-3 sm:top-18 sm:left-6',
          'top-right': 'top-16 right-3 sm:top-18 sm:right-6',
        }
    : {
        'bottom-left': 'bottom-[calc(0.75rem+7.5%)] left-3',
        'bottom-right': 'bottom-[calc(0.75rem+7.5%)] right-3',
        'top-left': 'top-3 left-3',
        'top-right': 'top-3 right-3',
      };

  const cornerMaxWidthClass = isLandscape
    ? 'max-w-[54%] sm:max-w-[580px]'
    : 'max-w-[94%]';

  if (watermarkConfig.style === 'minimal') {
    const isRight =
      watermarkConfig.position === 'bottom-right' ||
      watermarkConfig.position === 'top-right';

    return (
      <div
        className={`pointer-events-none absolute z-20 ${cornerMaxWidthClass} rounded-xl border border-white/15 backdrop-blur-md transition-all duration-150 ${posClasses[watermarkConfig.position]} ${
          isCompactLandscape ? 'px-3 py-2' : 'px-4 py-3'
        } ${isRight ? 'text-right' : 'text-left'}`}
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
        {activityText && (
          <p className={`mt-0.5 line-clamp-2 font-medium leading-snug text-amber-300 ${sz.body}`}>
            Kegiatan: {activityText}
          </p>
        )}
        {watermarkConfig.showAddress && gps.address && (
          <p
            className={`${isCompactLandscape ? 'line-clamp-2' : isLandscape ? 'line-clamp-3' : 'line-clamp-4'} leading-snug text-white/95 ${sz.body}`}
          >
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
      className={`pointer-events-none absolute z-20 ${cornerMaxWidthClass} rounded-xl border border-white/15 backdrop-blur-md transition-all duration-150 ${posClasses[watermarkConfig.position]} ${
        isCompactLandscape ? 'px-3 py-2' : 'px-4 py-3.5'
      }`}
      style={{
        backgroundColor: `rgba(11, 12, 16, ${watermarkConfig.opacity})`,
        textShadow: '0 1px 3px rgba(0,0,0,0.75)',
      }}
    >
      <div className="flex items-center gap-3.5">
        {watermarkConfig.showCompassBadge && (
          <MiniCompassSvg
            heading={gps.heading}
            scale={watermarkConfig.scale}
            compact={isCompactLandscape}
          />
        )}
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className={`truncate font-display font-semibold text-white ${sz.title}`}>
            {gps.locationName || 'Lokasi Lapangan'}
          </p>
          {activityText && (
            <p className={`line-clamp-2 font-medium leading-snug text-amber-300 ${sz.body}`}>
              Kegiatan: {activityText}
            </p>
          )}
          {watermarkConfig.showAddress && gps.address && (
            <p
              className={`${isCompactLandscape ? 'line-clamp-2' : isLandscape ? 'line-clamp-3' : 'line-clamp-4'} leading-snug text-zinc-100/90 ${sz.body}`}
            >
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
