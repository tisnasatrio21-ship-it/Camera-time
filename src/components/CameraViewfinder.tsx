import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  FlipHorizontal2,
  Grid3X3,
  Image as ImageIcon,
  RefreshCw,
  Stamp,
  Timer,
  Upload,
  ZoomIn,
} from 'lucide-react';
import {
  AspectRatio,
  CameraSettings,
  CapturedPhoto,
  DateTimeConfig,
  GpsData,
  WatermarkConfig,
} from '../types/camera';
import { formatDisplayDateTime } from '../utils/formatters';
import { renderPhotoToDataUrl } from '../utils/watermarkRenderer';
import { WatermarkOverlay } from './WatermarkOverlay';

const DEMO_SCENERY_URL = '/src/assets/images/camera_demo_scenery_1796881916444.jpg';

interface CameraViewfinderProps {
  gps: GpsData;
  dateTimeConfig: DateTimeConfig;
  watermarkConfig: WatermarkConfig;
  cameraSettings: CameraSettings;
  latestPhoto: CapturedPhoto | null;
  liveNow: Date;
  onUpdateCameraSettings: (patch: Partial<CameraSettings>) => void;
  onToggleWatermark: () => void;
  onCaptureComplete: (photo: CapturedPhoto) => void;
  onOpenGallery: () => void;
  onUploadFile: (file: File) => void;
}

const ASPECT_RATIO_NUMERIC: Record<AspectRatio, number> = {
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '1:1': 1,
  '3:4': 3 / 4,
};

const ASPECT_CONTAINER_CLASS: Record<AspectRatio, string> = {
  '16:9': 'aspect-video max-w-full',
  '4:3': 'aspect-[4/3] max-w-full',
  '1:1': 'aspect-square max-h-[62vh]',
  '3:4': 'aspect-[3/4] max-h-[62vh]',
};

export const CameraViewfinder: React.FC<CameraViewfinderProps> = ({
  gps,
  dateTimeConfig,
  watermarkConfig,
  cameraSettings,
  latestPhoto,
  liveNow,
  onUpdateCameraSettings,
  onToggleWatermark,
  onCaptureComplete,
  onOpenGallery,
  onUploadFile,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const demoImgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraMode, setCameraMode] = useState<'live' | 'simulation'>('live');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(true);
  const [zoom, setZoom] = useState<number>(1);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isFlashing, setIsFlashing] = useState<boolean>(false);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    setIsStartingCamera(true);
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Peramban tidak mendukung akses kamera langsung.');
      setIsStartingCamera(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraMode('live');
    } catch {
      setCameraError(
        'Akses kamera belum diizinkan atau perangkat kamera tidak terdeteksi.'
      );
    } finally {
      setIsStartingCamera(false);
    }
  }, [facingMode, stopStream]);

  useEffect(() => {
    if (cameraMode === 'live') {
      void startCamera();
    } else {
      stopStream();
      setIsStartingCamera(false);
    }
    return () => {
      stopStream();
    };
  }, [cameraMode, startCamera, stopStream]);

  const computeCenterCrop = (
    srcW: number,
    srcH: number,
    targetRatio: number,
    zoomLevel: number
  ) => {
    const srcRatio = srcW / srcH;
    let baseW = srcW;
    let baseH = srcH;

    if (srcRatio > targetRatio) {
      baseW = srcH * targetRatio;
      baseH = srcH;
    } else {
      baseW = srcW;
      baseH = srcW / targetRatio;
    }

    const cropW = baseW / zoomLevel;
    const cropH = baseH / zoomLevel;
    const cropX = (srcW - cropW) / 2;
    const cropY = (srcH - cropH) / 2;

    return { cropX, cropY, cropWidth: cropW, cropHeight: cropH };
  };

  const executeCapture = useCallback(() => {
    setIsCapturing(true);
    setIsFlashing(true);
    window.setTimeout(() => setIsFlashing(false), 300);

    try {
      let source: HTMLVideoElement | HTMLImageElement | null = null;
      let srcW = 0;
      let srcH = 0;
      let mirror = false;

      if (cameraMode === 'live' && videoRef.current && videoRef.current.videoWidth > 0) {
        source = videoRef.current;
        srcW = videoRef.current.videoWidth;
        srcH = videoRef.current.videoHeight;
        mirror = facingMode === 'user' && cameraSettings.mirrorFront;
      } else if (demoImgRef.current && demoImgRef.current.naturalWidth > 0) {
        source = demoImgRef.current;
        srcW = demoImgRef.current.naturalWidth;
        srcH = demoImgRef.current.naturalHeight;
      }

      if (!source || srcW === 0 || srcH === 0) {
        setIsCapturing(false);
        return;
      }

      const targetRatio = ASPECT_RATIO_NUMERIC[cameraSettings.aspectRatio];
      const crop = computeCenterCrop(srcW, srcH, targetRatio, zoom);
      const captureNow = new Date();

      const rawRender = renderPhotoToDataUrl({
        source,
        sourceWidth: srcW,
        sourceHeight: srcH,
        ...crop,
        mirror,
        gps,
        coordFormat: cameraSettings.coordFormat,
        dateTimeConfig,
        watermarkConfig: { ...watermarkConfig, enabled: false },
        referenceDate: captureNow,
      });

      const stampedRender = watermarkConfig.enabled
        ? renderPhotoToDataUrl({
            source,
            sourceWidth: srcW,
            sourceHeight: srcH,
            ...crop,
            mirror,
            gps,
            coordFormat: cameraSettings.coordFormat,
            dateTimeConfig,
            watermarkConfig,
            referenceDate: captureNow,
          })
        : rawRender;

      const formatted = formatDisplayDateTime(dateTimeConfig, captureNow);

      const captured: CapturedPhoto = {
        id: `geo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        rawDataUrl: rawRender.dataUrl,
        stampedDataUrl: stampedRender.dataUrl,
        width: stampedRender.width,
        height: stampedRender.height,
        createdAt: captureNow.getTime(),
        displayDateText: formatted.combined,
        gps: { ...gps },
        coordFormat: cameraSettings.coordFormat,
        dateTimeConfig: { ...dateTimeConfig },
        watermarkConfig: { ...watermarkConfig },
      };

      onCaptureComplete(captured);
    } finally {
      setIsCapturing(false);
    }
  }, [
    cameraMode,
    cameraSettings,
    dateTimeConfig,
    facingMode,
    gps,
    onCaptureComplete,
    watermarkConfig,
    zoom,
  ]);

  const handleShutterClick = () => {
    if (isCapturing || countdown !== null) return;
    if (cameraMode === 'live' && cameraError) return;

    if (cameraSettings.timerSeconds === 0) {
      executeCapture();
      return;
    }

    let remaining: number = cameraSettings.timerSeconds;
    setCountdown(remaining);
    const interval = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(interval);
        setCountdown(null);
        executeCapture();
      } else {
        setCountdown(remaining);
      }
    }, 1000);
  };

  const cycleTimer = () => {
    const order: Array<0 | 3 | 5> = [0, 3, 5];
    const next = order[(order.indexOf(cameraSettings.timerSeconds) + 1) % order.length];
    onUpdateCameraSettings({ timerSeconds: next });
  };

  const ratios: AspectRatio[] = ['4:3', '16:9', '1:1', '3:4'];

  const isStreamReady =
    cameraMode === 'simulation' || (!isStartingCamera && !cameraError);

  return (
    <section className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#14161A] p-3 sm:p-4">
      {/* Top Optical Toolbar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-1 rounded-lg bg-[#0B0C0E] p-1">
          {ratios.map((ratio) => (
            <button
              key={ratio}
              type="button"
              onClick={() => onUpdateCameraSettings({ aspectRatio: ratio })}
              className={`min-h-[36px] rounded-md px-2.5 py-1 font-mono text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                cameraSettings.aspectRatio === ratio
                  ? 'bg-amber-500 text-zinc-950'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {ratio}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              onUpdateCameraSettings({ showGrid: !cameraSettings.showGrid })
            }
            title="Garis Bantu 3x3"
            className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              cameraSettings.showGrid
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-[#0B0C0E] text-zinc-400 hover:text-white'
            }`}
          >
            <Grid3X3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Grid</span>
          </button>

          <button
            type="button"
            onClick={cycleTimer}
            title="Timer Rana"
            className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              cameraSettings.timerSeconds > 0
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-[#0B0C0E] text-zinc-400 hover:text-white'
            }`}
          >
            <Timer className="h-3.5 w-3.5" />
            <span>{cameraSettings.timerSeconds === 0 ? 'Off' : `${cameraSettings.timerSeconds}s`}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))
            }
            title="Balik Lensa"
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0C0E] px-2.5 py-1.5 text-xs font-medium text-zinc-300 whitespace-nowrap shrink-0 transition-colors hover:border-white/20 hover:text-white"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {facingMode === 'environment' ? 'Belakang' : 'Depan'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setCameraMode((prev) => (prev === 'live' ? 'simulation' : 'live'))
            }
            className={`flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              cameraMode === 'simulation'
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-[#0B0C0E] text-zinc-300 hover:text-white'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{cameraMode === 'simulation' ? 'Simulasi' : 'Lensa'}</span>
          </button>
        </div>
      </div>

      {/* Center Viewfinder Frame */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl bg-[#07080A] p-2 sm:p-4">
        <div
          className={`relative w-full overflow-hidden rounded-lg border border-white/15 bg-black shadow-2xl transition-all duration-200 ${ASPECT_CONTAINER_CLASS[cameraSettings.aspectRatio]}`}
        >
          {/* Video feed */}
          <video
            ref={videoRef}
            playsInline
            muted
            className={`h-full w-full object-cover transition-transform duration-150 ${
              cameraMode === 'live' && !cameraError ? 'block' : 'hidden'
            }`}
            style={{
              transform: `scale(${zoom}) ${
                facingMode === 'user' && cameraSettings.mirrorFront ? 'scaleX(-1)' : ''
              }`,
            }}
          />

          {/* Simulation fallback image */}
          <img
            ref={demoImgRef}
            src={DEMO_SCENERY_URL}
            alt="Pemandangan simulasi kamera GPS"
            referrerPolicy="no-referrer"
            className={`h-full w-full object-cover transition-transform duration-150 ${
              cameraMode === 'simulation' ? 'block' : 'hidden'
            }`}
            style={{ transform: `scale(${zoom})` }}
          />

          {/* Camera permission / unavailable state */}
          {cameraMode === 'live' && (isStartingCamera || cameraError) && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0B0C0E]/95 p-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-[#14161A] text-amber-400">
                <Camera className="h-6 w-6" />
              </div>
              {isStartingCamera ? (
                <>
                  <p className="font-display text-base font-semibold text-white">
                    Mengaktifkan Lensa Kamera...
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-zinc-400">
                    Izinkan akses kamera pada peramban agar pratinjau langsung tampil.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-display text-base font-semibold text-white">
                    Kamera Tidak Tersedia
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-400">
                    {cameraError} Anda dapat mencoba ulang, mengunggah foto dari perangkat, atau menggunakan Mode Simulasi untuk menguji watermark GPS.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void startCamera()}
                      className="flex min-h-[42px] items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 whitespace-nowrap transition-colors hover:bg-amber-400"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Coba Ulang Kamera
                    </button>
                    <button
                      type="button"
                      onClick={() => setCameraMode('simulation')}
                      className="flex min-h-[42px] items-center gap-2 rounded-lg border border-white/15 bg-[#14161A] px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-white/10"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      Pakai Mode Simulasi
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex min-h-[42px] items-center gap-2 rounded-lg border border-white/15 bg-[#14161A] px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-white/10"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Unggah Foto
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* 3x3 Rule of Thirds Grid */}
          {cameraSettings.showGrid && isStreamReady && (
            <div className="pointer-events-none absolute inset-0 z-10 grid grid-cols-3 grid-rows-3">
              <div className="border-r border-b border-white/15" />
              <div className="border-r border-b border-white/15" />
              <div className="border-b border-white/15" />
              <div className="border-r border-b border-white/15" />
              <div className="border-r border-b border-white/15" />
              <div className="border-b border-white/15" />
              <div className="border-r border-white/15" />
              <div className="border-r border-white/15" />
              <div />
            </div>
          )}

          {/* Subtle optical corner reticle */}
          {isStreamReady && (
            <div className="pointer-events-none absolute inset-3 z-10">
              <span className="absolute top-0 left-0 h-3 w-3 border-t border-l border-white/35" />
              <span className="absolute top-0 right-0 h-3 w-3 border-t border-r border-white/35" />
              <span className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-white/35" />
              <span className="absolute bottom-0 right-0 h-3 w-3 border-b border-r border-white/35" />
            </div>
          )}

          {/* Live Watermark Preview */}
          {isStreamReady && (
            <WatermarkOverlay
              gps={gps}
              coordFormat={cameraSettings.coordFormat}
              dateTimeConfig={dateTimeConfig}
              watermarkConfig={watermarkConfig}
              liveNow={liveNow}
            />
          )}

          {/* Countdown overlay */}
          {countdown !== null && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/45 backdrop-blur-[2px]">
              <span className="font-mono text-7xl font-bold text-amber-400 tabular-nums drop-shadow-lg">
                {countdown}
              </span>
            </div>
          )}

          {/* Shutter flash */}
          {isFlashing && (
            <div className="animate-shutter-flash pointer-events-none absolute inset-0 z-40 bg-white" />
          )}
        </div>
      </div>

      {/* Bottom Zoom & Shutter Deck */}
      <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
        {/* Zoom bar */}
        <div className="flex items-center justify-between gap-4 px-1">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <ZoomIn className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono tabular-nums">{zoom.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={1}
            max={3}
            step={0.1}
            value={zoom}
            aria-label="Pembesaran Lensa"
            onChange={(e) => setZoom(parseFloat(e.target.value))}
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-white/10 accent-amber-500"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0C0E] px-2.5 py-1 text-xs font-medium text-zinc-300 whitespace-nowrap shrink-0 transition-colors hover:border-white/20 hover:text-white"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Unggah Foto</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
              e.target.value = '';
            }}
          />
        </div>

        {/* Tactile Shutter Row */}
        <div className="flex items-center justify-between gap-4 px-2 pb-1">
          {/* Latest capture thumbnail */}
          <button
            type="button"
            onClick={onOpenGallery}
            className="group flex min-h-[48px] items-center gap-2.5 rounded-xl border border-white/10 bg-[#0B0C0E] p-1.5 pr-3 text-left transition-colors hover:border-white/25"
          >
            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-zinc-900">
              {latestPhoto ? (
                <img
                  src={latestPhoto.stampedDataUrl}
                  alt="Hasil foto terakhir"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-zinc-600">
                  <ImageIcon className="h-4 w-4" />
                </div>
              )}
            </div>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-white group-hover:text-amber-300">
                Galeri
              </p>
              <p className="font-mono text-[11px] text-zinc-400 tabular-nums">
                {latestPhoto ? 'Lihat hasil' : 'Belum ada foto'}
              </p>
            </div>
          </button>

          {/* Primary Shutter Trigger */}
          <button
            type="button"
            onClick={handleShutterClick}
            disabled={!isStreamReady || countdown !== null}
            aria-label="Ambil Foto"
            className="group relative flex h-[68px] w-[68px] shrink-0 items-center justify-center rounded-full border-[3px] border-amber-500 p-1 transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="h-full w-full rounded-full bg-white transition-colors group-hover:bg-amber-100" />
          </button>

          {/* Quick Watermark Toggle */}
          <button
            type="button"
            onClick={onToggleWatermark}
            className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              watermarkConfig.enabled
                ? 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-[#0B0C0E] text-zinc-400 hover:text-white'
            }`}
          >
            <Stamp className="h-4 w-4" />
            <span>{watermarkConfig.enabled ? 'Watermark Aktif' : 'Tanpa Watermark'}</span>
          </button>
        </div>
      </div>
    </section>
  );
};
