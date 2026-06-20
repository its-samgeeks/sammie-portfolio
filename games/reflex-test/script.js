/* =====================================
   Reaction Time Tester
   Part 3a
===================================== */

/* ---------- DOM Elements ---------- */

const startScreen = document.getElementById("start-screen");
const gameScreen = document.getElementById("game-screen");
const resultScreen = document.getElementById("result-screen");

const startBtn = document.getElementById("start-btn");
const playAgainBtn = document.getElementById("play-again-btn");

const signalCircle = document.getElementById("signal-circle");

const statusText = document.getElementById("status-text");
const subStatus = document.getElementById("sub-status");

const resultTitle = document.getElementById("result-title");

const millisecondsDisplay = document.getElementById("milliseconds");
const secondsDisplay = document.getElementById("seconds");

const feedbackDisplay = document.getElementById("feedback");

const bestScoreDisplay = document.getElementById("best-score");
const bestResultDisplay = document.getElementById("best-result");

const currentScoreDisplay = document.getElementById("current-score");

const overlay = document.getElementById("overlay");
const confettiCanvas = document.getElementById("confetti-canvas");
const confettiCtx = confettiCanvas.getContext("2d");


/* ---------- Game State ---------- */

const STATES = {
    IDLE: "idle",
    COUNTDOWN: "countdown",
    READY: "ready",
    RESULT: "result"
};

let gameState = STATES.IDLE;

let reactionStart = 0;
let reactionEnd = 0;

let bestScore = null;

let audioContext = null;


/* ---------- Initialization ---------- */

loadBestScore();
resizeCanvas();

window.addEventListener("resize", resizeCanvas);

startBtn.addEventListener("click", startGame);
playAgainBtn.addEventListener("click", resetGame);

document.addEventListener("keydown", handleSpacePress);


/* ---------- Screen Management ---------- */

function showScreen(screen) {
    startScreen.classList.remove("active");
    gameScreen.classList.remove("active");
    resultScreen.classList.remove("active");

    screen.classList.add("active");
}


/* ---------- Personal Best ---------- */

function loadBestScore() {
    const saved = localStorage.getItem("reactionBest");

    if (saved !== null) {
        bestScore = Number(saved);

        bestScoreDisplay.textContent = `${bestScore} ms`;
        bestResultDisplay.textContent = `${bestScore} ms`;
    } else {
        bestScoreDisplay.textContent = "--";
        bestResultDisplay.textContent = "--";
    }
}

function saveBestScore(score) {
    if (bestScore === null || score < bestScore) {
        bestScore = score;

        localStorage.setItem("reactionBest", score);

        bestScoreDisplay.textContent = `${score} ms`;
        bestResultDisplay.textContent = `${score} ms`;
    }
}


/* ---------- Audio ---------- */

function ensureAudioContext() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playTone(frequency, duration) {
    ensureAudioContext();

    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = frequency;

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    gainNode.gain.setValueAtTime(0.08, audioContext.currentTime);

    oscillator.start();

    oscillator.stop(audioContext.currentTime + duration);

    gainNode.gain.exponentialRampToValueAtTime(
        0.0001,
        audioContext.currentTime + duration
    );
}

function playRedSound() {
    playTone(220, 0.12);
}

function playGreenSound() {
    playTone(660, 0.18);
}


/* ---------- Utility ---------- */

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function resizeCanvas() {
    confettiCanvas.width = window.innerWidth;
    confettiCanvas.height = window.innerHeight;
}


/* ---------- Start Game ---------- */

async function startGame() {

    if (gameState !== STATES.IDLE) {
        return;
    }

    ensureAudioContext();

    gameState = STATES.COUNTDOWN;

    startBtn.disabled = true;

    showScreen(gameScreen);

    signalCircle.className = "signal-circle idle";

    statusText.textContent = "Get Ready...";
    subStatus.textContent = "Wait for the green signal.";

    overlay.style.backgroundColor = "transparent";

    await runCountdown();
}
/* =====================================
   Reaction Time Tester
   Part 3b
===================================== */


/* ---------- Countdown Sequence ---------- */

async function runCountdown() {

    for (let i = 0; i < 3; i++) {

        /* Red Flash */

        signalCircle.className = "signal-circle red";

        overlay.style.backgroundColor =
            "rgba(239, 68, 68, 0.18)";

        statusText.textContent = "Wait...";
        subStatus.textContent =
            `Warning Signal ${i + 1} of 3`;

        playRedSound();

        await sleep(500);


        /* Back to Idle */

        signalCircle.className = "signal-circle idle";

        overlay.style.backgroundColor = "transparent";

        await sleep(300);


        /* False Start Check */

        if (gameState !== STATES.COUNTDOWN) {
            return;
        }
    }

    activateGreenSignal();
}


/* ---------- Green Signal ---------- */

function activateGreenSignal() {

    if (gameState !== STATES.COUNTDOWN) {
        return;
    }

    gameState = STATES.READY;

    signalCircle.className = "signal-circle green";

    overlay.style.backgroundColor =
        "rgba(34, 197, 94, 0.18)";

    statusText.textContent = "PRESS SPACE!";
    subStatus.textContent =
        "NOW! React as quickly as possible.";

    playGreenSound();

    /* High-precision start time */
    reactionStart = performance.now();
}


/* ---------- Keyboard Input ---------- */

function handleSpacePress(event) {

    if (event.code !== "Space") {
        return;
    }

    /* Prevent page scrolling */
    event.preventDefault();


    /* False Start */

    if (gameState === STATES.COUNTDOWN) {

        showFalseStart();

        return;
    }


    /* Valid Reaction */

    if (gameState === STATES.READY) {

        reactionEnd = performance.now();

        const reactionTime =
            Math.round(reactionEnd - reactionStart);

        showResults(reactionTime);

        return;
    }
}


/* ---------- False Start ---------- */

function showFalseStart() {

    gameState = STATES.RESULT;

    signalCircle.className = "signal-circle idle";

    overlay.style.backgroundColor = "transparent";

    showScreen(resultScreen);

    resultTitle.textContent = "TOO SOON!";

    millisecondsDisplay.textContent = "--";

    secondsDisplay.textContent =
        "You pressed before the green signal.";

    feedbackDisplay.textContent =
        "⛔ False Start";

    currentScoreDisplay.textContent = "--";

    bestResultDisplay.textContent =
        bestScore !== null
            ? `${bestScore} ms`
            : "--";

    startBtn.disabled = false;
}
/* =====================================
   Reaction Time Tester
   Part 3c
===================================== */


/* ---------- Results ---------- */

function showResults(reactionTime) {

    gameState = STATES.RESULT;

    signalCircle.className = "signal-circle idle";

    overlay.style.backgroundColor = "transparent";

    showScreen(resultScreen);

    resultTitle.textContent = "Your Reaction Time";

    millisecondsDisplay.textContent =
        `${reactionTime} ms`;

    secondsDisplay.textContent =
        `${(reactionTime / 1000).toFixed(3)} seconds`;

    currentScoreDisplay.textContent =
        `${reactionTime} ms`;


    /* Feedback */

    let feedback = "";

    if (reactionTime < 150) {
        feedback = "⚡ Lightning Reflexes!";
        launchConfetti();
    }
    else if (reactionTime < 250) {
        feedback = "🚀 Excellent!";
    }
    else if (reactionTime < 350) {
        feedback = "👍 Average Human Reaction.";
    }
    else if (reactionTime < 500) {
        feedback = "🐢 A Little Slow.";
    }
    else {
        feedback = "😴 Were you sleeping?";
    }

    feedbackDisplay.textContent = feedback;


    /* Personal Best */

    saveBestScore(reactionTime);

    bestResultDisplay.textContent =
        bestScore !== null
            ? `${bestScore} ms`
            : "--";

    startBtn.disabled = false;
}


/* ---------- Confetti ---------- */

function launchConfetti() {

    const particles = [];

    for (let i = 0; i < 120; i++) {
        particles.push({
            x: Math.random() * confettiCanvas.width,
            y: -20 - Math.random() * 200,

            vx: (Math.random() - 0.5) * 6,
            vy: Math.random() * 4 + 2,

            size: Math.random() * 8 + 4,

            color: `hsl(${Math.random() * 360}, 100%, 60%)`,

            rotation: Math.random() * Math.PI * 2,
            rotationSpeed: (Math.random() - 0.5) * 0.3
        });
    }

    const duration = 2500;
    const startTime = performance.now();

    function animate(now) {

        confettiCtx.clearRect(
            0,
            0,
            confettiCanvas.width,
            confettiCanvas.height
        );

        particles.forEach(particle => {

            particle.x += particle.vx;
            particle.y += particle.vy;

            particle.rotation += particle.rotationSpeed;

            confettiCtx.save();

            confettiCtx.translate(
                particle.x,
                particle.y
            );

            confettiCtx.rotate(
                particle.rotation
            );

            confettiCtx.fillStyle =
                particle.color;

            confettiCtx.fillRect(
                -particle.size / 2,
                -particle.size / 2,
                particle.size,
                particle.size
            );

            confettiCtx.restore();
        });

        if (now - startTime < duration) {
            requestAnimationFrame(animate);
        } else {
            confettiCtx.clearRect(
                0,
                0,
                confettiCanvas.width,
                confettiCanvas.height
            );
        }
    }

    requestAnimationFrame(animate);
}


/* ---------- Reset Game ---------- */

function resetGame() {

    gameState = STATES.IDLE;

    reactionStart = 0;
    reactionEnd = 0;

    signalCircle.className =
        "signal-circle idle";

    overlay.style.backgroundColor =
        "transparent";

    statusText.textContent =
        "Get Ready...";

    subStatus.textContent =
        "Wait for the green signal.";

    millisecondsDisplay.textContent =
        "0 ms";

    secondsDisplay.textContent =
        "0.000 seconds";

    feedbackDisplay.textContent =
        "Great Job!";

    resultTitle.textContent =
        "Your Reaction Time";

    currentScoreDisplay.textContent =
        "--";

    startBtn.disabled = false;

    confettiCtx.clearRect(
        0,
        0,
        confettiCanvas.width,
        confettiCanvas.height
    );

    showScreen(startScreen);
}


/* ---------- Initial Setup ---------- */

resetGame();