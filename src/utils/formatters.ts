import {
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

export async function reverseGeocode(
  latitude: number,
  longitude: number
): Promise<{ locationName: string; address: string } | null> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 7000);

  const pushUnique = (list: string[], value?: string | null) => {
    const cleaned = value?.trim();
    if (!cleaned) return;
    const exists = list.some(
      (item) => item.toLowerCase() === cleaned.toLowerCase()
    );
    if (!exists) {
      list.push(cleaned);
    }
  };

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude.toFixed(6)
    )}&lon=${encodeURIComponent(longitude.toFixed(6))}&zoom=18&addressdetails=1&accept-language=id`;

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    if (res.ok) {
      const data = (await res.json()) as {
        name?: string;
        display_name?: string;
        address?: Record<string, string>;
      };

      const addr = data.address ?? {};
      const streetWithNumber = [addr.road, addr.house_number]
        .filter(Boolean)
        .join(' No. ')
        .trim();

      const primary =
        data.name ||
        addr.amenity ||
        addr.building ||
        addr.tourism ||
        addr.shop ||
        addr.office ||
        streetWithNumber ||
        addr.neighbourhood ||
        addr.suburb ||
        addr.village ||
        addr.town ||
        addr.city ||
        'Lokasi Terdeteksi';

      const parts: string[] = [];
      pushUnique(parts, streetWithNumber || addr.pedestrian || addr.footway);
      pushUnique(parts, addr.hamlet || addr.quarter || addr.neighbourhood);
      pushUnique(parts, addr.village || addr.suburb || addr.residential);
      pushUnique(parts, addr.city_district || addr.district);
      pushUnique(parts, addr.city || addr.town || addr.municipality || addr.county);
      pushUnique(parts, addr.state || addr.region);
      pushUnique(parts, addr.postcode);
      pushUnique(parts, addr.country);

      const formattedAddress =
        parts.length >= 2
          ? parts.join(', ')
          : data.display_name || parts.join(', ') || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

      return {
        locationName: primary,
        address: formattedAddress,
      };
    }
  } catch {
    // Fall through to secondary reverse geocoder
  } finally {
    window.clearTimeout(timeout);
  }

  // Fallback reverse geocoder (BigDataCloud)
  try {
    const fallbackUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      latitude.toFixed(6)
    )}&longitude=${encodeURIComponent(longitude.toFixed(6))}&localityLanguage=id`;
    const fallbackRes = await fetch(fallbackUrl);
    if (!fallbackRes.ok) return null;

    const fb = (await fallbackRes.json()) as {
      locality?: string;
      city?: string;
      principalSubdivision?: string;
      countryName?: string;
      postcode?: string;
      localityInfo?: {
        administrative?: Array<{ name?: string; order?: number }>;
      };
    };

    const parts: string[] = [];
    pushUnique(parts, fb.locality);
    const adminLevels = (fb.localityInfo?.administrative ?? [])
      .slice()
      .sort((a, b) => (b.order ?? 0) - (a.order ?? 0));
    for (const item of adminLevels) {
      pushUnique(parts, item.name);
    }
    pushUnique(parts, fb.city);
    pushUnique(parts, fb.principalSubdivision);
    pushUnique(parts, fb.postcode);
    pushUnique(parts, fb.countryName);

    if (parts.length === 0) return null;

    return {
      locationName: fb.locality || fb.city || 'Lokasi Terdeteksi',
      address: parts.join(', '),
    };
  } catch {
    return null;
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
      address:
        'Jl. Medan Merdeka Selatan, Kel. Gambir, Kec. Gambir, Kota Jakarta Pusat, DKI Jakarta 10110, Indonesia',
    },
  },
  {
    label: 'Gedung Sate, Bandung',
    gps: {
      latitude: -6.902481,
      longitude: 107.61881,
      altitude: 718,
      locationName: 'Kawasan Gedung Sate',
      address:
        'Jl. Diponegoro No. 22, Kel. Citarum, Kec. Bandung Wetan, Kota Bandung, Jawa Barat 40115, Indonesia',
    },
  },
  {
    label: 'Tugu Yogyakarta',
    gps: {
      latitude: -7.782928,
      longitude: 110.367067,
      altitude: 116,
      locationName: 'Tugu Pal Putih Yogyakarta',
      address:
        'Jl. Jend. Sudirman, Kel. Gowongan, Kec. Jetis, Kota Yogyakarta, Daerah Istimewa Yogyakarta 55233, Indonesia',
    },
  },
  {
    label: 'Ubud, Bali',
    gps: {
      latitude: -8.506853,
      longitude: 115.262477,
      altitude: 215,
      locationName: 'Pusat Kota Ubud',
      address:
        'Jl. Raya Ubud, Desa Ubud, Kec. Ubud, Kabupaten Gianyar, Bali 80571, Indonesia',
    },
  },
];
