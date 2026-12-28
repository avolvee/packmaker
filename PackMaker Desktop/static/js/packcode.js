// ============================================================
// PACK CODE — encodage/décodage des configurations de pack
// Format : {MODE}{cat}{num}...{-overlays_hex}{-sky_num}
// Exemple : Re42p15a8o3-10-3
//   R  = Rush | B = Bedwars | T = Tower | U = UHC
//   e42 = épée n°42 | p15 = pioche n°15
//   -10 = overlays bitmask 0x10 (minecon) | -3 = sky n°3
// ============================================================

const PACK_CODE_MODE      = { rush:'R', bedwars:'B', tower:'T', uhc:'U', all:'A' };
const PACK_CODE_MODE_REV  = { R:'rush', B:'bedwars', T:'tower', U:'uhc', A:'all' };
const PACK_CODE_MODE_ROUTE = { rush:'/rush', bedwars:'/bedwars', tower:'/tower', uhc:'/uhc', all:'/all' };

const PACK_CODE_CAT = {
    epees:'e', epees_diamant:'z', epees_fer:'y',
    pioches:'p', pommes_or:'a', pommes:'m',
    outils:'q', sceaux:'k', arcs:'w', fishing_rod:'f', bobber:'d',
    obsidian:'o', sandstone:'s', briques:'b', tnt:'t',
    coeurs:'c', hotbar:'h', viseur:'v', particules:'x', break:'K',
    armures:'r', uhc_armures:'i',
    ores:'j', stones:'n', leaves:'l', planks:'g',
    // Bedwars-specific
    laine:'m', endstone:'w', cisailles:'f',
    lingots_fer:'j', lingots_or:'n', diamants:'l', emeraudes:'u',
    armures_diamant:'i', armures_fer:'k', armures_cuir:'d',
    epees_bois:'r', epees_pierre:'o',
};
const PACK_CODE_CAT_REV = Object.assign(
    Object.fromEntries(
        Object.entries(PACK_CODE_CAT).filter(([k]) =>
            !['laine','endstone','cisailles','lingots_fer','lingots_or','diamants','emeraudes',
              'armures_diamant','armures_fer','armures_cuir','epees_bois','epees_pierre'].includes(k)
        ).map(([k,v]) => [v,k])
    ),
    { K:'break' }   // uppercase K préservé dans tous les modes
);

// UHC lingots
const PACK_CODE_CAT_UHC_LINGOTS = { lingots_fer:'r', lingots_or:'u', diamants:'b', emeraudes:'t' };
const PACK_CODE_CAT_REV_UHC = Object.assign({}, PACK_CODE_CAT_REV, {
    r:'lingots_fer', u:'lingots_or', b:'diamants', t:'emeraudes',
});

// Bedwars
const PACK_CODE_CAT_REV_BEDWARS = Object.assign({}, PACK_CODE_CAT_REV, {
    m:'laine', w:'endstone', f:'cisailles',
    j:'lingots_fer', n:'lingots_or', l:'diamants', u:'emeraudes',
    i:'armures_diamant', k:'armures_fer', d:'armures_cuir',
    r:'epees_bois', o:'epees_pierre',
});

// Mode "all" — lettres uniques (majuscules pour les cats en conflit)
const PACK_CODE_CAT_ALL = {
    epees:'e', epees_diamant:'z', epees_fer:'y', epees_bois:'R', epees_pierre:'P',
    pioches:'p', pommes_or:'a', pommes:'m',
    outils:'q', sceaux:'k', arcs:'w', fishing_rod:'f', cisailles:'C', bobber:'d',
    lingots_fer:'j', lingots_or:'n', diamants:'l', emeraudes:'u',
    obsidian:'o', sandstone:'s', briques:'b', tnt:'t',
    laine:'M', endstone:'E',
    ores:'J', stones:'N', leaves:'L', planks:'g',
    coeurs:'c', hotbar:'h', viseur:'v', particules:'x', break:'K',
    armures:'r', armures_fer:'F', armures_diamant:'D', armures_cuir:'Q',
};
const PACK_CODE_CAT_REV_ALL = Object.fromEntries(Object.entries(PACK_CODE_CAT_ALL).map(([k,v]) => [v,k]));

// Catégories stockées comme numéro de sous-dossier (pas de .png)
const FOLDER_CATS = new Set([
    'outils','sceaux','arcs','fishing_rod',
    'ores','stones','leaves','planks','uhc_armures',
    'laine','armures_diamant','armures_fer','break',
]);

// Catégories dont le fichier est préfixé → on encode seulement le numéro
const PREFIX_CATS = new Set(['obsidian','sandstone','briques','tnt','armures','armures_cuir']);

// Catégories avec image simple (clé → sous-dossier dans /static/library/)
const RECAP_IMG_PATH = {
    epees:         'epees',
    epees_diamant: 'epees',
    epees_fer:     'epees',
    epees_bois:    'epees',
    epees_pierre:  'epees',
    pioches:       'pioches',
    pommes_or:     'pommes_or',
    pommes:        'pommes',
    bobber:        'bobber',
    coeurs:        'coeurs',
    hotbar:        'hotbar',
    particules:    'particules',
    // Bedwars
    cisailles:     'cisailles',
    lingots_fer:   'lingots_fer',
    lingots_or:    'lingots_or',
    diamants:      'diamants',
    emeraudes:     'emeraudes',
    endstone:      'endstone',
};

// Catégories préfixées : image à {folder}/{num}{suffix}
const RECAP_IMG_PREFIX = {
    obsidian:  { folder: 'blocs/obsidian',  suffix: '_.png' },
    sandstone: { folder: 'blocs/sandstone', suffix: '_sandstone_smooth.png' },
    briques:   { folder: 'blocs/briques',   suffix: '.png' },   // ex: 3.png
    tnt:       { folder: 'tnt',             suffix: '_tnt_side.png' },
    armures:       { folder: 'armures',         suffix: '_leather_layer_1.png' },
    armures_cuir:  { folder: 'armures',         suffix: '_leather_layer_1.png' },
};

// Overlays → bitmask
const PACK_CODE_OVERLAYS = [
    ['blacksky',          1],
    ['clear_hotbar',      2],
    ['gamma',             4],
    ['low_fire',          8],
    ['minecon',          16],
    ['no_glint',         32],
    ['blue_overlay',     64],
    ['numero_protection',128],
];

const PACK_CODE_CAT_LABELS = {
    epees:'Épées', epees_diamant:'Épées (diamant)', epees_fer:'Épées (fer)',
    epees_bois:'Épées (bois)', epees_pierre:'Épées (pierre)',
    pioches:'Pioches', pommes_or:"Pommes d'or", pommes:'Pommes',
    outils:'Outils', sceaux:'Seaux', arcs:'Arcs',
    fishing_rod:'Cannes à pêche', bobber:'Flotteurs',
    obsidian:'Obsidian', sandstone:'Sandstone', briques:'Briques', tnt:'TNT',
    coeurs:'Cœurs', hotbar:'Hotbar', viseur:'Viseur', particules:'Particules',
    armures:'Armures', uhc_armures:'Armures (UHC)',
    ores:'Minerais', stones:'Pierres', leaves:'Feuillages', planks:'Planches',
    // Bedwars
    cisailles:'Cisailles', laine:'Laine', endstone:'Endstone',
    lingots_fer:'Lingots de fer', lingots_or:"Lingots d'or",
    diamants:'Diamants', emeraudes:'Émeraudes',
    armures_diamant:'Armures (diamant)', armures_fer:'Armures (fer)', armures_cuir:'Armures (cuir)',
};
const PACK_CODE_MODE_LABELS = { rush:'Rush', bedwars:'Bedwars', tower:'Tower', uhc:'UHC', all:'Tout' };

// Injection CSS globale (une seule fois)
(function() {
    if (document.getElementById('packcode-style')) return;
    const s = document.createElement('style');
    s.id = 'packcode-style';
    s.textContent = `
        #code-recap-modal .cr-card {
            background: #111;
            border: 1px solid #222;
            border-radius: 24px;
            padding: 40px 36px 32px;
            width: 480px;
            max-width: 90vw;
            max-height: 82vh;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            box-shadow: 0 0 40px rgba(0,0,0,0.6);
        }
        #code-recap-modal .cr-grid {
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
            justify-content: center;
            margin-bottom: 8px;
            min-height: 38px;
        }
        #code-recap-modal .cr-tile {
            width: 38px;
            height: 38px;
            background: #1a1a1a;
            border: 1px solid #333;
            border-radius: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 4px;
            box-sizing: border-box;
            position: relative;
        }
        #code-recap-modal .cr-tile img {
            max-width: 100%;
            max-height: 100%;
            object-fit: contain;
            image-rendering: pixelated;
        }
        #code-recap-modal .cr-tile-badge {
            font-size: 9px;
            font-weight: 800;
            color: var(--accent, #6748FE);
            font-family: monospace;
            line-height: 1;
            text-align: center;
        }
        #code-recap-modal .cr-tile::after {
            content: attr(data-name);
            position: absolute;
            bottom: -24px;
            left: 50%;
            transform: translateX(-50%) translateY(5px);
            background: rgba(0,0,0,0.85);
            color: #fff;
            padding: 3px 7px;
            border-radius: 4px;
            font-size: 10px;
            white-space: nowrap;
            pointer-events: none;
            opacity: 0;
            transition: all 0.2s;
            z-index: 10;
        }
        #code-recap-modal .cr-tile:hover::after { opacity:1; transform:translateX(-50%) translateY(0); }
        #code-recap-modal .cr-empty {
            color: #444; font-size: 13px; text-align: center; width: 100%; padding: 8px 0;
        }
        #code-recap-modal .cr-sep {
            width: 100%; height: 1px; background: #1e1e1e; margin: 18px 0 16px;
        }
        #code-recap-modal .cr-subtitle {
            font-size: 9px; font-weight: 800; letter-spacing: 3px;
            text-transform: uppercase; color: #555; text-align: center; margin-bottom: 14px;
        }
        #code-recap-modal .cr-btn-primary {
            width: 100%; background: var(--accent,#6748FE); color: #fff; border: none;
            border-radius: 12px; padding: 14px; font-size: 13px; font-weight: 800;
            letter-spacing: 1px; text-transform: uppercase; cursor: pointer;
            margin-bottom: 10px; transition: opacity 0.2s;
        }
        #code-recap-modal .cr-btn-primary:hover { opacity: 0.85; }
        #code-recap-modal .cr-btn-secondary {
            width: 100%; background: transparent; color: #aaa;
            border: 1px solid #2a2a2a; border-radius: 12px; padding: 12px;
            font-size: 12px; font-weight: 700; letter-spacing: 1px;
            text-transform: uppercase; cursor: pointer; margin-bottom: 4px;
            transition: border-color 0.2s, color 0.2s;
        }
        #code-recap-modal .cr-btn-secondary:hover { border-color: #555; color: #ddd; }
        #code-recap-modal .cr-cancel {
            text-align: center; color: #333; font-size: 12px; cursor: pointer;
            margin: 6px 0 0; transition: color 0.2s;
        }
        #code-recap-modal .cr-cancel:hover { color: #777; }
        #code-recap-modal .cr-list-item {
            display: flex; justify-content: space-between; align-items: center;
            background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05);
            border-radius: 8px; padding: 7px 12px; font-size: 12px; color: #bbb;
        }
        #code-recap-modal .cr-list-num {
            font-family: monospace; color: var(--accent,#6748FE); font-weight: 700; font-size: 11px;
        }
    `;
    document.head.appendChild(s);
})();

// -----------------------------------------------------------
// Construit le HTML d'un tile du récap avec fallback onerror
// -----------------------------------------------------------
function _imgTile(name, src) {
    const badge = name.split(' ').pop();
    return `<div class="cr-tile" data-name="${name}"><img src="${src}" alt=""
        onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
        <span class="cr-tile-badge" style="display:none;">#${badge}</span></div>`;
}

function _recapTileHTML(cat, val, label) {
    const raw = String(val).replace(/\.png$/, '').replace(/^viseur_/, '');
    const num  = raw.split('_')[0];
    const name = `${label} n°${num}`;

    if (cat === 'viseur') {
        // Les previews viseur sont dans /static/library/viseur/preview/{num}_viseur.png
        return _imgTile(name, `/static/library/viseur/preview/${num}_viseur.png`);
    }
    if (RECAP_IMG_PATH[cat]) {
        return _imgTile(name, `/static/library/${RECAP_IMG_PATH[cat]}/${num}.png`);
    }
    if (RECAP_IMG_PREFIX[cat]) {
        const { folder, suffix } = RECAP_IMG_PREFIX[cat];
        return _imgTile(name, `/static/library/${folder}/${num}${suffix}`);
    }
    // FOLDER_CATS (UHC) : pas d'image simple disponible → badge
    return `<div class="cr-tile" data-name="${name}"><span class="cr-tile-badge">#${num}</span></div>`;
}

// -----------------------------------------------------------
// showCodeRecapModal(rawCode, navigateFn)
// "Voir & Télécharger" → ?recap=1 (ouvre le vrai récap du maker)
// "Modifier"           → ?code=XXX (charge la sélection dans le maker)
// -----------------------------------------------------------
function showCodeRecapModal(rawCode, navigateFn) {
    const decoded = decodePackCode(rawCode);
    if (!decoded) { alert('Code invalide — vérifiez le format.'); return; }

    const { mode } = decoded;
    const modeLabel = PACK_CODE_MODE_LABELS[mode] || mode;
    const route     = PACK_CODE_MODE_ROUTE[mode];

    let modal = document.getElementById('code-recap-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'code-recap-modal';
        modal.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:9000;backdrop-filter:blur(8px);';
        document.body.appendChild(modal);
    }

    modal.innerHTML = `
        <div class="cr-card">
            <h2 style="text-align:center;font-size:17px;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin:0 0 6px;">Code de pack</h2>
            <div style="text-align:center;margin-bottom:18px;">
                <span style="font-size:10px;font-weight:800;letter-spacing:3px;text-transform:uppercase;color:var(--accent,#6748FE);">Mode ${modeLabel}</span>
                <span style="font-size:10px;color:#333;margin-left:10px;font-family:monospace;">${rawCode.toUpperCase()}</span>
            </div>
            <div class="cr-sep"></div>
            <button class="cr-btn-primary" id="cr-dl">Voir & Télécharger</button>
            <button class="cr-btn-secondary" id="cr-edit">Modifier</button>
            <p class="cr-cancel" id="cr-cancel">Annuler</p>
        </div>`;

    modal.style.display = 'flex';

    modal.querySelector('#cr-dl').onclick = () => {
        modal.style.display = 'none';
        navigateFn(route + '?code=' + encodeURIComponent(rawCode) + '&recap=1');
    };
    modal.querySelector('#cr-edit').onclick = () => {
        modal.style.display = 'none';
        navigateFn(route + '?code=' + encodeURIComponent(rawCode));
    };
    modal.querySelector('#cr-cancel').onclick = () => { modal.style.display = 'none'; };
    modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };
}

// -----------------------------------------------------------
// Helpers base64 Unicode (pour encoder le slug du pack de base)
// -----------------------------------------------------------
function _b64Encode(str) {
    return btoa(encodeURIComponent(str).replace(/%([0-9A-F]{2})/gi, (_, p) => String.fromCharCode(parseInt(p, 16))));
}
function _b64Decode(str) {
    try {
        return decodeURIComponent(atob(str).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join(''));
    } catch(e) { return null; }
}

// -----------------------------------------------------------
// encodePackCode(mode, selection, customColors?, basePack?) → string | null
// Format couleurs (section 4) : entrées de 10 chars {catCode}{hex6}{intensity3}
// ex: eff6600120  = épées, #ff6600, intensity 120
// Pack de base (section 5) : ~{base64(slug)}
// ex: ~TmFnYXBhY2sgdjI=  = "Nagapack v2"
// -----------------------------------------------------------
function encodePackCode(mode, sel, colors, basePack) {
    const modeChar = PACK_CODE_MODE[mode];
    if (!modeChar) return null;

    let code = modeChar;

    const catDict = (mode === 'all') ? PACK_CODE_CAT_ALL : PACK_CODE_CAT;
    const uhcLingotOverride = (mode === 'uhc') ? PACK_CODE_CAT_UHC_LINGOTS : {};
    for (const [catName, catCode] of Object.entries(catDict)) {
        const val = sel[catName];
        if (!val && val !== 0) continue;

        const effectiveCode = uhcLingotOverride[catName] || catCode;
        let num;
        if (FOLDER_CATS.has(catName))         num = String(val);
        else if (PREFIX_CATS.has(catName))    num = String(val).replace(/\.png$/, '').split('_')[0];
        else if (catName === 'viseur')        num = String(val).replace(/\.png$/, '').split('_')[0];
        else                                  num = String(val).replace(/\.png$/, '').split('_')[0];

        if (num && /^\d+$/.test(num)) code += effectiveCode + num;
    }

    // Overlays → bitmask hex
    let mask = 0;
    for (const [ov, bit] of PACK_CODE_OVERLAYS)
        if ((sel.overlays || []).includes(ov)) mask |= bit;

    // Sky → numéro
    const skyNum = (sel.sky || '').replace(/^sky_/, '') || '0';

    // Couleurs → section 4 (omise si vide)
    let colorSection = '';
    if (colors) {
        for (const [catName, catCode] of Object.entries(catDict)) {
            const c = colors[catName];
            if (!c) continue;
            const effectiveCode = uhcLingotOverride[catName] || catCode;
            const hex       = (c.color || '#ffffff').replace('#', '').toLowerCase().padStart(6, '0');
            const intensity = Math.round(c.intensity ?? 100);
            if (hex === 'ffffff' && intensity === 100) continue;
            colorSection += effectiveCode + hex + String(intensity).padStart(3, '0');
        }
    }

    const base = code + '-' + mask.toString(16).toUpperCase() + '-' + skyNum;
    let result = colorSection ? base + '-' + colorSection : base;
    // Pack de base → ~base64(slug)
    if (basePack) result += '~' + _b64Encode(basePack);
    return result;
}

// -----------------------------------------------------------
// decodePackCode(code) → { mode, selection, customColors, basePack? } | null
// -----------------------------------------------------------
function decodePackCode(code) {
    if (!code || code.length < 2) return null;

    // Extraire le pack de base avant toute normalisation (base64 est case-sensitive)
    let basePack = null;
    const tildeIdx = code.indexOf('~');
    if (tildeIdx !== -1) {
        basePack = _b64Decode(code.slice(tildeIdx + 1));
        code = code.slice(0, tildeIdx);
    }

    const trimmed  = code.trim();
    const modeChar = trimmed[0].toUpperCase();
    const mode     = PACK_CODE_MODE_REV[modeChar];
    if (!mode) return null;

    // Mode "all" utilise des majuscules comme codes de catégorie → ne pas tout mettre en minuscules
    const isAllMode  = (mode === 'all');
    const normalized = isAllMode ? trimmed : trimmed.toLowerCase();

    const parts      = normalized.split('-');
    const mainPart   = parts[0].slice(1);
    const overlayHex = parts[1] || '0';
    const skyRaw     = parts[2] || '0';
    const colorRaw   = parts[3] || '';

    const sel = { overlays: [], sky: '' };
    let cat = null, num = '';
    const catRev = mode === 'all'     ? PACK_CODE_CAT_REV_ALL
                 : mode === 'bedwars' ? PACK_CODE_CAT_REV_BEDWARS
                 : mode === 'uhc'     ? PACK_CODE_CAT_REV_UHC
                 :                     PACK_CODE_CAT_REV;

    const flush = () => {
        if (!cat || !num) return;
        const catName = catRev[cat];
        if (!catName) return;
        if (FOLDER_CATS.has(catName))         sel[catName] = num;
        else if (catName === 'viseur')        sel[catName] = num + '_viseur.png';
        else                                  sel[catName] = num + '.png';
    };

    for (const ch of mainPart) {
        if ((ch >= 'a' && ch <= 'z') || (isAllMode && ch >= 'A' && ch <= 'Z')) {
            flush(); cat = ch; num = '';
        } else if (ch >= '0' && ch <= '9') num += ch;
    }
    flush();

    // Overlays
    const mask = parseInt(overlayHex, 16) || 0;
    for (const [ov, bit] of PACK_CODE_OVERLAYS)
        if (mask & bit) sel.overlays.push(ov);

    // Sky
    if (skyRaw !== '0') sel.sky = 'sky_' + skyRaw;

    // Couleurs — entrées de 10 chars fixes : {catCode(1)}{hex(6)}{intensity(3)}
    const customColors = {};
    for (let i = 0; i + 10 <= colorRaw.length; i += 10) {
        const catCode   = colorRaw[i];
        const hex       = '#' + colorRaw.slice(i + 1, i + 7);
        const intensity = parseInt(colorRaw.slice(i + 7, i + 10), 10);
        const catName   = catRev[catCode];
        if (catName && /^#[0-9a-f]{6}$/.test(hex)) {
            customColors[catName] = { color: hex, intensity: isNaN(intensity) ? 100 : intensity };
        }
    }

    const result = { mode, selection: sel, customColors };
    if (basePack) result.basePack = basePack;
    return result;
}
