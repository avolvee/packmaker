/**
 * preview3d.js — Minecraft 3D item/block renderer (Three.js)
 * Adapté depuis test_preview/main.js pour l'intégration dans la bibliothèque.
 *
 * Usage :
 *   const p = new PackPreview3D(canvasElement);
 *   p.loadUrl('/library_texture/MonPack/assets/minecraft/textures/items/iron_sword.png', 'item');
 *   p.loadUrl('/library_texture/MonPack/assets/minecraft/textures/blocks/obsidian.png', 'block');
 *   p.destroy(); // cleanup
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export class PackPreview3D {
    constructor(canvas) {
        this.canvas = canvas;
        this.currentGroup = null;
        this.animFrameId = null;
        this._destroyed = false;

        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = null; // transparent — background géré en CSS

        const w = canvas.clientWidth || canvas.width || 300;
        const h = canvas.clientHeight || canvas.height || 200;

        this.camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 200);
        this.camera.position.set(14, 10, 22);

        this.renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: true,          // fond transparent
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.setSize(w, h, false); // false = ne change pas le style CSS
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.2;

        // Controls
        this.controls = new OrbitControls(this.camera, canvas);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.08;
        this.controls.target.set(0, 0, 0);
        this.controls.enableZoom = false;
        this.controls.enablePan = false;
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 1.2;

        // Lighting
        this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
        const d1 = new THREE.DirectionalLight(0xffffff, 1.3);
        d1.position.set(5, 10, 7);
        this.scene.add(d1);
        const d2 = new THREE.DirectionalLight(0xffffff, 0.3);
        d2.position.set(-3, -2, -5);
        this.scene.add(d2);

        // Resize observer
        this._ro = new ResizeObserver(() => this._onResize());
        this._ro.observe(canvas.parentElement || canvas);

        this._animate();
    }

    // ── Public API ─────────────────────────────────────────────

    /** Charge une texture depuis une URL et affiche en mode item ou block */
    async loadUrl(url, mode = 'item') {
        try {
            const imageData = await this._fetchImageData(url);
            this._clearModel();
            this.currentGroup = mode === 'block'
                ? this._buildBlock(imageData)
                : this._buildItem(imageData);
            this.scene.add(this.currentGroup);
        } catch (e) {
            // texture absente ou CORS — silencieux
        }
    }

    /** Libère toutes les ressources Three.js */
    destroy() {
        this._destroyed = true;
        if (this.animFrameId) cancelAnimationFrame(this.animFrameId);
        this._ro.disconnect();
        this._clearModel();
        this.renderer.dispose();
    }

    // ── Private helpers ────────────────────────────────────────

    _fetchImageData(src) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
                const c = document.createElement('canvas');
                c.width = img.width;
                c.height = img.height;
                const ctx = c.getContext('2d');
                ctx.drawImage(img, 0, 0);
                resolve(ctx.getImageData(0, 0, img.width, img.height));
            };
            img.onerror = reject;
            img.src = src;
        });
    }

    _clearModel() {
        if (!this.currentGroup) return;
        this.scene.remove(this.currentGroup);
        this.currentGroup.traverse((child) => {
            if (child.isMesh || child.isInstancedMesh) {
                child.geometry.dispose();
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
            }
        });
        this.currentGroup = null;
    }

    /** Rendu voxel pixel-par-pixel (style item Minecraft) */
    _buildItem(imageData) {
        const { data: pixels, width: w, height: h } = imageData;
        const colorMap = new Map();

        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const i = (y * w + x) * 4;
                const r = pixels[i], g = pixels[i+1], b = pixels[i+2], a = pixels[i+3];
                if (a < 128) continue;
                const key = `${r},${g},${b}`;
                if (!colorMap.has(key)) colorMap.set(key, []);
                colorMap.get(key).push({ x: x - w/2, y: (h-1-y) - h/2 });
            }
        }

        const group = new THREE.Group();
        const geom = new THREE.BoxGeometry(1, 1, 1);

        for (const [key, positions] of colorMap) {
            const [r, g, b] = key.split(',').map(Number);
            const mat = new THREE.MeshStandardMaterial({
                color: new THREE.Color(r/255, g/255, b/255),
                roughness: 0.8,
                metalness: 0.1,
            });
            const mesh = new THREE.InstancedMesh(geom, mat, positions.length);
            const dummy = new THREE.Object3D();
            for (let i = 0; i < positions.length; i++) {
                dummy.position.set(positions[i].x + 0.5, positions[i].y + 0.5, 0);
                dummy.updateMatrix();
                mesh.setMatrixAt(i, dummy.matrix);
            }
            group.add(mesh);
        }

        // Inclinaison Minecraft classique
        group.rotation.set(
            THREE.MathUtils.degToRad(-10),
            THREE.MathUtils.degToRad(-45),
            0
        );
        return group;
    }

    /** Rendu bloc texturé sur les 6 faces */
    _buildBlock(imageData) {
        const { width: w, height: h } = imageData;
        const texCanvas = document.createElement('canvas');
        texCanvas.width = w;
        texCanvas.height = h;
        texCanvas.getContext('2d').putImageData(imageData, 0, 0);

        const texture = new THREE.CanvasTexture(texCanvas);
        texture.magFilter = THREE.NearestFilter;
        texture.minFilter = THREE.NearestFilter;
        texture.colorSpace = THREE.SRGBColorSpace;

        const size = 10;
        const geom = new THREE.BoxGeometry(size, size, size);
        const mat = new THREE.MeshStandardMaterial({
            map: texture,
            roughness: 0.85,
            metalness: 0.05,
            transparent: true,
            alphaTest: 0.5,
        });

        const group = new THREE.Group();
        group.add(new THREE.Mesh(geom, mat));

        // Isométrique Minecraft
        group.rotation.set(
            THREE.MathUtils.degToRad(25),
            THREE.MathUtils.degToRad(-45),
            0
        );
        return group;
    }

    _onResize() {
        if (this._destroyed) return;
        const parent = this.canvas.parentElement;
        if (!parent) return;
        const w = parent.clientWidth;
        const h = parent.clientHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
    }

    _animate() {
        if (this._destroyed) return;
        this.animFrameId = requestAnimationFrame(() => this._animate());
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
}
