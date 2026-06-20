// ======================
// SETTINGS
// ======================

const gravity = 0.7;
const jumpForce = 15;
const groundHeight = 100;

let gameSpeed = 8;
let difficultyIncrease = 0.002;
let spawnRate = 1400;

// ======================
// ELEMENTS
// ======================

const game = document.getElementById("game");
const cat = document.getElementById("cat");
const obstaclesContainer = document.getElementById("obstacles");

const scoreText = document.getElementById("score");
const highScoreText = document.getElementById("highScore");

const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");
const finalScore = document.getElementById("finalScore");

const restartBtn = document.getElementById("restartBtn");

// ======================
// GAME STATE
// ======================

let score = 0;
let highScore = localStorage.getItem("catRunnerHighScore") || 0;

highScoreText.textContent = `High Score: ${highScore}`;

let velocityY = 0;
let catY = 0;

let gameStarted = false;
let gameOver = false;
let isJumping = false;

let obstacles = [];

// ======================
// SOUND
// ======================

function beep(freq,duration){
  const audioCtx = new(window.AudioContext || window.webkitAudioContext)();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.frequency.value = freq;
  osc.type = "square";

  osc.start();

  gain.gain.exponentialRampToValueAtTime(
    0.0001,
    audioCtx.currentTime + duration/1000
  );

  osc.stop(audioCtx.currentTime + duration/1000);
}

function jumpSound(){
  beep(600,80);
}

function scoreSound(){
  beep(900,100);
}

function hitSound(){
  beep(120,400);
}

// ======================
// START GAME
// ======================

function startGame(){

  if(gameStarted) return;

  gameStarted = true;

  startScreen.classList.add("hidden");

  spawnObstacles();

  requestAnimationFrame(update);
}

// ======================
// JUMP
// ======================

function jump(){

  if(!gameStarted){
    startGame();
  }

  if(gameOver) return;

  if(!isJumping){

    velocityY = jumpForce;

    isJumping = true;

    cat.style.transform = "scaleY(0.9)";

    jumpSound();

    setTimeout(()=>{
      cat.style.transform = "";
    },100);
  }
}

document.addEventListener("keydown",(e)=>{
  if(e.code === "Space"){
    jump();
  }
});

document.addEventListener("touchstart",jump);

// ======================
// CREATE OBSTACLES
// ======================

const obstacleTypes = [
  "block",
  "yarn",
  "duck",
  "car",
  "plush"
];

function createObstacle(){

  const obstacle = document.createElement("div");

  const type =
    obstacleTypes[
      Math.floor(Math.random()*obstacleTypes.length)
    ];

  obstacle.classList.add("obstacle",type);

  obstacle.style.left = "1000px";

  game.appendChild(obstacle);

  obstacles.push({
    element: obstacle,
    x: 1000
  });
}

function spawnObstacles(){

  const interval = setInterval(()=>{

    if(gameOver){
      clearInterval(interval);
      return;
    }

    createObstacle();

  },spawnRate);
}

// ======================
// PARTICLES
// ======================

function createParticles(x,y,color){

  for(let i=0;i<12;i++){

    const p = document.createElement("div");

    p.classList.add("particle");

    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.background = color;

    p.style.transform =
      `translate(
        ${Math.random()*50-25}px,
        ${Math.random()*50-25}px
      )`;

    game.appendChild(p);

    setTimeout(()=>{
      p.remove();
    },600);
  }
}

// ======================
// COLLISION
// ======================

function checkCollision(obstacle){

  const catRect = cat.getBoundingClientRect();

  const obsRect =
    obstacle.element.getBoundingClientRect();

  return(
    catRect.right - 15 > obsRect.left &&
    catRect.left + 15 < obsRect.right &&
    catRect.bottom - 10 > obsRect.top
  );
}

// ======================
// GAME OVER
// ======================

function endGame(){

  gameOver = true;

  hitSound();

  game.style.animation = "shake 0.3s";

  finalScore.textContent = `Score: ${score}`;

  gameOverScreen.classList.remove("hidden");

  createParticles(150,300,"red");

  if(score > highScore){

    localStorage.setItem(
      "catRunnerHighScore",
      score
    );
  }
}

// ======================
// UPDATE LOOP
// ======================

function update(){

  if(gameOver) return;

  // Gravity
  velocityY -= gravity;

  catY += velocityY;

  if(catY < 0){

    catY = 0;

    velocityY = 0;

    isJumping = false;
  }

  cat.style.bottom =
    `${groundHeight + catY}px`;

  // Score
  score += 0.05;

  scoreText.textContent =
    Math.floor(score);

  // Speed Increase
  gameSpeed += difficultyIncrease;

  // Obstacles
  obstacles.forEach((obs,index)=>{

    obs.x -= gameSpeed;

    obs.element.style.left =
      `${obs.x}px`;

    // Collision
    if(checkCollision(obs)){
      endGame();
    }

    // Remove
    if(obs.x < -100){

      obs.element.remove();

      obstacles.splice(index,1);

      scoreSound();
    }
  });

  requestAnimationFrame(update);
}

// ======================
// RESTART
// ======================

restartBtn.addEventListener("click",()=>{
  location.reload();
});