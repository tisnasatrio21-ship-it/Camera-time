import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'topbar' | 'header' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'header',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleTrigger = () => {
    if (isInstallable) {
      void install();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'topbar' ? (
        <button
          type="button"
          onClick={handleTrigger}
          aria-label="Instal Aplikasi Offline"
          title="Instal Aplikasi ke Layar Utama (Mode Offline)"
          className="flex min-h-[42px] items-center gap-1.5 rounded-full border border-amber-400/55 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur-md whitespace-nowrap shrink-0 transition-colors hover:bg-amber-500/35 [@media(orientation:landscape)_and_(max-height:600px)]:min-h-[38px] [@media(orientation:landscape)_and_(max-height:600px)]:px-2.5"
        >
          <Download className="h-3.5 w-3.5 shrink-0" />
          <span className="hidden sm:inline [@media(orientation:landscape)_and_(max-height:600px)]:hidden">
            Instal
          </span>
        </button>
      ) : variant === 'card' ? (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3">
          <div className="flex items-start gap-2.5">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white">
                Pasang Aplikasi Offline (PWA)
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-300">
                Instal GeoLensa ke layar utama agar kamera, GPS, &amp; watermark PT Alas siap dipakai tanpa sinyal internet.
              </p>
              <button
                type="button"
                onClick={handleTrigger}
                className="mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {isInstallable ? 'Instal ke Layar Utama' : 'Panduan Instal iOS'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleTrigger}
          className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 whitespace-nowrap shrink-0 transition-colors hover:bg-amber-500/25"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{isInstallable ? 'Instal Aplikasi' : 'Instal iOS'}</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Panduan Instal di iPhone atau iPad"
        >
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#14161A] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-white">
                Instal GeoLensa di iPhone / iPad
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#0B0C0E] text-zinc-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="space-y-2 text-xs leading-relaxed text-zinc-300">
              <li>
                1. Ketuk tombol <strong className="text-white">Bagikan (Share)</strong> di bilah Safari.
              </li>
              <li>
                2. Gulir ke bawah lalu pilih{' '}
                <strong className="text-white">Tambahkan ke Layar Utama</strong> (Add to Home Screen).
              </li>
              <li>
                3. Ketuk <strong className="text-white">Tambah</strong> untuk membuka aplikasi secara offline.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 min-h-[40px] w-full rounded-xl bg-amber-500 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
