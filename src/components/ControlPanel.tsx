import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Compass,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sliders,
  Stamp,
} from 'lucide-react';
import {
  AddressParts,
  AspectRatio,
  CameraSettings,
  CoordFormat,
  DateFormatPreset,
  DateTimeConfig,
  GpsData,
  GpsMode,
  GpsStatus,
  PhotoOrientation,
  StaticMapType,
  TimezoneLabel,
  WatermarkConfig,
  WatermarkPosition,
  WatermarkScale,
  WatermarkStyle,
} from '../types/camera';
import {
  formatAddressFromParts,
  formatCoordinates,
  formatDisplayDateTime,
  getLocalDateInputValue,
  getLocalTimeInputValue,
  LOCATION_PRESETS,
} from '../utils/formatters';
import { PWAInstallButton } from './PWAInstallButton';

export type InspectorTab = 'gps' | 'datetime' | 'watermark' | 'general';

interface ControlPanelProps {
  gpsMode: GpsMode;
  gpsStatus: GpsStatus;
  gpsError: string | null;
  gps: GpsData;
  isGeocoding: boolean;
  coordFormat: CoordFormat;
  dateTimeConfig: DateTimeConfig;
  watermarkConfig: WatermarkConfig;
  cameraSettings: CameraSettings;
  liveNow: Date;
  initialTab?: InspectorTab;
  onChangeGpsMode: (mode: GpsMode) => void;
  onRefreshGps: () => void;
  onUpdateGpsData: (patch: Partial<GpsData>) => void;
  onChangeCoordFormat: (format: CoordFormat) => void;
  onLookupAddressFromCoords: (lat: number, lng: number) => void;
  onUpdateDateTimeConfig: (patch: Partial<DateTimeConfig>) => void;
  onUpdateWatermarkConfig: (patch: Partial<WatermarkConfig>) => void;
  onUpdateCameraSettings: (patch: Partial<CameraSettings>) => void;
  onResetDefaults?: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  gpsMode,
  gpsStatus,
  gpsError,
  gps,
  isGeocoding,
  coordFormat,
  dateTimeConfig,
  watermarkConfig,
  cameraSettings,
  liveNow,
  initialTab = 'gps',
  onChangeGpsMode,
  onRefreshGps,
  onUpdateGpsData,
  onChangeCoordFormat,
  onLookupAddressFromCoords,
  onUpdateDateTimeConfig,
  onUpdateWatermarkConfig,
  onUpdateCameraSettings,
  onResetDefaults,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const formattedDatePreview = formatDisplayDateTime(dateTimeConfig, liveNow);

  const gpsStatusLabel: Record<GpsStatus, string> = {
    idle: 'Menunggu GPS',
    searching: 'Mencari satelit GPS...',
    locked: 'Sinyal GPS terkunci',
    denied: 'Izin lokasi ditolak',
    unavailable: 'GPS tidak tersedia',
    manual: 'Koordinat diatur manual',
  };

  const shiftManualDays = (deltaDays: number) => {
    const base = new Date(`${dateTimeConfig.manualDate}T${dateTimeConfig.manualTime || '12:00:00'}`);
    const target = Number.isNaN(base.getTime()) ? new Date() : base;
    target.setDate(target.getDate() + deltaDays);
    onUpdateDateTimeConfig({
      mode: 'manual',
      manualDate: getLocalDateInputValue(target),
    });
  };

  const setManualToNow = () => {
    const now = new Date();
    onUpdateDateTimeConfig({
      mode: 'manual',
      manualDate: getLocalDateInputValue(now),
      manualTime: getLocalTimeInputValue(now),
    });
  };

  return (
    <aside className="flex flex-col rounded-2xl border border-white/10 bg-[#14161A]">
      {/* Tab Navigation */}
      <div className="grid grid-cols-4 gap-1 border-b border-white/10 p-2">
        <button
          type="button"
          onClick={() => setActiveTab('gps')}
          className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
            activeTab === 'gps'
              ? 'bg-amber-500 text-zinc-950 font-semibold'
              : 'text-zinc-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          <MapPin className="h-3.5 w-3.5 shrink-0" />
          <span>Lokasi</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('datetime')}
          className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
            activeTab === 'datetime'
              ? 'bg-amber-500 text-zinc-950 font-semibold'
              : 'text-zinc-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          <CalendarClock className="h-3.5 w-3.5 shrink-0" />
          <span>Tanggal</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('watermark')}
          className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
            activeTab === 'watermark'
              ? 'bg-amber-500 text-zinc-950 font-semibold'
              : 'text-zinc-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Stamp className="h-3.5 w-3.5 shrink-0" />
          <span>Cap</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('general')}
          className={`flex min-h-[42px] items-center justify-center gap-1 rounded-xl px-1.5 py-2 text-[11px] font-medium whitespace-nowrap transition-colors sm:text-xs ${
            activeTab === 'general'
              ? 'bg-amber-500 text-zinc-950 font-semibold'
              : 'text-zinc-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          <Sliders className="h-3.5 w-3.5 shrink-0" />
          <span>Umum</span>
        </button>
      </div>

      {/* Tab Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
        {activeTab === 'gps' && (
          <div className="space-y-5">
            {/* Mode Switch */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-zinc-300">
                  Sumber Lokasi
                </label>
                <span className="text-xs text-zinc-400">
                  {gpsStatusLabel[gpsStatus]}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#0B0C0E] p-1">
                <button
                  type="button"
                  onClick={() => onChangeGpsMode('auto')}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    gpsMode === 'auto'
                      ? 'bg-[#1E2127] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  GPS Otomatis
                </button>
                <button
                  type="button"
                  onClick={() => onChangeGpsMode('manual')}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    gpsMode === 'manual'
                      ? 'bg-[#1E2127] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Atur Manual
                </button>
              </div>
            </div>

            {gpsError && gpsMode === 'auto' && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
                {gpsError}
              </div>
            )}

            {/* Live Coordinate Readout */}
            <div className="space-y-2 border-y border-white/10 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-zinc-400">Koordinat Aktif</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeCoordFormat(
                        coordFormat === 'decimal' ? 'dms' : 'decimal'
                      )
                    }
                    className="rounded-md border border-white/10 bg-[#0B0C0E] px-2 py-1 font-mono text-[11px] text-zinc-300 hover:text-white"
                  >
                    {coordFormat === 'decimal' ? 'Desimal' : 'DMS'}
                  </button>
                  {gpsMode === 'auto' && (
                    <button
                      type="button"
                      onClick={onRefreshGps}
                      className="flex items-center gap-1 rounded-md border border-white/10 bg-[#0B0C0E] px-2 py-1 text-[11px] text-amber-400 hover:text-amber-300"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Perbarui</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="font-mono text-sm font-semibold text-amber-300 tabular-nums">
                {formatCoordinates(gps.latitude, gps.longitude, coordFormat)}
              </p>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-zinc-400 tabular-nums">
                <span>
                  {gps.altitude !== null
                    ? `Ketinggian ${Math.round(gps.altitude)} mdpl`
                    : 'Ketinggian —'}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {gps.accuracy !== null
                    ? `Akurasi ±${Math.round(gps.accuracy)}m`
                    : 'Mode Manual'}
                </span>
              </div>
            </div>

            {/* Editable Location Title & Address */}
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="location-name"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Nama Tempat / Proyek
                </label>
                <input
                  id="location-name"
                  type="text"
                  value={gps.locationName}
                  onChange={(e) =>
                    onUpdateGpsData({ locationName: e.target.value })
                  }
                  placeholder="Contoh: Lokasi Survei Utara"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="activity-note-gps"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Keterangan Kegiatan
                </label>
                <textarea
                  id="activity-note-gps"
                  rows={2}
                  maxLength={140}
                  value={watermarkConfig.activityNote ?? ''}
                  onChange={(e) =>
                    onUpdateWatermarkConfig({
                      activityNote: e.target.value,
                      showActivityNote: true,
                    })
                  }
                  placeholder="Contoh: Survei lapangan / Pemasangan titik koordinat tahap 1"
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs leading-relaxed text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="location-address"
                    className="text-xs font-medium text-zinc-300"
                  >
                    Alamat Lokasi
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onLookupAddressFromCoords(gps.latitude, gps.longitude)
                    }
                    disabled={isGeocoding}
                    className="text-[11px] font-medium text-amber-400 hover:text-amber-300 disabled:opacity-50"
                  >
                    {isGeocoding ? 'Mencari alamat...' : 'Deteksi Alamat'}
                  </button>
                </div>
                <textarea
                  id="location-address"
                  rows={3}
                  value={gps.address}
                  onChange={(e) => onUpdateGpsData({ address: e.target.value })}
                  placeholder="Alamat lengkap akan terisi otomatis dari GPS"
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs leading-relaxed text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Structured Administrative Details: Kampung, Desa, Kecamatan, Kabupaten, Provinsi */}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#0B0C0E]/70 p-3">
                <p className="text-[11px] font-medium text-zinc-400">
                  Rincian Wilayah (Otomatis & Bisa Diedit)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'kampung', label: 'Kampung / Dusun / Jalan', span: true },
                      { key: 'desa', label: 'Desa / Kelurahan', span: false },
                      { key: 'kecamatan', label: 'Kecamatan', span: false },
                      { key: 'kabupaten', label: 'Kabupaten / Kota', span: false },
                      { key: 'provinsi', label: 'Provinsi', span: false },
                      { key: 'kodePos', label: 'Kode Pos', span: true },
                    ] as Array<{ key: keyof AddressParts; label: string; span: boolean }>
                  ).map((field) => {
                    const currentParts: AddressParts = gps.addressParts ?? {
                      kampung: '',
                      desa: '',
                      kecamatan: '',
                      kabupaten: '',
                      provinsi: '',
                      kodePos: '',
                    };
                    return (
                      <div key={field.key} className={field.span ? 'col-span-2' : ''}>
                        <label className="mb-1 block text-[11px] text-zinc-400">
                          {field.label}
                        </label>
                        <input
                          type="text"
                          value={currentParts[field.key]}
                          onChange={(e) => {
                            const updatedParts: AddressParts = {
                              ...currentParts,
                              [field.key]: e.target.value,
                            };
                            onUpdateGpsData({
                              addressParts: updatedParts,
                              address: formatAddressFromParts(updatedParts),
                            });
                          }}
                          placeholder={field.label}
                          className="w-full rounded-lg border border-white/10 bg-[#0B0C0E] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-600 focus:border-amber-500 focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Manual Coordinate Inputs */}
            {gpsMode === 'manual' && (
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="lat-input"
                      className="mb-1 block text-xs text-zinc-400"
                    >
                      Latitude
                    </label>
                    <input
                      id="lat-input"
                      type="number"
                      step="0.000001"
                      value={gps.latitude}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          onUpdateGpsData({ latitude: Math.max(-90, Math.min(90, v)) });
                        }
                      }}
                      className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="lng-input"
                      className="mb-1 block text-xs text-zinc-400"
                    >
                      Longitude
                    </label>
                    <input
                      id="lng-input"
                      type="number"
                      step="0.000001"
                      value={gps.longitude}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) {
                          onUpdateGpsData({ longitude: Math.max(-180, Math.min(180, v)) });
                        }
                      }}
                      className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="alt-input"
                      className="mb-1 block text-xs text-zinc-400"
                    >
                      Ketinggian (mdpl)
                    </label>
                    <input
                      id="alt-input"
                      type="number"
                      value={gps.altitude ?? ''}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        onUpdateGpsData({
                          altitude: Number.isFinite(v) ? v : null,
                        });
                      }}
                      placeholder="0"
                      className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="heading-input"
                      className="mb-1 block text-xs text-zinc-400"
                    >
                      Arah Kompas (°)
                    </label>
                    <input
                      id="heading-input"
                      type="number"
                      min={0}
                      max={360}
                      value={gps.heading ?? ''}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        onUpdateGpsData({
                          heading: Number.isFinite(v) ? ((v % 360) + 360) % 360 : null,
                        });
                      }}
                      placeholder="0 - 360"
                      className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 font-mono text-xs text-white tabular-nums focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Preset Locations */}
                <div>
                  <p className="mb-2 text-xs text-zinc-400">
                    Contoh Titik Lokasi Cepat
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {LOCATION_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          onUpdateGpsData({
                            ...preset.gps,
                            accuracy: null,
                            updatedAt: Date.now(),
                          })
                        }
                        className="flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0C0E] px-2.5 py-1.5 text-left text-xs text-zinc-300 transition-colors hover:border-amber-500/40 hover:text-white"
                      >
                        <Compass className="h-3 w-3 shrink-0 text-amber-400" />
                        <span className="truncate">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'datetime' && (
          <div className="space-y-5">
            {/* Live Preview */}
            <div className="rounded-xl border border-white/10 bg-[#0B0C0E] p-3.5">
              <p className="text-xs text-zinc-400">Pratinjau Cap Tanggal</p>
              <p className="mt-1 font-mono text-sm font-semibold text-amber-300 tabular-nums">
                {formattedDatePreview.combined}
              </p>
            </div>

            {/* Auto vs Manual Mode */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-300">
                Pengaturan Tanggal & Waktu
              </label>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#0B0C0E] p-1">
                <button
                  type="button"
                  onClick={() => onUpdateDateTimeConfig({ mode: 'auto' })}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    dateTimeConfig.mode === 'auto'
                      ? 'bg-[#1E2127] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Waktu Otomatis
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateDateTimeConfig({ mode: 'manual' })}
                  className={`min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    dateTimeConfig.mode === 'manual'
                      ? 'bg-[#1E2127] text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Atur Tanggal Manual
                </button>
              </div>
            </div>

            {dateTimeConfig.mode === 'manual' && (
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label
                      htmlFor="manual-date"
                      className="mb-1.5 block text-xs text-zinc-300"
                    >
                      Pilih Tanggal
                    </label>
                    <input
                      id="manual-date"
                      type="date"
                      value={dateTimeConfig.manualDate}
                      onChange={(e) =>
                        onUpdateDateTimeConfig({ manualDate: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 font-mono text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="manual-time"
                      className="mb-1.5 block text-xs text-zinc-300"
                    >
                      Pilih Jam
                    </label>
                    <input
                      id="manual-time"
                      type="time"
                      step={1}
                      value={dateTimeConfig.manualTime}
                      onChange={(e) =>
                        onUpdateDateTimeConfig({ manualTime: e.target.value })
                      }
                      className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 font-mono text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => shiftManualDays(-1)}
                    className="min-h-[34px] rounded-lg border border-white/10 bg-[#0B0C0E] px-2.5 py-1 text-xs text-zinc-300 hover:border-white/25 hover:text-white"
                  >
                    -1 Hari
                  </button>
                  <button
                    type="button"
                    onClick={setManualToNow}
                    className="min-h-[34px] rounded-lg border border-white/10 bg-[#0B0C0E] px-2.5 py-1 text-xs text-amber-300 hover:border-amber-500/40"
                  >
                    Setel Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftManualDays(1)}
                    className="min-h-[34px] rounded-lg border border-white/10 bg-[#0B0C0E] px-2.5 py-1 text-xs text-zinc-300 hover:border-white/25 hover:text-white"
                  >
                    +1 Hari
                  </button>
                </div>
              </div>
            )}

            {/* Format Presets */}
            <div className="space-y-2 border-t border-white/10 pt-4">
              <label className="block text-xs font-medium text-zinc-300">
                Format Tampilan Tanggal
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {(
                  [
                    { id: 'short', label: 'Ringkas (Kamis, 10 Des 2026)' },
                    { id: 'numeric', label: 'Angka (Kamis, 10/12/2026)' },
                    { id: 'full', label: 'Lengkap (Kamis, 10 Desember 2026)' },
                    { id: 'iso', label: 'Standar ISO (Kamis, 2026-12-10)' },
                  ] as Array<{ id: DateFormatPreset; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onUpdateDateTimeConfig({ format: item.id })}
                    className={`flex min-h-[38px] items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                      dateTimeConfig.format === item.id
                        ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                        : 'border-white/10 bg-[#0B0C0E] text-zinc-300 hover:border-white/20'
                    }`}
                  >
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Timezone & Seconds */}
            <div className="space-y-3 border-t border-white/10 pt-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Zona Waktu
                </label>
                <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#0B0C0E] p-1">
                  {(['auto', 'WIB', 'WITA', 'WIT'] as TimezoneLabel[]).map((tz) => (
                    <button
                      key={tz}
                      type="button"
                      onClick={() => onUpdateDateTimeConfig({ timezoneLabel: tz })}
                      className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                        dateTimeConfig.timezoneLabel === tz
                          ? 'bg-[#1E2127] text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {tz === 'auto' ? 'Lokal' : tz}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2.5">
                <span className="text-xs font-medium text-zinc-200">
                  Tampilkan Nama Hari
                </span>
                <input
                  type="checkbox"
                  checked={dateTimeConfig.showDayName !== false}
                  onChange={(e) =>
                    onUpdateDateTimeConfig({ showDayName: e.target.checked })
                  }
                  className="h-4 w-4 accent-amber-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2.5">
                <span className="text-xs font-medium text-zinc-200">
                  Tampilkan Detik
                </span>
                <input
                  type="checkbox"
                  checked={dateTimeConfig.showSeconds}
                  onChange={(e) =>
                    onUpdateDateTimeConfig({ showSeconds: e.target.checked })
                  }
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
            </div>
          </div>
        )}

        {activeTab === 'watermark' && (
          <div className="space-y-5">
            {/* Master Automatic Location Watermark Switch */}
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-3">
              <div>
                <p className="text-xs font-semibold text-white">
                  Watermark Lokasi Otomatis
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-300">
                  Tempelkan lokasi GPS & tanggal otomatis saat foto diambil
                </p>
              </div>
              <input
                type="checkbox"
                checked={watermarkConfig.enabled}
                onChange={(e) =>
                  onUpdateWatermarkConfig({ enabled: e.target.checked })
                }
                className="h-4 w-4 shrink-0 accent-amber-500"
              />
            </label>

            <div className={watermarkConfig.enabled ? 'space-y-5' : 'space-y-5 opacity-45 pointer-events-none'}>
              {/* Watermark Style */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-300">
                  Gaya Tampilan Watermark
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'card', label: 'GPS Map' },
                      { id: 'strip', label: 'Pita Bawah' },
                      { id: 'minimal', label: 'Minimalis' },
                    ] as Array<{ id: WatermarkStyle; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onUpdateWatermarkConfig({ style: item.id })}
                      className={`min-h-[40px] rounded-xl border px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                        watermarkConfig.style === item.id
                          ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                          : 'border-white/10 bg-[#0B0C0E] text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Position */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-300">
                  Posisi di Foto
                </label>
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
                      onClick={() => onUpdateWatermarkConfig({ position: pos.id })}
                      className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        watermarkConfig.position === pos.id
                          ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                          : 'border-white/10 bg-[#0B0C0E] text-zinc-300 hover:border-white/25'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Keterangan Kegiatan */}
              <div>
                <label
                  htmlFor="activity-note-wm"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Keterangan Kegiatan
                </label>
                <textarea
                  id="activity-note-wm"
                  rows={2}
                  maxLength={140}
                  value={watermarkConfig.activityNote ?? ''}
                  onChange={(e) =>
                    onUpdateWatermarkConfig({
                      activityNote: e.target.value,
                      showActivityNote: true,
                    })
                  }
                  placeholder="Contoh: Survei lapangan / Pemeriksaan proyek"
                  className="w-full resize-none rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs leading-relaxed text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Custom Note */}
              <div>
                <label
                  htmlFor="custom-note"
                  className="mb-1.5 block text-xs font-medium text-zinc-300"
                >
                  Catatan Tambahan (Opsional)
                </label>
                <input
                  id="custom-note"
                  type="text"
                  maxLength={60}
                  value={watermarkConfig.customNote}
                  onChange={(e) =>
                    onUpdateWatermarkConfig({ customNote: e.target.value })
                  }
                  placeholder="Contoh: Inspeksi Tahap 2 · Tim Lapangan"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                />
              </div>

              {/* Fields Toggles */}
              <div className="space-y-1.5">
                <p className="mb-2 text-xs font-medium text-zinc-300">
                  Informasi yang Ditampilkan
                </p>
                {(
                  [
                    { key: 'showActivityNote', label: 'Keterangan Kegiatan' },
                    { key: 'showCoordinates', label: 'Koordinat GPS (Lat / Lng)' },
                    { key: 'showAddress', label: 'Alamat Lokasi Otomatis' },
                    { key: 'showDateTime', label: 'Tanggal & Waktu' },
                    { key: 'showAltitude', label: 'Ketinggian (MDPL)' },
                    { key: 'showCompassBadge', label: 'Peta Lokasi Mini' },
                    { key: 'showLogo', label: 'Logo di Watermark' },
                  ] as Array<{
                    key: keyof Pick<
                      WatermarkConfig,
                      | 'showActivityNote'
                      | 'showCoordinates'
                      | 'showAddress'
                      | 'showDateTime'
                      | 'showAltitude'
                      | 'showCompassBadge'
                      | 'showLogo'
                    >;
                    label: string;
                  }>
                ).map((field) => (
                  <label
                    key={field.key}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2"
                  >
                    <span className="text-xs text-zinc-200">{field.label}</span>
                    <input
                      type="checkbox"
                      checked={
                        field.key === 'showActivityNote' || field.key === 'showLogo'
                          ? watermarkConfig[field.key] !== false
                          : Boolean(watermarkConfig[field.key])
                      }
                      onChange={(e) =>
                        onUpdateWatermarkConfig({ [field.key]: e.target.checked })
                      }
                      className="h-4 w-4 accent-amber-500"
                    />
                  </label>
                ))}
              </div>

              {watermarkConfig.showCompassBadge && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-zinc-300">
                    Jenis Peta Google
                  </label>
                  <div className="grid grid-cols-4 gap-1 rounded-xl bg-[#0B0C0E] p-1">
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
                        onClick={() => onUpdateWatermarkConfig({ mapType: m.id })}
                        className={`min-h-[34px] rounded-lg px-1.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors ${
                          (watermarkConfig.mapType ?? 'roadmap') === m.id
                            ? 'bg-[#1E2127] text-amber-300'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {watermarkConfig.showLogo !== false && (
                <div>
                  <label
                    htmlFor="logo-caption"
                    className="mb-1.5 block text-xs font-medium text-zinc-300"
                  >
                    Teks di Bawah Logo
                  </label>
                  <input
                    id="logo-caption"
                    type="text"
                    maxLength={24}
                    value={watermarkConfig.logoText ?? 'PT Alas'}
                    onChange={(e) =>
                      onUpdateWatermarkConfig({ logoText: e.target.value })
                    }
                    placeholder="PT Alas"
                    className="w-full rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>
              )}

              {/* Scale & Opacity */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                    Ukuran Teks Watermark
                  </label>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#0B0C0E] p-1">
                    {(
                      [
                        { id: 'small', label: 'Kecil' },
                        { id: 'medium', label: 'Sedang' },
                        { id: 'large', label: 'Besar' },
                      ] as Array<{ id: WatermarkScale; label: string }>
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdateWatermarkConfig({ scale: s.id })}
                        className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                          watermarkConfig.scale === s.id
                            ? 'bg-[#1E2127] text-white'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-zinc-300">
                      Kepekatan Latar Transparan
                    </span>
                    <span className="font-mono text-zinc-400 tabular-nums">
                      {Math.round(watermarkConfig.opacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={0.9}
                    step={0.05}
                    value={watermarkConfig.opacity}
                    onChange={(e) =>
                      onUpdateWatermarkConfig({
                        opacity: parseFloat(e.target.value),
                      })
                    }
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-white/10 accent-amber-500"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'general' && (
          <div className="space-y-5">
            {/* Orientation Mode (Landscape Default) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-medium text-zinc-300">
                  Orientasi Ukuran Foto
                </label>
                <span className="text-[11px] text-amber-400">
                  Default: Landscape
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'landscape', label: 'Landscape' },
                    { id: 'auto', label: 'Otomatis' },
                    { id: 'portrait', label: 'Portrait' },
                  ] as Array<{ id: PhotoOrientation; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onUpdateCameraSettings({ orientation: item.id })
                    }
                    className={`min-h-[40px] rounded-xl border px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                      cameraSettings.orientation === item.id
                        ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                        : 'border-white/10 bg-[#0B0C0E] text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-400">
                Mode Landscape memastikan hasil foto & watermark selalu mendatar (lebar) meskipun ponsel dalam posisi tegak.
              </p>
            </div>

            {/* Aspect Ratio / Output Size */}
            <div className="space-y-2 border-t border-white/10 pt-4">
              <label className="block text-xs font-medium text-zinc-300">
                Ukuran & Rasio Foto
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: '16:9', label: '16:9 Landscape (Default)' },
                    { id: '4:3', label: '4:3 Standar Kamera' },
                    { id: '1:1', label: '1:1 Persegi' },
                    { id: 'auto', label: 'Sesuai Penuh Layar' },
                  ] as Array<{ id: AspectRatio; label: string }>
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onUpdateCameraSettings({ aspectRatio: item.id })
                    }
                    className={`min-h-[40px] rounded-xl border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                      cameraSettings.aspectRatio === item.id
                        ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                        : 'border-white/10 bg-[#0B0C0E] text-zinc-300 hover:border-white/25'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Timer Rana */}
            <div className="space-y-2 border-t border-white/10 pt-4">
              <label className="block text-xs font-medium text-zinc-300">
                Timer Pemotretan
              </label>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#0B0C0E] p-1">
                {([0, 3, 5] as Array<0 | 3 | 5>).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() =>
                      onUpdateCameraSettings({ timerSeconds: sec })
                    }
                    className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-medium transition-colors ${
                      cameraSettings.timerSeconds === sec
                        ? 'bg-[#1E2127] text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {sec === 0 ? 'Mati' : `${sec} Detik`}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles: Grid & Mirror Front */}
            <div className="space-y-2 border-t border-white/10 pt-4">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2.5">
                <span className="text-xs font-medium text-zinc-200">
                  Garis Bantu Grid 3×3
                </span>
                <input
                  type="checkbox"
                  checked={cameraSettings.showGrid}
                  onChange={(e) =>
                    onUpdateCameraSettings({ showGrid: e.target.checked })
                  }
                  className="h-4 w-4 accent-amber-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-[#0B0C0E] px-3 py-2.5">
                <span className="text-xs font-medium text-zinc-200">
                  Cermin Kamera Depan
                </span>
                <input
                  type="checkbox"
                  checked={cameraSettings.mirrorFront}
                  onChange={(e) =>
                    onUpdateCameraSettings({ mirrorFront: e.target.checked })
                  }
                  className="h-4 w-4 accent-amber-500"
                />
              </label>
            </div>

            <PWAInstallButton variant="card" />

            {onResetDefaults && (
              <div className="border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={onResetDefaults}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0B0C0E] px-3 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-amber-500/40 hover:text-amber-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset ke Setingan Default Landscape</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
