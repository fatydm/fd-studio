export const CAMPAIGN_SCHEMA_VERSION = 1 as const;
export type LayoutPresetId = 'diagonal' | 'split' | 'scrim' | 'card';
export type TextAlignMode = 'left' | 'center';
export type SloganStyleMode = 'bands' | 'outlined' | 'plain';
export type BadgeStyleMode = 'angled' | 'pill' | 'rect';
export const SLOT_IDS = ['slot_1', 'slot_2', 'slot_3', 'slot_4', 'slot_5'] as const;
export type TextSlotId = typeof SLOT_IDS[number];

export interface TextSlot {
  id: TextSlotId;
  roleLabel: string;
  content: string;
  priority: 1 | 2 | 3 | 4 | 5;
  required: boolean;
  highlightWord?: string;
  lineBreakHint?: string;
}

export interface CampaignPalette {
  lightBg: string;
  darkBg: string;
  textOnLight: string;
  textOnDark: string;
  accentOnLight: string;
  accentOnDark: string;
  bannerBgLight: string;
  bannerTextLight: string;
  bannerBgDark: string;
  bannerTextDark: string;
  badgeBg: string;
  badgeText: string;
}

export interface CampaignDesignOptions {
  preset: LayoutPresetId;
  diagonalAngleDeg: number;
  scrimOpacity: number;
  textAlign: TextAlignMode;
  sloganStyle: SloganStyleMode;
  badgeStyle: BadgeStyleMode;
  outerFrame: boolean;
  editorialFontOnHighlight: boolean;
}

export interface CampaignAssetsMeta {
  artworkName: string;
  artworkSource: 'demo' | 'upload';
  logoForLightBgName: string | null;
  logoForDarkBgName: string | null;
  referenceMockupName: string | null;
  displayFontFamily: string;
  displayFontName: string;
  editorialFontFamily: string;
  editorialFontName: string;
}

export interface CampaignState {
  schemaVersion: typeof CAMPAIGN_SCHEMA_VERSION;
  campaignName: string;
  exportPrefix: string;
  textsLocked: boolean;
  palette: CampaignPalette;
  design: CampaignDesignOptions;
  textSlots: TextSlot[];
  assetsMeta: CampaignAssetsMeta;
}
