# 03 — Moteur Canvas Multi-Presets, Assets Dynamiques & QA Générique (Faty Studio)

> **Rôle de ce fichier** : Spécifier l'implémentation technique du chargeur dynamique d'assets et de polices (`src/engine/assetLoader.ts`), de l'extracteur de palette (`src/engine/paletteExtractor.ts`), du moteur de rendu HTML5 Canvas 2D (`src/engine/renderer.ts`), du module d'export/compression (`src/engine/exporter.ts`), des 8 contrôles qualité déterministes (`src/engine/qa.ts`) et du connecteur d'Audit Vision IA générique (`src/engine/qaVisionAi.ts`).
> **Dépendances** : `specs/01_branding_et_modele_campagne.md` et `specs/02_maquettes_et_formats.md`.

## 1. Chargement dynamique des assets & polices locales (`src/engine/assetLoader.ts`)

**Faty Studio** charge et remplace les ressources à la volée depuis le poste de l'utilisateur, 100 % côté client (aucun upload serveur).

### 1.1 Chargement d'images locales (Visuel clé, Logos, Maquette de référence)

* Formats acceptés : `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml`.

* Procédure `loadImageFromFile(file: File)`:

  1. Créer une URL locale via `const url = URL.createObjectURL(file)`.

  2. Instancier `const img = new Image()`, attendre `img.decode()` (ou `onload`).

  3. Stocker `url` dans `AssetRegistry.objectUrls` et libérer l'ancienne URL (`URL.revokeObjectURL(prevUrl)`) lors d'un remplacement pour éviter toute fuite mémoire.

  4. Calculer le ratio natif `img.naturalWidth / img.naturalHeight` pour les logos.

### 1.2 Chargement dynamique de polices (`FontFace API` depuis `File`)

* Formats acceptés : `.ttf`, `.otf`, `.woff`, `.woff2`.

* Procédure `loadFontFromFile(file: File, role: "display" | "editorial")`:

  1. Lire le fichier en binaire via `const buffer = await file.arrayBuffer()`.

  2. Générer un nom de famille unique par chargement (ex. `FatyCustomDisplay_${Date.now()}`) afin de forcer le rafraîchissement immédiat du Canvas sans conflit de cache.

  3. Instancier `new FontFace(familyName, buffer)` → `await face.load()` → `document.fonts.add(face)` → `await document.fonts.ready`.

  4. Mettre à jour `campaign.assetsMeta.displayFontFamily` (ou `editorialFontFamily`) et déclencher un re-rendu global.

### 1.3 Génération du kit de démonstration procédural

Au démarrage, si aucun fichier n'a encore été importé, `initDemoAssets()` génère en mémoire :

* Le visuel clé SVG `1600 × 1600` (composition géométrique abstraite contrastée) converti en `HTMLImageElement`.

* Les deux logos SVG vectoriels fictifs (`HORIZON // 27` en version sombre et version claire, ratio `2.4:1`).

## 2. Extracteur automatique de palette (`src/engine/paletteExtractor.ts`)

Fonctionnalité 100 % déterministe (0 €) permettant à un stagiaire ou un DA d'harmoniser une nouvelle campagne en 1 clic dès l'import du visuel clé.

### 2.1 Algorithme d'extraction

1. Dessiner le visuel clé sur un `<canvas>` hors-écran réduit à `64 × 64 px`.

2. Lire `ctx.getImageData(0, 0, 64, 64).data`, ignorer les pixels trop proches du blanc pur (`L > 0.94`), du noir pur (`L < 0.08`) ou transparents (`alpha < 128`).

3. Regrouper les pixels par quantification de couleurs (ex. blocs RGB de pas `24` ou k-means léger sur 6 clusters) et extraire les **5 teintes dominantes** triées par saturation × fréquence.

4. Proposer automatiquement :

   * `accentOnLight` : la teinte dominante la plus vive, assombrie automatiquement si nécessaire pour garantir un **contraste WCAG ≥ 4.5:1** sur `lightBg` (`#FFFFFF`).

   * `accentOnDark` : la même teinte éclaircie si nécessaire pour garantir un **contraste WCAG ≥ 4.5:1** sur `darkBg` (`#0F172A`).

   * `badgeBg` : teinte d'accent saturée avec `badgeText` automatiquement choisi en `#FFFFFF` ou `#0F172A` selon le meilleur ratio WCAG.

### 2.2 Utilitaire de contraste WCAG (`getContrastRatio(hexA, hexB)`)

* Implémenter la formule officielle W3C de luminance relative $L = 0.2126 R + 0.7152 G + 0.0722 B$ et ratio $(L_1 + 0.05) / (L_2 + 0.05)$.

* Utilisé à la fois par l'extracteur de palette et par le **check QA n° 8 (Contraste WCAG)**.

## 3. Pipeline de rendu HTML5 Canvas 2D (`src/engine/renderer.ts`)

### 3.1 État de rendu par format (`FormatRenderState`)

```
export interface FormatRenderState {
  formatId: string;
  theme: "light" | "dark";
  artworkMode: "cover" | "contain";
  focalX: number;               // [0.0 .. 1.0]
  focalY: number;               // [0.0 .. 1.0]
  zoom: number;                 // [1.0 .. 2.5]
  visibility: {
    slot_1: true;               // Verrouillé (Priorité 1)
    slot_2: true;               // Verrouillé (Priorité 2)
    slot_3: boolean;
    slot_4: boolean;
    slot_5: boolean;
  };
  showSafeZoneOverlay: boolean; // UI uniquement — TOUJOURS forcé à false à l'export
  reviewStatus: "to_review" | "validated";
}

```

### 3.2 Télémétrie retournée par le moteur (`RenderTelemetry`)

```
export interface BoundingBox {
  id: "logo" | "slot_1" | "slot_2" | "slot_3" | "slot_4" | "slot_5";
  x: number;
  y: number;
  width: number;
  height: number;
  renderedText?: string;        // Texte effectivement dessiné (sans sauts de ligne)
  fontSize?: number;
  fgColor?: string;             // Couleur du texte (pour check WCAG)
  bgColor?: string;             // Couleur effective du fond derrière le texte (pour check WCAG)
  overflowDetected: boolean;
}

export interface RenderTelemetry {
  formatId: string;
  canvasWidth: number;
  canvasHeight: number;
  logoPresent: boolean;
  logoDrawWidth: number;
  logoDrawHeight: number;
  logoNativeRatio: number;
  logoThemeMismatch: boolean;   // true si thème sombre sans logo clair (ou inversement)
  boxes: BoundingBox[];
}

```

### 3.3 Ordre des couches de dessin selon le Preset actif

1. **Couche 1 — Fond de base** : Remplissage `(0, 0, W, H)` avec `palette.lightBg` ou `palette.darkBg`.

2. **Couche 2 — Visuel clé (`drawArtworkHomothetic`)** :

   * Appliquer le polygone de clip du preset (`diagonal`, `split`) ou le plein cadre (`scrim`, `card`).

   * Dessiner l'image en homothétie stricte (`scaleX === scaleY`, jamais d'étirement).

3. **Couche 3 — Structure du Preset** :

   * `diagonal` : polygone plein du panneau éditorial incliné selon `design.diagonalAngleDeg`.

   * `split` : panneau éditorial droit + fin filet d'accent (`3 px`).

   * `scrim` : dégradé linéaire opaque (`design.scrimOpacity`) assurant la lisibilité.

   * `card` : rectangle arrondi opaque avec ombre portée douce (`shadowBlur`) à l'intérieur de `usableRect`.

4. **Couche 4 — Logo client** :

   * Sélection automatique : `logoForLightBg` sur thème `light`, `logoForDarkBg` sur thème `dark` (avec fallback sur le seul logo disponible + `logoThemeMismatch = true` si un seul est fourni).

   * Calcul d'une seule dimension et déduction stricte de l'autre via `logoNativeRatio`. Aucun `ctx.filter`, aucune rotation, aucun rognage.

5. **Couche 5 — Rendu des 5 slots textuels actifs** :

   * Respect strict de l'algorithme Auto-Fit sans déformation (`specs/02 §4.3`, interdiction du 4e paramètre `maxWidth` de `fillText`).

   * **Mise en valeur dynamique (`highlightWord`)** : sur `slot_3` (et tout slot renseignant `highlightWord`), découper la chaîne de manière insensible à la casse autour du mot exact, appliquer la couleur d'accent (`accentOnDark` sur fond sombre / `accentOnLight` sur fond clair) et, si `design.editorialFontOnHighlight === true`, basculer la police de ce mot sur `editorialFontFamily`.

   * Appliquer le style choisi pour `slot_3` (`bands`, `outlined`, `plain`) et pour `slot_5` (`angled`, `pill`, `rect`).

6. **Couche 6 — Calque UI Zones de Sécurité** :

   * Dessiné **uniquement** si `state.showSafeZoneOverlay === true && isExport === false` et si au moins une valeur de `spec.safeZone` (`top`, `bottom`, `left`, `right`) est `> 0`.

## 4. Export & Compression adaptative (`src/engine/exporter.ts`)

* **Nommage dynamique** : `${sanitizeSlug(campaign.exportPrefix)}_${spec.filenameSuffix}.${ext}`.

* **Compression JPG adaptative** :

  * Si `preferredFormat === "png"` et `pngBlob.size <= spec.maxWeightBytes` → export PNG.

  * Sinon → recherche dichotomique en 7 itérations sur la qualité JPG (`0.40` → `0.92`, puis descente par pas de `0.05` jusqu'à `0.25` si besoin) pour trouver la plus haute qualité visuelle respectant `blob.size <= spec.maxWeightBytes`.

* **Export Pack `.ZIP`** (`JSZip`) :

  * Génère uniquement les formats cochés (`spec.enabled === true`) avec `isExport: true` (calques UI désactivés).

  * Nomme l'archive `${sanitizeSlug(campaign.exportPrefix)}_pack_${enabledCount}_formats.zip`.

## 5. Contrôle Qualité Niveau 1 — 8 Checks Déterministes (`src/engine/qa.ts`)

Exécuté automatiquement après chaque changement (debounced `250 ms`) et avant tout export.

| \# | Identifiant | Condition `PASS` | Condition `FAIL` (Bloquant) / `WARN` |
| ----- | ----- | ----- | ----- |
| **1** | `dimensions` | `canvasWidth === spec.width && canvasHeight === spec.height` | `FAIL` si écart ≥ 1 px. |
| **2** | `weight` | `exportResult.sizeBytes <= spec.maxWeightBytes` | `FAIL` si dépassement du plafond Ko. |
| **3** | `logo_integrity` | Ratio natif conservé (`< 0.001`), logo 100 % dans le canvas, variante adaptée au thème. | `FAIL` si déformé ou rogné ; `WARN` si logo absent ou variante non adaptée au thème (`logoThemeMismatch`). |
| **4** | `text_fidelity` | Si `campaign.textsLocked === true`, chaque slot rendu correspond caractère pour caractère au texte verrouillé du brief (hors séparateur `|`). | `FAIL` si divergence en mode verrouillé. |
| **5** | `priority_order` | Priorités 1 et 2 actives ; aucun slot de priorité inférieure n'est actif si un slot supérieur est masqué. | `FAIL` si violation de hiérarchie. |
| **6** | `no_overflow` | Toutes les `boxes` tiennent dans `[0..W, 0..H]` et `overflowDetected === false`. | `FAIL` si débordement ou troncature. |
| **7** | `safe_zones` | Si `safeZone` non nulle (ex. Story 250 px) : toutes les `boxes` sont strictement incluses dans `usableRect`. | `FAIL` si un texte, logo ou badge empiète sur une zone réservée. |
| **8** | `wcag_contrast` | Pour chaque bloc texte rendu, `getContrastRatio(fgColor, bgColor) >= 4.5` (ou `>= 3.0` pour les grands titres `>= 24 px` gras). | `FAIL` si contraste insuffisant (ex. couleur personnalisée trop claire sur fond blanc ou `scrimOpacity` trop faible). |

## 6. Contrôle Qualité Niveau 2 — Audit Vision IA générique (`src/engine/qaVisionAi.ts`)

* **Déclenchement** : strictement manuel au clic (« Lancer l'Audit Vision IA »). Clé API Gemini ou Claude stockée en `sessionStorage` uniquement (jamais persistée dans le code).

* **Prompt système générique (100 % agnostique de la campagne)** :

```
Tu es un directeur artistique senior en contrôle qualité dans une agence de communication.
On te soumet une déclinaison publicitaire de la campagne "{{campaignName}}" (format : {{label}}, {{width}}x{{height}} px, style de maquette : {{preset}}).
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
  "suggestion_action": "Action concrète et chiffrée pour le graphiste (ex: ajuster focalY, augmenter l'opacité du voile)"
}

```

* **Mode hors ligne** : si aucune clé API n'est renseignée, l'interface indique clairement que l'audit visuel IA est optionnel et que les **8 contrôles qualité déterministes** restent 100 % actifs localement.