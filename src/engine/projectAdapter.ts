import { classifyFormat, sanitizeSlug } from '../config/formats';
import { DEMO_CAMPAIGN } from '../config/defaultCampaign';
import { CAMPAIGN_SCHEMA_VERSION, SLOT_IDS, type CampaignState } from '../types/campaign';
import type { FormatRenderState, FormatSpec } from '../types/formats';

export interface CampaignProject {
  campaign: CampaignState;
  formats: FormatSpec[];
  perFormatStates: Record<string, FormatRenderState>;
}

function between(value: number, min: number, max: number) {
  return Number.isFinite(value) && value >= min && value <= max;
}
function validArtwork(data: FormatSpec['defaultArtwork']) {
  return data && between(data.focalX, 0, 1) && between(data.focalY, 0, 1) && between(data.zoom, 1, 2.5);
}
function validVisibility(data: FormatSpec['defaultVisibility']) {
  return data && data.slot_1 === true && data.slot_2 === true && SLOT_IDS.every(id => typeof data[id] === 'boolean');
}
function validFormat(format: FormatSpec) {
  return format && typeof format.id === 'string' && typeof format.label === 'string' && !!format.label.trim()
    && typeof format.filenameSuffix === 'string' && !!format.filenameSuffix && sanitizeSlug(format.filenameSuffix) === format.filenameSuffix
    && Number.isInteger(format.width) && between(format.width, 120, 4096)
    && Number.isInteger(format.height) && between(format.height, 50, 4096)
    && Number.isSafeInteger(format.maxWeightBytes) && format.maxWeightBytes > 0
    && typeof format.enabled === 'boolean' && typeof format.isCustom === 'boolean'
    && format.category === classifyFormat(format.width, format.height)
    && ['top', 'bottom', 'left', 'right'].every(key => {
      const px = format.safeZone?.[key as keyof FormatSpec['safeZone']];
      return Number.isInteger(px) && px >= 0;
    })
    && format.safeZone.left + format.safeZone.right < format.width
    && format.safeZone.top + format.safeZone.bottom < format.height
    && validArtwork(format.defaultArtwork) && validVisibility(format.defaultVisibility);
}
function validCampaign(campaign: CampaignState) {
  return campaign && campaign.schemaVersion === CAMPAIGN_SCHEMA_VERSION && typeof campaign.campaignName === 'string'
    && typeof campaign.exportPrefix === 'string' && typeof campaign.textsLocked === 'boolean'
    && Object.keys(DEMO_CAMPAIGN.palette).every(key => /^#[0-9a-f]{6}$/i.test(campaign.palette?.[key as keyof CampaignState['palette']] ?? ''))
    && ['diagonal', 'split', 'scrim', 'card'].includes(campaign.design?.preset)
    && ['center', 'left'].includes(campaign.design.textAlign)
    && ['bands', 'outlined', 'plain'].includes(campaign.design.sloganStyle)
    && ['angled', 'pill', 'rect'].includes(campaign.design.badgeStyle)
    && typeof campaign.design.outerFrame === 'boolean' && typeof campaign.design.editorialFontOnHighlight === 'boolean'
    && between(campaign.design.diagonalAngleDeg, 0, 12) && between(campaign.design.scrimOpacity, .35, .9)
    && campaign.textSlots?.length === 5 && SLOT_IDS.every((id, i) => {
      const slot = campaign.textSlots[i];
      return slot?.id === id && slot.priority === i + 1 && typeof slot.content === 'string'
        && typeof slot.roleLabel === 'string' && typeof slot.required === 'boolean' && (i >= 2 || slot.required)
        && (slot.highlightWord === undefined || typeof slot.highlightWord === 'string')
        && (slot.lineBreakHint === undefined || typeof slot.lineBreakHint === 'string');
    })
    && ['demo', 'upload'].includes(campaign.assetsMeta?.artworkSource)
    && Object.entries(DEMO_CAMPAIGN.assetsMeta).every(([key, defaultValue]) => {
      const value = campaign.assetsMeta[key as keyof CampaignState['assetsMeta']];
      return typeof value === 'string' || (value === null && (defaultValue === null || key.startsWith('logo')));
    });
}

export function serializeCampaignState(campaign: CampaignState, formats: FormatSpec[], perFormatStates: Record<string, FormatRenderState>): string {
  return JSON.stringify({ campaign, formats, perFormatStates });
}

export function hydrateCampaignState(rawJson: string): CampaignProject {
  const project: CampaignProject | null = JSON.parse(rawJson);
  if (!project || !validCampaign(project.campaign) || !Array.isArray(project.formats)
    || !project.formats.every(validFormat) || !project.perFormatStates
    || new Set(project.formats.map(format => format.id)).size !== project.formats.length
    || new Set(project.formats.map(format => format.filenameSuffix)).size !== project.formats.length
    || !project.formats.every(format => {
      const state = project.perFormatStates[format.id];
      return state?.formatId === format.id && validArtwork(state) && validVisibility(state.visibility)
        && ['light', 'dark'].includes(state.theme) && ['cover', 'contain'].includes(state.artworkMode)
        && ['jpg', 'png'].includes(state.preferredFormat) && ['to_review', 'validated'].includes(state.reviewStatus)
        && typeof state.showSafeZoneOverlay === 'boolean';
    })) throw new Error('Données de campagne invalides ou version non prise en charge.');
  return project;
}
