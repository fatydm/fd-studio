# 01 — Branding « Faty Studio », Nettoyage & Modèle de Campagne

> **Rôle de ce fichier** : Définir l'identité de l'application **Faty Studio**, cadrer la suppression complète de toute référence à une ancienne identité héritée, et poser le modèle de données générique et extensible permettant de décliner n'importe quelle campagne publicitaire en agence.
> **Principe directeur** : Aucun actif, texte, nom de marque, logo, couleur d'interface ou règle métier issu d'une ancienne version ne doit subsister dans le code source, les assets, les commentaires, les tests ou le bundle compilé.

## 1. Nettoyage du dépôt & métadonnées

Avant d'implémenter ou de compiler la nouvelle version, l'agent de code doit effectuer une mise au propre intégrale du dépôt :

### 1.1 Éléments à nettoyer

* Supprimer tout ancien fichier de marque dans `public/brand/` et ne conserver que `public/brand/faty-studio-logo.png`.

* Supprimer l'ancien dossier `dist/` (il sera régénéré proprement à la fin via `npm run build`).

* S'assurer qu'aucun ancien fichier de spécification ni aucun actif client tiers ne reste présent dans le projet.

### 1.2 Métadonnées du projet

* `package.json` :

  * `"name": "faty-studio"`

  * `"description": "Faty Studio — Studio de déclinaison publicitaire multi-formats avec contrôle qualité automatisé"`

* `index.html` :

  * `<title>Faty Studio — Déclinaison multi-formats</title>`

  * Favicon SVG inline aux couleurs Bordeaux (`#50151E`) et Ocre (`#DCA23A`).

* `README.md` : rédigé intégralement pour **Faty Studio** (commandes de lancement local Python/Node + mode développement Vite).

### 1.3 Critère de vérification

Une recherche globale insensible à la casse dans `src/`, `public/`, `index.html`, `package.json` et `README.md` doit confirmer qu'il ne subsiste **aucune occurrence** d'un ancien nom d'application, d'un ancien auteur ou d'une ancienne campagne héritée.

## 2. Direction Artistique de « Faty Studio » (UI uniquement)

> **Règle d'or ergonomique** : La direction artistique **Bordeaux profond & Ocre fauve** habille exclusivement l'interface de l'outil (*Chrome UI*). Elle est **strictement découplée** de la palette des campagnes créées par l'utilisateur. Les zones entourant les `<canvas>` restent des neutres doux afin de ne pas fausser la perception des couleurs des créations en cours d'édition.

### 2.1 Palette UI officielle (`src/style.css`)

```
:root {
  /* Identité Faty Studio — Dominante Bordeaux / Oxblood */
  --brand-primary: #50151E;        /* Barre d'en-tête, boutons primaires, états actifs */
  --brand-primary-hover: #3C0F16;  /* Survol actions primaires */
  --brand-primary-deep: #25060A;   /* Dégradé d'en-tête, bandeau À propos, focus fort */
  --brand-primary-soft: #F9ECEE;   /* Fonds sélectionnés légers, cartes actives */

  /* Identité Faty Studio — Secondaire Ocre fauve / Camel */
  --brand-accent: #DCA23A;         /* Accents sur Bordeaux, filets, indicateurs actifs, médaillon logo */
  --brand-accent-hover: #C28B2B;   /* Survol accent ocre */
  --brand-accent-ink: #8A5A12;     /* Texte/icône ocre lisible sur fond clair (contraste WCAG AA) */
  --brand-accent-soft: #FDF6E3;    /* Badge secondaire doux sur fond clair */

  /* Surfaces neutres chaudes de travail (autour des Canvas) */
  --ui-bg: #FBF7F2;                /* Fond général de l'espace de travail (écru/sable clair) */
  --ui-surface: #FFFFFF;           /* Cartes, panneaux latéraux, modales */
  --ui-canvas-stage: #F2E6DB;      /* Fond de scène Canvas (sable doux avec fin damier discret) */
  --ui-border: #F2E6DB;            /* Bordures structurantes */
  --ui-text: #24090E;              /* Texte principal (espresso profond) */
  --ui-text-muted: #5E3A3E;        /* Libellés secondaires, aides contextuelles */

  /* Sémantique QA (strictement réservée aux contrôles qualité) */
  --qa-pass: #16A34A;
  --qa-pass-bg: #DCFCE7;
  --qa-warn: #D97706;
  --qa-warn-bg: #FEF3C7;
  --qa-fail: #DC2626;
  --qa-fail-bg: #FEE2E2;
}

```

### 2.2 Règles d'application de la DA

* **Barre supérieure (`HeaderBar`)** : fond dégradé subtil Bordeaux profond (`#25060A` → `#50151E`), texte blanc `#FFFFFF`, filet inférieur fin de `2px` en Ocre (`#DCA23A`), onglet actif souligné ou mis en valeur en Ocre.

* **Boutons d'action principaux** : fond Bordeaux `#50151E` texte blanc sur les surfaces claires, et bouton phare d'en-tête (*Exporter le pack .zip*) en Ocre `#DCA23A` texte `#25060A` gras.

* **Contraste strict** : ne jamais poser de texte `#DCA23A` directement sur fond blanc `#FFFFFF` ou sable `#FBF7F2` (utiliser `--brand-accent-ink` `#8A5A12` sur fond clair).

## 3. Intégration du logo « Faty Studio » & panneau À propos

### 3.1 Actif de marque de l'outil

* **Fichier** : tête de chat stylisée aux tons bordeaux et or sur fond noir `#000000`.

* **Chemin normalisé** : `public/brand/faty-studio-logo.png`.

* **Cloisonnement absolu** : cet actif appartient uniquement au branding de l'interface. Il n'est **jamais** chargé dans le registre des assets de campagne ni exporté dans les visuels clients.

### 3.2 Emplacements et traitement visuel

1. **Barre d'en-tête (`HeaderBar`)** :

   * Affiché à gauche du titre **Faty Studio** dans un **médaillon circulaire** (`34 × 34 px`, `border-radius: 50%`, `background: #000000`, `object-fit: cover`, bordure `1.5px solid #DCA23A`).

   * Cliquer sur le médaillon ou sur le bouton **À propos** ouvre la modale `AboutModal`.

2. **Modale « À propos » (`AboutModal`)** :

   * En-tête de modale sur fond Bordeaux très sombre (`#25060A`).

   * Affichage du logo en grand format (`104 × 104 px`, centré) avec `mix-blend-mode: screen` (ou cadre circulaire bordé d'ocre `#DCA23A`) afin que le blason bordeaux et or se détache proprement sur le fond sombre.

   * Titre : **Faty Studio**

   * Signature : **Fatoumata Ayat**

   * Sous-texte : *Outil de déclinaison publicitaire multi-formats — moteur de mise en page déterministe, compression adaptative et contrôle qualité intégré. Traitement 100 % local dans le navigateur.*

   * Mention technique transparente : liste des briques techniques utilisées (React, TypeScript, HTML5 Canvas 2D, JSZip, Audit Vision IA optionnel).

## 4. Architecture de données générique & extensible

Pour que **Faty Studio** puisse évoluer facilement vers une sauvegarde `.json`, un stockage `localStorage` ou une bibliothèque de campagnes d'agence **sans refactoriser le moteur de rendu**, les données sont strictement séparées en deux couches :

1. **`CampaignState` (`src/types/campaign.ts`)** : 100 % sérialisable en JSON pur (aucun `HTMLImageElement`, aucun `Blob`, aucun `FontFace`, aucun `ObjectURL`).

2. **`AssetRegistry` (`src/types/assets.ts`)** : conteneur mémoire runtime contenant les images décodées, les polices chargées et les `ObjectURL` actifs (avec gestion propre de `URL.revokeObjectURL`).

### 4.1 Schéma TypeScript `CampaignState` (`src/types/campaign.ts`)

```
export const CAMPAIGN_SCHEMA_VERSION = 1 as const;

export type LayoutPresetId = "diagonal" | "split" | "scrim" | "card";
export type TextAlignMode = "left" | "center";
export type SloganStyleMode = "bands" | "outlined" | "plain";
export type BadgeStyleMode = "angled" | "pill" | "rect";

export type TextSlotId = "slot_1" | "slot_2" | "slot_3" | "slot_4" | "slot_5";

export interface TextSlot {
  id: TextSlotId;
  roleLabel: string;          // Libellé métier modifiable (ex: "Date / Accroche", "Lieu / Offre", "Slogan / CTA")
  content: string;            // Texte saisi par l'utilisateur
  priority: 1 | 2 | 3 | 4 | 5; // 1 = plus prioritaire (obligatoire)
  required: boolean;          // true par défaut pour priorités 1 et 2
  highlightWord?: string;     // Mot optionnel mis en couleur d'accent (ex: "DESIGN", "GRATUIT", "LIVE")
  lineBreakHint?: string;     // Optionnel : séparateur "|" pour forcer un saut de ligne propre sur 2 lignes
}

export interface CampaignPalette {
  lightBg: string;            // Fond panneau thème clair (défaut "#FFFFFF")
  darkBg: string;             // Fond panneau thème sombre (défaut "#0F172A")
  textOnLight: string;        // Texte principal sur fond clair (défaut "#0F172A")
  textOnDark: string;         // Texte principal sur fond sombre (défaut "#FFFFFF")
  accentOnLight: string;      // Couleur d'accent sur fond clair (vérifiée WCAG AA)
  accentOnDark: string;       // Couleur d'accent sur fond sombre (vérifiée WCAG AA)
  bannerBgLight: string;      // Fond du bandeau slogan/CTA en thème clair
  bannerTextLight: string;    // Texte du bandeau slogan/CTA en thème clair
  bannerBgDark: string;       // Fond du bandeau slogan/CTA en thème sombre
  bannerTextDark: string;     // Texte du bandeau slogan/CTA en thème sombre
  badgeBg: string;            // Fond du badge surtitre (Priorité 5)
  badgeText: string;          // Texte du badge surtitre
}

export interface CampaignDesignOptions {
  preset: LayoutPresetId;       // "diagonal" | "split" | "scrim" | "card"
  diagonalAngleDeg: number;     // [0..12], utilisé par le preset "diagonal"
  scrimOpacity: number;         // [0.35..0.90], utilisé par le preset "scrim"
  textAlign: TextAlignMode;     // "left" | "center"
  sloganStyle: SloganStyleMode; // "bands" | "outlined" | "plain"
  badgeStyle: BadgeStyleMode;   // "angled" | "pill" | "rect"
  outerFrame: boolean;          // Bordure périmétrique autour du visuel
  editorialFontOnHighlight: boolean; // Utilise la police secondaire sur le mot accentué
}

export interface CampaignAssetsMeta {
  artworkName: string;          // Nom lisible du visuel clé chargé
  artworkSource: "demo" | "upload";
  logoForLightBgName: string | null;
  logoForDarkBgName: string | null;
  referenceMockupName: string | null;
  displayFontFamily: string;    // Famille enregistrée (uploadée ou intégrée)
  displayFontName: string;
  editorialFontFamily: string;
  editorialFontName: string;
}

export interface CampaignState {
  schemaVersion: typeof CAMPAIGN_SCHEMA_VERSION;
  campaignName: string;         // Nom interne du projet (ex: "Campagne Printemps 2027")
  exportPrefix: string;         // Préfixe de fichier normalisé ASCII (ex: "campagne_printemps")
  textsLocked: boolean;         // Mode validation agence : verrouille les textes pour la QA stricte
  palette: CampaignPalette;
  design: CampaignDesignOptions;
  textSlots: TextSlot[];        // Toujours triés par priority 1..5
  assetsMeta: CampaignAssetsMeta;
}

```

### 4.2 Registre mémoire des ressources (`src/types/assets.ts`)

```
export interface AssetRegistry {
  artwork: HTMLImageElement | null;
  logoForLightBg: HTMLImageElement | null;   // Utilisé sur thème clair
  logoForDarkBg: HTMLImageElement | null;    // Utilisé sur thème sombre
  referenceMockupUrl: string | null;         // ObjectURL affiché en comparaison dans l'UI
  objectUrls: string[];                      // Liste suivie pour nettoyage URL.revokeObjectURL
  displayFontLoaded: boolean;
  editorialFontLoaded: boolean;
}

```

* **Règle de logo unique** : si l'utilisateur n'importe qu'un seul logo (ex. uniquement `logoForLightBg`), le moteur l'accepte sans bloquer l'application, affiche un avertissement QA de niveau `WARN` si l'utilisateur bascule sur le thème opposé sans logo adapté, et ne recolore jamais artificiellement le logo.

### 4.3 Adaptateur d'évolutivité (`src/engine/projectAdapter.ts`)

Conserver ce module léger afin de garantir que toute évolution future (sauvegarde/chargement `.json`, `localStorage`, catalogue multi-projets) se branche sans modifier le moteur :

```
export function serializeCampaignState(
  campaign: CampaignState,
  formats: FormatSpec[],
  perFormatStates: Record<string, FormatRenderState>
): string;

export function hydrateCampaignState(rawJson: string): {
  campaign: CampaignState;
  formats: FormatSpec[];
  perFormatStates: Record<string, FormatRenderState>;
};

```

## 5. Kit de démonstration neutre embarqué (`src/config/defaultCampaign.ts`)

Pour que **Faty Studio** soit immédiatement démonstratif dès son ouverture — **sans aucun actif client tiers** — l'application génère au démarrage un **kit de démonstration fictif 100 % procédural (SVG encodé en mémoire)** :

* **Nom de campagne démo** : `Horizon Créatif 2027`

* **Préfixe d'export** : `horizon_creatif`

* **Visuel clé démo (généré en SVG `1600 × 1600`)** : composition géométrique contemporaine haute définition aux formes abstraites contrastées avec un point focal marqué dans le tiers supérieur, permettant de tester immédiatement les recadrages, la compression JPG et le contraste texte.

* **Logos démo (générés en SVG vectoriel, version sombre et version claire)** : monogramme minimaliste fictif `HORIZON // 27` (ratio `2.4:1`), remplaçable en 1 clic par n'importe quel PNG/SVG client.

* **Polices par défaut** : pile typographique sans dépendance externe (ou polices libres OFL), immédiatement remplaçables par les `.ttf` / `.otf` / `.woff2` fournis par le client.

* **5 slots de texte démo** :

  1. `Priorité 1` (*Accroche / Dates*) : `14–16 MAI 2027` (`required: true`)

  2. `Priorité 2` (*Lieu / Info clé*) : `GRANDE HALLE • ENTRÉE SUR INSCRIPTION` (`required: true`)

  3. `Priorité 3` (*Slogan / CTA*) : `TROIS JOURS POUR IMAGINER|LE DESIGN DE DEMAIN` (`highlightWord: "DESIGN"`)

  4. `Priorité 4` (*Mention secondaire*) : `60 STUDIOS INVITÉS • CONFÉRENCES & ATELIERS`

  5. `Priorité 5` (*Badge / Surtitre*) : `ÉDITION 2027 · DESIGN & IA`