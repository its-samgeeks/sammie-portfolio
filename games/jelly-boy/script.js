const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

canvas.width = innerWidth;
canvas.height = innerHeight;

window.addEventListener("resize", () => {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
});

const gravity = 1900;

let gameStarted = false;
let gameOver = false;

document.getElementById("startBtn").onclick = () => {
  document.getElementById("menu").style.display = "none";
  gameStarted = true;
};

function restartGame() {
  location.reload();
}

const keys = {};

document.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;
});

document.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

function bindMobile(id, key) {
  const btn = document.getElementById(id);

  btn.addEventListener("touchstart", e => {
    e.preventDefault();
    keys[key] = true;
  });

  btn.addEventListener("touchend", e => {
    e.preventDefault();
    keys[key] = false;
  });
}

bindMobile("leftBtn", "arrowleft");
bindMobile("rightBtn", "arrowright");
bindMobile("jumpBtn", " ");

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.fill();
}

class Camera {
  constructor() {
    this.x = 0;
  }

  update(dt) {
    const targetX =
      player.x -
      canvas.width * 0.35 +
      player.vx * 0.15;

    this.x += (targetX - this.x) * 4 * dt;

    if (this.x < 0) this.x = 0;
  }
}

const camera = new Camera();

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 400;
    this.vy = (Math.random() - 0.5) * 400;
    this.life = 1;
    this.color = color;
    this.size = Math.random() * 6 + 2;
  }

  update(dt) {
    this.life -= dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }

  draw() {
    ctx.globalAlpha = this.life;

    ctx.fillStyle = this.color;

    ctx.beginPath();
    ctx.arc(
      this.x - camera.x,
      this.y,
      this.size,
      0,
      Math.PI * 2
    );

    ctx.fill();

    ctx.globalAlpha = 1;
  }
}

const particles = [];

class Player {
  constructor() {
    this.x = 100;
    this.y = 200;

    this.w = 52;
    this.h = 52;

    this.vx = 0;
    this.vy = 0;

    this.speed = 1900;
    this.maxSpeed = 480;
    this.jumpForce = 780;

    this.grounded = false;

    this.scaleX = 1;
    this.scaleY = 1;

    this.rotation = 0;

    this.coyote = 0;
    this.jumpBuffer = 0;
  }

  update(dt) {

    if (this.grounded) {
      this.coyote = 0.12;
    } else {
      this.coyote -= dt;
    }

    if (
      keys[" "] ||
      keys["w"] ||
      keys["arrowup"]
    ) {
      this.jumpBuffer = 0.12;
    } else {
      this.jumpBuffer -= dt;
    }

    if (keys["a"] || keys["arrowleft"]) {
      this.vx -= this.speed * dt;
    }

    if (keys["d"] || keys["arrowright"]) {
      this.vx += this.speed * dt;
    }

    if (
      !(keys["a"] ||
      keys["d"] ||
      keys["arrowleft"] ||
      keys["arrowright"])
    ) {
      this.vx *= 0.84;
    }

    this.vx = Math.max(
      -this.maxSpeed,
      Math.min(this.maxSpeed, this.vx)
    );

    if (
      this.jumpBuffer > 0 &&
      this.coyote > 0
    ) {

      this.vy = -this.jumpForce;

      this.jumpBuffer = 0;
      this.coyote = 0;
      this.grounded = false;

      this.scaleX = 0.7;
      this.scaleY = 1.4;

      
    }

    this.vy += gravity * dt;

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.grounded = false;

    for (const p of platforms) {

      if (
        this.x < p.x + p.w &&
        this.x + this.w > p.x &&
        this.y < p.y + p.h &&
        this.y + this.h > p.y
      ) {

        if (this.vy > 0) {

          this.y = p.y - this.h;
          this.vy = 0;
          this.grounded = true;

          this.scaleX = 1.2;
          this.scaleY = 0.8;

          
        }
      }
    }

    this.scaleX += (1 - this.scaleX) * 10 * dt;
    this.scaleY += (1 - this.scaleY) * 10 * dt;

    this.rotation = this.vx * 0.0015;

    if (this.y > canvas.height + 400) {
      endGame();
    }

    for (const coin of coins) {

      if (coin.collected) continue;

      if (
        this.x < coin.x + coin.r &&
        this.x + this.w > coin.x - coin.r &&
        this.y < coin.y + coin.r &&
        this.y + this.h > coin.y - coin.r
      ) {

        coin.collected = true;
        score++;

        for (let i = 0; i < 18; i++) {
          particles.push(
            new Particle(
              coin.x,
              coin.y,
              "#ffd700"
            )
          );
        }
      }
    }

    for (const enemy of enemies) {

      if (
        this.x < enemy.x + enemy.size &&
        this.x + this.w > enemy.x &&
        this.y < enemy.y + enemy.size &&
        this.y + this.h > enemy.y
      ) {
        endGame();
      }
    }
  }

  draw() {

    ctx.save();

    ctx.translate(
      this.x - camera.x + this.w / 2,
      this.y + this.h / 2
    );

    ctx.rotate(this.rotation);

    ctx.scale(this.scaleX, this.scaleY);

    ctx.shadowBlur = 25;
    ctx.shadowColor = "#00ff99";

    ctx.fillStyle = "#00ff99";

    rr(
      -this.w / 2,
      -this.h / 2,
      this.w,
      this.h,
      14
    );

    ctx.restore();
  }
}

class Enemy {
  constructor(x, y, w) {
    this.x = x;
    this.y = y;

    this.start = x;
    this.end = x + w - 60;

    this.size = 42;

    this.dir = 1;
  }

  update(dt) {

    this.x += this.dir * 120 * dt;

    if (this.x < this.start) {
      this.x = this.start;
      this.dir = 1;
    }

    if (this.x > this.end) {
      this.x = this.end;
      this.dir = -1;
    }
  }

  draw() {

    ctx.fillStyle = "#ff3366";

    ctx.shadowBlur = 20;
    ctx.shadowColor = "#ff3366";

    ctx.beginPath();

    ctx.arc(
      this.x - camera.x + this.size / 2,
      this.y + this.size / 2,
      this.size / 2,
      0,
      Math.PI * 2
    );

    ctx.fill();
  }
}

const player = new Player();

const platforms = [];
const coins = [];
const enemies = [];

let lastPlatformX = -400;

/* STARTING PLATFORM */

platforms.push({
  x: -500,
  y: 520,
  w: 1000,
  h: 50
});

/* SAFE INTRO SECTION */

platforms.push({
  x: 700,
  y: 500,
  w: 260,
  h: 40
});

platforms.push({
  x: 1050,
  y: 460,
  w: 240,
  h: 40
});

platforms.push({
  x: 1400,
  y: 520,
  w: 320,
  h: 40
});

/* INTRO COINS */

coins.push(
  { x: 760, y: 420, r: 12, collected: false },
  { x: 820, y: 390, r: 12, collected: false },
  { x: 880, y: 420, r: 12, collected: false },

  { x: 1120, y: 380, r: 12, collected: false },
  { x: 1180, y: 350, r: 12, collected: false },

  { x: 1500, y: 430, r: 12, collected: false },
  { x: 1560, y: 400, r: 12, collected: false },
  { x: 1620, y: 430, r: 12, collected: false }
);

/* SAFE FIRST ENEMY */

enemies.push(
  new Enemy(
    1480,
    520 - 42,
    220
  )
);

lastPlatformX = 1750;

function generateChunk() {

  for (let i = 0; i < 6; i++) {

    const difficulty =
      Math.min(player.x / 4000, 1);

    const width =
      240 + Math.random() * 220;

    const gap =
      70 + Math.random() * (90 + difficulty * 70);

    const previous =
      platforms[platforms.length - 1];

    const maxStep = 120;

    const rawHeight =
      previous.y +
      (Math.random() * maxStep * 2 - maxStep);

    const clampedHeight =
      Math.max(320, Math.min(620, rawHeight));

    const x =
      lastPlatformX + gap;

    const platform = {
      x,
      y: clampedHeight,
      w: width,
      h: 40
    };

    platforms.push(platform);

    /* COINS */

    const amount =
      Math.floor(width / 70);

    for (let j = 0; j < amount; j++) {

      coins.push({
        x: x + 50 + j * 60,
        y: clampedHeight - 70 - Math.sin(j) * 20,
        r: 12,
        collected: false
      });
    }

    /* ENEMIES */

    if (
      width > 320 &&
      Math.random() < 0.65
    ) {

      enemies.push(
        new Enemy(
          x + 100,
          clampedHeight - 42,
          width - 160
        )
      );
    }

    lastPlatformX =
      x + width;
  }
}

generateChunk();

let score = 0;

function endGame() {

  if (gameOver) return;

  gameOver = true;

  document.getElementById(
    "gameOver"
  ).style.display = "flex";
}

function drawBackground() {

  const g =
    ctx.createLinearGradient(
      0,
      0,
      0,
      canvas.height
    );

  g.addColorStop(0, "#10192d");
  g.addColorStop(1, "#050816");

  ctx.fillStyle = g;
  ctx.fillRect(
    0,
    0,
    canvas.width,
    canvas.height
  );

  for (let i = 0; i < 120; i++) {

    const x =
      ((i * 400) - camera.x * 0.2) %
      (canvas.width + 400);

    const y =
      (i * 97) % canvas.height;

    ctx.fillStyle =
      "rgba(255,255,255,0.05)";

    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlatforms() {

  for (const p of platforms) {

    ctx.fillStyle = "#1b2840";

    ctx.shadowBlur = 18;
    ctx.shadowColor = "#00ccff";

    rr(
      p.x - camera.x,
      p.y,
      p.w,
      p.h,
      12
    );
  }
}

function drawCoins(t) {

  for (const c of coins) {

    if (c.collected) continue;

    ctx.save();

    ctx.translate(
      c.x - camera.x,
      c.y + Math.sin(t * 0.004 + c.x) * 8
    );

    ctx.rotate(t * 0.002);

    ctx.fillStyle = "#ffd700";

    ctx.shadowBlur = 20;
    ctx.shadowColor = "#ffd700";

    ctx.fillRect(-10, -10, 20, 20);

    ctx.restore();
  }
}

let last = 0;

function animate(t) {

  const dt = (t - last) / 1000;
  last = t;

  drawBackground();

  if (
    gameStarted &&
    !gameOver
  ) {

    player.update(dt);

    for (const enemy of enemies) {
      enemy.update(dt);
    }

    for (const p of particles) {
      p.update(dt);
    }

    camera.update(dt);

    if (
      lastPlatformX - camera.x <
      canvas.width * 2
    ) {
      generateChunk();
    }
  }

  drawPlatforms();

  drawCoins(t);

  for (const enemy of enemies) {
    enemy.draw();
  }

  player.draw();

  particles.forEach((p, i) => {

    p.draw();

    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  });

  document.getElementById(
    "coins"
  ).textContent = score;

  document.getElementById(
    "distance"
  ).textContent =
    Math.floor(player.x / 100);

  requestAnimationFrame(animate);
}

animate(0);