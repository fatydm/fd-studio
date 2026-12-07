import { Check, ChevronLeft, Download, Eye, FileImage, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { hasInsets } from '../config/formats';
import type { VisionReport } from '../engine/qaVisionAi';
import type { AssetRegistry } from '../types/assets';
import type { CampaignState } from '../types/campaign';
import type { FormatRenderState, FormatSpec } from '../types/formats';
import { Controls, QaPanel } from './Controls';
import { ArtworkCanvas, FORMAT_ICONS, ReviewStatus, type ExportPreview } from './Previews';

export type ActiveAudit = { report?: VisionReport; error?: string; pending?: boolean };

export function StudioEditor({ spec, state, campaign, assets, formats, states, measurement, measurementError, audit, busy, hasKey, onGallery, onSelect, onChange, onValidate, onReset, onDownload, onAudit }: {
  spec: FormatSpec; state: FormatRenderState; campaign: CampaignState; assets: AssetRegistry;
  formats: FormatSpec[]; states: Record<string, FormatRenderState>; measurement: (id: string) => ExportPreview | undefined;
  audit?: ActiveAudit; measurementError?: string; busy: boolean; hasKey: boolean; onGallery: () => void; onSelect: (id: string) => void;
  onChange: (patch: Partial<FormatRenderState>) => void; onValidate: () => void; onReset: () => void; onDownload: () => void; onAudit: () => void;
}) {
  const [actualSize, setActualSize] = useState(false);
  const preview = measurement(spec.id);
  return <main className="workspace studio">
    <div className="studio-title">
      <button className="btn quiet" onClick={onGallery}><ChevronLeft size={17} /> Galerie</button>
      <h1>{spec.label}</h1><p>{spec.width} × {spec.height} px</p>
      <ReviewStatus valid={state.reviewStatus === 'validated'} />
    </div>
    <div className="studio-grid">
      <aside className="sidebar" aria-label="Sélection du format">
        <h2>Formats actifs</h2>
        {formats.map(format => {
          const Icon = FORMAT_ICONS[format.id] ?? FileImage;
          const qa = measurement(format.id)?.report.overallStatus;
          return <button key={format.id} className={`nav-format ${format.id === spec.id ? 'current' : ''}`}
            aria-pressed={format.id === spec.id} onClick={() => onSelect(format.id)}>
            <Icon size={16} /><span><strong>{format.label}</strong><small>{format.width} × {format.height} px</small></span>
            <span className={`format-dot ${qa?.toLowerCase() ?? ''}`} title={qa ? `QA · ${qa}` : 'QA en cours'} />
            {states[format.id]?.reviewStatus === 'validated' && <Check size={13} className="qa-pass" aria-label="Validé" />}
          </button>;
        })}
      </aside>
      <section className="scene" aria-label="Aperçu de la déclinaison">
        <div className="scene-toolbar">
          <div className="segmented">
            <button className={!actualSize ? 'selected' : ''} aria-pressed={!actualSize} onClick={() => setActualSize(false)}>Ajuster</button>
            <button className={actualSize ? 'selected' : ''} aria-pressed={actualSize} onClick={() => setActualSize(true)}>100 %</button>
          </div>
          {hasInsets(spec) && <button className="btn secondary" aria-pressed={state.showSafeZoneOverlay}
            onClick={() => onChange({ showSafeZoneOverlay: !state.showSafeZoneOverlay })}><Eye size={16} /> Zones libres</button>}
          <button className="icon-btn" title="Réinitialiser ce format" aria-label="Réinitialiser ce format" onClick={onReset}><RotateCcw size={17} /></button>
          <button className="icon-btn" title="Télécharger ce format" aria-label="Télécharger ce format" disabled={busy} onClick={onDownload}><Download size={17} /></button>
        </div>
        <div className={`scene-well ${actualSize ? 'actual-size' : ''}`}>
          <ArtworkCanvas spec={spec} state={state} campaign={campaign} assets={assets} overlay />
        </div>
      </section>
      <aside className="inspectors" aria-label="Contrôles du format">
        <Controls state={state} campaign={campaign} update={onChange} />
        <QaPanel measurementError={measurementError} report={preview?.report} fallback={preview?.result.pngFallback} valid={state.reviewStatus === 'validated'}
          canAudit={hasKey} auditing={!!audit?.pending} vision={audit?.report} auditError={audit?.error}
          onAudit={onAudit} onValidate={onValidate} />
      </aside>
    </div>
  </main>;
}
