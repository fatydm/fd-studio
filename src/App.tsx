import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Check, ChevronRight, CircleAlert, Grid2X2, X } from 'lucide-react';
import { CampaignSetup, IMAGE_FIELDS } from './components/CampaignSetup';
import { AboutDialog, CustomFormatDialog, Dialog, ReferenceDialog, SettingsDialog } from './components/Dialogs';
import { HeaderBar, type View } from './components/HeaderBar';
import { FormatCard, type ExportPreview } from './components/Previews';
import { StudioEditor, type ActiveAudit } from './components/StudioEditor';
import { blankCampaign, DEMO_CAMPAIGN, DISPLAY_DEFAULT, EDITORIAL_DEFAULT, PRESET_LABELS } from './config/defaultCampaign';
import { defaults, FORMATS, INITIAL_STATES } from './config/formats';
import { disposeAssets, initDemoAssets, loadImageFromFile } from './engine/assetLoader';
import { downloadBlob, exportPack, prepareExport, preparePack, type ExportResult } from './engine/exporter';
import { loadFontFromFile } from './engine/fonts';
import { extractPalette } from './engine/paletteExtractor';
import { auditVision, VISION_MODELS, type VisionSettings } from './engine/qaVisionAi';
import type { AssetRegistry, FontRole, ImageRole } from './types/assets';
import type { CampaignState } from './types/campaign';
import type { FormatRenderState, FormatSpec } from './types/formats';

type Ticket = { campaign: CampaignState; assets: AssetRegistry; key: string };
type Measurement = Ticket & { preview?: ExportPreview; error?: string };
type States = Record<string, FormatRenderState>;

const settingsKey = 'faty-studio-vision';
const readSettings = (): VisionSettings => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(settingsKey) || 'null');
    if ((saved?.provider === 'gemini' || saved?.provider === 'claude') && typeof saved.key === 'string' && typeof saved.model === 'string') return saved;
  } catch { /* Start without credentials. */ }
  return { provider: 'gemini', key: '', model: VISION_MODELS.gemini };
};
const messageOf = (error: unknown) => error instanceof Error ? error.message : 'Une erreur est survenue.';
const renderKey = (state: FormatRenderState) => JSON.stringify([state.theme, state.artworkMode, state.focalX, state.focalY,
  state.zoom, state.visibility, state.preferredFormat]);

function useMeasurements(campaign: CampaignState, assets: AssetRegistry | undefined, formats: FormatSpec[], states: States) {
  const cache = useRef<Record<string, Measurement>>({});
  const [results, setResults] = useState(cache.current);
  const keys = formats.filter(format => format.enabled).map(format => [format.id, renderKey(states[format.id])]);
  const keyset = JSON.stringify(keys);
  const request = useRef({ formats, states });
  useEffect(() => { request.current = { formats, states }; }, [formats, states]);
  useEffect(() => {
    if (!assets) return;
    let live = true;
    const timer = window.setTimeout(async () => {
      const current = request.current;
      const active = current.formats.filter(format => format.enabled);
      const next = Object.fromEntries(active.flatMap(format => {
        const existing = cache.current[format.id];
        return existing?.campaign === campaign && existing.assets === assets && existing.key === renderKey(current.states[format.id])
          ? [[format.id, existing]] : [];
      }));
      cache.current = next;
      setResults(next);
      for (const spec of active) {
        if (!live) break;
        if (next[spec.id]) continue;
        const state = current.states[spec.id];
        const ticket = { campaign, assets, key: renderKey(state) };
        let measurement: Measurement;
        try { measurement = { ...ticket, preview: await prepareExport(spec, state, campaign, assets) }; }
        catch (error) { measurement = { ...ticket, error: messageOf(error) }; }
        if (live) {
          cache.current = { ...cache.current, [spec.id]: measurement };
          setResults(cache.current);
        }
      }
    }, 250);
    return () => { live = false; clearTimeout(timer); };
  }, [assets, campaign, keyset]);
  return (id: string) => {
    const entry = results[id];
    return entry && entry.campaign === campaign && entry.assets === assets && states[id] && entry.key === renderKey(states[id])
      ? entry : undefined;
  };
}

function App() {
  const [campaign, setCampaign] = useState(() => structuredClone(DEMO_CAMPAIGN));
  const [assets, setAssets] = useState<AssetRegistry>();
  const liveAssets = useRef<AssetRegistry | undefined>(undefined);
  const [colors, setColors] = useState<string[]>([]);
  const [formats, setFormats] = useState<FormatSpec[]>(FORMATS);
  const [states, setStates] = useState<States>(INITIAL_STATES);
  const [view, setView] = useState<View>('gallery');
  const [selected, setSelected] = useState(FORMATS[0].id);
  const [dialog, setDialog] = useState<'reference' | 'about' | 'settings' | 'custom' | 'reset' | 'pack'>();
  const [reloadDemo, setReloadDemo] = useState(false);
  const [settings, setSettings] = useState(readSettings);
  const [measurementError, setMeasurementError] = useState('');
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean }>();
  const [busy, setBusy] = useState(false);
  const [loadingAsset, setLoadingAsset] = useState(false);
  const [audits, setAudits] = useState<Record<string, Ticket & ActiveAudit>>({});
  const [pendingPack, setPendingPack] = useState<{ accepted: ExportResult[]; failures: string[]; prefix: string }>();
  const measure = useMeasurements(campaign, assets, formats, states);
  const active = formats.filter(spec => spec.enabled);
  const spec = active.find(format => format.id === selected) ?? active[0];
  const state = spec ? states[spec.id] : undefined;
  const conforming = active.filter(format => measure(format.id)?.preview?.report.overallStatus === 'PASS').length;
  const reviewed = active.filter(format => states[format.id]?.reviewStatus === 'validated').length;
  const currentAudit = spec ? audits[spec.id] : undefined;
  const audit = currentAudit && state && currentAudit.campaign === campaign && currentAudit.assets === assets && currentAudit.key === renderKey(state) ? currentAudit : undefined;

  useEffect(() => {
    let live = true;
    initDemoAssets().then(registry => {
      if (!live) { disposeAssets(registry); return; }
      liveAssets.current = registry;
      setAssets(registry);
    }).catch(error => { if (live) setMeasurementError(messageOf(error)); });
    return () => {
      live = false;
      if (liveAssets.current) disposeAssets(liveAssets.current);
      liveAssets.current = undefined;
    };
  }, []);

  const setRegistry = (registry: AssetRegistry) => {
    liveAssets.current = registry;
    setAssets(registry);
  };
  const errorToast = (error: unknown) => setFeedback({ text: messageOf(error), error: true });
  const switchView = (next: View) => { setView(next); window.scrollTo(0, 0); };
  const openEditor = (id: string) => { setSelected(id); switchView('studio'); };
  const closeDialog = () => setDialog(undefined);

  function invalidateReviews() {
    setStates(previous => Object.fromEntries(Object.entries(previous).map(([id, value]) => [id, value.reviewStatus === 'validated'
      ? { ...value, reviewStatus: 'to_review' } : value])));
  }
  function changeCampaign(patch: Partial<CampaignState>) {
    setCampaign(previous => ({ ...previous, ...patch }));
    if (patch.palette || patch.design || patch.textSlots) invalidateReviews();
  }
  function changeFormatState(id: string, patch: Partial<FormatRenderState>) {
    setStates(previous => {
      const current = previous[id];
      const next = { ...current, ...patch };
      if (renderKey(current) !== renderKey(next)) next.reviewStatus = 'to_review';
      return { ...previous, [id]: next };
    });
  }

  async function changeImage(role: ImageRole, file?: File) {
    if (!assets || loadingAsset || busy) return;
    setLoadingAsset(true);
    try {
      const next = file ? await loadImageFromFile(file, file.name) : undefined;
      const images = { ...assets.images, [role]: next };
      const previous = assets.images[role];
      if (previous) URL.revokeObjectURL(previous.url);
      setRegistry({ ...assets, images });
      const field = IMAGE_FIELDS.find(item => item.role === role)!;
      setCampaign(current => ({
        ...current,
        assetsMeta: { ...current.assetsMeta, [field.meta]: next?.name ?? (role === 'artwork' ? '' : null),
          ...(role === 'artwork' && { artworkSource: 'upload' }) },
      }));
      if (role === 'artwork') setColors([]);
      if (role !== 'referenceMockup') invalidateReviews();
    } catch (error) { errorToast(error); }
    finally { setLoadingAsset(false); }
  }
  async function changeFont(role: FontRole, file?: File) {
    if (!assets || loadingAsset || busy) return;
    setLoadingAsset(true);
    try {
      const next = file ? await loadFontFromFile(file, role) : undefined;
      const previous = assets.fonts[role];
      if (previous) document.fonts.delete(previous.face);
      setRegistry({ ...assets, fonts: { ...assets.fonts, [role]: next } });
      setCampaign(current => ({
        ...current, assetsMeta: { ...current.assetsMeta,
          [`${role}FontFamily`]: next?.face.family ?? (role === 'display' ? DISPLAY_DEFAULT : EDITORIAL_DEFAULT),
          [`${role}FontName`]: next?.name ?? DEMO_CAMPAIGN.assetsMeta[`${role}FontName`],
        },
      }));
      invalidateReviews();
    } catch (error) { errorToast(error); }
    finally { setLoadingAsset(false); }
  }
  async function resetCampaign(demo: boolean) {
    closeDialog();
    setLoadingAsset(true);
    try {
      const registry: AssetRegistry = demo ? await initDemoAssets() : { images: {}, fonts: {} };
      if (liveAssets.current) disposeAssets(liveAssets.current);
      setRegistry(registry);
      setCampaign(demo ? structuredClone(DEMO_CAMPAIGN) : blankCampaign());
      setFormats(FORMATS);
      setStates(INITIAL_STATES());
      setAudits({});
      setColors([]);
      setSelected(FORMATS[0].id);
    } catch (error) { errorToast(error); }
    finally { setLoadingAsset(false); }
  }

  function addFormat(format: FormatSpec) {
    setFormats(previous => [...previous, format]);
    setStates(previous => ({ ...previous, [format.id]: defaults(format) }));
    closeDialog();
  }
  function removeFormat(id: string) {
    setFormats(previous => previous.filter(format => format.id !== id));
    setStates(previous => {
      const next = { ...previous };
      delete next[id];
      return next;
    });
  }
  async function exportOne(format: FormatSpec) {
    if (!assets || busy || loadingAsset) return;
    setBusy(true);
    try {
      const { result, report } = await prepareExport(format, states[format.id], campaign, assets);
      const findings = report.checks.filter(check => check.status === 'FAIL');
      if (findings.length) throw new Error(`${format.label} · ${findings.map(check => check.label).join(', ')}.`);
      downloadBlob(result.blob, result.filename);
      setFeedback({ text: result.pngFallback ? `PNG trop lourd · ${result.filename} téléchargé en JPG.` : `${result.filename} prêt.` });
    } catch (error) { errorToast(error); }
    finally { setBusy(false); }
  }
  async function deliverPack(results: ExportResult[], prefix: string) {
    const { blob, filename } = await exportPack(results, prefix);
    downloadBlob(blob, filename);
    const fallbacks = results.filter(result => result.pngFallback).length;
    setFeedback({ text: fallbacks ? `${filename} · ${fallbacks} PNG converti(s) en JPG.` : `${filename} prêt.` });
  }
  async function downloadPack() {
    if (!assets || busy || loadingAsset || !active.length) return;
    setBusy(true);
    try {
      const pack = await preparePack(formats, states, campaign, assets);
      if (pack.failures.length) {
        setPendingPack({ ...pack, prefix: campaign.exportPrefix });
        setDialog('pack');
      } else await deliverPack(pack.accepted, campaign.exportPrefix);
    } catch (error) { errorToast(error); }
    finally { setBusy(false); }
  }
  async function confirmPack() {
    if (!pendingPack?.accepted.length) return;
    closeDialog();
    setBusy(true);
    try { await deliverPack(pendingPack.accepted, pendingPack.prefix); }
    catch (error) { errorToast(error); }
    finally { setBusy(false); setPendingPack(undefined); }
  }
  async function runAudit() {
    if (!spec || !state || !assets || !settings.key || audit?.pending || loadingAsset) return;
    const ticket = { campaign, assets, key: renderKey(state) };
    const id = spec.id;
    setAudits(previous => ({ ...previous, [id]: { ...ticket, pending: true } }));
    const store = (output: ActiveAudit) => setAudits(previous => {
      const item = previous[id];
      return item?.campaign === campaign && item.assets === assets && item.key === ticket.key
        ? { ...previous, [id]: { ...ticket, ...output } } : previous;
    });
    try {
      const { result } = await prepareExport(spec, state, campaign, assets);
      store({ report: await auditVision(result.blob, spec, campaign, settings) });
    } catch (error) { store({ error: messageOf(error) }); }
  }

  return <>
    <HeaderBar view={view} count={active.length} conforming={conforming} reviewed={reviewed}
      hasReference={!!assets?.images.referenceMockup} busy={!assets || busy || loadingAsset}
      onView={switchView} onDialog={setDialog} onExport={() => void downloadPack()} />
    {!assets ? <main className="loading" role={measurementError ? 'alert' : 'status'}>{measurementError || 'Préparation du kit de démonstration…'}</main>
      : view === 'kit' ? <CampaignSetup campaign={campaign} assets={assets} formats={formats} colors={colors} busy={busy || loadingAsset}
        onChange={changeCampaign} onImage={(role, file) => void changeImage(role, file)} onFont={(role, file) => void changeFont(role, file)}
        onExtract={() => {
          const image = assets.images.artwork?.image;
          if (!image) return;
          try {
            const result = extractPalette(image, campaign.palette);
            setColors(result.colors);
            changeCampaign({ palette: result.palette });
          } catch (error) { errorToast(error); }
        }}
        onToggle={(id, enabled) => setFormats(previous => previous.map(format => format.id === id ? { ...format, enabled } : format))}
        onAdd={() => setDialog('custom')} onDelete={removeFormat} onGallery={() => switchView('gallery')}
        onReset={demo => { setReloadDemo(demo); setDialog('reset'); }} />
      : view === 'studio' && spec && state ? <StudioEditor key={spec.id} spec={spec} state={state} campaign={campaign} assets={assets}
        formats={active} states={states} measurement={id => measure(id)?.preview} measurementError={measure(spec.id)?.error} audit={audit} busy={busy || loadingAsset} hasKey={!!settings.key}
        onGallery={() => switchView('gallery')} onSelect={openEditor} onChange={patch => changeFormatState(spec.id, patch)}
        onValidate={() => changeFormatState(spec.id, { reviewStatus: state.reviewStatus === 'validated' ? 'to_review' : 'validated' })}
        onReset={() => setStates(previous => ({ ...previous, [spec.id]: defaults(spec) }))}
        onDownload={() => void exportOne(spec)} onAudit={() => void runAudit()} />
      : <main className="workspace gallery">
        <section className="gallery-intro">
          <div className="hero-copy">
            <div className="eyebrow"><span /> {campaign.campaignName || 'Campagne sans titre'}</div>
            <h1>Galerie des formats<span>.</span></h1>
            <p className="intro-copy">Prévisualisez, contrôlez et exportez les déclinaisons de votre campagne.</p>
          </div>
          <div className="progress-card" aria-label="Progression des déclinaisons" aria-live="polite">
            <div className="progress-stat"><span className="progress-icon"><BadgeCheck size={19} /></span>
              <div><small>Conformes QA</small><strong data-testid="global-qa">{conforming}<span>/{active.length}</span></strong></div></div>
            <div className="progress-stat"><span className="progress-icon review-icon"><Check size={18} /></span>
              <div><small>Validés</small><strong>{reviewed}<span>/{active.length}</span></strong></div></div>
          </div>
        </section>
        <section aria-labelledby="formats-title">
          <div className="section-rule"><div><Grid2X2 size={17} /><h2 id="formats-title">Déclinaisons</h2><span>{active.length}</span></div>
            <button className="btn quiet" onClick={() => switchView('kit')}>Configurer le kit <ChevronRight size={16} /></button></div>
          {active.length ? <div className="format-grid">
            {active.map(format => <FormatCard key={format.id} spec={format} state={states[format.id]} campaign={campaign} assets={assets}
              measurement={measure(format.id)?.preview} error={measure(format.id)?.error} valid={states[format.id].reviewStatus === 'validated'}
              busy={busy || loadingAsset} onEdit={openEditor} onDownload={() => void exportOne(format)} />)}
          </div> : <div className="empty"><CircleAlert size={22} /> Aucun format actif. Activez un format dans le kit campagne.</div>}
          <p className="gallery-caption">{PRESET_LABELS[campaign.design.preset]} · {active.length} format{active.length === 1 ? '' : 's'} actif{active.length === 1 ? '' : 's'}</p>
        </section>
      </main>}
    <footer className="app-footer"><span>Faty Studio · Traitement 100 % local dans le navigateur</span><span>Aucune donnée envoyée sans action explicite.</span></footer>
    {feedback && <div role={feedback.error ? 'alert' : 'status'} className={`toast ${feedback.error ? 'error' : ''}`}>
      <span>{feedback.text}</span><button aria-label="Fermer la notification" onClick={() => setFeedback(undefined)}><X size={17} /></button></div>}
    {dialog === 'about' && <AboutDialog onClose={closeDialog} />}
    {dialog === 'reference' && assets?.images.referenceMockup && <ReferenceDialog url={assets.images.referenceMockup.url} onClose={closeDialog} />}
    {dialog === 'settings' && <SettingsDialog settings={settings} onClose={closeDialog} onSave={next => {
      setSettings(next);
      closeDialog();
      try {
        if (next.key) sessionStorage.setItem(settingsKey, JSON.stringify(next));
        else sessionStorage.removeItem(settingsKey);
      } catch { setFeedback({ text: 'Stockage de session indisponible. Clé conservée en mémoire.' }); }
    }} />}
    {dialog === 'custom' && <CustomFormatDialog formats={formats} onClose={closeDialog} onAdd={addFormat} />}
    {dialog === 'reset' && <Dialog title={reloadDemo ? 'Recharger la démo' : 'Nouvelle campagne vierge'} onClose={closeDialog}>
      <div className="settings-form"><p>Les ressources, réglages et validations de la campagne en cours seront remplacés.</p>
        <button className="btn primary" onClick={() => void resetCampaign(reloadDemo)}>Remplacer la campagne</button></div>
    </Dialog>}
    {dialog === 'pack' && pendingPack && <Dialog title="Contrôles QA bloquants" onClose={() => { closeDialog(); setPendingPack(undefined); }}>
      <div className="settings-form"><p>Les formats suivants doivent être corrigés avant export.</p>
        <ul className="error-list">{pendingPack.failures.map((label, index) => <li key={`${label}-${index}`}>{label}</li>)}</ul>
        <button className="btn primary" disabled={!pendingPack.accepted.length} onClick={() => void confirmPack()}>
          Exporter les {pendingPack.accepted.length} formats conformes</button></div>
    </Dialog>}
  </>;
}

export default App;
