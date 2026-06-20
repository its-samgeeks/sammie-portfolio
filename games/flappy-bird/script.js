// ============================
// GAME SETTINGS
// ============================

const gravity = 0.25;
const jumpForce = -8;
const pipeSpeed = 2.8;
const pipeGap = 180;
const pipeSpawnRate = 1600;

// ============================
// ELEMENTS
// ============================

const game = document.getElementById("game");
const bird = document.getElementById("bird");
const scoreText = document.getElementById("score");
const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const finalScore = document.getElementById("finalScore");
const restartBtn = document.getElementById("restartBtn");

// ============================
// GAME STATE
// ============================

let birdY = 250;
let velocity = 0;
let score = 0;

let gameStarted = false;
let gameOver = false;

let pipes = [];

// ============================
// SOUND EFFECTS
// ============================

function playBeep(freq, duration) {
  const audioCtx = new(window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();

  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  oscillator.frequency.value = freq;
  oscillator.type = "square";

  oscillator.start();

  gainNode.gain.exponentialRampToValueAtTime(
    0.0001,
    audioCtx.currentTime + duration / 1000
  );

  oscillator.stop(audioCtx.currentTime + duration / 1000);
}

function flapSound() {
  playBeep(500, 80);
}

function scoreSound() {
  playBeep(800, 100);
}

function hitSound() {
  playBeep(150, 300);
}

// ============================
// START GAME
// ============================

function startGame() {
  if (gameStarted) return;

  gameStarted = true;
  startScreen.classList.add("hidden");

  spawnPipes();
  requestAnimationFrame(updateGame);
}

// ============================
// BIRD CONTROLS
// ============================

function flap() {
  if (!gameStarted) {
    startGame();
  }

  if (gameOver) return;

  velocity = jumpForce;
  flapSound();
}

document.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    flap();
  }
});

document.addEventListener("touchstart", flap);

// ============================
// CREATE PIPES
// ============================

function createPipe() {
  const topHeight = Math.random() * 300 + 50;
  const bottomHeight =
    game.clientHeight - topHeight - pipeGap - 100;

  const topPipe = document.createElement("div");
  topPipe.classList.add("pipe", "pipe-top");

  const bottomPipe = document.createElement("div");
  bottomPipe.classList.add("pipe", "pipe-bottom");

  topPipe.style.height = `${topHeight}px`;
  bottomPipe.style.height = `${bottomHeight}px`;

  topPipe.style.left = "400px";
  bottomPipe.style.left = "400px";

  game.appendChild(topPipe);
  game.appendChild(bottomPipe);

  pipes.push({
    x: 400,
    scored: false,
    top: topPipe,
    bottom: bottomPipe
  });
}

function spawnPipes() {
  createPipe();

  const interval = setInterval(() => {
    if (gameOver) {
      clearInterval(interval);
      return;
    }

    createPipe();
  }, pipeSpawnRate);
}

// ============================
// PARTICLES
// ============================

function createParticles(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const particle = document.createElement("div");
    particle.classList.add("particle");

    particle.style.background = color;
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;

    particle.style.transform =
      `translate(${Math.random() * 40 - 20}px,
                 ${Math.random() * 40 - 20}px)`;

    game.appendChild(particle);

    setTimeout(() => {
      particle.remove();
    }, 600);
  }
}

// ============================
// COLLISION
// ============================

function checkCollision(pipe) {
  const birdRect = bird.getBoundingClientRect();
  const topRect = pipe.top.getBoundingClientRect();
  const bottomRect = pipe.bottom.getBoundingClientRect();

  return (
    birdRect.right - 8 > topRect.left &&
    birdRect.left + 8 < topRect.right &&
    (
      birdRect.top + 8 < topRect.bottom ||
      birdRect.bottom - 8 > bottomRect.top
    )
  );
}

// ============================
// GAME OVER
// ============================

function endGame() {
  gameOver = true;

  hitSound();

  finalScore.textContent = `Score: ${score}`;

  gameOverScreen.classList.remove("hidden");

  createParticles(100, birdY, "red");
}

// ============================
// UPDATE LOOP
// ============================

function updateGame() {

  if (gameOver) return;

  // Bird Physics
  velocity += gravity;
  birdY += velocity;

  if (birdY < 0) {
    birdY = 0;
  }

  const rotation = Math.min(velocity * 3, 25);

  bird.style.top = `${birdY}px`;
  bird.style.transform = `rotate(${rotation}deg)`;

  // Ground Collision
  if (birdY + 35 >= game.clientHeight - 100) {
    endGame();
  }

  // Pipes
  pipes.forEach((pipe, index) => {
    pipe.x -= pipeSpeed;

    pipe.top.style.left = `${pipe.x}px`;
    pipe.bottom.style.left = `${pipe.x}px`;

    // Score
    if (!pipe.scored && pipe.x < 80) {
      pipe.scored = true;
      score++;

      scoreText.textContent = score;

      scoreSound();

      createParticles(200, 200, "yellow");
    }

    // Collision
    if (checkCollision(pipe)) {
      endGame();
    }

    // Cleanup
    if (pipe.x < -80) {
      pipe.top.remove();
      pipe.bottom.remove();
      pipes.splice(index, 1);
    }
  });

  requestAnimationFrame(updateGame);
}

// ============================
// RESTART
// ============================

restartBtn.addEventListener("click", () => {
  location.reload();
});