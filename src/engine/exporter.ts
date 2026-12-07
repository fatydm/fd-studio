import { sanitizeSlug } from '../config/formats';
import type { ExportFormat, FormatRenderState, FormatSpec } from '../types/formats';
import type { CampaignState } from '../types/campaign';
import type { AssetRegistry } from '../types/assets';
import { checkQuality } from './qa';
import { renderFormatToCanvas } from './renderer';

type ImageMime = 'image/jpeg' | 'image/png';

export interface ExportResult {
  blob: Blob;
  filename: string;
  mimeType: ImageMime;
  sizeBytes: number;
  qualityUsed: number;
  withinLimit: boolean;
  pngFallback: boolean;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: ImageMime, quality?: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob || blob.type !== type) reject(new Error('Encodage de l’image indisponible.'));
      else resolve(blob);
    }, type, quality);
  });
}

export async function exportCanvasWithinLimit(
  canvas: HTMLCanvasElement, spec: FormatSpec, preferredFormat: ExportFormat, prefix: string,
): Promise<ExportResult> {
  const within = (blob: Blob) => blob.size <= spec.maxWeightBytes;
  const result = (blob: Blob, mimeType: ImageMime, qualityUsed: number): ExportResult => ({
    blob, mimeType, qualityUsed, sizeBytes: blob.size, withinLimit: within(blob),
    pngFallback: preferredFormat === 'png' && mimeType === 'image/jpeg',
    filename: `${sanitizeSlug(prefix) || 'campagne'}_${spec.filenameSuffix}.${mimeType === 'image/png' ? 'png' : 'jpg'}`,
  });
  if (preferredFormat === 'png') {
    const png = await canvasToBlob(canvas, 'image/png');
    if (within(png)) return result(png, 'image/png', 1);
  }

  const jpeg = (quality: number) => canvasToBlob(canvas, 'image/jpeg', quality);
  let high = .92;
  let low = .40;
  const first = await jpeg(high);
  if (within(first)) return result(first, 'image/jpeg', high);

  let best = await jpeg(low);
  if (!within(best)) {
    for (const quality of [.35, .30, .25]) {
      best = await jpeg(quality);
      if (within(best) || quality === .25) return result(best, 'image/jpeg', quality);
    }
  }
  for (let i = 0; i < 7; i++) {
    const quality = (low + high) / 2;
    const candidate = await jpeg(quality);
    if (within(candidate)) {
      best = candidate;
      low = quality;
    } else high = quality;
  }
  return result(best, 'image/jpeg', low);
}

export async function prepareExport(spec: FormatSpec, state: FormatRenderState, campaign: CampaignState, assets: AssetRegistry) {
  const canvas = document.createElement('canvas');
  const telemetry = renderFormatToCanvas(canvas, spec, state, campaign, assets, { isExport: true });
  const result = await exportCanvasWithinLimit(canvas, spec, state.preferredFormat, campaign.exportPrefix);
  return { result, report: checkQuality(spec, state, campaign, telemetry, result) };
}

export async function preparePack(
  formats: FormatSpec[], states: Readonly<Record<string, FormatRenderState>>, campaign: CampaignState, assets: AssetRegistry,
) {
  const accepted: ExportResult[] = [];
  const failures: string[] = [];
  for (const spec of formats.filter(format => format.enabled)) {
    const { result, report } = await prepareExport(spec, states[spec.id], campaign, assets);
    if (report.overallStatus === 'FAIL') failures.push(spec.label);
    else accepted.push(result);
  }
  return { accepted, failures };
}

export async function exportPack(results: ExportResult[], prefix: string) {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const result of results) zip.file(result.filename, result.blob);
  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, filename: `${sanitizeSlug(prefix) || 'campagne'}_pack_${results.length}_formats.zip` };
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
