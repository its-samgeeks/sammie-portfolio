/* ==========================================================================
   NEON RHYTHM PIANO - EASIER GAMEPLAY PRODUCTION ENGINE
   ========================================================================== */

/* ========= DOM REFERENCES & HUD NODE INJECTIONS ========= */
const menuScreen = document.getElementById("menuScreen");
const gameScreen = document.getElementById("gameScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const menuButton = document.getElementById("menuButton");
const fullscreenButton = document.getElementById("fullscreenButton");
const difficultySelect = document.getElementById("difficulty");
const offsetSlider = document.getElementById("offsetSlider");
const offsetValue = document.getElementById("offsetValue");
const scoreElement = document.getElementById("score");
const comboElement = document.getElementById("combo");
const accuracyElement = document.getElementById("accuracy");
const maxComboElement = document.getElementById("maxCombo");
const healthBar = document.getElementById("healthBar");
const gameBoard = document.getElementById("gameBoard");
const lanes = document.querySelectorAll(".lane");
const judgementText = document.getElementById("judgementText");
const comboPopup = document.getElementById("comboPopup");
const particleContainer = document.getElementById("particleContainer");
const pauseOverlay = document.getElementById("pauseOverlay");
const bestScoreElement = document.getElementById("bestScore");
const finalScoreElement = document.getElementById("finalScore");
const finalAccuracyElement = document.getElementById("finalAccuracy");
const finalMaxComboElement = document.getElementById("finalMaxCombo");
const finalRankElement = document.getElementById("finalRank");
const mobileButtons = document.querySelectorAll(".mobileKey");

let songDisplayNode = document.getElementById("songDisplayNode");
if (!songDisplayNode) {
    songDisplayNode = document.createElement("div");
    songDisplayNode.id = "songDisplayNode";
    songDisplayNode.style.cssText = "position:absolute; top:20px; left:20px; font-family:sans-serif; color:#fff; font-size:1.2rem; font-weight:bold; letter-spacing:1px; text-shadow:0 0 8px #55e9ff; z-index:10;";
    gameScreen.appendChild(songDisplayNode);
}

/* ========= GLOBAL SYSTEM CONSTANTS (WIDER ACCURACY HIT WINDOWS) ========= */
const LANE_KEYS = ["d", "f", "j", "k"];
// CHANGED: Expanded window sizes (Perfect from 50ms -> 90ms, Great to 160ms, Good to 240ms)
const TIMING_WINDOWS = { PERFECT: 90, GREAT: 160, GOOD: 240 };
const ACCURACY_VALUES = { PERFECT: 1.0, GREAT: 0.8, GOOD: 0.5, MISS: 0 };
const SCORE_VALUES = { PERFECT: 300, GREAT: 200, GOOD: 100, MISS: 0 };
const LANE_FREQUENCIES = [261.63, 293.66, 329.63, 349.23];

const SONGS = [
    { name: "Classical Dreams", bpm: 96, style: "classical", melodyScale: [0, 2, 4, 5, 7, 9, 11], chordRoots: [0, 5, 3, 4] },
    { name: "Neon Rush", bpm: 132, style: "arcade", melodyScale: [0, 2, 4, 7, 9], chordRoots: [0, 4, 5, 3] },
    { name: "Beatstorm", bpm: 168, style: "drop", melodyScale: [0, 2, 3, 5, 7, 8, 10], chordRoots: [0, 6, 3, 4] }
];

/* ========= THE SYSTEM GAME STATE ENGINE ========= */
const state = {
    running: false,
    paused: false,
    gameOver: false,
    score: 0,
    combo: 0,
    maxCombo: 0,
    health: 100,
    accuracyTotal: 0,
    totalHits: 0,
    lastFrame: 0,
    elapsed: 0,
    songTime: 0,
    audioStartTime: 0, 
    pauseDurationOffset: 0,
    pauseTimeAnchor: 0,
    timingOffset: 0,
    difficulty: "medium",
    currentSong: null,
    beatInterval: 0,
    // CHANGED: Base values relaxed for beginner calibration setup profile
    spawnLeadTime: 2.8,
    noteSpeed: 200,
    baseNoteSpeed: 200, 
    beatmapIndex: 0,
    activeKeys: {},
    notes: [],
    particles: [],
    activeHoldData: { 0: null, 1: null, 2: null, 3: null },
    dropActive: false,
    dropEndTime: 0
};

let audioContext = null;
let masterGain = null;
let musicStarted = false;
let musicInterval = null;
let chordIndex = 0;
let melodyIndex = 0;

/* ========= PERSISTENT STORAGE HANDLERS ========= */
(function initializePersistentPreferences() {
    const localDiff = localStorage.getItem("neon_difficulty");
    const localOffset = localStorage.getItem("neon_offset");
    const savedBest = localStorage.getItem("neonBestScore");

    if (savedBest && bestScoreElement) bestScoreElement.textContent = savedBest;
    if (localDiff && difficultySelect) difficultySelect.value = localDiff;
    if (localOffset && offsetSlider) {
        offsetSlider.value = localOffset;
        if (offsetValue) offsetValue.textContent = `${localOffset} ms`;
    }
})();

// CHANGED: Lowered speed configurations and increased spawn window lead times for all tiers
function applyDifficulty() {
    switch (state.difficulty) {
        case "easy":   state.baseNoteSpeed = 160; state.spawnLeadTime = 3.5; break;
        case "medium": state.baseNoteSpeed = 210; state.spawnLeadTime = 2.8; break;
        case "hard":   state.baseNoteSpeed = 290; state.spawnLeadTime = 2.1; break;
    }
    state.noteSpeed = state.baseNoteSpeed;
}

function chooseSong() {
    const randomIndex = Math.floor(Math.random() * SONGS.length);
    state.currentSong = SONGS[randomIndex];
    state.beatInterval = 60 / state.currentSong.bpm;
    songDisplayNode.textContent = state.currentSong.name; 
}

function showScreen(screen) {
    menuScreen.classList.remove("active");
    gameScreen.classList.remove("active");
    gameOverScreen.classList.remove("active");
    screen.classList.add("active");
}

function resetGame() {
    state.score = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.health = 100;
    state.accuracyTotal = 0;
    state.totalHits = 0;
    state.elapsed = 0;
    state.songTime = 0;
    state.audioStartTime = 0;
    state.pauseDurationOffset = 0;
    state.beatmapIndex = 0;
    state.gameOver = false;
    state.dropActive = false;
    state.dropEndTime = 0;
    state.activeKeys = {};
    state.activeHoldData = { 0: null, 1: null, 2: null, 3: null };

    state.notes.forEach(n => n.destroy());
    state.notes = [];
    state.particles = [];
    
    particleContainer.innerHTML = "";
    healthBar.style.width = "100%";
    judgementText.textContent = "";
    comboPopup.textContent = "";
    
    lanes.forEach(l => l.classList.remove("active"));
    updateHUD();
}

/* ========= CORE ENGINE RUN TIME LOGIC ========= */
function startGame() {
    resetGame();
    state.difficulty = difficultySelect.value;
    state.timingOffset = Number(offsetSlider.value);
    
    localStorage.setItem("neon_difficulty", state.difficulty);
    localStorage.setItem("neon_offset", state.timingOffset);
    
    applyDifficulty();
    chooseSong();
    
    state.running = true;
    state.paused = false;
    state.lastFrame = performance.now();
    
    showScreen(gameScreen);
    initializeAudio();
    generateBeatmap();
    
    if (audioContext) state.audioStartTime = audioContext.currentTime;
    
    startMusicEngine();
    requestAnimationFrame(gameLoop);
}

function gameLoop(timestamp) {
    if (!state.running) return;
    if (state.paused) {
        state.lastFrame = timestamp;
        requestAnimationFrame(gameLoop);
        return;
    }
    
    const delta = (timestamp - state.lastFrame) / 1000;
    state.lastFrame = timestamp;
    state.elapsed += delta;
    
    if (audioContext) {
        state.songTime = (audioContext.currentTime - state.audioStartTime) - state.pauseDurationOffset;
    } else {
        state.songTime += delta;
    }
    
    updateNotes(delta);
    updateParticles(delta);
    updateDynamicBeatDrops(); 
    scheduleNotes();
    updateHUD();
    
    requestAnimationFrame(gameLoop);
}

function updateHUD() {
    scoreElement.textContent = state.score;
    comboElement.textContent = state.combo;
    maxComboElement.textContent = state.maxCombo;
    const accuracy = state.totalHits === 0 ? 100 : Math.round((state.accuracyTotal / state.totalHits) * 100);
    accuracyElement.textContent = accuracy + "%";
    healthBar.style.width = `${state.health}%`;
}

/* ========= NOTE SYSTEM: SCROLLS TOP -> BOTTOM ========= */
class Note {
    constructor(lane, hitTime, holdDuration = 0) {
        this.lane = lane;
        this.hitTime = hitTime;
        this.holdDuration = holdDuration;
        this.isHold = holdDuration > 0;
        this.hit = false;
        this.holdActive = false; 
        this.holdCompleted = false;
        this.missed = false;
        
        this.element = document.createElement("div");
        this.element.className = "note";
        
        if (this.isHold) {
            this.element.classList.add("hold");
            this.tail = document.createElement("div");
            this.tail.className = "note-tail";
            this.tail.style.height = `${holdDuration * state.noteSpeed}px`;
            this.element.appendChild(this.tail);
            this.tail.style.bottom = "100%";
            this.tail.style.top = "auto";
        }
        
        lanes[this.lane].appendChild(this.element);
        this.updatePosition();
    }
    
    updatePosition() {
        const timeUntilHit = this.hitTime - state.songTime;
        const boardHeight = gameBoard.clientHeight - 90; 
        
        const progress = 1 - (timeUntilHit / state.spawnLeadTime);
        let y = progress * boardHeight;
        
        if (this.isHold && this.holdActive) {
            this.element.style.top = `${boardHeight}px`;
            const totalHoldLength = this.holdDuration;
            const remainingHold = (this.hitTime + totalHoldLength) - state.songTime;
            const pct = Math.max(0, Math.min(1, remainingHold / totalHoldLength));
            this.tail.style.transform = `scaleY(${pct})`;
            this.tail.style.transformOrigin = "bottom center";
        } else {
            this.element.style.top = `${y}px`;
        }
    }
    
    destroy() {
        if (this.element && this.element.parentNode) this.element.remove();
    }
}

/* ========= BEATMAP PROCEDURAL ENGINE ========= */
let beatmap = [];
function generateBeatmap() {
    beatmap = [];
    const song = state.currentSong;
    const beat = 60 / song.bpm;
    let currentTime = 2.5;
    const totalLength = 60.0;
    let lastNoteTime = [0, 0, 0, 0];
    // CHANGED: Expanded protection spacing limits (0.18 -> 0.32) to prevent layout density clumps
    const safetyBuffer = 0.32;

    while (currentTime < totalLength) {
        let lane = Math.floor(Math.random() * 4);
        if (currentTime - lastNoteTime[lane] < safetyBuffer) {
            currentTime += 0.05;
            continue;
        }
        
        let holdDuration = 0;
        let increment = beat;
        
        switch (song.style) {
            case "classical":
                if (Math.random() < 0.12) holdDuration = beat * 2;
                increment = beat;
                break;
            case "arcade":
                if (Math.random() < 0.18) holdDuration = beat;
                increment = beat; // CHANGED: Standardized steps to avoid fast rapid bursts
                break;
            case "drop":
                if (Math.random() < 0.25) holdDuration = beat * 1.5;
                increment = beat; // CHANGED: Eliminated split-beat divisions for easy tracking
                break;
        }
        
        beatmap.push({ lane, time: currentTime, hold: holdDuration });
        lastNoteTime[lane] = currentTime + holdDuration;
        currentTime += increment;
    }
    beatmap.sort((a, b) => a.time - b.time);
    state.beatmapIndex = 0;
}

function scheduleNotes() {
    while (state.beatmapIndex < beatmap.length) {
        const next = beatmap[state.beatmapIndex];
        if (next.time - state.songTime <= state.spawnLeadTime) {
            state.notes.push(new Note(next.lane, next.time, next.hold));
            state.beatmapIndex++;
        } else {
            break;
        }
    }
    if (state.beatmapIndex >= beatmap.length && state.notes.length === 0) {
        let holdRunning = false;
        for (let l = 0; l < 4; l++) { if (state.activeHoldData[l]) holdRunning = true; }
        if (!holdRunning) endGame();
    }
}

function updateNotes(delta) {
    for (let i = state.notes.length - 1; i >= 0; i--) {
        const note = state.notes[i];
        
        if (note.isHold && note.holdActive) {
            note.updatePosition();
            if (!state.activeKeys[LANE_KEYS[note.lane]]) {
                note.holdActive = false;
                registerMiss();
                note.destroy();
                state.notes.splice(i, 1);
                state.activeHoldData[note.lane] = null;
                continue;
            }
            if (state.songTime >= note.hitTime + note.holdDuration) {
                note.holdActive = false;
                note.holdCompleted = true;
                registerHit("PERFECT", note.lane);
                note.destroy();
                state.notes.splice(i, 1);
                state.activeHoldData[note.lane] = null;
            }
            continue;
        }
        
        note.updatePosition();
        if (!note.hit && state.songTime > note.hitTime + (TIMING_WINDOWS.GOOD / 1000)) {
            note.missed = true;
            registerMiss();
            note.destroy();
            state.notes.splice(i, 1);
        }
    }
}

/* ========= SCORING & INPUT MANAGERS ========= */
function hitNote(laneIndex) {
    let target = null;
    let targetIndex = -1;
    let smallestDiff = Infinity;
    
    for (let i = 0; i < state.notes.length; i++) {
        const note = state.notes[i];
        if (note.lane !== laneIndex || note.hit || note.holdActive) continue;
        
        const diff = Math.abs((state.songTime - note.hitTime) * 1000 - state.timingOffset);
        if (diff < smallestDiff) {
            smallestDiff = diff;
            target = note;
            targetIndex = i;
        }
    }
    
    if (!target || smallestDiff > TIMING_WINDOWS.GOOD) return; 
    
    let judgement = "GOOD";
    if (smallestDiff <= TIMING_WINDOWS.PERFECT) judgement = "PERFECT";
    else if (smallestDiff <= TIMING_WINDOWS.GREAT) judgement = "GREAT";
    
    target.hit = true;
    if (target.isHold) {
        target.holdActive = true;
        state.activeHoldData[laneIndex] = target;
        showJudgement(judgement);
    } else {
        target.destroy();
        state.notes.splice(targetIndex, 1);
        registerHit(judgement, laneIndex);
    }
}

function registerHit(judgement, lane) {
    if (state.gameOver) return;
    state.score += SCORE_VALUES[judgement];
    state.combo++;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    state.totalHits++;
    state.accuracyTotal += ACCURACY_VALUES[judgement];
    
    // CHANGED: Made health restoration slightly more supportive on misses recovery
    let healthGain = 0.5;
    if (judgement === "PERFECT") healthGain = 1.5;
    else if (judgement === "GREAT") healthGain = 1.0;
    state.health = Math.min(100, state.health + healthGain);
    
    showJudgement(judgement);
    updateMilestonePopups(); 
    createParticles(lane);
}

function registerMiss() {
    if (state.gameOver) return;
    state.combo = 0;
    state.totalHits++;
    state.health -= 8; // CHANGED: Reduced miss hit damage points penalty (12 -> 8)
    showJudgement("MISS");
    
    gameBoard.classList.remove("shake");
    void gameBoard.offsetWidth;
    gameBoard.classList.add("shake");
    
    if (state.health <= 0) {
        state.health = 0;
        endGame();
    }
}

/* ========= GRAPHICS OPTIMIZATIONS ========= */
function showJudgement(text) {
    judgementText.textContent = text;
    judgementText.style.color = { PERFECT: "#55e9ff", GREAT: "#7cff88", GOOD: "#ffe56b", MISS: "#ff6b6b" }[text];
    
    judgementText.getAnimations().forEach(anim => anim.cancel());
    judgementText.animate([
        { transform: 'scale(0.8)', opacity: 0 },
        { transform: 'scale(1.1)', opacity: 1, offset: 0.2 },
        { transform: 'scale(1)', opacity: 1, offset: 0.8 },
        { transform: 'scale(1)', opacity: 0 }
    ], { duration: 600, fill: 'forwards' });
}

function updateMilestonePopups() {
    let message = "";
    if (state.combo === 50) message = "SUPER COMBO";
    else if (state.combo === 100) message = "UNSTOPPABLE";
    else if (state.combo === 150) message = "PIANO GOD";
    
    if (message !== "") {
        comboPopup.textContent = message;
        comboPopup.getAnimations().forEach(anim => anim.cancel());
        comboPopup.animate([
            { transform: 'translateY(20px)', opacity: 0 },
            { transform: 'translateY(-5px)', opacity: 1, offset: 0.1 },
            { transform: 'translateY(0)', opacity: 1, offset: 0.8 },
            { transform: 'translateY(-20px)', opacity: 0 }
        ], { duration: 1000, fill: 'forwards' });
    }
}

/* ========= SOUND ENGINE & DROPS SYNCHRONIZER ========= */
function startMusicEngine() {
    if (musicInterval) clearInterval(musicInterval);
    musicStarted = true;
    chordIndex = 0;
    melodyIndex = 0;
    
    const song = state.currentSong;
    musicInterval = setInterval(() => {
        if (!state.running || state.paused) return;
        if (melodyIndex % 4 === 0) {
            playProceduralChord(song.chordRoots[chordIndex % song.chordRoots.length]);
            chordIndex++;
        }
        if (Math.random() < 0.75) {
            const scaleDegree = song.melodyScale[Math.floor(Math.random() * song.melodyScale.length)];
            playProceduralMelody(scaleDegree);
        }
        melodyIndex++;
    }, state.beatInterval * 500); 
}

function playProceduralChord(rootDegree) {
    if (!audioContext || state.paused) return;
    const baseFreq = 130.81; 
    const semi = Math.pow(2, 1/12);
    const rootFreq = baseFreq * Math.pow(semi, rootDegree);
    [0, 4, 7].forEach((interval, idx) => {
        triggerSynthVoice(rootFreq * Math.pow(semi, interval), 0.12, 0.4, idx * 0.02);
    });
}

function playProceduralMelody(scaleDegree) {
    if (!audioContext || state.paused) return;
    triggerSynthVoice(261.63 * Math.pow(Math.pow(2, 1/12), scaleDegree), 0.18, 0.25);
}

function triggerSynthVoice(frequency, volume, duration, delay = 0) {
    const osc = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    osc.type = state.currentSong.style === "arcade" ? "triangle" : "sine";
    osc.frequency.setValueAtTime(frequency, audioContext.currentTime + delay);
    gainNode.gain.setValueAtTime(0, audioContext.currentTime + delay);
    gainNode.gain.linearRampToValueAtTime(volume, audioContext.currentTime + delay + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + delay + duration);
    osc.connect(gainNode);
    gainNode.connect(masterGain);
    osc.start(audioContext.currentTime + delay);
    osc.stop(audioContext.currentTime + delay + duration);
}

function updateDynamicBeatDrops() {
    if (state.paused || !state.currentSong) return;
    if (state.dropActive && state.songTime >= state.dropEndTime) {
        state.dropActive = false;
        state.noteSpeed = state.baseNoteSpeed;
        gameBoard.classList.remove("drop-active");
    }
    
    const measureDuration = state.beatInterval * 4;
    const currentMeasure = Math.floor(state.songTime / measureDuration);
    
    if (!state.dropActive && currentMeasure > 0 && currentMeasure % 4 === 0) {
        if ((state.songTime % measureDuration) < 0.1) { 
            state.dropActive = true;
            state.dropEndTime = state.songTime + (state.currentSong.style === "drop" ? measureDuration * 2 : measureDuration);
            // CHANGED: Capped beat drops parameters so note speeds stay manageable under pressure
            state.noteSpeed = Math.min(380, state.baseNoteSpeed * (state.currentSong.style === "drop" ? 1.25 : 1.15));
            gameBoard.classList.add("drop-active");
        }
    }
}

/* ========= INPUT LISTENERS (KEYBOARD & TOUCH HANDLERS) ========= */
function pressLane(key) {
    const laneIndex = LANE_KEYS.indexOf(key);
    if (laneIndex === -1) return;
    lanes[laneIndex].classList.add("active");
    state.activeKeys[key] = true;
    hitNote(laneIndex);
    playLaneSound(laneIndex);
}

function releaseLane(key) {
    const laneIndex = LANE_KEYS.indexOf(key);
    if (laneIndex === -1) return;
    lanes[laneIndex].classList.remove("active");
    state.activeKeys[key] = false;
}

document.addEventListener("keydown", event => {
    const key = event.key.toLowerCase();
    if (state.activeKeys[key]) return;
    if (LANE_KEYS.includes(key) && state.running && !state.paused) pressLane(key);
    
    if (event.key === "Escape" && state.running && !state.gameOver) {
        state.paused = !state.paused;
        pauseOverlay.classList.toggle("active", state.paused);
        if (state.paused) {
            state.pauseTimeAnchor = audioContext ? audioContext.currentTime : 0;
            if (audioContext && audioContext.state === "running") audioContext.suspend();
        } else {
            if (audioContext && audioContext.state === "suspended") {
                audioContext.resume();
                state.pauseDurationOffset += (audioContext.currentTime - state.pauseTimeAnchor);
            }
            state.lastFrame = performance.now();
        }
    }
});

document.addEventListener("keyup", event => { releaseLane(event.key.toLowerCase()); });

mobileButtons.forEach(button => {
    button.addEventListener("touchstart", e => {
        e.preventDefault();
        button.classList.add("pressed");
        pressLane(button.dataset.key);
    }, { passive: false });
    button.addEventListener("touchend", e => {
        e.preventDefault();
        button.classList.remove("pressed");
        releaseLane(button.dataset.key);
    }, { passive: false });
    button.addEventListener("touchcancel", e => {
        e.preventDefault();
        button.classList.remove("pressed");
        releaseLane(button.dataset.key);
    }, { passive: false });
});

/* ========= CORE SYSTEM ACTIONS ========= */
startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);
menuButton.addEventListener("click", () => {
    state.running = false;
    if (musicInterval) clearInterval(musicInterval);
    showScreen(menuScreen);
});

fullscreenButton.addEventListener("click", async () => {
    try {
        if (!document.fullscreenElement) {
            await document.documentElement.requestFullscreen();
        } else {
            await document.exitFullscreen();
        }
    } catch (err) { console.warn(err); }
});

offsetSlider.addEventListener("input", () => { offsetValue.textContent = `${offsetSlider.value} ms`; });

if (document.getElementById("volumeSlider")) {
    document.getElementById("volumeSlider").addEventListener("input", (e) => {
        if (masterGain) masterGain.gain.setValueAtTime(e.target.value / 100, audioContext.currentTime);
    });
}

if (document.getElementById("resumeButton")) {
    document.getElementById("resumeButton").addEventListener("click", () => {
        state.paused = false;
        pauseOverlay.classList.remove("active");
        if (audioContext && audioContext.state === "suspended") {
            audioContext.resume();
            state.pauseDurationOffset += (audioContext.currentTime - state.pauseTimeAnchor);
        }
        state.lastFrame = performance.now();
    });
}

function initializeAudio() {
    if (audioContext) {
        if (audioContext.state === "suspended" && !state.paused) audioContext.resume();
        return;
    }
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioContext.createGain();
    masterGain.gain.setValueAtTime(0.6, audioContext.currentTime);
    masterGain.connect(audioContext.destination);
}

function playLaneSound(laneIndex) {
    if (!audioContext) return;
    const osc = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(LANE_FREQUENCIES[laneIndex], audioContext.currentTime);
    gainNode.gain.setValueAtTime(0.35, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.35);
    osc.connect(gainNode);
    gainNode.connect(masterGain);
    osc.start();
    osc.stop(audioContext.currentTime + 0.35);
}

/* ========= PARTICLES CLUSTER GENERATION ========= */
function createParticles(lane) {
    const count = 12;
    const boardHeight = gameBoard.clientHeight - 90;
    const startX = (lane * (gameBoard.clientWidth / 4)) + ((gameBoard.clientWidth / 4) / 2);
    
    for (let i = 0; i < count; i++) {
        const p = document.createElement("div");
        p.className = "particle";
        p.style.cssText = `position:absolute; bottom:90px; left:${startX}px; width:6px; height:6px; background:#55e9ff; border-radius:50%; box-shadow:0 0 6px #55e9ff; pointer-events:none;`;
        particleContainer.appendChild(p);
        
        const angle = (Math.random() * Math.PI) + Math.PI; 
        const speed = 60 + (Math.random() * 100);
        state.particles.push({
            element: p, x: startX, y: boardHeight,
            vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1.0
        });
    }
}

function updateParticles(delta) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.life -= delta * 2.2;
        if (p.life <= 0) {
            p.element.remove();
            state.particles.splice(i, 1);
            continue;
        }
        p.x += p.vx * delta;
        p.y += p.vy * delta;
        p.element.style.left = `${p.x}px`;
        p.element.style.top = `${p.y}px`;
        p.element.style.opacity = p.life;
    }
}

/* ========= MULTI-TRIGGER SHIELDED GAME OVER ========= */
function endGame() {
    if (state.gameOver) return;
    state.gameOver = true;
    state.running = false;
    
    if (musicInterval) {
        clearInterval(musicInterval);
        musicInterval = null;
    }
    musicStarted = false;
    lanes.forEach(l => l.classList.remove("active"));
    
    finalScoreElement.textContent = state.score;
    const finalAccuracy = state.totalHits === 0 ? 100 : Math.round((state.accuracyTotal / state.totalHits) * 100);
    finalAccuracyElement.textContent = finalAccuracy + "%";
    finalMaxComboElement.textContent = state.maxCombo;
    
    let rank = "F";
    if (state.health > 0) {
        if (finalAccuracy >= 96) rank = "S";
        else if (finalAccuracy >= 88) rank = "A";
        else if (finalAccuracy >= 75) rank = "B";
        else if (finalAccuracy >= 60) rank = "C";
        else rank = "D";
    }
    finalRankElement.textContent = rank;
    
    const previousBest = localStorage.getItem("neonBestScore");
    if (!previousBest || state.score > parseInt(previousBest, 10)) {
        localStorage.setItem("neonBestScore", state.score);
        if (bestScoreElement) bestScoreElement.textContent = state.score;
    }
    showScreen(gameOverScreen);
}