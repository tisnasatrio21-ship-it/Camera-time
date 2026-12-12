export type GpsMode = 'auto' | 'manual';

export type CoordFormat = 'decimal' | 'dms';

export type GpsStatus = 'idle' | 'searching' | 'locked' | 'denied' | 'unavailable' | 'manual';

export interface AddressParts {
  kampung: string;
  desa: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  kodePos: string;
}

export interface GpsData {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number | null;
  heading: number | null;
  locationName: string;
  address: string;
  addressParts?: AddressParts;
  updatedAt: number;
}

export type DateTimeMode = 'auto' | 'manual';

export type DateFormatPreset = 'short' | 'numeric' | 'full' | 'iso';

export type TimezoneLabel = 'auto' | 'WIB' | 'WITA' | 'WIT';

export interface DateTimeConfig {
  mode: DateTimeMode;
  manualDate: string; // YYYY-MM-DD
  manualTime: string; // HH:mm:ss
  format: DateFormatPreset;
  timezoneLabel: TimezoneLabel;
  showSeconds: boolean;
  showDayName: boolean;
}

export type WatermarkStyle = 'card' | 'strip' | 'minimal';

export type WatermarkPosition =
  | 'bottom-left'
  | 'bottom-right'
  | 'top-left'
  | 'top-right';

export type WatermarkScale = 'small' | 'medium' | 'large';

export type StaticMapType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';

export interface WatermarkConfig {
  enabled: boolean;
  style: WatermarkStyle;
  position: WatermarkPosition;
  scale: WatermarkScale;
  opacity: number; // 0.4 to 0.95
  showCoordinates: boolean;
  showAddress: boolean;
  showDateTime: boolean;
  showAltitude: boolean;
  showCompassBadge: boolean;
  mapType?: StaticMapType;
  showLogo?: boolean;
  logoText?: string;
  showActivityNote?: boolean;
  activityNote?: string;
  customNote: string;
}

export type AspectRatio = '16:9' | '4:3' | '1:1' | '3:4' | 'auto';

export type PhotoOrientation = 'landscape' | 'auto' | 'portrait';

export interface CameraSettings {
  aspectRatio: AspectRatio;
  orientation: PhotoOrientation;
  showGrid: boolean;
  timerSeconds: 0 | 3 | 5;
  mirrorFront: boolean;
  coordFormat: CoordFormat;
}

export interface CapturedPhoto {
  id: string;
  rawDataUrl: string;
  stampedDataUrl: string;
  width: number;
  height: number;
  createdAt: number;
  displayDateText: string;
  gps: GpsData;
  coordFormat: CoordFormat;
  dateTimeConfig: DateTimeConfig;
  watermarkConfig: WatermarkConfig;
}
