/**
 * Retro Frogger Adventure - Complete Verified Engine
 * Pure Vanilla JS + Canvas-Based FX + Web Audio Synthesis
 */

// ==========================================
// CONFIGURABLE ENGINE VARIABLES
// ==========================================
const CONFIG = {
    gridSize: parseInt(getComputedStyle(document.documentElement).getPropertyValue('--grid-size')) || 40,
    cols: 13,
    rows: 13,
    baseSpeedMin: 0.6,
    baseSpeedMax: 1.6,
    difficultyScale: 0.15, 
    winScoreValue: 500,
    timeBonusMax: 200,
    frogSafePadding: 6    
};

const VEHICLE_COLORS = ['#ff477e', '#a855f7', '#06b6d4', '#ff9f1c', '#f94144', '#43aa8b'];

// ==========================================
// GAME STATE
// ==========================================
let state = {
    score: 0,
    highScore: parseInt(localStorage.getItem('frogger_high_score')) || 0,
    currentLevel: 0,
    frog: { x: 6, y: 12, dir: 'UP', onLog: null, logOffsetX: 0, isDead: false },
    lanes: [],
    particles: [],
    lastTime: 0,
    levelTimer: 0
};

// ==========================================
// AUDIO SYNTHESIZER (Web Audio API)
// ==========================================
const AudioFX = {
    ctx: null,
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    },
    play(type) {
        this.init();
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        const now = this.ctx.currentTime;

        switch (type) {
            case 'jump':
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(150, now);
                osc.frequency.exponentialRampToValueAtTime(400, now + 0.1);
                gain.gain.setValueAtTime(0.15, now);
                gain.gain.linearRampToValueAtTime(0.01, now + 0.1);
                osc.start(now); osc.stop(now + 0.1);
                break;
            case 'splash':
                osc.type = 'sine';
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.exponentialRampToValueAtTime(60, now + 0.25);
                gain.gain.setValueAtTime(0.3, now);
                gain.gain.linearRampToValueAtTime(0.01, now + 0.25);
                osc.start(now); osc.stop(now + 0.25);
                break;
            case 'hit':
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.linearRampToValueAtTime(50, now + 0.3);
                gain.gain.setValueAtTime(0.3, now);
                gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
                osc.start(now); osc.stop(now + 0.3);
                break;
            case 'goal':
                osc.type = 'sine';
                osc.frequency.setValueAtTime(300, now);
                osc.frequency.setValueAtTime(450, now + 0.1);
                osc.frequency.setValueAtTime(600, now + 0.2);
                gain.gain.setValueAtTime(0.2, now);
                gain.gain.linearRampToValueAtTime(0.02, now + 0.35);
                osc.start(now); osc.stop(now + 0.35);
                break;
        }
    }
};

// ==========================================
// SETUP & INJECTION
// ==========================================
const board = document.getElementById('game-board');
const fxCanvas = document.getElementById('fx-canvas');
const ctxFX = fxCanvas.getContext('2d');

function resizeCanvas() {
    CONFIG.gridSize = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--grid-size')) || 40;
    fxCanvas.width = CONFIG.gridSize * CONFIG.cols;
    fxCanvas.height = CONFIG.gridSize * CONFIG.rows;
}

function initLanes() {
    board.querySelectorAll('.lane').forEach(el => el.remove());
    board.querySelectorAll('.entity').forEach(el => el.remove());
    state.lanes = [];

    for (let r = 0; r < CONFIG.rows; r++) {
        let type = 'road';
        if (r === 12 || r === 6) type = 'grass';
        else if (r === 0) type = 'goal';
        else if (r >= 1 && r <= 5) type = 'river';

        const laneEl = document.createElement('div');
        laneEl.className = `lane ${type}`;
        laneEl.style.top = `${r * CONFIG.gridSize}px`;
        
        if (type === 'goal') {
            for (let l = 1; l < CONFIG.cols; l += 3) {
                const lp = document.createElement('div');
                lp.className = 'lilypad';
                lp.style.left = `${l * CONFIG.gridSize + 8}px`;
                laneEl.appendChild(lp);
            }
        }
        board.appendChild(laneEl);

        if (type === 'road' || type === 'river') {
            const direction = (r % 2 === 0) ? 1 : -1;
            const speedModifier = CONFIG.baseSpeedMin + Math.random() * (CONFIG.baseSpeedMax - CONFIG.baseSpeedMin);
            
            state.lanes.push({
                y: r,
                type: type,
                dir: direction,
                speed: speedModifier,
                el: laneEl, // Store lane DOM element reference
                entities: []
            });
        }
    }
    populateLaneEntities();
}

function populateLaneEntities() {
    state.lanes.forEach(lane => {
        const laneWidth = CONFIG.cols * CONFIG.gridSize;
        let count = lane.type === 'road' ? 3 : 2; 
        let gap = laneWidth / count;

        for (let i = 0; i < count; i++) {
            let initialX = i * gap + Math.random() * 30;
            createEntity(lane, initialX);
        }
    });
}

function createEntity(lane, xPos) {
    const el = document.createElement('div');
    let subType = '';
    let assignedWidth = CONFIG.gridSize; 

    if (lane.type === 'road') {
        const types = ['car', 'truck', 'van'];
        subType = types[Math.floor(Math.random() * types.length)];
        
        if (subType === 'car') assignedWidth = 45;
        if (subType === 'van') assignedWidth = 55;
        if (subType === 'truck') assignedWidth = 75;
        
        el.style.backgroundColor = VEHICLE_COLORS[Math.floor(Math.random() * VEHICLE_COLORS.length)];
    } else {
        subType = 'log';
        assignedWidth = Math.floor(Math.random() * 40) + 75;
    }

    el.className = `entity ${subType}`;
    el.style.width = `${assignedWidth}px`;
    
    // FIX: Append inside the actual specific lane container
    lane.el.appendChild(el);

    lane.entities.push({
        el: el,
        x: xPos,
        width: assignedWidth, 
        subType: subType
    });
}

// ==========================================
// PARTICLE EFFECTS ENGINE
// ==========================================
function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
        state.particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            radius: Math.random() * 3 + 2,
            alpha: 1, color: color
        });
    }
}

function updateAndRenderParticles() {
    ctxFX.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    for (let i = state.particles.length - 1; i >= 0; i--) {
        let p = state.particles[i];
        p.x += p.vx; p.y += p.vy; p.alpha -= 0.04;
        if (p.alpha <= 0) { state.particles.splice(i, 1); continue; }
        ctxFX.save();
        ctxFX.globalAlpha = p.alpha;
        ctxFX.fillStyle = p.color;
        ctxFX.beginPath();
        ctxFX.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctxFX.fill();
        ctxFX.restore();
    }
}

// ==========================================
// CORE GAME LOGIC & LOOPS
// ==========================================
const frogEl = document.getElementById('frog');

function syncFrogDOM() {
    if (state.frog.isDead) return;

    let visualX = state.frog.x * CONFIG.gridSize + 5;
    let visualY = state.frog.y * CONFIG.gridSize + 5;

    if (state.frog.onLog) {
        visualX = state.frog.onLog.x + state.frog.logOffsetX;
        state.frog.x = Math.round((visualX - 5) / CONFIG.gridSize);
    }

    frogEl.style.left = `${visualX}px`;
    frogEl.style.top = `${visualY}px`;

    let angle = 0;
    if (state.frog.dir === 'RIGHT') angle = 90;
    if (state.frog.dir === 'DOWN') angle = 180;
    if (state.frog.dir === 'LEFT') angle = -90;
    frogEl.style.transform = `rotate(${angle}deg)`;
}

function moveFrog(dx, dy, dirName) {
    if (state.frog.isDead) return;
    AudioFX.play('jump');

    frogEl.classList.remove('idle-bounce');
    frogEl.classList.add('hop-anim');
    setTimeout(() => {
        frogEl.classList.remove('hop-anim');
        if (!state.frog.isDead) frogEl.classList.add('idle-bounce');
    }, 150);

    if (state.frog.onLog) {
        let accurateVisualX = state.frog.onLog.x + state.frog.logOffsetX;
        state.frog.x = Math.round(accurateVisualX / CONFIG.gridSize);
        state.frog.onLog = null; 
    }

    state.frog.dir = dirName;
    let nextX = state.frog.x + dx;
    let nextY = state.frog.y + dy;

    if (nextX >= 0 && nextX < CONFIG.cols) state.frog.x = nextX;
    if (nextY >= 0 && nextY < CONFIG.rows) state.frog.y = nextY;

    let centerX = (state.frog.x * CONFIG.gridSize) + CONFIG.gridSize / 2;
    let centerY = (state.frog.y * CONFIG.gridSize) + CONFIG.gridSize / 2;
    spawnParticles(centerX, centerY, '#fff', 5);

    if (state.frog.y === 0) {
        handleGoalSuccess();
    }
}

function handleGoalSuccess() {
    AudioFX.play('goal');
    const wrap = document.getElementById('screen-wrapper');
    wrap.classList.add('flash-effect');
    setTimeout(() => wrap.classList.remove('flash-effect'), 200);

    let speedBonus = Math.max(0, CONFIG.timeBonusMax - Math.floor(state.levelTimer));
    state.score += CONFIG.winScoreValue + speedBonus;
    if (state.score > state.highScore) {
        state.highScore = state.score;
        localStorage.setItem('frogger_high_score', state.highScore);
    }
    updateScoreUI();
    state.currentLevel++;
    state.levelTimer = 0;
    resetFrogToStart();
}

function handleFrogDeath(type) {
    if (state.frog.isDead) return;
    state.frog.isDead = true;
    AudioFX.play(type === 'water' ? 'splash' : 'hit');

    const fxColor = type === 'water' ? '#4ba3e3' : '#ff477e';
    let fxX = (state.frog.x * CONFIG.gridSize) + CONFIG.gridSize / 2;
    let fxY = (state.frog.y * CONFIG.gridSize) + CONFIG.gridSize / 2;
    if (state.frog.onLog) {
        fxX = (state.frog.onLog.x + state.frog.logOffsetX) + CONFIG.gridSize / 2;
    }
    spawnParticles(fxX, fxY, fxColor, 25);

    const wrap = document.getElementById('screen-wrapper');
    wrap.classList.add('shake-effect');
    setTimeout(() => wrap.classList.remove('shake-effect'), 300);

    frogEl.classList.remove('idle-bounce', 'hop-anim');
    frogEl.classList.add('death-anim');

    setTimeout(() => {
        frogEl.classList.remove('death-anim');
        resetFrogToStart();
    }, 400);
}

function resetFrogToStart() {
    state.frog.x = 6;
    state.frog.y = 12;
    state.frog.onLog = null;
    state.frog.isDead = false;
    state.frog.dir = 'UP';
    frogEl.classList.add('idle-bounce');
    syncFrogDOM();
}

function updateScoreUI() {
    document.getElementById('current-score').innerText = String(state.score).padStart(4, '0');
    document.getElementById('high-score').innerText = String(state.highScore).padStart(4, '0');
}

// ==========================================
// ENGINE UPDATE & HIT DETECTION LOOP
// ==========================================
function gameLoop(timestamp) {
    if (!state.lastTime) state.lastTime = timestamp;
    let dt = (timestamp - state.lastTime) / 16.666; 
    state.lastTime = timestamp;
    state.levelTimer += dt * 0.016; 

    const boardWidth = CONFIG.cols * CONFIG.gridSize;
    let frogSteppingRiver = false;
    let foundLogMatch = null;

    let frogLeft = state.frog.x * CONFIG.gridSize + CONFIG.frogSafePadding;
    if (state.frog.onLog) {
        frogLeft = state.frog.onLog.x + state.frog.logOffsetX + CONFIG.frogSafePadding;
    }
    let frogRight = frogLeft + CONFIG.gridSize - (CONFIG.frogSafePadding * 2);

    state.lanes.forEach(lane => {
        let activeSpeed = lane.speed + (state.currentLevel * CONFIG.difficultyScale);

        lane.entities.forEach(ent => {
            ent.x += lane.dir * activeSpeed * dt;
            let entWidth = ent.width; 

            if (lane.dir === 1 && ent.x > boardWidth) {
                ent.x = -entWidth;
            } else if (lane.dir === -1 && ent.x < -entWidth) {
                ent.x = boardWidth;
            }

            ent.el.style.left = `${ent.x}px`;

            if (!state.frog.isDead && lane.y === state.frog.y) {
                let entLeft = ent.x;
                let entRight = ent.x + entWidth;

                if (frogRight > entLeft && frogLeft < entRight) {
                    if (lane.type === 'road') {
                        handleFrogDeath('road');
                    } else if (lane.type === 'river') {
                        foundLogMatch = ent;
                    }
                }
            }
        });

        if (lane.y === state.frog.y && lane.type === 'river') {
            frogSteppingRiver = true;
        }
    });

    if (!state.frog.isDead && frogSteppingRiver) {
        if (foundLogMatch) {
            if (!state.frog.onLog) {
                let currentVisualX = state.frog.x * CONFIG.gridSize;
                state.frog.logOffsetX = currentVisualX - foundLogMatch.x;
                state.frog.onLog = foundLogMatch;
            }
            let currentFlippedX = state.frog.onLog.x + state.frog.logOffsetX;
            if (currentFlippedX < -10 || currentFlippedX > boardWidth - CONFIG.gridSize + 10) {
                handleFrogDeath('water'); 
            }
        } else {
            handleFrogDeath('water');
        }
    }

    syncFrogDOM();
    updateAndRenderParticles();
    requestAnimationFrame(gameLoop);
}

// ==========================================
// INTERFACES & CONTROLS BINDING
// ==========================================
function setupControls() {
    window.addEventListener('keydown', (e) => {
        if (['ARROWUP', 'ARROWDOWN', 'ARROWLEFT', 'ARROWRIGHT', 'W', 'A', 'S', 'D'].includes(e.key.toUpperCase())) {
            e.preventDefault(); 
        }
        switch (e.key.toUpperCase()) {
            case 'ARROWUP': case 'W': moveFrog(0, -1, 'UP'); break;
            case 'ARROWDOWN': case 'S': moveFrog(0, 1, 'DOWN'); break;
            case 'ARROWLEFT': case 'A': moveFrog(-1, 0, 'LEFT'); break;
            case 'ARROWRIGHT': case 'D': moveFrog(1, 0, 'RIGHT'); break;
        }
    });

    const binds = [
        { id: 'btn-up', dx: 0, dy: -1, dir: 'UP' },
        { id: 'btn-down', dx: 0, dy: 1, dir: 'DOWN' },
        { id: 'btn-left', dx: -1, dy: 0, dir: 'LEFT' },
        { id: 'btn-right', dx: 1, dy: 0, dir: 'RIGHT' }
    ];

    binds.forEach(btn => {
        const el = document.getElementById(btn.id);
        if (el) {
            el.addEventListener('touchstart', (e) => {
                e.preventDefault();
                moveFrog(btn.dx, btn.dy, btn.dir);
            }, { passive: false });
            el.addEventListener('click', () => {
                moveFrog(btn.dx, btn.dy, btn.dir);
            });
        }
    });
}

window.addEventListener('DOMContentLoaded', () => {
    resizeCanvas();
    initLanes();
    updateScoreUI();
    setupControls();
    window.addEventListener('resize', () => {
        resizeCanvas();
        resetFrogToStart();
    });
    requestAnimationFrame(gameLoop);
});