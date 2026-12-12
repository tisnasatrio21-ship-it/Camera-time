import { StaticMapType } from '../types/camera';

const STATIC_MAPS_BASE_URL = 'https://maps.googleapis.com/maps/api/staticmap';
const ATTRIBUTION_SOLUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const MAX_CACHE_ENTRIES = 20;

export interface LoadedStaticMap {
  image: HTMLImageElement;
  objectUrl: string;
}

const memoryCache = new Map<string, LoadedStaticMap>();
const inflightRequests = new Map<string, Promise<LoadedStaticMap | null>>();

function getApiKey(): string {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  return typeof key === 'string' ? key.trim() : '';
}

export function hasGoogleMapsApiKey(): boolean {
  const key = getApiKey();
  return Boolean(key && key !== 'MY_GOOGLE_MAPS_API_KEY');
}

function getCacheKey(lat: number, lng: number, mapType: StaticMapType): string {
  return `${lat.toFixed(4)},${lng.toFixed(4)}|${mapType}`;
}

export function buildGoogleStaticMapUrl(
  lat: number,
  lng: number,
  mapType: StaticMapType = 'roadmap'
): string | null {
  const apiKey = getApiKey();
  if (!apiKey || apiKey === 'MY_GOOGLE_MAPS_API_KEY') {
    return null;
  }
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  const coord = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  const params = new URLSearchParams({
    center: coord,
    zoom: '16',
    size: '240x240',
    scale: '2',
    maptype: mapType,
    language: 'id',
    region: 'ID',
    key: apiKey,
    solution_id: ATTRIBUTION_SOLUTION_ID,
  });
  params.append('markers', `color:red|${coord}`);

  return `${STATIC_MAPS_BASE_URL}?${params.toString()}`;
}

export function getCachedGoogleStaticMap(
  lat: number,
  lng: number,
  mapType: StaticMapType = 'roadmap'
): LoadedStaticMap | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const key = getCacheKey(lat, lng, mapType);
  return memoryCache.get(key) ?? null;
}

function triggerQuotaExceeded(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
}

export async function loadGoogleStaticMap(
  lat: number,
  lng: number,
  mapType: StaticMapType = 'roadmap'
): Promise<LoadedStaticMap | null> {
  if (typeof window === 'undefined' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  const cacheKey = getCacheKey(lat, lng, mapType);
  const existing = memoryCache.get(cacheKey);
  if (existing && existing.image.complete && existing.image.naturalWidth > 0) {
    return existing;
  }

  const pending = inflightRequests.get(cacheKey);
  if (pending) {
    return pending;
  }

  const url = buildGoogleStaticMapUrl(lat, lng, mapType);
  if (!url) {
    return null;
  }

  const promise = (async (): Promise<LoadedStaticMap | null> => {
    try {
      const response = await fetch(url, { mode: 'cors' });
      if (response.status === 429) {
        triggerQuotaExceeded();
        return null;
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: { status?: string } }
          | null;
        if (payload?.error?.status === 'RESOURCE_EXHAUSTED') {
          triggerQuotaExceeded();
        }
        return null;
      }

      if (!response.ok || !contentType.startsWith('image/')) {
        return null;
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      const image = await new Promise<HTMLImageElement | null>((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = objectUrl;
      });

      if (!image || image.naturalWidth === 0) {
        URL.revokeObjectURL(objectUrl);
        return null;
      }

      if (memoryCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = memoryCache.keys().next().value;
        if (oldestKey) {
          const evicted = memoryCache.get(oldestKey);
          if (evicted) {
            URL.revokeObjectURL(evicted.objectUrl);
          }
          memoryCache.delete(oldestKey);
        }
      }

      const loaded: LoadedStaticMap = { image, objectUrl };
      memoryCache.set(cacheKey, loaded);
      return loaded;
    } catch {
      return null;
    } finally {
      inflightRequests.delete(cacheKey);
    }
  })();

  inflightRequests.set(cacheKey, promise);
  return promise;
}
