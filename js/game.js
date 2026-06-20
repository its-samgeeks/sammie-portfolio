// ==========================================
// 🕹️ YOUR EXPANDABLE ARCADE LIBRARY (10 Games)
// ==========================================
const myGames = [
    {
        title: "ball buster",
        type: "2D canvas",
        badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
        btnColor: "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-900/20",
        description: "A retro classic.",
        path: "games/ball-buster/index.html"
    },
    {
        title: "cat runner",
        type: "2D endless",
        badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/20",
        btnColor: "bg-amber-600 hover:bg-amber-500 shadow-amber-900/20",
        description: "cat themed verion of the belowed chrome dino game.",
        path: "games/cat-runner/index.html"
    },
    {
        title: "flappy bird",
        type: "2d canvas",
        badgeColor: "bg-indigo-500/10 text-indigo-400 border-indigo-500/20",
        btnColor: "bg-indigo-600 hover:bg-indigo-500 shadow-indigo-900/20",
        description: "just your plain old flappy bird, still so damn annoying.",
        path: "games/flappy-bird/flappybird.html"
    },
    {
        title: "froggervs1",
        type: "2d canvas",
        badgeColor: "bg-purple-500/10 text-purple-400 border-purple-500/20",
        btnColor: "bg-purple-600 hover:bg-purple-500 shadow-purple-900/20",
        description: "a cross the road version with frogs, cause frogs are kinda cute.",
        path: "games/froggervs1/index.html"
    },
    {
        title: "jelly boy",
        type: "2d platformer",
        badgeColor: "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
        btnColor: "bg-cyan-600 hover:bg-cyan-500 shadow-cyan-900/20",
        description: "dont we all love the red bounching ball  game, well here it is just you know green and a square.",
        path: "games/jelly-boy/index.html"
    },
    {
        title: "minecrafters",
        type: "3d survival",
        badgeColor: "bg-pink-500/10 text-pink-400 border-pink-500/20",
        btnColor: "bg-pink-600 hover:bg-pink-500 shadow-pink-900/20",
        description: "im not even gonna try just a low budget minecraft rip off.",
        path: "games/minercrafters/index.html"
    },
    {
        title: "minesweepers",
        type: "strategy/puzzel",
        badgeColor: "bg-rose-500/10 text-rose-400 border-rose-500/20",
        btnColor: "bg-rose-600 hover:bg-rose-500 shadow-rose-900/20",
        description: "average minesweeper uhh with some bugs.",
        path: "games/minesweeper/index.html"
    },
    {
        title: "piano player",
        type: "audio based game",
        badgeColor: "bg-blue-500/10 text-blue-400 border-blue-500/20",
        btnColor: "bg-blue-600 hover:bg-blue-500 shadow-blue-900/20",
        description: "its a music based game but just like its creator its a bit off tune.",
        path: "games/piano-player/index.html"
    },
    {
        title: "reflex test",
        type: "movement based",
        badgeColor: "bg-teal-500/10 text-teal-400 border-teal-500/20",
        btnColor: "bg-teal-600 hover:bg-teal-500 shadow-teal-900/20",
        description: "grab a friend and compete to see who is quicker, let the spidey sense tingle.",
        path: "games/reflex-test/index.html"
    },
    {
        title: "space fighter",
        type: "arcade",
        badgeColor: "bg-orange-500/10 text-orange-400 border-orange-500/20",
        btnColor: "bg-orange-600 hover:bg-orange-500 shadow-orange-900/20",
        description: "an arcade meteor rip off, its okay youll have fun.",
        path: "games/space-fighter/index.html"
    }
];

// ==========================================
// ⚙️ THE ENGINE: Renders the arcade grid automatically
// ==========================================
function renderArcade() {
    const arcadeContainer = document.getElementById("arcade-grid");
    if (!arcadeContainer) return;
    
    arcadeContainer.innerHTML = "";

    myGames.forEach(game => {
        const gameHTML = `
            <div class="bg-gradient-to-br from-gray-800 to-gray-850 rounded-xl overflow-hidden border border-gray-700 hover:border-indigo-400 transition-all duration-300 shadow-xl flex flex-col justify-between">
                <div class="p-6">
                    <div class="flex items-center justify-between mb-3 gap-2">
                        <h3 class="text-xl font-bold text-white tracking-wide truncate">${game.title}</h3>
                        <span class="px-2 py-1 text-xs font-semibold rounded border shrink-0 ${game.badgeColor}">${game.type}</span>
                    </div>
                    <p class="text-gray-400 text-sm leading-relaxed line-clamp-3">
                        ${game.description}
                    </p>
                </div>
                <div class="p-6 pt-0">
                    <a href="${game.path}" class="inline-block w-full text-center text-white font-bold py-2.5 px-4 rounded-lg transition-colors duration-200 shadow-lg ${game.btnColor}">
                        Launch Game 🚀
                    </a>
                </div>
            </div>
        `;
        arcadeContainer.innerHTML += gameHTML;
    });
}

// Run the arcade renderer when DOM loads
document.addEventListener("DOMContentLoaded", renderArcade);