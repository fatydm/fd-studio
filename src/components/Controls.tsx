import { AlertTriangle, CheckCircle2, ChevronDown, ScanEye, SlidersHorizontal, Type } from 'lucide-react';
import type { CampaignState } from '../types/campaign';
import type { FormatRenderState } from '../types/formats';
import { changeVisibility } from '../config/formats';
import type { QaReport } from '../engine/qa';
import type { VisionReport } from '../engine/qaVisionAi';

export function Controls({ state, campaign, update }: { state: FormatRenderState; campaign: CampaignState; update: (patch: Partial<FormatRenderState>) => void }) {
  return <>
    <details className="control-section" open>
      <summary><SlidersHorizontal size={17} /> Cadrage et style <ChevronDown size={16} className="details-chevron" /></summary>
      <div className="control-body">
        {([
          { key: 'focalX', label: 'Position X', min: 0, max: 1, print: (value: number) => `${Math.round(value * 100)} %` },
          { key: 'focalY', label: 'Position Y', min: 0, max: 1, print: (value: number) => `${Math.round(value * 100)} %` },
          { key: 'zoom', label: 'Zoom du visuel', min: 1, max: 2.5, print: (value: number) => `${value.toFixed(2)}×` },
        ] as const).map(({ key, label, min, max, print }) => <label className="range-label" key={key}>
          <span>{label}<output>{print(state[key])}</output></span>
          <input type="range" min={min} max={max} step={.01} value={state[key]}
            disabled={state.artworkMode === 'contain'} onChange={event => update({ [key]: event.target.valueAsNumber })} />
        </label>)}
        <label className="field">Affichage du visuel
          <select value={state.artworkMode} onChange={event => update({ artworkMode: event.target.value as FormatRenderState['artworkMode'] })}>
            <option value="cover">Remplir (Cover)</option><option value="contain">Intégral (Contain)</option>
          </select>
        </label>
        <fieldset className="theme-field">
          <legend>Thème du format</legend>
          <div className="segmented">
            {(['light', 'dark'] as const).map(theme => <button type="button" className={state.theme === theme ? 'selected' : ''}
              aria-pressed={state.theme === theme} key={theme} onClick={() => update({ theme })}>{theme === 'light' ? 'Clair' : 'Sombre'}</button>)}
          </div>
        </fieldset>
        <label className="field">Format d’export
          <select value={state.preferredFormat} onChange={event => update({ preferredFormat: event.target.value as FormatRenderState['preferredFormat'] })}>
            <option value="jpg">JPG adaptatif</option><option value="png">PNG (si sous le plafond)</option>
          </select>
        </label>
      </div>
    </details>
    <details className="control-section" open>
      <summary><Type size={17} /> Hiérarchie des textes <ChevronDown size={16} className="details-chevron" /></summary>
      <div className="control-body">
        <ol className="priority-list">
          {campaign.textSlots.map(({ id, priority, roleLabel, required }) =>
            <li key={id}><label className="switch-row">
              <span><span className="priority-index">P{priority}</span> {roleLabel}</span>
              <input aria-label={`P${priority} · ${roleLabel}`} className="switch" type="checkbox" disabled={required}
                checked={state.visibility[id]} onChange={event => update({ visibility: changeVisibility(state.visibility, id, event.target.checked) })} />
            </label></li>)}
        </ol>
      </div>
    </details>
  </>;
}

export function QaPanel({ report, fallback, measurementError, valid, canAudit, auditing, vision, auditError, onAudit, onValidate }: {
  report?: QaReport; fallback?: boolean; measurementError?: string; valid: boolean; canAudit: boolean; auditing: boolean;
  vision?: VisionReport; auditError?: string; onAudit: () => void; onValidate: () => void;
}) {
  return <details className="control-section" open>
    <summary><CheckCircle2 size={17} /> Contrôle qualité <ChevronDown size={16} className="details-chevron" /></summary>
    <div className="control-body">
      {report ? <ul className="qa-checklist">
        {report.checks.map(item => <li key={item.id}>
          {item.status === 'PASS' ? <CheckCircle2 size={16} className="qa-pass" /> : <AlertTriangle size={16} className={item.status === 'WARN' ? 'qa-warn' : 'qa-fail'} />}
          <div><strong>{item.label}</strong><p>{item.details}</p></div>
        </li>)}
      </ul> : measurementError ? <p role="alert" className="notice error">{measurementError}</p>
        : <p role="status" className="muted small">Contrôles en cours…</p>}
      {fallback && <p className="notice">PNG trop lourd, converti en JPG adaptatif.</p>}
      <div className="audit-block">
        <span title={!canAudit ? 'Ajoutez une clé Gemini ou Claude dans les paramètres IA.' : undefined}>
          <button className="btn secondary full" onClick={onAudit} disabled={!canAudit || auditing}>
            <ScanEye size={16} />{auditing ? 'Audit en cours…' : 'Lancer l’Audit Vision IA'}
          </button>
        </span>
        {!canAudit && <p className="muted small">Audit optionnel. Les huit contrôles QA restent actifs sans clé.</p>}
        {auditError && <p className="notice error" role="alert">{auditError}</p>}
        {vision && <div className="audit-report">
          <strong>{vision.score}/100 · {vision.verdict === 'VALIDE' ? 'Validé' : 'À ajuster'}</strong>
          <p>Analysé par {vision.model}</p>
          <strong>Points forts</strong><ul>{vision.points_forts.map((point, index) => <li key={index}>{point}</li>)}</ul>
          <strong>Alertes</strong><ul>{vision.alertes.map((point, index) => <li key={index}>{point}</li>)}</ul>
          <p>{vision.suggestion_action}</p>
        </div>}
      </div>
      <button className="btn primary full" disabled={!valid && (!report || report.overallStatus === 'FAIL')} onClick={onValidate}>
        <CheckCircle2 size={17} /> {valid ? 'Repasser « À relire »' : 'Valider cette déclinaison'}
      </button>
    </div>
  </details>;
}
