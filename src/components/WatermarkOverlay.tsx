import React, { useEffect, useState } from 'react';
import {
  CoordFormat,
  DateTimeConfig,
  GpsData,
  StaticMapType,
  WatermarkConfig,
  WatermarkScale,
} from '../types/camera';
import { formatDisplayDateTime, formatGpsMapLatLong } from '../utils/formatters';
import {
  getCachedGoogleStaticMap,
  loadGoogleStaticMap,
} from '../utils/googleStaticMap';

const WATERMARK_LOGO_URL = '/assets/aistudio/logo_oke_f42fd7a0.jpg';

interface WatermarkOverlayProps {
  gps: GpsData;
  coordFormat: CoordFormat;
  dateTimeConfig: DateTimeConfig;
  watermarkConfig: WatermarkConfig;
  liveNow: Date;
  fullscreen?: boolean;
}

function WatermarkLogoBadge({
  scale,
  compact = false,
  label = 'PT Alas',
}: {
  scale: WatermarkScale;
  compact?: boolean;
  label?: string;
}) {
  const dimClass = compact
    ? 'h-8 w-8'
    : scale === 'small'
      ? 'h-8 w-8 sm:h-9 sm:w-9'
      : scale === 'large'
        ? 'h-10 w-10 sm:h-12 sm:w-12'
        : 'h-9 w-9 sm:h-10 sm:w-10';

  const labelSizeClass = compact
    ? 'text-[9px]'
    : scale === 'small'
      ? 'text-[9px] sm:text-[10px]'
      : scale === 'large'
        ? 'text-[10.5px] sm:text-[12px]'
        : 'text-[10px] sm:text-[11px]';

  const cleanLabel = label.trim();

  return (
    <div className="flex shrink-0 flex-col items-center gap-0.5">
      <div
        className={`flex ${dimClass} items-center justify-center overflow-hidden rounded-md border border-white/75 bg-white p-0.5 shadow-sm`}
      >
        <img
          src={WATERMARK_LOGO_URL}
          alt={cleanLabel || 'Logo'}
          className="h-full w-full object-contain"
        />
      </div>
      {cleanLabel && (
        <span
          className={`whitespace-nowrap font-display font-bold leading-none tracking-tight text-white ${labelSizeClass}`}
        >
          {cleanLabel}
        </span>
      )}
    </div>
  );
}

function GpsMapThumbnailSvg({
  latitude,
  longitude,
  heading,
  scale,
  mapType = 'roadmap',
  compact = false,
}: {
  latitude: number;
  longitude: number;
  heading: number | null;
  scale: WatermarkScale;
  mapType?: StaticMapType;
  compact?: boolean;
}) {
  const [staticMapSrc, setStaticMapSrc] = useState<string | null>(
    () => getCachedGoogleStaticMap(latitude, longitude, mapType)?.objectUrl ?? null
  );

  useEffect(() => {
    const cached = getCachedGoogleStaticMap(latitude, longitude, mapType);
    if (cached) {
      setStaticMapSrc(cached.objectUrl);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void loadGoogleStaticMap(latitude, longitude, mapType).then((loaded) => {
        if (!cancelled) {
          setStaticMapSrc(loaded?.objectUrl ?? null);
        }
      });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [latitude, longitude, mapType]);

  const sizeClass = compact
    ? 'h-[76px] w-[76px]'
    : scale === 'small'
      ? 'h-[86px] w-[86px] sm:h-[96px] sm:w-[96px]'
      : scale === 'large'
        ? 'h-[104px] w-[104px] sm:h-[118px] sm:w-[118px]'
        : 'h-[94px] w-[94px] sm:h-[106px] sm:w-[106px]';

  // Deterministic subtle cartographic offset from coordinates (fallback vector map)
  const shiftX = ((Math.abs(Math.round(longitude * 10000)) % 14) - 7) * 0.9;
  const shiftY = ((Math.abs(Math.round(latitude * 10000)) % 14) - 7) * 0.9;

  return (
    <div
      className={`relative flex ${sizeClass} shrink-0 self-center overflow-hidden rounded-md border border-white/30 bg-[#ECE9E1] shadow-lg`}
    >
      {staticMapSrc ? (
        <img
          src={staticMapSrc}
          alt={`Peta lokasi Google Maps ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`}
          className="h-full w-full object-cover"
        />
      ) : (
        <>
          <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
            {/* Map base */}
            <rect x="0" y="0" width="100" height="100" fill="#ECE9E1" />

            <g transform={`translate(${shiftX.toFixed(1)}, ${shiftY.toFixed(1)})`}>
              {/* Green park areas */}
              <polygon points="-10,6 32,8 28,36 -10,32" fill="#CBE6BA" />
              <polygon points="66,64 110,62 110,110 62,110" fill="#D5ECC6" />

              {/* Blue canal / river curve */}
              <path
                d="M -12 78 Q 22 68 48 82 T 114 74"
                fill="none"
                stroke="#9DD3E8"
                strokeWidth="8"
                strokeLinecap="round"
              />

              {/* City building blocks */}
              <rect x="38" y="10" width="20" height="16" rx="2" fill="#E0DDD3" />
              <rect x="68" y="12" width="22" height="18" rx="2" fill="#E0DDD3" />
              <rect x="10" y="44" width="22" height="18" rx="2" fill="#E0DDD3" />
              <rect x="58" y="38" width="20" height="18" rx="2" fill="#E0DDD3" />
              <rect x="36" y="60" width="18" height="14" rx="2" fill="#E0DDD3" />

              {/* Secondary white streets with subtle casing */}
              <g stroke="#D2CEC3" strokeWidth="5.2" strokeLinecap="round">
                <line x1="-10" y1="36" x2="110" y2="30" />
                <line x1="-10" y1="62" x2="110" y2="56" />
                <line x1="34" y1="-10" x2="28" y2="110" />
                <line x1="78" y1="-10" x2="84" y2="110" />
              </g>
              <g stroke="#FFFFFF" strokeWidth="3.6" strokeLinecap="round">
                <line x1="-10" y1="36" x2="110" y2="30" />
                <line x1="-10" y1="62" x2="110" y2="56" />
                <line x1="34" y1="-10" x2="28" y2="110" />
                <line x1="78" y1="-10" x2="84" y2="110" />
              </g>

              {/* Main arterial yellow/amber road */}
              <path
                d="M -10 20 Q 45 48 110 86"
                fill="none"
                stroke="#DFA935"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <path
                d="M -10 20 Q 45 48 110 86"
                fill="none"
                stroke="#FDE08D"
                strokeWidth="5.2"
                strokeLinecap="round"
              />
              <path
                d="M 54 -10 L 48 110"
                fill="none"
                stroke="#DFA935"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <path
                d="M 54 -10 L 48 110"
                fill="none"
                stroke="#FDE08D"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </g>

            {/* Ground shadow beneath pin */}
            <ellipse cx="50" cy="64" rx="7" ry="2.6" fill="rgba(0,0,0,0.28)" />

            {/* Classic Red Teardrop GPS Map Pin */}
            <path
              d="M 50 63 C 50 63 36 47.5 36 37 C 36 29.2 42.3 23 50 23 C 57.7 23 64 29.2 64 37 C 64 47.5 50 63 50 63 Z"
              fill="#EA4335"
              stroke="#B91C1C"
              strokeWidth="1.8"
            />
            <circle cx="50" cy="36.5" r="5.3" fill="#FFFFFF" />
          </svg>

          {/* Bottom-left subtle map mark (only on fallback SVG so Google logo stays unobscured) */}
          <span className="pointer-events-none absolute bottom-1 left-1.5 font-sans text-[9px] font-semibold tracking-tight text-zinc-700/90">
            Peta
          </span>
        </>
      )}

      {/* Top-right heading readout */}
      {heading !== null && (
        <span className="pointer-events-none absolute top-1 right-1 rounded bg-white/85 px-1 py-0.5 font-mono text-[9px] font-bold text-zinc-800 tabular-nums shadow-xs">
          {Math.round(heading)}°
        </span>
      )}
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
  const coordText = formatGpsMapLatLong(gps.latitude, gps.longitude, coordFormat);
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
          title: 'text-[15px]',
          body: 'text-[12.5px]',
          mono: 'text-[12.5px]',
          timeLg: 'text-[13.5px]',
        },
        large: {
          title: 'text-[17px]',
          body: 'text-[14px]',
          mono: 'text-[14px]',
          timeLg: 'text-[15px]',
        },
      }
    : {
        small: {
          title: 'text-[15px] sm:text-[17px]',
          body: 'text-[12.5px] sm:text-[13.5px]',
          mono: 'text-[12.5px] sm:text-[13.5px]',
          timeLg: 'text-[13.5px] sm:text-[15px]',
        },
        medium: {
          title: 'text-[17px] sm:text-[19px]',
          body: 'text-[13.5px] sm:text-[15px]',
          mono: 'text-[13.5px] sm:text-[15px]',
          timeLg: 'text-[14.5px] sm:text-[16.5px]',
        },
        large: {
          title: 'text-[19px] sm:text-[22px]',
          body: 'text-[15px] sm:text-[17px]',
          mono: 'text-[15px] sm:text-[17px]',
          timeLg: 'text-[16px] sm:text-[18.5px]',
        },
      };

  const sz = sizeTokens[watermarkConfig.scale];
  const showLogo = watermarkConfig.showLogo !== false;
  const logoLabel = (watermarkConfig.logoText ?? 'PT Alas').trim();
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
          ? 'top-13 left-0 right-24 border-y border-r rounded-r-xl border-white/20'
          : 'inset-x-0 top-16 border-y border-white/20 sm:top-[72px]'
        : 'inset-x-0 top-0 border-b border-white/20'
      : fullscreen
        ? isCompactLandscape
          ? 'bottom-[7.5%] left-0 right-24 border-y border-r rounded-r-xl border-white/20'
          : 'inset-x-0 bottom-[calc(7.5rem+1.5%)] border-y border-white/20'
        : 'inset-x-0 bottom-[7.5%] border-y border-white/20';

    return (
      <div
        className={`pointer-events-none absolute z-20 backdrop-blur-md transition-opacity duration-150 ${stripPosClass} ${
          isCompactLandscape ? 'px-3.5 py-2' : 'px-4 py-2.5 sm:px-5 sm:py-3'
        }`}
        style={{
          backgroundColor: `rgba(12, 14, 18, ${Math.min(0.95, watermarkConfig.opacity + 0.08)})`,
          textShadow: '0 1px 3px rgba(0,0,0,0.75)',
        }}
      >
        <div className="flex items-center gap-3 sm:gap-3.5">
          {watermarkConfig.showCompassBadge && (
            <GpsMapThumbnailSvg
              latitude={gps.latitude}
              longitude={gps.longitude}
              heading={gps.heading}
              scale={watermarkConfig.scale}
              mapType={watermarkConfig.mapType ?? 'roadmap'}
              compact={isCompactLandscape}
            />
          )}

          {isLandscape ? (
            <div className="flex min-w-0 flex-1 items-center justify-between gap-4">
              <div className="min-w-0 space-y-0.5">
                <p className={`truncate font-display font-bold text-white ${sz.title}`}>
                  {gps.locationName || 'Lokasi Lapangan'}
                </p>
                {watermarkConfig.showAddress && gps.address && (
                  <p className={`line-clamp-2 leading-snug text-zinc-100/95 ${sz.body}`}>
                    {gps.address}
                  </p>
                )}
                {activityText && (
                  <p className={`line-clamp-1 font-medium leading-snug text-amber-300 ${sz.body}`}>
                    Kegiatan: {activityText}
                  </p>
                )}
                {watermarkConfig.showCoordinates && (
                  <p className={`truncate font-mono font-medium text-white/95 tabular-nums ${sz.mono}`}>
                    {coordText}
                    {watermarkConfig.showAltitude && altText ? ` · ${altText}` : ''}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-3 text-right">
                <div>
                  {!showLogo && (
                    <p className="font-sans text-[10px] font-semibold tracking-wide text-white/60">
                      GPS Map
                    </p>
                  )}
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
                {showLogo && (
                  <WatermarkLogoBadge
                    scale={watermarkConfig.scale}
                    compact={isCompactLandscape}
                    label={logoLabel}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-start justify-between gap-2">
                <p className={`line-clamp-2 font-display font-bold text-white ${sz.title}`}>
                  {gps.locationName || 'Lokasi Lapangan'}
                </p>
                {showLogo ? (
                  <WatermarkLogoBadge
                    scale={watermarkConfig.scale}
                    compact={isCompactLandscape}
                    label={logoLabel}
                  />
                ) : (
                  <span className="shrink-0 font-sans text-[10px] font-semibold text-white/60">
                    GPS Map
                  </span>
                )}
              </div>
              {watermarkConfig.showAddress && gps.address && (
                <p className={`line-clamp-2 leading-snug text-zinc-100/95 ${sz.body}`}>
                  {gps.address}
                </p>
              )}
              {activityText && (
                <p className={`line-clamp-1 font-medium leading-snug text-amber-300 ${sz.body}`}>
                  Kegiatan: {activityText}
                </p>
              )}
              {watermarkConfig.showCoordinates && (
                <p className={`truncate font-mono font-medium text-white/95 tabular-nums ${sz.mono}`}>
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
                <p className={`truncate font-medium text-amber-200 ${sz.body}`}>
                  {watermarkConfig.customNote.trim()}
                </p>
              )}
            </div>
          )}
        </div>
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

  const cornerMaxWidthClass = isCompactLandscape
    ? 'max-w-[66%]'
    : isLandscape
      ? 'max-w-[62%] sm:max-w-[630px]'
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
        <div className={`flex items-start justify-between gap-2.5 ${isRight ? 'flex-row-reverse' : ''}`}>
          <div className="min-w-0 flex-1">
            {watermarkConfig.showDateTime && (
              <p className={`font-mono font-bold text-amber-300 tabular-nums ${sz.timeLg}`}>
                {formattedTime.combined}
              </p>
            )}
            <p className={`mt-0.5 font-display font-semibold text-white ${sz.title}`}>
              {gps.locationName || 'Lokasi Lapangan'}
            </p>
          </div>
          {showLogo && (
            <WatermarkLogoBadge
              scale={watermarkConfig.scale}
              compact={isCompactLandscape}
              label={logoLabel}
            />
          )}
        </div>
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

  // Default: 'card' (GPS Map Camera layout: Left Square Street Map + Right Dark Translucent Info Panel)
  return (
    <div
      className={`pointer-events-none absolute z-20 flex items-stretch gap-2 ${cornerMaxWidthClass} transition-all duration-150 ${posClasses[watermarkConfig.position]}`}
    >
      {watermarkConfig.showCompassBadge && (
        <GpsMapThumbnailSvg
          latitude={gps.latitude}
          longitude={gps.longitude}
          heading={gps.heading}
          scale={watermarkConfig.scale}
          mapType={watermarkConfig.mapType ?? 'roadmap'}
          compact={isCompactLandscape}
        />
      )}

      <div
        className={`min-w-0 flex-1 rounded-lg border border-white/20 shadow-lg backdrop-blur-md ${
          isCompactLandscape ? 'px-3 py-2' : 'px-3.5 py-2.5 sm:px-4 sm:py-3'
        }`}
        style={{
          backgroundColor: `rgba(12, 14, 18, ${watermarkConfig.opacity})`,
          textShadow: '0 1px 3px rgba(0,0,0,0.8)',
        }}
      >
        <div className="space-y-0.5">
          <div className="flex items-start justify-between gap-2.5">
            <p className={`truncate font-display font-bold leading-tight text-white ${sz.title}`}>
              {gps.locationName || 'Lokasi Lapangan'}
            </p>
            {showLogo ? (
              <WatermarkLogoBadge
                scale={watermarkConfig.scale}
                compact={isCompactLandscape}
                label={logoLabel}
              />
            ) : (
              <span className="shrink-0 pt-0.5 font-sans text-[10px] font-semibold tracking-tight text-white/65">
                GPS Map
              </span>
            )}
          </div>

          {watermarkConfig.showAddress && gps.address && (
            <p
              className={`${isCompactLandscape ? 'line-clamp-2' : isLandscape ? 'line-clamp-3' : 'line-clamp-3'} leading-snug text-zinc-100/95 ${sz.body}`}
            >
              {gps.address}
            </p>
          )}

          {activityText && (
            <p className={`line-clamp-2 font-medium leading-snug text-amber-300 ${sz.body}`}>
              Kegiatan: {activityText}
            </p>
          )}

          {watermarkConfig.showCoordinates && (
            <p className={`font-mono font-medium text-white/95 tabular-nums ${sz.mono}`}>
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
