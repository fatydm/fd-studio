import { SLOT_IDS, type TextSlotId } from '../types/campaign';
import type { FormatCategory, FormatRenderState, FormatSpec, SafeZone, Visibility } from '../types/formats';

export const NO_INSETS: SafeZone = { top: 0, bottom: 0, left: 0, right: 0 };
export const STORY_INSETS: SafeZone = { ...NO_INSETS, top: 250, bottom: 250 };
export const hasInsets = (spec: FormatSpec) => Object.values(spec.safeZone).some(Boolean);

export function classifyFormat(width: number, height: number): FormatCategory {
  const ratio = width / height;
  if (ratio > 4 || height <= 120) return 'banner_ultra_wide';
  if (width <= 360 && height <= 360) return 'square_or_compact';
  if (ratio < .85) return 'vertical_editorial';
  if (ratio <= 1.35) return 'square_or_compact';
  return 'horizontal_split';
}

export function sanitizeSlug(value: string) {
  return value.toLowerCase().replaceAll('œ', 'oe').replaceAll('æ', 'ae').normalize('NFD')
    .replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64).replace(/_+$/g, '');
}

export function makeFormat(
  id: string, label: string, width: number, height: number, maxWeightBytes: number,
  safeZone: SafeZone = NO_INSETS, isCustom = false, secondary?: boolean, badge?: boolean,
): FormatSpec {
  const category = classifyFormat(width, height);
  const roomy = category !== 'banner_ultra_wide' && category !== 'square_or_compact';
  return {
    id, label, width, height, maxWeightBytes, safeZone: { ...safeZone }, category,
    filenameSuffix: id, enabled: true, isCustom, defaultArtwork: { focalX: .52, focalY: .34, zoom: 1 },
    defaultVisibility: { slot_1: true, slot_2: true, slot_3: true, slot_4: secondary ?? roomy, slot_5: badge ?? roomy },
  };
}

export const FORMATS: FormatSpec[] = [
  makeFormat('instagram_portrait', 'Instagram portrait', 1080, 1350, 1_500_000),
  makeFormat('story', 'Story (IG / TikTok)', 1080, 1920, 1_500_000, STORY_INSETS),
  makeFormat('linkedin', 'LinkedIn / Social', 1200, 627, 1_500_000),
  makeFormat('newsletter', 'En-tête Newsletter', 1200, 400, 300_000, NO_INSETS, false, true, false),
  makeFormat('bandeau_site', 'Bandeau Hero Site', 1440, 500, 400_000),
  makeFormat('pub_300x250', 'Pavé publicitaire', 300, 250, 150_000),
  makeFormat('pub_728x90', 'Leaderboard pub', 728, 90, 150_000),
];

export function defaults(spec: FormatSpec): FormatRenderState {
  return {
    formatId: spec.id, theme: 'light', artworkMode: 'cover', ...spec.defaultArtwork, visibility: { ...spec.defaultVisibility },
    showSafeZoneOverlay: hasInsets(spec), preferredFormat: 'jpg', reviewStatus: 'to_review',
  };
}

export function changeVisibility(current: Visibility, key: TextSlotId, checked: boolean): Visibility {
  if (key === 'slot_1' || key === 'slot_2') return current;
  const next = { ...current };
  const index = SLOT_IDS.indexOf(key);
  for (const [position, id] of SLOT_IDS.entries()) {
    if (id !== 'slot_1' && id !== 'slot_2' && (checked ? position <= index : position >= index)) next[id] = checked;
  }
  return next;
}

export function weightLabel(bytes: number) {
  const divisor = bytes >= 1_000_000 ? 1_000_000 : 1000;
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(bytes / divisor)} ${divisor === 1000 ? 'Ko' : 'Mo'}`;
}

export const INITIAL_STATES = () => Object.fromEntries(FORMATS.map(spec => [spec.id, defaults(spec)]));
