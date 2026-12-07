import { CAMPAIGN_SCHEMA_VERSION, type CampaignState, type LayoutPresetId } from '../types/campaign';

export const DISPLAY_DEFAULT = 'system-ui';
export const EDITORIAL_DEFAULT = 'Georgia';

export const PRESET_LABELS: Record<LayoutPresetId, string> = {
  diagonal: 'Diagonale éditoriale', split: 'Split moderne', scrim: 'Plein cadre + Scrim', card: 'Carte flottante',
};

export const DEMO_CAMPAIGN: CampaignState = {
  schemaVersion: CAMPAIGN_SCHEMA_VERSION,
  campaignName: 'Horizon Créatif 2027', exportPrefix: 'horizon_creatif', textsLocked: false,
  palette: {
    lightBg: '#FCFAF6', darkBg: '#101D2D', textOnLight: '#15263B', textOnDark: '#FFFFFF',
    accentOnLight: '#006269', accentOnDark: '#6FE4D7',
    bannerBgLight: '#13283F', bannerTextLight: '#FFFFFF',
    bannerBgDark: '#E8F8F3', bannerTextDark: '#102432', badgeBg: '#FFCF62', badgeText: '#15263B',
  },
  design: {
    preset: 'diagonal', diagonalAngleDeg: 7, scrimOpacity: .78, textAlign: 'center',
    sloganStyle: 'bands', badgeStyle: 'angled', outerFrame: true, editorialFontOnHighlight: false,
  },
  textSlots: [
    { id: 'slot_1', priority: 1, required: true, roleLabel: 'Accroche / Dates', content: '14–16 MAI 2027' },
    { id: 'slot_2', priority: 2, required: true, roleLabel: 'Lieu / Info clé', content: 'GRANDE HALLE • ENTRÉE SUR INSCRIPTION' },
    { id: 'slot_3', priority: 3, required: false, roleLabel: 'Slogan / CTA', content: 'TROIS JOURS POUR IMAGINER|LE DESIGN DE DEMAIN', highlightWord: 'DESIGN' },
    { id: 'slot_4', priority: 4, required: false, roleLabel: 'Mention secondaire', content: '60 STUDIOS INVITÉS • CONFÉRENCES & ATELIERS' },
    { id: 'slot_5', priority: 5, required: false, roleLabel: 'Badge / Surtitre', content: 'ÉDITION 2027 · DESIGN & IA' },
  ],
  assetsMeta: {
    artworkName: 'Composition géométrique', artworkSource: 'demo', logoForLightBgName: 'Horizon // 27 — Encre',
    logoForDarkBgName: 'Horizon // 27 — Blanc', referenceMockupName: null,
    displayFontFamily: DISPLAY_DEFAULT, displayFontName: 'Sans sérif système',
    editorialFontFamily: EDITORIAL_DEFAULT, editorialFontName: 'Georgia / Sérif système',
  },
};

export function blankCampaign(): CampaignState {
  return {
    ...structuredClone(DEMO_CAMPAIGN),
    campaignName: 'Nouvelle campagne', exportPrefix: 'campagne',
    textSlots: DEMO_CAMPAIGN.textSlots.map(slot => ({ ...slot, content: '', highlightWord: '' })),
    assetsMeta: { ...DEMO_CAMPAIGN.assetsMeta, artworkName: '', artworkSource: 'upload', logoForLightBgName: null, logoForDarkBgName: null },
  };
}
