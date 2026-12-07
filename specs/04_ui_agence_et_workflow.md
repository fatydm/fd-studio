# 04 — Interface Agence & Workflow Multi-Campagnes (Faty Studio)

> **Rôle de ce fichier** : Spécifier l'arborescence finale du projet, l'ergonomie des 3 écrans principaux (**Kit Campagne**, **Galerie**, **Studio**), les modales (dont **À propos — Fatoumata Ayat**) et le parcours de relecture/validation pensé pour un junior ou un directeur artistique en agence.
> **Dépendances** : `specs/01_branding_et_modele_campagne.md`, `specs/02_maquettes_et_formats.md`, `specs/03_moteur_canvas_et_qa_generique.md`.

## 1. Stack technique & arborescence cible

### 1.1 Stack (100 % gratuite, zéro backend requis)

* **Framework** : React 18+ avec TypeScript et Vite.

* **Style** : CSS modulaire ou Tailwind CSS s'appuyant sur les variables de `specs/01 §2.1` (Bordeaux `#50151E` / `#25060A`, Ocre `#DCA23A`, surfaces sable/écru `#FBF7F2`, `#F2E6DB` et `#FFFFFF`).

* **Icônes** : `lucide-react`.

* **Export ZIP** : `jszip`.

### 1.2 Arborescence propre du dépôt `faty-studio/`

```
faty-studio/
├── public/
│   └── brand/
│       └── faty-studio-logo.png       # Logo UI uniquement (Header + À propos)
├── specs/
│   ├── 01_branding_et_modele_campagne.md
│   ├── 02_maquettes_et_formats.md
│   ├── 03_moteur_canvas_et_qa_generique.md
│   └── 04_ui_agence_et_workflow.md
└── src/
    ├── types/
    │   ├── campaign.ts                # CampaignState (100 % sérialisable)
    │   ├── assets.ts                  # AssetRegistry (runtime navigateur)
    │   └── formats.ts                 # FormatSpec & FormatCategory
    ├── config/
    │   ├── defaultCampaign.ts         # Kit démo procédural neutre (Horizon Créatif 2027)
    │   └── defaultFormats.ts          # Pack des 7 formats standards agence
    ├── engine/
    │   ├── assetLoader.ts             # Upload local images/polices + génération démo SVG
    │   ├── paletteExtractor.ts        # Extraction 5 teintes dominantes + calcul WCAG
    │   ├── layouts.ts                 # Calcul géométrique des 4 presets (diagonal/split/scrim/card)
    │   ├── renderer.ts                # Moteur HTML5 Canvas 2D + RenderTelemetry
    │   ├── exporter.ts                # Compression JPG/PNG adaptative + Export ZIP
    │   ├── qa.ts                      # 8 checks QA déterministes (dont contraste WCAG)
    │   ├── qaVisionAi.ts              # Audit Vision IA générique (optionnel)
    │   └── projectAdapter.ts          # serializeCampaignState / hydrateCampaignState (évolutif V2)
    ├── components/
    │   ├── HeaderBar.tsx
    │   ├── CampaignSetupView.tsx      # Vue 1 : Configuration du kit de campagne
    │   ├── GalleryView.tsx            # Vue 2 : Aperçu simultané des formats actifs
    │   ├── FormatCard.tsx
    │   ├── StudioEditorView.tsx       # Vue 3 : Édition fine & validation par format
    │   ├── ControlPanel.tsx
    │   ├── QaPanel.tsx
    │   ├── CustomFormatModal.tsx      # Création d'un format sur mesure
    │   ├── AboutModal.tsx             # Panneau À propos — Fatoumata Ayat
    │   ├── ReferenceMockupModal.tsx   # Comparaison maquette de référence (si importée)
    │   └── ApiSettingsModal.tsx       # Clé API Gemini/Claude en sessionStorage
    ├── App.tsx
    ├── main.tsx
    └── style.css

```

## 2. Barre supérieure globale (`HeaderBar.tsx`)

Fixe en haut de l'écran (`height: 64px`), fond Bordeaux (`linear-gradient(90deg, #25060A 0%, #50151E 100%)`), texte blanc, soulignée par un filet Ocre (`2px solid #DCA23A`) :

1. **Gauche — Identité & Navigation** :

   * **Médaillon circulaire** (`34 × 34 px`, `border-radius: 50%`, fond `#000000`, bordure `1.5px solid #DCA23A`) affichant `/brand/faty-studio-logo.png` (cliquable → ouvre `AboutModal`).

   * Titre : **Faty Studio**.

   * **3 onglets segmentés** (onglet actif souligné/accentué en Ocre `#DCA23A`) :

     1. **1. Kit Campagne** (configuration des assets, textes, maquette, palette et formats)

     2. **2. Galerie (`N`)** (vue d'ensemble des `N` formats activés)

     3. **3. Studio** (édition fine format par format)

2. **Centre — Indicateurs temps réel** :

   * Pastille **QA** : `QA : X/N conformes` (vert si `X === N`, rouge sinon).

   * Pastille **Validation** : `Validés : Y/N`.

3. **Droite — Actions globales** :

   * Bouton **Maquette réf.** *(affiché uniquement si l'utilisateur a importé une maquette de référence)* → ouvre `ReferenceMockupModal`.

   * Bouton icône **Paramètres IA** (engrenage) → ouvre `ApiSettingsModal`.

   * Bouton icône **À propos** (`Info`) → ouvre `AboutModal`.

   * Bouton primaire **Exporter le pack (.zip)** (fond Ocre `#DCA23A`, texte `#25060A` gras) : exporte tous les formats cochés (`enabled === true`). Si au moins un format est en `FAIL` QA, affiche une confirmation explicite avant export.

## 3. Vue 1 — Configuration du Kit Campagne (`CampaignSetupView.tsx`)

Écran conçu pour qu'un stagiaire ou un DA puisse paramétrer une nouvelle campagne client en moins de 2 minutes. Mise en page en **2 colonnes équilibrées** (ou 5 cartes structurées) avec un bouton rapide en haut à droite **« Passer à la Galerie → »**.

### 3.1 Carte A — Identité du projet & Assets visuels

* **Champs texte** :

  * *Nom de la campagne* (ex. `Lancement Collection Automne`).

  * *Préfixe d'export* (ex. `collection_automne` → prévisualisation en direct : `collection_automne_linkedin.jpg`).

* **Zones de dépôt (Drag & Drop ou clic)** :

  1. **Visuel clé** (`.png`, `.jpg`, `.webp`, `.svg`) — affiche miniature, dimensions natives (`W × H`) et nom du fichier.

  2. **Logo version sombre** *(pour fonds clairs)* — affiche miniature sur damier clair et ratio natif.

  3. **Logo version claire** *(pour fonds sombres)* — affiche miniature sur fond sombre et ratio natif.

  4. **Maquette de référence (optionnelle)** — image témoin affichable dans la modale de comparaison.

* **Polices personnalisées (optionnelles)** :

  * Upload **Police Titre / Display** (`.ttf`, `.otf`, `.woff`, `.woff2`) + bouton *Réinitialiser*.

  * Upload **Police Secondaire / Éditoriale** (`.ttf`, `.otf`, `.woff`, `.woff2`) + bouton *Réinitialiser*.

### 3.2 Carte B — Textes du brief & Verrouillage QA

* **En-tête avec interrupteur bien visible** : **« Verrouiller le brief (Mode QA stricte) »** (`campaign.textsLocked`).

  * Déverrouillé : tous les champs sont éditables.

  * Verrouillé : les champs passent en lecture seule avec icône cadenas et le check QA n° 4 contrôle la fidélité caractère pour caractère.

* **Liste des 5 slots ordonnés par priorité (`P1` à `P5`)** :

  * Pour chaque slot : badge priorité (`P1` obligatoire, `P2` obligatoire, `P3`, `P4`, `P5`), champ texte (`content`), aide discrète *« Utilisez `|` pour forcer un saut de ligne propre »*.

  * Sur `slot_3` (et en option sur les autres) : champ **Mot mis en accent** (`highlightWord`, ex. `DESIGN`).

### 3.3 Carte C — Style de Maquette & Options graphiques

* **Sélecteur visuel des 4 Presets** (4 cartes cliquables avec schéma miniature SVG) :

  1. **Diagonale Éditoriale** (`diagonal`) + curseur *Angle de coupe (`0°` – `12°`)*.

  2. **Split Moderne** (`split`).

  3. **Plein Cadre + Scrim** (`scrim`) + curseur *Opacité du voile (`35 %` – `90 %`)*.

  4. **Carte Flottante** (`card`).

* **Réglages rapides** :

  * Alignement texte : `Gauche` | `Centré`.

  * Style du message P3 : `Bandeaux pleins` | `Encadré` | `Texte pur`.

  * Forme du badge P5 : `Incliné` | `Pilule` | `Rectangle`.

  * Toggles : `Cadre périmétrique` (`outerFrame`) et `Police éditoriale sur le mot accentué` (`editorialFontOnHighlight`).

### 3.4 Carte D — Palette de la campagne

* **Bouton phare** : **« Extraire la palette du visuel clé »** (exécute `paletteExtractor.ts`, affiche les 5 pastilles dominantes détectées et applique automatiquement des couleurs d'accent conformes WCAG AA).

* **Sélecteurs de couleur (`<input type="color">` + code hex)** :

  * Fond clair / Texte sur clair / Accent sur clair.

  * Fond sombre / Texte sur sombre / Accent sur sombre.

  * Fond bandeau / Texte bandeau / Fond badge / Texte badge.

* Indicateur temps réel du ratio de contraste WCAG à côté des paires principales.

### 3.5 Carte E — Formats de la campagne

* Liste des **7 formats standards** avec case à cocher (`enabled`), dimensions, plafond Ko et mention éventuelle des zones libres.

* Bouton **« + Ajouter un format sur mesure »** → ouvre `CustomFormatModal` (Nom, Largeur, Hauteur, Poids max Ko, Zones libres haut/bas/gauche/droite + raccourci *Preset Story 250 px*).

* Les formats personnalisés ajoutés disposent d'un bouton *Supprimer* (corbeille).

## 4. Vue 2 — Galerie des Formats (`GalleryView.tsx`)

Écran de contrôle panoramique affichant uniquement les formats cochés (`enabled === true`).

* **Grille responsive** de cartes (`FormatCard.tsx`) sur fond neutre chaud `--ui-bg` (`#FBF7F2`).

* **Chaque `FormatCard` affiche** :

  * En-tête : Nom du format, dimensions (`W × H px`), badge statut (`À relire` ambre / `Validé` vert).

  * Zone d'aperçu : `<canvas>` mis à l'échelle CSS (`max-width: 100%; height: auto; object-fit: contain`) sur fond neutre `--ui-canvas-stage`.

  * Pied de carte : poids estimé vs plafond (ex. `108 Ko / 150 Ko`), pastille QA (`✓ 8/8 QA` ou `✗ X erreur(s)`), et deux boutons : **Éditer** (ouvre la Vue Studio sur ce format) et **Télécharger**.

## 5. Vue 3 — Studio d'Édition (`StudioEditorView.tsx`)

Mise en page en **3 colonnes** : sélecteur de formats à gauche (`220 px`), scène Canvas au centre, panneau de contrôle + QA à droite (`380 px`).

### 5.1 Colonne gauche — Liste des formats actifs

* Permet de basculer d'un format à l'autre en 1 clic, avec pastille QA (vert/rouge) et coche `Validé`.

### 5.2 Scène centrale — Aperçu Canvas haute précision

* Fond `--ui-canvas-stage` (`#F2E6DB`) avec fin quadrillage technique neutre pour distinguer immédiatement les bordures blanches.

* Barre d'outils flottante au-dessus du canvas :

  * Zoom d'affichage UI : `Ajuster` | `100 %`.

  * Si le format a une `safeZone > 0` (ex. Story 250 px) : bouton toggle **Zones libres** (affiche/masque le calque rouge semi-transparent, jamais exporté).

  * Bouton **Télécharger** (`${exportPrefix}_${filenameSuffix}.jpg` ou `.png`).

  * Bouton **Réinitialiser ce format**.

### 5.3 Panneau latéral droit (`ControlPanel.tsx` + `QaPanel.tsx`)

Organisé en **3 sections repliables** :

1. **Section A — Cadrage & Thème du format** :

   * Curseurs `Position X (focalX)` (`0 %` – `100 %`), `Position Y (focalY)` (`0 %` – `100 %`), `Zoom` (`1.00×` – `2.50×`).

   * Mode visuel : `Remplir (Cover)` | `Intégral (Contain)`.

   * Thème du format : `Clair` | `Sombre` (commute automatiquement vers le logo adapté).

   * Format d'export préféré : `JPG adaptatif` | `PNG (si ≤ plafond Ko)`.

2. **Section B — Hiérarchie des 5 blocs texte** :

   * `P1` et `P2` verrouillés actifs.

   * `P3`, `P4`, `P5` activables/désactivables avec **règle en cascade** (désactiver `P3` désactive `P4` et `P5` ; activer `P5` active `P3` et `P4`).

3. **Section C — Contrôle Qualité & Validation (`QaPanel.tsx`)** :

   * **8 checks déterministes** (Dimensions, Poids Ko, Intégrité logo, Fidélité texte, Ordre de priorité, Zéro débordement, Zones libres, Contraste WCAG) avec icônes vert/ambre/rouge et valeurs mesurées.

   * **Audit Vision IA (Niveau 2 — Optionnel)** : bouton *Lancer l'Audit Vision IA* → affiche score `/100`, verdict, points forts, alertes, suggestion d'action et modèle utilisé.

   * **Bouton de décision** : **Valider cette déclinaison** (désactivé si un check QA Niveau 1 est en `FAIL`) / **Repasser « À relire »**.

## 6. Modales & Pied de page

* **`AboutModal.tsx`** : bandeau Bordeaux très sombre `#25060A`, logo `/brand/faty-studio-logo.png` (`104 × 104 px`, `mix-blend-mode: screen`), titre **Faty Studio**, signature **Fatoumata Ayat**, résumé des capacités et liste transparente des technologies.

* **`ReferenceMockupModal.tsx`** : affiche la maquette de référence importée par l'utilisateur pour faciliter le contrôle visuel.

* **`ApiSettingsModal.tsx`** : choix du fournisseur (`Gemini` / `Claude`), nom du modèle, champ clé API stocké uniquement en `sessionStorage`, bouton *Effacer la clé*.

* **Pied de page discret (`height: 32px`)** : `Faty Studio · Traitement 100 % local dans le navigateur — aucune donnée envoyée sans action explicite.`