# Faty Studio

Application web de déclinaison publicitaire multi-formats. Le kit fictif **Horizon Créatif 2027** est disponible à l’ouverture et généré dans le navigateur.

## Ouvrir la version compilée sous Windows avec Python

Depuis le dossier `faty-studio`, lancez cette commande, puis ouvrez http://127.0.0.1:8000.

```bash
python -m http.server 8000 --bind 127.0.0.1 --directory dist
```

## Développer et compiler

Avec Node.js 20.19+ ou 22.12+, exécutez les commandes suivantes depuis le dossier du projet.

```bash
npm ci
npm run dev
npm run build
```

Vite affiche l’adresse du serveur de développement. `npm run build` recrée `dist`. `npm run preview` sert aussi le build avec Node.js.

## Parcours

- **Kit campagne** pour importer les ressources, définir le brief et choisir la maquette et les formats.
- **Galerie** pour vérifier les déclinaisons et les exporter individuellement ou en ZIP.
- **Studio** pour ajuster le cadrage, la composition et le thème de chaque format avant validation.

Le rendu et les huit contrôles QA tournent dans le navigateur. Les réglages de campagne restent en mémoire pendant la session. Si l’audit Vision est lancé avec une clé Gemini ou Claude, le rendu du format est envoyé au fournisseur sélectionné. La clé reste dans le stockage de session du navigateur.
# fd-studio
