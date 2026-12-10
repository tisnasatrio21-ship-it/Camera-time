import {
  AddressParts,
  CoordFormat,
  DateFormatPreset,
  DateTimeConfig,
  GpsData,
  TimezoneLabel,
} from '../types/camera';

const BULAN_PENDEK = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const HARI_INDONESIA = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

function pad2(n: number): string {
  return n.toString().padStart(2, '0');
}

export function getLocalDateInputValue(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getLocalTimeInputValue(date: Date): string {
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function resolveEffectiveDate(config: DateTimeConfig, liveNow: Date): Date {
  if (config.mode === 'auto') {
    return liveNow;
  }
  const [y, m, d] = (config.manualDate || getLocalDateInputValue(liveNow))
    .split('-')
    .map(Number);
  const timeParts = (config.manualTime || '12:00:00').split(':').map(Number);
  const hh = Number.isFinite(timeParts[0]) ? timeParts[0] : 0;
  const mm = Number.isFinite(timeParts[1]) ? timeParts[1] : 0;
  const ss = Number.isFinite(timeParts[2]) ? timeParts[2] : 0;

  const constructed = new Date(
    Number.isFinite(y) ? y : liveNow.getFullYear(),
    Number.isFinite(m) ? m - 1 : liveNow.getMonth(),
    Number.isFinite(d) ? d : liveNow.getDate(),
    hh,
    mm,
    ss
  );

  return Number.isNaN(constructed.getTime()) ? liveNow : constructed;
}

export function resolveTimezoneSuffix(label: TimezoneLabel, date: Date): string {
  if (label !== 'auto') {
    return label;
  }
  const offsetMinutes = -date.getTimezoneOffset();
  if (offsetMinutes === 420) return 'WIB';
  if (offsetMinutes === 480) return 'WITA';
  if (offsetMinutes === 540) return 'WIT';
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absHours = Math.floor(Math.abs(offsetMinutes) / 60);
  const absMins = Math.abs(offsetMinutes) % 60;
  return absMins === 0
    ? `UTC${sign}${absHours}`
    : `UTC${sign}${absHours}:${pad2(absMins)}`;
}

export function formatDisplayDateTime(
  config: DateTimeConfig,
  liveNow: Date = new Date()
): { dateLine: string; timeLine: string; combined: string } {
  const date = resolveEffectiveDate(config, liveNow);
  const day = pad2(date.getDate());
  const monthIdx = date.getMonth();
  const year = date.getFullYear();
  const hh = pad2(date.getHours());
  const mm = pad2(date.getMinutes());
  const ss = pad2(date.getSeconds());
  const tz = resolveTimezoneSuffix(config.timezoneLabel, date);

  const timeCore = config.showSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
  const timeLine = `${timeCore} ${tz}`;

  const dayName = HARI_INDONESIA[date.getDay()];
  const includeDay = config.showDayName !== false;

  let coreDate = '';
  const preset: DateFormatPreset = config.format;
  switch (preset) {
    case 'numeric':
      coreDate = `${day}/${pad2(monthIdx + 1)}/${year}`;
      break;
    case 'full':
      coreDate = `${day} ${BULAN_PANJANG[monthIdx]} ${year}`;
      break;
    case 'iso':
      coreDate = `${year}-${pad2(monthIdx + 1)}-${day}`;
      break;
    case 'short':
    default:
      coreDate = `${day} ${BULAN_PENDEK[monthIdx]} ${year}`;
      break;
  }

  const dateLine = includeDay ? `${dayName}, ${coreDate}` : coreDate;

  return {
    dateLine,
    timeLine,
    combined: `${dateLine} · ${timeLine}`,
  };
}

function toDms(value: number, posHemisphere: string, negHemisphere: string): string {
  const hemisphere = value >= 0 ? posHemisphere : negHemisphere;
  const abs = Math.abs(value);
  const degrees = Math.floor(abs);
  const minutesFloat = (abs - degrees) * 60;
  const minutes = Math.floor(minutesFloat);
  const seconds = ((minutesFloat - minutes) * 60).toFixed(1);
  return `${degrees}°${pad2(minutes)}'${seconds}"${hemisphere}`;
}

export function formatCoordinates(
  lat: number,
  lng: number,
  format: CoordFormat
): string {
  if (format === 'dms') {
    return `${toDms(lat, 'N', 'S')}  ${toDms(lng, 'E', 'W')}`;
  }
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(6)}° ${latDir}, ${Math.abs(lng).toFixed(6)}° ${lngDir}`;
}

export function formatCompassHeading(heading: number | null): string {
  if (heading === null || Number.isNaN(heading)) return 'N';
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const idx = Math.round((((heading % 360) + 360) % 360) / 45) % 8;
  return `${Math.round(heading)}° ${dirs[idx]}`;
}

function ensurePrefix(value: string, pattern: RegExp, prefix: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return pattern.test(trimmed) ? trimmed : `${prefix} ${trimmed}`;
}

export function formatAddressFromParts(parts: AddressParts): string {
  const segments: string[] = [];
  const pushClean = (val: string) => {
    const t = val.trim();
    if (!t) return;
    const exists = segments.some((s) => s.toLowerCase() === t.toLowerCase());
    if (!exists) segments.push(t);
  };

  pushClean(parts.kampung);
  pushClean(parts.desa);
  pushClean(parts.kecamatan);
  pushClean(parts.kabupaten);

  const provWithZip = [parts.provinsi.trim(), parts.kodePos.trim()]
    .filter(Boolean)
    .join(' ');
  pushClean(provWithZip);

  return segments.join(', ');
}

export async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<{
  locationName: string;
  address: string;
  addressParts: AddressParts;
} | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);

  const fetchNominatim = async () => {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude.toFixed(6)
    )}&lon=${encodeURIComponent(longitude.toFixed(6))}&zoom=18&addressdetails=1&accept-language=id`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      name?: string;
      display_name?: string;
      address?: Record<string, string>;
    };
  };

  const fetchBigDataCloud = async () => {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      latitude.toFixed(6)
    )}&longitude=${encodeURIComponent(longitude.toFixed(6))}&localityLanguage=id`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as {
      locality?: string;
      city?: string;
      principalSubdivision?: string;
      countryName?: string;
      postcode?: string;
      localityInfo?: {
        administrative?: Array<{
          name?: string;
          adminLevel?: number;
          order?: number;
        }>;
      };
    };
  };

  try {
    const [nomRes, bdcRes] = await Promise.allSettled([
      fetchNominatim(),
      fetchBigDataCloud(),
    ]);

    const nom = nomRes.status === 'fulfilled' ? nomRes.value : null;
    const bdc = bdcRes.status === 'fulfilled' ? bdcRes.value : null;

    if (!nom && !bdc) return null;

    const addr = nom?.address ?? {};
    const adminList = bdc?.localityInfo?.administrative ?? [];
    const findAdmin = (level: number) =>
      adminList.find((item) => item.adminLevel === level)?.name?.trim() || '';

    const streetWithNumber = [addr.road, addr.house_number]
      .filter(Boolean)
      .join(' No. ')
      .trim();

    const kampungRaw =
      addr.hamlet ||
      addr.isolated_dwelling ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.allotments ||
      findAdmin(8) ||
      findAdmin(9) ||
      streetWithNumber ||
      addr.pedestrian ||
      addr.footway ||
      '';

    // Combine street + kampung if both exist and differ
    const kampungCombined =
      streetWithNumber &&
      kampungRaw &&
      streetWithNumber.toLowerCase() !== kampungRaw.toLowerCase()
        ? `${kampungRaw}, ${streetWithNumber}`
        : kampungRaw || streetWithNumber;

    const desaRaw =
      addr.village ||
      addr.suburb ||
      addr.residential ||
      findAdmin(7) ||
      bdc?.locality ||
      '';

    // In OSM Indonesia, `municipality` is often Kecamatan when `county` (Kabupaten) is also present
    const kecamatanRaw =
      addr.city_district ||
      addr.subdistrict ||
      addr.district ||
      (addr.county ? addr.municipality : '') ||
      findAdmin(6) ||
      '';

    const kabupatenRaw =
      findAdmin(5) ||
      addr.city ||
      addr.town ||
      addr.county ||
      addr.regency ||
      (!addr.county ? addr.municipality : '') ||
      bdc?.city ||
      '';

    const provinsiRaw =
      findAdmin(4) ||
      addr.state ||
      addr.region ||
      bdc?.principalSubdivision ||
      '';

    const kodePosRaw = addr.postcode || bdc?.postcode || '';

    const addressParts: AddressParts = {
      kampung: kampungCombined,
      desa: desaRaw
        ? ensurePrefix(desaRaw, /^(desa|kel\.|kelurahan|gampong|nagari)\b/i, 'Desa/Kel.')
        : '',
      kecamatan: kecamatanRaw
        ? ensurePrefix(kecamatanRaw, /^(kec\.|kecamatan|distrik)\b/i, 'Kec.')
        : '',
      kabupaten: kabupatenRaw
        ? ensurePrefix(kabupatenRaw, /^(kab\.|kabupaten|kota)\b/i, 'Kab.')
        : '',
      provinsi: provinsiRaw,
      kodePos: kodePosRaw,
    };

    const primary =
      nom?.name ||
      addr.amenity ||
      addr.building ||
      addr.tourism ||
      addr.shop ||
      addr.office ||
      kampungRaw ||
      streetWithNumber ||
      desaRaw ||
      kecamatanRaw ||
      kabupatenRaw ||
      'Lokasi Terdeteksi';

    const composed = formatAddressFromParts(addressParts);
    const address =
      composed ||
      nom?.display_name ||
      `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

    return {
      locationName: primary,
      address,
      addressParts,
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

export const LOCATION_PRESETS: Array<{
  label: string;
  gps: Omit<GpsData, 'accuracy' | 'heading' | 'updatedAt'>;
}> = [
  {
    label: 'Monas, Jakarta',
    gps: {
      latitude: -6.175392,
      longitude: 106.827153,
      altitude: 12,
      locationName: 'Monumen Nasional (Monas)',
      addressParts: {
        kampung: 'Jl. Medan Merdeka Selatan',
        desa: 'Kel. Gambir',
        kecamatan: 'Kec. Gambir',
        kabupaten: 'Kota Jakarta Pusat',
        provinsi: 'DKI Jakarta',
        kodePos: '10110',
      },
      address:
        'Jl. Medan Merdeka Selatan, Kel. Gambir, Kec. Gambir, Kota Jakarta Pusat, DKI Jakarta 10110',
    },
  },
  {
    label: 'Lembang, Bandung Barat',
    gps: {
      latitude: -6.81682,
      longitude: 107.61724,
      altitude: 1250,
      locationName: 'Kawasan Lembang',
      addressParts: {
        kampung: 'Kp. Sukamaju',
        desa: 'Desa Kayuambon',
        kecamatan: 'Kec. Lembang',
        kabupaten: 'Kab. Bandung Barat',
        provinsi: 'Jawa Barat',
        kodePos: '40391',
      },
      address:
        'Kp. Sukamaju, Desa Kayuambon, Kec. Lembang, Kab. Bandung Barat, Jawa Barat 40391',
    },
  },
  {
    label: 'Tugu Yogyakarta',
    gps: {
      latitude: -7.782928,
      longitude: 110.367067,
      altitude: 116,
      locationName: 'Tugu Pal Putih Yogyakarta',
      addressParts: {
        kampung: 'Jl. Jend. Sudirman',
        desa: 'Kel. Gowongan',
        kecamatan: 'Kec. Jetis',
        kabupaten: 'Kota Yogyakarta',
        provinsi: 'DI Yogyakarta',
        kodePos: '55233',
      },
      address:
        'Jl. Jend. Sudirman, Kel. Gowongan, Kec. Jetis, Kota Yogyakarta, DI Yogyakarta 55233',
    },
  },
  {
    label: 'Ubud, Bali',
    gps: {
      latitude: -8.506853,
      longitude: 115.262477,
      altitude: 215,
      locationName: 'Pusat Kota Ubud',
      addressParts: {
        kampung: 'Br. Padang Tegal / Jl. Raya Ubud',
        desa: 'Desa Ubud',
        kecamatan: 'Kec. Ubud',
        kabupaten: 'Kab. Gianyar',
        provinsi: 'Bali',
        kodePos: '80571',
      },
      address:
        'Br. Padang Tegal / Jl. Raya Ubud, Desa Ubud, Kec. Ubud, Kab. Gianyar, Bali 80571',
    },
  },
];
