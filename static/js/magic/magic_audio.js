/**
 * Procedural Web Audio Synthesizer for Elemental Magic.
 * Generates rich, dynamic real-time sound effects for Fire, Water, Lightning, and Earth
 * without requiring any external audio files.
 */

class MagicAudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.isMuted = false;
        this.isInitialized = false;

        // Sustained audio loop nodes
        this.activeLoopType = null;
        this.loopNodes = {};

        // Shared noise buffers
        this.noiseBuffers = {};
    }

    /** Initialize AudioContext on first user interaction */
    init() {
        if (this.isInitialized) return;
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
            this.masterGain.connect(this.ctx.destination);

            this._generateNoiseBuffers();
            this.isInitialized = true;
            console.log("[MagicAudio] Procedural Web Audio Engine initialized.");
        } catch (e) {
            console.warn("[MagicAudio] AudioContext init failed:", e);
        }
    }

    _generateNoiseBuffers() {
        const sampleRate = this.ctx.sampleRate;
        const length = sampleRate * 3; // 3 second looping buffer

        // White Noise
        const whiteBuffer = this.ctx.createBuffer(1, length, sampleRate);
        const whiteData = whiteBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            whiteData[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffers.white = whiteBuffer;

        // Pink / Brown Noise for rumble and fire
        const brownBuffer = this.ctx.createBuffer(1, length, sampleRate);
        const brownData = brownBuffer.getChannelData(0);
        let lastOut = 0.0;
        for (let i = 0; i < length; i++) {
            const white = Math.random() * 2 - 1;
            lastOut = (lastOut + (0.02 * white)) / 1.02;
            brownData[i] = lastOut * 3.5;
        }
        this.noiseBuffers.brown = brownBuffer;
    }

    setMuted(mute) {
        this.isMuted = mute;
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(mute ? 0 : 0.7, this.ctx.currentTime);
        }
    }

    toggleMute() {
        this.setMuted(!this.isMuted);
        return this.isMuted;
    }

    ensureContext() {
        if (!this.ctx) this.init();
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    // ==========================================
    // ELEMENT ACTIVATION CHIMES (Magical Bell)
    // ==========================================
    playActivation(element) {
        if (this.isMuted || !this.ctx) return;
        this.ensureContext();
        const now = this.ctx.currentTime;

        // Elemental chord frequencies
        const chords = {
            FIRE: [220, 277.18, 329.63, 440],       // A major / warm fire
            WATER: [261.63, 329.63, 392, 523.25],   // C major 9th / fluid flow
            LIGHTNING: [293.66, 440, 587.33, 880],   // D energetic electric fifths
            EARTH: [130.81, 196.0, 261.63, 392],     // Low C power chord / deep stone
        };

        const freqs = chords[element] || chords.FIRE;
        freqs.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = element === 'LIGHTNING' ? 'sawtooth' : (element === 'FIRE' ? 'triangle' : 'sine');
            osc.frequency.setValueAtTime(freq, now + idx * 0.04);
            osc.frequency.exponentialRampToValueAtTime(freq * 1.05, now + 0.8);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.12, now + 0.05 + idx * 0.03);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

            osc.connect(gain);
            gain.connect(this.masterGain);

            osc.start(now + idx * 0.04);
            osc.stop(now + 1.3);
        });
    }

    // ==========================================
    // SUSTAINED LOOPS (Crackle, Flow, Buzz, Rumble)
    // ==========================================
    updateSustainedLoop(element, intensity = 1.0, speed = 0.0) {
        if (this.isMuted || !this.ctx) return;
        this.ensureContext();

        if (this.activeLoopType !== element) {
            this.stopSustainedLoop();
            this._startSustainedLoop(element);
        }

        const now = this.ctx.currentTime;
        const nodes = this.loopNodes;
        if (!nodes || !nodes.gain) return;

        // Modulate loop parameters based on hand speed & intensity
        const targetVol = Math.min(0.35, Math.max(0.05, intensity * 0.25 + speed * 0.15));
        nodes.gain.gain.setTargetAtTime(targetVol, now, 0.1);

        if (element === 'FIRE' && nodes.filter) {
            nodes.filter.frequency.setTargetAtTime(600 + speed * 1200, now, 0.1);
        } else if (element === 'WATER' && nodes.filter) {
            nodes.filter.frequency.setTargetAtTime(450 + speed * 800, now, 0.1);
        } else if (element === 'LIGHTNING' && nodes.osc) {
            nodes.osc.frequency.setTargetAtTime(110 + speed * 60 + Math.random() * 20, now, 0.05);
        } else if (element === 'EARTH' && nodes.subOsc) {
            nodes.subOsc.frequency.setTargetAtTime(45 + speed * 15, now, 0.1);
        }
    }

    _startSustainedLoop(element) {
        if (!this.ctx || !this.noiseBuffers.white) return;
        const now = this.ctx.currentTime;
        this.activeLoopType = element;
        const nodes = {};

        const mainGain = this.ctx.createGain();
        mainGain.gain.setValueAtTime(0.001, now);
        mainGain.gain.linearRampToValueAtTime(0.2, now + 0.3);
        mainGain.connect(this.masterGain);
        nodes.gain = mainGain;

        if (element === 'FIRE') {
            // Brown noise crackle + bandpass
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffers.brown;
            noise.loop = true;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(750, now);
            filter.Q.setValueAtTime(2.5, now);

            noise.connect(filter);
            filter.connect(mainGain);
            noise.start(now);

            nodes.noise = noise;
            nodes.filter = filter;

        } else if (element === 'WATER') {
            // White noise through lowpass filter with subtle modulation
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffers.white;
            noise.loop = true;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(500, now);
            filter.Q.setValueAtTime(3.0, now);

            noise.connect(filter);
            filter.connect(mainGain);
            noise.start(now);

            nodes.noise = noise;
            nodes.filter = filter;

        } else if (element === 'LIGHTNING') {
            // Buzzing sawtooth + noise bursts
            const osc = this.ctx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(110, now);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1800, now);
            filter.Q.setValueAtTime(4.0, now);

            osc.connect(filter);
            filter.connect(mainGain);
            osc.start(now);

            nodes.osc = osc;
            nodes.filter = filter;

        } else if (element === 'EARTH') {
            // Deep 50Hz sub bass rumble + filtered noise
            const subOsc = this.ctx.createOscillator();
            subOsc.type = 'triangle';
            subOsc.frequency.setValueAtTime(50, now);

            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffers.brown;
            noise.loop = true;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(180, now);

            subOsc.connect(mainGain);
            noise.connect(filter);
            filter.connect(mainGain);

            subOsc.start(now);
            noise.start(now);

            nodes.subOsc = subOsc;
            nodes.noise = noise;
            nodes.filter = filter;
        }

        this.loopNodes = nodes;
    }

    stopSustainedLoop() {
        if (!this.loopNodes || !this.ctx) return;
        const now = this.ctx.currentTime;
        if (this.loopNodes.gain) {
            try {
                this.loopNodes.gain.gain.linearRampToValueAtTime(0.0001, now + 0.2);
            } catch (e) {}
        }
        setTimeout(() => {
            if (this.loopNodes) {
                if (this.loopNodes.noise) try { this.loopNodes.noise.stop(); } catch(e) {}
                if (this.loopNodes.osc) try { this.loopNodes.osc.stop(); } catch(e) {}
                if (this.loopNodes.subOsc) try { this.loopNodes.subOsc.stop(); } catch(e) {}
            }
            this.loopNodes = {};
            this.activeLoopType = null;
        }, 220);
    }

    // ==========================================
    // EXPLOSIONS & MAGICAL IMPACTS
    // ==========================================
    playExplosion(element) {
        if (this.isMuted || !this.ctx) return;
        this.ensureContext();
        const now = this.ctx.currentTime;

        if (element === 'FIRE') {
            // Fire explosion: Low frequency sine drop + huge noise burst
            const sub = this.ctx.createOscillator();
            const subGain = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(180, now);
            sub.frequency.exponentialRampToValueAtTime(32, now + 0.8);
            subGain.gain.setValueAtTime(0.6, now);
            subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
            sub.connect(subGain);
            subGain.connect(this.masterGain);
            sub.start(now);
            sub.stop(now + 1.3);

            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffers.brown;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(2500, now);
            filter.frequency.exponentialRampToValueAtTime(120, now + 1.2);
            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.5, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
            noise.connect(filter);
            filter.connect(nGain);
            nGain.connect(this.masterGain);
            noise.start(now);
            noise.stop(now + 1.5);

        } else if (element === 'WATER') {
            // Water splash & geyser: Suction chirps followed by foaming noise
            const osc = this.ctx.createOscillator();
            const oscGain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(600, now);
            osc.frequency.exponentialRampToValueAtTime(150, now + 0.4);
            oscGain.gain.setValueAtTime(0.35, now);
            oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
            osc.connect(oscGain);
            oscGain.connect(this.masterGain);
            osc.start(now);
            osc.stop(now + 0.65);

            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffers.white;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1200, now);
            filter.Q.setValueAtTime(2.0, now);
            filter.frequency.exponentialRampToValueAtTime(300, now + 0.9);
            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.45, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
            noise.connect(filter);
            filter.connect(nGain);
            nGain.connect(this.masterGain);
            noise.start(now);
            noise.stop(now + 1.1);

        } else if (element === 'LIGHTNING') {
            // Thunder strike: Instant distorted crack + sub boom + rumble
            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffers.white;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.setValueAtTime(2000, now);
            filter.frequency.exponentialRampToValueAtTime(80, now + 0.3);
            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.7, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
            noise.connect(filter);
            filter.connect(nGain);
            nGain.connect(this.masterGain);
            noise.start(now);
            noise.stop(now + 1.9);

            const sub = this.ctx.createOscillator();
            const subGain = this.ctx.createGain();
            sub.type = 'sawtooth';
            sub.frequency.setValueAtTime(95, now);
            sub.frequency.exponentialRampToValueAtTime(28, now + 0.9);
            subGain.gain.setValueAtTime(0.5, now);
            subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
            sub.connect(subGain);
            subGain.connect(this.masterGain);
            sub.start(now);
            sub.stop(now + 1.7);

        } else if (element === 'EARTH') {
            // Earth shockwave: Massive seismic punch + shattering stones
            const sub = this.ctx.createOscillator();
            const subGain = this.ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(120, now);
            sub.frequency.exponentialRampToValueAtTime(25, now + 1.2);
            subGain.gain.setValueAtTime(0.7, now);
            subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
            sub.connect(subGain);
            subGain.connect(this.masterGain);
            sub.start(now);
            sub.stop(now + 1.7);

            const noise = this.ctx.createBufferSource();
            noise.buffer = this.noiseBuffers.brown;
            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(600, now);
            filter.frequency.exponentialRampToValueAtTime(90, now + 1.4);
            const nGain = this.ctx.createGain();
            nGain.gain.setValueAtTime(0.6, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 1.8);
            noise.connect(filter);
            filter.connect(nGain);
            nGain.connect(this.masterGain);
            noise.start(now);
            noise.stop(now + 1.9);
        }
    }
}

window.MagicAudioEngine = MagicAudioEngine;
