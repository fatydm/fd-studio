import { Download, Grid2X2, Image, Info, PackageOpen, Settings2, SlidersHorizontal } from 'lucide-react';
import { BRAND_LOGO } from './Dialogs';

export type View = 'kit' | 'gallery' | 'studio';
export function HeaderBar({ view, count, conforming, reviewed, hasReference, busy, onView, onDialog, onExport }: {
  view: View; count: number; conforming: number; reviewed: number; hasReference: boolean; busy: boolean;
  onView: (view: View) => void; onDialog: (dialog: 'reference' | 'settings' | 'about') => void; onExport: () => void;
}) {
  const items = [
    { id: 'kit', title: 'Kit campagne', icon: PackageOpen },
    { id: 'gallery', title: `Galerie (${count})`, icon: Grid2X2 },
    { id: 'studio', title: 'Studio', icon: SlidersHorizontal },
  ] as const;
  return <header className="topbar"><div className="topbar-inner">
    <button className="brand" onClick={() => onDialog('about')} aria-label="À propos de FD Studio">
      <img className="brand-icon" src={BRAND_LOGO} alt="" />
      <strong>FD Studio</strong>
    </button>
    <nav className="top-nav" aria-label="Vues du studio">
      {items.map(({ id, title, icon: Icon }) => <button key={id} aria-current={view === id ? 'page' : undefined}
        onClick={() => onView(id)}><Icon size={16} /><span>{title}</span></button>)}
    </nav>
    <div className="top-progress" aria-label="Progression de la campagne">
      <span className={conforming === count && count ? 'all' : ''}>QA {conforming}/{count}</span><span>Validés {reviewed}/{count}</span>
    </div>
    <div className="header-actions">
      {hasReference && <button className="icon-btn" title="Maquette réf." aria-label="Afficher la maquette de référence" onClick={() => onDialog('reference')}><Image size={17} /></button>}
      <button className="icon-btn" title="Paramètres IA" aria-label="Paramètres IA" onClick={() => onDialog('settings')}><Settings2 size={18} /></button>
      <button className="icon-btn about-action" title="À propos" aria-label="À propos" onClick={() => onDialog('about')}><Info size={18} /></button>
      <button className="btn primary" disabled={!count || busy} onClick={onExport}><Download size={17} /><span>{busy ? 'Préparation…' : 'Exporter le pack'}<span className="zip-indicator"> .zip</span></span></button>
    </div>
  </div></header>;
}
