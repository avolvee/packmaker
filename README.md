# ⚡ PackMaker — Version Desktop

Application de bureau Windows (Electron + Python/Flask) permettant de créer, personnaliser et compiler des **Resource Packs Minecraft** 100 % en local, hors-ligne et sans aucun compte requis.

---

## ✨ Fonctionnalités

- **5 modes de jeu** :
  - **Rush** (1.8)
  - **Bedwars**
  - **Tower**
  - **UHC** (1.8)
  - **Tout en Un**
- **Personnalisation avancée** :
  - Sélection texture par texture (épées, armures, arcs, blocs, particules, viseurs, cœurs, hotbar, ciels, etc.).
  - Recolorisation dynamique (teinte/luminance) des épées, armures, cœurs, viseurs et particules.
  - Import d'un pack `.zip` existant comme base ou import rapide via un code de pack (`id_pack.txt`).
  - Prévisualisation 3D des armures directement dans l'interface (`skinview3d`).
- **Intégration Windows / Minecraft** :
  - Installation directe du pack compilé dans `%APPDATA%\.minecraft\resourcepacks\` en un clic.
  - Bouton d'accès rapide au dossier Minecraft et raccourcis clavier (`Ctrl+H` Accueil, `Ctrl+M` Dossier Minecraft, `F11` Plein écran).
- **100 % local & privé** :
  - Aucune connexion Discord, aucun système social, aucune télémétrie ni tracking externe.

---

## 📁 Structure du dépôt

```text
PACKMAKER/
├── Lancer PackMaker.bat          # Lanceur rapide en 1 clic (mode développement)
├── .gitignore                    # Exclut node_modules, dist, backend, fichiers temporaires
├── README.md                     # Documentation principale
│
├── PackMaker Desktop/            # Application Electron + Backend local autonome
│   ├── main.js                   # Processus principal Electron (fenêtre, raccourcis, IPC)
│   ├── preload.js                # Pont sécurisé IPC (renderer <-> main)
│   ├── desktop_server.py         # Serveur Flask local (génération de packs & Pillow)
│   ├── desktop_integration.js    # Barre de titre sombre & intégration Minecraft
│   ├── package.json              # Dépendances Node.js & configuration electron-builder
│   ├── requirements.txt          # Dépendances Python (Flask, Pillow, PyInstaller)
│   ├── run-desktop.bat           # Script de lancement Windows
│   ├── templates/                # Pages HTML de l'interface
│   ├── static/                   # Textures (static/library/), CSS, JS, icônes, fonds
│   ├── pack_exemple/             # Pack de base utilisé lors de la compilation
│   ├── library_packs/            # Packs de base sélectionnables
│   └── skins/                    # Skins utilisés pour la prévisualisation 3D
│
└── PackMaker Web/                # Archive de la version web d'origine
```

---

## 🚀 Lancer en mode développement

### Prérequis
- **Python 3.10+**
- **Node.js 18+** (avec `npm`)

### Installation des dépendances
```bash
# 1. Dépendances Python
pip install -r "PackMaker Desktop/requirements.txt"

# 2. Dépendances Node.js / Electron
cd "PackMaker Desktop"
npm install
```

### Lancement
Double-cliquez sur **`Lancer PackMaker.bat`** à la racine du projet, ou exécutez :
```bash
cd "PackMaker Desktop"
npm start
```

---

## 📦 Compiler les versions Portable et Installateur (.exe)

Les exécutables finaux embarquent le backend Python compilé (`desktop_server.exe`), Electron et toutes les textures : aucune installation de Python ou Node.js n'est requise sur le PC de l'utilisateur final.

```bash
# 1. Compiler le serveur backend autonome avec PyInstaller
python -m PyInstaller --onefile --name desktop_server --distpath "PackMaker Desktop\backend" --workpath "PackMaker Desktop\pyinstaller_build" --specpath "PackMaker Desktop\pyinstaller_build" "PackMaker Desktop\desktop_server.py"

# 2. Générer l'installateur NSIS et l'exécutable Portable
cd "PackMaker Desktop"
npm run build
```

Les fichiers générés se trouvent dans `PackMaker Desktop/dist/` :
- `PackMaker-Portable-1.0.0.exe` — Version portable sans installation.
- `PackMaker-Setup-1.0.0.exe` — Installateur Windows (NSIS).

> **Note pour GitHub :** Les dossiers `node_modules/`, `PackMaker Desktop/dist/` et `PackMaker Desktop/backend/` sont ignorés par `.gitignore` (les `.exe` finaux dépassent la limite de 100 Mo de Git). Pour distribuer les exécutables sur GitHub, publiez-les dans l'onglet **GitHub Releases** de votre dépôt.
