/**
 * Three.js 3D Visual Effects Engine for Elemental Magic.
 * Implements high-end particle systems, dynamic lighting, 3D rock physics,
 * lightning arcs, and procedural shaders for Fire, Water, Lightning, and Earth.
 */

class MagicEffectsEngine {
    constructor(containerElement) {
        this.container = containerElement;
        this.width = containerElement.clientWidth || window.innerWidth;
        this.height = containerElement.clientHeight || window.innerHeight;

        // Three.js Core
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.clock = new THREE.Clock();

        // Lighting
        this.ambientLight = null;
        this.rightHandLight = null;
        this.leftHandLight = null;

        // Shared Particle Textures
        this.textures = {};

        // Elemental Particle Systems
        this.ambientParticles = null;
        this.fireCore = null;
        this.fireTrail = [];
        this.waterCore = null;
        this.lightningBolts = [];
        this.lightningOrbs = { right: null, left: null };
        this.earthBoulders = [];
        this.earthDust = null;

        // Active Explosions Queue
        this.explosions = [];

        // Camera Shake / Trauma
        this.trauma = 0.0;
        this.cameraBasePos = new THREE.Vector3(0, 0, 5.0);

        // Hand 3D World Positions (smoothed)
        this.handWorld = {
            right: new THREE.Vector3(1.2, 0, 0),
            left: new THREE.Vector3(-1.2, 0, 0)
        };

        this._initThree();
        this._generateProceduralTextures();
        this._initAmbientParticles();
        this._initFireSystem();
        this._initWaterSystem();
        this._initLightningSystem();
        this._initEarthSystem();

        // Responsive resize
        window.addEventListener('resize', () => this.onResize());
    }

    _initThree() {
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x05040a, 0.08);

        this.camera = new THREE.PerspectiveCamera(55, this.width / this.height, 0.1, 100);
        this.camera.position.copy(this.cameraBasePos);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
        this.renderer.setSize(this.width, this.height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.35;
        this.container.appendChild(this.renderer.domElement);

        // Ambient & Hand Lights
        this.ambientLight = new THREE.AmbientLight(0x181528, 1.2);
        this.scene.add(this.ambientLight);

        this.rightHandLight = new THREE.PointLight(0xff6600, 0, 6.0, 1.8);
        this.scene.add(this.rightHandLight);

        this.leftHandLight = new THREE.PointLight(0x00d4ff, 0, 6.0, 1.8);
        this.scene.add(this.leftHandLight);
    }

    _generateProceduralTextures() {
        // 1. Soft Radial Glow Particle Sprite
        const canvas1 = document.createElement('canvas');
        canvas1.width = 128;
        canvas1.height = 128;
        const ctx1 = canvas1.getContext('2d');
        const grad1 = ctx1.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad1.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
        grad1.addColorStop(0.2, 'rgba(255, 240, 200, 0.85)');
        grad1.addColorStop(0.55, 'rgba(255, 120, 20, 0.4)');
        grad1.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx1.fillStyle = grad1;
        ctx1.fillRect(0, 0, 128, 128);
        this.textures.fireGlow = new THREE.CanvasTexture(canvas1);

        // 2. Water Droplet Sprite
        const canvas2 = document.createElement('canvas');
        canvas2.width = 128;
        canvas2.height = 128;
        const ctx2 = canvas2.getContext('2d');
        const grad2 = ctx2.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad2.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
        grad2.addColorStop(0.3, 'rgba(120, 230, 255, 0.9)');
        grad2.addColorStop(0.7, 'rgba(0, 130, 255, 0.35)');
        grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx2.fillStyle = grad2;
        ctx2.fillRect(0, 0, 128, 128);
        this.textures.waterGlow = new THREE.CanvasTexture(canvas2);

        // 3. Sharp Spark Sprite
        const canvas3 = document.createElement('canvas');
        canvas3.width = 64;
        canvas3.height = 64;
        const ctx3 = canvas3.getContext('2d');
        const grad3 = ctx3.createRadialGradient(32, 32, 0, 32, 32, 32);
        grad3.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
        grad3.addColorStop(0.4, 'rgba(200, 180, 255, 0.8)');
        grad3.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx3.fillStyle = grad3;
        ctx3.fillRect(0, 0, 64, 64);
        this.textures.spark = new THREE.CanvasTexture(canvas3);
    }

    // ==========================================
    // 0. AMBIENT MYSTICAL FIELD
    // ==========================================
    _initAmbientParticles() {
        const count = 1200;
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
            positions[i * 3 + 0] = (Math.random() - 0.5) * 22;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 12 - 2;

            // Cosmic violet / gold / teal embers
            const r = Math.random();
            if (r < 0.33) {
                colors[i * 3 + 0] = 0.5; colors[i * 3 + 1] = 0.3; colors[i * 3 + 2] = 0.9;
            } else if (r < 0.66) {
                colors[i * 3 + 0] = 0.2; colors[i * 3 + 1] = 0.7; colors[i * 3 + 2] = 0.8;
            } else {
                colors[i * 3 + 0] = 0.9; colors[i * 3 + 1] = 0.7; colors[i * 3 + 2] = 0.3;
            }
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const mat = new THREE.PointsMaterial({
            size: 0.12,
            vertexColors: true,
            map: this.textures.spark,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.ambientParticles = new THREE.Points(geo, mat);
        this.scene.add(this.ambientParticles);
    }

    // ==========================================
    // 1. FIRE SYSTEM (Right Hand)
    // ==========================================
    _initFireSystem() {
        const count = 750;
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        const sizes = new Float32Array(count);
        this.fireData = [];

        for (let i = 0; i < count; i++) {
            positions[i * 3 + 0] = 0;
            positions[i * 3 + 1] = 0;
            positions[i * 3 + 2] = 0;

            colors[i * 3 + 0] = 1.0;
            colors[i * 3 + 1] = 0.5;
            colors[i * 3 + 2] = 0.1;

            sizes[i] = Math.random() * 0.35 + 0.15;

            this.fireData.push({
                radius: Math.random() * 0.45 + 0.05,
                angle: Math.random() * Math.PI * 2,
                speed: Math.random() * 3.5 + 2.0,
                upSpeed: Math.random() * 1.5 + 0.8,
                life: Math.random(),
                decay: Math.random() * 0.8 + 0.6
            });
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

        const mat = new THREE.PointsMaterial({
            size: 0.45,
            vertexColors: true,
            map: this.textures.fireGlow,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.fireCore = new THREE.Points(geo, mat);
        this.scene.add(this.fireCore);
    }

    // ==========================================
    // 2. WATER SYSTEM (Left Hand)
    // ==========================================
    _initWaterSystem() {
        const count = 850;
        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);
        this.waterData = [];

        for (let i = 0; i < count; i++) {
            positions[i * 3 + 0] = 0;
            positions[i * 3 + 1] = 0;
            positions[i * 3 + 2] = 0;

            colors[i * 3 + 0] = 0.1;
            colors[i * 3 + 1] = 0.8;
            colors[i * 3 + 2] = 1.0;

            this.waterData.push({
                radius: Math.random() * 0.55 + 0.08,
                angle: Math.random() * Math.PI * 2,
                angularSpeed: (Math.random() * 3.0 + 2.0) * (Math.random() > 0.5 ? 1 : -1),
                phase: Math.random() * Math.PI * 2,
                wobble: Math.random() * 0.25
            });
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const mat = new THREE.PointsMaterial({
            size: 0.38,
            vertexColors: true,
            map: this.textures.waterGlow,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.waterCore = new THREE.Points(geo, mat);
        this.scene.add(this.waterCore);
    }

    // ==========================================
    // 3. LIGHTNING SYSTEM (Both Hands)
    // ==========================================
    _initLightningSystem() {
        const numBolts = 4;
        const segmentsPerBolt = 28;

        for (let b = 0; b < numBolts; b++) {
            const geo = new THREE.BufferGeometry();
            const positions = new Float32Array(segmentsPerBolt * 3);
            geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

            const mat = new THREE.LineBasicMaterial({
                color: (b % 2 === 0) ? 0xccddff : 0xa855f7,
                linewidth: 2,
                transparent: true,
                opacity: 0.0,
                blending: THREE.AdditiveBlending
            });

            const line = new THREE.Line(geo, mat);
            line.visible = false;
            this.scene.add(line);
            this.lightningBolts.push({ line, segments: segmentsPerBolt });
        }

        // Crackling orbs at hand roots
        const createOrb = (color) => {
            const geo = new THREE.BufferGeometry();
            const count = 120;
            const pos = new Float32Array(count * 3);
            geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
            const mat = new THREE.PointsMaterial({
                size: 0.35,
                color: color,
                map: this.textures.spark,
                transparent: true,
                opacity: 0.0,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const p = new THREE.Points(geo, mat);
            this.scene.add(p);
            return p;
        };

        this.lightningOrbs.right = createOrb(0x88ccff);
        this.lightningOrbs.left = createOrb(0xa855f7);
    }

    // ==========================================
    // 4. EARTH SYSTEM (Both Hands)
    // ==========================================
    _initEarthSystem() {
        // Low-poly 3D floating boulders
        const numBoulders = 14;
        const geoDodec = new THREE.DodecahedronGeometry(0.18, 0);
        const geoOct = new THREE.OctahedronGeometry(0.15, 0);

        for (let i = 0; i < numBoulders; i++) {
            const geo = (i % 2 === 0) ? geoDodec : geoOct;
            // Stone material with emerald/amber emissive vein glow
            const mat = new THREE.MeshStandardMaterial({
                color: 0x3d352e,
                roughness: 0.85,
                metalness: 0.15,
                flatShading: true,
                emissive: (i % 3 === 0) ? 0x10b981 : 0xd97706,
                emissiveIntensity: 0.4
            });

            const mesh = new THREE.Mesh(geo, mat);
            mesh.scale.setScalar(Math.random() * 0.7 + 0.6);
            mesh.visible = false;
            this.scene.add(mesh);

            this.earthBoulders.push({
                mesh: mesh,
                handTarget: (i % 2 === 0) ? 'right' : 'left',
                orbitRadius: Math.random() * 0.6 + 0.35,
                angle: (i / numBoulders) * Math.PI * 2,
                orbitSpeed: (Math.random() * 2.0 + 1.2) * (i % 2 === 0 ? 1 : -1),
                rotSpeed: new THREE.Vector3(Math.random() * 2, Math.random() * 2, Math.random() * 2),
                heightOffset: (Math.random() - 0.5) * 0.4
            });
        }

        // Swirling Earthen Dust & Crystal Shards
        const dustCount = 450;
        const dustGeo = new THREE.BufferGeometry();
        const dustPos = new Float32Array(dustCount * 3);
        const dustCols = new Float32Array(dustCount * 3);

        for (let i = 0; i < dustCount; i++) {
            dustPos[i * 3 + 0] = 0;
            dustPos[i * 3 + 1] = 0;
            dustPos[i * 3 + 2] = 0;

            // Emerald & Golden Amber
            if (i % 2 === 0) {
                dustCols[i * 3 + 0] = 0.1; dustCols[i * 3 + 1] = 0.85; dustCols[i * 3 + 2] = 0.45;
            } else {
                dustCols[i * 3 + 0] = 0.9; dustCols[i * 3 + 1] = 0.6; dustCols[i * 3 + 2] = 0.1;
            }
        }

        dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
        dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCols, 3));

        const dustMat = new THREE.PointsMaterial({
            size: 0.28,
            vertexColors: true,
            map: this.textures.spark,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.earthDust = new THREE.Points(dustGeo, dustMat);
        this.scene.add(this.earthDust);
    }

    // ==========================================
    // SCREEN TO 3D UNPROJECT
    // ==========================================
    screenToWorld(normX, normY, targetZ = 0) {
        // normX: 0..1 (left to right), normY: 0..1 (top to bottom)
        const ndcX = (normX * 2) - 1;
        const ndcY = -(normY * 2) + 1;

        const vec = new THREE.Vector3(ndcX, ndcY, 0.5);
        vec.unproject(this.camera);

        const dir = vec.sub(this.camera.position).normalize();
        const dist = (targetZ - this.camera.position.z) / dir.z;
        return this.camera.position.clone().add(dir.multiplyScalar(dist));
    }

    // ==========================================
    // EXPLOSION SPAWNER
    // ==========================================
    triggerExplosion(element) {
        this.trauma = Math.min(1.0, this.trauma + 0.85); // Camera shake punch

        let center = new THREE.Vector3();
        let colorA, colorB, particleCount = 1400;

        if (element === 'FIRE') {
            center.copy(this.handWorld.right);
            colorA = new THREE.Color(0xffffff);
            colorB = new THREE.Color(0xff3300);
        } else if (element === 'WATER') {
            center.copy(this.handWorld.left);
            colorA = new THREE.Color(0xffffff);
            colorB = new THREE.Color(0x0088ff);
        } else if (element === 'LIGHTNING') {
            center.copy(this.handWorld.right).lerp(this.handWorld.left, 0.5);
            colorA = new THREE.Color(0xffffff);
            colorB = new THREE.Color(0x9333ea);
            particleCount = 1800;
        } else if (element === 'EARTH') {
            center.copy(this.handWorld.right).lerp(this.handWorld.left, 0.5);
            colorA = new THREE.Color(0x10b981);
            colorB = new THREE.Color(0xb45309);
        }

        const geo = new THREE.BufferGeometry();
        const positions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const velocities = [];

        for (let i = 0; i < particleCount; i++) {
            positions[i * 3 + 0] = center.x;
            positions[i * 3 + 1] = center.y;
            positions[i * 3 + 2] = center.z;

            // Random sphere explosion vector
            const u = Math.random();
            const v = Math.random();
            const theta = u * 2.0 * Math.PI;
            const phi = Math.acos(2.0 * v - 1.0);
            const speed = Math.random() * 8.0 + 3.0;

            const vx = Math.sin(phi) * Math.cos(theta) * speed;
            const vy = Math.sin(phi) * Math.sin(theta) * speed;
            const vz = Math.cos(phi) * speed;
            velocities.push(new THREE.Vector3(vx, vy, vz));

            const lerpCol = colorA.clone().lerp(colorB, Math.random());
            colors[i * 3 + 0] = lerpCol.r;
            colors[i * 3 + 1] = lerpCol.g;
            colors[i * 3 + 2] = lerpCol.b;
        }

        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const mat = new THREE.PointsMaterial({
            size: 0.5,
            vertexColors: true,
            map: (element === 'WATER') ? this.textures.waterGlow : this.textures.fireGlow,
            transparent: true,
            opacity: 1.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        const points = new THREE.Points(geo, mat);
        this.scene.add(points);

        this.explosions.push({
            points: points,
            velocities: velocities,
            age: 0,
            maxAge: 1.4,
            element: element
        });
    }

    // ==========================================
    // MAIN UPDATE LOOP
    // ==========================================
    update(gestureData) {
        const delta = Math.min(this.clock.getDelta(), 0.05);
        const time = this.clock.getElapsedTime();

        const hands = gestureData.hands;
        const activeElement = gestureData.activeElement;

        // Update 3D World Hand Coordinates
        if (hands.right.present) {
            // Mirror X coordinates for natural front-facing selfie interaction
            const normX = 1.0 - hands.right.pos.x;
            const normY = hands.right.pos.y;
            const target3D = this.screenToWorld(normX, normY, 0);
            this.handWorld.right.lerp(target3D, 0.4);
        }

        if (hands.left.present) {
            const normX = 1.0 - hands.left.pos.x;
            const normY = hands.left.pos.y;
            const target3D = this.screenToWorld(normX, normY, 0);
            this.handWorld.left.lerp(target3D, 0.4);
        }

        // Camera Shake / Trauma Decay
        if (this.trauma > 0) {
            const shake = this.trauma * this.trauma * 0.45;
            this.camera.position.x = this.cameraBasePos.x + (Math.random() - 0.5) * shake;
            this.camera.position.y = this.cameraBasePos.y + (Math.random() - 0.5) * shake;
            this.camera.rotation.z = (Math.random() - 0.5) * shake * 0.05;
            this.trauma = Math.max(0, this.trauma - delta * 1.8);
        } else {
            this.camera.position.copy(this.cameraBasePos);
            this.camera.rotation.z = 0;
        }

        // 1. Ambient Particle Drift
        if (this.ambientParticles) {
            const pos = this.ambientParticles.geometry.attributes.position.array;
            for (let i = 0; i < pos.length; i += 3) {
                pos[i + 1] += Math.sin(time * 0.5 + pos[i]) * 0.002;
            }
            this.ambientParticles.geometry.attributes.position.needsUpdate = true;
            this.ambientParticles.rotation.y = time * 0.02;
        }

        // 2. Update Hand Lights
        if (hands.right.present) {
            this.rightHandLight.position.copy(this.handWorld.right);
            if (activeElement === 'FIRE') {
                this.rightHandLight.color.setHex(0xff5500);
                this.rightHandLight.intensity = 3.5;
            } else if (activeElement === 'LIGHTNING') {
                this.rightHandLight.color.setHex(0x9333ea);
                this.rightHandLight.intensity = 4.0;
            } else if (activeElement === 'EARTH') {
                this.rightHandLight.color.setHex(0xd97706);
                this.rightHandLight.intensity = 2.5;
            } else {
                this.rightHandLight.color.setHex(0x6366f1);
                this.rightHandLight.intensity = 0.8;
            }
        } else {
            this.rightHandLight.intensity = 0;
        }

        if (hands.left.present) {
            this.leftHandLight.position.copy(this.handWorld.left);
            if (activeElement === 'WATER') {
                this.leftHandLight.color.setHex(0x00d4ff);
                this.leftHandLight.intensity = 3.5;
            } else if (activeElement === 'LIGHTNING') {
                this.leftHandLight.color.setHex(0x38bdf8);
                this.leftHandLight.intensity = 4.0;
            } else if (activeElement === 'EARTH') {
                this.leftHandLight.color.setHex(0x10b981);
                this.leftHandLight.intensity = 2.5;
            } else {
                this.leftHandLight.color.setHex(0x6366f1);
                this.leftHandLight.intensity = 0.8;
            }
        } else {
            this.leftHandLight.intensity = 0;
        }

        // ==========================================
        // 3. FIRE SYSTEM UPDATE
        // ==========================================
        const fireActive = (activeElement === 'FIRE') && hands.right.present;
        const targetFireOpacity = fireActive ? 0.95 : 0.0;
        this.fireCore.material.opacity = THREE.MathUtils.lerp(this.fireCore.material.opacity, targetFireOpacity, 0.15);

        if (this.fireCore.material.opacity > 0.01) {
            const pos = this.fireCore.geometry.attributes.position.array;
            const cols = this.fireCore.geometry.attributes.color.array;
            const root = this.handWorld.right;

            for (let i = 0; i < this.fireData.length; i++) {
                const p = this.fireData[i];
                p.life -= delta * p.decay;
                if (p.life <= 0) {
                    p.life = 1.0;
                    p.angle = Math.random() * Math.PI * 2;
                    p.radius = Math.random() * 0.4 + 0.05;
                }

                p.angle += delta * p.speed;
                const r = p.radius * (1.0 - (1.0 - p.life) * 0.3);
                const x = root.x + Math.cos(p.angle) * r;
                const y = root.y + Math.sin(p.angle) * r * 0.7 + (1.0 - p.life) * p.upSpeed * 0.7;
                const z = root.z + Math.sin(p.angle * 2.0) * r * 0.5;

                pos[i * 3 + 0] = x;
                pos[i * 3 + 1] = y;
                pos[i * 3 + 2] = z;

                // Color shifts from yellow/white core to deep red
                cols[i * 3 + 0] = 1.0;
                cols[i * 3 + 1] = Math.max(0.05, p.life * 0.85);
                cols[i * 3 + 2] = Math.max(0.0, (p.life - 0.5) * 0.8);
            }
            this.fireCore.geometry.attributes.position.needsUpdate = true;
            this.fireCore.geometry.attributes.color.needsUpdate = true;
        }

        // ==========================================
        // 4. WATER SYSTEM UPDATE
        // ==========================================
        const waterActive = (activeElement === 'WATER') && hands.left.present;
        const targetWaterOpacity = waterActive ? 0.92 : 0.0;
        this.waterCore.material.opacity = THREE.MathUtils.lerp(this.waterCore.material.opacity, targetWaterOpacity, 0.15);

        if (this.waterCore.material.opacity > 0.01) {
            const pos = this.waterCore.geometry.attributes.position.array;
            const root = this.handWorld.left;

            for (let i = 0; i < this.waterData.length; i++) {
                const w = this.waterData[i];
                w.angle += delta * w.angularSpeed;

                const r = w.radius + Math.sin(time * 3.0 + w.phase) * w.wobble;
                const x = root.x + Math.cos(w.angle) * r;
                const y = root.y + Math.sin(w.angle) * r + Math.sin(time * 4.0 + w.phase) * 0.08;
                const z = root.z + Math.cos(w.angle * 1.5) * r * 0.7;

                pos[i * 3 + 0] = x;
                pos[i * 3 + 1] = y;
                pos[i * 3 + 2] = z;
            }
            this.waterCore.geometry.attributes.position.needsUpdate = true;
        }

        // ==========================================
        // 5. LIGHTNING SYSTEM UPDATE
        // ==========================================
        const lightningActive = (activeElement === 'LIGHTNING') && hands.right.present && hands.left.present;

        for (let b = 0; b < this.lightningBolts.length; b++) {
            const bolt = this.lightningBolts[b];
            if (lightningActive) {
                bolt.line.visible = true;
                bolt.line.material.opacity = Math.random() * 0.6 + 0.4;

                const start = this.handWorld.right;
                const end = this.handWorld.left;
                const pos = bolt.line.geometry.attributes.position.array;
                const segs = bolt.segments;

                for (let s = 0; s < segs; s++) {
                    const t = s / (segs - 1);
                    const basePoint = start.clone().lerp(end, t);
                    // Add recursive jagged fractal displacement
                    if (s > 0 && s < segs - 1) {
                        const jitterAmount = Math.sin(t * Math.PI) * 0.45;
                        basePoint.x += (Math.random() - 0.5) * jitterAmount;
                        basePoint.y += (Math.random() - 0.5) * jitterAmount;
                        basePoint.z += (Math.random() - 0.5) * jitterAmount;
                    }
                    pos[s * 3 + 0] = basePoint.x;
                    pos[s * 3 + 1] = basePoint.y;
                    pos[s * 3 + 2] = basePoint.z;
                }
                bolt.line.geometry.attributes.position.needsUpdate = true;
            } else {
                bolt.line.visible = false;
            }
        }

        // Crackling orbs at fingertips
        const orbOpacity = lightningActive ? 0.8 : 0.0;
        this.lightningOrbs.right.material.opacity = orbOpacity;
        this.lightningOrbs.left.material.opacity = orbOpacity;
        if (lightningActive) {
            ['right', 'left'].forEach(side => {
                const orb = this.lightningOrbs[side];
                const root = this.handWorld[side];
                const pos = orb.geometry.attributes.position.array;
                for (let i = 0; i < pos.length; i += 3) {
                    pos[i + 0] = root.x + (Math.random() - 0.5) * 0.35;
                    pos[i + 1] = root.y + (Math.random() - 0.5) * 0.35;
                    pos[i + 2] = root.z + (Math.random() - 0.5) * 0.35;
                }
                orb.geometry.attributes.position.needsUpdate = true;
            });
        }

        // ==========================================
        // 6. EARTH SYSTEM UPDATE
        // ==========================================
        const earthActive = (activeElement === 'EARTH') && (hands.right.present || hands.left.present);

        for (let i = 0; i < this.earthBoulders.length; i++) {
            const b = this.earthBoulders[i];
            if (earthActive) {
                b.mesh.visible = true;
                b.angle += delta * b.orbitSpeed;

                const centerHand = (b.handTarget === 'right' && hands.right.present)
                    ? this.handWorld.right
                    : (hands.left.present ? this.handWorld.left : this.handWorld.right);

                b.mesh.position.x = centerHand.x + Math.cos(b.angle) * b.orbitRadius;
                b.mesh.position.y = centerHand.y + Math.sin(b.angle) * b.orbitRadius * 0.6 + b.heightOffset;
                b.mesh.position.z = centerHand.z + Math.sin(b.angle) * b.orbitRadius * 0.8;

                b.mesh.rotation.x += delta * b.rotSpeed.x;
                b.mesh.rotation.y += delta * b.rotSpeed.y;
            } else {
                b.mesh.visible = false;
            }
        }

        const targetEarthOpacity = earthActive ? 0.85 : 0.0;
        this.earthDust.material.opacity = THREE.MathUtils.lerp(this.earthDust.material.opacity, targetEarthOpacity, 0.15);
        if (this.earthDust.material.opacity > 0.01) {
            const pos = this.earthDust.geometry.attributes.position.array;
            for (let i = 0; i < pos.length; i += 3) {
                const targetHand = (i % 2 === 0 && hands.right.present) ? this.handWorld.right : this.handWorld.left;
                const r = 0.65 * (0.8 + 0.4 * Math.sin(time * 2.0 + i));
                const a = time * 2.5 + i * 0.1;
                pos[i + 0] = targetHand.x + Math.cos(a) * r;
                pos[i + 1] = targetHand.y + Math.sin(a) * r * 0.7;
                pos[i + 2] = targetHand.z + Math.sin(a * 1.5) * r * 0.5;
            }
            this.earthDust.geometry.attributes.position.needsUpdate = true;
        }

        // ==========================================
        // 7. EXPLOSIONS SIMULATION
        // ==========================================
        for (let i = this.explosions.length - 1; i >= 0; i--) {
            const exp = this.explosions[i];
            exp.age += delta;
            const progress = exp.age / exp.maxAge;

            if (progress >= 1.0) {
                this.scene.remove(exp.points);
                exp.points.geometry.dispose();
                exp.points.material.dispose();
                this.explosions.splice(i, 1);
                continue;
            }

            const pos = exp.points.geometry.attributes.position.array;
            const drag = 1.0 - progress * 0.75;

            for (let j = 0; j < exp.velocities.length; j++) {
                const v = exp.velocities[j];
                pos[j * 3 + 0] += v.x * delta * drag;
                pos[j * 3 + 1] += v.y * delta * drag - (delta * 0.8); // slight gravity
                pos[j * 3 + 2] += v.z * delta * drag;
            }
            exp.points.geometry.attributes.position.needsUpdate = true;
            exp.points.material.opacity = (1.0 - progress) * (1.0 - progress);
            exp.points.material.size = 0.5 + progress * 0.8;
        }

        this.renderer.render(this.scene, this.camera);
    }

    onResize() {
        this.width = this.container.clientWidth || window.innerWidth;
        this.height = this.container.clientHeight || window.innerHeight;
        this.camera.aspect = this.width / this.height;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(this.width, this.height);
    }
}

window.MagicEffectsEngine = MagicEffectsEngine;
