const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

window.addEventListener("resize", () => {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
});

const scoreEl = document.getElementById("score");
const highEl = document.getElementById("highScore");
const waveEl = document.getElementById("wave");

const healthBar = document.getElementById("healthBar");
const bossContainer = document.getElementById("bossContainer");
const bossBar = document.getElementById("bossBar");

const menu = document.getElementById("menu");
const gameOverMenu = document.getElementById("gameOver");

const finalScore = document.getElementById("finalScore");
const finalHigh = document.getElementById("finalHigh");
const timeSurvived = document.getElementById("timeSurvived");

const keys = {};

let gameRunning = false;

let score = 0;
let highScore = localStorage.getItem("spaceHigh") || 0;
let wave = 1;
let startTime = 0;

highEl.textContent = highScore;

document.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;
});

document.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});

class Particle {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.radius = Math.random() * 4 + 1;
    this.color = color;

    this.vx = (Math.random() - 0.5) * 8;
    this.vy = (Math.random() - 0.5) * 8;

    this.life = 1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.02;
  }

  draw() {
    ctx.save();
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

class Bullet {
  constructor(x, y, speed, enemy = false) {
    this.x = x;
    this.y = y;
    this.speed = speed;
    this.enemy = enemy;
    this.radius = 4;
  }

  update() {
    this.y += this.speed;
  }

  draw() {
    ctx.shadowBlur = 15;
    ctx.shadowColor = this.enemy ? "red" : "cyan";

    ctx.fillStyle = this.enemy ? "red" : "cyan";

    ctx.fillRect(this.x - 2, this.y, 4, 18);

    ctx.shadowBlur = 0;
  }
}

class Player {
  constructor() {
    this.width = 50;
    this.height = 70;

    this.x = canvas.width / 2;
    this.y = canvas.height - 120;

    this.speed = 8;

    this.health = 100;

    this.cooldown = 0;

    this.invincible = false;
  }

  update() {

    if (keys["arrowleft"] || keys["a"]) {
      this.x -= this.speed;
    }

    if (keys["arrowright"] || keys["d"]) {
      this.x += this.speed;
    }

    this.x = Math.max(30, Math.min(canvas.width - 30, this.x));

    if ((keys[" "] || keys["space"]) && this.cooldown <= 0) {
      bullets.push(new Bullet(this.x, this.y - 30, -12));
      this.cooldown = 10;
    }

    if (this.cooldown > 0) this.cooldown--;
  }

  draw() {

    ctx.save();

    ctx.translate(this.x, this.y);

    ctx.shadowBlur = 20;
    ctx.shadowColor = "cyan";

    ctx.fillStyle = this.invincible ? "#ffffff88" : "cyan";

    ctx.beginPath();

    ctx.moveTo(0, -35);
    ctx.lineTo(-20, 25);
    ctx.lineTo(0, 15);
    ctx.lineTo(20, 25);

    ctx.closePath();

    ctx.fill();

    ctx.restore();
  }

  damage(amount) {
    if (this.invincible) return;

    this.health -= amount;

    this.invincible = true;

    setTimeout(() => {
      this.invincible = false;
    }, 1000);

    screenShake = 10;

    if (this.health <= 0) {
      endGame();
    }
  }
}

class Enemy {
  constructor(type = "normal") {

    this.type = type;

    this.radius = type === "tank" ? 35 : 25;

    this.x = Math.random() * canvas.width;
    this.y = -50;

    this.speed = Math.random() * 2 + wave;

    this.health = type === "tank" ? 5 : 1;

    if (type === "kamikaze") {
      this.speed += 3;
    }
  }

  update() {

    if (this.type === "zigzag") {
      this.x += Math.sin(this.y * 0.05) * 3;
    }

    this.y += this.speed;
  }

  draw() {

    ctx.save();

    ctx.shadowBlur = 20;
    ctx.shadowColor = "magenta";

    ctx.fillStyle = this.type === "tank" ? "orange" : "magenta";

    ctx.beginPath();

    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);

    ctx.fill();

    ctx.restore();
  }
}

class Boss {
  constructor() {
    this.x = canvas.width / 2;
    this.y = 120;

    this.radius = 100;

    this.health = 100;
    this.maxHealth = 100;

    this.direction = 1;

    this.cooldown = 0;
  }

  update() {

    this.x += this.direction * 3;

    if (this.x > canvas.width - 100 || this.x < 100) {
      this.direction *= -1;
    }

    if (this.cooldown <= 0) {

      for (let i = -2; i <= 2; i++) {
        enemyBullets.push(
          new Bullet(
            this.x + i * 25,
            this.y + 60,
            6,
            true
          )
        );
      }

      this.cooldown = 50;
    }

    this.cooldown--;
  }

  draw() {

    ctx.save();

    ctx.shadowBlur = 30;
    ctx.shadowColor = "red";

    ctx.fillStyle = "#550000";

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

const player = new Player();

let bullets = [];
let enemyBullets = [];
let enemies = [];
let particles = [];

let boss = null;

let spawnTimer = 0;
let screenShake = 0;

function spawnEnemy() {

  const rand = Math.random();

  let type = "normal";

  if (rand > 0.8) type = "zigzag";
  if (rand > 0.92) type = "kamikaze";
  if (rand > 0.97) type = "tank";

  enemies.push(new Enemy(type));
}

function createExplosion(x, y, color, amount = 20) {

  for (let i = 0; i < amount; i++) {
    particles.push(new Particle(x, y, color));
  }

  screenShake = 12;
}

function update() {

  if (!gameRunning) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (screenShake > 0) {
    ctx.save();
    ctx.translate(
      Math.random() * screenShake - screenShake / 2,
      Math.random() * screenShake - screenShake / 2
    );

    screenShake *= 0.9;
  }

  drawStars();

  player.update();
  player.draw();

  bullets.forEach((bullet, bi) => {

    bullet.update();
    bullet.draw();

    enemies.forEach((enemy, ei) => {

      const dx = bullet.x - enemy.x;
      const dy = bullet.y - enemy.y;

      const dist = Math.hypot(dx, dy);

      if (dist < enemy.radius) {

        enemy.health--;

        bullets.splice(bi, 1);

        createExplosion(bullet.x, bullet.y, "cyan", 5);

        if (enemy.health <= 0) {

          createExplosion(enemy.x, enemy.y, "magenta", 25);

          enemies.splice(ei, 1);

          score += 10;

          scoreEl.textContent = score;
        }
      }
    });

    if (boss) {

      const dx = bullet.x - boss.x;
      const dy = bullet.y - boss.y;

      const dist = Math.hypot(dx, dy);

      if (dist < boss.radius) {

        boss.health--;

        bullets.splice(bi, 1);

        createExplosion(bullet.x, bullet.y, "red", 4);

        if (boss.health <= 0) {

          createExplosion(boss.x, boss.y, "red", 100);

          boss = null;

          bossContainer.style.display = "none";

          score += 500;
        }
      }
    }
  });

  enemyBullets.forEach((bullet, i) => {

    bullet.update();
    bullet.draw();

    const dx = bullet.x - player.x;
    const dy = bullet.y - player.y;

    const dist = Math.hypot(dx, dy);

    if (dist < 30) {

      enemyBullets.splice(i, 1);

      player.damage(10);
    }
  });

  enemies.forEach((enemy, i) => {

    enemy.update();
    enemy.draw();

    const dx = enemy.x - player.x;
    const dy = enemy.y - player.y;

    const dist = Math.hypot(dx, dy);

    if (dist < enemy.radius + 20) {

      createExplosion(enemy.x, enemy.y, "orange", 30);

      enemies.splice(i, 1);

      player.damage(20);
    }

    if (enemy.y > canvas.height + 100) {
      enemies.splice(i, 1);
    }
  });

  particles.forEach((particle, i) => {

    particle.update();
    particle.draw();

    if (particle.life <= 0) {
      particles.splice(i, 1);
    }
  });

  if (boss) {

    boss.update();
    boss.draw();

    bossBar.style.width =
      (boss.health / boss.maxHealth) * 100 + "%";
  }

  if (score > wave * 250 && !boss) {

    wave++;

    waveEl.textContent = wave;

    if (wave % 3 === 0) {

      boss = new Boss();

      bossContainer.style.display = "block";
    }
  }

  spawnTimer++;

  if (spawnTimer > Math.max(20, 80 - wave * 2)) {

    spawnEnemy();

    spawnTimer = 0;
  }

  healthBar.style.width = player.health + "%";

  if (screenShake > 0) {
    ctx.restore();
  }

  requestAnimationFrame(update);
}

const stars = [];

for (let i = 0; i < 200; i++) {
  stars.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    size: Math.random() * 2,
    speed: Math.random() * 3 + 1
  });
}

function drawStars() {

  stars.forEach(star => {

    star.y += star.speed;

    if (star.y > canvas.height) {
      star.y = 0;
      star.x = Math.random() * canvas.width;
    }

    ctx.fillStyle = "white";

    ctx.fillRect(star.x, star.y, star.size, star.size);
  });
}

function startGame() {

  menu.style.display = "none";
  gameOverMenu.style.display = "none";

  gameRunning = true;

  startTime = Date.now();

  update();
}

function endGame() {

  gameRunning = false;

  finalScore.textContent = score;

  if (score > highScore) {
    highScore = score;
    localStorage.setItem("spaceHigh", highScore);
  }

  finalHigh.textContent = highScore;

  const survived =
    ((Date.now() - startTime) / 1000).toFixed(1);

  timeSurvived.textContent = survived;

  gameOverMenu.style.display = "flex";
}

document.getElementById("startBtn")
  .addEventListener("click", startGame);

document.getElementById("restartBtn")
  .addEventListener("click", () => {
    location.reload();
  });

document.getElementById("leftBtn")
  .addEventListener("touchstart", () => {
    keys["a"] = true;
  });

document.getElementById("leftBtn")
  .addEventListener("touchend", () => {
    keys["a"] = false;
  });

document.getElementById("rightBtn")
  .addEventListener("touchstart", () => {
    keys["d"] = true;
  });

document.getElementById("rightBtn")
  .addEventListener("touchend", () => {
    keys["d"] = false;
  });

document.getElementById("shootBtn")
  .addEventListener("touchstart", () => {
    keys[" "] = true;
  });

document.getElementById("shootBtn")
  .addEventListener("touchend", () => {
    keys[" "] = false;
  });