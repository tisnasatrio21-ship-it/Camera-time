import React from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { CapturedPhoto } from '../types/camera';
import { formatCoordinates } from '../utils/formatters';

interface GalleryViewProps {
  photos: CapturedPhoto[];
  copiedPhotoId: string | null;
  onSelectPhoto: (photo: CapturedPhoto) => void;
  onDownloadPhoto: (photo: CapturedPhoto) => void;
  onCopyCoords: (photo: CapturedPhoto) => void;
  onDeletePhoto: (id: string) => void;
  onGoToCamera: () => void;
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  photos,
  copiedPhotoId,
  onSelectPhoto,
  onDownloadPhoto,
  onCopyCoords,
  onDeletePhoto,
  onGoToCamera,
}) => {
  if (photos.length === 0) {
    return (
      <div className="flex min-h-[64vh] flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#14161A] px-6 py-16 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#0B0C0E] text-amber-400">
          <ImageIcon className="h-6 w-6" />
        </div>
        <h2 className="font-display text-xl font-semibold text-white">
          Belum Ada Foto Tersimpan
        </h2>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-400">
          Ambil foto melalui kamera atau unggah gambar untuk menempelkan keterangan koordinat GPS, tanggal, dan watermark lokasi otomatis.
        </p>
        <button
          type="button"
          onClick={onGoToCamera}
          className="mt-6 flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
        >
          <Camera className="h-4 w-4" />
          <span>Buka Kamera</span>
        </button>
      </div>
    );
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            Arsip Foto GPS
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Klik foto untuk meninjau detail koordinat atau mengatur ulang tanggal dan watermark.
          </p>
        </div>
        <p className="font-mono text-xs text-zinc-400 tabular-nums">
          {photos.length} foto tersimpan
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo) => {
          const coordText = formatCoordinates(
            photo.gps.latitude,
            photo.gps.longitude,
            photo.coordFormat
          );
          const isCopied = copiedPhotoId === photo.id;

          return (
            <article
              key={photo.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#14161A] transition-colors hover:border-white/20"
            >
              <button
                type="button"
                onClick={() => onSelectPhoto(photo)}
                className="relative aspect-[4/3] w-full overflow-hidden bg-black text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              >
                <img
                  src={photo.stampedDataUrl}
                  alt={photo.gps.locationName || 'Foto GPS'}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </button>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="truncate font-display text-base font-semibold text-white">
                    {photo.gps.locationName || 'Lokasi Lapangan'}
                  </h3>

                  {photo.watermarkConfig.activityNote?.trim() && (
                    <p className="mt-0.5 line-clamp-1 text-xs font-medium text-amber-300">
                      Kegiatan: {photo.watermarkConfig.activityNote.trim()}
                    </p>
                  )}

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400">
                    <span className="font-mono tabular-nums">
                      {photo.displayDateText}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {photo.watermarkConfig.enabled
                        ? 'Dengan Watermark'
                        : 'Tanpa Watermark'}
                    </span>
                  </div>

                  <p className="mt-1.5 truncate font-mono text-xs text-amber-300/90 tabular-nums">
                    {coordText}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectPhoto(photo)}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0C0E] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-white/25 hover:text-white"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-amber-400" />
                      <span>Atur Ulang</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onCopyCoords(photo)}
                      title="Salin Koordinat"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 bg-[#0B0C0E] text-zinc-300 transition-colors hover:border-white/25 hover:text-white"
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDownloadPhoto(photo)}
                      className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Unduh</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeletePhoto(photo.id)}
                      title="Hapus Foto"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/10 bg-[#0B0C0E] text-zinc-400 transition-colors hover:border-rose-500/40 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
