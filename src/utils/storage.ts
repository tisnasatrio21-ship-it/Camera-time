import {
  CameraSettings,
  CapturedPhoto,
  DateTimeConfig,
  GpsData,
  GpsMode,
  WatermarkConfig,
} from '../types/camera';
import { getLocalDateInputValue, getLocalTimeInputValue } from './formatters';

const DB_NAME = 'geolensa_db';
const STORE_NAME = 'photos';
const DB_VERSION = 1;

const SETTINGS_KEY = 'geolensa_settings_v1';

export interface PersistedPreferences {
  gpsMode: GpsMode;
  manualGps: GpsData;
  dateTimeConfig: DateTimeConfig;
  watermarkConfig: WatermarkConfig;
  cameraSettings: CameraSettings;
}

export function getDefaultPreferences(): PersistedPreferences {
  const now = new Date();
  return {
    gpsMode: 'auto',
    manualGps: {
      latitude: -6.175392,
      longitude: 106.827153,
      altitude: 14,
      accuracy: null,
      heading: 35,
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
      updatedAt: Date.now(),
    },
    dateTimeConfig: {
      mode: 'auto',
      manualDate: getLocalDateInputValue(now),
      manualTime: getLocalTimeInputValue(now),
      format: 'short',
      timezoneLabel: 'auto',
      showSeconds: true,
      showDayName: true,
    },
    watermarkConfig: {
      enabled: true,
      style: 'card',
      position: 'bottom-left',
      scale: 'medium',
      opacity: 0.58,
      showCoordinates: true,
      showAddress: true,
      showDateTime: true,
      showAltitude: true,
      showCompassBadge: true,
      mapType: 'roadmap',
      showLogo: true,
      logoText: 'PT Alas',
      showActivityNote: true,
      activityNote: '',
      customNote: '',
    },
    cameraSettings: {
      aspectRatio: '16:9',
      orientation: 'landscape',
      showGrid: true,
      timerSeconds: 0,
      mirrorFront: true,
      coordFormat: 'decimal',
    },
  };
}

export function loadPreferences(): PersistedPreferences {
  const defaults = getDefaultPreferences();
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
    const savedCam = parsed.cameraSettings;
    const hasExplicitOrientation = savedCam?.orientation !== undefined;
    return {
      gpsMode: parsed.gpsMode ?? defaults.gpsMode,
      manualGps: { ...defaults.manualGps, ...(parsed.manualGps ?? {}) },
      dateTimeConfig: {
        ...defaults.dateTimeConfig,
        ...(parsed.dateTimeConfig ?? {}),
        showDayName: parsed.dateTimeConfig?.showDayName ?? true,
      },
      watermarkConfig: {
        ...defaults.watermarkConfig,
        ...(parsed.watermarkConfig ?? {}),
        mapType: parsed.watermarkConfig?.mapType ?? 'roadmap',
        showLogo: parsed.watermarkConfig?.showLogo ?? true,
        logoText: parsed.watermarkConfig?.logoText ?? 'PT Alas',
        showActivityNote: parsed.watermarkConfig?.showActivityNote ?? true,
        activityNote: parsed.watermarkConfig?.activityNote ?? '',
      },
      cameraSettings: hasExplicitOrientation
        ? { ...defaults.cameraSettings, ...(savedCam ?? {}) }
        : {
            ...defaults.cameraSettings,
            ...(savedCam ?? {}),
            aspectRatio: defaults.cameraSettings.aspectRatio,
            orientation: defaults.cameraSettings.orientation,
          },
    };
  } catch {
    return defaults;
  }
}

export function savePreferences(prefs: PersistedPreferences): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadCapturedPhotos(): Promise<CapturedPhoto[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as CapturedPhoto[]).sort(
          (a, b) => b.createdAt - a.createdAt
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveCapturedPhoto(photo: CapturedPhoto): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(photo);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteCapturedPhoto(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
