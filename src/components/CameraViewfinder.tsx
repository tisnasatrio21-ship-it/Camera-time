import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  FileText,
  Grid3X3,
  Image as ImageIcon,
  RefreshCw,
  SlidersHorizontal,
  Stamp,
  SwitchCamera,
  Timer,
  Upload,
  X,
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
import {
  formatDisplayDateTime,
  getCameraRatioBadgeLabel,
  resolveTargetAspectRatio,
} from '../utils/formatters';
import {
  ensureWatermarkLogoLoaded,
  renderPhotoToDataUrl,
} from '../utils/watermarkRenderer';
import { PWAInstallButton } from './PWAInstallButton';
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
  onOpenSettings: (tab?: 'gps' | 'datetime' | 'watermark' | 'general') => void;
  onUpdateActivityNote: (activityNote: string) => void;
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
  onUpdateActivityNote,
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
  const [isActivityModalOpen, setIsActivityModalOpen] = useState<boolean>(false);
  const [activityDraft, setActivityDraft] = useState<string>(
    watermarkConfig.activityNote ?? ''
  );
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));

  useEffect(() => {
    const updateSize = () => {
      setViewportSize({
        w: viewportRef.current?.clientWidth || window.innerWidth,
        h: viewportRef.current?.clientHeight || window.innerHeight,
      });
    };
    updateSize();
    void ensureWatermarkLogoLoaded();
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
    };
  }, []);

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

  useEffect(() => {
    if (!isActivityModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsActivityModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActivityModalOpen]);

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

      // Apply configured framing ratio (defaults to Landscape 16:9) over full-screen camera
      const vpW = viewportRef.current?.clientWidth || srcW;
      const vpH = viewportRef.current?.clientHeight || srcH;
      const targetRatio = resolveTargetAspectRatio(cameraSettings, vpW, vpH);
      const crop = computeCoverCrop(srcW, srcH, targetRatio, zoom);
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

  const vpRatio = viewportSize.h > 0 ? viewportSize.w / viewportSize.h : 16 / 9;
  const isViewportLandscape = viewportSize.w >= viewportSize.h;
  const targetRatio = resolveTargetAspectRatio(
    cameraSettings,
    viewportSize.w,
    viewportSize.h
  );
  const ratioLabel = getCameraRatioBadgeLabel(cameraSettings, isViewportLandscape);
  const showTargetFrameGuide =
    isStreamReady && Math.abs(vpRatio - targetRatio) > 0.32;
  let guideWidth = viewportSize.w * 0.92;
  let guideHeight = guideWidth / targetRatio;
  if (guideHeight > viewportSize.h * 0.72) {
    guideHeight = viewportSize.h * 0.72;
    guideWidth = guideHeight * targetRatio;
  }

  return (
    <section
      ref={viewportRef}
      className="fixed inset-0 overflow-hidden bg-black select-none"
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

      {/* Subtle corner brackets when output framing (e.g. default Landscape 16:9) differs from screen ratio */}
      {showTargetFrameGuide && (
        <div className="pointer-events-none absolute inset-0 z-15 flex items-center justify-center">
          <div
            className="relative"
            style={{ width: `${Math.round(guideWidth)}px`, height: `${Math.round(guideHeight)}px` }}
          >
            <div className="absolute top-0 left-0 h-5 w-5 border-t-2 border-l-2 border-amber-400/80" />
            <div className="absolute top-0 right-0 h-5 w-5 border-t-2 border-r-2 border-amber-400/80" />
            <div className="absolute bottom-0 left-0 h-5 w-5 border-b-2 border-l-2 border-amber-400/80" />
            <div className="absolute right-0 bottom-0 h-5 w-5 border-r-2 border-b-2 border-amber-400/80" />
          </div>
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
      <div className="pointer-events-none absolute top-0 right-0 left-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-3 pt-3 pb-7 sm:px-6 sm:pt-4 [@media(orientation:landscape)_and_(max-height:600px)]:right-[84px] [@media(orientation:landscape)_and_(max-height:600px)]:pt-2 [@media(orientation:landscape)_and_(max-height:600px)]:pb-3">
        {/* Tombol Kembali + Compact Landscape Zoom */}
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali"
            className="flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/20 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-black/70 [@media(orientation:landscape)_and_(max-height:600px)]:min-h-[38px] [@media(orientation:landscape)_and_(max-height:600px)]:px-2.5"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="[@media(orientation:landscape)_and_(max-height:600px)_and_(max-width:740px)]:hidden">
              Kembali
            </span>
          </button>

          {/* Compact Landscape Inline Zoom */}
          <div className="hidden items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-2.5 py-1.5 backdrop-blur-md [@media(orientation:landscape)_and_(max-height:600px)]:flex">
            <ZoomIn className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="w-7 font-mono text-[11px] text-white tabular-nums">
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
              className="h-1.5 w-14 cursor-pointer appearance-none rounded-lg bg-white/20 accent-amber-500 min-[740px]:w-20"
            />
          </div>
        </div>

        {/* Flash, Timer, Grid, Switch Camera & Mode Controls */}
        <div className="pointer-events-auto flex min-w-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-2">
          <button
            type="button"
            onClick={() => void handleToggleFlash()}
            aria-label={flashEnabled ? 'Matikan Flash' : 'Aktifkan Flash'}
            title="Flash"
            className={`flex min-h-[42px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors [@media(orientation:landscape)_and_(max-height:600px)]:min-h-[38px] [@media(orientation:landscape)_and_(max-height:600px)]:px-2.5 ${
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
            <span className="hidden sm:inline [@media(orientation:landscape)_and_(max-height:600px)]:hidden">
              {flashEnabled ? 'Flash Aktif' : 'Flash'}
            </span>
          </button>

          <button
            type="button"
            onClick={cycleTimer}
            aria-label="Timer Foto"
            title="Timer Rana"
            className={`flex min-h-[42px] items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors [@media(orientation:landscape)_and_(max-height:600px)]:min-h-[38px] [@media(orientation:landscape)_and_(max-height:600px)]:px-2.5 ${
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
            className={`hidden min-h-[42px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors sm:flex [@media(orientation:landscape)_and_(max-height:600px)]:flex [@media(orientation:landscape)_and_(max-height:600px)]:min-h-[38px] [@media(orientation:landscape)_and_(max-height:600px)]:px-2.5 ${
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
            className={`flex min-h-[42px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors [@media(orientation:landscape)_and_(max-height:600px)]:min-h-[38px] [@media(orientation:landscape)_and_(max-height:600px)]:px-2.5 ${
              cameraMode === 'simulation'
                ? 'border-amber-400/70 bg-amber-500/25 text-amber-300'
                : 'border-white/20 bg-black/50 text-white hover:bg-black/70'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            <span className="hidden md:inline [@media(orientation:landscape)_and_(max-height:600px)]:hidden">
              {cameraMode === 'simulation' ? 'Simulasi' : 'Lensa'}
            </span>
          </button>

          {/* Compact Landscape: Kegiatan & Unggah buttons right in top bar */}
          <button
            type="button"
            onClick={() => {
              setActivityDraft(watermarkConfig.activityNote ?? '');
              setIsActivityModalOpen(true);
            }}
            className={`hidden min-h-[38px] max-w-[100px] min-[740px]:max-w-[130px] items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors [@media(orientation:landscape)_and_(max-height:600px)]:flex ${
              watermarkConfig.activityNote?.trim()
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-white/20 bg-black/50 text-white hover:bg-black/70'
            }`}
            title="Isi Keterangan Kegiatan"
          >
            <FileText className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span className="truncate">
              {watermarkConfig.activityNote?.trim()
                ? watermarkConfig.activityNote.trim()
                : 'Kegiatan'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Unggah Foto"
            aria-label="Unggah Foto"
            className="hidden min-h-[38px] items-center gap-1 rounded-full border border-white/20 bg-black/50 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-black/70 [@media(orientation:landscape)_and_(max-height:600px)]:flex"
          >
            <Upload className="h-3.5 w-3.5" />
          </button>

          <PWAInstallButton variant="topbar" />

          {/* Quick Output Size / Orientation Selector (opens Umum settings tab) */}
          <button
            type="button"
            onClick={() => onOpenSettings('general')}
            aria-label="Setingan Umum Ukuran & Orientasi Foto"
            title="Ukuran & Orientasi Foto (Default Landscape)"
            className="flex min-h-[42px] items-center gap-1 rounded-full border border-amber-400/50 bg-black/50 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-amber-300 backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-black/70 [@media(orientation:landscape)_and_(max-height:600px)]:min-h-[38px] [@media(orientation:landscape)_and_(max-height:600px)]:px-2"
          >
            <span>{ratioLabel}</span>
          </button>

          {/* Tombol Switch Camera */}
          <button
            type="button"
            onClick={handleSwitchCamera}
            aria-label="Ganti Kamera Depan atau Belakang"
            title="Switch Camera"
            className="flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/20 bg-black/50 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-black/70 [@media(orientation:landscape)_and_(max-height:600px)]:min-h-[38px] [@media(orientation:landscape)_and_(max-height:600px)]:px-2.5"
          >
            <SwitchCamera className="h-4 w-4" />
            <span className="hidden sm:inline [@media(orientation:landscape)_and_(max-height:600px)]:hidden">
              {facingMode === 'environment' ? 'Belakang' : 'Depan'}
            </span>
          </button>
        </div>
      </div>

      {/* Compact Landscape Right-Side Shutter Rail (keeps 100% of vertical preview height clear) */}
      <div className="pointer-events-none absolute inset-y-0 right-0 z-30 hidden w-[84px] flex-col items-center justify-between bg-gradient-to-l from-black/80 via-black/45 to-transparent px-2 py-3 [@media(orientation:landscape)_and_(max-height:600px)]:flex">
        {/* Top of Rail: GPS & Watermark Quick Controls */}
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenSettings('gps')}
            aria-label="Atur GPS, Tanggal & Setingan Umum"
            title="GPS, Tanggal & Setingan Umum"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur-md transition-colors hover:border-amber-400/60 hover:bg-black/75"
          >
            <SlidersHorizontal className="h-4 w-4 text-amber-400" />
          </button>

          <button
            type="button"
            onClick={onToggleWatermark}
            aria-label="Aktifkan atau Matikan Watermark"
            title={watermarkConfig.enabled ? 'Watermark Aktif' : 'Tanpa Watermark'}
            className={`flex h-10 w-10 items-center justify-center rounded-full border backdrop-blur-md transition-colors ${
              watermarkConfig.enabled
                ? 'border-amber-400/60 bg-amber-500/25 text-amber-300'
                : 'border-white/20 bg-black/50 text-zinc-300 hover:text-white'
            }`}
          >
            <Stamp className="h-4 w-4" />
          </button>
        </div>

        {/* Center of Rail: Tactile Shutter Trigger */}
        <button
          type="button"
          onClick={handleShutterClick}
          disabled={!isStreamReady || countdown !== null}
          aria-label="Ambil Foto"
          className="pointer-events-auto group relative flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-full border-[3px] border-amber-500 bg-black/25 p-1 shadow-lg backdrop-blur-sm transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span className="h-full w-full rounded-full bg-white transition-colors group-hover:bg-amber-100" />
        </button>

        {/* Bottom of Rail: Gallery Thumbnail */}
        <button
          type="button"
          onClick={onOpenGallery}
          aria-label="Buka Galeri"
          title={`Galeri (${photoCount} foto)`}
          className="pointer-events-auto relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-white/25 bg-black/60 backdrop-blur-md transition-colors hover:border-amber-400/70"
        >
          {latestPhoto ? (
            <img
              src={latestPhoto.stampedDataUrl}
              alt="Hasil foto terakhir"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          ) : (
            <ImageIcon className="h-4 w-4 text-zinc-400" />
          )}
          <span className="absolute right-0 bottom-0 rounded-tl-md bg-black/80 px-1 font-mono text-[9px] font-bold text-amber-300 tabular-nums">
            {photoCount}
          </span>
        </button>
      </div>

      {/* Bottom Floating Shutter & Action Deck (Portrait & Large Screens) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pt-5 pb-3.5 sm:px-6 [@media(orientation:landscape)_and_(max-height:600px)]:hidden">
        <div className="pointer-events-auto mx-auto flex max-w-3xl flex-col gap-2">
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
              onClick={() => {
                setActivityDraft(watermarkConfig.activityNote ?? '');
                setIsActivityModalOpen(true);
              }}
              className={`flex min-h-[38px] max-w-[160px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md whitespace-nowrap shrink-0 transition-colors ${
                watermarkConfig.activityNote?.trim()
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-black/45 text-white hover:bg-black/70'
              }`}
              title="Isi Keterangan Kegiatan"
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span className="truncate">
                {watermarkConfig.activityNote?.trim()
                  ? watermarkConfig.activityNote.trim()
                  : 'Kegiatan'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-black/45 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-black/70"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Unggah Foto</span>
              <span className="sm:hidden">Unggah</span>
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
              className="group relative flex h-[66px] w-[66px] shrink-0 items-center justify-center rounded-full border-[3px] border-amber-500 bg-black/25 p-1 shadow-lg backdrop-blur-sm transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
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
                onClick={() => onOpenSettings('gps')}
                aria-label="Atur GPS, Tanggal & Setingan Umum"
                className="flex min-h-[48px] items-center gap-2 rounded-full border border-white/20 bg-black/55 px-3.5 py-2 text-xs font-medium text-white backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:border-amber-400/60 hover:bg-black/75"
              >
                <SlidersHorizontal className="h-4 w-4 text-amber-400" />
                <span className="hidden sm:inline">Pengaturan</span>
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

      {/* Quick Activity Description Modal over Camera */}
      {isActivityModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Keterangan Kegiatan"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#14161A] p-4 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-semibold text-white">
                  Keterangan Kegiatan
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Akan tampil otomatis di watermark foto
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsActivityModalOpen(false)}
                aria-label="Tutup"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#0B0C0E] text-zinc-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <textarea
              rows={3}
              maxLength={140}
              autoFocus
              value={activityDraft}
              onChange={(e) => setActivityDraft(e.target.value)}
              placeholder="Contoh: Survei lapangan / Pemeriksaan titik lokasi tahap 1"
              className="w-full resize-none rounded-xl border border-white/15 bg-[#0B0C0E] px-3 py-2.5 text-sm leading-relaxed text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
              <span>Maksimal 140 karakter</span>
              <span className="font-mono tabular-nums">{activityDraft.length}/140</span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setActivityDraft('');
                  onUpdateActivityNote('');
                  setIsActivityModalOpen(false);
                }}
                className="min-h-[40px] rounded-xl border border-white/10 bg-[#0B0C0E] px-3.5 py-2 text-xs font-medium text-zinc-300 transition-colors hover:text-white"
              >
                Kosongkan
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateActivityNote(activityDraft);
                  setIsActivityModalOpen(false);
                }}
                className="min-h-[40px] rounded-xl bg-amber-500 px-5 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
              >
                Simpan Keterangan
              </button>
            </div>
          </div>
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
