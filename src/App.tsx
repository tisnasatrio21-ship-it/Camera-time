import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Download, X } from 'lucide-react';
import { CameraViewfinder } from './components/CameraViewfinder';
import { ControlPanel, InspectorTab } from './components/ControlPanel';
import { GalleryView } from './components/GalleryView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhotoEditorModal } from './components/PhotoEditorModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import {
  CameraSettings,
  CapturedPhoto,
  CoordFormat,
  DateTimeConfig,
  GpsData,
  GpsMode,
  GpsStatus,
  WatermarkConfig,
} from './types/camera';
import {
  formatCoordinates,
  formatDisplayDateTime,
  reverseGeocode,
} from './utils/formatters';
import {
  deleteCapturedPhoto,
  getDefaultPreferences,
  loadCapturedPhotos,
  loadPreferences,
  saveCapturedPhoto,
  savePreferences,
} from './utils/storage';
import { renderDataUrlWithWatermark } from './utils/watermarkRenderer';

type AppView = 'camera' | 'gallery';

export default function App() {
  const initialPrefs = useRef(loadPreferences());

  const [activeView, setActiveView] = useState<AppView>('camera');
  const [isSettingsDrawerOpen, setIsSettingsDrawerOpen] = useState<boolean>(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<InspectorTab>('gps');

  const [gpsMode, setGpsMode] = useState<GpsMode>(initialPrefs.current.gpsMode);
  const [gpsStatus, setGpsStatus] = useState<GpsStatus>(
    initialPrefs.current.gpsMode === 'manual' ? 'manual' : 'searching'
  );
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gps, setGps] = useState<GpsData>(initialPrefs.current.manualGps);
  const [isGeocoding, setIsGeocoding] = useState<boolean>(false);

  const [dateTimeConfig, setDateTimeConfig] = useState<DateTimeConfig>(
    initialPrefs.current.dateTimeConfig
  );
  const [watermarkConfig, setWatermarkConfig] = useState<WatermarkConfig>(
    initialPrefs.current.watermarkConfig
  );
  const [cameraSettings, setCameraSettings] = useState<CameraSettings>(
    initialPrefs.current.cameraSettings
  );

  const [liveNow, setLiveNow] = useState<Date>(() => new Date());
  const [photos, setPhotos] = useState<CapturedPhoto[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<CapturedPhoto | null>(null);
  const [copiedPhotoId, setCopiedPhotoId] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);

  const lastGeocodedRef = useRef<{ lat: number; lng: number } | null>(null);
  const topUploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Live 1-second clock tick for viewfinder & realtime date display
  useEffect(() => {
    const timer = window.setInterval(() => {
      setLiveNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Close settings drawer on Escape
  useEffect(() => {
    if (!isSettingsDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSettingsDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsDrawerOpen]);

  // Load saved gallery photos from IndexedDB
  useEffect(() => {
    void loadCapturedPhotos().then((loaded) => {
      setPhotos(loaded);
    });
  }, []);

  // Persist user preferences to localStorage
  useEffect(() => {
    savePreferences({
      gpsMode,
      manualGps: gps,
      dateTimeConfig,
      watermarkConfig,
      cameraSettings,
    });
  }, [cameraSettings, dateTimeConfig, gps, gpsMode, watermarkConfig]);

  const performReverseGeocode = useCallback(
    async (lat: number, lng: number, force = false) => {
      const prev = lastGeocodedRef.current;
      if (
        !force &&
        prev &&
        Math.abs(prev.lat - lat) < 0.00035 &&
        Math.abs(prev.lng - lng) < 0.00035
      ) {
        return;
      }

      lastGeocodedRef.current = { lat, lng };
      setIsGeocoding(true);
      const result = await reverseGeocode(lat, lng);
      setIsGeocoding(false);

      if (result) {
        setGps((current) => ({
          ...current,
          locationName: result.locationName,
          address: result.address,
          addressParts: result.addressParts,
        }));
      }
    },
    []
  );

  const requestCurrentGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsError(
        'Peramban tidak mendukung GPS. Beralih ke mode manual untuk mengisi koordinat.'
      );
      return;
    }

    setGpsStatus('searching');
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, altitude, accuracy, heading } =
          position.coords;
        setGpsStatus('locked');
        setGpsError(null);
        setGps((prev) => ({
          ...prev,
          latitude,
          longitude,
          altitude: altitude ?? prev.altitude,
          accuracy: accuracy ?? null,
          heading: heading ?? prev.heading,
          updatedAt: Date.now(),
        }));
        void performReverseGeocode(latitude, longitude, true);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('denied');
          setGpsError(
            'Izin lokasi belum diaktifkan. Anda tetap bisa memakai koordinat manual pada tab Lokasi GPS.'
          );
        } else {
          setGpsStatus('unavailable');
          setGpsError(
            'Sinyal GPS belum ditemukan. Pastikan lokasi perangkat aktif atau gunakan Atur Manual.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 10000,
      }
    );
  }, [performReverseGeocode]);

  // Watch live GPS coordinates when in auto mode
  useEffect(() => {
    if (gpsMode !== 'auto') {
      setGpsStatus('manual');
      setGpsError(null);
      return;
    }

    if (!navigator.geolocation) {
      setGpsStatus('unavailable');
      setGpsError('Peramban tidak mendukung layanan GPS.');
      return;
    }

    setGpsStatus('searching');
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, altitude, accuracy, heading } =
          position.coords;
        setGpsStatus('locked');
        setGpsError(null);
        setGps((prev) => ({
          ...prev,
          latitude,
          longitude,
          altitude: altitude ?? prev.altitude,
          accuracy: accuracy ?? null,
          heading: heading ?? prev.heading,
          updatedAt: Date.now(),
        }));
        void performReverseGeocode(latitude, longitude);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsStatus('denied');
          setGpsError(
            'Izin lokasi belum diaktifkan. Anda tetap bisa mengatur koordinat & alamat secara manual.'
          );
        } else {
          setGpsStatus('unavailable');
          setGpsError(
            'Sinyal GPS sedang lemah. Menampilkan koordinat terakhir yang tersimpan.'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 15000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [gpsMode, performReverseGeocode]);

  const handleCaptureComplete = async (photo: CapturedPhoto) => {
    setPhotos((prev) => [photo, ...prev]);
    await saveCapturedPhoto(photo);
  };

  const handleUploadImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const rawDataUrl = reader.result;
      if (typeof rawDataUrl !== 'string') return;

      const now = new Date();
      try {
        const stamped = await renderDataUrlWithWatermark(
          rawDataUrl,
          gps,
          cameraSettings.coordFormat,
          dateTimeConfig,
          watermarkConfig,
          now
        );
        const formatted = formatDisplayDateTime(dateTimeConfig, now);

        const uploadedPhoto: CapturedPhoto = {
          id: `geo_up_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          rawDataUrl,
          stampedDataUrl: watermarkConfig.enabled ? stamped.dataUrl : rawDataUrl,
          width: stamped.width,
          height: stamped.height,
          createdAt: now.getTime(),
          displayDateText: formatted.combined,
          gps: { ...gps },
          coordFormat: cameraSettings.coordFormat,
          dateTimeConfig: { ...dateTimeConfig },
          watermarkConfig: { ...watermarkConfig },
        };

        setPhotos((prev) => [uploadedPhoto, ...prev]);
        await saveCapturedPhoto(uploadedPhoto);
        setSelectedPhoto(uploadedPhoto);
      } catch {
        // Ignore invalid image files
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPhoto = (photo: CapturedPhoto) => {
    const link = document.createElement('a');
    const safeName = (photo.gps.locationName || 'geolensa')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.href = photo.stampedDataUrl;
    link.download = `${safeName || 'geolensa'}-${photo.createdAt}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyCoords = async (photo: CapturedPhoto) => {
    const text = formatCoordinates(
      photo.gps.latitude,
      photo.gps.longitude,
      photo.coordFormat
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPhotoId(photo.id);
      window.setTimeout(() => setCopiedPhotoId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSaveUpdatedPhoto = async (updated: CapturedPhoto) => {
    setPhotos((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    await saveCapturedPhoto(updated);
  };

  const handleDeletePhoto = async (id: string) => {
    setPhotos((prev) => prev.filter((item) => item.id !== id));
    await deleteCapturedPhoto(id);
  };

  const handleResetDefaults = () => {
    const defaults = getDefaultPreferences();
    setGpsMode(defaults.gpsMode);
    setDateTimeConfig(defaults.dateTimeConfig);
    setWatermarkConfig(defaults.watermarkConfig);
    setCameraSettings(defaults.cameraSettings);
  };

  const latestPhoto = photos[0] ?? null;

  return (
    <div className="min-h-screen bg-[#0B0C0E] text-[#F4F4F5]">
      <OfflineIndicator />
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm flex items-center justify-center gap-3">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
          <button
            type="button"
            onClick={() => setGmpQuotaExceeded(false)}
            aria-label="Tutup pemberitahuan kuota"
            className="shrink-0 rounded p-0.5 text-amber-900 hover:bg-amber-200/60"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {activeView === 'camera' ? (
        <>
          <CameraViewfinder
            gps={gps}
            dateTimeConfig={dateTimeConfig}
            watermarkConfig={watermarkConfig}
            cameraSettings={cameraSettings}
            latestPhoto={latestPhoto}
            photoCount={photos.length}
            liveNow={liveNow}
            onUpdateCameraSettings={(patch) =>
              setCameraSettings((prev) => ({ ...prev, ...patch }))
            }
            onToggleWatermark={() =>
              setWatermarkConfig((prev) => ({
                ...prev,
                enabled: !prev.enabled,
              }))
            }
            onCaptureComplete={(photo) => void handleCaptureComplete(photo)}
            onBack={() => {
              setIsSettingsDrawerOpen(false);
              setActiveView('gallery');
            }}
            onOpenGallery={() => {
              setIsSettingsDrawerOpen(false);
              setActiveView('gallery');
            }}
            onOpenSettings={(tab) => {
              setSettingsInitialTab(tab ?? 'gps');
              setIsSettingsDrawerOpen(true);
            }}
            onUpdateActivityNote={(activityNote) =>
              setWatermarkConfig((prev) => ({
                ...prev,
                activityNote,
                showActivityNote: true,
              }))
            }
            onUploadFile={handleUploadImageFile}
          />

          {/* Floating Translucent Settings Drawer over Full-Screen Camera */}
          {isSettingsDrawerOpen && (
            <div className="fixed inset-0 z-40 flex items-end justify-end bg-black/50 backdrop-blur-[2px] lg:items-stretch">
              <div
                className="absolute inset-0"
                onClick={() => setIsSettingsDrawerOpen(false)}
                aria-hidden="true"
              />
              <div className="relative z-10 flex max-h-[84dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-white/15 bg-[#14161A]/95 shadow-2xl backdrop-blur-xl lg:max-h-none lg:h-full lg:w-[400px] lg:rounded-none lg:border-t-0 lg:border-l">
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-white">
                      Pengaturan Kamera, GPS & Watermark
                    </h2>
                    <p className="text-[11px] text-zinc-400">
                      Ukuran default Landscape · Perubahan langsung aktif
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsSettingsDrawerOpen(false)}
                    aria-label="Tutup Pengaturan"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#0B0C0E] text-zinc-300 transition-colors hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3">
                  <ControlPanel
                    gpsMode={gpsMode}
                    gpsStatus={gpsStatus}
                    gpsError={gpsError}
                    gps={gps}
                    isGeocoding={isGeocoding}
                    coordFormat={cameraSettings.coordFormat}
                    dateTimeConfig={dateTimeConfig}
                    watermarkConfig={watermarkConfig}
                    cameraSettings={cameraSettings}
                    liveNow={liveNow}
                    initialTab={settingsInitialTab}
                    onChangeGpsMode={setGpsMode}
                    onRefreshGps={requestCurrentGps}
                    onUpdateGpsData={(patch) =>
                      setGps((prev) => ({
                        ...prev,
                        ...patch,
                        updatedAt: Date.now(),
                      }))
                    }
                    onChangeCoordFormat={(format: CoordFormat) =>
                      setCameraSettings((prev) => ({ ...prev, coordFormat: format }))
                    }
                    onLookupAddressFromCoords={(lat, lng) =>
                      void performReverseGeocode(lat, lng, true)
                    }
                    onUpdateDateTimeConfig={(patch) =>
                      setDateTimeConfig((prev) => ({ ...prev, ...patch }))
                    }
                    onUpdateWatermarkConfig={(patch) =>
                      setWatermarkConfig((prev) => ({ ...prev, ...patch }))
                    }
                    onUpdateCameraSettings={(patch) =>
                      setCameraSettings((prev) => ({ ...prev, ...patch }))
                    }
                    onResetDefaults={handleResetDefaults}
                  />
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* Clean 3-Zone Top Bar on Gallery View */}
          <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0C0E]/90 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6">
              {/* Zone 1: Brand Wordmark */}
              <button
                type="button"
                onClick={() => setActiveView('camera')}
                className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
              >
                GeoLensa
              </button>

              {/* Zone 2: Clean Single-Line Nav Links */}
              <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => setActiveView('camera')}
                  className="py-1 text-zinc-400 whitespace-nowrap shrink-0 transition-colors hover:text-white"
                >
                  Kamera
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('gallery')}
                  className="border-b-2 border-amber-500 py-1 text-white whitespace-nowrap shrink-0"
                >
                  Galeri ({photos.length})
                </button>

                <button
                  type="button"
                  onClick={() => topUploadInputRef.current?.click()}
                  className="hidden py-1 text-zinc-400 whitespace-nowrap shrink-0 transition-colors hover:text-white sm:inline-block"
                >
                  Unggah Foto
                </button>

                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="hidden py-1 text-zinc-400 whitespace-nowrap shrink-0 transition-colors hover:text-white md:inline-block"
                >
                  Reset Pengaturan
                </button>
              </nav>

              {/* Zone 3: Install & Primary Action */}
              <div className="flex shrink-0 items-center gap-2">
                <PWAInstallButton variant="header" />
                {latestPhoto ? (
                  <button
                    type="button"
                    onClick={() => handleDownloadPhoto(latestPhoto)}
                    className="flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 whitespace-nowrap shrink-0 transition-colors hover:bg-amber-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh Terakhir</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveView('camera')}
                    className="flex min-h-[40px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 whitespace-nowrap shrink-0 transition-colors hover:bg-amber-400"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Buka Kamera</span>
                  </button>
                )}
              </div>
            </div>
            <input
              ref={topUploadInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleUploadImageFile(file);
                e.target.value = '';
              }}
            />
          </header>

          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
            <GalleryView
              photos={photos}
              copiedPhotoId={copiedPhotoId}
              onSelectPhoto={setSelectedPhoto}
              onDownloadPhoto={handleDownloadPhoto}
              onCopyCoords={(photo) => void handleCopyCoords(photo)}
              onDeletePhoto={(id) => void handleDeletePhoto(id)}
              onGoToCamera={() => setActiveView('camera')}
            />
          </main>
        </>
      )}

      {selectedPhoto && (
        <PhotoEditorModal
          photo={selectedPhoto}
          onClose={() => setSelectedPhoto(null)}
          onSaveUpdatedPhoto={handleSaveUpdatedPhoto}
          onDownloadPhoto={handleDownloadPhoto}
          onDeletePhoto={(id) => void handleDeletePhoto(id)}
        />
      )}
    </div>
  );
}
