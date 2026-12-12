import {
  AddressParts,
  CameraSettings,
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

export function formatGpsMapLatLong(
  lat: number,
  lng: number,
  format: CoordFormat
): string {
  if (format === 'dms') {
    return `Lat ${toDms(lat, 'N', 'S')}  Long ${toDms(lng, 'E', 'W')}`;
  }
  return `Lat ${lat.toFixed(6)}°  Long ${lng.toFixed(6)}°`;
}

export function formatCompassHeading(heading: number | null): string {
  if (heading === null || Number.isNaN(heading)) return 'N';
  const dirs = ['U', 'TL', 'T', 'TG', 'S', 'BD', 'B', 'BL'];
  const idx = Math.round((((heading % 360) + 360) % 360) / 45) % 8;
  return `${Math.round(heading)}° ${dirs[idx]}`;
}

const SUB_VILLAGE_PATTERN =
  /^(?:dusun|dsn\.?|kampung|kp\.?|dukuh|dk\.?|rw\.?|rt\.?|lingkungan|lingk\.?|banjar|br\.?|jorong|korong|komplek|perum|perumahan)(?=\s|$)/i;
const DESA_PREFIX_PATTERN =
  /^(?:desa\/kel\.?|desa|kel\.|kelurahan|gampong|nagari|pekon|tiyuh)(?=\s|$)/i;
const KEC_PREFIX_PATTERN =
  /^(?:kec\.|kecamatan|distrik|kapanewon|kemantren)(?=\s|$)/i;
const KAB_PREFIX_PATTERN = /^(?:kab\.|kabupaten|kota)(?=\s|$)/i;

const KOTA_INDONESIA_SET = new Set([
  'banda aceh',
  'sabang',
  'lhokseumawe',
  'langsa',
  'subulussalam',
  'medan',
  'pematangsiantar',
  'sibolga',
  'tanjungbalai',
  'binjai',
  'tebing tinggi',
  'padangsidimpuan',
  'gunungsitoli',
  'padang',
  'solok',
  'sawahlunto',
  'padang panjang',
  'bukittinggi',
  'payakumbuh',
  'pariaman',
  'pekanbaru',
  'dumai',
  'jambi',
  'sungai penuh',
  'palembang',
  'pagar alam',
  'lubuklinggau',
  'prabumulih',
  'bengkulu',
  'bandar lampung',
  'metro',
  'pangkalpinang',
  'batam',
  'tanjungpinang',
  'jakarta pusat',
  'jakarta utara',
  'jakarta barat',
  'jakarta selatan',
  'jakarta timur',
  'bandung',
  'bekasi',
  'bogor',
  'cimahi',
  'cirebon',
  'depok',
  'sukabumi',
  'tasikmalaya',
  'banjar',
  'semarang',
  'salatiga',
  'surakarta',
  'solo',
  'tegal',
  'magelang',
  'pekalongan',
  'yogyakarta',
  'surabaya',
  'malang',
  'kediri',
  'blitar',
  'probolinggo',
  'pasuruan',
  'mojokerto',
  'madiun',
  'batu',
  'serang',
  'cilegon',
  'tangerang',
  'tangerang selatan',
  'denpasar',
  'mataram',
  'bima',
  'kupang',
  'pontianak',
  'singkawang',
  'palangka raya',
  'banjarmasin',
  'banjarbaru',
  'balikpapan',
  'samarinda',
  'bontang',
  'tarakan',
  'manado',
  'bitung',
  'tomohon',
  'kotamobagu',
  'palu',
  'makassar',
  'parepare',
  'palopo',
  'kendari',
  'baubau',
  'gorontalo',
  'ambon',
  'tual',
  'ternate',
  'tidore kepulauan',
  'jayapura',
  'sorong',
]);

const ISLAND_NAMES_TO_IGNORE = new Set([
  'jawa',
  'java',
  'sumatra',
  'sumatera',
  'kalimantan',
  'sulawesi',
  'papua',
  'nusa tenggara',
  'maluku',
]);

function normalizeText(value?: string): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function stripAdminPrefix(value: string): string {
  return normalizeText(value)
    .replace(DESA_PREFIX_PATTERN, '')
    .replace(KEC_PREFIX_PATTERN, '')
    .replace(KAB_PREFIX_PATTERN, '')
    .replace(/^(administrasi)\s+/i, '')
    .trim()
    .toLowerCase();
}

function sameAdminPlace(a?: string, b?: string): boolean {
  const ca = stripAdminPrefix(a ?? '');
  const cb = stripAdminPrefix(b ?? '');
  return Boolean(ca && cb && ca === cb);
}

function ensurePrefix(value: string, pattern: RegExp, prefix: string): string {
  const trimmed = normalizeText(value);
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

type NominatimResponse = {
  name?: string;
  display_name?: string;
  address?: Record<string, string>;
};

type BigDataCloudResponse = {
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

export function parseIndonesianAddress(
  nom18: NominatimResponse | null,
  nom15: NominatimResponse | null,
  bdc: BigDataCloudResponse | null,
  latitude: number,
  longitude: number
): {
  locationName: string;
  address: string;
  addressParts: AddressParts;
} {
  const addr = nom18?.address ?? {};
  const addr15 = nom15?.address ?? {};
  const adminList = bdc?.localityInfo?.administrative ?? [];
  const findAdmin = (level: number) =>
    normalizeText(adminList.find((item) => item.adminLevel === level)?.name);

  // Collect all address values that carry an explicit Indonesian administrative prefix
  const allGeoValues = [
    addr.village,
    addr15.village,
    addr.suburb,
    addr15.suburb,
    addr.city_district,
    addr15.city_district,
    addr.subdistrict,
    addr15.subdistrict,
    addr.district,
    addr15.district,
    addr.municipality,
    addr15.municipality,
    addr.town,
    addr15.town,
    addr.county,
    addr15.county,
    addr.city,
    addr15.city,
    addr.region,
    addr15.region,
  ]
    .map(normalizeText)
    .filter(Boolean);

  const explicitKecFromPrefix =
    allGeoValues.find((v) => KEC_PREFIX_PATTERN.test(v)) ?? '';
  const explicitDesaFromPrefix =
    allGeoValues.find((v) => DESA_PREFIX_PATTERN.test(v)) ?? '';

  // 1. Provinsi
  const bdcSubdivision = normalizeText(bdc?.principalSubdivision);
  const rawProvinsi =
    normalizeText(addr.state) ||
    normalizeText(addr15.state) ||
    findAdmin(4) ||
    (bdcSubdivision && !ISLAND_NAMES_TO_IGNORE.has(bdcSubdivision.toLowerCase())
      ? bdcSubdivision
      : '');
  const iso4 = addr['ISO3166-2-lvl4'] || addr15['ISO3166-2-lvl4'];
  const provinsiRaw =
    iso4 === 'ID-JK' && rawProvinsi.toLowerCase() === 'jakarta'
      ? 'DKI Jakarta'
      : rawProvinsi;

  // 2. Kabupaten / Kota (ignore fields mis-tagged with Kec. / Desa / Sub-village prefix)
  const isCleanKabCandidate = (val?: string) => {
    const v = normalizeText(val);
    if (!v) return false;
    if (
      KEC_PREFIX_PATTERN.test(v) ||
      DESA_PREFIX_PATTERN.test(v) ||
      SUB_VILLAGE_PATTERN.test(v)
    ) {
      return false;
    }
    return true;
  };

  const countyCandidates = [
    addr.county,
    addr15.county,
    addr.regency,
    addr15.regency,
    !addr.city && !sameAdminPlace(addr.region, provinsiRaw) ? addr.region : '',
    !addr15.city && !sameAdminPlace(addr15.region, provinsiRaw)
      ? addr15.region
      : '',
  ]
    .map(normalizeText)
    .filter(isCleanKabCandidate);

  const cityCandidates = [addr.city, addr15.city]
    .map(normalizeText)
    .filter(isCleanKabCandidate);

  const admin5 = isCleanKabCandidate(findAdmin(5)) ? findAdmin(5) : '';

  let kabupatenFormatted = '';
  if (countyCandidates.length > 0) {
    // When OSM explicitly has `county` (Kabupaten), do not let overlapping `city` (e.g. Lembang -> Kota Bandung) override it
    const chosenCounty = countyCandidates[0];
    kabupatenFormatted = ensurePrefix(chosenCounty, KAB_PREFIX_PATTERN, 'Kab.');
  } else {
    const kotaPrefixed = cityCandidates.find((c) => /^kota\b/i.test(c));
    const chosenCity = kotaPrefixed || cityCandidates[0] || admin5;
    if (chosenCity) {
      if (KAB_PREFIX_PATTERN.test(chosenCity)) {
        kabupatenFormatted = chosenCity;
      } else if (KOTA_INDONESIA_SET.has(chosenCity.toLowerCase())) {
        kabupatenFormatted = `Kota ${chosenCity}`;
      } else {
        kabupatenFormatted = `Kab. ${chosenCity}`;
      }
    }
  }

  // 3. Identify clean Desa & Kecamatan candidates
  const isKabOrActualKota = (v: string) => {
    if (/^(?:kab\.|kabupaten)(?=\s|$)/i.test(v)) return true;
    if (/^kota(?=\s|$)/i.test(v)) {
      const stripped = v.replace(/^kota\s+/i, '').trim().toLowerCase();
      return (
        sameAdminPlace(v, kabupatenFormatted) ||
        KOTA_INDONESIA_SET.has(stripped)
      );
    }
    return false;
  };

  const isCleanVillage = (val?: string) => {
    const v = normalizeText(val);
    if (!v) return false;
    if (
      SUB_VILLAGE_PATTERN.test(v) ||
      KEC_PREFIX_PATTERN.test(v) ||
      isKabOrActualKota(v)
    ) {
      return false;
    }
    return true;
  };

  const osmVillage =
    [addr.village, addr15.village].find(isCleanVillage) ?? '';
  const bdcAdmin7 = isCleanVillage(findAdmin(7)) ? findAdmin(7) : '';
  const osmSuburbAsDesa =
    [addr.suburb, addr15.suburb].find((v) => isCleanVillage(v)) ?? '';
  const bdcLocality = normalizeText(bdc?.locality);
  const bdcAdmin6 = normalizeText(findAdmin(6));

  const townCandidate =
    [addr.town, addr15.town].find((v) => isCleanVillage(v)) ?? '';

  // Note: in OSM, when `village` (e.g. Kota Kulon) AND `suburb` (e.g. Garut Kota) both exist
  // and `suburb` matches BigDataCloud's locality/kecamatan, `suburb` is actually the Kecamatan!
  const suburbIsActuallyKecamatan =
    Boolean(osmVillage) &&
    Boolean(osmSuburbAsDesa) &&
    !sameAdminPlace(osmVillage, osmSuburbAsDesa) &&
    !DESA_PREFIX_PATTERN.test(osmSuburbAsDesa) &&
    (sameAdminPlace(osmSuburbAsDesa, bdcLocality) ||
      sameAdminPlace(osmSuburbAsDesa, bdcAdmin6));

  const isValidKecCandidate = (val?: string, allowSameAsKab = false) => {
    const v = normalizeText(val);
    if (!v) return false;
    if (
      SUB_VILLAGE_PATTERN.test(v) ||
      DESA_PREFIX_PATTERN.test(v) ||
      isKabOrActualKota(v)
    ) {
      return false;
    }
    if (!allowSameAsKab && sameAdminPlace(v, kabupatenFormatted)) return false;
    return true;
  };

  // Explicit subdistrict fields (admin_level=6 / city_district / municipality / town)
  // can legitimately share a name with the Kabupaten (e.g. Kec. Sleman in Kab. Sleman, Kec. Garut, Kec. Sidoarjo).
  const kecCandidates = [
    explicitKecFromPrefix,
    addr.city_district,
    addr15.city_district,
    addr.subdistrict,
    addr15.subdistrict,
    addr.municipality,
    addr15.municipality,
    bdcAdmin6,
    addr.district,
    addr15.district,
    suburbIsActuallyKecamatan ? osmSuburbAsDesa : '',
    townCandidate,
  ]
    .map(normalizeText)
    .filter((v) => isValidKecCandidate(v, true));

  let kecamatanRaw = kecCandidates[0] ?? '';

  // BigDataCloud `locality` drops to Kecamatan (adminLevel 6) when Desa isn't mapped in BDC (e.g. Cikole in Sukabumi, Purwokerto Timur)
  if (!kecamatanRaw && isValidKecCandidate(bdcLocality, false)) {
    const bdcMatchesExplicitDesa =
      (osmVillage && sameAdminPlace(bdcLocality, osmVillage)) ||
      (explicitDesaFromPrefix &&
        sameAdminPlace(bdcLocality, explicitDesaFromPrefix));
    if (!bdcMatchesExplicitDesa) {
      kecamatanRaw = bdcLocality;
    }
  }

  // Fallback for Kabupaten if still empty (using bdc.city when it differs from Kecamatan)
  if (!kabupatenFormatted && isCleanKabCandidate(bdc?.city)) {
    const bdcCity = normalizeText(bdc?.city);
    if (
      bdcCity &&
      !sameAdminPlace(bdcCity, kecamatanRaw) &&
      !sameAdminPlace(bdcCity, osmVillage)
    ) {
      kabupatenFormatted = KOTA_INDONESIA_SET.has(bdcCity.toLowerCase())
        ? `Kota ${bdcCity}`
        : `Kab. ${bdcCity}`;
    }
  }

  // 4. Desa / Kelurahan
  const desaCandidates = [
    explicitDesaFromPrefix,
    osmVillage,
    bdcAdmin7,
    !suburbIsActuallyKecamatan ? osmSuburbAsDesa : '',
    addr.residential,
    addr15.residential,
  ]
    .map(normalizeText)
    .filter((v) => {
      if (!isCleanVillage(v)) return false;
      // Avoid repeating Kabupaten as Desa
      if (sameAdminPlace(v, kabupatenFormatted)) return false;
      // Note: Gambir (Jakarta) & Ubud (Bali) share the same name between Desa & Kecamatan,
      // so allow equality with Kecamatan when coming from explicit OSM village/suburb/admin7!
      return true;
    });

  let desaRaw = desaCandidates[0] ?? '';

  // Only fall back to bdc.locality for Desa if it wasn't already used as Kecamatan or Kabupaten
  if (
    !desaRaw &&
    isCleanVillage(bdcLocality) &&
    !sameAdminPlace(bdcLocality, kecamatanRaw) &&
    !sameAdminPlace(bdcLocality, kabupatenFormatted)
  ) {
    desaRaw = bdcLocality;
  }

  const isKota = /^kota\b/i.test(kabupatenFormatted);
  const desaFormatted = desaRaw
    ? ensurePrefix(desaRaw, DESA_PREFIX_PATTERN, isKota ? 'Kel.' : 'Desa/Kel.')
    : '';

  const kecamatanFormatted = kecamatanRaw
    ? ensurePrefix(kecamatanRaw, KEC_PREFIX_PATTERN, 'Kec.')
    : '';

  // 5. Kampung / Dusun / RW / Jalan
  const streetWithNumber = [normalizeText(addr.road), normalizeText(addr.house_number)]
    .filter(Boolean)
    .join(' No. ')
    .trim();

  const subVillageFromSuburb =
    [addr.suburb, addr15.suburb].find((v) =>
      SUB_VILLAGE_PATTERN.test(normalizeText(v))
    ) ?? '';

  const kampungCandidates = [
    subVillageFromSuburb,
    addr.hamlet,
    addr15.hamlet,
    addr.isolated_dwelling,
    addr15.isolated_dwelling,
    addr.neighbourhood,
    addr15.neighbourhood,
    addr.city_block,
    addr15.city_block,
    addr.quarter,
    addr15.quarter,
    addr.allotments,
    addr15.allotments,
    findAdmin(8),
    findAdmin(9),
  ]
    .map(normalizeText)
    .filter(
      (v) =>
        Boolean(v) &&
        v.toLowerCase() !== desaRaw.toLowerCase() &&
        v.toLowerCase() !== kecamatanRaw.toLowerCase() &&
        !sameAdminPlace(v, desaFormatted) &&
        !sameAdminPlace(v, kecamatanFormatted) &&
        !sameAdminPlace(v, kabupatenFormatted)
    );

  const kampungRaw = kampungCandidates[0] ?? '';
  const roadFallback =
    streetWithNumber ||
    normalizeText(addr.pedestrian) ||
    normalizeText(addr.footway);

  const kampungCombined =
    roadFallback &&
    kampungRaw &&
    !roadFallback.toLowerCase().includes(kampungRaw.toLowerCase()) &&
    !kampungRaw.toLowerCase().includes(roadFallback.toLowerCase())
      ? `${kampungRaw}, ${roadFallback}`
      : kampungRaw || roadFallback;

  const kodePosRaw =
    normalizeText(addr.postcode) ||
    normalizeText(addr15.postcode) ||
    normalizeText(bdc?.postcode);

  const addressParts: AddressParts = {
    kampung: kampungCombined,
    desa: desaFormatted,
    kecamatan: kecamatanFormatted,
    kabupaten: kabupatenFormatted,
    provinsi: provinsiRaw,
    kodePos: kodePosRaw,
  };

  const primary =
    normalizeText(nom18?.name) ||
    normalizeText(addr.amenity) ||
    normalizeText(addr.building) ||
    normalizeText(addr.tourism) ||
    normalizeText(addr.shop) ||
    normalizeText(addr.office) ||
    kampungRaw ||
    roadFallback ||
    desaRaw ||
    kecamatanRaw ||
    kabupatenFormatted ||
    'Lokasi Terdeteksi';

  const composed = formatAddressFromParts(addressParts);
  const address =
    composed ||
    normalizeText(nom18?.display_name) ||
    `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

  return {
    locationName: primary,
    address,
    addressParts,
  };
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
  const timeout = window.setTimeout(() => controller.abort(), 9000);

  const fetchNominatim = async (zoom: number): Promise<NominatimResponse | null> => {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude.toFixed(6)
    )}&lon=${encodeURIComponent(
      longitude.toFixed(6)
    )}&zoom=${zoom}&addressdetails=1&accept-language=id`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    return (await res.json()) as NominatimResponse;
  };

  const fetchBigDataCloud = async (): Promise<BigDataCloudResponse | null> => {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      latitude.toFixed(6)
    )}&longitude=${encodeURIComponent(
      longitude.toFixed(6)
    )}&localityLanguage=id`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as BigDataCloudResponse;
  };

  try {
    const [nom18Res, bdcRes] = await Promise.allSettled([
      fetchNominatim(18),
      fetchBigDataCloud(),
    ]);

    const nom18 = nom18Res.status === 'fulfilled' ? nom18Res.value : null;
    const bdc = bdcRes.status === 'fulfilled' ? bdcRes.value : null;

    if (!nom18 && !bdc) return null;

    const initial = parseIndonesianAddress(nom18, null, bdc, latitude, longitude);

    // If Desa or Kecamatan is still empty (common in rural OSM when zoom=18 snaps to a road or town),
    // do a single conditional zoom=15 lookup to pick up surrounding village/subdistrict polygons.
    if (!initial.addressParts.desa || !initial.addressParts.kecamatan) {
      try {
        const nom15 = await fetchNominatim(15);
        if (nom15) {
          return parseIndonesianAddress(nom18, nom15, bdc, latitude, longitude);
        }
      } catch {
        // Keep initial parsed address if zoom=15 fallback fails
      }
    }

    return initial;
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

export function resolveTargetAspectRatio(
  settings: CameraSettings,
  viewportWidth: number,
  viewportHeight: number
): number {
  const safeVpRatio =
    viewportWidth > 0 && viewportHeight > 0
      ? viewportWidth / viewportHeight
      : 16 / 9;

  if (settings.aspectRatio === '1:1') {
    return 1;
  }

  let baseRatio: number;
  switch (settings.aspectRatio) {
    case '16:9':
      baseRatio = 16 / 9;
      break;
    case '4:3':
      baseRatio = 4 / 3;
      break;
    case '3:4':
      baseRatio = 3 / 4;
      break;
    case 'auto':
    default:
      baseRatio = safeVpRatio;
      break;
  }

  if (settings.orientation === 'landscape') {
    return baseRatio >= 1 ? baseRatio : 1 / baseRatio;
  }
  if (settings.orientation === 'portrait') {
    return baseRatio <= 1 ? baseRatio : 1 / baseRatio;
  }
  if (settings.aspectRatio === '16:9' || settings.aspectRatio === '4:3') {
    return safeVpRatio < 1 ? 1 / baseRatio : baseRatio;
  }
  return baseRatio;
}

export function getCameraRatioBadgeLabel(
  settings: CameraSettings,
  isViewportLandscape: boolean
): string {
  const effectiveLandscape =
    settings.orientation === 'landscape'
      ? true
      : settings.orientation === 'portrait'
        ? false
        : isViewportLandscape;

  if (settings.aspectRatio === '1:1') {
    return '1:1';
  }
  if (settings.aspectRatio === 'auto') {
    return effectiveLandscape ? 'Layar L' : 'Layar P';
  }
  if (settings.aspectRatio === '3:4') {
    return effectiveLandscape ? '4:3 L' : '3:4 P';
  }
  if (settings.aspectRatio === '4:3') {
    return effectiveLandscape ? '4:3 L' : '3:4 P';
  }
  return effectiveLandscape ? '16:9 L' : '9:16 P';
}
