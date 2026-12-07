import type { TextSlotId } from './campaign';
export type FormatCategory = 'vertical_editorial' | 'square_or_compact' | 'horizontal_split' | 'banner_ultra_wide';
export type SafeZone = Record<'top' | 'bottom' | 'left' | 'right', number>;
export type ArtworkSettings = { focalX: number; focalY: number; zoom: number };
export type Visibility = { slot_1: true; slot_2: true } & Record<Exclude<TextSlotId, 'slot_1' | 'slot_2'>, boolean>;
export type ExportFormat = 'jpg' | 'png';

export interface FormatSpec {
  id: string;
  label: string;
  filenameSuffix: string;
  width: number;
  height: number;
  maxWeightBytes: number;
  enabled: boolean;
  isCustom: boolean;
  category: FormatCategory;
  safeZone: SafeZone;
  defaultArtwork: ArtworkSettings;
  defaultVisibility: Visibility;
}

export interface FormatRenderState extends ArtworkSettings {
  formatId: string;
  theme: 'light' | 'dark';
  artworkMode: 'cover' | 'contain';
  visibility: Visibility;
  showSafeZoneOverlay: boolean;
  preferredFormat: ExportFormat;
  reviewStatus: 'to_review' | 'validated';
}
