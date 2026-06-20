// ==========================================
// 🚀 FUTURE YOU: ADD NEW PNG MODELS HERE!
// ==========================================
const my3DModels = [
    {
        title: "First Awesome model",
        description: "completely self made without any tutorial focused on proper topology.",
        imagePath: "assets/images/model1.png"
    },
    {
        title: "pendrive",
        description: "understanding of basic texturing and materials.",
        imagePath: "assets/images/model2.png"
    },
     {
        title: "tie-fighter",
        description: "understanding of modelling and modifiers.",
        imagePath: "assets/images/model3.png"
    },
    // When you make a 3rd model, just uncomment/copy the structure below:
    /*
    {
        title: "Your Next Epic Model",
        description: "Short description here.",
        imagePath: "assets/images/your-new-file.png"
    },
    */
];

// ==========================================
// ⚙️ THE ENGINE: Renders the cards automatically
// ==========================================
function renderGallery() {
    const gridContainer = document.getElementById("model-grid");
    
    // Clear out any old content
    gridContainer.innerHTML = "";

    // Loop through our array and build the HTML cards
    my3DModels.forEach(model => {
        const cardHTML = `
            <div class="bg-gray-800 rounded-xl overflow-hidden border border-gray-700 hover:border-indigo-500 hover:scale-[1.02] transition-all duration-300 shadow-lg">
                <!-- Image Container -->
                <div class="h-48 bg-gray-950 flex items-center justify-center overflow-hidden">
                    <img src="${model.imagePath}" alt="${model.title}" class="w-full h-full object-cover">
                </div>
                <!-- Details -->
                <div class="p-4">
                    <h3 class="text-lg font-bold text-white">${model.title}</h3>
                    <p class="text-sm text-gray-400 mt-1">${model.description}</p>
                </div>
            </div>
        `;
        
        // Inject the card into the grid
        gridContainer.innerHTML += cardHTML;
    });
}

// Run the function when the page loads
document.addEventListener("DOMContentLoaded", renderGallery);