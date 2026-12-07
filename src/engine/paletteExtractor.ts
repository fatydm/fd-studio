import type { CampaignPalette } from '../types/campaign';

export type RGB = readonly [number, number, number];
export const rgb = (hex: string): RGB => [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16)) as unknown as RGB;
const hex = (color: RGB) => '#' + color.map(channel => Math.round(channel).toString(16).padStart(2, '0')).join('').toUpperCase();
const linear = Array.from({ length: 256 }, (_, i) => (i / 255 <= .04045 ? i / 255 / 12.92 : ((i / 255 + .055) / 1.055) ** 2.4));
export const luminance = (r: number, g: number, b: number) => .2126 * linear[r] + .7152 * linear[g] + .0722 * linear[b];
export const contrastFromLuminance = (a: number, b: number) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
export const getContrastRatio = (a: string, b: string) => contrastFromLuminance(luminance(...rgb(a)), luminance(...rgb(b)));

export function contrastAccent(accent: string, background: string, minimum = 4.5) {
  const target = rgb(getContrastRatio('#000000', background) >= getContrastRatio('#FFFFFF', background) ? '#000000' : '#FFFFFF');
  const source = rgb(accent);
  for (let step = 0; step <= 100; step++) {
    const candidate = hex([0, 1, 2].map(i => source[i] + (target[i] - source[i]) * step / 100) as unknown as RGB);
    if (getContrastRatio(candidate, background) >= minimum) return candidate;
  }
  return hex(target);
}

export function extractPalette(image: HTMLImageElement, palette: CampaignPalette) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const scale = 64 / Math.max(image.naturalWidth, image.naturalHeight);
  ctx.drawImage(image, 0, 0, image.naturalWidth * scale, image.naturalHeight * scale);
  const { data } = ctx.getImageData(0, 0, 64, 64);
  const bins = new Map<string, { red: number; green: number; blue: number; count: number }>();
  for (let offset = 0; offset < data.length; offset += 4) {
    const r = data[offset], g = data[offset + 1], b = data[offset + 2];
    const value = luminance(r, g, b);
    if (data[offset + 3] < 128 || value > .94 || value < .08) continue;
    const key = `${r >> 5} ${g >> 5} ${b >> 5}`;
    const bin = bins.get(key) ?? { red: 0, green: 0, blue: 0, count: 0 };
    bin.red += r;
    bin.green += g;
    bin.blue += b;
    bin.count++;
    bins.set(key, bin);
  }
  const ranked = [...bins.values()].map(({ red, green, blue, count }) => {
    const color: RGB = [red / count, green / count, blue / count];
    const max = Math.max(...color);
    const saturation = max ? (max - Math.min(...color)) / max : 0;
    return { color: hex(color), score: count * (.12 + saturation) };
  });
  const colors = ranked.sort((a, b) => b.score - a.score).slice(0, 5).map(bin => bin.color);
  const accent = colors[0] ?? palette.badgeBg;
  const badgeText = getContrastRatio('#FFFFFF', accent) >= getContrastRatio('#0F172A', accent) ? '#FFFFFF' : '#0F172A';
  return { colors, palette: { ...palette, badgeBg: accent, badgeText,
    accentOnLight: contrastAccent(accent, palette.lightBg), accentOnDark: contrastAccent(accent, palette.darkBg),
  } };
}
