import { useEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { makeFormat, NO_INSETS, sanitizeSlug, STORY_INSETS } from '../config/formats';
import type { FormatSpec, SafeZone } from '../types/formats';
import { VISION_MODELS, type VisionSettings } from '../engine/qaVisionAi';

export function Dialog({ title, onClose, className = '', children }: {
  title: string; onClose: () => void; className?: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className={className} aria-label={title} onCancel={onClose} onClick={event => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <div className="dialog-content">
      <header><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Fermer"><X size={20} /></button></header>
      {children}
    </div>
  </dialog>;
}

export const BRAND_LOGO = `${import.meta.env.BASE_URL}brand/faty-studio-logo.png`;

export function ReferenceDialog({ url, onClose }: { url: string; onClose: () => void }) {
  return <Dialog title="Maquette de référence" className="reference-dialog" onClose={onClose}>
    <img src={url} alt="Maquette de référence importée" />
  </Dialog>;
}

export function AboutDialog({ onClose }: { onClose: () => void }) {
  return <Dialog title="À propos" className="about-dialog" onClose={onClose}>
    <div className="about-banner">
      <img src={BRAND_LOGO} alt="" />
      <h3>FD Studio</h3>
      <p>Fatoumata Ayat</p>
    </div>
    <div className="about-copy">
      <p>Déclinaison publicitaire multi-formats, moteur de mise en page déterministe, compression adaptative et contrôle qualité intégré. Traitement 100 % local dans le navigateur.</p>
      <p className="muted small">React · TypeScript · HTML5 Canvas 2D · JSZip · Audit Vision IA optionnel</p>
    </div>
  </Dialog>;
}

export function CustomFormatDialog({ formats, onAdd, onClose }: {
  formats: FormatSpec[]; onAdd: (format: FormatSpec) => void; onClose: () => void;
}) {
  const [dimensions, setDimensions] = useState({ width: 1080, height: 1080, weight: 500 });
  const [label, setLabel] = useState('');
  const [safeZone, setSafeZone] = useState<SafeZone>({ ...NO_INSETS });
  const [error, setError] = useState('');
  return <Dialog title="Nouveau format sur mesure" onClose={onClose}>
    <form className="settings-form" onSubmit={event => {
      event.preventDefault();
      const { width, height, weight } = dimensions;
      if (!label.trim()) { setError('Renseignez le nom du format.'); return; }
      if (safeZone.left + safeZone.right >= width || safeZone.top + safeZone.bottom >= height) {
        setError('Les zones libres doivent laisser un espace utile.'); return;
      }
      const base = sanitizeSlug(label) || `custom_${width}x${height}`;
      let id = base;
      let index = 2;
      while (formats.some(format => format.id === id || format.filenameSuffix === id)) id = `${base.slice(0, 57)}_${index++}`;
      onAdd(makeFormat(id, label.trim(), width, height, Math.round(weight * 1000), safeZone, true));
    }}>
      <label className="field">Nom du format<input required maxLength={70} value={label} onChange={event => setLabel(event.target.value)} /></label>
      <div className="setup-row">
        {([['width','Largeur (px)',120,4096], ['height','Hauteur (px)',50,4096], ['weight','Poids max (Ko)',1,100000]] as const).map(([key,title,min,max]) =>
          <label className="field" key={key}>{title}<input type="number" required min={min} max={max} value={Number.isNaN(dimensions[key]) ? '' : dimensions[key]}
            onChange={event => setDimensions({ ...dimensions, [key]: event.target.valueAsNumber })} /></label>)}
      </div>
      <fieldset><legend>Zones libres (px)</legend>
        <div className="setup-row safe-fields">
          {([['top','Haut'],['bottom','Bas'],['left','Gauche'],['right','Droite']] as const).map(([key,title]) =>
            <label className="field" key={key}>{title}<input type="number" required min={0} max={4095} value={Number.isNaN(safeZone[key]) ? '' : safeZone[key]}
              onChange={event => setSafeZone({ ...safeZone, [key]: event.target.valueAsNumber })} /></label>)}
        </div>
      </fieldset>
      <button className="btn secondary" type="button" onClick={() => setSafeZone({ ...STORY_INSETS })}>Preset Story 250 px</button>
      {error && <p role="alert" className="notice error">{error}</p>}
      <button className="btn primary" type="submit">Ajouter le format</button>
    </form>
  </Dialog>;
}

export function SettingsDialog({ settings, onSave, onClose }: {
  settings: VisionSettings; onSave: (settings: VisionSettings) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState(settings);
  return <Dialog title="Paramètres IA" onClose={onClose}>
    <form className="settings-form" onSubmit={event => {
      event.preventDefault();
      onSave({ ...draft, key: draft.key.trim(), model: draft.model.trim() || VISION_MODELS[draft.provider] });
    }}>
      <p className="muted">Au lancement d’un audit, l’image du format est envoyée au fournisseur choisi. La clé reste dans cette session du navigateur.</p>
      <label className="field">Fournisseur
        <select value={draft.provider} onChange={event => {
          const provider = event.target.value as VisionSettings['provider'];
          setDraft({ provider, model: VISION_MODELS[provider], key: '' });
        }}>
          <option value="gemini">Gemini</option><option value="claude">Claude</option>
        </select>
      </label>
      <label className="field">Modèle<input value={draft.model} onChange={event => setDraft({ ...draft, model: event.target.value })} /></label>
      <label className="field">Clé API<input type="password" autoComplete="off" spellCheck={false}
        value={draft.key} onChange={event => setDraft({ ...draft, key: event.target.value })} /></label>
      <div className="setup-actions">
        <button className="btn secondary" type="button" disabled={!draft.key && !settings.key} onClick={() => onSave({ ...draft, key: '' })}>Effacer la clé</button>
        <button className="btn primary" type="submit">Enregistrer</button>
      </div>
    </form>
  </Dialog>;
}
