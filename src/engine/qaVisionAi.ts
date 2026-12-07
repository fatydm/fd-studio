import type { FormatSpec } from '../types/formats';
import type { CampaignState } from '../types/campaign';
import { PRESET_LABELS } from '../config/defaultCampaign';

export interface VisionSettings { provider: 'gemini' | 'claude'; model: string; key: string }
export interface VisionReport {
  model: string;
  score: number;
  verdict: 'VALIDE' | 'A_AJUSTER';
  points_forts: string[];
  alertes: string[];
  suggestion_action: string;
}

export const VISION_MODELS = { gemini: 'gemini-2.5-flash', claude: 'claude-haiku-4-5-20251001' } as const;

export async function auditVision(blob: Blob, spec: FormatSpec, campaign: CampaignState, settings: VisionSettings): Promise<VisionReport> {
  const encoded = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Lecture de l’aperçu impossible.'));
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.readAsDataURL(blob);
  });
  const prompt = `Tu es un directeur artistique senior en contrôle qualité dans une agence de communication.
On te soumet une déclinaison publicitaire de la campagne ${JSON.stringify(campaign.campaignName)} (format : ${spec.label}, ${spec.width}x${spec.height} px, style de maquette : ${PRESET_LABELS[campaign.design.preset]}).
Vérifie visuellement les 4 critères suivants :
1. Lisibilité : tous les textes sont-ils immédiatement lisibles et suffisamment contrastés par rapport à leur arrière-plan ?
2. Cadrage du visuel clé : le sujet principal de l'image est-il bien mis en valeur et non coupé maladroitement ?
3. Intégrité du logo : le logo de marque est-il net, intact, non déformé et bien détaché du fond ?
4. Équilibre & hiérarchie : l'information prioritaire (titre/accroche) ressort-elle immédiatement ?

Réponds UNIQUEMENT en JSON valide selon ce schéma :
{
  "score": 0 à 100,
  "verdict": "VALIDE" | "A_AJUSTER",
  "points_forts": ["..."],
  "alertes": ["..."],
  "suggestion_action": "Action concrète et chiffrée pour le graphiste (ex: ajuster focalY, augmenter l’opacité du voile)"
}`;

  const gemini = settings.provider === 'gemini';
  const endpoint = gemini
    ? `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.model)}:generateContent`
    : 'https://api.anthropic.com/v1/messages';
  const headers: Record<string, string> = gemini ? { 'x-goog-api-key': settings.key } : {
    'x-api-key': settings.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true',
  };
  const payload = gemini ? {
    systemInstruction: { parts: [{ text: prompt }] },
    contents: [{ parts: [{ inlineData: { mimeType: blob.type, data: encoded } }] }],
    generationConfig: { responseMimeType: 'application/json' },
  } : {
    model: settings.model, max_tokens: 1200, system: prompt,
    messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: blob.type, data: encoded } }] }],
  };

  const response = await fetch(endpoint, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) throw new Error(`Le fournisseur a refusé la requête (HTTP ${response.status}).`);
  const data = await response.json();
  const parts: { text?: string }[] = (gemini ? data.candidates?.[0]?.content?.parts : data.content) ?? [];
  const raw = parts.map(part => part.text ?? '').join('').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  try {
    const report: Omit<VisionReport, 'model'> = JSON.parse(raw);
    const isTextList = (value: unknown) => Array.isArray(value) && value.every(item => typeof item === 'string');
    if (!Number.isFinite(report.score) || report.score < 0 || report.score > 100
      || !['VALIDE', 'A_AJUSTER'].includes(report.verdict) || !isTextList(report.points_forts)
      || !isTextList(report.alertes) || typeof report.suggestion_action !== 'string') throw new Error();
    return { ...report, model: (gemini ? data.modelVersion : data.model) || settings.model };
  } catch {
    throw new Error('Le fournisseur a renvoyé un rapport illisible.');
  }
}
