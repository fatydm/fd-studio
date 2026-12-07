import type { CampaignDesignOptions } from '../types/campaign';
import type { FormatSpec } from '../types/formats';

export interface Rect { x: number; y: number; width: number; height: number }
export type Point = readonly [number, number];

export function usableRect(spec: FormatSpec): Rect {
  const { left, right, top, bottom } = spec.safeZone;
  return { x: left, y: top, width: spec.width - left - right, height: spec.height - top - bottom };
}
export function inset(rect: Rect, amount: number): Rect {
  const margin = Math.min(amount, rect.width / 4, rect.height / 4);
  return { x: rect.x + margin, y: rect.y + margin, width: rect.width - 2 * margin, height: rect.height - 2 * margin };
}

export function getLayout(spec: FormatSpec, design: CampaignDesignOptions) {
  const usable = usableRect(spec);
  const { x, y, width: w, height: h } = usable;
  const banner = spec.category === 'banner_ultra_wide' || w / h > 4 || h <= 120;
  const horizontal = banner || spec.category === 'horizontal_split';
  const compact = spec.category === 'square_or_compact';
  const full = { x: 0, y: 0, width: spec.width, height: spec.height };
  const diagonal = design.preset === 'diagonal';
  const split = diagonal || design.preset === 'split';
  const frame = design.outerFrame && !banner && !(compact && Math.min(w, h) <= 360)
    ? Math.round(Math.min(w, h) * .02) : 0;
  let artwork = full;
  let contain = full;
  let editorial = usable;
  let logoColumn: Rect | undefined;
  let badgeZone: Rect | undefined;
  let clip: Point[] | undefined;
  let divider: Rect | undefined;

  if (split) {
    const source = inset(usable, frame);
    const tangent = diagonal ? Math.tan(design.diagonalAngleDeg * Math.PI / 180) : 0;
    if (horizontal) {
      const edge = x + w * (banner ? .16 : diagonal ? .42 : .45);
      const shift = Math.min(source.height * tangent / 2, w * .08);
      artwork = { ...source, width: edge + shift - source.x };
      contain = { ...source, width: edge - shift - source.x };
      clip = [[source.x, source.y], [edge + shift, source.y], [edge - shift, source.y + source.height], [source.x, source.y + source.height]];
      editorial = { x: edge + shift, y, width: x + w - edge - shift, height: h };
      if (banner) {
        const logoWidth = Math.min(w * .19, editorial.width * .28);
        logoColumn = { ...editorial, width: logoWidth };
        editorial = { ...editorial, x: editorial.x + logoWidth, width: editorial.width - logoWidth };
      }
      if (!diagonal) divider = { x: banner ? editorial.x : edge, y: source.y, width: Math.min(3, w * .009), height: source.height };
    } else {
      const edge = y + h * (compact ? diagonal ? .44 : .42 : diagonal ? .56 : .52);
      const shift = Math.min(source.width * tangent / 2, h * .09);
      artwork = { ...source, height: edge + shift - source.y };
      contain = { ...source, height: edge - shift - source.y };
      clip = [[source.x, source.y], [source.x + source.width, source.y], [source.x + source.width, edge + shift], [source.x, edge - shift]];
      editorial = { x, y: edge + shift, width: w, height: y + h - edge - shift };
      if (!diagonal) divider = { x: source.x, y: edge, width: source.width, height: Math.min(3, h * .009) };
    }
    if (diagonal && !banner) {
      const margin = Math.min(source.width, source.height) * .047;
      badgeZone = { x: source.x + margin, y: source.y + margin, width: contain.width - 2 * margin, height: contain.height / 3 };
    }
  } else if (design.preset === 'card') {
    const inner = inset(usable, Math.min(w, h) * .05);
    const fraction = banner ? .78 : .57;
    editorial = horizontal
      ? { ...inner, x: inner.x + inner.width * (1 - fraction), width: inner.width * fraction }
      : { ...inner, y: inner.y + inner.height * .45, height: inner.height * .55 };
  } else {
    editorial = horizontal
      ? { x: x + w * .35, y, width: w * .65, height: h }
      : { x, y: y + h * .45, width: w, height: h * .55 };
  }

  return { usable, artwork, contain, editorial, clip, logoColumn, badgeZone, divider, horizontal, banner };
}
