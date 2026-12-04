/**
 * Advanced Hand Gesture Detector for Elemental Magic.
 * Robustly classifies Fists, Open Palms, Handedness, and Gesture Transitions with EMA smoothing.
 */

class MagicGestureDetector {
    constructor() {
        // Configuration
        this.smoothingFactor = 0.35; // EMA smoothing (0.0 = freeze, 1.0 = raw)
        this.mirrorHands = false;    // User toggle for handedness inversion

        // Smoothed state for each hand
        this.hands = {
            right: {
                present: false,
                rawPos: { x: 0.5, y: 0.5, z: 0 },
                pos: { x: 0.5, y: 0.5, z: 0 },
                prevPos: { x: 0.5, y: 0.5 },
                velocity: { x: 0, y: 0 },
                speed: 0,
                isFist: false,
                isOpen: false,
                curledCount: 0,
                landmarks: null,
                confidence: 0
            },
            left: {
                present: false,
                rawPos: { x: 0.5, y: 0.5, z: 0 },
                pos: { x: 0.5, y: 0.5, z: 0 },
                prevPos: { x: 0.5, y: 0.5 },
                velocity: { x: 0, y: 0 },
                speed: 0,
                isFist: false,
                isOpen: false,
                curledCount: 0,
                landmarks: null,
                confidence: 0
            }
        };

        // State Machine
        this.activeElement = null; // 'FIRE', 'WATER', 'LIGHTNING', 'EARTH', null
        this.elementHoldTime = 0;
        this.lastElementChange = Date.now();
        this.lastExplosionTime = 0;
        this.explosionCooldown = 550; // ms

        // Previous gesture history for transition triggers
        this.prevGestures = {
            right: 'NONE', // 'FIST', 'OPEN', 'OTHER'
            left: 'NONE'
        };

        // Debounce buffers
        this.candidateElement = null;
        this.candidateFrames = 0;
        this.REQUIRED_CANDIDATE_FRAMES = 3;
    }

    /**
     * Process landmarks from MediaPipe Hands.
     * @param {Object} results - MediaPipe Hands results object containing multiHandLandmarks & multiHandedness
     * @returns {Object} { activeElement, triggerExplosion, hands, stats }
     */
    process(results) {
        const now = Date.now();
        let triggerExplosion = null;

        // Reset presence
        this.hands.right.present = false;
        this.hands.left.present = false;

        if (results && results.multiHandLandmarks && results.multiHandedness) {
            for (let i = 0; i < results.multiHandLandmarks.length; i++) {
                const landmarks = results.multiHandLandmarks[i];
                const handednessInfo = results.multiHandedness[i];
                let label = handednessInfo.label; // "Left" or "Right"

                // Apply mirror toggle if necessary
                if (this.mirrorHands) {
                    label = (label === 'Left') ? 'Right' : 'Left';
                }

                // In selfie webcams, MediaPipe's "Left" is the user's right hand in mirror space.
                // Standardize: right hand is key 'right', left is 'left'
                const handKey = (label.toLowerCase() === 'left') ? 'right' : 'left';
                this._updateHand(this.hands[handKey], landmarks, handednessInfo.score);
            }
        }

        const right = this.hands.right;
        const left = this.hands.left;

        // Determine current instantaneous element candidate
        let detected = null;

        if (right.present && left.present) {
            // Both hands present
            if (right.isFist && left.isFist) {
                detected = 'EARTH';
            } else if (right.isOpen && left.isOpen) {
                detected = 'LIGHTNING';
            } else if (right.isFist && !left.isFist) {
                detected = 'FIRE';
            } else if (left.isOpen && !right.isOpen) {
                detected = 'WATER';
            }
        } else if (right.present && !left.present) {
            // Only right hand present
            if (right.isFist) {
                detected = 'FIRE';
            }
        } else if (left.present && !right.present) {
            // Only left hand present
            if (left.isOpen) {
                detected = 'WATER';
            }
        }

        // Debounce element switching
        if (detected === this.candidateElement) {
            this.candidateFrames++;
        } else {
            this.candidateElement = detected;
            this.candidateFrames = 1;
        }

        let elementChanged = false;
        if (this.candidateFrames >= this.REQUIRED_CANDIDATE_FRAMES && this.activeElement !== this.candidateElement) {
            this.activeElement = this.candidateElement;
            this.elementHoldTime = 0;
            this.lastElementChange = now;
            elementChanged = true;
        } else if (this.activeElement) {
            this.elementHoldTime = now - this.lastElementChange;
        }

        // ==========================================
        // ACTION / EXPLOSION TRANSITION TRIGGERS
        // ==========================================
        const canTrigger = (now - this.lastExplosionTime) > this.explosionCooldown;

        // 1. FIRE: Right hand FIST -> OPEN
        if (this.prevGestures.right === 'FIST' && right.isOpen && canTrigger) {
            triggerExplosion = 'FIRE';
            this.lastExplosionTime = now;
        }

        // 2. WATER: Left hand OPEN -> FIST
        if (this.prevGestures.left === 'OPEN' && left.isFist && canTrigger) {
            triggerExplosion = 'WATER';
            this.lastExplosionTime = now;
        }

        // 3. LIGHTNING: Both hands OPEN and brought together
        if (right.present && left.present && right.isOpen && left.isOpen && canTrigger) {
            const dx = right.pos.x - left.pos.x;
            const dy = right.pos.y - left.pos.y;
            const dist = Math.hypot(dx, dy);
            // Hands clapping or coming within 0.16 screen units
            if (dist < 0.16) {
                triggerExplosion = 'LIGHTNING';
                this.lastExplosionTime = now;
            }
        }

        // 4. EARTH: Both hands FISTS -> Both hands OPEN
        if (this.prevGestures.right === 'FIST' && this.prevGestures.left === 'FIST' &&
            right.isOpen && left.isOpen && canTrigger) {
            triggerExplosion = 'EARTH';
            this.lastExplosionTime = now;
        }

        // Update previous gesture states
        if (right.present) {
            this.prevGestures.right = right.isFist ? 'FIST' : (right.isOpen ? 'OPEN' : 'OTHER');
        } else {
            this.prevGestures.right = 'NONE';
        }

        if (left.present) {
            this.prevGestures.left = left.isFist ? 'FIST' : (left.isOpen ? 'OPEN' : 'OTHER');
        } else {
            this.prevGestures.left = 'NONE';
        }

        return {
            activeElement: this.activeElement,
            elementChanged: elementChanged,
            triggerExplosion: triggerExplosion,
            hands: this.hands,
            stats: {
                rightPresent: right.present,
                leftPresent: left.present,
                rightFist: right.isFist,
                rightOpen: right.isOpen,
                leftFist: left.isFist,
                leftOpen: left.isOpen,
                holdTime: this.elementHoldTime
            }
        };
    }

    _updateHand(hand, landmarks, confidence) {
        hand.present = true;
        hand.landmarks = landmarks;
        hand.confidence = confidence;

        // Palm Center: Average of Wrist(0), Index_MCP(5), Middle_MCP(9), Pinky_MCP(17)
        const p0 = landmarks[0];
        const p5 = landmarks[5];
        const p9 = landmarks[9];
        const p17 = landmarks[17];

        const rawX = (p0.x + p5.x + p9.x + p17.x) * 0.25;
        const rawY = (p0.y + p5.y + p9.y + p17.y) * 0.25;
        const rawZ = (p0.z + p5.z + p9.z + p17.z) * 0.25;

        hand.rawPos = { x: rawX, y: rawY, z: rawZ };

        // Exponential Moving Average (EMA) position smoothing
        const alpha = this.smoothingFactor;
        const prevX = hand.pos.x;
        const prevY = hand.pos.y;

        hand.pos.x = hand.pos.x * (1 - alpha) + rawX * alpha;
        hand.pos.y = hand.pos.y * (1 - alpha) + rawY * alpha;
        hand.pos.z = hand.pos.z * (1 - alpha) + rawZ * alpha;

        // Velocity & speed
        hand.velocity.x = hand.pos.x - prevX;
        hand.velocity.y = hand.pos.y - prevY;
        hand.speed = Math.hypot(hand.velocity.x, hand.velocity.y) * 60; // normalized speed per second

        // Finger Curl Analysis
        // Distances from tips (8, 12, 16, 20) to wrist (0) vs PIP (6, 10, 14, 18) to wrist (0)
        const d = (i, j) => {
            const dx = landmarks[i].x - landmarks[j].x;
            const dy = landmarks[i].y - landmarks[j].y;
            return Math.hypot(dx, dy);
        };

        const indexCurled = d(8, 0) < d(6, 0) * 1.08;
        const middleCurled = d(12, 0) < d(10, 0) * 1.08;
        const ringCurled = d(16, 0) < d(14, 0) * 1.08;
        const pinkyCurled = d(20, 0) < d(18, 0) * 1.08;

        let curledCount = 0;
        if (indexCurled) curledCount++;
        if (middleCurled) curledCount++;
        if (ringCurled) curledCount++;
        if (pinkyCurled) curledCount++;

        hand.curledCount = curledCount;
        hand.isFist = (curledCount >= 3);
        hand.isOpen = (curledCount <= 1);
    }
}

window.MagicGestureDetector = MagicGestureDetector;
