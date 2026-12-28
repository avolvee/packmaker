/**
 * PackMaker Desktop Integration
 * Enhances the PackMaker interface with native Electron desktop features:
 * - Sleek dark titlebar matching the application's aesthetic (replaces the white Windows menu bar)
 * - Non-overlapping toolbar controls (Dossier Minecraft + Paramètres aligned side-by-side)
 * - In-app Minecraft resource pack auto-installation
 */

(function () {
    console.log('[PackMaker Desktop] Initialisation de l\'interface desktop...');

    // Injected CSS
    const style = document.createElement('style');
    style.textContent = `
        /* Adjust body for the custom dark titlebar */
        body {
            padding-top: 38px !important;
        }

        /* ─── CUSTOM DARK TITLEBAR ─── */
        #desktop-titlebar {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            height: 38px;
            background: #101016;
            border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 0 14px;
            z-index: 99999;
            -webkit-app-region: drag;
            user-select: none;
            box-sizing: border-box;
            font-family: inherit;
        }

        .titlebar-left {
            display: flex;
            align-items: center;
            gap: 10px;
            height: 100%;
        }

        .titlebar-logo {
            width: 18px;
            height: 18px;
            border-radius: 4px;
            flex-shrink: 0;
        }

        .titlebar-name {
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 1px;
            color: #f4f4f5;
            text-transform: uppercase;
        }

        .titlebar-divider {
            width: 1px;
            height: 16px;
            background: rgba(255, 255, 255, 0.12);
            margin: 0 4px;
        }

        .titlebar-nav {
            display: flex;
            align-items: center;
            gap: 4px;
            -webkit-app-region: no-drag;
        }

        .titlebar-link {
            background: transparent;
            border: none;
            color: #a1a1aa;
            font-size: 12px;
            font-weight: 600;
            padding: 4px 10px;
            border-radius: 6px;
            cursor: pointer;
            text-decoration: none;
            transition: all 0.15s ease;
            display: inline-flex;
            align-items: center;
            gap: 4px;
        }

        .titlebar-link:hover {
            color: #ffffff;
            background: rgba(255, 255, 255, 0.07);
        }

        /* Modes Dropdown in Titlebar */
        .titlebar-dropdown {
            position: relative;
            display: inline-block;
            -webkit-app-region: no-drag;
        }

        .titlebar-dropdown-menu {
            display: none;
            position: absolute;
            top: 100%;
            left: 0;
            margin-top: 6px;
            background: #14141e;
            border: 1px solid rgba(255, 255, 255, 0.12);
            border-radius: 10px;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
            padding: 6px;
            min-width: 180px;
            z-index: 100000;
            flex-direction: column;
            gap: 2px;
        }

        .titlebar-dropdown:hover .titlebar-dropdown-menu,
        .titlebar-dropdown.active .titlebar-dropdown-menu {
            display: flex;
        }

        .titlebar-dropdown-item {
            color: #d4d4d8;
            padding: 8px 12px;
            font-size: 12px;
            font-weight: 600;
            border-radius: 6px;
            text-decoration: none;
            transition: all 0.15s ease;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .titlebar-dropdown-item:hover {
            background: var(--accent, #6748fe);
            color: #ffffff;
        }

        /* ─── NON-OVERLAPPING TOOLBAR BUTTONS ─── */
        /* Gear button (Paramètres) */
        .settings-btn, #settings-btn, #mini-settings-btn {
            position: fixed !important;
            top: 52px !important;
            right: 24px !important;
            width: 45px !important;
            height: 45px !important;
            border-radius: 12px !important;
            z-index: 900 !important;
            margin: 0 !important;
        }

        /* Settings panel adjusted under gear */
        .settings-panel, #settings-panel, #mini-settings-panel {
            top: 105px !important;
            right: 24px !important;
            z-index: 950 !important;
        }

        /* Dossier Minecraft button (aligned strictly to the left of the gear) */
        .desktop-mc-pill {
            position: fixed !important;
            top: 52px !important;
            right: 80px !important;
            height: 45px !important;
            box-sizing: border-box !important;
            display: inline-flex !important;
            align-items: center !important;
            gap: 9px !important;
            background: var(--card, #16161e) !important;
            border: 1px solid var(--border, rgba(255, 255, 255, 0.08)) !important;
            padding: 0 16px !important;
            border-radius: 12px !important;
            color: #e4e4e7 !important;
            font-size: 13px !important;
            font-weight: 600 !important;
            cursor: pointer !important;
            z-index: 890 !important;
            box-shadow: 0 4px 14px rgba(0,0,0,0.25) !important;
            transition: all 0.2s ease !important;
            user-select: none !important;
            text-decoration: none !important;
        }

        .desktop-mc-pill:hover {
            border-color: var(--accent, #6748fe) !important;
            color: #ffffff !important;
            transform: translateY(-2px) !important;
            box-shadow: 0 6px 18px color-mix(in srgb, var(--accent, #6748fe) 30%, transparent) !important;
        }

        .desktop-mc-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #22c55e;
            box-shadow: 0 0 8px #22c55e;
            flex-shrink: 0;
        }

        /* Post-Generation Toast / Banner */
        .electron-banner {
            position: fixed;
            bottom: 30px;
            right: 30px;
            z-index: 100000;
            background: #181824;
            border: 1px solid #5865F2;
            border-radius: 14px;
            padding: 18px 22px;
            box-shadow: 0 12px 38px rgba(0, 0, 0, 0.65), 0 0 16px rgba(88, 101, 242, 0.35);
            color: #ffffff;
            font-family: inherit;
            min-width: 340px;
            max-width: 440px;
            animation: slideUpElectron 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes slideUpElectron {
            from { transform: translateY(40px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
        }

        .electron-banner-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            font-weight: 700;
            font-size: 15px;
            margin-bottom: 8px;
            color: #818cf8;
        }

        .electron-banner-close {
            background: transparent;
            border: none;
            color: #71717a;
            font-size: 16px;
            cursor: pointer;
            padding: 2px 6px;
            border-radius: 4px;
            transition: color 0.15s;
        }

        .electron-banner-close:hover {
            color: #ffffff;
            background: rgba(255,255,255,0.1);
        }

        .electron-banner-body p {
            font-size: 13px;
            color: #a1a1aa;
            margin: 0 0 14px 0;
            line-height: 1.4;
        }

        .electron-banner-actions {
            display: flex;
            flex-direction: column;
            gap: 8px;
        }

        .electron-btn {
            border: none;
            border-radius: 8px;
            padding: 10px 14px;
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
            transition: all 0.2s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }

        .electron-btn-primary {
            background: #5865F2;
            color: #ffffff;
        }

        .electron-btn-primary:hover {
            background: #4752c4;
            box-shadow: 0 4px 12px rgba(88, 101, 242, 0.4);
            transform: translateY(-1px);
        }

        .electron-btn-primary.installed {
            background: #16a34a;
            cursor: default;
        }

        .electron-btn-secondary {
            background: rgba(255, 255, 255, 0.08);
            color: #e4e4e7;
            border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .electron-btn-secondary:hover {
            background: rgba(255, 255, 255, 0.14);
            color: #ffffff;
        }
    `;
    document.head.appendChild(style);

    // 1. Inject Custom Dark Titlebar
    function injectTitlebar() {
        if (document.getElementById('desktop-titlebar')) return;

        const titlebar = document.createElement('div');
        titlebar.id = 'desktop-titlebar';
        titlebar.innerHTML = `
            <div class="titlebar-left">
                <img src="/static/site/favicon.png" class="titlebar-logo" alt="">
                <span class="titlebar-name">PackMaker</span>
                <div class="titlebar-divider"></div>
                <div class="titlebar-nav">
                    <a href="/" class="titlebar-link">Accueil</a>
                    <div class="titlebar-dropdown">
                        <button type="button" class="titlebar-link">Modes ▾</button>
                        <div class="titlebar-dropdown-menu">
                            <a href="/rush" class="titlebar-dropdown-item">⚔️ Rush (1.8)</a>
                            <a href="/bedwars" class="titlebar-dropdown-item">🛏️ Bedwars</a>
                            <a href="/tower" class="titlebar-dropdown-item">🗼 Tower</a>
                            <a href="/uhc" class="titlebar-dropdown-item">🍎 UHC (1.8)</a>
                            <a href="/all" class="titlebar-dropdown-item">✨ Tout en Un</a>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.prepend(titlebar);
    }

    // 2. Inject Dossier Minecraft Button (strictly beside the gear, no overlap)
    function injectMinecraftButton() {
        if (document.getElementById('desktop-mc-pill')) return;

        const pill = document.createElement('div');
        pill.id = 'desktop-mc-pill';
        pill.className = 'desktop-mc-pill';
        pill.title = 'Cliquez pour ouvrir votre dossier .minecraft/resourcepacks';
        pill.innerHTML = `
            <span class="desktop-mc-dot"></span>
            <span>📁 Dossier Minecraft</span>
        `;

        pill.addEventListener('click', async () => {
            try {
                if (window.electronAPI && window.electronAPI.openMinecraftFolder) {
                    await window.electronAPI.openMinecraftFolder();
                } else {
                    await fetch('/api/desktop/open-minecraft-folder', { method: 'POST' });
                }
            } catch (err) {
                console.error('Erreur ouverture dossier Minecraft:', err);
            }
        });

        document.body.appendChild(pill);
    }

    function initUI() {
        injectTitlebar();
        injectMinecraftButton();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initUI);
    } else {
        initUI();
    }

    // Intercept fetch('/generer') to show native desktop installation actions
    const originalFetch = window.fetch;
    window.fetch = async function (...args) {
        const response = await originalFetch.apply(this, args);
        try {
            const url = typeof args[0] === 'string' ? args[0] : (args[0]?.url || '');
            if (url.includes('/generer') && response.ok) {
                const clone = response.clone();
                clone.json().then(data => {
                    if (data && data.download_url) {
                        showDesktopBanner(data);
                    }
                }).catch(() => {});
            }
        } catch (e) {
            console.error('Fetch intercept error:', e);
        }
        return response;
    };

    function showDesktopBanner(data) {
        const existing = document.getElementById('electron-pack-notification');
        if (existing) existing.remove();

        const filename = data.filename || data.download_url.replace('/download/', '');
        const packName = data.pack_name || filename.replace(/_[0-9a-f]{8}\.zip$/i, '');

        const banner = document.createElement('div');
        banner.id = 'electron-pack-notification';
        banner.className = 'electron-banner';
        banner.innerHTML = `
            <div class="electron-banner-header">
                <span>✨ Pack créé avec succès !</span>
                <button class="electron-banner-close" onclick="this.closest('.electron-banner').remove()">✕</button>
            </div>
            <div class="electron-banner-body">
                <p>Le pack <strong>${packName}</strong> a été compilé.</p>
                <div class="electron-banner-actions">
                    <button id="btn-export-mc" class="electron-btn electron-btn-primary">
                        ⚡ Installer dans .minecraft
                    </button>
                    <button id="btn-open-mc-folder" class="electron-btn electron-btn-secondary">
                        📁 Ouvrir le dossier des packs
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(banner);

        const btnExport = banner.querySelector('#btn-export-mc');
        const btnOpen = banner.querySelector('#btn-open-mc-folder');

        btnExport.addEventListener('click', async () => {
            btnExport.disabled = true;
            btnExport.innerHTML = '⏳ Copie en cours...';
            try {
                let res;
                if (window.electronAPI && window.electronAPI.exportToMinecraft) {
                    res = await window.electronAPI.exportToMinecraft(filename);
                } else {
                    const r = await fetch('/api/desktop/export-minecraft', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ filename: filename })
                    });
                    res = await r.json();
                }

                if (res.success) {
                    btnExport.className = 'electron-btn electron-btn-primary installed';
                    btnExport.innerHTML = '✅ Installé dans Minecraft !';
                    if (typeof showToast === 'function') {
                        showToast('Pack copié dans .minecraft/resourcepacks !');
                    }
                } else {
                    btnExport.disabled = false;
                    btnExport.innerHTML = '⚠️ Erreur d\'installation';
                    alert(res.error || 'Erreur lors de la copie.');
                }
            } catch (err) {
                btnExport.disabled = false;
                btnExport.innerHTML = '⚠️ Erreur';
                console.error(err);
            }
        });

        btnOpen.addEventListener('click', async () => {
            try {
                if (window.electronAPI && window.electronAPI.openMinecraftFolder) {
                    await window.electronAPI.openMinecraftFolder();
                } else {
                    await fetch('/api/desktop/open-minecraft-folder', { method: 'POST' });
                }
            } catch (err) {
                console.error(err);
            }
        });
    }

})();
