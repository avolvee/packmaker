(function () {
    // ── Theme color ──────────────────────────────────────────────────────────────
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
        const custom = document.getElementById('settings-custom-color');
        if (custom && !document.querySelector('.settings-swatch[data-color]' +
            '[data-color="' + current + '"]')) {
            custom.value = current;
        }
    }

    // ── Background ───────────────────────────────────────────────────────────────
    function applyBackground(file) {
        const el = document.querySelector('.main-background');
        if (el) el.style.backgroundImage = `url('/static/background/${encodeURIComponent(file)}')`;
    }

    function setBackground(file) {
        localStorage.setItem('background_file', file);
        applyBackground(file);
        document.querySelectorAll('.settings-bg-item').forEach(item => {
            item.classList.toggle('active', item.dataset.file === file);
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

    // ── Reset (visual only) ──────────────────────────────────────────────────────
    function resetVisual() {
        localStorage.removeItem('user_accent_color');
        localStorage.removeItem('background_file');
        document.documentElement.style.setProperty('--accent', '#6748FE');
        applyBackground('background.webp');
        _updateActiveSwatches();
        document.querySelectorAll('.settings-bg-item').forEach(item =>
            item.classList.toggle('active', item.dataset.file === 'background.webp'));
        showMiniToast('Paramètres visuels réinitialisés');
    }

    // ── Toast ─────────────────────────────────────────────────────────────────────
    function showMiniToast(msg) {
        let t = document.getElementById('mini-toast');
        if (!t) {
            t = document.createElement('div');
            t.id = 'mini-toast';
            t.style.cssText = 'position:fixed;bottom:32px;left:50%;transform:translateX(-50%);' +
                'background:rgba(20,20,30,0.95);border:1px solid rgba(255,255,255,0.1);' +
                'color:#fff;font-size:12px;font-weight:600;padding:10px 18px;border-radius:10px;' +
                'z-index:99999;opacity:0;transition:opacity 0.2s;pointer-events:none;' +
                "font-family:'Plus Jakarta Sans',sans-serif;";
            document.body.appendChild(t);
        }
        t.textContent = msg;
        t.style.opacity = '1';
        clearTimeout(t._timer);
        t._timer = setTimeout(() => { t.style.opacity = '0'; }, 2200);
    }

    // ── Panel ────────────────────────────────────────────────────────────────────
    function _closeMiniPanel() {
        document.getElementById('mini-settings-panel')?.classList.remove('open');
        document.getElementById('mini-settings-btn')?.classList.remove('open');
    }

    function toggleMiniPanel(event, btn) {
        event.stopPropagation();
        const panel = document.getElementById('mini-settings-panel');
        if (panel.classList.contains('open')) { _closeMiniPanel(); return; }
        _updateActiveSwatches();
        loadBackgroundPicker();
        const rect = btn.getBoundingClientRect();
        panel.style.top   = (rect.bottom + 8) + 'px';
        panel.style.right = (window.innerWidth - rect.right) + 'px';
        panel.classList.add('open');
        btn.classList.add('open');
    }

    document.addEventListener('click', function (e) {
        const panel = document.getElementById('mini-settings-panel');
        const btn   = document.getElementById('mini-settings-btn');
        if (panel && !panel.contains(e.target) && !btn?.contains(e.target)) {
            _closeMiniPanel();
        }
    });

    // ── Init ─────────────────────────────────────────────────────────────────────
    function init() {
        const accent = localStorage.getItem('user_accent_color');
        if (accent) document.documentElement.style.setProperty('--accent', accent);

        const bgFile = localStorage.getItem('background_file');
        if (bgFile) applyBackground(bgFile);

        _updateActiveSwatches();
    }

    // Expose globals needed by inline onclick handlers
    window.setThemeColor   = setThemeColor;
    window.toggleMiniPanel = toggleMiniPanel;
    window.resetVisual     = resetVisual;

    document.addEventListener('DOMContentLoaded', init);
})();
