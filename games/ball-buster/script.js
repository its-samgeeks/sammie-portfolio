const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const wrapper = document.getElementById("gameWrapper");

// Fix canvas resolution to match square container
function resizeCanvas() {
  canvas.width = wrapper.clientWidth;
  canvas.height = wrapper.clientHeight;
}
resizeCanvas();
window.addEventListener("resize", resizeCanvas);

let gameState = "start";

let score = 0;
let lives = 3;

/* ---------------- PADDLE ---------------- */
const paddle = {
  width: 100,
  height: 12,
  x: 0,
  y: 0,
  speed: 8,
  dx: 0
};

/* ---------------- BALL (SLOWED DOWN) ---------------- */
const ball = {
  x: 0,
  y: 0,
  radius: 7,
  speed: 2.2,   // 🔥 MUCH SLOWER
  dx: 2,
  dy: -2
};

/* ---------------- BRICKS ---------------- */
let bricks = [];
let powerUps = [];

const brickConfig = {
  rows: 5,
  cols: 8,
  padding: 8,
  offsetTop: 60,
  offsetLeft: 20
};

function createBricks() {
  bricks = [];

  const brickWidth = (canvas.width - 40) / brickConfig.cols;
  const brickHeight = 20;

  for (let r = 0; r < brickConfig.rows; r++) {
    for (let c = 0; c < brickConfig.cols; c++) {
      bricks.push({
        x: c * (brickWidth + brickConfig.padding) + brickConfig.offsetLeft,
        y: r * (brickHeight + brickConfig.padding) + brickConfig.offsetTop,
        width: brickWidth,
        height: brickHeight,
        status: 1,
        color: `hsl(${r * 50},70%,60%)`
      });
    }
  }
}

/* ---------------- INIT POSITIONS ---------------- */
function resetPositions() {
  paddle.x = canvas.width / 2 - paddle.width / 2;
  paddle.y = canvas.height - 25;

  ball.x = canvas.width / 2;
  ball.y = canvas.height - 50;
}

createBricks();
resetPositions();

/* ---------------- CONTROLS ---------------- */
document.addEventListener("keydown", (e) => {
  if (e.code === "ArrowLeft") paddle.dx = -paddle.speed;
  if (e.code === "ArrowRight") paddle.dx = paddle.speed;

  if (e.code === "Space") {
    if (gameState === "start") startGame();
    else if (gameState === "over") restartGame();
  }
});

document.addEventListener("keyup", () => paddle.dx = 0);

document.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  paddle.x = e.clientX - rect.left - paddle.width / 2;
});

document.addEventListener("click", () => {
  if (gameState === "start") startGame();
  else if (gameState === "over") restartGame();
});

/* ---------------- GAME FLOW ---------------- */
function startGame() {
  gameState = "playing";
  document.getElementById("startScreen").classList.add("hidden");
  loop();
}

function restartGame() {
  score = 0;
  lives = 3;
  ball.speed = 2.2;
  createBricks();
  resetPositions();
  gameState = "playing";
  document.getElementById("gameOverScreen").classList.add("hidden");
}

/* ---------------- UPDATE ---------------- */
function update() {
  paddle.x += paddle.dx;

  // clamp paddle
  paddle.x = Math.max(0, Math.min(canvas.width - paddle.width, paddle.x));

  // ball movement
  ball.x += ball.dx;
  ball.y += ball.dy;

  // wall collision
  if (ball.x < ball.radius || ball.x > canvas.width - ball.radius)
    ball.dx *= -1;

  if (ball.y < ball.radius)
    ball.dy *= -1;

  // paddle collision
  if (
    ball.x > paddle.x &&
    ball.x < paddle.x + paddle.width &&
    ball.y + ball.radius > paddle.y
  ) {
    ball.dy = -ball.speed;

    let hit = (ball.x - paddle.x) / paddle.width;
    ball.dx = (hit - 0.5) * 4;
  }

  // bottom loss
  if (ball.y > canvas.height) {
    lives--;
    if (lives <= 0) return endGame();
    resetPositions();
  }

  // bricks
  bricks.forEach(b => {
    if (b.status === 1) {
      if (
        ball.x > b.x &&
        ball.x < b.x + b.width &&
        ball.y > b.y &&
        ball.y < b.y + b.height
      ) {
        b.status = 0;
        ball.dy *= -1;
        score += 10;
      }
    }
  });

  updateUI();
}

/* ---------------- END ---------------- */
function endGame() {
  gameState = "over";
  document.getElementById("gameOverScreen").classList.remove("hidden");
  document.getElementById("finalScore").innerText = "Score: " + score;
}

/* ---------------- UI ---------------- */
function updateUI() {
  document.getElementById("score").innerText = "Score: " + score;
  document.getElementById("lives").innerText = "Lives: " + lives;
}

/* ---------------- DRAW ---------------- */
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // paddle
  ctx.fillStyle = "white";
  ctx.fillRect(paddle.x, paddle.y, paddle.width, paddle.height);

  // ball
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fillStyle = "red";
  ctx.fill();

  // bricks
  bricks.forEach(b => {
    if (b.status === 1) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.width, b.height);
    }
  });
}

/* ---------------- LOOP ---------------- */
function loop() {
  if (gameState !== "playing") return;

  update();
  draw();
  requestAnimationFrame(loop);
}