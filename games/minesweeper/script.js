const board = document.getElementById("board");
const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("bestScore");
const timerEl = document.getElementById("timer");
const minesRemainingEl = document.getElementById("minesRemaining");
const flagsRemainingEl = document.getElementById("flagsRemaining");
const messageEl = document.getElementById("message");

const difficultySelect = document.getElementById("difficulty");
const newGameBtn = document.getElementById("newGame");
const pauseBtn = document.getElementById("pauseBtn");
const themeBtn = document.getElementById("themeBtn");

const winsEl = document.getElementById("wins");
const lossesEl = document.getElementById("losses");
const gamesPlayedEl = document.getElementById("gamesPlayed");

let rows = 10;
let cols = 10;
let mineCount = 10;

let grid = [];
let firstClick = true;
let gameOver = false;
let paused = false;

let score = 0;
let timer = 0;
let timerInterval;

let flagsPlaced = 0;

let stats = JSON.parse(localStorage.getItem("msStats")) || {
    bestScore:0,
    wins:0,
    losses:0,
    games:0
};

loadStats();

function loadStats(){
    bestScoreEl.textContent = stats.bestScore;
    winsEl.textContent = stats.wins;
    lossesEl.textContent = stats.losses;
    gamesPlayedEl.textContent = stats.games;
}

function saveStats(){
    localStorage.setItem("msStats",JSON.stringify(stats));
}

function startTimer(){
    clearInterval(timerInterval);

    timerInterval = setInterval(()=>{
        if(!paused && !gameOver){
            timer++;
            timerEl.textContent = timer;
        }
    },1000);
}

function updateScore(points){
    score += points;

    if(score > stats.bestScore){
        stats.bestScore = score;
        saveStats();
    }

    scoreEl.textContent = score;
    bestScoreEl.textContent = stats.bestScore;
}

function setupDifficulty(){

    const diff = difficultySelect.value;

    if(diff==="easy"){
        rows=10;
        cols=10;
        mineCount=10;
    }

    if(diff==="medium"){
        rows=16;
        cols=16;
        mineCount=40;
    }

    if(diff==="hard"){
        rows=20;
        cols=20;
        mineCount=80;
    }
}

function createBoard(){

    board.innerHTML="";

    board.style.gridTemplateColumns =
        `repeat(${cols},1fr)`;

    grid=[];

    for(let r=0;r<rows;r++){

        let row=[];

        for(let c=0;c<cols;c++){

            const cell=document.createElement("div");

            cell.classList.add("cell");

            cell.dataset.row=r;
            cell.dataset.col=c;

            board.appendChild(cell);

            row.push({
                mine:false,
                revealed:false,
                flagged:false,
                adjacent:0,
                element:cell
            });

            cell.addEventListener("click",
                ()=>handleClick(r,c));

            cell.addEventListener("contextmenu",
                e=>{
                    e.preventDefault();
                    toggleFlag(r,c);
                });

        }

        grid.push(row);
    }
}

function placeMines(startRow,startCol){

    let placed=0;

    while(placed<mineCount){

        let r=Math.floor(Math.random()*rows);
        let c=Math.floor(Math.random()*cols);

        if(grid[r][c].mine) continue;

        if(Math.abs(r-startRow)<=1 &&
           Math.abs(c-startCol)<=1) continue;

        grid[r][c].mine=true;

        placed++;
    }

    calculateNumbers();
}

function calculateNumbers(){

    for(let r=0;r<rows;r++){

        for(let c=0;c<cols;c++){

            if(grid[r][c].mine) continue;

            let count=0;

            for(let dr=-1;dr<=1;dr++){

                for(let dc=-1;dc<=1;dc++){

                    let nr=r+dr;
                    let nc=c+dc;

                    if(
                        nr>=0 &&
                        nr<rows &&
                        nc>=0 &&
                        nc<cols &&
                        grid[nr][nc].mine
                    ){
                        count++;
                    }

                }
            }

            grid[r][c].adjacent=count;
        }
    }
}

function handleClick(r,c){

    if(gameOver || paused) return;

    const cell=grid[r][c];

    if(cell.flagged) return;

    if(firstClick){

        placeMines(r,c);

        firstClick=false;

        startTimer();
    }

    if(cell.mine){

        loseGame();

        return;
    }

    reveal(r,c);

    checkWin();
}

function reveal(r,c){

    const cell=grid[r][c];

    if(cell.revealed || cell.flagged) return;

    cell.revealed=true;

    cell.element.classList.add("revealed");

    updateScore(10);

    if(cell.adjacent>0){

        cell.element.textContent =
            cell.adjacent;

        return;
    }

    updateScore(50);

    for(let dr=-1;dr<=1;dr++){

        for(let dc=-1;dc<=1;dc++){

            let nr=r+dr;
            let nc=c+dc;

            if(
                nr>=0 &&
                nr<rows &&
                nc>=0 &&
                nc<cols
            ){
                reveal(nr,nc);
            }
        }
    }
}

function toggleFlag(r,c){

    if(gameOver || paused) return;

    const cell=grid[r][c];

    if(cell.revealed) return;

    cell.flagged=!cell.flagged;

    if(cell.flagged){

        cell.element.textContent="🚩";
        cell.element.classList.add("flag");

        flagsPlaced++;

        if(cell.mine){
            updateScore(100);
        }

    }else{

        cell.element.textContent="";
        cell.element.classList.remove("flag");

        flagsPlaced--;
    }

    flagsRemainingEl.textContent =
        mineCount-flagsPlaced;

    checkWin();
}

function revealAllMines(){

    for(let r=0;r<rows;r++){

        for(let c=0;c<cols;c++){

            let cell=grid[r][c];

            if(cell.mine){

                cell.element.classList.add("mine");

                cell.element.textContent="💣";
            }
        }
    }
}

function loseGame(){

    gameOver=true;

    clearInterval(timerInterval);

    revealAllMines();

    board.classList.add("shake");

    updateScore(-250);

    stats.losses++;
    stats.games++;

    saveStats();
    loadStats();

    messageEl.textContent =
        "💥 Game Over";
}

function winGame(){

    gameOver=true;

    clearInterval(timerInterval);

    updateScore(500);

    stats.wins++;
    stats.games++;

    saveStats();
    loadStats();

    board.classList.add("winGlow");

    messageEl.innerHTML=
        `🏆 You Cleared The Minefield!<br>
        Time: ${timer}s`;
}

function checkWin(){

    let revealed=0;

    let flagsCorrect=0;

    for(let r=0;r<rows;r++){

        for(let c=0;c<cols;c++){

            const cell=grid[r][c];

            if(cell.revealed)
                revealed++;

            if(cell.mine && cell.flagged)
                flagsCorrect++;
        }
    }

    const safeTiles =
        rows*cols - mineCount;

    if(revealed===safeTiles ||
       flagsCorrect===mineCount){

        winGame();
    }
}

function resetGame(){

    setupDifficulty();

    clearInterval(timerInterval);

    firstClick=true;
    gameOver=false;
    paused=false;

    timer=0;
    score=0;
    flagsPlaced=0;

    timerEl.textContent=0;
    scoreEl.textContent=0;

    minesRemainingEl.textContent=
        mineCount;

    flagsRemainingEl.textContent=
        mineCount;

    messageEl.textContent="";

    board.classList.remove("shake");
    board.classList.remove("winGlow");

    createBoard();
}

newGameBtn.addEventListener("click",
    resetGame);

difficultySelect.addEventListener("change",
    resetGame);

pauseBtn.addEventListener("click",()=>{

    paused=!paused;

    pauseBtn.textContent=
        paused ? "Resume" : "Pause";
});

themeBtn.addEventListener("click",()=>{

    document.body.classList.toggle("dark");

    localStorage.setItem(
        "theme",
        document.body.classList.contains("dark")
    );
});

if(localStorage.getItem("theme")==="true"){
    document.body.classList.add("dark");
}

resetGame();