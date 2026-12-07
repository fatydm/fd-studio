import type { AssetRegistry } from '../types/assets';
import type { CampaignState, TextSlot, TextSlotId } from '../types/campaign';
import type { FormatRenderState, FormatSpec } from '../types/formats';
import { getLayout, inset, type Point, type Rect } from './layouts';
import { contrastFromLuminance, getContrastRatio, luminance, rgb } from './paletteExtractor';

export interface ContrastSample { ratio: number; minimum: number; fgColor: string; bgColor?: string }
export interface BoundingBox extends Rect {
  id: 'logo' | TextSlotId;
  renderedText?: string;
  fontSize?: number;
  contrast?: ContrastSample[];
  overflowDetected: boolean;
}
export interface RenderTelemetry {
  formatId: string;
  canvasWidth: number;
  canvasHeight: number;
  logoPresent: boolean;
  logoDrawWidth: number;
  logoDrawHeight: number;
  logoNativeRatio: number;
  logoThemeMismatch: boolean;
  boxes: BoundingBox[];
}
type Context = CanvasRenderingContext2D;

function polygon(ctx: Context, points: readonly Point[]) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
}
function drawArtwork(ctx: Context, image: HTMLImageElement, rect: Rect, state: FormatRenderState) {
  const { x, y, width, height } = rect;
  const { naturalWidth, naturalHeight } = image;
  if (state.artworkMode === 'contain') {
    const scale = Math.min(width / naturalWidth, height / naturalHeight);
    const w = naturalWidth * scale;
    const h = naturalHeight * scale;
    ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
    return;
  }
  const scale = Math.max(width / naturalWidth, height / naturalHeight) * Math.max(1, Math.min(2.5, state.zoom));
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = Math.max(0, Math.min(naturalWidth - sourceWidth, state.focalX * naturalWidth - sourceWidth / 2));
  const sourceY = Math.max(0, Math.min(naturalHeight - sourceHeight, state.focalY * naturalHeight - sourceHeight / 2));
  ctx.drawImage(image, sourceX, sourceY, sourceWidth, sourceHeight, x, y, width, height);
}


export function slotContent(slot: TextSlot) {
  const hint = slot.lineBreakHint;
  return hint && hint.includes('|') && hint.replaceAll('|', '') === slot.content.replace(/\r?\n|\|/g, '')
    ? hint : slot.content;
}

export const normalizeBrief = (text: string) => text.replace(/\r?\n|\|/g, '');

function textSegments(line: string, word?: string): { text: string; highlighted: boolean }[] {
  if (!word) return [{ text: line, highlighted: false }];
  const personal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])(${personal})(?![\\p{L}\\p{N}_])`, 'giu');
  return line.split(pattern).map((text, index) => ({ text, highlighted: index % 2 === 1 })).filter(part => part.text);
}

function measureLine(ctx: Context, line: string, slot: TextSlot, size: number, campaign: CampaignState, assets: AssetRegistry) {
  let advance = 0, left = 0, right = 0, ascent = Math.ceil(size * .72), descent = Math.ceil(size * .12);
  const segments = textSegments(line, slot.highlightWord?.trim()).map(part => {
    const editorial = part.highlighted && campaign.design.editorialFontOnHighlight;
    const asset = assets.fonts[editorial ? 'editorial' : 'display'];
    const family = asset ? `"${asset.face.family}"` : editorial ? 'Georgia, serif' : 'system-ui, sans-serif';
    const weight = editorial ? 400 : slot.priority === 1 ? 800 : 700;
    const font = `${weight} ${size}px ${family}`;
    ctx.font = font;
    const m = ctx.measureText(part.text);
    const offset = advance;
    left = Math.min(left, offset - m.actualBoundingBoxLeft);
    right = Math.max(right, offset + m.actualBoundingBoxRight, offset + m.width);
    ascent = Math.max(ascent, m.actualBoundingBoxAscent);
    descent = Math.max(descent, m.actualBoundingBoxDescent);
    advance += m.width;
    return { ...part, offset, font, weight, left: offset - m.actualBoundingBoxLeft, right: offset + m.actualBoundingBoxRight };
  });
  return { segments, left, width: right - left, ascent, descent };
}

function measureBlock(ctx: Context, slot: TextSlot, zone: Rect, campaign: CampaignState, assets: AssetRegistry, banner: boolean, scale: number) {
  const minimum = slot.priority === 1 ? banner ? 16 : 14 : 10;
  const unit = Math.min(zone.height, zone.width * (banner ? .48 : .76));
  const coefficient = [.225, .094, .096, .075, .077][slot.priority - 1];
  const initial = Math.max(minimum, Math.min(140, Math.round(unit * coefficient * scale)));
  const boxed = slot.priority === 5 || (slot.priority === 3 && campaign.design.sloganStyle !== 'plain');
  const explicit = slotContent(slot).split(/\r?\n|\|/);
  const plan = (items: string[], size: number, separator = '') => {
    const padX = boxed ? size * .5 : 0;
    const padY = boxed ? Math.max(2, size * .18) : 0;
    const lines = items.map(line => measureLine(ctx, line, slot, size, campaign, assets));
    const gap = Math.max(1, size * .14);
    return {
      slot, padX, padY, lines, gap, size, separator,
      height: lines.reduce((sum, line) => sum + line.ascent + line.descent + 2 * padY, 0) + gap * (lines.length - 1),
      width: Math.max(...lines.map(line => line.width + 2 * padX)),
    };
  };
  let block = plan(explicit, initial);
  for (let size = initial - 1; block.width > zone.width && size >= minimum; size--) block = plan(explicit, size);
  if (block.width > zone.width && explicit.length === 1) {
    // Split only at an existing plain space so locked copy can be reconstructed exactly.
    const options = [...explicit[0].matchAll(/ /g)].map(match => match.index);
    let best = block;
    for (const index of options) {
      const wrapped = plan([explicit[0].slice(0, index), explicit[0].slice(index + 1)], minimum, ' ');
      if (wrapped.width < best.width) best = wrapped;
    }
    block = best;
  }
  return block;
}
type BlockPlan = ReturnType<typeof measureBlock>;

function paintRect(ctx: Context, rect: Rect, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
}

function contrastAt(ctx: Context, text: string, bg: string | undefined, rect: Rect, minimum: number): ContrastSample {
  if (bg) return { ratio: getContrastRatio(text, bg), minimum, fgColor: text, bgColor: bg };
  const x = Math.max(0, Math.floor(rect.x)), y = Math.max(0, Math.floor(rect.y));
  const w = Math.min(ctx.canvas.width, Math.ceil(rect.x + rect.width)) - x;
  const h = Math.min(ctx.canvas.height, Math.ceil(rect.y + rect.height)) - y;
  if (w <= 0 || h <= 0) return { ratio: 0, minimum, fgColor: text };
  const fg = luminance(...rgb(text));
  const data = ctx.getImageData(x, y, w, h).data;
  let ratio = Infinity;
  for (let i = 0; i < data.length; i += 4) {
    ratio = Math.min(ratio, contrastFromLuminance(fg, luminance(data[i], data[i + 1], data[i + 2])));
  }
  return { ratio, minimum, fgColor: text };
}

function drawBlock(
  ctx: Context, block: BlockPlan, zone: Rect, top: number, campaign: CampaignState, dark: boolean,
  panelBackground: string | undefined, groupOverflow: boolean, badgeOverArtwork = false,
): BoundingBox {
  const { slot, lines, size, padX, padY, gap } = block;
  const { palette, design } = campaign;
  const accent = dark ? palette.accentOnDark : palette.accentOnLight;
  const ink = dark ? palette.textOnDark : palette.textOnLight;
  const badge = slot.priority === 5;
  const bands = slot.priority === 3 && design.sloganStyle === 'bands';
  const outlined = slot.priority === 3 && design.sloganStyle === 'outlined';
  const bg = badge ? palette.badgeBg : bands ? (dark ? palette.bannerBgDark : palette.bannerBgLight) : panelBackground;
  const fg = badge ? palette.badgeText : bands ? (dark ? palette.bannerTextDark : palette.bannerTextLight)
    : (slot.priority === 2 || slot.priority === 4) ? accent : ink;
  const highlight = bands || badge ? (luminance(...rgb(bg!)) > .35 ? palette.accentOnLight : palette.accentOnDark) : accent;
  const contrast: ContrastSample[] = [];
  let y = top;
  let minX = Infinity, maxX = -Infinity;
  for (const line of lines) {
    const width = line.width + 2 * padX;
    const align = badgeOverArtwork ? 'right' : design.textAlign;
    const x = align === 'center' ? zone.x + (zone.width - width) / 2 : align === 'right' ? zone.x + zone.width - width : zone.x;
    const height = line.ascent + line.descent + 2 * padY;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x + width);
    if (badge && design.badgeStyle === 'pill') {
      ctx.beginPath();
      ctx.roundRect(x, y, width, height, Math.min(width, height) / 2);
      ctx.fillStyle = bg!;
      ctx.fill();
    } else if (badge && design.badgeStyle === 'angled') {
      const cut = Math.min(padX * .8, width / 4);
      polygon(ctx, [[x + cut, y], [x + width, y], [x + width - cut, y + height], [x, y + height]]);
      ctx.fillStyle = bg!;
      ctx.fill();
    } else if (badge || bands) paintRect(ctx, { x, y, width, height }, bg!);
    if (outlined) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, Math.max(0, width - 2), height - 2);
    }
    const start = x + padX - line.left;
    for (const segment of line.segments) {
      if (!segment.text.trim()) continue;
      const color = segment.highlighted ? highlight : fg;
      const textRect = { x: start + segment.left, y: y + padY, width: segment.right - segment.left, height: line.ascent + line.descent };
      contrast.push(contrastAt(ctx, color, bg, textRect, size >= 24 && segment.weight >= 700 ? 3 : 4.5));
    }
    for (const segment of line.segments) {
      ctx.font = segment.font;
      ctx.fillStyle = segment.highlighted ? highlight : fg;
      ctx.fillText(segment.text, start + segment.offset, y + padY + line.ascent);
    }
    y += height + gap;
  }
  return {
    id: slot.id, x: minX, y: top, width: maxX - minX, height: block.height, fontSize: size, contrast,
    renderedText: lines.map(line => line.segments.map(segment => segment.text).join('')).join(block.separator),
    overflowDetected: groupOverflow || minX < zone.x - .01 || maxX > zone.x + zone.width + .01 || top + block.height > zone.y + zone.height + .01,
  };
}

function drawGroup(
  ctx: Context, slots: TextSlot[], zone: Rect, campaign: CampaignState, assets: AssetRegistry,
  dark: boolean, bg: string | undefined, banner: boolean, badgeOverArtwork = false,
) {
  const padding = Math.max(2, Math.min(zone.width, zone.height) * (banner ? .012 : .026));
  let blocks: BlockPlan[] = [];
  let height = 0;
  let gap = 0;
  for (const scale of [1, .88, .75, .62, .5, .37, .25, 0]) {
    blocks = slots.map(slot => measureBlock(ctx, slot, zone, campaign, assets, banner, scale));
    gap = padding * Math.max(.45, scale);
    height = blocks.reduce((sum, block) => sum + block.height, 0) + Math.max(0, blocks.length - 1) * gap;
    if (height <= zone.height) break;
  }
  const overflow = height > zone.height;
  let top = zone.y + (badgeOverArtwork ? 0 : Math.max(0, (zone.height - height) / 2));
  return blocks.map(block => {
    const box = drawBlock(ctx, block, zone, top, campaign, dark, bg, overflow, badgeOverArtwork);
    top += block.height + gap;
    return box;
  });
}

function drawLogo(ctx: Context, image: HTMLImageElement, zone: Rect, centered: boolean): BoundingBox {
  const ratio = image.naturalWidth / image.naturalHeight;
  const width = Math.min(zone.width, zone.height * ratio);
  const height = width / ratio;
  const x = zone.x + (centered ? (zone.width - width) / 2 : 0);
  const y = zone.y + (zone.height - height) / 2;
  ctx.drawImage(image, x, y, width, height);
  return { id: 'logo', x, y, width, height, overflowDetected: false };
}

function drawSafeZone(ctx: Context, spec: FormatSpec) {
  const { width: w, height: h, safeZone: zone } = spec;
  const bands = [{ x: 0, y: 0, width: w, height: zone.top }, { x: 0, y: h - zone.bottom, width: w, height: zone.bottom },
    { x: 0, y: zone.top, width: zone.left, height: h - zone.top - zone.bottom },
    { x: w - zone.right, y: zone.top, width: zone.right, height: h - zone.top - zone.bottom }];
  ctx.save();
  ctx.strokeStyle = '#DC2626';
  ctx.setLineDash([12, 8]);
  for (const band of bands) {
    if (!band.width || !band.height) continue;
    paintRect(ctx, band, 'rgba(220,38,38,.22)');
    ctx.strokeRect(band.x, band.y, band.width, band.height);
  }
  ctx.restore();
}

export function renderFormatToCanvas(
  canvas: HTMLCanvasElement, spec: FormatSpec, state: FormatRenderState, campaign: CampaignState,
  assets: AssetRegistry, { isExport }: { isExport: boolean },
): RenderTelemetry {
  canvas.width = spec.width;
  canvas.height = spec.height;
  const scrim = campaign.design.preset === 'scrim';
  const card = campaign.design.preset === 'card';
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: scrim });
  if (!ctx) throw new Error('Canvas 2D indisponible.');
  const dark = state.theme === 'dark';
  const background = dark ? campaign.palette.darkBg : campaign.palette.lightBg;
  const accent = dark ? campaign.palette.accentOnDark : campaign.palette.accentOnLight;
  const layout = getLayout(spec, campaign.design);
  const { editorial } = layout;
  paintRect(ctx, { x: 0, y: 0, width: spec.width, height: spec.height }, background);
  const artwork = assets.images.artwork?.image;
  if (artwork) {
    ctx.save();
    if (layout.clip) { polygon(ctx, layout.clip); ctx.clip(); }
    ctx.imageSmoothingQuality = 'high';
    drawArtwork(ctx, artwork, state.artworkMode === 'contain' ? layout.contain : layout.artwork, state);
    ctx.restore();
  }
  if (layout.divider) paintRect(ctx, layout.divider, accent);
  const stagePad = Math.min(editorial.width, editorial.height) * (layout.banner ? .07 : .06);
  let textZone = inset(editorial, stagePad);
  if (scrim) {
    const start = layout.horizontal ? textZone.x : textZone.y;
    const falloff = Math.max(1, layout.horizontal ? editorial.width * .33 : editorial.height * .30);
    const [r, g, b] = dark ? [0, 0, 0] : [255, 255, 255];
    const gradient = layout.horizontal ? ctx.createLinearGradient(start - falloff, 0, start, 0)
      : ctx.createLinearGradient(0, start - falloff, 0, start);
    gradient.addColorStop(0, `rgba(${r},${g},${b},0)`);
    gradient.addColorStop(1, `rgba(${r},${g},${b},${campaign.design.scrimOpacity})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, spec.width, spec.height);
  } else if (card) {
    ctx.save();
    ctx.shadowColor = '#00000055';
    ctx.shadowBlur = Math.min(editorial.height * .045, 20);
    ctx.shadowOffsetY = ctx.shadowBlur / 3;
    ctx.beginPath();
    ctx.roundRect(editorial.x, editorial.y, editorial.width, editorial.height, Math.min(16, editorial.height * .035));
    ctx.fillStyle = background;
    ctx.fill();
    ctx.restore();
  }

  const expected = assets.images[dark ? 'logoForDarkBg' : 'logoForLightBg']?.image;
  const fallback = assets.images[dark ? 'logoForLightBg' : 'logoForDarkBg']?.image;
  const image = expected ?? fallback;
  const boxes: BoundingBox[] = [];
  if (image) {
    let logoZone: Rect;
    if (layout.logoColumn) {
      logoZone = inset(layout.logoColumn, stagePad);
    } else if (layout.banner) {
      const width = textZone.width * .20;
      logoZone = { ...textZone, width };
      const offset = width + stagePad;
      textZone = { ...textZone, x: textZone.x + offset, width: textZone.width - offset };
    } else {
      const height = textZone.height * (layout.horizontal ? .29 : .25);
      const width = textZone.width * (layout.horizontal ? .45 : .43);
      logoZone = { ...textZone, width, height,
        x: textZone.x + (campaign.design.textAlign === 'center' ? (textZone.width - width) / 2 : 0) };
      const offset = height + stagePad * .6;
      textZone = { ...textZone, y: textZone.y + offset, height: textZone.height - offset };
    }
    boxes.push(drawLogo(ctx, image, logoZone, campaign.design.textAlign === 'center' || layout.banner));
  }

  const slots = campaign.textSlots.filter(slot => state.visibility[slot.id] && slot.content.trim());
  const badge = slots.find(slot => slot.priority === 5);
  const placedBadge = badge && layout.badgeZone && !layout.banner;
  const inPanel = placedBadge ? slots.filter(slot => slot !== badge) : slots;
  const bg = scrim ? undefined : background;
  const secondary = inPanel.filter(slot => slot.priority > 2);
  if (layout.banner && secondary.length && textZone.width >= 170) {
    const gap = stagePad;
    const half = (textZone.width - gap) / 2;
    boxes.push(...drawGroup(ctx, inPanel.filter(slot => slot.priority <= 2), { ...textZone, width: half }, campaign, assets, dark, bg, true));
    boxes.push(...drawGroup(ctx, secondary, { ...textZone, x: textZone.x + half + gap, width: half }, campaign, assets, dark, bg, true));
  } else boxes.push(...drawGroup(ctx, inPanel, textZone, campaign, assets, dark, bg, layout.banner));
  if (placedBadge) boxes.push(...drawGroup(ctx, [badge], layout.badgeZone!, campaign, assets, dark, undefined, false, true));
  if (!isExport && state.showSafeZoneOverlay) drawSafeZone(ctx, spec);
  const logo = boxes.find(box => box.id === 'logo');
  return {
    formatId: spec.id, canvasWidth: canvas.width, canvasHeight: canvas.height, boxes,
    logoPresent: !!logo, logoDrawWidth: logo?.width ?? 0, logoDrawHeight: logo?.height ?? 0,
    logoNativeRatio: image ? image.naturalWidth / image.naturalHeight : 0, logoThemeMismatch: !expected && !!fallback,
  };
}
