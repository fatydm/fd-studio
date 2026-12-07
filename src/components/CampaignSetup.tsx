import { useState, type ReactNode } from 'react';
import { ArrowRight, Check, ChevronRight, CloudUpload, FileImage, Layers3, LockKeyhole, Palette, Plus, RotateCcw, Trash2, Type } from 'lucide-react';
import { PRESET_LABELS } from '../config/defaultCampaign';
import { hasInsets, sanitizeSlug, weightLabel } from '../config/formats';
import { getContrastRatio } from '../engine/paletteExtractor';
import type { AssetRegistry, FontRole, ImageRole } from '../types/assets';
import type { CampaignDesignOptions, CampaignPalette, CampaignState, LayoutPresetId, TextSlot } from '../types/campaign';
import type { FormatSpec } from '../types/formats';

export const IMAGE_FIELDS: { role: ImageRole; label: string; detail: string; meta: 'artworkName' | 'logoForLightBgName' | 'logoForDarkBgName' | 'referenceMockupName' }[] = [
  { role: 'artwork', label: 'Visuel clé', detail: 'PNG, JPG, WebP ou SVG', meta: 'artworkName' },
  { role: 'logoForLightBg', label: 'Logo pour fond clair', detail: 'Version sombre', meta: 'logoForLightBgName' },
  { role: 'logoForDarkBg', label: 'Logo pour fond sombre', detail: 'Version claire', meta: 'logoForDarkBgName' },
  { role: 'referenceMockup', label: 'Maquette de référence', detail: 'Optionnelle', meta: 'referenceMockupName' },
];

function Card({ icon, title, children, className = '' }: { icon: ReactNode; title: string; children: ReactNode; className?: string }) {
  return <section className={`setup-card ${className}`}><header><span className="format-icon">{icon}</span><h2>{title}</h2></header>{children}</section>;
}

function DropImage({ field, asset, busy, onFile, onRemove }: {
  field: typeof IMAGE_FIELDS[number]; asset: AssetRegistry['images'][ImageRole];
  busy: boolean; onFile: (file: File) => void; onRemove: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  return <div className={`upload-wrap ${field.role === 'logoForDarkBg' ? 'dark-logo' : ''}`}>
    <label className={`dropzone ${dragging ? 'dragging' : ''}`}
      onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={event => { event.preventDefault(); setDragging(false); if (!busy && event.dataTransfer.files[0]) onFile(event.dataTransfer.files[0]); }}>
      <input type="file" aria-label={field.label} accept=".png,.jpg,.jpeg,.webp,.svg" disabled={busy}
        onChange={event => { const file = event.currentTarget.files?.[0]; if (file) onFile(file); event.currentTarget.value = ''; }} />
      <span className="upload-thumb">{asset ? <img src={asset.url} alt="" /> : <CloudUpload size={19} />}</span>
      <span className="upload-details"><strong>{field.label}</strong><span title={asset?.name}>{asset?.name ?? field.detail}</span>
        {asset && <small>{asset.image.naturalWidth} × {asset.image.naturalHeight} px
          {field.role.startsWith('logo') && ` · ${(asset.image.naturalWidth / asset.image.naturalHeight).toFixed(2)}:1`}</small>}</span>
    </label>
    {asset && <button className="icon-btn" type="button" disabled={busy} onClick={onRemove} aria-label={`Retirer ${field.label}`}><Trash2 size={15} /></button>}
  </div>;
}

function PresetPreview({ preset }: { preset: LayoutPresetId }) {
  return <svg viewBox="0 0 152 94" aria-hidden="true">
    <rect x="1" y="1" width="150" height="92" rx="8" fill="var(--ui-canvas-stage)" />
    {preset === 'diagonal' && <path d="M1 9a8 8 0 0 1 8-8h77L58 93H9a8 8 0 0 1-8-8z" fill="#965762" />}
    {preset === 'split' && <path d="M1 9a8 8 0 0 1 8-8h57v92H9a8 8 0 0 1-8-8z" fill="#965762" />}
    {(preset === 'scrim' || preset === 'card') && <rect x="1" y="1" width="150" height="92" rx="8" fill="#965762" />}
    <circle cx="40" cy="37" r="15" fill="var(--brand-accent)" />
    <path d="m9 78 35-20 23 14L52 88H9z" fill="var(--brand-primary)" />
    {preset === 'scrim' && <path d="M53 1h90a8 8 0 0 1 8 8v76a8 8 0 0 1-8 8H53z" fill="var(--ui-canvas-stage)" opacity=".8" />}
    {preset === 'card' && <rect x="65" y="15" width="75" height="62" rx="5" fill="var(--ui-bg)" />}
    <path d="M79 33h48v6H79zm0 13h37v4H79zm0 13h42v4H79z" fill="var(--ui-text)" />
  </svg>;
}

const paletteFields: { title: string; pairs: { bg: keyof CampaignPalette; fg: keyof CampaignPalette; name: string; accent?: keyof CampaignPalette }[] }[] = [
  { title: 'Panneaux', pairs: [
    { bg: 'lightBg', fg: 'textOnLight', accent: 'accentOnLight', name: 'Clair' },
    { bg: 'darkBg', fg: 'textOnDark', accent: 'accentOnDark', name: 'Sombre' },
  ] },
  { title: 'Bandeaux et badge', pairs: [
    { bg: 'bannerBgLight', fg: 'bannerTextLight', name: 'Bandeau clair' },
    { bg: 'bannerBgDark', fg: 'bannerTextDark', name: 'Bandeau sombre' },
    { bg: 'badgeBg', fg: 'badgeText', name: 'Badge' },
  ] },
];

export function CampaignSetup({ campaign, assets, formats, colors, busy, onChange, onImage, onFont, onExtract, onToggle, onAdd, onDelete, onGallery, onReset }: {
  campaign: CampaignState; assets: AssetRegistry; formats: FormatSpec[]; colors: string[]; busy: boolean;
  onChange: (patch: Partial<CampaignState>) => void;
  onImage: (role: ImageRole, file?: File) => void; onFont: (role: FontRole, file?: File) => void;
  onExtract: () => void; onToggle: (id: string, enabled: boolean) => void; onAdd: () => void; onDelete: (id: string) => void;
  onGallery: () => void; onReset: (demo: boolean) => void;
}) {
  const { design, palette } = campaign;
  const setDesign = <K extends keyof CampaignDesignOptions>(key: K, value: CampaignDesignOptions[K]) => onChange({ design: { ...design, [key]: value } });
  const changeSlot = (id: TextSlot['id'], patch: Partial<TextSlot>) => {
    if (!campaign.textsLocked) onChange({ textSlots: campaign.textSlots.map(slot => slot.id === id ? { ...slot, ...patch } : slot) });
  };
  return <main className="workspace setup">
    <header className="view-title">
      <div><p className="eyebrow">Espace campagne</p><h1>Kit campagne</h1><p>Préparez les ressources, la maquette et les formats de votre campagne.</p></div>
      <button className="btn primary" onClick={onGallery}>Passer à la galerie <ChevronRight size={17} /></button>
    </header>
    <div className="setup-grid">
      <div className="setup-stack">
      <Card title="Identité et ressources" icon={<FileImage size={19} />}>
        <div className="setup-content">
          <div className="setup-row">
            <label className="field">Nom de la campagne<input value={campaign.campaignName} onChange={e => onChange({ campaignName: e.target.value })} /></label>
            <label className="field">Préfixe d’export<input value={campaign.exportPrefix} onChange={e => onChange({ exportPrefix: e.target.value })} />
              <small className="muted">{sanitizeSlug(campaign.exportPrefix) || 'campagne'}_linkedin.jpg</small></label>
          </div>
          <div className="asset-grid">
            {IMAGE_FIELDS.map(field => <DropImage key={field.role} field={field} asset={assets.images[field.role]} busy={busy}
              onFile={file => onImage(field.role, file)} onRemove={() => onImage(field.role)} />)}
          </div>
          <div className="font-list">
            {(['display', 'editorial'] as const).map(role => <div key={role} className="font-row">
              <Type size={17} /><div><strong>{role === 'display' ? 'Police titre / Display' : 'Police secondaire / Éditoriale'}</strong>
                <small>{role === 'display' ? campaign.assetsMeta.displayFontName : campaign.assetsMeta.editorialFontName}</small></div>
              <label className="btn secondary upload-font">Importer<input type="file" aria-label={`Importer une police ${role === 'display' ? 'titre' : 'secondaire'}`}
                accept=".ttf,.otf,.woff,.woff2" disabled={busy} onChange={e => { if (e.currentTarget.files?.[0]) onFont(role, e.currentTarget.files[0]); e.currentTarget.value = ''; }} /></label>
              <button className="icon-btn" disabled={busy || !assets.fonts[role]} aria-label={`Réinitialiser la police ${role === 'display' ? 'titre' : 'secondaire'}`} onClick={() => onFont(role)}><RotateCcw size={15} /></button>
            </div>)}
          </div>
          <div className="setup-actions">
            <button className="btn secondary" disabled={busy} onClick={() => onReset(false)}>Nouvelle campagne vierge</button>
            <button className="btn quiet" disabled={busy} onClick={() => onReset(true)}>Recharger la démo</button>
          </div>
        </div>
      </Card>
      <Card title="Maquette" icon={<Layers3 size={19} />}>
        <div className="setup-content">
          <div className="preset-grid">
            {(Object.keys(PRESET_LABELS) as LayoutPresetId[]).map(id => <button key={id} type="button" className={`preset-card ${design.preset === id ? 'selected' : ''}`}
              aria-pressed={design.preset === id} onClick={() => setDesign('preset', id)}><PresetPreview preset={id} /><span>{PRESET_LABELS[id]} {design.preset === id && <Check size={16} />}</span></button>)}
          </div>
          {design.preset === 'diagonal' && <label className="range-label"><span>Angle de coupe <output>{design.diagonalAngleDeg}°</output></span>
            <input type="range" min="0" max="12" value={design.diagonalAngleDeg} onChange={e => setDesign('diagonalAngleDeg', e.target.valueAsNumber)} /></label>}
          {design.preset === 'scrim' && <label className="range-label"><span>Opacité du voile <output>{Math.round(design.scrimOpacity * 100)} %</output></span>
            <input type="range" min=".35" max=".9" step=".01" value={design.scrimOpacity} onChange={e => setDesign('scrimOpacity', e.target.valueAsNumber)} /></label>}
          <div className="setup-row">
            <label className="field">Alignement<select value={design.textAlign} onChange={e => setDesign('textAlign', e.target.value as CampaignDesignOptions['textAlign'])}><option value="left">Gauche</option><option value="center">Centré</option></select></label>
            <label className="field">Message P3<select value={design.sloganStyle} onChange={e => setDesign('sloganStyle', e.target.value as CampaignDesignOptions['sloganStyle'])}><option value="bands">Bandeaux pleins</option><option value="outlined">Encadré</option><option value="plain">Texte pur</option></select></label>
            <label className="field">Badge P5<select value={design.badgeStyle} onChange={e => setDesign('badgeStyle', e.target.value as CampaignDesignOptions['badgeStyle'])}><option value="angled">Incliné</option><option value="pill">Pilule</option><option value="rect">Rectangle</option></select></label>
          </div>
          <label className="switch-row">Cadre périmétrique<input type="checkbox" className="switch" checked={design.outerFrame} onChange={e => setDesign('outerFrame', e.target.checked)} /></label>
          <label className="switch-row">Police éditoriale sur le mot accentué<input type="checkbox" className="switch" checked={design.editorialFontOnHighlight} onChange={e => setDesign('editorialFontOnHighlight', e.target.checked)} /></label>
        </div>
      </Card>
      </div>
      <div className="setup-stack">
      <Card title="Textes du brief" icon={<Type size={19} />}>
        <div className="setup-content">
          <label className="switch-row brief-lock"><span><LockKeyhole size={16} /> Verrouiller le brief</span>
            <input type="checkbox" className="switch" checked={campaign.textsLocked} onChange={e => onChange({ textsLocked: e.target.checked })} /></label>
          <p className="subtle">Utilisez <code>|</code> pour forcer un saut de ligne.</p>
          {campaign.textSlots.map(slot => <div className="slot-editor" key={slot.id}>
            <div className="slot-title">
              <span className="priority-tag">P{slot.priority}</span>
              <input aria-label={`Libellé P${slot.priority}`} className="slot-label" value={slot.roleLabel} readOnly={campaign.textsLocked}
                onChange={e => changeSlot(slot.id, { roleLabel: e.target.value })} />
              {slot.required && <small>Obligatoire</small>}
              {campaign.textsLocked && <LockKeyhole size={14} />}
            </div>
            <textarea rows={2} aria-label={`Texte P${slot.priority}`} value={slot.content} readOnly={campaign.textsLocked}
              onChange={e => changeSlot(slot.id, { content: e.target.value })} />
            {slot.priority === 3 && <label className="field">Mot mis en accent
              <input value={slot.highlightWord ?? ''} readOnly={campaign.textsLocked} onChange={e => changeSlot(slot.id, { highlightWord: e.target.value })} /></label>}
          </div>)}
        </div>
      </Card>
      <Card title="Palette de la campagne" icon={<Palette size={19} />}>
        <div className="setup-content">
          <div className="setup-actions"><button className="btn primary" disabled={!assets.images.artwork || busy} onClick={onExtract}><Palette size={16} /> Extraire la palette du visuel clé</button>
            {colors.length > 0 && <div className="swatch-list" aria-label="Teintes dominantes">{colors.map(color => <span key={color} style={{ background: color }} title={color} />)}</div>}
          </div>
          {paletteFields.map(group => <fieldset className="palette-group" key={group.title}><legend>{group.title}</legend>
            {group.pairs.map(pair => <div className="palette-row" key={pair.bg}>
              <strong>{pair.name}</strong>
              {([['Fond', pair.bg], ['Texte', pair.fg], ['Accent', pair.accent]] as const).map(([label, key]) => key &&
                <label key={key} className="color-field"><input type="color" aria-label={`${label} · ${pair.name}`} value={palette[key]}
                  onChange={e => onChange({ palette: { ...palette, [key]: e.target.value.toUpperCase() } })} /><span>{palette[key]}</span></label>)}
              <small className={getContrastRatio(palette[pair.fg], palette[pair.bg]) >= 4.5 ? 'qa-pass' : 'qa-warn'}>
                {getContrastRatio(palette[pair.fg], palette[pair.bg]).toFixed(2)}:1{pair.accent && ` · ${getContrastRatio(palette[pair.accent], palette[pair.bg]).toFixed(2)}:1`}
              </small>
            </div>)}
          </fieldset>)}
        </div>
      </Card>
      </div>
      <Card title="Formats de la campagne" icon={<Layers3 size={19} />} className="format-setup">
        <div className="setup-content">
          <div className="setup-formats">
            {formats.map(format => <div key={format.id} className="setup-format">
              <label><input type="checkbox" checked={format.enabled} onChange={e => onToggle(format.id, e.target.checked)} />
                <span><strong>{format.label}</strong><small>{format.width} × {format.height} px · {weightLabel(format.maxWeightBytes)}{hasInsets(format) ? ' · Zones libres' : ''}</small></span></label>
              {format.isCustom && <button className="icon-btn" aria-label={`Supprimer ${format.label}`} onClick={() => onDelete(format.id)}><Trash2 size={16} /></button>}
            </div>)}
          </div>
          <div className="setup-actions"><button className="btn secondary" onClick={onAdd}><Plus size={16} /> Ajouter un format sur mesure</button>
            <button className="btn quiet" onClick={onGallery}>Voir les formats activés <ArrowRight size={16} /></button></div>
        </div>
      </Card>
    </div>
  </main>;
}
