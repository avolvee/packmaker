let selection = { 'overlays': [], 'sky': '' };

const CATEGORY_LABELS = {
    'epees': '\u00c9p\u00e9e', 'epees_uhc': '\u00c9p\u00e9e', 'epees_bedwars': '\u00c9p\u00e9e',
    'epees_fer': '\u00c9p\u00e9e en fer', 'epees_diamant': '\u00c9p\u00e9e en diamant',
    'epees_bois': '\u00c9p\u00e9e en bois', 'epees_pierre': '\u00c9p\u00e9e en pierre',
    'pioches': 'Pioche', 'pommes': 'Pomme',
    'outils': 'Outils', 'pommes_or': 'Pomme d\'or', 'sceaux': 'Sceaux',
    'cisailles': 'Cisailles',
    'arcs': 'Arc', 'fishing_rod': 'Canne \u00e0 p\u00eache',
    'ores': 'Minerais', 'stones': 'Pierres', 'leaves': 'Feuilles', 'planks': 'Planches',
    'laine': 'Laine', 'endstone': 'Endstone',
    'lingots_fer': 'Lingot de fer', 'lingots_or': "Lingot d'or",
    'diamants': 'Diamant', 'emeraudes': '\u00c9meraude',
    'obsidian': 'Obsidian', 'sandstone': 'Sandstone', 'briques': 'Briques',
    'coeurs': 'C\u0153ur', 'hotbar': 'Hotbar', 'viseur': 'Crosshair',
    'particules': 'Particules', 'armures': 'Armure', 'uhc_armures': 'Armure',
    'armures_diamant': 'Armure diamant', 'armures_fer': 'Armure en fer', 'armures_cuir': 'Armure en cuir'
};

// ─── Image cycling (multi-texture cards) ─────────────────────────────────────
const _cycleTimers = {};
let _cycleIdCounter = 0;

function _matImgSrc(el) {
    if (el.tagName === 'IMG') return el.src;
    const img = el.querySelector('img');
    return img ? img.src : '';
}

function _preferredFrameIndex(frames) {
    if (!frames.length) return 0;
    const mat = localStorage.getItem('preview_material') || 'diamant';

    if (frames[0].classList.contains('armor-frame')) {
        return mat === 'fer' && frames.length > 1 ? 1 : 0;
    }

    // Laine : cherche par couleur préférée
    const firstSrc = _matImgSrc(frames[0]).toLowerCase();
    if (['bleu', 'rouge', 'vert', 'jaune'].some(c => firstSrc.includes(c)) ||
        ['blue', 'red', 'green', 'yellow'].some(c => firstSrc.includes(c))) {
        const wool = localStorage.getItem('wool_color') || 'bleu';
        const kwMap = { bleu: ['bleu', 'blue'], rouge: ['rouge', 'red'], vert: ['vert', 'green'], jaune: ['jaune', 'yellow'] };
        const kws = kwMap[wool] || [wool];
        for (let i = 0; i < frames.length; i++) {
            const s = _matImgSrc(frames[i]).toLowerCase();
            if (kws.some(k => s.includes(k))) return i;
        }
        return 0;
    }

    // multi-img matériau : cherche par mot-clé dans le src
    const kw = mat === 'fer' ? 'iron' : 'diamond';
    for (let i = 0; i < frames.length; i++) {
        if (_matImgSrc(frames[i]).toLowerCase().includes(kw)) return i;
    }
    return 0;
}

function startImageCycle(card) {
    const frames = card.querySelectorAll('.multi-img, .armor-frame');
    if (frames.length <= 1) return;
    if (!card.dataset.cycleId) card.dataset.cycleId = 'cyc' + (_cycleIdCounter++);
    const id = card.dataset.cycleId;
    let i = _preferredFrameIndex(frames);
    _cycleTimers[id] = setInterval(() => {
        frames[i].style.opacity = '0';
        i = (i + 1) % frames.length;
        frames[i].style.opacity = '1';
    }, 500);
}

function stopImageCycle(card) {
    const id = card.dataset.cycleId;
    if (id && _cycleTimers[id]) {
        clearInterval(_cycleTimers[id]);
        delete _cycleTimers[id];
    }
    const frames = card.querySelectorAll('.multi-img, .armor-frame');
    const preferred = _preferredFrameIndex(frames);
    frames.forEach((el, i) => { el.style.opacity = i === preferred ? '1' : '0'; });
}

function applyMaterialPreference() {
    const mat = localStorage.getItem('preview_material') || 'diamant';
    document.querySelectorAll('.item-card').forEach(card => {
        // Armures UHC : armor-frame index 0=diamant, 1=fer
        const armorFrames = card.querySelectorAll('.armor-frame');
        if (armorFrames.length >= 2) {
            const preferred = mat === 'fer' ? 1 : 0;
            armorFrames.forEach((el, i) => { el.style.opacity = i === preferred ? '1' : '0'; });
            return;
        }
        // Cartes multi-img (pioches, épées, laines...) : détection par mot-clé dans src
        const multiImgs = card.querySelectorAll('.multi-img');
        if (multiImgs.length < 2) return;
        const preferred = _preferredFrameIndex(multiImgs);
        if (preferred > 0 || _matImgSrc(multiImgs[0]).toLowerCase().includes(mat === 'fer' ? 'iron' : 'diamond') ||
            ['bleu','rouge','vert','jaune','blue','red','green','yellow'].some(c => _matImgSrc(multiImgs[0]).toLowerCase().includes(c))) {
            multiImgs.forEach((el, i) => { el.style.opacity = i === preferred ? '1' : '0'; });
        }
    });
}

function setPreviewMaterial(mat) {
    localStorage.setItem('preview_material', mat);
    document.querySelectorAll('[data-mat]').forEach(p =>
        p.classList.toggle('active', p.dataset.mat === mat));
    applyMaterialPreference();
}

function setWoolColor(color) {
    localStorage.setItem('wool_color', color);
    document.querySelectorAll('[data-wool]').forEach(b =>
        b.classList.toggle('active', b.dataset.wool === color));
    applyMaterialPreference();
}

// ─── Background picker ────────────────────────────────────────────────────────

function applyBackground(file) {
    const val = `url('/static/background/${encodeURIComponent(file)}')`;
    document.documentElement.style.setProperty('--bg-image', val);
}

function setBackground(file) {
    localStorage.setItem('background_file', file);
    applyBackground(file);
    document.querySelectorAll('.settings-bg-item').forEach(item => {
        const active = item.dataset.file === file;
        item.classList.toggle('active', active);
    });
}

async function loadBackgroundPicker() {
    const list = document.getElementById('settings-bg-list');
    if (!list) return;
    let bgs;
    try {
        const r = await fetch('/api/backgrounds');
        bgs = await r.json();
    } catch { list.innerHTML = ''; return; }

    const current = localStorage.getItem('background_file') || 'background.webp';
    list.innerHTML = '';
    bgs.forEach(bg => {
        const item = document.createElement('div');
        item.className = 'settings-bg-item' + (bg.file === current ? ' active' : '');
        item.dataset.file = bg.file;
        item.onclick = () => setBackground(bg.file);
        item.innerHTML = `
            <img class="settings-bg-thumb" src="/static/background/${encodeURIComponent(bg.file)}" alt="">
            <span class="settings-bg-name">${bg.label}</span>
            <span class="settings-bg-check">✓</span>`;
        list.appendChild(item);
    });
}

// ─── Sound system ─────────────────────────────────────────────────────────────
let _audioCtx = null;

function _playTone(freq, duration = 0.08, type = 'sine', volume = 0.18) {
    if (localStorage.getItem('sounds_enabled') !== 'true') return;
    try {
        if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const osc  = _audioCtx.createOscillator();
        const gain = _audioCtx.createGain();
        osc.connect(gain);
        gain.connect(_audioCtx.destination);
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(volume, _audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, _audioCtx.currentTime + duration);
        osc.start(_audioCtx.currentTime);
        osc.stop(_audioCtx.currentTime + duration);
    } catch {}
}

function _sfxSelect()   { _playTone(880, 0.07); }
function _sfxDeselect() { _playTone(550, 0.07); }
function _sfxGenerate() { [523, 659, 784].forEach((f, i) => setTimeout(() => _playTone(f, 0.18, 'sine', 0.22), i * 90)); }

// ─── Init ─────────────────────────────────────────────────────────────────────
function init() {
    const savedColor = localStorage.getItem('user_accent_color');
    if (savedColor) document.documentElement.style.setProperty('--accent', savedColor);
    const modeDisplay = document.getElementById('current-mode-display');
    if (modeDisplay) {
        const MODE_LABELS = { rush: 'Rush', bedwars: 'Bedwars', tower: 'Tower', uhc: 'UHC', all: 'Tout' };
        const actualMode = modeDisplay.dataset.mode;
        const label = MODE_LABELS[actualMode] || (actualMode ? actualMode.charAt(0).toUpperCase() + actualMode.slice(1) : localStorage.getItem('pack_mode') || 'Rush');
        modeDisplay.innerText = label;
        localStorage.setItem('pack_mode', label);
    }
    const overlay = document.getElementById('transition-overlay');
    if (overlay) setTimeout(() => overlay.classList.add('hidden'), 100);
    updatePaletteDot();
    initSettings();

    // Appliquer un code de pack passé via l'URL (?code=XXXX)
    const _urlParams  = new URLSearchParams(window.location.search);
    const urlCode     = _urlParams.get('code');
    const openRecap_  = _urlParams.get('recap') === '1';
    const currentMode = document.getElementById('p-mode')?.value || '';

    const _applyCode = (rawCode, showToastMsg) => {
        if (typeof decodePackCode === 'undefined') return false;
        const decoded = decodePackCode(rawCode);
        if (!decoded || decoded.mode !== currentMode) return false;
        Object.assign(selection, decoded.selection);
        if (decoded.customColors && Object.keys(decoded.customColors).length > 0) {
            Object.assign(customColors, decoded.customColors);
            localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));
            updatePaletteDot();
        }
        if (decoded.basePack) {
            const baseEl = document.getElementById('p-base');
            if (baseEl) baseEl.value = decoded.basePack;
        }
        applySelectionToUI();
        if (showToastMsg) {
            const baseLabel = decoded.basePack ? ` + base "${decoded.basePack}"` : '';
            showToast('Code appliqué — sélection chargée' + baseLabel);
        }
        return true;
    };

    if (urlCode) {
        if (_applyCode(urlCode, !openRecap_)) {
            localStorage.setItem('last_pack_code_' + currentMode, urlCode);
            history.replaceState(null, '', window.location.pathname);
            if (openRecap_) setTimeout(() => openModal(), 300);
        }
    } else {
        // Restaurer la dernière sélection de la session précédente (silencieusement)
        const savedCode = localStorage.getItem('last_pack_code_' + currentMode);
        if (savedCode) _applyCode(savedCode, false);
    }
}

function exitToHome(e) {
    e.preventDefault();
    const overlay = document.getElementById('transition-overlay');
    if (overlay) {
        overlay.classList.remove('hidden');
        setTimeout(() => { window.location.href = '/'; }, 650);
    }
}

function toggleMaster(name, forceOpen = false) {
    const content = document.getElementById('content-' + name);
    const arrow = document.getElementById('arrow-' + name);
    if (!content) return;
    if (forceOpen || content.style.display === 'none') {
        content.style.display = 'block';
        if (arrow) arrow.style.transform = 'rotate(0deg)';
    } else {
        content.style.display = 'none';
        if (arrow) arrow.style.transform = 'rotate(180deg)';
    }
}

let customColors = JSON.parse(localStorage.getItem('custom_texture_colors') || '{}');
let hslBackup = {};
let hslTouched = new Set(); // items dont l'utilisateur a bougé au moins un curseur
// HSL_ITEMS est construit dynamiquement depuis le DOM :
// seules les cartes effectivement présentes sur la page sont incluses
// (ex : 'briques' en Tower, 'obsidian'+'sandstone' en Rush/Bedwars).
const HSL_ITEMS = ['epees_diamant', 'epees_fer', 'epees_bois', 'epees_pierre', 'pioches', 'pommes', 'pommes_or', 'lingots_fer', 'lingots_or', 'diamants', 'emeraudes', 'obsidian', 'sandstone', 'briques', 'armures_fer', 'armures_diamant', 'uhc_armures_fer', 'uhc_armures_diamant']
    .filter(id => document.getElementById('hsl-card-' + id) !== null);

const SWORD_TYPES = ['epees_diamant', 'epees_fer', 'epees_bois', 'epees_pierre'];

// Armor categories that use a silhouette preview in the HSL panel (not a simple <img>)
const HSL_ARMOR_ITEMS = new Set(['armures_fer', 'armures_diamant', 'uhc_armures_fer', 'uhc_armures_diamant']);

// Sub-IDs that share a parent selection key (preview reads from parent)
const ARMOR_SELECTION_KEY = {
    'uhc_armures_fer': 'uhc_armures',
    'uhc_armures_diamant': 'uhc_armures'
};

// Populate/sync the armor silhouette in the HSL panel from the current selection
function _syncArmorHSLPreview(subId) {
    // Support sub-IDs that share a parent selection (e.g. UHC split armor)
    const selKey = ARMOR_SELECTION_KEY[subId] || subId;
    const folder = selection[selKey];
    const armorEl = document.getElementById('hsl-armor-prev-' + subId);
    const ph = document.getElementById('hsl-ph-' + subId);
    const status = document.getElementById('hsl-status-' + subId);
    const card = document.getElementById('hsl-card-' + subId);
    if (!armorEl) return false;

    if (!folder) {
        armorEl.style.display = 'none';
        if (ph) ph.style.display = 'inline';
        card.classList.remove('has-selection');
        card.classList.add('hsl-no-selection');
        status.textContent = 'Aucune s\u00e9lection';
        status.classList.remove('active');
        return false;
    }

    // Determine layer filenames based on type
    const isD = subId === 'armures_diamant' || subId === 'uhc_armures_diamant';
    const isUHC = subId === 'uhc_armures'; // combined preview: use diamond (most visible)
    const l1 = (isD || isUHC) ? 'diamond_layer_1.png' : 'iron_layer_1.png';
    const l2 = (isD || isUHC) ? 'diamond_layer_2.png' : 'iron_layer_2.png';
    const baseUrl = `/static/library/uhc_armures/${folder}/`;

    armorEl.querySelectorAll('.armor-piece').forEach(p => {
        const isLegs = p.classList.contains('legs');
        p.style.backgroundImage = `url('${baseUrl}${isLegs ? l2 : l1}')`;
    });
    armorEl.style.display = 'block';
    if (ph) ph.style.display = 'none';
    card.classList.add('has-selection');
    card.classList.remove('hsl-no-selection');
    status.textContent = 'Pack n\u00b0' + folder;
    status.classList.add('active');

    // Apply saved color filter
    const saved = customColors[subId];
    if (saved && typeof saved === 'object' && saved.color && saved.color !== '#ffffff') {
        applyColorFilter(armorEl, saved.color, saved.intensity || 100, subId);
    } else {
        armorEl.style.filter = '';
    }
    return true;
}

// ─── HSL Panel ───
function openHSLPanel() {
    hslBackup = JSON.parse(JSON.stringify(customColors));
    hslTouched = new Set();
    const overlay = document.getElementById('hsl-panel-overlay');
    overlay.classList.add('open');

    HSL_ITEMS.forEach(subId => {
        // ── Armor silhouette items (armures_fer, armures_diamant) ──
        if (HSL_ARMOR_ITEMS.has(subId)) {
            _syncArmorHSLPreview(subId);
            // Restore sliders from customColors
            const data = customColors[subId];
            if (data && typeof data === 'object' && data.hsl) {
                document.getElementById('hsl-h-' + subId).value = data.hsl.h;
                document.getElementById('hsl-s-' + subId).value = data.hsl.s;
                document.getElementById('hsl-l-' + subId).value = data.hsl.l;
            } else {
                document.getElementById('hsl-h-' + subId).value = 0;
                document.getElementById('hsl-s-' + subId).value = 50;
                document.getElementById('hsl-l-' + subId).value = 50;
            }
            refreshHSLDisplay(subId);
            return; // skip standard img logic
        }

        // ── Standard image items ──
        const card = document.getElementById('hsl-card-' + subId);
        const prevImg = document.getElementById('hsl-prev-' + subId);
        const ph = card.querySelector('.hsl-preview-placeholder');
        const status = document.getElementById('hsl-status-' + subId);

        // For Bedwars swords, mainPrev uses position:absolute;width:0;height:0 (not display:none)
        // so we check getAttribute('src') instead of .src (which resolves to absolute URL)
        const mainPrev = document.getElementById('prev-' + subId);
        const mainSrc = mainPrev ? mainPrev.getAttribute('src') : '';
        const hasSelection = !!(selection[subId] && mainPrev && mainSrc && mainSrc !== '' && mainSrc !== 'null');

        if (hasSelection) {
            // Always set panel preview to the original (uncolorized) src so canvas re-processes correctly
            const trueSrc = mainPrev.dataset.origSrc || mainSrc;
            prevImg.setAttribute('src', trueSrc);
            if (trueSrc && !trueSrc.startsWith('data:')) {
                prevImg.dataset.origSrc = trueSrc;
            } else {
                delete prevImg.dataset.origSrc;
            }
            prevImg.style.display = 'block';
            if (ph) ph.style.display = 'none';
            card.classList.add('has-selection');
            card.classList.remove('hsl-no-selection');
            // Handle both "3.png" and "3_sword.png" filename formats
            const selVal = String(selection[subId]);
            const num = selVal.replace('.png', '').split('_')[0];
            status.textContent = 'Texture n\u00b0' + num;
            status.classList.add('active');
            // Apply saved color filter to preview
            const saved = customColors[subId];
            if (saved && typeof saved === 'object' && saved.color && saved.color !== '#ffffff') {
                applyColorFilter(prevImg, saved.color, saved.intensity || 100, subId);
            }
        } else {
            prevImg.style.display = 'none';
            if (ph) ph.style.display = 'block';
            card.classList.remove('has-selection');
            card.classList.add('hsl-no-selection');
            status.textContent = 'Aucune s\u00e9lection';
            status.classList.remove('active');
        }

        // Restore sliders from customColors
        const data = customColors[subId];
        if (data && typeof data === 'object' && data.hsl) {
            document.getElementById('hsl-h-' + subId).value = data.hsl.h;
            document.getElementById('hsl-s-' + subId).value = data.hsl.s;
            document.getElementById('hsl-l-' + subId).value = data.hsl.l;
        } else {
            document.getElementById('hsl-h-' + subId).value = 0;
            document.getElementById('hsl-s-' + subId).value = 50;
            document.getElementById('hsl-l-' + subId).value = 50;
        }
        refreshHSLDisplay(subId);
    });
}

function closeHSLPanel() {
    document.getElementById('hsl-panel-overlay').classList.remove('open');
    localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));
    updatePaletteDot();
    showToast('Couleurs appliquées');
}

function resetHSLColors() {
    // Clear all color choices, restore original images, save empty state
    HSL_ITEMS.forEach(subId => {
        delete customColors[subId];

        // Reset sliders to neutral
        const hEl = document.getElementById('hsl-h-' + subId);
        const sEl = document.getElementById('hsl-s-' + subId);
        const lEl = document.getElementById('hsl-l-' + subId);
        if (hEl) hEl.value = 0;
        if (sEl) sEl.value = 50;
        if (lEl) lEl.value = 50;
        hslTouched.delete(subId);
        refreshHSLDisplay(subId);

        // Restore original images (remove canvas colorization)
        const imgs = [
            document.getElementById('prev-' + subId),
            document.getElementById('hsl-prev-' + subId)
        ];
        imgs.forEach(img => {
            if (!img) return;
            img.style.filter = 'none';
            if (img.dataset.origSrc) {
                img.setAttribute('src', img.dataset.origSrc);
                delete img.dataset.origSrc;
            }
        });

        // Armor silhouette divs — clear piece-level inline filters too
        const armorEl = document.getElementById('hsl-armor-prev-' + subId);
        if (armorEl) {
            armorEl.style.filter = '';
            armorEl.querySelectorAll('.armor-piece').forEach(p => { p.style.filter = ''; });
        }
    });

    localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));
    document.getElementById('hsl-panel-overlay').classList.remove('open');
    updatePaletteDot();
    showToast('Couleurs réinitialisées');
}

function cancelHSLPanel() {
    customColors = hslBackup;
    localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));
    // Revert preview filters on main images
    // Use getAttribute('src') to also match hidden imgs (position:absolute for Bedwars swords)
    HSL_ITEMS.forEach(subId => {
        // Armor silhouette: revert piece-level filters to backup state
        if (HSL_ARMOR_ITEMS.has(subId)) {
            const armorEl = document.getElementById('hsl-armor-prev-' + subId);
            if (armorEl) {
                const data = customColors[subId];
                if (data && data.color && data.color !== '#ffffff') {
                    applyColorFilter(armorEl, data.color, data.intensity || 100, subId);
                } else {
                    armorEl.querySelectorAll('.armor-piece').forEach(p => { p.style.filter = ''; });
                }
            }
            return;
        }
        const mainImg = document.getElementById('prev-' + subId);
        const data = customColors[subId];
        const mainSrc = mainImg ? mainImg.getAttribute('src') : '';
        const imgVisible = mainImg && mainSrc && mainSrc !== '';
        if (imgVisible) {
            if (data && typeof data === 'object' && data.color && data.color !== '#ffffff') {
                applyColorFilter(mainImg, data.color, data.intensity || 100, subId);
            } else {
                mainImg.style.filter = 'none';
                // Canvas approach: restore original src when reverting to no-color
                if (mainImg.dataset.origSrc) {
                    mainImg.setAttribute('src', mainImg.dataset.origSrc);
                    delete mainImg.dataset.origSrc;
                }
            }
        }
    });
    document.getElementById('hsl-panel-overlay').classList.remove('open');
    updatePaletteDot();
}

function onHSLChange(subId) {
    hslTouched.add(subId);
    const h = parseInt(document.getElementById('hsl-h-' + subId).value);
    const s = parseInt(document.getElementById('hsl-s-' + subId).value);
    const l = parseInt(document.getElementById('hsl-l-' + subId).value);

    const hex = hslToHex(h, s, l);
    const intensity = Math.round(50 + s * 2); // Map saturation 0-100 to intensity 50-250

    customColors[subId] = { color: hex, intensity: intensity, hsl: { h, s, l } };

    refreshHSLDisplay(subId);

    // ── Armor silhouette: apply filter to the silhouette div
    if (HSL_ARMOR_ITEMS.has(subId)) {
        const armorEl = document.getElementById('hsl-armor-prev-' + subId);
        if (armorEl && armorEl.style.display !== 'none') {
            applyColorFilter(armorEl, hex, intensity, subId);
        }
        return;
    }

    // Apply filter preview on panel image
    const prevImg = document.getElementById('hsl-prev-' + subId);
    if (prevImg && prevImg.style.display !== 'none') {
        applyColorFilter(prevImg, hex, intensity, subId);
    }

    // Also apply to main header preview
    const mainImg = document.getElementById('prev-' + subId);
    if (mainImg && mainImg.style.display !== 'none') {
        applyColorFilter(mainImg, hex, intensity, subId);
    }
}

function refreshHSLDisplay(subId) {
    const h = parseInt(document.getElementById('hsl-h-' + subId).value);
    const s = parseInt(document.getElementById('hsl-s-' + subId).value);
    const l = parseInt(document.getElementById('hsl-l-' + subId).value);

    document.getElementById('hsl-hv-' + subId).textContent = h + '°';
    document.getElementById('hsl-sv-' + subId).textContent = s + '%';
    document.getElementById('hsl-lv-' + subId).textContent = l + '%';

    // Update swatch color
    const swatch = document.getElementById('hsl-swatch-' + subId);
    if (!hslTouched.has(subId) && !customColors[subId]) {
        swatch.style.background = '#888';
    } else {
        swatch.style.background = `hsl(${h}, ${s}%, ${l}%)`;
    }

    // Update saturation slider gradient dynamically
    const satSlider = document.getElementById('hsl-s-' + subId);
    satSlider.style.background = `linear-gradient(to right, hsl(${h}, 0%, ${l}%), hsl(${h}, 100%, ${l}%))`;

    // Update lightness slider gradient dynamically
    const litSlider = document.getElementById('hsl-l-' + subId);
    litSlider.style.background = `linear-gradient(to right, hsl(${h}, ${s}%, 0%), hsl(${h}, ${s}%, 50%), hsl(${h}, ${s}%, 100%))`;
}

// ─── Editeur description Minecraft ───────────────────────────────────────────

const _MC_COLORS = {
    '0':'#000000','1':'#0000AA','2':'#00AA00','3':'#00AAAA',
    '4':'#AA0000','5':'#AA00AA','6':'#FFAA00','7':'#AAAAAA',
    '8':'#555555','9':'#5555FF','a':'#55FF55','b':'#55FFFF',
    'c':'#FF5555','d':'#FF55FF','e':'#FFFF55','f':'#FFFFFF',
};
const _MC_SEP = '§'; // §

function _mcShadow(hex) {
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    return `rgb(${Math.floor(r/4)},${Math.floor(g/4)},${Math.floor(b/4)})`;
}

function mcRenderDesc(raw) {
    if (!raw) return '<span style="color:#555;text-shadow:none">Apercu de la description</span>';
    let html = '';
    let color = '#FFFFFF', bold = false, italic = false;
    let i = 0;
    while (i < raw.length) {
        if (raw.charCodeAt(i) === 0xA7 && i + 1 < raw.length) {
            const code = raw[i + 1].toLowerCase();
            if (_MC_COLORS[code]) { color = _MC_COLORS[code]; bold = false; italic = false; }
            else if (code === 'l') bold = true;
            else if (code === 'o') italic = true;
            else if (code === 'r') { color = '#FFFFFF'; bold = false; italic = false; }
            i += 2;
        } else {
            const ch = raw[i] === ' ' ? '&nbsp;' : raw[i].replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
            const shadow = _mcShadow(color);
            let style = `color:${color};text-shadow:2px 2px 0 ${shadow}`;
            if (bold) style += ';font-weight:bold';
            if (italic) style += ';font-style:italic';
            html += `<span style="${style}">${ch}</span>`;
            i++;
        }
    }
    return html;
}
function mcInsertCode(code) {
    const ta = document.getElementById('p-desc');
    if (!ta) return;
    const start = ta.selectionStart, end = ta.selectionEnd;
    const before = ta.value.slice(0, start);
    const after  = ta.value.slice(end);

    // Detect §x code immediately before cursor
    const hasMcBefore = before.length >= 2 && before.charCodeAt(before.length - 2) === 0xA7;
    const prevCode = hasMcBefore ? before[before.length - 1].toLowerCase() : null;
    const isFmtCode = c => c && (_MC_COLORS[c] || c === 'l' || c === 'o' || c === 'r');

    if (hasMcBefore && isFmtCode(prevCode)) {
        if (prevCode === code.toLowerCase()) {
            // Même code → toggle off (suppression)
            ta.value = before.slice(0, -2) + after;
            ta.selectionStart = ta.selectionEnd = start - 2;
        } else {
            // Code différent → remplacement
            ta.value = before.slice(0, -2) + _MC_SEP + code + after;
            ta.selectionStart = ta.selectionEnd = start;
        }
    } else {
        // Pas de code avant → insertion normale
        ta.value = before + _MC_SEP + code + after;
        ta.selectionStart = ta.selectionEnd = start + 2;
    }

    ta.focus();
    mcDescUpdate();
}

function mcClearCodes() {
    const ta = document.getElementById('p-desc');
    if (!ta) return;
    ta.value = ta.value.replace(/§[0-9a-fA-Flomnr]/g, '');
    ta.focus();
    mcDescUpdate();
}

function togglePackTag(btn) {
    btn.classList.toggle('active');
}

function mcDescUpdate() {
    const raw = document.getElementById('p-desc')?.value || '';
    const preview = document.getElementById('mc-desc-preview');
    if (preview) preview.innerHTML = mcRenderDesc(raw);
}

document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('.mc-color-btn, [data-mc]').forEach(btn => {
        btn.addEventListener('click', function () {
            const code = this.dataset.mc;
            if (code) mcInsertCode(code);
        });
    });
    const clearBtn = document.getElementById('mc-clear-btn');
    if (clearBtn) clearBtn.addEventListener('click', mcClearCodes);
});

function filterEpeesByColor(color, btn) {
    // Update active dot/button on all filter bars
    document.querySelectorAll('.epee-color-btn, .ecf-dot, .ecf-dot-trigger').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');

    const cards = document.querySelectorAll('[data-sub="epees_bedwars"],[data-sub="epees_uhc"],[data-sub="epees"]');
    cards.forEach(card => {
        if (color === 'all') {
            card.classList.remove('epee-color-hidden');
            return;
        }
        const num = (card.dataset.file || '').replace('.png', '');
        const colors = EPEE_COLORS[num] || [];
        if (colors.includes(color)) {
            card.classList.remove('epee-color-hidden');
        } else {
            card.classList.add('epee-color-hidden');
        }
    });
}

function resetHSLItem(subId) {
    delete customColors[subId];
    localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));

    // Reset sliders
    const hEl = document.getElementById('hsl-h-' + subId);
    const sEl = document.getElementById('hsl-s-' + subId);
    const lEl = document.getElementById('hsl-l-' + subId);
    if (hEl) hEl.value = 0;
    if (sEl) sEl.value = 50;
    if (lEl) lEl.value = 50;
    hslTouched.delete(subId);
    refreshHSLDisplay(subId);

    // Restore original image in panel preview
    const prevImg = document.getElementById('hsl-prev-' + subId);
    if (prevImg) {
        prevImg.style.filter = 'none';
        if (prevImg.dataset.origSrc) {
            prevImg.setAttribute('src', prevImg.dataset.origSrc);
            delete prevImg.dataset.origSrc;
        }
    }

    // Restore original image in main header preview
    const mainImg = document.getElementById('prev-' + subId);
    if (mainImg) {
        mainImg.style.filter = 'none';
        if (mainImg.dataset.origSrc) {
            mainImg.setAttribute('src', mainImg.dataset.origSrc);
            delete mainImg.dataset.origSrc;
        }
    }

    // Armor silhouette div — clear piece-level inline filters too
    const armorEl = document.getElementById('hsl-armor-prev-' + subId);
    if (armorEl) {
        armorEl.style.filter = '';
        armorEl.querySelectorAll('.armor-piece').forEach(p => { p.style.filter = ''; });
    }

    updatePaletteDot();
}

document.addEventListener('DOMContentLoaded', function () {
    // Griser les points couleur sans aucune épée taguée
    const allColors = new Set(Object.values(EPEE_COLORS).flat());
    document.querySelectorAll('.epee-color-btn[data-color], .ecf-dot[data-color]').forEach(btn => {
        const color = btn.dataset.color;
        if (color !== 'all' && !allColors.has(color)) {
            btn.classList.add('epee-color-btn-empty');
            btn.classList.add('ecf-dot-empty');
        }
    });

    // Inject a reset button into each HSL card (in presets row if present, else in a standalone row)
    document.querySelectorAll('.hsl-item-card').forEach(card => {
        const subId = card.id.replace('hsl-card-', '');
        const btn = document.createElement('button');
        btn.className = 'hsl-preset-btn hsl-reset-btn';
        btn.textContent = '↺';
        btn.title = 'Réinitialiser la couleur';
        btn.onclick = () => resetHSLItem(subId);

        const presetsRow = card.querySelector('.hsl-presets');
        if (presetsRow) {
            presetsRow.appendChild(btn);
        } else {
            // Card has no presets row — create a minimal container for the button
            const row = document.createElement('div');
            row.className = 'hsl-presets';
            row.appendChild(btn);
            card.appendChild(row);
        }
    });
});

function applyHSLPreset(subId, h, s, l) {
    document.getElementById('hsl-h-' + subId).value = h;
    document.getElementById('hsl-s-' + subId).value = s;
    document.getElementById('hsl-l-' + subId).value = l;
    onHSLChange(subId);
}

function resetHSL(subId) {
    document.getElementById('hsl-h-' + subId).value = 0;
    document.getElementById('hsl-s-' + subId).value = 0;
    document.getElementById('hsl-l-' + subId).value = 50;
    delete customColors[subId];
    refreshHSLDisplay(subId);

    if (HSL_ARMOR_ITEMS.has(subId)) {
        const armorEl = document.getElementById('hsl-armor-prev-' + subId);
        if (armorEl) {
            armorEl.style.filter = '';
            armorEl.querySelectorAll('.armor-piece').forEach(p => { p.style.filter = ''; });
        }
    } else {
        const prevImg = document.getElementById('hsl-prev-' + subId);
        if (prevImg) prevImg.style.filter = 'none';
        const mainImg = document.getElementById('prev-' + subId);
        if (mainImg) mainImg.style.filter = 'none';
    }

    showToast((CATEGORY_LABELS[subId] || subId) + ' : couleur r\u00e9initialis\u00e9e');
}

function updatePaletteDot() {
    const fab = document.getElementById('fab-palette');
    const hasAny = HSL_ITEMS.some(id => {
        const d = customColors[id];
        return d && typeof d === 'object' && d.color && d.color !== '#ffffff';
    });
    fab.classList.toggle('has-colors', hasAny);
}

// ─── HSL ↔ Hex conversion ───
function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => {
        const k = (n + h / 30) % 12;
        const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
        return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
}

function applyColorFilter(element, hex, intensity = 100, subId = null) {
    if (!element) return;

    const isNeutral = !hex || hex.toLowerCase() === '#ffffff' ||
        (hex.toLowerCase() === '#808080' && intensity === 100);

    // ── Armor silhouette containers (.hsl-armor-preview or .armor-preview-box) ──
    // Apply the filter DIRECTLY to each .armor-piece child so it REPLACES the default
    // CSS filter (instead of stacking on top of it, which would cause double-filtering
    // and produce a barely-visible result at brightness ~30%).
    const pieces = element.querySelectorAll ? element.querySelectorAll('.armor-piece') : null;
    if (pieces && pieces.length > 0) {
        if (isNeutral) {
            pieces.forEach(p => { p.style.filter = ''; });
        } else {
            const rgb = hexToRgb(hex);
            if (rgb) {
                const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
                const hueRotation = (hsl.h * 360) - 38;
                const factor = intensity / 100;
                const saturation = 60 + (hsl.s * 350 * factor);
                const br = 0.85 + (hsl.l * 0.35);
                const filterStr = `grayscale(80%) sepia(100%) hue-rotate(${hueRotation}deg) saturate(${saturation}%) brightness(${br}) drop-shadow(0 2px 3px rgba(0,0,0,0.8))`;
                pieces.forEach(p => { p.style.filter = filterStr; });
            }
        }
        return;
    }

    if (isNeutral) {
        element.style.filter = 'none';
        // Restore original src if canvas was used
        if (element.tagName === 'IMG' && element.dataset.origSrc) {
            element.setAttribute('src', element.dataset.origSrc);
            delete element.dataset.origSrc;
        }
        return;
    }

    // Non-IMG (armor silhouette divs) or blocks requiring CSS normalisation → CSS filter
    if (element.tagName !== 'IMG' || _CSS_ONLY_SUBS.has(subId)) {
        _applyColorFilterCSS(element, hex, intensity, subId);
        return;
    }

    // ── Canvas-based pixel colorization (Paint.NET style) ──
    // Store the original src on first call so we always re-process from the unmodified image
    let origSrc = element.dataset.origSrc;
    if (!origSrc) {
        const cur = element.getAttribute('src');
        if (!cur || cur.startsWith('data:')) {
            // Can't recover original — fall back to CSS
            _applyColorFilterCSS(element, hex, intensity, subId);
            return;
        }
        element.dataset.origSrc = cur;
        origSrc = cur;
    }

    // Version counter: if the slider moves again before async completes, discard stale result
    const ver = (_filterVersion.get(element) || 0) + 1;
    _filterVersion.set(element, ver);

    const rgb = hexToRgb(hex);
    if (!rgb) return;
    const [targetH, targetS] = rgbToHsv(rgb.r, rgb.g, rgb.b);
    const factor = Math.min(intensity / 100, 2.5);

    _loadPixels(origSrc).then(cached => {
        if (_filterVersion.get(element) !== ver) return; // a newer call already took over
        if (!cached) { _applyColorFilterCSS(element, hex, intensity, subId); return; }

        const { pixels, width, height } = cached;
        const out = new Uint8ClampedArray(pixels); // work on a copy

        for (let i = 0; i < out.length; i += 4) {
            if (out[i + 3] < 10) continue; // transparent
            const [h, s, v] = rgbToHsv(out[i], out[i + 1], out[i + 2]);
            // Skip very dark pixels — outlines and dark handles stay untouched, exactly like Paint.NET
            if (v < 0.18) continue;
            const newS = Math.min(1, s + (targetS - s) * factor);
            const [nr, ng, nb] = hsvToRgb(targetH, newS, v);
            out[i] = nr; out[i + 1] = ng; out[i + 2] = nb;
        }

        const c = document.createElement('canvas');
        const ctx = c.getContext('2d');
        c.width = width; c.height = height;
        ctx.putImageData(new ImageData(out, width, height), 0, 0);
        element.style.filter = 'none';
        element.setAttribute('src', c.toDataURL('image/png'));
    });
}

function _applyColorFilterCSS(element, hex, intensity, subId) {
    const rgb = hexToRgb(hex);
    if (!rgb) return;
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);
    const hueRotation = (hsl.h * 360) - 38;
    const factor = intensity / 100;

    const isItem = ['epees', 'epees_diamant', 'epees_fer', 'epees_bois', 'epees_pierre', 'pioches', 'pommes', 'pommes_or', 'armures_cuir', 'armures_fer', 'armures_diamant', 'uhc_armures', 'uhc_armures_fer', 'uhc_armures_diamant'].includes(subId);

    if (isItem) {
        const saturation = 60 + (hsl.s * 350 * factor);
        const br = 0.85 + (hsl.l * 0.35);
        element.style.filter = `grayscale(80%) sepia(100%) hue-rotate(${hueRotation}deg) saturate(${saturation}%) brightness(${br})`;
    } else if (subId === 'obsidian') {
        const saturation = 100 + (hsl.s * 300 * factor);
        const finalBrightness = 0.5 + (hsl.l * 1.5);
        element.style.filter = `grayscale(100%) brightness(3.5) contrast(1.4) sepia(100%) hue-rotate(${hueRotation}deg) saturate(${saturation}%) brightness(${finalBrightness})`;
    } else {
        const saturation = 100 + (hsl.s * 100 * 3 * factor);
        const finalBrightness = 0.5 + (hsl.l * 1.5);
        element.style.filter = `grayscale(100%) brightness(0.6) contrast(1.4) sepia(100%) hue-rotate(${hueRotation}deg) saturate(${saturation}%) brightness(${finalBrightness})`;
    }
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

function rgbToHsl(r, g, b) {
    r /= 255, g /= 255, b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;
    if (max == min) { h = s = 0; }
    else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = (g - b) / d + (g < b ? 6 : 0); break;
            case g: h = (b - r) / d + 2; break;
            case b: h = (r - g) / d + 4; break;
        }
        h /= 6;
    }
    return { h, s, l };
}

// ─── HSV helpers (Paint.NET-style pixel colorization) ───
function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0, s = max === 0 ? 0 : d / max, v = max;
    if (d) {
        switch (max) {
            case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
            case g: h = ((b - r) / d + 2) / 6; break;
            case b: h = ((r - g) / d + 4) / 6; break;
        }
    }
    return [h, s, v];
}

function hsvToRgb(h, s, v) {
    const i = Math.floor(h * 6), f = h * 6 - i;
    const p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    const [r, g, b] = [
        [v,t,p], [q,v,p], [p,v,t], [p,q,v], [t,p,v], [v,p,q]
    ][i % 6];
    return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

// Cache original RGBA data per image URL (avoids re-loading on each slider move)
const _pixelCache = new Map();
const _filterVersion = new Map();

function _loadPixels(url) {
    return new Promise(resolve => {
        if (_pixelCache.has(url)) { resolve(_pixelCache.get(url)); return; }
        const img = new Image();
        img.onload = () => {
            const c = document.createElement('canvas');
            const ctx = c.getContext('2d');
            c.width = img.naturalWidth; c.height = img.naturalHeight;
            ctx.drawImage(img, 0, 0);
            try {
                const id = ctx.getImageData(0, 0, c.width, c.height);
                const entry = { pixels: new Uint8ClampedArray(id.data), width: c.width, height: c.height };
                _pixelCache.set(url, entry);
                resolve(entry);
            } catch (e) { resolve(null); }
        };
        img.onerror = () => resolve(null);
        img.src = url;
    });
}

// Subcategories that need CSS pre-normalisation (heavy grayscale/brightness lift)
const _CSS_ONLY_SUBS = new Set(['obsidian', 'sandstone', 'briques']);

function selectItem(id, file, element, path) {
    if (selection[id] === file) {
        delete selection[id];
        element.classList.remove('selected');
        _sfxDeselect();
        const preview = document.getElementById('prev-' + id);
        if (preview) {
            if (['armures', 'uhc_armures', 'armures_diamant', 'armures_fer'].includes(id)) {
                preview.innerHTML = ''; preview.style.display = 'none';
            } else if (id === 'hotbar') {
                preview.style.backgroundImage = 'none'; preview.style.display = 'none';
            } else {
                preview.style.display = 'none'; preview.src = '';
            }
        }
        return;
    }
    selection[id] = file;
    _sfxSelect();
    // Changing texture clears any saved color for this item
    delete customColors[id];
    localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));
    const parentGrid = element.parentElement;
    parentGrid.querySelectorAll('.item-card').forEach(el => el.classList.remove('selected'));
    element.classList.add('selected');
    const preview = document.getElementById('prev-' + id);
    if (preview) {
        if (['armures', 'uhc_armures', 'armures_diamant', 'armures_fer'].includes(id)) {
            preview.innerHTML = '';
            const prefix = (id === 'uhc_armures' || id.startsWith('armures_')) ? file : file.split('_')[0].replace('.png', '');
            if (prefix === '0') {
                preview.className = 'header-no-armor-svg';
                preview.innerHTML = '<svg viewBox=\"0 0 32 32\" fill=\"none\" width=\"18\" height=\"18\"><path d=\"M16 3C12 3 7 5 7 5v10c0 7 9 13 9 13s9-6 9-13V5S20 3 16 3z\" fill=\"rgba(255,70,70,0.08)\" stroke=\"#ff4444\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><line x1=\"8\" y1=\"27\" x2=\"24\" y2=\"5\" stroke=\"#ff4444\" stroke-width=\"1.8\" stroke-linecap=\"round\" opacity=\"0.7\"/></svg>';
            } else {
                preview.className = 'header-armor-number';
                preview.innerText = `#${prefix}`;
            }
            preview.style.display = 'flex';
        } else if (id === 'hotbar') {
            preview.style.backgroundImage = `url('/static/library/${path}/${file.replace('#', '%23')}')`;
            preview.style.display = 'block';
        } else if (element.getAttribute('data-preview-img')) {
            preview.setAttribute('src', element.getAttribute('data-preview-img'));
            delete preview.dataset.origSrc;
            preview.style.display = 'block';
        } else {
            const newSrc = `/static/library/${path}/${file.replace('#', '%23')}`;
            preview.setAttribute('src', newSrc);
            delete preview.dataset.origSrc; // new texture = new original
            preview.style.display = 'block';
        }
    }
    const prefix = file.split('_')[0].replace('.png', '');
    const label = CATEGORY_LABELS[id] || id;
    showToast(`${label} n°${prefix}`);
    if (preview) preview.setAttribute('data-name', `${label} n°${prefix}`);
}

const _gameMode = document.getElementById('p-mode')?.value || '';
let _epeeModeUHC = (_gameMode === 'bedwars') ? 'all' : 'diamant';

function setEpeeMode(mode, btn) {
    _epeeModeUHC = mode;
    document.querySelectorAll('.epee-mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
}

const _EPEE_BADGE_LABELS = { all: 'TOUTES', fer: 'FER', diamant: 'DIAMANT', bois: 'BOIS', pierre: 'PIERRE' };
const _EPEE_MODES_FOR_SUB = {
    epees_uhc:     ['all', 'bois', 'pierre', 'fer', 'diamant'],
    epees_bedwars: ['all', 'bois', 'pierre', 'fer', 'diamant'],
    epees:         ['all', 'bois', 'pierre', 'fer', 'diamant'],
};

let _activeEpeeDropdown = null;
let _activeEpeeDropdownCard = null;

function _closeEpeeDropdown() {
    if (_activeEpeeDropdown) {
        _activeEpeeDropdown.remove();
        _activeEpeeDropdown = null;
        _activeEpeeDropdownCard = null;
    }
}

function openEpeeTypePicker(event, card, file, path) {
    event.stopPropagation();
    // Toggle: click same card again closes it
    if (_activeEpeeDropdownCard === card) {
        _closeEpeeDropdown();
        return;
    }
    _closeEpeeDropdown();

    const sub = card.dataset.sub;
    const modes = _EPEE_MODES_FOR_SUB[sub] || [];

    const dropdown = document.createElement('div');
    dropdown.className = 'epee-badge-dropdown';

    modes.forEach(m => {
        const isActive = m === 'all'
            ? SWORD_TYPES.every(k => selection[k] === file)
            : selection['epees_' + m] === file;

        const opt = document.createElement('div');
        opt.className = 'epee-badge-dropdown-option' + (isActive ? ' active' : '');
        opt.dataset.mode = m;

        const dot = document.createElement('span');
        dot.className = 'epee-dropdown-dot epee-dropdown-dot-' + m;

        const label = document.createElement('span');
        label.textContent = _EPEE_BADGE_LABELS[m] || m.toUpperCase();

        const check = document.createElement('span');
        check.className = 'epee-dropdown-check';
        check.textContent = isActive ? '✓' : '';

        opt.appendChild(dot);
        opt.appendChild(label);
        opt.appendChild(check);

        opt.addEventListener('click', function (ev) {
            ev.stopPropagation();
            _closeEpeeDropdown();
            selectEpee(file, card, path, m);
        });

        dropdown.appendChild(opt);
    });

    // Position fixed relative to card (avoids overflow:hidden clipping)
    const rect = card.getBoundingClientRect();
    dropdown.style.top = (rect.top + 5) + 'px';
    dropdown.style.right = (window.innerWidth - rect.right + 5) + 'px';

    document.body.appendChild(dropdown);
    _activeEpeeDropdown = dropdown;
    _activeEpeeDropdownCard = card;
}

document.addEventListener('click', function (e) {
    _closeEpeeDropdown();
    const panel = document.getElementById('settings-panel');
    const btn   = document.getElementById('settings-btn');
    if (panel && !panel.contains(e.target) && !btn?.contains(e.target)) {
        _closeSettingsPanel();
    }
    if (_basePickerEl && !_basePickerEl.contains(e.target)) {
        _closeBasePicker();
    }
});
window.addEventListener('scroll', function () { _closeEpeeDropdown(); }, true);

// ─── Settings Panel ───────────────────────────────────────────────────────────

function _updateSettingsVisibility() {
    const mode = document.getElementById('current-mode-display')?.dataset.mode || '';
    document.querySelectorAll('[data-show-modes]').forEach(row => {
        const modes = row.dataset.showModes.split(' ');
        row.style.display = modes.includes(mode) ? '' : 'none';
    });
}

function toggleSettingsPanel(event, btn) {
    event.stopPropagation();
    const panel = document.getElementById('settings-panel');
    const isOpen = panel.classList.contains('open');
    if (isOpen) {
        _closeSettingsPanel();
        return;
    }
    _updateActiveSwatches();
    _updateSettingsVisibility();
    loadBackgroundPicker();
    const rect = btn.getBoundingClientRect();
    panel.style.top   = (rect.bottom + 8) + 'px';
    panel.style.right = (window.innerWidth - rect.right) + 'px';
    panel.classList.add('open');
    btn.classList.add('open');
    _loadBasePacks();
}

function _closeSettingsPanel() {
    document.getElementById('settings-panel')?.classList.remove('open');
    document.getElementById('settings-btn')?.classList.remove('open');
}

function setThemeColor(hex) {
    document.documentElement.style.setProperty('--accent', hex);
    localStorage.setItem('user_accent_color', hex);
    _updateActiveSwatches();
}

function _updateActiveSwatches() {
    const current = (localStorage.getItem('user_accent_color') || '#6748FE').toLowerCase();
    document.querySelectorAll('.settings-swatch[data-color]').forEach(s => {
        s.classList.toggle('active', s.dataset.color.toLowerCase() === current);
    });
}

function randomizePack() {
    // Reset without triggering clearSelection's toast
    selection = { overlays: [], sky: '' };
    document.querySelectorAll('.epee-tags-container').forEach(c => { c.innerHTML = ''; });
    document.querySelectorAll('.item-card').forEach(el => el.classList.remove('selected'));
    document.querySelectorAll('.multi-card').forEach(card => stopImageCycle(card));
    document.querySelectorAll('.header-mini-img').forEach(el => { el.style.display = 'none'; el.src = ''; el.style.filter = 'none'; });
    ['prev-armures', 'prev-uhc_armures', 'prev-armures_diamant', 'prev-armures_fer'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.innerHTML = ''; el.style.display = 'none'; }
    });
    updateOverlayPreviews();

    // Gather all selectable cards by sub-type
    const subCards = {};
    document.querySelectorAll('.item-card[data-sub]').forEach(card => {
        const sub = card.dataset.sub;
        if (sub === 'overlays') return;
        if (!subCards[sub]) subCards[sub] = [];
        subCards[sub].push(card);
    });

    const pick = arr => arr[Math.floor(Math.random() * arr.length)];

    for (const [sub, cards] of Object.entries(subCards)) {
        if (!cards.length) continue;
        if (['epees_bedwars', 'epees_uhc', 'epees'].includes(sub)) {
            ['bois', 'pierre', 'fer', 'diamant'].forEach(mode => {
                const c = pick(cards);
                selectEpee(c.dataset.file, c, c.dataset.path, mode);
            });
        } else {
            const card = pick(cards);
            const val  = 'folder' in card.dataset ? card.dataset.folder : card.dataset.file;
            selectItem(sub, val, card, card.dataset.path);
        }
    }

    _closeSettingsPanel();
    _playTone(660, 0.1, 'triangle', 0.18);
    showToast('Pack aléatoire généré !');
}

// ─── Settings functions ────────────────────────────────────────────────────────

function _modeDefaultVersion() {
    const mode = document.getElementById('current-mode-display')?.dataset.mode || '';
    return mode === 'rush' ? '1.9' : '1.8';
}

function initSettings() {
    // Pack version — saved preference or mode default
    const v = localStorage.getItem('pack_version') || _modeDefaultVersion();
    document.querySelectorAll('.settings-version-pill').forEach(p =>
        p.classList.toggle('active', p.dataset.v === v));

    // Animations (on by default)
    const noAnim = localStorage.getItem('animations_disabled') === 'true';
    document.body.classList.toggle('no-animations', noAnim);
    document.getElementById('toggle-animations')?.classList.toggle('on', !noAnim);

    // Display mode
    const dm = localStorage.getItem('display_mode') || 'grid';
    document.body.classList.toggle('list-view', dm === 'list');
    document.querySelectorAll('.settings-display-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.mode === dm));

    // Sounds (off by default)
    document.getElementById('toggle-sounds')?.classList.toggle('on',
        localStorage.getItem('sounds_enabled') === 'true');

    // Background
    const bgFile = localStorage.getItem('background_file');
    if (bgFile) applyBackground(bgFile);

    // Preview material (diamond by default)
    const mat = localStorage.getItem('preview_material') || 'diamant';
    document.querySelectorAll('[data-mat]').forEach(p =>
        p.classList.toggle('active', p.dataset.mat === mat));

    // Wool color (blue by default)
    const wool = localStorage.getItem('wool_color') || 'bleu';
    document.querySelectorAll('[data-wool]').forEach(b =>
        b.classList.toggle('active', b.dataset.wool === wool));

    applyMaterialPreference();

    // Armor 3D (on by default)
    document.getElementById('toggle-armor3d')?.classList.toggle('on',
        localStorage.getItem('armor3d_disabled') !== 'true');

    // Overlays/Skys previews (on by default)
    document.getElementById('toggle-previews')?.classList.toggle('on',
        localStorage.getItem('previews_disabled') !== 'true');

    // Base pack
    const savedBase = localStorage.getItem('base_pack') || '';
    const baseInput = document.getElementById('p-base');
    if (baseInput && savedBase) baseInput.value = savedBase;

    _updateUploadedPackUI();
}

// ─── Base pack custom picker ──────────────────────────────────────────────────

let _basePacks = [];
let _basePickerEl = null;
let _basePreviewEl = null;

function _stripMcCodes(str) {
    return str.replace(/§[0-9a-fk-or]/gi, '');
}

async function _loadBasePacks() {
    try {
        _basePacks = await fetch('/api/base-packs').then(r => r.json());
    } catch {}
    _updateBasePackTrigger();
}

// ─── Pack upload ──────────────────────────────────────────────────────────────

function _updateUploadedPackUI() {
    const uploadUuid = localStorage.getItem('uploaded_pack_uuid');
    const uploadName = localStorage.getItem('uploaded_pack_name') || 'Pack importé';

    // Panneau settings
    const currentEl = document.getElementById('settings-upload-current');
    const btnLabel  = document.getElementById('settings-upload-btn-label');
    const nameEl    = document.getElementById('settings-upload-name');
    const iconEl    = document.getElementById('settings-upload-icon-img');

    if (currentEl) {
        if (uploadUuid) {
            if (nameEl) nameEl.textContent = uploadName;
            if (iconEl) { iconEl.src = `/api/upload-icon/${uploadUuid}`; iconEl.onerror = () => { iconEl.style.display = 'none'; }; }
            currentEl.style.display = 'flex';
            if (btnLabel) btnLabel.textContent = 'Remplacer le pack';
        } else {
            currentEl.style.display = 'none';
            if (btnLabel) btnLabel.textContent = 'Importer un pack (.zip)';
        }
    }

    // Bannière header
    const banner     = document.getElementById('uploaded-pack-banner');
    const bannerName = document.getElementById('banner-pack-name');
    const bannerIcon = document.getElementById('banner-pack-icon');

    if (banner) {
        if (uploadUuid) {
            if (bannerName) bannerName.textContent = uploadName;
            if (bannerIcon) { bannerIcon.src = `/api/upload-icon/${uploadUuid}`; bannerIcon.style.display = ''; }
            banner.style.display = 'flex';
        } else {
            banner.style.display = 'none';
        }
    }
}

async function handlePackUpload(input) {
    const file = input.files && input.files[0];
    if (!file) return;

    const btnLabel = document.getElementById('settings-upload-btn-label');
    if (btnLabel) btnLabel.textContent = 'Envoi en cours…';

    const formData = new FormData();
    formData.append('pack_zip', file);

    try {
        const res  = await fetch('/api/upload-pack', { method: 'POST', body: formData });
        const data = await res.json();

        if (!res.ok || data.error) {
            showToast('Erreur : ' + (data.error || "Échec de l'upload"));
            _updateUploadedPackUI();
            return;
        }

        const packName = data.name || file.name.replace('.zip', '');
        localStorage.setItem('uploaded_pack_uuid', data.uuid);
        localStorage.setItem('uploaded_pack_name', packName);
        localStorage.setItem('uploaded_pack_desc', data.description || '');
        localStorage.setItem('uploaded_pack_has_icon', data.has_icon ? '1' : '');
        localStorage.setItem('base_pack', 'upload:' + data.uuid);
        const baseInput = document.getElementById('p-base');
        if (baseInput) baseInput.value = 'upload:' + data.uuid;

        _updateUploadedPackUI();
        _updateBasePackTrigger();
        showToast('Pack importé : ' + packName);
    } catch {
        showToast("Erreur réseau lors de l'upload.");
        _updateUploadedPackUI();
    }

    input.value = '';
}

function removeUploadedPack() {
    localStorage.removeItem('uploaded_pack_uuid');
    localStorage.removeItem('uploaded_pack_name');
    localStorage.removeItem('uploaded_pack_desc');
    localStorage.removeItem('uploaded_pack_has_icon');
    localStorage.removeItem('base_pack');
    openModal._lastPrefillUuid = null;
    const baseInput = document.getElementById('p-base');
    if (baseInput) baseInput.value = '';
    _updateUploadedPackUI();
    _updateBasePackTrigger();
    showToast('Pack retiré');
}

function _updateBasePackTrigger() {
    const current = localStorage.getItem('base_pack') || '';
    const nameEl  = document.getElementById('base-trigger-name');
    const iconEl  = document.getElementById('base-trigger-icon');
    if (!nameEl || !iconEl) return;

    if (!current) {
        nameEl.textContent = 'Packmaker';
        iconEl.innerHTML   = '<img src="/static/site/favicon.png" alt="">';
        return;
    }

    if (current.startsWith('upload:')) {
        const uploadUuid = current.slice(7);
        nameEl.textContent = localStorage.getItem('uploaded_pack_name') || 'Pack importé';
        iconEl.innerHTML = `<img src="/api/upload-icon/${encodeURIComponent(uploadUuid)}" alt="" onerror="this.style.display='none'">`;
        return;
    }

    nameEl.textContent = _stripMcCodes(current);
    const pack = _basePacks.find(p => p.slug === current);
    if (pack?.has_icon) {
        iconEl.innerHTML = `<img src="/library_icon/${encodeURIComponent(current)}" alt="">`;
    } else {
        iconEl.innerHTML = '';
    }
}

function toggleBasePicker(event, btn) {
    event.stopPropagation();
    if (_basePickerEl) { _closeBasePicker(); return; }

    const picker = document.createElement('div');
    picker.className = 'base-pack-picker';
    picker.addEventListener('click', e => e.stopPropagation());

    // Search input
    const search = document.createElement('input');
    search.type = 'text';
    search.className = 'base-pack-search';
    search.placeholder = 'Rechercher...';
    search.addEventListener('input', () => _filterBasePackOptions(search.value));
    picker.appendChild(search);

    // List container
    const list = document.createElement('div');
    list.className = 'base-pack-list';
    picker.appendChild(list);

    const current = localStorage.getItem('base_pack') || '';
    const allPacks = [{ slug: '', has_icon: false, has_screenshot: false }, ..._basePacks];

    allPacks.forEach(pack => {
        const opt = _buildBasePackOption(pack, current);
        list.appendChild(opt);
    });

    // Position: to the left of the settings panel
    const rect = btn.getBoundingClientRect();
    const panelEl = document.getElementById('settings-panel');
    const panelRect = panelEl ? panelEl.getBoundingClientRect() : rect;
    picker.style.top   = panelRect.top + 'px';
    picker.style.right = (window.innerWidth - panelRect.left + 8) + 'px';

    document.body.appendChild(picker);
    _basePickerEl = picker;
    btn.classList.add('open');

    setTimeout(() => search.focus(), 50);
}

function _buildBasePackOption(pack, current) {
    const isNone   = !pack.slug;
    const isActive = pack.slug === current;
    const label    = isNone ? 'Packmaker' : _stripMcCodes(pack.slug);

    const opt = document.createElement('div');
    opt.className = 'base-pack-option' + (isActive ? ' active' : '');
    opt.dataset.label = label.toLowerCase();

    const iconEl = document.createElement('div');
    iconEl.className = 'base-pack-option-icon';
    if (isNone) {
        iconEl.innerHTML = '<img src="/static/site/favicon.png" alt="">';
    } else if (pack.has_icon) {
        iconEl.innerHTML = `<img src="/library_icon/${encodeURIComponent(pack.slug)}" alt="" loading="lazy">`;
    }

    const nameEl = document.createElement('span');
    nameEl.className = 'base-pack-option-name';
    nameEl.textContent = label;

    const checkEl = document.createElement('span');
    checkEl.className = 'base-pack-option-check';
    checkEl.textContent = isActive ? '✓' : '';

    opt.appendChild(iconEl);
    opt.appendChild(nameEl);
    opt.appendChild(checkEl);

    if (!isNone && pack.has_screenshot) {
        opt.addEventListener('mouseenter', () => _showBasePreview(opt, pack.slug));
        opt.addEventListener('mouseleave', _hideBasePreview);
    }

    opt.addEventListener('click', () => {
        setBasePack(pack.slug);
        _closeBasePicker();
    });

    return opt;
}

function _filterBasePackOptions(query) {
    if (!_basePickerEl) return;
    const q = query.toLowerCase();
    _basePickerEl.querySelectorAll('.base-pack-option').forEach(opt => {
        opt.style.display = (!q || opt.dataset.label.includes(q)) ? '' : 'none';
    });
}

function _closeBasePicker() {
    if (_basePickerEl) { _basePickerEl.remove(); _basePickerEl = null; }
    _hideBasePreview();
    document.getElementById('settings-base-trigger')?.classList.remove('open');
}

function _showBasePreview(optEl, slug) {
    _hideBasePreview();
    const tooltip = document.createElement('div');
    tooltip.className = 'base-pack-preview-tooltip';
    tooltip.innerHTML = `<img src="/library_screenshot/${encodeURIComponent(slug)}" alt="" loading="lazy">`;

    const rect = optEl.getBoundingClientRect();
    tooltip.style.right = (window.innerWidth - rect.left + 8) + 'px';
    tooltip.style.top   = Math.max(8, rect.top - 20) + 'px';

    document.body.appendChild(tooltip);
    _basePreviewEl = tooltip;
}

function _hideBasePreview() {
    if (_basePreviewEl) { _basePreviewEl.remove(); _basePreviewEl = null; }
}

function setPackVersion(v) {
    localStorage.setItem('pack_version', v);
    document.querySelectorAll('.settings-version-pill').forEach(p =>
        p.classList.toggle('active', p.dataset.v === v));
}

function setBasePack(value) {
    localStorage.setItem('base_pack', value);
    const input = document.getElementById('p-base');
    if (input) input.value = value;
    _updateBasePackTrigger();
}

function setDisplayMode(mode) {
    localStorage.setItem('display_mode', mode);
    document.body.classList.toggle('list-view', mode === 'list');
    document.querySelectorAll('.settings-display-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.mode === mode));
}

function toggleAnimations() {
    const disabled = localStorage.getItem('animations_disabled') === 'true';
    const next = !disabled;
    localStorage.setItem('animations_disabled', next ? 'true' : 'false');
    document.body.classList.toggle('no-animations', next);
    document.getElementById('toggle-animations')?.classList.toggle('on', !next);
}

function toggleSounds() {
    const on = localStorage.getItem('sounds_enabled') === 'true';
    const next = !on;
    localStorage.setItem('sounds_enabled', next ? 'true' : 'false');
    document.getElementById('toggle-sounds')?.classList.toggle('on', next);
    if (next) _playTone(880, 0.07);
}

function toggleArmor3d() {
    const next = localStorage.getItem('armor3d_disabled') === 'true';
    localStorage.setItem('armor3d_disabled', next ? 'false' : 'true');
    document.getElementById('toggle-armor3d')?.classList.toggle('on', next);
}

function togglePreviews() {
    const next = localStorage.getItem('previews_disabled') === 'true';
    localStorage.setItem('previews_disabled', next ? 'false' : 'true');
    document.getElementById('toggle-previews')?.classList.toggle('on', next);
}

function resetSession() {
    ['user_accent_color', 'pack_version', 'animations_disabled', 'display_mode',
     'sounds_enabled', 'base_pack', 'custom_texture_colors',
     'armor3d_disabled', 'previews_disabled', 'preview_material', 'wool_color',
     'background_file'].forEach(k => localStorage.removeItem(k));

    document.documentElement.style.setProperty('--accent', '#6748FE');
    document.body.classList.remove('no-animations', 'list-view');
    applyBackground('background.webp');

    document.getElementById('toggle-animations')?.classList.add('on');
    document.getElementById('toggle-sounds')?.classList.remove('on');
    const defV = _modeDefaultVersion();
    document.querySelectorAll('.settings-version-pill').forEach(p =>
        p.classList.toggle('active', p.dataset.v === defV));
    document.querySelectorAll('.settings-display-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.mode === 'grid'));
    _updateActiveSwatches();

    const baseInput = document.getElementById('p-base');
    if (baseInput) baseInput.value = '';
    _closeBasePicker();
    _updateBasePackTrigger();

    _closeSettingsPanel();
    clearSelection();
}

function _clearEpeeKey(key, mode) {
    if (!selection[key]) return;
    const f = selection[key];
    document.querySelectorAll('[data-sub="epees_uhc"],[data-sub="epees_bedwars"],[data-sub="epees"]').forEach(card => {
        if (card.dataset.file === f) {
            const b = card.querySelector('.epee-tag-' + mode);
            if (b) b.remove();
            _updateEpeeCardState(card);
        }
    });
    delete selection[key];
    const hp = document.getElementById('prev-' + key);
    if (hp) hp.src = '';
}

function selectEpee(file, element, path, forcedMode) {
    const mode = forcedMode !== undefined ? forcedMode : _epeeModeUHC;
    const allCards = '[data-sub="epees_uhc"],[data-sub="epees_bedwars"],[data-sub="epees"]';

    if (mode === 'all') {
        // TOUTES : même texture pour les 4 types individuels
        const alreadyAll = SWORD_TYPES.every(k => selection[k] === file);
        if (alreadyAll) {
            SWORD_TYPES.forEach(k => { delete selection[k]; });
            const badge = element.querySelector('.epee-tag-all');
            if (badge) badge.remove();
            _updateEpeeCardState(element);
            SWORD_TYPES.forEach(k => { const hp = document.getElementById('prev-' + k); if (hp) hp.src = ''; });
            _sfxDeselect();
            return;
        }
        // Nettoyer les badges de l'ancienne carte sélectionnée
        const oldFile = SWORD_TYPES.reduce((f, k) => f || selection[k], null);
        if (oldFile && oldFile !== file) {
            document.querySelectorAll(allCards).forEach(card => {
                if (card.dataset.file === oldFile) { card.querySelectorAll('.epee-type-badge').forEach(b => b.remove()); _updateEpeeCardState(card); }
            });
        }
        SWORD_TYPES.forEach(k => {
            selection[k] = file;
            delete customColors[k];
            const hp = document.getElementById('prev-' + k);
            if (hp) { hp.setAttribute('src', `/static/library/${path}/${file.replace('#', '%23')}`); delete hp.dataset.origSrc; }
        });
        localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));
        _sfxSelect();
        const container = element.querySelector('.epee-tags-container');
        if (container) {
            container.querySelectorAll('.epee-type-badge').forEach(b => b.remove());
            const badge = document.createElement('div');
            badge.className = 'epee-type-badge epee-tag-all epee-all-badge';
            badge.textContent = 'TOUTES';
            container.appendChild(badge);
        }
        _updateEpeeCardState(element);
        document.querySelectorAll(allCards).forEach(c => { if (c !== element) c.classList.remove('selected'); });
        const prefix = file.split('_')[0].replace('.png', '');
        showToast(`Épée n°${prefix} (toutes)`);
        return;
    }

    // Mode individuel (bois / pierre / fer / diamant)
    const key = 'epees_' + mode;

    // Deselect if same file already assigned to this mode
    if (selection[key] === file) {
        delete selection[key];
        _sfxDeselect();
        const badge = element.querySelector('.epee-tag-' + mode);
        if (badge) badge.remove();
        _updateEpeeCardState(element);
        const hp = document.getElementById('prev-' + key);
        if (hp) hp.src = '';
        return;
    }

    // Supprimer le badge TOUTES si présent (sélection individuelle remplace toutes)
    if (SWORD_TYPES.some(k => selection[k])) {
        const allFile = selection[key] || SWORD_TYPES.reduce((f, k) => f || selection[k], null);
        if (allFile) {
            document.querySelectorAll(allCards).forEach(card => {
                if (card.dataset.file === allFile) {
                    const b = card.querySelector('.epee-tag-all');
                    if (b) b.remove();
                }
            });
        }
    }

    // Remove badge from previous card with same key
    if (selection[key]) {
        const prevFile = selection[key];
        document.querySelectorAll(allCards).forEach(card => {
            if (card.dataset.file === prevFile) {
                const badge = card.querySelector('.epee-tag-' + mode);
                if (badge) badge.remove();
                _updateEpeeCardState(card);
            }
        });
    }

    selection[key] = file;
    delete customColors[key];
    localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));
    _sfxSelect();

    const container = element.querySelector('.epee-tags-container');
    if (container) {
        const badge = document.createElement('div');
        badge.className = 'epee-type-badge epee-tag-' + mode + ' epee-' + mode + '-badge';
        badge.textContent = _EPEE_BADGE_LABELS[mode] || mode.toUpperCase();
        container.appendChild(badge);
    }
    _updateEpeeCardState(element);

    const hiddenPrev = document.getElementById('prev-' + key);
    if (hiddenPrev) {
        hiddenPrev.setAttribute('src', `/static/library/${path}/${file.replace('#', '%23')}`);
        delete hiddenPrev.dataset.origSrc;
    }

    const prefix = file.split('_')[0].replace('.png', '');
    showToast(`Épée ${_EPEE_BADGE_LABELS[mode]} n°${prefix}`);
}

function _updateEpeeCardState(card) {
    const container = card.querySelector('.epee-tags-container');
    if (container && container.children.length > 0) {
        card.classList.add('selected');
    } else {
        card.classList.remove('selected');
    }
}


function toggleOverlay(overlayName, element) {
    const index = selection['overlays'].indexOf(overlayName);
    if (index > -1) {
        selection['overlays'].splice(index, 1);
        element.classList.remove('selected');
    } else {
        selection['overlays'].push(overlayName);
        element.classList.add('selected');
        if (overlayName === 'blue_overlay') {
            showToast('\u26a0\ufe0f Blue Overlay activ\u00e9 \u2014 remplace les blocs et le sky s\u00e9lectionn\u00e9s', true);
        } else {
            showToast(`Overlay : ${overlayName.replace(/_/g, ' ')}`);
        }
    }
    updateOverlayPreviews();
}

function updateOverlayPreviews() {
    const container = document.getElementById('overlay-previews-container');
    if (!container) return;
    container.innerHTML = '';
    selection['overlays'].forEach(name => {
        const card = document.querySelector(`.overlay-card[onclick*="'${name}'"]`);
        if (card) {
            const svg = card.querySelector('.overlay-svg');
            if (svg) {
                const cloned = svg.cloneNode(true);
                cloned.setAttribute('class', 'header-overlay-icon');
                cloned.style.width = '24px';
                cloned.style.height = '24px';
                cloned.setAttribute('data-name', name.replace(/_/g, ' ').toUpperCase());
                container.appendChild(cloned);
            }
        }
    });
    container.style.display = selection['overlays'].length > 0 ? 'flex' : 'none';
}

function showToast(message, isWarning = false) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = 'toast' + (isWarning ? ' toast-warning' : '');
    const dotColor = isWarning ? '#f0a500' : 'var(--accent)';
    toast.innerHTML = `<div style="background:${dotColor};width:8px;height:8px;border-radius:50%;flex-shrink:0;"></div><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}

function selectSky(name, element) {
    document.querySelectorAll('.sky-card').forEach(el => el.classList.remove('selected'));
    if (selection['sky'] === name) {
        selection['sky'] = '';
        element.classList.remove('selected');
        showToast('Sky d\u00e9s\u00e9lectionn\u00e9');
    } else {
        selection['sky'] = name;
        element.classList.add('selected');
        showToast(`Sky : ${name.replace(/_/g, ' ')}`);
    }
}

let _skyHideTimer = null;
function showSkyPreview(videoUrl, cardEl) {
    if (localStorage.getItem('previews_disabled') === 'true') return;
    if (_skyHideTimer) { clearTimeout(_skyHideTimer); _skyHideTimer = null; }
    const video = document.getElementById('sky-preview-video');
    if (!video) return;
    video.src = videoUrl;
    video.load();
    video.play().catch(() => { });
    const rect = cardEl.getBoundingClientRect();
    const gap = 20;
    video.style.bottom = (window.innerHeight - rect.top + gap) + 'px';
    video.style.top = 'auto';
    video.classList.add('visible');
}

function hideSkyPreview() {
    const video = document.getElementById('sky-preview-video');
    if (!video) return;
    video.classList.remove('visible');
    _skyHideTimer = setTimeout(() => {
        video.pause(); video.src = ''; _skyHideTimer = null;
    }, 300);
}

let _overlayHideTimer = null;
function showOverlayPreview(videoUrl, cardEl) {
    if (localStorage.getItem('previews_disabled') === 'true') return;
    if (_overlayHideTimer) { clearTimeout(_overlayHideTimer); _overlayHideTimer = null; }
    const video = document.getElementById('overlay-preview-video');
    if (!video) return;
    video.src = videoUrl;
    video.load();
    video.play().catch(() => { });
    const rect = cardEl.getBoundingClientRect();
    const gap = 20;
    video.style.bottom = (window.innerHeight - rect.top + gap) + 'px';
    video.style.top = 'auto';
    video.classList.add('visible');
}

function hideOverlayPreview() {
    const video = document.getElementById('overlay-preview-video');
    if (!video) return;
    video.classList.remove('visible');
    _overlayHideTimer = setTimeout(() => {
        video.pause(); video.src = ''; _overlayHideTimer = null;
    }, 300);
}

function clearSelection() {
    selection = { 'overlays': [], 'sky': '' };
    customColors = {};
    localStorage.removeItem('custom_texture_colors');
    const currentMode = document.getElementById('p-mode')?.value || '';
    if (currentMode) localStorage.removeItem('last_pack_code_' + currentMode);
    document.querySelectorAll('.epee-tags-container').forEach(c => { c.innerHTML = ''; });
    document.querySelectorAll('.item-card').forEach(el => el.classList.remove('selected'));
    document.querySelectorAll('.multi-card').forEach(card => stopImageCycle(card));
    document.querySelectorAll('.header-mini-img').forEach(el => { el.style.display = 'none'; el.src = ''; el.style.filter = 'none'; });
    ['prev-armures', 'prev-uhc_armures', 'prev-armures_diamant', 'prev-armures_fer'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.innerHTML = ''; el.style.display = 'none'; }
    });
    updateOverlayPreviews();
    updatePaletteDot();
    document.querySelectorAll('.master-content').forEach(el => { el.style.display = 'none'; });
    document.querySelectorAll('.master-arrow').forEach(el => { el.style.transform = 'rotate(180deg)'; });
    // Reset break selection
    document.querySelectorAll('.break-card').forEach(el => el.classList.remove('selected'));
    delete selection['break'];
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('R\u00e9initialisation termin\u00e9e');
}

// ── Break animation selection ─────────────────────────────────────────────
function selectBreakPack(folder) {
    const prev = selection['break'];
    if (prev === folder) {
        delete selection['break'];
        const prevCard = document.getElementById('break-card-' + folder);
        if (prevCard) prevCard.classList.remove('selected');
        showToast('Break animation désélectionné');
        return;
    }
    if (prev) {
        const prevCard = document.getElementById('break-card-' + prev);
        if (prevCard) prevCard.classList.remove('selected');
    }
    selection['break'] = folder;
    const card = document.getElementById('break-card-' + folder);
    if (card) card.classList.add('selected');
    showToast('Break animation n°' + folder + ' sélectionné');
}

let _breakHideTimer = null;
function showBreakPreview(videoUrl, cardEl) {
    if (_breakHideTimer) { clearTimeout(_breakHideTimer); _breakHideTimer = null; }
    const video = document.getElementById('break-preview-video');
    if (!video) return;
    video.src = videoUrl;
    video.load();
    video.play().catch(() => {});
    const rect = cardEl.getBoundingClientRect();
    const gap = 20;
    video.style.bottom = (window.innerHeight - rect.top + gap) + 'px';
    video.style.top = 'auto';
    video.classList.add('visible');
}

function hideBreakPreview() {
    const video = document.getElementById('break-preview-video');
    if (!video) return;
    video.classList.remove('visible');
    _breakHideTimer = setTimeout(() => {
        video.pause(); video.src = ''; _breakHideTimer = null;
    }, 300);
}

function openModal() {
    document.getElementById('modal').style.display = 'flex';
    document.getElementById('modal-step-1').style.display = 'block';
    const step2 = document.getElementById('modal-step-2');
    if (step2) step2.style.display = 'none';

    const currentMode = document.getElementById('p-mode')?.value;
    document.querySelectorAll('.pack-tag-pill').forEach(p => {
        p.classList.toggle('active', p.dataset.tag === currentMode);
    });

    const uploadUuid    = localStorage.getItem('uploaded_pack_uuid');
    const uploadName    = localStorage.getItem('uploaded_pack_name');
    const uploadDesc    = localStorage.getItem('uploaded_pack_desc');
    const uploadHasIcon = localStorage.getItem('uploaded_pack_has_icon');
    if (!uploadUuid) return;

    const nameInput   = document.getElementById('p-name');
    const descInput   = document.getElementById('p-desc');
    const iconInput   = document.getElementById('p-icon');
    const preview     = document.getElementById('p-icon-preview');
    const placeholder = document.getElementById('p-icon-placeholder');

    // Si le pack a changé depuis le dernier pré-remplissage, on force la mise à jour
    const lastUuid = openModal._lastPrefillUuid;
    const isNewPack = uploadUuid !== lastUuid;
    openModal._lastPrefillUuid = uploadUuid;

    if (nameInput && (isNewPack || !nameInput.value))
        nameInput.value = uploadName || '';
    if (descInput && (isNewPack || !descInput.value))
        descInput.value = uploadDesc || '';

    // Afficher l'icône du pack si aucun fichier n'a été choisi manuellement
    if (uploadHasIcon && iconInput && !iconInput.files?.length && preview && placeholder) {
        preview.src = `/api/upload-icon/${uploadUuid}`;
        preview.style.display = 'block';
        placeholder.style.display = 'none';
        preview.onerror = () => {
            preview.style.display = 'none';
            placeholder.style.display = 'flex';
        };
    }
}

function closeModal() {
    document.getElementById('modal').style.display = 'none';
    const preview = document.getElementById('p-icon-preview');
    const placeholder = document.getElementById('p-icon-placeholder');
    if (preview) { preview.style.display = 'none'; preview.src = ''; }
    if (placeholder) placeholder.style.display = 'flex';
    const input = document.getElementById('p-icon');
    if (input) input.value = '';
    document.getElementById('modal-step-1').style.display = 'block';
    const step2 = document.getElementById('modal-step-2');
    if (step2) step2.style.display = 'none';
}

function showRecapStep() {
    const packName = document.getElementById('p-name').value || 'CustomPack';
    const packDesc = document.getElementById('p-desc').value || 'Pack Custom';
    document.getElementById('recap-name').innerText = packName;
    document.getElementById('recap-desc').innerHTML = mcRenderDesc(packDesc);
    const previewEl = document.getElementById('p-icon-preview');
    const manualIcon = previewEl?.style.display === 'block' && document.getElementById('p-icon')?.files?.length > 0;
    const uploadedUuid = localStorage.getItem('uploaded_pack_uuid');
    const uploadedHasIcon = localStorage.getItem('uploaded_pack_has_icon');

    let iconSrc = null;
    if (manualIcon && previewEl.src) {
        iconSrc = previewEl.src;
    } else if (uploadedUuid && uploadedHasIcon) {
        iconSrc = `/api/upload-icon/${uploadedUuid}`;
    }

    if (iconSrc) {
        document.getElementById('recap-icon').src = iconSrc;
        document.getElementById('recap-icon').style.display = 'block';
        document.getElementById('recap-icon-placeholder').style.display = 'none';
    } else {
        document.getElementById('recap-icon').style.display = 'none';
        document.getElementById('recap-icon-placeholder').style.display = 'flex';
    }
    const grid = document.getElementById('recap-grid');
    grid.innerHTML = '';
    const overlaysGrid = document.getElementById('recap-overlays-grid');
    if (overlaysGrid) overlaysGrid.innerHTML = '';
    let itemsCount = 0;
    let overlaysCount = 0;

    // ── Helper : crée une boîte recap avec une image ──────────────────────────
    const _recapImg = (src, name) => {
        const box = document.createElement('div');
        box.className = 'recap-item-box';
        box.setAttribute('data-name', name);
        const img = document.createElement('img');
        img.src = src;
        img.style.cssText = 'width:24px;height:24px;object-fit:cover;image-rendering:pixelated;display:block;';
        box.appendChild(img);
        return box;
    };
    // ── Helper : crée une boîte recap avec un badge texte (style armor #N) ───
    const _recapBadge = (label, name) => {
        const box = document.createElement('div');
        box.className = 'recap-item-box';
        box.setAttribute('data-name', name);
        const badge = document.createElement('div');
        badge.className = 'header-armor-number';
        badge.style.cssText = 'font-size:8px;min-width:22px;padding:2px 4px;';
        badge.textContent = label;
        box.appendChild(badge);
        return box;
    };

    // 1. Textures standard : collectées via les previews visibles dans les headers
    document.querySelectorAll('.header-mini-img').forEach(icon => {
        if (icon.style.display === 'none' || !icon.src) return;
        const box = document.createElement('div');
        box.className = 'recap-item-box';
        box.setAttribute('data-name', icon.getAttribute('data-name') || 'Item');
        const cloned = icon.cloneNode(true);
        cloned.style.cssText = 'display:block;margin:0;border:none;background:transparent;width:24px;height:24px;';
        box.appendChild(cloned);
        grid.appendChild(box);
        itemsCount++;
    });

    // 2. Armures : badge #N lu directement depuis selection (plus fiable que le DOM)
    ['armures', 'uhc_armures', 'armures_fer', 'armures_diamant', 'armures_cuir'].forEach(id => {
        const val = selection[id];
        if (!val) return;
        const prefix = String(val).split('_')[0].replace('.png', '');
        if (prefix === '0') return; // no-armor volontairement sélectionné
        const name = (CATEGORY_LABELS[id] || id) + ' #' + prefix;
        grid.appendChild(_recapBadge('#' + prefix, name));
        itemsCount++;
    });

    // 3. Sky sélectionné → Effets & Overlays
    if (selection.sky && overlaysGrid) {
        const num = selection.sky.replace('sky_', '');
        overlaysGrid.appendChild(_recapBadge('Sky #' + num, 'Sky n°' + num));
        overlaysCount++;
    }

    // 4. Break animation sélectionnée → Effets & Overlays
    if (selection.break && overlaysGrid) {
        overlaysGrid.appendChild(_recapImg(
            `/static/library/break/${selection.break}/destroy_stage_5.png`,
            'Break n°' + selection.break
        ));
        overlaysCount++;
    }

    // 5. Overlays
    const overlayIcons = document.querySelectorAll('.header-overlay-icon');
    overlayIcons.forEach(icon => {
        if (icon.style.display !== 'none' || icon.tagName === 'SVG') {
            const box = document.createElement('div');
            box.className = 'recap-item-box';
            box.setAttribute('data-name', icon.getAttribute('data-name') || 'Overlay');
            const cloned = icon.cloneNode(true);
            cloned.style.display = 'flex';
            cloned.style.width = '24px';
            cloned.style.height = '24px';
            cloned.style.margin = '0';
            box.appendChild(cloned);
            if (overlaysGrid) overlaysGrid.appendChild(box);
            overlaysCount++;
        }
    });

    if (overlaysGrid) {
        if (overlaysCount > 0) {
            document.getElementById('recap-overlays-title').style.display = 'block';
            overlaysGrid.style.display = 'flex';
        } else {
            document.getElementById('recap-overlays-title').style.display = 'none';
            overlaysGrid.style.display = 'none';
        }
    }
    if (itemsCount === 0) { grid.innerHTML = '<div class="recap-empty">Aucun \u00e9l\u00e9ment s\u00e9lectionn\u00e9</div>'; }
    document.getElementById('modal-step-1').style.display = 'none';
    document.getElementById('modal-step-2').style.display = 'block';
}

function hideRecapStep() {
    document.getElementById('modal-step-2').style.display = 'none';
    document.getElementById('modal-step-1').style.display = 'block';
}

function previewPackIcon(input) {
    if (input.files && input.files[0]) {
        const file = input.files[0];
        if (!file.type.startsWith('image/')) {
            showToast('\u26a0\ufe0f Image invalide');
            input.value = '';
            return;
        }
        const reader = new FileReader();
        reader.onload = function (e) {
            const preview = document.getElementById('p-icon-preview');
            const placeholder = document.getElementById('p-icon-placeholder');
            preview.src = e.target.result;
            preview.style.display = 'block';
            placeholder.style.display = 'none';
        };
        reader.readAsDataURL(input.files[0]);
    }
}

async function generatePack() {
    const packName = document.getElementById('p-name').value || 'CustomPack';
    const packDesc = document.getElementById('p-desc').value || 'Pack Custom';
    const packMode = document.getElementById('p-mode').value || 'none';
    const iconInput = document.getElementById('p-icon');
    const packFile = iconInput && iconInput.files[0] ? iconInput.files[0] : null;

    closeModal();
    const loader = document.getElementById('loader-overlay');
    if (loader) loader.style.display = 'flex';
    const btn = document.querySelector('.btn-primary');
    if (btn) { btn.innerText = 'G\u00c9N\u00c9RATION...'; btn.disabled = true; }

    const formData = new FormData();
    formData.append('selection', JSON.stringify(selection));
    formData.append('customColors', JSON.stringify(customColors));
    formData.append('pack_name', packName);
    formData.append('pack_desc', packDesc);
    formData.append('pack_mode', packMode);

    const selectedTags = [...document.querySelectorAll('.pack-tag-pill.active')].map(b => b.dataset.tag);
    formData.append('pack_tags', selectedTags.join(','));

    if (packFile) formData.append('pack_icon', packFile);
    formData.append('pack_version', localStorage.getItem('pack_version') || _modeDefaultVersion());

    const basePack = document.getElementById('p-base');
    const basePackSlug = basePack?.value || '';
    if (basePackSlug) formData.append('base_pack', basePackSlug);

    try {
        const response = await fetch('/generer', { method: 'POST', body: formData });
        const data = await response.json();
        if (response.ok && data.download_url) {
            // Restaurer le pack de base depuis les préférences (ne pas effacer si l'utilisateur en a un)
            if (basePack) basePack.value = localStorage.getItem('base_pack') || '';
            _sfxGenerate();

            // Téléchargement sans navigation (préserve la sélection JS)
            const a = document.createElement('a');
            a.href = data.download_url;
            a.download = '';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);

            // Afficher le code du pack (avec couleurs avant reset, base pack slug avant reset)
            if (typeof encodePackCode !== 'undefined') {
                const code = encodePackCode(packMode, selection, customColors, basePackSlug);
                if (code) showPackCodeBanner(code);
            }

            if (data.color_warnings && data.color_warnings.length > 0) {
                showToast('⚠️ Certaines couleurs n\'ont pas pu être appliquées : ' + data.color_warnings.join(', '));
            }

            // Reset colors after pack generation
            customColors = {};
            localStorage.removeItem('custom_texture_colors');
            updatePaletteDot();

            // Clear uploaded pack
            removeUploadedPack();

            // Clear modal fields
            const nameInput = document.getElementById('p-name');
            const descInput = document.getElementById('p-desc');
            if (nameInput) nameInput.value = '';
            if (descInput) descInput.value = '';
        } else if (data.error) {
            showToast('Erreur : ' + data.error);
        }
    } catch (e) { showToast('Erreur serveur'); }
    finally {
        if (loader) loader.style.display = 'none';
        if (btn) { btn.innerText = 'G\u00c9N\u00c9RER LE ZIP'; btn.disabled = false; }
    }
}

window.onload = init;

// === POPUP PRÉVISUALISATION PACK ===
let _previewCards = [];
let _previewIndex = 0;

function openCardPreview(card) {
    const grid = card.closest('.grid');
    if (!grid) return;
    _previewCards = Array.from(grid.querySelectorAll('.item-card[data-file]'));
    _previewIndex = _previewCards.indexOf(card);
    if (_previewIndex === -1) return;
    _updateCardPreview();
    document.getElementById('card-preview-modal').classList.add('open');
}

function _updateCardPreview() {
    const card = _previewCards[_previewIndex];
    const path = card.dataset.path;
    const file = card.dataset.file;
    const sub = card.dataset.sub;
    const prefix = file.split('_')[0].replace('.png', '');
    const label = (CATEGORY_LABELS[sub] || sub) + ' \u2014 N\u00b0' + prefix;

    document.getElementById('card-preview-img').src =
        '/static/library/' + path + '/' + file.replace('#', '%23');
    document.getElementById('card-preview-label').textContent = label;
    document.getElementById('card-preview-counter').textContent =
        (_previewIndex + 1) + ' / ' + _previewCards.length;
    document.getElementById('card-prev-btn').disabled = (_previewIndex === 0);
    document.getElementById('card-next-btn').disabled = (_previewIndex === _previewCards.length - 1);
}

function navigateCardPreview(dir) {
    const newIndex = _previewIndex + dir;
    if (newIndex >= 0 && newIndex < _previewCards.length) {
        _previewIndex = newIndex;
        _updateCardPreview();
    }
}

function closeCardPreview() {
    document.getElementById('card-preview-modal').classList.remove('open');
}

document.addEventListener('keydown', function(e) {
    const modal = document.getElementById('card-preview-modal');
    if (!modal || !modal.classList.contains('open')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); navigateCardPreview(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); navigateCardPreview(1); }
    else if (e.key === 'Escape') { closeCardPreview(); }
});

// === RESTAURATION VISUELLE DE LA SÉLECTION (après chargement d'un code) ===
// Catégories dont le fichier est préfixé (ex: "3_obsidian.png") —
// dans selection on a "3.png" (numéro seul), la card a data-file="3_obsidian.png"
const _PREFIX_CATS_UI = new Set(['obsidian','sandstone','briques','tnt','armures','armures_cuir','coeurs','hotbar']);

function applySelectionToUI() {
    // 1. Cartes simples : data-sub + data-file + data-path
    document.querySelectorAll('.item-card[data-sub][data-file][data-path]').forEach(card => {
        const sub  = card.dataset.sub;
        const file = card.dataset.file;
        const path = card.dataset.path;
        const selVal = selection[sub];
        if (!selVal) return;

        // Matching : pour les catégories préfixées, comparer le préfixe numérique
        const matches = _PREFIX_CATS_UI.has(sub)
            ? (file.split('_')[0] + '.png') === selVal
            : selVal === file;
        if (!matches) return;

        // Démarquer tous les autres dans le même grid
        card.parentElement?.querySelectorAll('.item-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');

        // Mettre à jour la mini-preview dans le header
        const preview = document.getElementById('prev-' + sub);
        if (!preview) return;
        if (['armures', 'uhc_armures', 'armures_diamant', 'armures_fer'].includes(sub)) {
            const prefix = (_PREFIX_CATS_UI.has(sub) || sub.startsWith('armures_')) ? selVal.replace('.png','') : file;
            preview.className = 'header-armor-number';
            preview.innerText = `#${prefix.split('_')[0]}`;
            preview.style.display = 'flex';
        } else if (sub === 'hotbar') {
            preview.style.backgroundImage = `url('/static/library/${path}/${file}')`;
            preview.style.display = 'block';
        } else {
            const imgSrc = card.getAttribute('data-preview-img') || `/static/library/${path}/${file}`;
            preview.src  = imgSrc;
            preview.style.display = 'block';
        }
        const num   = file.split('_')[0].replace('.png','');
        const label = CATEGORY_LABELS[sub] || sub;
        preview.setAttribute('data-name', `${label} n°${num}`);
    });

    // 2. Cartes multi-textures (data-folder) : sélection stockée comme numéro de dossier
    document.querySelectorAll('.item-card[data-sub][data-folder]').forEach(card => {
        const sub    = card.dataset.sub;
        const folder = card.dataset.folder;
        const selVal = selection[sub];
        if (!selVal || String(selVal) !== String(folder)) return;
        card.parentElement?.querySelectorAll('.item-card').forEach(c => c.classList.remove('selected'));
        card.classList.add('selected');
        // Mise à jour de la mini-preview header
        const preview = document.getElementById('prev-' + sub);
        if (!preview) return;
        if (['uhc_armures', 'armures_diamant', 'armures_fer'].includes(sub)) {
            preview.className = 'header-armor-number';
            preview.innerText = `#${folder}`;
            preview.style.display = 'flex';
        } else {
            const imgSrc = card.getAttribute('data-preview-img');
            if (imgSrc) { preview.src = imgSrc; preview.style.display = 'block'; }
        }
    });

    // 3. Épées (tous modes)
    const _allCards = '[data-sub="epees_bedwars"],[data-sub="epees_uhc"],[data-sub="epees"]';
    // Cas TOUTES : les 4 types ont le même fichier
    const _allSwordFile = SWORD_TYPES.every(k => selection[k] && selection[k] === selection['epees_diamant'])
        ? selection['epees_diamant'] : null;
    if (_allSwordFile) {
        document.querySelectorAll(_allCards).forEach(card => {
            if (card.dataset.file !== _allSwordFile) return;
            SWORD_TYPES.forEach(k => { const hp = document.getElementById('prev-' + k); if (hp) hp.setAttribute('src', `/static/library/${card.dataset.path}/${_allSwordFile}`); });
            const container = card.querySelector('.epee-tags-container');
            if (container && !container.querySelector('.epee-tag-all')) {
                const badge = document.createElement('div');
                badge.className = 'epee-type-badge epee-tag-all epee-all-badge';
                badge.textContent = 'TOUTES';
                container.appendChild(badge);
            }
            _updateEpeeCardState(card);
        });
    } else {
        // Cas individuel : chaque type a potentiellement un fichier différent
        SWORD_TYPES.forEach(k => {
            const f = selection[k];
            if (!f) return;
            const mode = k.replace('epees_', '');
            document.querySelectorAll(_allCards).forEach(card => {
                if (card.dataset.file !== f) return;
                const hp = document.getElementById('prev-' + k);
                if (hp) hp.setAttribute('src', `/static/library/${card.dataset.path}/${f}`);
                const container = card.querySelector('.epee-tags-container');
                if (container && !container.querySelector('.epee-tag-' + mode)) {
                    const badge = document.createElement('div');
                    badge.className = `epee-type-badge epee-tag-${mode} epee-${mode}-badge`;
                    badge.textContent = _EPEE_BADGE_LABELS[mode] || mode.toUpperCase();
                    container.appendChild(badge);
                }
                _updateEpeeCardState(card);
            });
        });
    }

    // 4. Cartes overlay (pas de data-sub, onclick contient le nom)
    document.querySelectorAll('.item-card.overlay-card').forEach(card => {
        const m = card.getAttribute('onclick')?.match(/toggleOverlay\('([^']+)'/);
        if (m && selection.overlays && selection.overlays.includes(m[1])) {
            card.classList.add('selected');
        }
    });

    // 5. Sky (onclick="selectSky('sky_3', this)")
    if (selection.sky) {
        document.querySelectorAll('.sky-card').forEach(card => {
            const m = card.getAttribute('onclick')?.match(/selectSky\('([^']+)'/);
            if (m && m[1] === selection.sky) card.classList.add('selected');
        });
    }

    // 6. Break animation (id="break-card-N")
    if (selection.break) {
        document.querySelectorAll('.break-card').forEach(c => c.classList.remove('selected'));
        const breakCard = document.getElementById('break-card-' + selection.break);
        if (breakCard) breakCard.classList.add('selected');
    }

    // 7. Mettre à jour les icônes overlay dans le header
    updateOverlayPreviews();
}

// === SYSTÈME DE CODE DE PACK ===

function showPackCodeBanner(code) {
    const bar = document.getElementById('pack-code-bar');
    const val = document.getElementById('pack-code-value');
    if (!bar || !val) return;
    val.textContent = code;
    bar.style.display = 'flex';
}

function copyPackCode() {
    const code = document.getElementById('pack-code-value')?.textContent;
    if (!code) return;
    navigator.clipboard.writeText(code)
        .then(() => showToast('Code copié !'))
        .catch(() => showToast('⚠️ Copie impossible — copiez le code manuellement'));
}

function openCodeInputModal() {
    const m = document.getElementById('code-input-modal');
    if (m) { m.style.display = 'flex'; setTimeout(() => document.getElementById('code-input-field')?.focus(), 50); }
}

function closeCodeInputModal() {
    const m = document.getElementById('code-input-modal');
    if (m) m.style.display = 'none';
}

function applyCodeFromInput() {
    const raw = (document.getElementById('code-input-field')?.value || '').trim();
    if (!raw) return;
    if (typeof decodePackCode === 'undefined') { showToast('⚠️ Module packcode non chargé'); return; }
    const decoded = decodePackCode(raw);
    if (!decoded) { showToast('⚠️ Code invalide'); return; }
    const currentMode = document.getElementById('p-mode')?.value || '';
    if (decoded.mode !== currentMode) {
        const route = PACK_CODE_MODE_ROUTE?.[decoded.mode];
        if (route) { window.location.href = route + '?code=' + encodeURIComponent(raw); }
        else showToast('⚠️ Mode inconnu');
        return;
    }
    Object.assign(selection, decoded.selection);
    if (decoded.customColors && Object.keys(decoded.customColors).length > 0) {
        Object.assign(customColors, decoded.customColors);
        localStorage.setItem('custom_texture_colors', JSON.stringify(customColors));
        updatePaletteDot();
    }
    closeCodeInputModal();
    applySelectionToUI();
    setTimeout(() => { openModal(); showRecapStep(); }, 100);
}

document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') closeCodeInputModal();
});

// ─── 3D ARMOR HOVER VIEWER ────────────────────────────────────────────────────
// skinview3d@3.0.0 — les meshes d'armure sont ajoutés à part.innerLayer.
// Structure correcte : viewer.playerObject.skin.{head,body,rightArm,...}

const _MANNEQUIN_SKINS = ['/skins/avolve.png', '/skins/gramminho.png'];
let _avSkinIdx = 0;
let _av        = null;
let _avBuildId = 0;

// ── Helper partagé : positionne le popup et lance le viewer ─────────────────
function _showArmorPreviewAt(card, layer1, layer2, colorData) {
    if (localStorage.getItem('armor3d_disabled') === 'true') return;
    const hover = document.getElementById('armor3d-hover');
    if (!hover) return;

    const rect = card.getBoundingClientRect();
    let left = rect.right + 14;
    let top  = rect.top  - 20;
    if (left + 165 > window.innerWidth)  left = rect.left - 165 - 8;
    if (top  + 265 > window.innerHeight) top  = window.innerHeight - 265 - 8;
    if (top  < 8)                        top  = 8;
    hover.style.left    = left + 'px';
    hover.style.top     = top  + 'px';
    hover.style.display = 'block';

    _ensureArmorViewer();
    if (!_av) return;

    const skinUrl = _MANNEQUIN_SKINS[_avSkinIdx % _MANNEQUIN_SKINS.length];
    _avSkinIdx++;

    const bid = ++_avBuildId;
    _av.loadSkin(skinUrl).then(() => {
        if (bid !== _avBuildId) return;
        _avBuildArmor(_av, layer1, layer2, bid, colorData);
    });
}

// ── Survol carte simple (armures Rush / armures_cuir / armures_fer/diamant BW) ─
function showArmorPreview(card) {
    const file   = card.getAttribute('data-file');
    const path   = card.getAttribute('data-path');
    const subId  = card.getAttribute('data-sub') || '';
    if (!file || !path) return;

    const layer1 = `/static/library/${path}/${file}`;
    const layer2 = `/static/library/${path}/${file.replace('layer_1', 'layer_2')}`;

    // Couleur à appliquer sur la texture 3D
    let colorData = null;
    if (subId === 'armures_fer')          colorData = customColors['armures_fer']     || null;
    else if (subId === 'armures_diamant') colorData = customColors['armures_diamant'] || null;
    else if (subId === 'armures_cuir') {
        // Cuir : blend multiply avec marron naturel Minecraft (#A06540)
        colorData = { color: '#A06540', blend: 'multiply' };
    } else {
        // armures Rush/Tower : détection du matériau depuis le nom de fichier
        if (file.includes('leather')) {
            colorData = { color: '#A06540', blend: 'multiply' };
        }
        // fer, diamant, or, chaînes → couleur naturelle de la texture (null)
    }

    _showArmorPreviewAt(card, layer1, layer2, colorData);
}

// ── Survol carte UHC (alterne diamant/fer pendant le survol) ─────────────────
let _avUhcCycleTimer = null;

function showArmorPreviewUHC(card) {
    const folder = card.getAttribute('data-folder');
    const path   = card.getAttribute('data-path') || 'uhc_armures';
    if (!folder) return;

    // Arrêter tout cycle en cours
    if (_avUhcCycleTimer) { clearInterval(_avUhcCycleTimer); _avUhcCycleTimer = null; }

    const startMat = localStorage.getItem('preview_material') === 'fer' ? 1 : 0;
    let idx = startMat;
    function _loadMat() {
        const mat    = idx === 0 ? 'diamond' : 'iron';
        const subKey = idx === 0 ? 'uhc_armures_diamant' : 'uhc_armures_fer';
        const colorData = customColors[subKey] || null;
        const layer1 = `/static/library/${path}/${folder}/${mat}_layer_1.png`;
        const layer2 = `/static/library/${path}/${folder}/${mat}_layer_2.png`;
        _showArmorPreviewAt(card, layer1, layer2, colorData);
        idx = (idx + 1) % 2;
    }

    _loadMat(); // afficher immédiatement
    _avUhcCycleTimer = setInterval(_loadMat, 500);
}

function hideArmorPreview() {
    if (_avUhcCycleTimer) { clearInterval(_avUhcCycleTimer); _avUhcCycleTimer = null; }
    ++_avBuildId;
    const hover = document.getElementById('armor3d-hover');
    if (hover) hover.style.display = 'none';
}

function _ensureArmorViewer() {
    if (_av) return;
    const canvas = document.getElementById('armor3d-canvas');
    if (!canvas || typeof skinview3d === 'undefined') return;

    _av = new skinview3d.SkinViewer({
        canvas,
        width:          160,
        height:         240,
        background:     '#111118',   // fond visible (défaut transparent → noir WebGL)
        enableControls: false,       // pas de drag (popup pointer-events:none)
        animation:      new skinview3d.IdleAnimation(),
    });
    _av.autoRotate      = true;
    _av.autoRotateSpeed = 0.8;
    _av.animation.speed = 0.5;
    _av.zoom            = 0.9;
}

// ── Extraire BoxGeometry, MeshStandardMaterial, Texture, Mesh de la scène ───
function _avGetCtors(viewer) {
    let Geo = null, Mat = null, Tex = null, MeshC = null;
    viewer.scene.traverse(o => {
        if (o.isMesh && !Geo) {
            Geo   = o.geometry.constructor;
            Mat   = o.material.constructor;
            MeshC = o.constructor;
            // La map est une CanvasTexture (sous-classe de Texture)
            if (o.material.map) Tex = o.material.map.constructor;
        }
    });
    return { Geo, Mat, Tex, MeshC };
}

// ── Supprimer les overlays d'armure précédents ───────────────────────────────
function _avClearArmor(viewer) {
    const dead = [];
    viewer.playerObject.traverse(o => { if (o.userData.armorOverlay) dead.push(o); });
    dead.forEach(o => o.parent && o.parent.remove(o));
}

// ── Charger une Image ─────────────────────────────────────────────────────────
function _avLoadImg(url, cb) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload  = () => cb(img);
    img.onerror = () => cb(null);
    img.src = url;
}

// ── Créer une Texture depuis un HTMLImageElement ─────────────────────────────
// colorData (optionnel) : { color: '#rrggbb', intensity: 0-200 }
// Si fourni, applique la même colorisation pixel-par-pixel que le panneau HSL.
function _avImgToTex(img, Tex, colorData) {
    const c   = document.createElement('canvas');
    c.width   = img.naturalWidth;
    c.height  = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);

    if (colorData && colorData.color && colorData.color !== '#ffffff') {
        const rgb = hexToRgb(colorData.color);
        if (rgb) {
            const id = ctx.getImageData(0, 0, c.width, c.height);
            const px = id.data;
            if (colorData.blend === 'multiply') {
                // Blend multiply style Minecraft : output = texture * dye / 255
                // Utilisé pour l'armure en cuir (texture grise × couleur marron)
                for (let i = 0; i < px.length; i += 4) {
                    if (px[i + 3] < 10) continue;
                    px[i]   = Math.round(px[i]   * rgb.r / 255);
                    px[i+1] = Math.round(px[i+1] * rgb.g / 255);
                    px[i+2] = Math.round(px[i+2] * rgb.b / 255);
                }
            } else {
                // Teinte HSV (armures normales, épées, etc.)
                const [targetH, targetS] = rgbToHsv(rgb.r, rgb.g, rgb.b);
                const factor = Math.min((colorData.intensity || 100) / 100, 2.5);
                for (let i = 0; i < px.length; i += 4) {
                    if (px[i + 3] < 10) continue;      // transparent → skip
                    const [h, s, v] = rgbToHsv(px[i], px[i+1], px[i+2]);
                    if (v < 0.18) continue;             // sombre (contours) → skip
                    const newS = Math.min(1, s + (targetS - s) * factor);
                    const [nr, ng, nb] = hsvToRgb(targetH, newS, v);
                    px[i] = nr; px[i+1] = ng; px[i+2] = nb;
                }
            }
            ctx.putImageData(id, 0, 0);
        }
    }

    const t = new Tex(c);
    t.magFilter  = 1003;  // THREE.NearestFilter — rendu pixelisé Minecraft
    t.needsUpdate = true;
    return t;
}

// ── Réimplémentation de setUVs de skinview3d/model.js ───────────────────────
// Mappe le layout UV Minecraft standard sur un BoxGeometry.
// (u,v) = coin sup-gauche dans l'espace texture 64×32 ; w,h,d = dimensions.
function _avSetArmorUVs(geo, u, v, w, h, d) {
    const TW = 64, TH = 32;
    const fv = (x1, y1, x2, y2) => [
        [x1/TW, 1-y2/TH], [x2/TW, 1-y2/TH],
        [x2/TW, 1-y1/TH], [x1/TW, 1-y1/TH]
    ];
    const top    = fv(u+d,       v,   u+w+d,     v+d);
    const bottom = fv(u+w+d,     v,   u+w*2+d,   v+d);
    const left   = fv(u,         v+d, u+d,        v+d+h);
    const front  = fv(u+d,       v+d, u+w+d,      v+d+h);
    const right  = fv(u+w+d,     v+d, u+w+d*2,    v+h+d);
    const back   = fv(u+w+d*2,   v+d, u+w*2+d*2,  v+h+d);

    // Ordre faces BoxGeometry : +x, -x, +y, -y, +z, -z  (4 verts par face)
    const arr = [
        ...right[3], ...right[2], ...right[0], ...right[1],
        ...left[3],  ...left[2],  ...left[0],  ...left[1],
        ...top[3],   ...top[2],   ...top[0],   ...top[1],
        ...bottom[0],...bottom[1],...bottom[3],...bottom[2],
        ...front[3], ...front[2], ...front[0], ...front[1],
        ...back[3],  ...back[2],  ...back[0],  ...back[1],
    ].flat();
    geo.attributes.uv.array.set(arr);
    geo.attributes.uv.needsUpdate = true;
}

// ── Params UV Minecraft (u,v,w,h,d) en espace 64×32 ─────────────────────────
const _AV_UV = {
    head:     [0,  0, 8,  8,  8],
    body:     [16, 16, 8, 12, 4],
    rightArm: [40, 16, 4, 12, 4],
    leftArm:  [40, 16, 4, 12, 4],  // 64×32 : bras gauche = miroir du droit
    rightLeg: [0,  16, 4, 12, 4],
    leftLeg:  [0,  16, 4, 12, 4],  // 64×32 : jambe gauche = miroir de la droite
};

// ── Ajouter un mesh d'armure comme SIBLING du mesh skin ──────────────────────
// innerLayerMesh : part.innerLayer  (dans skinview3d v3 c'est le Mesh lui-même,
//   pas un Group — cf. model.js : BodyPart(headMesh, head2Mesh))
// On ajoute l'armor à innerLayerMesh.parent pour éviter les problèmes de pivot.
// extraInfl : inflation supplémentaire (>0 pour les jambières au-dessus des bottes)
function _avAddBox(innerLayerMesh, tex, uvKey, ctors, extraInfl = 0) {
    if (!innerLayerMesh?.parent || !tex) return;
    const { Geo, Mat, MeshC } = ctors;
    const uvParams = _AV_UV[uvKey];
    if (!uvParams) return;

    // Dimensions réelles : les bras utilisent BoxGeometry(1,1,1) + scale=(4,12,4)
    const p = innerLayerMesh.geometry.parameters;
    const w = Math.abs((p.width  || 1) * innerLayerMesh.scale.x);
    const h = Math.abs((p.height || 1) * innerLayerMesh.scale.y);
    const d = Math.abs((p.depth  || 1) * innerLayerMesh.scale.z);

    // Inflation : skinview3d utilise +1 pour la tête (8→9), +0.5 pour le reste
    // Les jambières (layer_2) reçoivent +extraInfl supplémentaire pour être
    // légèrement plus grandes que les bottes (layer_1) et éviter le z-fighting.
    const INFL = (uvKey === 'head' ? 1.0 : 0.5) + extraInfl;
    const geo  = new Geo(w + INFL, h + INFL, d + INFL);
    _avSetArmorUVs(geo, ...uvParams);

    const mat  = new Mat({ map: tex, transparent: true, alphaTest: 0.05, side: 0 });
    const mesh = new MeshC(geo, mat);
    // Même position que le mesh skin dans son groupe parent (ex. headMesh.y=4)
    mesh.position.copy(innerLayerMesh.position);
    mesh.userData.armorOverlay = true;

    // Ajouter comme sibling dans le même groupe que le mesh skin
    innerLayerMesh.parent.add(mesh);
}

// ── Build principal ───────────────────────────────────────────────────────────
// colorData (optionnel) : { color, intensity } issu de customColors[key]
function _avBuildArmor(viewer, layer1Url, layer2Url, bid, colorData) {
    const ctors = _avGetCtors(viewer);
    if (!ctors.Geo || !ctors.MeshC || !ctors.Tex) return;

    _avClearArmor(viewer);

    let img1 = null, img2 = null, done = 0;

    function tryApply() {
        if (++done < 2) return;
        if (bid !== _avBuildId) return;

        const skn  = viewer.playerObject.skin;

        const tex1 = img1 ? _avImgToTex(img1, ctors.Tex, colorData) : null;
        // tex2 reste null si layer_2 n'a pas pu charger (on ne fallback plus sur tex1)
        const tex2 = img2 ? _avImgToTex(img2, ctors.Tex, colorData) : null;
        if (!tex1) return;

        // layer_1 → casque, plastron, bras ET bottes (jambes)
        // Les bottes utilisent les mêmes UV que les jambes (u=0,v=16) dans layer_1
        [['head',     skn.head.innerLayer],
         ['body',     skn.body.innerLayer],
         ['rightArm', skn.rightArm.innerLayer],
         ['leftArm',  skn.leftArm.innerLayer],
         ['rightLeg', skn.rightLeg.innerLayer],
         ['leftLeg',  skn.leftLeg.innerLayer]]
            .forEach(([key, m]) => _avAddBox(m, tex1, key, ctors));

        // layer_2 → jambières par-dessus les bottes (extraInfl=0.3 pour éviter z-fighting)
        if (tex2) {
            [['rightLeg', skn.rightLeg.innerLayer],
             ['leftLeg',  skn.leftLeg.innerLayer]]
                .forEach(([key, m]) => _avAddBox(m, tex2, key, ctors, 0.3));
        }
    }

    _avLoadImg(layer1Url, img => { img1 = img; tryApply(); });
    _avLoadImg(layer2Url, img => { img2 = img; tryApply(); });
}

// ─── File System Access (FSA) ─────────────────────────────────────────────────

const _FSA_DB_NAME = 'packmaker_fsa';
const _FSA_DB_VER  = 1;
const _FSA_STORE   = 'handles';

function _fsaOpenDb() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(_FSA_DB_NAME, _FSA_DB_VER);
        req.onupgradeneeded = e => e.target.result.createObjectStore(_FSA_STORE);
        req.onsuccess = e => resolve(e.target.result);
        req.onerror   = e => reject(e.target.error);
    });
}

async function _fsaSaveHandle(slot, handle) {
    const db = await _fsaOpenDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(_FSA_STORE, 'readwrite');
        tx.objectStore(_FSA_STORE).put(handle, slot);
        tx.oncomplete = resolve;
        tx.onerror = e => reject(e.target.error);
    });
}

async function _fsaLoadHandle(slot) {
    const db = await _fsaOpenDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(_FSA_STORE, 'readonly');
        const req = tx.objectStore(_FSA_STORE).get(slot);
        req.onsuccess = e => resolve(e.target.result || null);
        req.onerror   = e => reject(e.target.error);
    });
}

async function _fsaDeleteHandle(slot) {
    const db = await _fsaOpenDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(_FSA_STORE, 'readwrite');
        tx.objectStore(_FSA_STORE).delete(slot);
        tx.oncomplete = resolve;
        tx.onerror = e => reject(e.target.error);
    });
}

function _fsaUpdateSlotUI(slot, handle) {
    const pathEl = document.getElementById('fsa-path-' + slot);
    const clearBtn = document.getElementById('fsa-clear-' + slot);
    if (!pathEl) return;
    if (handle) {
        pathEl.textContent = handle.name;
        pathEl.classList.add('configured');
        if (clearBtn) clearBtn.style.opacity = '1';
    } else {
        pathEl.textContent = 'Non configuré';
        pathEl.classList.remove('configured');
        if (clearBtn) clearBtn.style.opacity = '0.4';
    }
}

async function initFsaSlots() {
    if (!('showDirectoryPicker' in window)) {
        const w = document.getElementById('fsa-support-warning');
        if (w) w.style.display = 'block';
        const slots = document.getElementById('fsa-slots');
        if (slots) slots.style.display = 'none';
        return;
    }
    for (const slot of ['rush', 'others']) {
        try {
            const h = await _fsaLoadHandle(slot);
            _fsaUpdateSlotUI(slot, h);
        } catch (_) {}
    }
}

async function pickFsaFolder(slot) {
    if (!('showDirectoryPicker' in window)) return;
    try {
        const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
        await _fsaSaveHandle(slot, handle);
        _fsaUpdateSlotUI(slot, handle);
        showToast('Dossier configuré : ' + handle.name);
    } catch (e) {
        if (e.name === 'AbortError') return;
        if (e.name === 'SecurityError') {
            showToast('Dossier système interdit — naviguez vers resourcepacks/');
        } else {
            showToast('Erreur : ' + e.message);
        }
    }
}

async function clearFsaFolder(slot) {
    await _fsaDeleteHandle(slot);
    _fsaUpdateSlotUI(slot, null);
}

async function _fsaGetHandleForMode() {
    const modeEl = document.getElementById('current-mode-display');
    const mode = modeEl ? modeEl.dataset.mode : '';
    const slot = mode === 'rush' ? 'rush' : 'others';
    try {
        const handle = await _fsaLoadHandle(slot);
        if (!handle) return null;
        const perm = await handle.queryPermission({ mode: 'readwrite' });
        if (perm === 'granted') return handle;
        const req = await handle.requestPermission({ mode: 'readwrite' });
        return req === 'granted' ? handle : null;
    } catch (_) { return null; }
}

async function _fsaWriteZipToDir(zipBlob, dirHandle, packName) {
    const zip = await JSZip.loadAsync(zipBlob);
    let packDir;
    try {
        packDir = await dirHandle.getDirectoryHandle(packName, { create: true });
    } catch (e) {
        throw new Error('Impossible de créer le dossier ' + packName);
    }
    const entries = [];
    zip.forEach((relPath, entry) => { if (!entry.dir) entries.push({ relPath, entry }); });

    for (const { relPath, entry } of entries) {
        const parts = relPath.split('/');
        let cur = packDir;
        for (let i = 0; i < parts.length - 1; i++) {
            cur = await cur.getDirectoryHandle(parts[i], { create: true });
        }
        const fileName = parts[parts.length - 1];
        const fileHandle = await cur.getFileHandle(fileName, { create: true });
        const writable = await fileHandle.createWritable();
        const data = await entry.async('arraybuffer');
        await writable.write(data);
        await writable.close();
    }
}
