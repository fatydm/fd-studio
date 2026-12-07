# 02 — Presets de Maquettes & Catalogue de Formats Extensible (Faty Studio)

> **Rôle de ce fichier** : Spécifier la géométrie des **4 presets de maquette** (`diagonal`, `split`, `scrim`, `card`), le catalogue des **7 formats standards d'agence** et les règles d'adaptation automatique permettant à un utilisateur d'ajouter n'importe quel **format sur mesure** sans écrire de code.
> **Dépendance** : Consomme `CampaignState`, `TextSlot`, `CampaignDesignOptions` et `CampaignPalette` définis dans `specs/01_branding_et_modele_campagne.md`.

## 1. Modèle de données des formats (`src/types/formats.ts`)

```
export type FormatCategory =
  | "vertical_editorial"   // Ratio W/H < 0.85 (ex: 1080x1350, 1080x1920, A4)
  | "square_or_compact"    // 0.85 <= W/H <= 1.35 ou petite surface (ex: 1080x1080, 300x250)
  | "horizontal_split"     // 1.35 < W/H <= 4.0 (ex: 1200x627, 1200x400, 1440x500)
  | "banner_ultra_wide";   // W/H > 4.0 ou hauteur <= 120px (ex: 728x90, 970x90)

export interface SafeZone {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface FormatSpec {
  id: string;                  // Slug unique (ex: "instagram_portrait", "custom_1080x1080")
  label: string;               // Nom affiché (ex: "Instagram portrait")
  filenameSuffix: string;      // Suffixe d'export combiné au préfixe : `${exportPrefix}_${filenameSuffix}`
  width: number;               // Largeur exacte en px (min 120, max 4096)
  height: number;              // Hauteur exacte en px (min 50, max 4096)
  maxWeightBytes: number;      // Plafond strict en octets (base décimale prudente)
  enabled: boolean;            // Activé/désactivé dans la campagne courante
  isCustom: boolean;           // true si créé manuellement par l'utilisateur
  category: FormatCategory;    // Déterminée automatiquement par classifyFormat(width, height)
  safeZone: SafeZone;          // Zones libres obligatoires (ex: 250px haut/bas sur Story)
  defaultArtwork: {
    focalX: number;            // [0..1]
    focalY: number;            // [0..1]
    zoom: number;              // [1.0..2.5]
  };
  defaultVisibility: {
    slot_1: true;              // Priorité 1 — toujours actif
    slot_2: true;              // Priorité 2 — toujours actif
    slot_3: boolean;           // Priorité 3
    slot_4: boolean;           // Priorité 4
    slot_5: boolean;           // Priorité 5
  };
}

```

### 1.1 Classification géométrique automatique (`classifyFormat`)

Pour que tout format sur mesure s'adapte immédiatement aux 4 presets de maquette, la catégorie est calculée automatiquement à partir des dimensions :

```
export function classifyFormat(width: number, height: number): FormatCategory {
  const ratio = width / height;
  if (ratio > 4.0 || height <= 120) return "banner_ultra_wide";
  if (width <= 360 && height <= 360) return "square_or_compact";
  if (ratio < 0.85) return "vertical_editorial";
  if (ratio <= 1.35) return "square_or_compact";
  return "horizontal_split";
}

```

## 2. Pack de 7 formats standards agence (par défaut)

L'application démarre avec les 7 formats digitaux les plus demandés en agence, tous activés par défaut (et individuellement décochables) :

| `id` | Label | Dimensions (px) | Poids max strict | Catégorie | Zones libres (px) | Slots actifs par défaut |
| ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| `instagram_portrait` | Instagram portrait | `1080 × 1350` | `1 500 000` o (1,5 Mo) | `vertical_editorial` | `0` | P1, P2, P3, P4, P5 |
| `story` | Story (IG / TikTok) | `1080 × 1920` | `1 500 000` o (1,5 Mo) | `vertical_editorial` | **Haut : 250 / Bas : 250** | P1, P2, P3, P4, P5 |
| `linkedin` | LinkedIn / Social | `1200 × 627` | `1 500 000` o (1,5 Mo) | `horizontal_split` | `0` | P1, P2, P3, P4, P5 |
| `newsletter` | En-tête Newsletter | `1200 × 400` | `300 000` o (300 Ko) | `horizontal_split` | `0` | P1, P2, P3, P4 *(P5 off)* |
| `bandeau_site` | Bandeau Hero Site | `1440 × 500` | `400 000` o (400 Ko) | `horizontal_split` | `0` | P1, P2, P3, P4, P5 |
| `pub_300x250` | Pavé publicitaire | `300 × 250` | `150 000` o (150 Ko) | `square_or_compact` | `0` | P1, P2, P3 *(P4/P5 off)* |
| `pub_728x90` | Leaderboard pub | `728 × 90` | `150 000` o (150 Ko) | `banner_ultra_wide` | `0` | P1, P2, P3 *(P4/P5 off)* |

### 2.1 Création d'un format sur mesure (« + Ajouter un format »)

L'utilisateur peut ajouter autant de formats personnalisés qu'il le souhaite en renseignant :

* **Nom** (ex. *Post Carré*, *Bannière YouTube*, *Affiche Web*) → génère automatiquement un `filenameSuffix` en slug ASCII (ex. `post_carre`).

* **Largeur (px)** et **Hauteur (px)** (`120` à `4096 px`).

* **Poids max (Ko)** (défaut `500 Ko`).

* **Zones libres (px)** : haut / bas / gauche / droite (défaut `0`, avec raccourci 1 clic « Preset Story 250 px »).

* Les visibilités par défaut des slots sont initialisées automatiquement selon la catégorie (`banner_ultra_wide` et `square_or_compact` → P1–P3 ; autres → P1–P5).

### 2.2 Convention de nommage dynamique à l'export

* Chaque fichier exporté est nommé : `${sanitizeSlug(campaign.exportPrefix)}_${format.filenameSuffix}.${ext}` (ex. `horizon_creatif_linkedin.jpg`).

* L'archive complète est nommée : `${sanitizeSlug(campaign.exportPrefix)}_pack_${enabledCount}_formats.zip`.

## 3. Spécification des 4 Presets de Maquette (`LayoutPresetId`)

Le moteur de mise en page (`src/engine/layouts.ts`) calcule dynamiquement les zones (`artworkClip`, `editorialBox`, `logoBox`, `badgeBox`, `slotsLayout`) en pourcentage de la **zone utile** (`usableRect`, c'est-à-dire le canvas diminué de `safeZone`). Ainsi, un même preset fonctionne proprement sur les 7 formats par défaut **et** sur tout format sur mesure.

### 3.1 Preset 1 — `diagonal` (Diagonale Éditoriale)

* **Esprit** : Dynamique, événementiel, culture.

* **Géométrie** :

  * Cadre périmétrique optionnel (`design.outerFrame`) autour de la zone œuvre (`~2 %` du petit côté, désactivé sur `banner_ultra_wide` et `square_or_compact` `< 360 px`).

  * **Coupe oblique** d'angle réglable (`design.diagonalAngleDeg`, défaut `7°`) séparant le visuel clé du panneau éditorial uni (`lightBg` ou `darkBg`).

  * `vertical_editorial` : Œuvre en haut (`~56 %` de la hauteur utile), panneau éditorial en bas (`~44 %`).

  * `square_or_compact` : Œuvre en haut (`~44 %`), panneau éditorial en bas (`~56 %`).

  * `horizontal_split` : Œuvre à gauche (`~42 %` de la largeur utile), panneau éditorial à droite (`~58 %`).

  * `banner_ultra_wide` : 3 colonnes — vignette œuvre à gauche (`~16 %` avec coupe oblique), logo au centre-gauche (`~20 %`), bloc texte à droite (`~64 %`, P1+P2 à gauche et P3 à droite).

* **Badge (P5)** : Posé dans le coin supérieur droit de l'œuvre (toujours à l'intérieur de `usableRect`).

### 3.2 Preset 2 — `split` (Split Moderne — Coupe droite)

* **Esprit** : Structuré, corporate, B2B, tech.

* **Géométrie** :

  * Séparation franche orthogonale (`0°`), bord à bord ou avec fin filet d'accent (`3 px` couleur `accentOnLight`/`accentOnDark`) le long de la ligne de séparation.

  * `vertical_editorial` : Œuvre en haut (`52 %`), panneau éditorial en bas (`48 %`), padding interne généreux (`6 %` de la largeur).

  * `square_or_compact` : Œuvre en haut (`42 %`), panneau éditorial en bas (`58 %`).

  * `horizontal_split` : Œuvre à gauche (`45 %`), panneau éditorial à droite (`55 %`), alignement gauche recommandé par défaut.

  * `banner_ultra_wide` : 3 colonnes droites séparées par un fin filet vertical d'accent entre le logo et les textes.

* **Badge (P5)** : Aligné proprement en tête du panneau éditorial (au-dessus du logo ou en haut à droite).

### 3.3 Preset 3 — `scrim` (Plein Cadre + Voile de Contraste)

* **Esprit** : Photographie, retail, mode, lancement produit — maximise la surface du visuel clé.

* **Géométrie** :

  * Le visuel clé remplit **100 % du canvas** (y compris derrière les zones libres Story pour un rendu immersif, tandis que les textes/logos restent strictement confinés dans `usableRect`).

  * **Voile dégradé (*Scrim*)** calculé selon le thème (`rgba(0,0,0, scrimOpacity)` en thème sombre ou `rgba(255,255,255, scrimOpacity)` en thème clair, `scrimOpacity` par défaut `0.78`) :

    * `vertical_editorial` / `square_or_compact` : dégradé du bas vers le haut couvrant les `55 %` inférieurs de `usableRect`, plus léger voile supérieur (`0.35`) si le logo ou badge est en haut.

    * `horizontal_split` / `banner_ultra_wide` : dégradé de droite à gauche couvrant les `65 %` droits (zone texte + logo).

  * Le contrôle qualité WCAG vérifie le contraste du texte par rapport à la couleur effective du voile (bloquant si `scrimOpacity` est trop faible pour garantir la lisibilité).

### 3.4 Preset 4 — `card` (Carte Flottante superposée)

* **Esprit** : Promo, salons, visuels très chargés nécessitant un îlot de lisibilité absolue.

* **Géométrie** :

  * Le visuel clé occupe **100 % du canvas** en arrière-plan.

  * Une **carte éditoriale opaque** (`lightBg` ou `darkBg`, ombre portée douce, coins légèrement arrondis `min(16px, 2% du petit côté)`) est posée par-dessus à l'intérieur de `usableRect` avec une marge respirante (`5 %`) :

    * `vertical_editorial` / `square_or_compact` : carte ancrée dans la moitié inférieure (`46 %` à `56 %` de la hauteur utile).

    * `horizontal_split` : carte ancrée sur la moitié droite (`54 %` de la largeur utile, centrée verticalement).

    * `banner_ultra_wide` : carte compacte occupant les `78 %` droits, laissant les `22 %` gauches en plein cadre sur le visuel clé.

## 4. Hiérarchie typographique, styles de blocs & Auto-Fit

### 4.1 Rôle visuel des 5 slots génériques

Les tailles de police de base sont calculées **proportionnellement à la dimension de référence** de la zone éditoriale (`baseUnit = Math.min(editorialBox.width, editorialBox.height)`), puis bornées entre un minimum de lisibilité et un maximum harmonieux :

| Slot | Priorité | Style par défaut | Taille min absolue | Comportement si `lineBreakHint` (`|`) présent |
| ----- | ----- | ----- | ----- | ----- |
| `slot_1` | **1** (Obligatoire) | Police Display Bold, couleur principale (`textOnLight`/`textOnDark`), fort impact. | `14 px` (`16 px` sur `banner_ultra_wide`) | Retour à la ligne propre à chaque `|`. |
| `slot_2` | **2** (Obligatoire) | Police Display Bold, couleur d'accent (`accentOnLight`/`accentOnDark`). | `10 px` | Retour à la ligne propre à chaque `|`. |
| `slot_3` | **3** | Style contrôlé par `design.sloganStyle` (`bands`, `outlined`, `plain`), mise en couleur d'accent sur `highlightWord`. | `10 px` | Chaque segment séparé par `|` génère son propre bandeau ou sa propre ligne. |
| `slot_4` | **4** | Police Display ou Éditoriale, couleur d'accent ou secondaire. | `10 px` | Retour à la ligne automatique sur 2 lignes si trop large. |
| `slot_5` | **5** | Badge cartouche (`badgeBg` / `badgeText`), forme contrôlée par `design.badgeStyle` (`angled`, `pill`, `rect`). | `10 px` | 1 ligne par défaut (ou 2 lignes si `|`). |

### 4.2 Variantes de rendu du `slot_3` (`design.sloganStyle`)

* **`bands`** : chaque ligne est encadrée d'un rectangle plein opaque (`bannerBgLight`/`bannerBgDark`, texte `bannerTextLight`/`bannerTextDark`, mot `highlightWord` en couleur d'accent).

* **`outlined`** : encadré par une bordure nette de `2 px` couleur d'accent sur fond transparent (ou fond du panneau), texte couleur principale.

* **`plain`** : texte typographique pur sans boîte, avec `highlightWord` en couleur d'accent.

### 4.3 Algorithme d'Auto-Fit garanti sans déformation

1. Interdiction absolue d'utiliser le 4e paramètre `maxWidth` de `ctx.fillText()` ou un `ctx.scale(sx, sy)` non uniforme.

2. Pour chaque slot actif, le moteur mesure la largeur réelle de la ligne la plus longue via `ctx.measureText()`.

3. Si `measuredWidth > maxAvailableWidth`, il réduit uniformément `fontSize` par pas de `1 px` jusqu'à tenir dans la boîte ou atteindre `minFontSize`.

4. Si le texte dépasse encore à `minFontSize` et ne contient pas de `|`, le moteur tente un découpage automatique équilibré sur 2 lignes (au niveau d'un espace proche du milieu de la chaîne).

5. Si même après découpage le texte déborde encore (ou dépasse la hauteur disponible du panneau), le moteur marque `overflowDetected = true` dans la télémétrie afin que le contrôle qualité QA bloque l'export et alerte l'utilisateur.