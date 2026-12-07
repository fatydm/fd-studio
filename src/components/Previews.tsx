import { useLayoutEffect, useRef } from 'react';
import { BadgeCheck, BookOpen, Download, FileImage, Mail, Monitor, PanelsTopLeft, Pencil, RectangleHorizontal, Smartphone } from 'lucide-react';
import { weightLabel } from '../config/formats';
import type { AssetRegistry } from '../types/assets';
import type { CampaignState } from '../types/campaign';
import type { FormatRenderState, FormatSpec } from '../types/formats';
import { renderFormatToCanvas } from '../engine/renderer';
import type { prepareExport } from '../engine/exporter';

export type ExportPreview = Awaited<ReturnType<typeof prepareExport>>;

export const FORMAT_ICONS: Record<string, typeof FileImage> = {
  instagram_portrait: FileImage, story: Smartphone, linkedin: BookOpen, newsletter: Mail,
  bandeau_site: Monitor, pub_300x250: PanelsTopLeft, pub_728x90: RectangleHorizontal,
};

export function ArtworkCanvas({ spec, state, campaign, assets, overlay = false }: {
  spec: FormatSpec; state: FormatRenderState; campaign: CampaignState; assets: AssetRegistry; overlay?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    if (ref.current) renderFormatToCanvas(ref.current, spec, state, campaign, assets, { isExport: !overlay });
  }, [assets, campaign, spec, state, overlay]);
  return <canvas ref={ref} role="img" aria-label={`Déclinaison ${spec.label}, ${spec.width} par ${spec.height} pixels`} />;
}

export function ReviewStatus({ valid }: { valid: boolean }) {
  return <span className={`status ${valid ? 'valid' : 'review'}`}>
    <span className="status-dot" />{valid ? 'Validé' : 'À relire'}
  </span>;
}

export function FormatCard({ spec, state, campaign, assets, measurement, error, valid, busy, onEdit, onDownload }: {
  spec: FormatSpec; state: FormatRenderState; campaign: CampaignState; assets: AssetRegistry; measurement?: ExportPreview; error?: string; valid: boolean;
  busy: boolean; onEdit: (id: string) => void; onDownload: (id: string) => void;
}) {
  const Icon = FORMAT_ICONS[spec.id] ?? FileImage;
  const errors = measurement?.report.checks.filter(check => check.status === 'FAIL').length;
  const warnings = measurement?.report.checks.filter(check => check.status === 'WARN').length ?? 0;
  return <article className="format-card">
    <header className="format-head">
      <span className="format-icon"><Icon size={18} /></span>
      <div className="min-w-0"><h3>{spec.label}</h3><span className="subtle">{spec.width} × {spec.height} px</span></div>
      <ReviewStatus valid={valid} />
    </header>
    <button className="preview-well" aria-label={`Éditer ${spec.label}`} onClick={() => onEdit(spec.id)}>
      <ArtworkCanvas spec={spec} state={state} campaign={campaign} assets={assets} />
    </button>
    <div className="format-bottom">
      <div className="format-meta">
        <span>{measurement ? weightLabel(measurement.result.sizeBytes) : error ? 'Mesure indisponible' : 'Calcul…'} / {weightLabel(spec.maxWeightBytes)}</span>
        {errors !== undefined && <span className={errors ? 'qa-fail' : warnings ? 'qa-warn' : 'qa-pass'}><BadgeCheck size={15} />{errors ? `${errors} erreur(s)` : warnings ? `${warnings} alerte(s) QA` : '8/8 QA'}</span>}
      </div>
      <div className="format-actions">
        <button className="edit-action" onClick={() => onEdit(spec.id)}><Pencil size={15} /> Éditer</button>
        <button className="icon-btn" title="Télécharger" aria-label={`Télécharger ${spec.label}`} onClick={() => onDownload(spec.id)} disabled={busy}><Download size={17} /></button>
      </div>
    </div>
  </article>;
}
