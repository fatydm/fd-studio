import { weightLabel } from '../config/formats';
import { SLOT_IDS, type CampaignState } from '../types/campaign';
import type { FormatRenderState, FormatSpec } from '../types/formats';
import type { ExportResult } from './exporter';
import { usableRect, type Rect } from './layouts';
import { normalizeBrief, type RenderTelemetry } from './renderer';

export type QaStatus = 'PASS' | 'WARN' | 'FAIL';
export interface QaCheckItem { id: string; label: string; status: QaStatus; details: string }
export interface QaReport { formatId: string; overallStatus: QaStatus; checks: QaCheckItem[] }

function within(rect: Rect, bounds: Rect) {
  const epsilon = .001;
  return rect.x >= bounds.x - epsilon && rect.y >= bounds.y - epsilon &&
    rect.x + rect.width <= bounds.x + bounds.width + epsilon && rect.y + rect.height <= bounds.y + bounds.height + epsilon;
}

export function checkQuality(spec: FormatSpec, state: FormatRenderState, campaign: CampaignState, render: RenderTelemetry, result: ExportResult): QaReport {
  const { canvasWidth, canvasHeight, boxes, logoDrawWidth, logoDrawHeight, logoNativeRatio } = render;
  const canvas = { x: 0, y: 0, width: canvasWidth, height: canvasHeight };
  const logo = boxes.find(box => box.id === 'logo');
  const expectedTexts = campaign.textSlots.filter(slot => state.visibility[slot.id] && slot.content.trim());
  const renderedTexts = boxes.filter(box => box.id !== 'logo');
  const fidelity = expectedTexts.length === renderedTexts.length && expectedTexts.every(slot => {
    const matches = renderedTexts.filter(box => box.id === slot.id);
    return matches.length === 1 && matches[0].renderedText === normalizeBrief(slot.content);
  });
  const visibility = SLOT_IDS.map(id => state.visibility[id]);
  const priorityOK = visibility[0] && visibility[1]
    && visibility.every((visible, index) => !visible || visibility.slice(0, index).every(Boolean));
  const missing = campaign.textSlots.find(slot => slot.required && (!state.visibility[slot.id] || !slot.content.trim()));
  const overflow = boxes.find(box => !within(box, canvas) || box.overflowDetected);
  const outOfBounds = boxes.find(box => !within(box, usableRect(spec)));
  const contrast = renderedTexts.flatMap(box => (box.contrast ?? []).map(sample => ({ ...sample, id: box.id })));
  const worst = [...contrast].sort((a, b) => a.ratio / a.minimum - b.ratio / b.minimum)[0];
  const check = (id: string, label: string, pass: boolean, details: string): QaCheckItem =>
    ({ id, label, status: pass ? 'PASS' : 'FAIL', details });
  const logoCheck: QaCheckItem = render.logoPresent
    ? check('logo_integrity', 'Intégrité du logo', !!logo && within(logo, canvas)
      && Math.abs(logoDrawWidth / logoDrawHeight - logoNativeRatio) < .001, `Ratio natif ${logoNativeRatio.toFixed(3)}:1`)
    : { id: 'logo_integrity', label: 'Intégrité du logo', status: 'WARN', details: 'Aucun logo de campagne.' };
  if (logoCheck.status === 'PASS' && render.logoThemeMismatch) {
    logoCheck.status = 'WARN';
    logoCheck.details += ' · Variante du thème manquante';
  }
  const checks = [
    check('dimensions', 'Dimensions', canvasWidth === spec.width && canvasHeight === spec.height, `${canvasWidth} × ${canvasHeight} px`),
    check('weight', 'Poids du fichier', result.withinLimit && result.blob.size <= spec.maxWeightBytes,
      `${weightLabel(result.blob.size)} / ${weightLabel(spec.maxWeightBytes)} · ${result.mimeType === 'image/png' ? 'PNG' : 'JPG'}`),
    logoCheck,
    check('text_fidelity', 'Fidélité du texte', !campaign.textsLocked || fidelity,
      !campaign.textsLocked ? 'Mode édition libre' : fidelity ? 'Texte conforme au brief verrouillé' : 'Le texte dessiné diffère du brief verrouillé.'),
    check('priority_order', 'Ordre de priorité', priorityOK && !missing,
      missing ? `P${missing.priority} est obligatoire.` : priorityOK ? 'Hiérarchie respectée' : 'Un bloc prioritaire est masqué.'),
    check('no_overflow', 'Débordement', !overflow, overflow ? `Élément hors de son espace · ${overflow.id.replace('slot_', 'P')}` : 'Tous les éléments tiennent dans leur espace.'),
    check('safe_zones', 'Zones libres', !outOfBounds,
      outOfBounds ? `Zone utile dépassée · ${outOfBounds.id.replace('slot_', 'P')}`
        : Object.values(spec.safeZone).some(Boolean) ? 'Zones réservées respectées' : 'Sans zone réservée'),
    check('wcag_contrast', 'Contraste WCAG', !worst || worst.ratio >= worst.minimum,
      worst ? `${worst.ratio.toFixed(2)}:1 · seuil ${worst.minimum.toFixed(1)}:1 · ${worst.id.replace('slot_', 'P')}` : 'Aucun texte à mesurer'),
  ];
  return {
    formatId: spec.id, checks,
    overallStatus: checks.some(item => item.status === 'FAIL') ? 'FAIL' : checks.some(item => item.status === 'WARN') ? 'WARN' : 'PASS',
  };
}
