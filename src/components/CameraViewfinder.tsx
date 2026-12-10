import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Grid3X3,
  Image as ImageIcon,
  RefreshCw,
  SlidersHorizontal,
  Stamp,
  SwitchCamera,
  Timer,
  Upload,
  Zap,
  ZapOff,
  ZoomIn,
} from 'lucide-react';
import {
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
  photoCount: number;
  liveNow: Date;
  onUpdateCameraSettings: (patch: Partial<CameraSettings>) => void;
  onToggleWatermark: () => void;
  onCaptureComplete: (photo: CapturedPhoto) => void;
  onBack: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  onUploadFile: (file: File) => void;
}

export const CameraViewfinder: React.FC<CameraViewfinderProps> = ({
  gps,
  dateTimeConfig,
  watermarkConfig,
  cameraSettings,
  latestPhoto,
  photoCount,
  liveNow,
  onUpdateCameraSettings,
  onToggleWatermark,
  onCaptureComplete,
  onBack,
  onOpenGallery,
  onOpenSettings,
  onUploadFile,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const demoImgRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraMode, setCameraMode] = useState<'live' | 'simulation'>('live');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isStartingCamera, setIsStartingCamera] = useState<boolean>(true);
  const [flashEnabled, setFlashEnabled] = useState<boolean>(false);
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isFlashing, setIsFlashing] = useState<boolean>(false);
  const [screenFlashActive, setScreenFlashActive] = useState<boolean>(false);
  const [isCapturing, setIsCapturing] = useState<boolean>(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setTorchSupported(false);
  }, []);

  const applyTorchConstraint = useCallback(
    async (stream: MediaStream | null, enabled: boolean) => {
      if (!stream) return;
      const track = stream.getVideoTracks()[0];
      if (!track) return;
      try {
        const capabilities = track.getCapabilities?.() as
          | (MediaTrackCapabilities & { torch?: boolean })
          | undefined;
        if (capabilities?.torch) {
          setTorchSupported(true);
          await track.applyConstraints({
            advanced: [{ torch: enabled } as unknown as MediaTrackConstraintSet],
          });
        } else {
          setTorchSupported(false);
        }
      } catch {
        setTorchSupported(false);
      }
    },
    []
  );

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
      await applyTorchConstraint(stream, flashEnabled && facingMode === 'environment');
    } catch {
      setCameraError(
        'Akses kamera belum diizinkan atau perangkat kamera tidak terdeteksi.'
      );
    } finally {
      setIsStartingCamera(false);
    }
  }, [applyTorchConstraint, facingMode, flashEnabled, stopStream]);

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

  const handleToggleFlash = async () => {
    const next = !flashEnabled;
    setFlashEnabled(next);
    if (cameraMode === 'live' && facingMode === 'environment') {
      await applyTorchConstraint(streamRef.current, next);
    }
  };

  const handleSwitchCamera = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const computeCoverCrop = (
    srcW: number,
    srcH: number,
    viewportRatio: number,
    zoomLevel: number
  ) => {
    const srcRatio = srcW / srcH;
    let baseW = srcW;
    let baseH = srcH;

    if (srcRatio > viewportRatio) {
      baseW = srcH * viewportRatio;
      baseH = srcH;
    } else {
      baseW = srcW;
      baseH = srcW / viewportRatio;
    }

    const cropW = baseW / zoomLevel;
    const cropH = baseH / zoomLevel;
    const cropX = (srcW - cropW) / 2;
    const cropY = (srcH - cropH) / 2;

    return { cropX, cropY, cropWidth: cropW, cropHeight: cropH };
  };

  const performFrameCapture = useCallback(() => {
    setIsFlashing(true);
    window.setTimeout(() => setIsFlashing(false), 260);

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
        return;
      }

      // Preserve the visible edge-to-edge camera framing & orientation
      const vpW = viewportRef.current?.clientWidth || srcW;
      const vpH = viewportRef.current?.clientHeight || srcH;
      const viewportRatio = vpW / vpH;
      const crop = computeCoverCrop(srcW, srcH, viewportRatio, zoom);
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
      setScreenFlashActive(false);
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

  const executeCapture = useCallback(() => {
    setIsCapturing(true);
    // Use brief screen illumination flash when flash is ON and hardware torch is unavailable
    if (flashEnabled && (!torchSupported || facingMode === 'user')) {
      setScreenFlashActive(true);
      window.setTimeout(() => {
        performFrameCapture();
      }, 140);
    } else {
      performFrameCapture();
    }
  }, [facingMode, flashEnabled, performFrameCapture, torchSupported]);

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
    const next =
      order[(order.indexOf(cameraSettings.timerSeconds) + 1) % order.length];
    onUpdateCameraSettings({ timerSeconds: next });
  };

  const isStreamReady =
    cameraMode === 'simulation' || (!isStartingCamera && !cameraError);

  return (
    <section
      ref={viewportRef}
      className="fixed inset-0 h-[100dvh] w-screen overflow-hidden bg-black select-none"
    >
      {/* Full-Screen Edge-to-Edge Live Camera Preview (object-fit: cover) */}
      <video
        ref={videoRef}
        playsInline
        muted
        className={`absolute inset-0 h-full w-full object-cover transition-transform duration-150 ${
          cameraMode === 'live' && !cameraError ? 'block' : 'hidden'
        }`}
        style={{
          transform: `scale(${zoom}) ${
            facingMode === 'user' && cameraSettings.mirrorFront ? 'scaleX(-1)' : ''
          }`,
        }}
      />

      {/* Full-Screen Edge-to-Edge Simulation View (object-fit: cover) */}
      <img
        ref={demoImgRef}
        src={DEMO_SCENERY_URL}
        alt="Pemandangan simulasi kamera GPS"
        referrerPolicy="no-referrer"
        className={`absolute inset-0 h-full w-full object-cover transition-transform duration-150 ${
          cameraMode === 'simulation' ? 'block' : 'hidden'
        }`}
        style={{ transform: `scale(${zoom})` }}
      />

      {/* Camera Permission / Unavailable Fallback */}
      {cameraMode === 'live' && (isStartingCamera || cameraError) && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0B0C0E]/95 p-6 text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/15 bg-[#14161A] text-amber-400">
            <Camera className="h-7 w-7" />
          </div>
          {isStartingCamera ? (
            <>
              <p className="font-display text-lg font-semibold text-white">
                Mengaktifkan Lensa Kamera...
              </p>
              <p className="mt-1.5 max-w-sm text-xs text-zinc-400">
                Izinkan akses kamera pada peramban agar pratinjau layar penuh tampil.
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-lg font-semibold text-white">
                Kamera Tidak Tersedia
              </p>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-zinc-400">
                {cameraError} Anda dapat mencoba ulang, mengunggah foto dari perangkat, atau menggunakan Mode Simulasi untuk menguji watermark GPS.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 whitespace-nowrap transition-colors hover:bg-amber-400"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Coba Ulang Kamera</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCameraMode('simulation')}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#14161A] px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-white/10"
                >
                  <ImageIcon className="h-4 w-4" />
                  <span>Pakai Mode Simulasi</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#14161A] px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-white/10"
                >
                  <Upload className="h-4 w-4" />
                  <span>Unggah Foto</span>
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 3x3 Rule of Thirds Grid Overlay */}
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

      {/* Live Watermark Preview (offset cleanly from top/bottom HUD) */}
      {isStreamReady && (
        <WatermarkOverlay
          gps={gps}
          coordFormat={cameraSettings.coordFormat}
          dateTimeConfig={dateTimeConfig}
          watermarkConfig={watermarkConfig}
          liveNow={liveNow}
          fullscreen
        />
      )}

      {/* Top Floating Camera Controls Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-3 pt-3 pb-8 sm:px-6 sm:pt-4">
        {/* Tombol Kembali */}
        <button
          type="button"
          onClick={onBack}
          aria-label="Kembali"
          className="pointer-events-auto flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-black/50 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-black/70"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali</span>
        </button>

        {/* Flash, Timer, Grid, Switch Camera & Mode Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => void handleToggleFlash()}
            aria-label={flashEnabled ? 'Matikan Flash' : 'Aktifkan Flash'}
            title="Flash"
            className={`flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors ${
              flashEnabled
                ? 'border-amber-400/70 bg-amber-500/25 text-amber-300'
                : 'border-white/20 bg-black/50 text-white hover:bg-black/70'
            }`}
          >
            {flashEnabled ? (
              <Zap className="h-4 w-4 fill-amber-300" />
            ) : (
              <ZapOff className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">
              {flashEnabled ? 'Flash Aktif' : 'Flash'}
            </span>
          </button>

          <button
            type="button"
            onClick={cycleTimer}
            aria-label="Timer Foto"
            title="Timer Rana"
            className={`flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 py-2 font-mono text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors ${
              cameraSettings.timerSeconds > 0
                ? 'border-amber-400/70 bg-amber-500/25 text-amber-300'
                : 'border-white/20 bg-black/50 text-white hover:bg-black/70'
            }`}
          >
            <Timer className="h-4 w-4" />
            <span>
              {cameraSettings.timerSeconds === 0
                ? 'Off'
                : `${cameraSettings.timerSeconds}s`}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateCameraSettings({ showGrid: !cameraSettings.showGrid })
            }
            aria-label="Garis Bantu Grid"
            title="Garis Bantu 3x3"
            className={`hidden min-h-[44px] items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors sm:flex ${
              cameraSettings.showGrid
                ? 'border-amber-400/70 bg-amber-500/25 text-amber-300'
                : 'border-white/20 bg-black/50 text-white hover:bg-black/70'
            }`}
          >
            <Grid3X3 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              setCameraMode((prev) => (prev === 'live' ? 'simulation' : 'live'))
            }
            aria-label="Ubah Sumber Lensa atau Simulasi"
            title="Lensa / Simulasi"
            className={`flex min-h-[44px] items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors ${
              cameraMode === 'simulation'
                ? 'border-amber-400/70 bg-amber-500/25 text-amber-300'
                : 'border-white/20 bg-black/50 text-white hover:bg-black/70'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            <span className="hidden md:inline">
              {cameraMode === 'simulation' ? 'Simulasi' : 'Lensa'}
            </span>
          </button>

          {/* Tombol Switch Camera */}
          <button
            type="button"
            onClick={handleSwitchCamera}
            aria-label="Ganti Kamera Depan atau Belakang"
            title="Switch Camera"
            className="flex min-h-[44px] items-center gap-1.5 rounded-full border border-white/20 bg-black/50 px-3 py-2 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-black/70"
          >
            <SwitchCamera className="h-4 w-4" />
            <span className="hidden sm:inline">
              {facingMode === 'environment' ? 'Belakang' : 'Depan'}
            </span>
          </button>
        </div>
      </div>

      {/* Bottom Floating Shutter & Action Deck */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pt-8 pb-5 sm:px-6">
        <div className="pointer-events-auto mx-auto flex max-w-3xl flex-col gap-3">
          {/* Compact Zoom & Upload Strip */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-2 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 backdrop-blur-md">
              <ZoomIn className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span className="w-8 font-mono text-xs text-white tabular-nums">
                {zoom.toFixed(1)}×
              </span>
              <input
                type="range"
                min={1}
                max={3}
                step={0.1}
                value={zoom}
                aria-label="Pembesaran Lensa"
                onChange={(e) => setZoom(parseFloat(e.target.value))}
                className="h-1.5 flex-1 cursor-pointer appearance-none rounded-lg bg-white/20 accent-amber-500"
              />
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-black/70"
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

          {/* Primary Shutter Row */}
          <div className="flex items-center justify-between gap-3">
            {/* Left: Gallery Thumbnail */}
            <button
              type="button"
              onClick={onOpenGallery}
              className="group flex min-h-[48px] items-center gap-2.5 rounded-full border border-white/20 bg-black/50 p-1.5 pr-3.5 text-left backdrop-blur-md transition-colors hover:border-white/35"
            >
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-zinc-900">
                {latestPhoto ? (
                  <img
                    src={latestPhoto.stampedDataUrl}
                    alt="Hasil foto terakhir"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-zinc-500">
                    <ImageIcon className="h-4 w-4" />
                  </div>
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-white group-hover:text-amber-300">
                  Galeri
                </p>
                <p className="font-mono text-[11px] text-zinc-300 tabular-nums">
                  {photoCount} foto
                </p>
              </div>
            </button>

            {/* Center: Tactile Shutter Trigger */}
            <button
              type="button"
              onClick={handleShutterClick}
              disabled={!isStreamReady || countdown !== null}
              aria-label="Ambil Foto"
              className="group relative flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full border-[3px] border-amber-500 bg-black/25 p-1 shadow-lg backdrop-blur-sm transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <span className="h-full w-full rounded-full bg-white transition-colors group-hover:bg-amber-100" />
            </button>

            {/* Right: Quick Watermark Toggle + GPS/Date/Watermark Settings Drawer */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleWatermark}
                aria-label="Aktifkan atau Matikan Watermark"
                title={watermarkConfig.enabled ? 'Watermark Aktif' : 'Tanpa Watermark'}
                className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full border px-3 backdrop-blur-md transition-colors ${
                  watermarkConfig.enabled
                    ? 'border-amber-400/60 bg-amber-500/25 text-amber-300'
                    : 'border-white/20 bg-black/50 text-zinc-300 hover:text-white'
                }`}
              >
                <Stamp className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Atur GPS, Tanggal & Watermark"
                className="flex min-h-[48px] items-center gap-2 rounded-full border border-white/20 bg-black/55 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:border-amber-400/60 hover:bg-black/75"
              >
                <SlidersHorizontal className="h-4 w-4 text-amber-400" />
                <span className="hidden sm:inline">GPS & Tanggal</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Countdown Overlay */}
      {countdown !== null && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-[2px]">
          <span className="font-mono text-7xl font-bold text-amber-400 tabular-nums drop-shadow-lg">
            {countdown}
          </span>
        </div>
      )}

      {/* Screen Illumination Flash (when hardware torch is unavailable) */}
      {screenFlashActive && (
        <div className="pointer-events-none absolute inset-0 z-50 bg-white/95" />
      )}

      {/* Shutter Flash */}
      {isFlashing && !screenFlashActive && (
        <div className="animate-shutter-flash pointer-events-none absolute inset-0 z-50 bg-white" />
      )}
    </section>
  );
};
