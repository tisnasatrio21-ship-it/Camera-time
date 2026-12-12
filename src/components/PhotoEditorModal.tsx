import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  CapturedPhoto,
  DateTimeConfig,
  GpsData,
  StaticMapType,
  WatermarkConfig,
  WatermarkPosition,
  WatermarkStyle,
} from '../types/camera';
import {
  formatCoordinates,
  formatDisplayDateTime,
  getLocalDateInputValue,
  getLocalTimeInputValue,
} from '../utils/formatters';
import { renderDataUrlWithWatermark } from '../utils/watermarkRenderer';

interface PhotoEditorModalProps {
  photo: CapturedPhoto;
  onClose: () => void;
  onSaveUpdatedPhoto: (updated: CapturedPhoto) => Promise<void>;
  onDownloadPhoto: (photo: CapturedPhoto) => void;
  onDeletePhoto: (id: string) => void;
}

export const PhotoEditorModal: React.FC<PhotoEditorModalProps> = ({
  photo,
  onClose,
  onSaveUpdatedPhoto,
  onDownloadPhoto,
  onDeletePhoto,
}) => {
  const [gps, setGps] = useState<GpsData>(photo.gps);
  const [dateTimeConfig, setDateTimeConfig] = useState<DateTimeConfig>(() => {
    if (photo.dateTimeConfig.mode === 'manual') {
      return photo.dateTimeConfig;
    }
    const createdDate = new Date(photo.createdAt);
    return {
      ...photo.dateTimeConfig,
      mode: 'manual',
      manualDate: getLocalDateInputValue(createdDate),
      manualTime: getLocalTimeInputValue(createdDate),
    };
  });
  const [watermarkConfig, setWatermarkConfig] = useState<WatermarkConfig>(
    photo.watermarkConfig
  );
  const [previewUrl, setPreviewUrl] = useState<string>(photo.stampedDataUrl);
  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    const renderPreview = async () => {
      setIsRendering(true);
      try {
        const result = await renderDataUrlWithWatermark(
          photo.rawDataUrl,
          gps,
          photo.coordFormat,
          dateTimeConfig,
          watermarkConfig,
          new Date(photo.createdAt)
        );
        if (!cancelled) {
          setPreviewUrl(result.dataUrl);
        }
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    };
    void renderPreview();
    return () => {
      cancelled = true;
    };
  }, [
    dateTimeConfig,
    gps,
    photo.coordFormat,
    photo.createdAt,
    photo.rawDataUrl,
    watermarkConfig,
  ]);

  const handleApplyAndSave = async () => {
    const formatted = formatDisplayDateTime(
      dateTimeConfig,
      new Date(photo.createdAt)
    );
    const updated: CapturedPhoto = {
      ...photo,
      stampedDataUrl: previewUrl,
      displayDateText: formatted.combined,
      gps,
      dateTimeConfig,
      watermarkConfig,
    };
    await onSaveUpdatedPhoto(updated);
    onClose();
  };

  const handleCopy = async () => {
    const text = `${gps.latitude.toFixed(6)}, ${gps.longitude.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const currentPhotoForDownload: CapturedPhoto = {
    ...photo,
    stampedDataUrl: previewUrl,
    gps,
    dateTimeConfig,
    watermarkConfig,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Editor Watermark & Tanggal Foto"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#14161A] shadow-2xl lg:flex-row">
        {/* Left: Full Image Preview */}
        <div className="relative flex flex-1 items-center justify-center bg-[#07080A] p-4 sm:p-6">
          <img
            src={previewUrl}
            alt={gps.locationName || 'Pratinjau Foto'}
            referrerPolicy="no-referrer"
            className="max-h-[55vh] w-auto max-w-full rounded-lg object-contain shadow-xl lg:max-h-[80vh]"
          />
          {isRendering && (
            <div className="absolute top-4 left-4 flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/75 px-3 py-1.5 text-xs text-zinc-200">
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-400" />
              <span>Memperbarui watermark...</span>
            </div>
          )}
        </div>

        {/* Right: Re-stamp Controls */}
        <div className="flex w-full flex-col border-t border-white/10 lg:w-[380px] lg:border-t-0 lg:border-l">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-white">
                Atur Ulang Foto
              </h2>
              <p className="font-mono text-xs text-zinc-400 tabular-nums">
                {photo.width} × {photo.height} px
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#0B0C0E] text-zinc-300 transition-colors hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {/* Watermark Toggle */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5">
              <span className="text-xs font-semibold text-white">
                Tampilkan Watermark Lokasi
              </span>
              <input
                type="checkbox"
                checked={watermarkConfig.enabled}
                onChange={(e) =>
                  setWatermarkConfig((prev) => ({
                    ...prev,
                    enabled: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            {/* Date & Time */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Tanggal Foto
                </label>
                <input
                  type="date"
                  value={dateTimeConfig.manualDate}
                  onChange={(e) =>
                    setDateTimeConfig((prev) => ({
                      ...prev,
                      mode: 'manual',
                      manualDate: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 font-mono text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">
                  Jam Foto
                </label>
                <input
                  type="time"
                  step={1}
                  value={dateTimeConfig.manualTime}
                  onChange={(e) =>
                    setDateTimeConfig((prev) => ({
                      ...prev,
                      mode: 'manual',
                      manualTime: e.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 font-mono text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Keterangan Kegiatan */}
            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Keterangan Kegiatan
              </label>
              <textarea
                rows={2}
                maxLength={140}
                value={watermarkConfig.activityNote ?? ''}
                onChange={(e) =>
                  setWatermarkConfig((prev) => ({
                    ...prev,
                    activityNote: e.target.value,
                    showActivityNote: true,
                  }))
                }
                placeholder="Contoh: Survei lapangan / Pemeriksaan proyek"
                className="w-full resize-none rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs leading-relaxed text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
              />
            </div>

            {/* Location Name & Address */}
            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Nama Tempat
              </label>
              <input
                type="text"
                value={gps.locationName}
                onChange={(e) =>
                  setGps((prev) => ({ ...prev, locationName: e.target.value }))
                }
                className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">
                Alamat Lengkap
              </label>
              <textarea
                rows={3}
                value={gps.address}
                onChange={(e) =>
                  setGps((prev) => ({ ...prev, address: e.target.value }))
                }
                className="w-full resize-none rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs leading-relaxed text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            {/* Coordinates */}
            <div className="rounded-xl border border-white/10 bg-[#0B0C0E] p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">Koordinat GPS</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 text-[11px] font-medium text-amber-400 hover:text-amber-300"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1 font-mono text-xs text-amber-300 tabular-nums">
                {formatCoordinates(gps.latitude, gps.longitude, photo.coordFormat)}
              </p>
            </div>

            {/* Style & Position */}
            {watermarkConfig.enabled && (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs text-zinc-400">
                    Gaya Watermark
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'card', label: 'GPS Map' },
                        { id: 'strip', label: 'Pita' },
                        { id: 'minimal', label: 'Minimalis' },
                      ] as Array<{ id: WatermarkStyle; label: string }>
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          setWatermarkConfig((prev) => ({ ...prev, style: s.id }))
                        }
                        className={`min-h-[36px] rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                          watermarkConfig.style === s.id
                            ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                            : 'border-white/10 bg-[#0B0C0E] text-zinc-300'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {watermarkConfig.showCompassBadge && (
                  <div className="space-y-1.5">
                    <label className="block text-xs text-zinc-400">
                      Jenis Peta Google
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'roadmap', label: 'Jalan' },
                          { id: 'satellite', label: 'Satelit' },
                          { id: 'hybrid', label: 'Hybrid' },
                          { id: 'terrain', label: 'Medan' },
                        ] as Array<{ id: StaticMapType; label: string }>
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setWatermarkConfig((prev) => ({
                              ...prev,
                              mapType: m.id,
                            }))
                          }
                          className={`min-h-[34px] rounded-lg border px-1.5 py-1 text-[11px] font-medium transition-colors ${
                            (watermarkConfig.mapType ?? 'roadmap') === m.id
                              ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                              : 'border-white/10 bg-[#0B0C0E] text-zinc-300'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs text-zinc-400">Posisi</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: 'bottom-left', label: 'Bawah Kiri' },
                        { id: 'bottom-right', label: 'Bawah Kanan' },
                        { id: 'top-left', label: 'Atas Kiri' },
                        { id: 'top-right', label: 'Atas Kanan' },
                      ] as Array<{ id: WatermarkPosition; label: string }>
                    ).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() =>
                          setWatermarkConfig((prev) => ({
                            ...prev,
                            position: pos.id,
                          }))
                        }
                        className={`min-h-[36px] rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                          watermarkConfig.position === pos.id
                            ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                            : 'border-white/10 bg-[#0B0C0E] text-zinc-300'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-zinc-400">
                    Catatan Tambahan
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={watermarkConfig.customNote}
                    onChange={(e) =>
                      setWatermarkConfig((prev) => ({
                        ...prev,
                        customNote: e.target.value,
                      }))
                    }
                    placeholder="Tambahkan keterangan foto..."
                    className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </>
            )}
          </div>

          {/* Footer Actions */}
          <div className="space-y-2 border-t border-white/10 p-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleApplyAndSave}
                className="min-h-[42px] rounded-xl border border-white/15 bg-[#0B0C0E] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/10"
              >
                Simpan Perubahan
              </button>
              <button
                type="button"
                onClick={() => onDownloadPhoto(currentPhotoForDownload)}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh Foto</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onDeletePhoto(photo.id);
                onClose();
              }}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-rose-400 transition-colors hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Hapus Foto Ini</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
