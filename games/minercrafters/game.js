/* ==========================================================================
   VOXEL CRAFT PRO ENGINE - MASTER REGISTRY & STATE MANAGEMENT
   ========================================================================== */

const BLOCK_TYPES = {
    0: { name: 'Air', color: null, solid: false, icon: '' },
    1: { name: 'Grass', color: 0x559933, solid: true, icon: '🌿' },
    2: { name: 'Dirt', color: 0x866043, solid: true, icon: '🟫' },
    3: { name: 'Stone', color: 0x737373, solid: true, icon: '🪨' },
    4: { name: 'Wood Block', color: 0x4d3319, solid: true, icon: '🪵' },
    5: { name: 'Leaves', color: 0x226622, solid: true, icon: '🍃' },
    6: { name: 'Iron Ore', color: 0xd9b38c, solid: true, icon: '🫘' },
    7: { name: 'Coal Ore', color: 0x262626, solid: true, icon: '⚫' },
    8: { name: 'Furnace', color: 0x3a3a3a, solid: true, icon: '🔥' },
    9: { name: 'Chest', color: 0x996633, solid: true, icon: '🧰' },
    10: { name: 'Torch', color: 0xffcc00, solid: false, icon: '🕯️' },
    11: { name: 'Wood Plank', color: 0xb38659, solid: true, icon: '🧱' },
    12: { name: 'Iron Ingot', color: 0xe6e6e6, solid: false, icon: '🪙' },
    13: { name: 'Sword', color: 0x33ccff, solid: false, icon: '⚔️' },
    14: { name: 'Iron Chestplate', color: 0xdddddd, solid: false, icon: '👕' },
    15: { name: 'Apple', color: 0xff3333, solid: false, isFood: true, foodVal: 4, icon: '🍎' },
    16: { name: 'Crafting Table', color: 0xcc9966, solid: true, icon: '🛠️' },
    17: { name: 'Enchanting Table', color: 0x6600cc, solid: true, icon: '🔮' }
};

const CHUNK_SIZE = 48;
const WORLD_MAX_HEIGHT = 40; 
const PLAYER_HEIGHT = 1.8;
const PLAYER_RADIUS = 0.3;

// Engine Core Fields
let scene, camera, renderer, clock, animationFrameId = null;
let worldBlocks = {};
let activeMeshes = {};
let sharedBoxGeometry = new THREE.BoxGeometry(1, 1, 1);

// Physics & Lifecycle States
let player = {
    pos: new THREE.Vector3(24, 25, 24),
    velocity: new THREE.Vector3(),
    rotation: new THREE.Vector2(),
    stats: { health: 20, maxHealth: 20, hunger: 20, maxHunger: 20, xp: 0, level: 0 },
    onGround: false,
    sprinting: false,
    wasAirborne: false,
    lastYVelocity: 0,
    hasSpawnedSafely: false // Tracking protection field for initial spawns
};

// Inventories Mapping Data structures
let hotbar = Array(9).fill(null);
let inventory = Array(27).fill(null);
let armor = Array(4).fill(null);
let selectedHotbarIndex = 0;

let gameActive = false;
let activeContainerWindow = null;
let activeInteractedBlockKey = null; 
let worldTime = 0; 
let daysSurvived = 0;
let blocksBroken = 0;
let mobsKilled = 0;

let activeFurnaces = {}; 
let chestStorages = {}; 
let craftingGridState = Array(9).fill(null);
let draggingItem = null;

let mobs = [];
let particles = [];
let raycaster, handMesh, walkBobTimer = 0;
let audioCtx = null;
let keys = {};

// Asynchronous Timers References
let autosaveIntervalId = null;
let hungerIntervalId = null;
let boundBeforeUnloadHandler = null;

// ==========================================================================
// INITIALIZATION AND HOOK SETUP
// ==========================================================================

window.addEventListener('DOMContentLoaded', () => {
    if(localStorage.getItem('voxel_craft_secure_save')) {
        document.getElementById('loadGameBtn').classList.remove('hidden');
    }
    
    document.getElementById('newGameBtn').onclick = () => launchWorldSession(false);
    document.getElementById('loadGameBtn').onclick = () => launchWorldSession(true);
    document.getElementById('resumeGameBtn').onclick = () => resumeWorldSession();
    document.getElementById('saveQuitBtn').onclick = () => saveAndExitEngine();
    document.getElementById('respawnBtn').onclick = () => executePlayerRespawn();
    
    // Wire up close container buttons dynamically
    document.querySelectorAll('.close-btn').forEach(btn => {
        btn.onclick = () => shutAllContainerWindows();
    });
});

function launchWorldSession(shouldLoadSave) {
    document.getElementById('mainMenu').style.display = 'none';
    document.getElementById('hud').classList.remove('hidden');
    
    initializeEngineCore();
    purgeRunningLoops();

    if (shouldLoadSave) {
        parseSavePackage();
    } else {
        buildProceduralMatrix();
        populateFallbackStartingGear();
    }

    setupInputControllers();
    refreshHUDHotbarDisplay();
    updateStatusMeters();
    
    gameActive = true;
    player.hasSpawnedSafely = false; // Reset spawn safety tracking flag
    document.body.requestPointerLock();
    
    autosaveIntervalId = setInterval(serializeWorldData, 60000);
    hungerIntervalId = setInterval(processHungerDepletionTick, 12000);
    
    boundBeforeUnloadHandler = () => serializeWorldData();
    window.addEventListener('beforeunload', boundBeforeUnloadHandler);

    clock.getDelta(); 
    animateEngineTick();
}

function initializeEngineCore() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x88ccff);
    scene.fog = new THREE.FogExp2(0x88ccff, 0.025);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.rotation.order = 'YXZ';

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    clock = new THREE.Clock();
    raycaster = new THREE.Raycaster();

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);
    const sunLight = new THREE.DirectionalLight(0xffffff, 0.8);
    sunLight.position.set(40, 80, 40);
    scene.add(sunLight);

    const handGeo = new THREE.BoxGeometry(0.2, 0.2, 0.5);
    const handMat = new THREE.MeshStandardMaterial({ color: 0xd9b38c });
    handMesh = new THREE.Mesh(handGeo, handMat);
    camera.add(handMesh);
    scene.add(camera);
    handMesh.position.set(0.4, -0.4, -0.6);
}

function purgeRunningLoops() {
    if(autosaveIntervalId) clearInterval(autosaveIntervalId);
    if(hungerIntervalId) clearInterval(hungerIntervalId);
    if(boundBeforeUnloadHandler) {
        window.removeEventListener('beforeunload', boundBeforeUnloadHandler);
    }
    if(animationFrameId) cancelAnimationFrame(animationFrameId);
}

function triggerAudioNode() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function fireAudioSynth(mode) {
    if(!audioCtx) return;
    let osc = audioCtx.createOscillator();
    let gainNode = audioCtx.createGain();
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    let now = audioCtx.currentTime;

    if(mode === 'break') {
        osc.type = 'triangle'; osc.frequency.setValueAtTime(120, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.15);
        gainNode.gain.setValueAtTime(0.3, now); gainNode.gain.linearRampToValueAtTime(0.01, now + 0.15);
        osc.start(now); osc.stop(now + 0.15);
    } else if(mode === 'place') {
        osc.type = 'sine'; osc.frequency.setValueAtTime(180, now);
        gainNode.gain.setValueAtTime(0.15, now); gainNode.gain.linearRampToValueAtTime(0.01, now + 0.1);
        osc.start(now); osc.stop(now + 0.1);
    } else if(mode === 'hurt') {
        osc.type = 'sawtooth'; osc.frequency.setValueAtTime(90, now);
        gainNode.gain.setValueAtTime(0.4, now); gainNode.gain.linearRampToValueAtTime(0.01, now + 0.3);
        osc.start(now); osc.stop(now + 0.3);
    } else if(mode === 'eat') {
        osc.type = 'triangle'; osc.frequency.setValueAtTime(250, now);
        gainNode.gain.setValueAtTime(0.2, now); gainNode.gain.linearRampToValueAtTime(0.01, now + 0.1);
        osc.start(now); osc.stop(now + 0.1);
    }
}

// ==========================================================================
// WORLD GENERATION MATRIX
// ==========================================================================

function buildProceduralMatrix() {
    for (let x = 0; x < CHUNK_SIZE; x++) {
        for (let z = 0; z < CHUNK_SIZE; z++) {
            let height = Math.floor(Math.sin(x * 0.1) * 3 + Math.cos(z * 0.1) * 3 + 12);
            for (let y = 0; y < WORLD_MAX_HEIGHT; y++) {
                let type = 0;
                if (y === height) type = 1; 
                else if (y < height && y > height - 4) type = 2; 
                else if (y <= height - 4 && y > 0) {
                    type = 3; 
                    let rand = Math.random();
                    if(rand < 0.03) type = 6; 
                    else if(rand < 0.07) type = 7; 
                }
                if(type !== 0) worldBlocks[`${x},${y},${z}`] = type;
            }
            // Foliage generation logic
            if(Math.random() < 0.02 && x > 2 && x < CHUNK_SIZE-2 && z > 2 && z < CHUNK_SIZE-2) {
                let surfY = height + 1;
                for(let h=0; h<4; h++) worldBlocks[`${x},${surfY+h},${z}`] = 4;
                for(let lx=-1; lx<=1; lx++) {
                    for(let lz=-1; lz<=1; lz++) {
                        worldBlocks[`${x+lx},${surfY+3},${z+lz}`] = 5;
                        worldBlocks[`${x+lx},${surfY+4},${z+lz}`] = 5;
                    }
                }
            }
        }
    }
    reconstructMeshes();
}

function reconstructMeshes() {
    for(let key in activeMeshes) { scene.remove(activeMeshes[key]); }
    activeMeshes = {};

    const blockMatMap = {};
    for(let id in BLOCK_TYPES) {
        if(BLOCK_TYPES[id].color) {
            blockMatMap[id] = new THREE.MeshStandardMaterial({ color: BLOCK_TYPES[id].color });
        }
    }

    for(let key in worldBlocks) {
        let type = worldBlocks[key];
        if(type === 0) continue;
        let [x, y, z] = key.split(',').map(Number);
        
        let mesh = new THREE.Mesh(sharedBoxGeometry, blockMatMap[type]);
        mesh.position.set(x, y, z);
        scene.add(mesh);
        activeMeshes[key] = mesh;
    }
}

function populateFallbackStartingGear() {
    hotbar[0] = { type: 1, count: 64 };
    hotbar[1] = { type: 16, count: 1 };
    hotbar[2] = { type: 8, count: 2 };
    hotbar[3] = { type: 9, count: 4 };
    hotbar[4] = { type: 15, count: 12 };
    hotbar[5] = { type: 13, count: 1 };
}

// ==========================================================================
// CONTROL INTERFACES & INPUT ROUTINES
// ==========================================================================

function setupInputControllers() {
    window.onkeydown = (e) => {
        triggerAudioNode();
        keys[e.code] = true;
        if (e.code === 'Escape') togglePauseState();
        if (e.code === 'KeyE' && gameActive) triggerWindowInterface(document.getElementById('inventoryWindow'));
        if (e.code === 'KeyC' && gameActive) triggerWindowInterface(document.getElementById('craftingWindow'));
        if (e.keyCode >= 49 && e.keyCode <= 57) {
            selectedHotbarIndex = e.keyCode - 49;
            refreshHUDHotbarDisplay();
        }
    };
    window.onkeyup = (e) => { keys[e.code] = false; };
    window.onmousemove = (e) => {
        if (document.pointerLockElement !== document.body || activeContainerWindow) return;
        player.rotation.y -= e.movementX * 0.0025;
        player.rotation.x -= e.movementY * 0.0025;
        player.rotation.x = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, player.rotation.x));
        camera.rotation.set(player.rotation.x, player.rotation.y, 0);
    };
    window.onmousedown = (e) => {
        if (document.pointerLockElement !== document.body || activeContainerWindow) return;
        if (e.button === 0) processLeftMouseClickMining();
        if (e.button === 2) processRightMouseClickPlacement();
    };
}

function togglePauseState() {
    if (activeContainerWindow) { shutAllContainerWindows(); return; }
    if (gameActive) {
        gameActive = false; document.exitPointerLock();
        document.getElementById('pauseMenu').classList.remove('hidden');
    } else {
        resumeWorldSession();
    }
}

function resumeWorldSession() {
    document.getElementById('pauseMenu').classList.add('hidden');
    gameActive = true; document.body.requestPointerLock();
}

// ==========================================================================
// TARGET ANALYSIS & INTERACTIVE COMBAT ENGINE
// ==========================================================================

function processLeftMouseClickMining() {
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const searchableTargets = Object.values(activeMeshes).concat(mobs);
    const intersects = raycaster.intersectObjects(searchableTargets);
    
    if (intersects.length > 0 && intersects[0].distance < 6) {
        let obj = intersects[0].object;
        if(obj.isMob) { strikeTargetMob(obj); return; }

        let p = obj.position;
        let key = `${p.x},${p.y},${p.z}`;
        let type = worldBlocks[key];

        if (type) {
            fireAudioSynth('break');
            triggerVoxelDebrisCloud(p, BLOCK_TYPES[type].color);
            
            if(type === 9 && chestStorages[key]) {
                chestStorages[key].forEach(item => { if(item) processInventoryInjection(item.type, item.count); });
                delete chestStorages[key];
            }

            processInventoryInjection(type, 1);
            delete worldBlocks[key];
            scene.remove(obj);
            delete activeMeshes[key];
            blocksBroken++;
            document.getElementById('statBroken').innerText = blocksBroken;
            if(type === 6 || type === 7) awardExperiencePoints(15);
        }
    }
}

function processRightMouseClickPlacement() {
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    const intersects = raycaster.intersectObjects(Object.values(activeMeshes));
    
    if (intersects.length > 0 && intersects[0].distance < 6) {
        let obj = intersects[0].object;
        let p = obj.position;
        let targetKey = `${p.x},${p.y},${p.z}`;
        let targetBlockType = worldBlocks[targetKey];

        if(targetBlockType === 8) {
            activeInteractedBlockKey = targetKey;
            if(!activeFurnaces[targetKey]) activeFurnaces[targetKey] = { input: null, fuel: null, output: null, burnTime: 0 };
            refreshFurnaceInterfaceUI(); triggerWindowInterface(document.getElementById('furnaceWindow')); return;
        }
        if(targetBlockType === 9) {
            activeInteractedBlockKey = targetKey;
            if(!chestStorages[targetKey]) chestStorages[targetKey] = Array(27).fill(null);
            launchChestInterfaceUI(); return;
        }
        if(targetBlockType === 17) { triggerWindowInterface(document.getElementById('enchantingWindow')); return; }

        let held = hotbar[selectedHotbarIndex];
        if(held && BLOCK_TYPES[held.type].isFood) {
            fireAudioSynth('eat');
            player.stats.hunger = Math.min(player.stats.maxHunger, player.stats.hunger + BLOCK_TYPES[held.type].foodVal);
            held.count--; if(held.count <= 0) hotbar[selectedHotbarIndex] = null;
            refreshHUDHotbarDisplay(); updateStatusMeters(); return;
        }

        if(held && held.count > 0 && BLOCK_TYPES[held.type].solid !== false) {
            let faceNormal = intersects[0].face.normal;
            let px = p.x + faceNormal.x; let py = p.y + faceNormal.y; let pz = p.z + faceNormal.z;
            
            let pMinX = player.pos.x - PLAYER_RADIUS, pMaxX = player.pos.x + PLAYER_RADIUS;
            let pMinY = player.pos.y - PLAYER_HEIGHT, pMaxY = player.pos.y;
            let pMinZ = player.pos.z - PLAYER_RADIUS, pMaxZ = player.pos.z + PLAYER_RADIUS;

            if(px + 0.5 > pMinX && px - 0.5 < pMaxX && py + 0.5 > pMinY && py - 0.5 < pMaxY && pz + 0.5 > pMinZ && pz - 0.5 < pMaxZ) {
                return; 
            }

            let newKey = `${px},${py},${pz}`;
            if(!worldBlocks[newKey]) {
                worldBlocks[newKey] = held.type;
                let mat = new THREE.MeshStandardMaterial({ color: BLOCK_TYPES[held.type].color });
                let mesh = new THREE.Mesh(sharedBoxGeometry, mat);
                mesh.position.set(px, py, pz);
                scene.add(mesh);
                activeMeshes[newKey] = mesh;
                fireAudioSynth('place');
                
                held.count--; if(held.count <= 0) hotbar[selectedHotbarIndex] = null;
                refreshHUDHotbarDisplay();
            }
        }
    }
}

function processInventoryInjection(type, count) {
    for(let i=0; i<9; i++) {
        if(hotbar[i] && hotbar[i].type === type && hotbar[i].count < 64) { hotbar[i].count += count; refreshHUDHotbarDisplay(); return; }
    }
    for(let i=0; i<27; i++) {
        if(inventory[i] && inventory[i].type === type && inventory[i].count < 64) { inventory[i].count += count; return; }
    }
    for(let i=0; i<9; i++) { if(!hotbar[i]) { hotbar[i] = { type, count }; refreshHUDHotbarDisplay(); return; } }
    for(let i=0; i<27; i++) { if(!inventory[i]) { inventory[i] = { type, count }; return; } }
}

// ==========================================================================
// HOSTILE SPAWN CYCLES & COMBAT LOGIC RESTORED
// ==========================================================================

function spawnHostileEntity(x, y, z) {
    const mobGeo = new THREE.BoxGeometry(0.8, 1.8, 0.8);
    const checkSpiderType = Math.random() < 0.35;
    const mobMat = new THREE.MeshStandardMaterial({ color: checkSpiderType ? 0x7a1f1d : 0x2e5c1e });
    const mesh = new THREE.Mesh(mobGeo, mobMat);
    mesh.position.set(x, y, z); mesh.isMob = true; mesh.health = checkSpiderType ? 12 : 20; mesh.isSpider = checkSpiderType;
    scene.add(mesh); mobs.push(mesh);
}

function updateMobAITasks(delta) {
    if(Math.random() < 0.005 && mobs.length < 6) {
        let spawnX = player.pos.x + (Math.random() * 30 - 15);
        let spawnZ = player.pos.z + (Math.random() * 30 - 15);
        let spawnY = resolveGroundAltitudeAt(spawnX, spawnZ) + 2;
        if(spawnY > 1) spawnHostileEntity(spawnX, spawnY, spawnZ);
    }
    for(let i = mobs.length - 1; i >= 0; i--) {
        let m = mobs[i]; 
        let vectorDir = new THREE.Vector3().subVectors(player.pos, m.position); 
        vectorDir.y = 0;
        let exactDistance = vectorDir.length();
        
        if(exactDistance < 18 && exactDistance > 1.2) {
            vectorDir.normalize(); 
            m.position.addScaledVector(vectorDir, (m.isSpider ? 3.5 : 2.0) * delta);
            m.position.y = resolveGroundAltitudeAt(m.position.x, m.position.z) + 0.9;
        } else if(exactDistance <= 1.2 && Math.random() < 0.02) {
            let aggregateArmorAbsorption = 0;
            for(let a=0; a<4; a++) if(armor[a]) aggregateArmorAbsorption += 0.15;
            let finalDealtDamage = Math.max(1, Math.round((m.isSpider ? 2 : 3) * (1 - aggregateArmorAbsorption)));
            inflictDamageOnPlayer(finalDealtDamage, m.isSpider ? "Spider Bite Infection" : "Undead Attack");
        }
    }
}

function strikeTargetMob(mobMesh) {
    let finalAttackDamage = 2; let held = hotbar[selectedHotbarIndex];
    if(held && held.type === 13) finalAttackDamage = 6;
    if(held && held.enchanted) finalAttackDamage += held.damageBonus;
    
    mobMesh.health -= finalAttackDamage; fireAudioSynth('hurt');
    triggerVoxelDebrisCloud(mobMesh.position, 0xff0000);
    if(mobMesh.health <= 0) {
        scene.remove(mobMesh); mobs.splice(mobs.indexOf(mobMesh), 1);
        mobsKilled++; document.getElementById('statMobs').innerText = mobsKilled;
        awardExperiencePoints(45); if(Math.random() < 0.5) processInventoryInjection(15, 1);
    }
}

function resolveGroundAltitudeAt(x, z) {
    let mapX = Math.floor(x), mapZ = Math.floor(z);
    for(let y = WORLD_MAX_HEIGHT; y >= 0; y--) {
        if(worldBlocks[`${mapX},${y},${mapZ}`]) return y;
    }
    return 0;
}

// ==========================================================================
// CONTAINER CONTROL MATRIX (ANTI-DUPE ROUTINES)
// ==========================================================================

function assembleCraftingGridStructure() {
    const grid = document.getElementById('craftingGrid'); grid.innerHTML = '';
    for(let i=0; i<9; i++) {
        let cell = document.createElement('div'); cell.className = 'slot';
        cell.onclick = (e) => triggerSlotInteractionHandler(e, i, 'craft');
        if(craftingGridState[i]) {
            cell.innerHTML = `<span class="item-icon">${BLOCK_TYPES[craftingGridState[i].type].icon}</span><span class="item-count">${craftingGridState[i].count}</span>`;
        }
        grid.appendChild(cell);
    }
    recalculateRecipeOutputs();
}

function recalculateRecipeOutputs() {
    const outSlot = document.getElementById('craftingOutput'); outSlot.innerHTML = '';
    let flatProfile = craftingGridState.map(i => i ? i.type : 0);
    let potentialMatch = null;

    if(flatProfile[0] === 4) potentialMatch = { type: 11, count: 4 }; 
    else if(flatProfile[0] === 12 && flatProfile[3] === 12 && flatProfile[6] === 11) potentialMatch = { type: 13, count: 1 }; 
    else if(flatProfile[0] === 12 && flatProfile[1] === 0 && flatProfile[2] === 12 &&
            flatProfile[3] === 12 && flatProfile[4] === 12 && flatProfile[5] === 12 &&
            flatProfile[6] === 12 && flatProfile[7] === 12 && flatProfile[8] === 12) potentialMatch = { type: 14, count: 1 };
    
    if(potentialMatch) {
        outSlot.innerHTML = `<span class="item-icon">${BLOCK_TYPES[potentialMatch.type].icon}</span><span class="item-count">${potentialMatch.count}</span>`;
        outSlot.dataset.recipeOutput = JSON.stringify(potentialMatch);
    } else { outSlot.removeAttribute('data-recipeOutput'); }
}

function refreshFurnaceInterfaceUI() {
    if(!activeInteractedBlockKey || !activeFurnaces[activeInteractedBlockKey]) return;
    let fData = activeFurnaces[activeInteractedBlockKey];
    updateSlotElementMarkup(document.getElementById('furnaceInput'), fData.input);
    updateSlotElementMarkup(document.getElementById('furnaceFuel'), fData.fuel);
    updateSlotElementMarkup(document.getElementById('furnaceOutput'), fData.output);
    let indicatorArrow = document.getElementById('furnaceProgressArrow');
    if(fData.burnTime > 0) indicatorArrow.classList.add('active'); else indicatorArrow.classList.remove('active');
}

function updateSlotElementMarkup(element, sourceData) {
    element.innerHTML = '';
    if(sourceData) element.innerHTML = `<span class="item-icon">${BLOCK_TYPES[sourceData.type].icon}</span><span class="item-count">${sourceData.count}</span>`;
}

function processingThermalFurnaceBurnCycles() {
    for(let key in activeFurnaces) {
        let furnaceInstance = activeFurnaces[key];
        if(furnaceInstance.burnTime > 0) {
            furnaceInstance.burnTime--;
            if(furnaceInstance.input && furnaceInstance.input.type === 6 && (!furnaceInstance.output || furnaceInstance.output.type === 12 && furnaceInstance.output.count < 64)) {
                furnaceInstance.input.count--; if(furnaceInstance.input.count <= 0) furnaceInstance.input = null;
                if(!furnaceInstance.output) furnaceInstance.output = { type: 12, count: 1 }; else furnaceInstance.output.count++;
                awardExperiencePoints(10);
            }
        }
        if(furnaceInstance.burnTime <= 0 && furnaceInstance.input && furnaceInstance.fuel) {
            if(furnaceInstance.fuel.type === 7 || furnaceInstance.fuel.type === 4 || furnaceInstance.fuel.type === 11) {
                furnaceInstance.fuel.count--; if(furnaceInstance.fuel.count <= 0) furnaceInstance.fuel = null;
                furnaceInstance.burnTime = 40;
            }
        }
    }
    if(activeContainerWindow && activeContainerWindow.id === "furnaceWindow") refreshFurnaceInterfaceUI();
}

function refreshHUDHotbarDisplay() {
    const bin = document.getElementById('hotbarContainer'); bin.innerHTML = '';
    for (let i = 0; i < 9; i++) {
        let matchedItem = hotbar[i];
        let displaySlot = document.createElement('div');
        displaySlot.className = `slot ${i === selectedHotbarIndex ? 'selected' : ''}`;
        if (matchedItem) displaySlot.innerHTML = `<span class="item-icon">${BLOCK_TYPES[matchedItem.type].icon}</span><span class="item-count">${matchedItem.count}</span>`;
        bin.appendChild(displaySlot);
    }
}

function triggerWindowInterface(targetWindow) {
    if(activeContainerWindow) {
        activeContainerWindow.classList.add('hidden');
        document.getElementById('containerWindowsOverlay').classList.add('hidden');
        if(activeContainerWindow === targetWindow) { shutAllContainerWindows(); return; }
    }
    activeContainerWindow = targetWindow; 
    targetWindow.classList.remove('hidden');
    document.getElementById('containerWindowsOverlay').classList.remove('hidden');
    document.exitPointerLock();
    if(targetWindow.id === 'inventoryWindow') assembleStorageGridElements();
    if(targetWindow.id === 'craftingWindow') assembleCraftingGridStructure();
}

function shutAllContainerWindows() {
    if(draggingItem) {
        processInventoryInjection(draggingItem.type, draggingItem.count);
        draggingItem = null;
        document.getElementById('draggingItemProxy').classList.add('hidden');
    }
    if(activeContainerWindow) activeContainerWindow.classList.add('hidden');
    document.getElementById('containerWindowsOverlay').classList.add('hidden');
    activeContainerWindow = null; activeInteractedBlockKey = null;
    if(gameActive) document.body.requestPointerLock();
}

function assembleStorageGridElements() {
    const isVaultInteracted = (activeInteractedBlockKey !== null);
    const activeDataset = isVaultInteracted ? chestStorages[activeInteractedBlockKey] : inventory;

    const mainPanel = document.getElementById('mainInvGrid'); mainPanel.innerHTML = '';
    for(let i=0; i<27; i++) {
        let cell = document.createElement('div'); cell.className = 'slot';
        cell.onclick = (e) => triggerSlotInteractionHandler(e, i, isVaultInteracted ? 'chest' : 'main');
        if(activeDataset[i]) cell.innerHTML = `<span class="item-icon">${BLOCK_TYPES[activeDataset[i].type].icon}</span><span class="item-count">${activeDataset[i].count}</span>`;
        mainPanel.appendChild(cell);
    }

    const lowerHotbarGrid = document.getElementById('containerHotbarGrid'); lowerHotbarGrid.innerHTML = '';
    for(let i=0; i<9; i++) {
        let cell = document.createElement('div'); cell.className = 'slot';
        cell.onclick = (e) => triggerSlotInteractionHandler(e, i, 'hotbar');
        if(hotbar[i]) cell.innerHTML = `<span class="item-icon">${BLOCK_TYPES[hotbar[i].type].icon}</span><span class="item-count">${hotbar[i].count}</span>`;
        lowerHotbarGrid.appendChild(cell);
    }

    const defensiveGrid = document.getElementById('armorGrid'); defensiveGrid.innerHTML = '';
    const identifiers = ['🪖', '👕', '👖', '🥾'];
    for(let i=0; i<4; i++) {
        let cell = document.createElement('div'); cell.className = 'slot';
        cell.onclick = (e) => triggerSlotInteractionHandler(e, i, 'armor');
        if(armor[i]) cell.innerHTML = `<span class="item-icon">${BLOCK_TYPES[armor[i].type].icon}</span>`;
        else cell.innerHTML = `<span style="opacity:0.25; font-size:20px;">${identifiers[i]}</span>`;
        defensiveGrid.appendChild(cell);
    }
}

function launchChestInterfaceUI() {
    let windowFrame = document.getElementById('inventoryWindow');
    triggerWindowInterface(windowFrame);
    windowFrame.querySelector('.window-title').innerText = "Protected Storage Chest Inventory";
}

function triggerSlotInteractionHandler(e, positionIndex, collectionMode) {
    let operationalArray = null;
    if(collectionMode === 'main') operationalArray = inventory;
    if(collectionMode === 'hotbar') operationalArray = hotbar;
    if(collectionMode === 'armor') operationalArray = armor;
    if(collectionMode === 'chest') operationalArray = chestStorages[activeInteractedBlockKey];
    
    if(collectionMode === 'craft') {
        executeDirectExchangeSequence(craftingGridState, positionIndex);
        recalculateRecipeOutputs(); assembleCraftingGridStructure(); return;
    }

    if(e.currentTarget.id === 'craftingOutput') {
        let parsePayload = e.currentTarget.dataset.recipeOutput;
        if(parsePayload && !draggingItem) {
            draggingItem = JSON.parse(parsePayload);
            craftingGridState = craftingGridState.map(i => {
                if(i) { i.count--; return i.count <= 0 ? null : i; } return null;
            });
            assembleCraftingGridStructure(); syncDraggingProxyElement(e);
        }
        return;
    }

    if(e.currentTarget.dataset.slotType?.startsWith('furnace')) {
        let targetTypeMode = e.currentTarget.dataset.slotType;
        let runningFurnace = activeFurnaces[activeInteractedBlockKey];
        if(targetTypeMode === 'furnaceInput') { let outcome = executeDirectExchangeSequence([runningFurnace.input], 0); runningFurnace.input = outcome[0]; }
        if(targetTypeMode === 'furnaceFuel') { let outcome = executeDirectExchangeSequence([runningFurnace.fuel], 0); runningFurnace.fuel = outcome[0]; }
        if(targetTypeMode === 'furnaceOutput' && !draggingItem && runningFurnace.output) { draggingItem = runningFurnace.output; runningFurnace.output = null; }
        refreshFurnaceInterfaceUI(); return;
    }

    executeDirectExchangeSequence(operationalArray, positionIndex);
    if(activeInteractedBlockKey && collectionMode === 'chest') launchChestInterfaceUI(); else assembleStorageGridElements();
    refreshHUDHotbarDisplay();
}

function executeDirectExchangeSequence(array, idx) {
    if(!draggingItem && array[idx]) { draggingItem = array[idx]; array[idx] = null; }
    else if(draggingItem && !array[idx]) { array[idx] = draggingItem; draggingItem = null; }
    else if(draggingItem && array[idx]) {
        if(array[idx].type === draggingItem.type && array[idx].count < 64) {
            let spaceCombined = array[idx].count + draggingItem.count;
            if(spaceCombined <= 64) { array[idx].count = spaceCombined; draggingItem = null; }
            else { array[idx].count = 64; draggingItem.count = spaceCombined - 64; }
        } else { let intermediateSwap = array[idx]; array[idx] = draggingItem; draggingItem = intermediateSwap; }
    }
    
    let proxyFrame = document.getElementById('draggingItemProxy');
    if(draggingItem) {
        proxyFrame.classList.remove('hidden');
        proxyFrame.querySelector('.proxy-icon').innerText = BLOCK_TYPES[draggingItem.type].icon;
        proxyFrame.querySelector('#draggingCountProxy').innerText = draggingItem.count > 1 ? draggingItem.count : '';
    } else { proxyFrame.classList.add('hidden'); }
    return array;
}

function syncDraggingProxyElement(e) {
    let proxyFrame = document.getElementById('draggingItemProxy');
    if(draggingItem) {
        proxyFrame.style.left = (e.clientX + 10) + 'px'; proxyFrame.style.top = (e.clientY + 10) + 'px';
    }
}
window.addEventListener('mousemove', (e) => { if(activeContainerWindow && draggingItem) syncDraggingProxyElement(e); });

// ==========================================================================
// METRICS TRACKING, DAMAGE PIPELINES, & SPAWN-PROTECTION RESTRICTIONS
// ==========================================================================

function processHungerDepletionTick() {
    if(gameActive && !activeContainerWindow) {
        player.stats.hunger = Math.max(0, player.stats.hunger - 1);
        if(player.stats.hunger <= 0) inflictDamageOnPlayer(1, "Inanition Dehydration");
        updateStatusMeters();
    }
}

function awardExperiencePoints(amount) {
    player.stats.xp += amount; let targetLevelCap = (player.stats.level + 1) * 100;
    if(player.stats.xp >= targetLevelCap) { player.stats.xp -= targetLevelCap; player.stats.level++; }
    updateStatusMeters();
}

function updateStatusMeters() {
    document.getElementById('healthFill').style.width = `${(player.stats.health / player.stats.maxHealth) * 100}%`;
    document.getElementById('hungerFill').style.width = `${(player.stats.hunger / player.stats.maxHunger) * 100}%`;
    let targetLevelCap = (player.stats.level + 1) * 100;
    document.getElementById('xpFill').style.width = `${(player.stats.xp / targetLevelCap) * 100}%`;
    document.getElementById('xpLevelDisplay').innerText = `Level ${player.stats.level}`;
}

function inflictDamageOnPlayer(amount, diagnosticReason) {
    player.stats.health = Math.max(0, player.stats.health - amount);
    fireAudioSynth('hurt'); updateStatusMeters();
    if(player.stats.health <= 0) activateDeathSequenceOverlay(diagnosticReason);
}

function activateDeathSequenceOverlay(cause) {
    gameActive = false; document.exitPointerLock();
    if(draggingItem) { processInventoryInjection(draggingItem.type, draggingItem.count); draggingItem = null; }
    document.getElementById('deathScreen').style.display = 'flex';
    document.getElementById('deathScreen').classList.remove('hidden');
    let highscoreCalculated = blocksBroken + (mobsKilled * 10) + (daysSurvived * 50);
    document.getElementById('scoreDisplay').innerText = `Total Score: ${highscoreCalculated} | Reason: ${cause}`;
}

function executePlayerRespawn() {
    player.stats.health = 20; player.stats.hunger = 20;
    player.pos.set(24, 25, 24); player.velocity.set(0,0,0);
    player.hasSpawnedSafely = false; // Arm spawn-protection routine for clean safe drop
    updateStatusMeters(); document.getElementById('deathScreen').classList.add('hidden');
    document.getElementById('deathScreen').style.display = 'none';
    gameActive = true; document.body.requestPointerLock();
    clock.getDelta(); animateEngineTick();
}

// ==========================================================================
// STORAGE SERIALIZATION & ENCHANTING ENGINES
// ==========================================================================

function serializeWorldData() {
    if(worldBlocks && Object.keys(worldBlocks).length === 0) return;
    const saveContainer = {
        worldBlocks, playerStats: player.stats, hotbar, inventory, armor,
        metrics: { blocksBroken, mobsKilled, daysSurvived, worldTime }
    };
    localStorage.setItem('voxel_craft_secure_save', JSON.stringify(saveContainer));
}

function parseSavePackage() {
    try {
        const rawPackage = localStorage.getItem('voxel_craft_secure_save');
        if(!rawPackage) { buildProceduralMatrix(); populateFallbackStartingGear(); return; }
        const data = JSON.parse(rawPackage);
        
        worldBlocks = data.worldBlocks; player.stats = data.playerStats;
        hotbar = data.hotbar; inventory = data.inventory; armor = data.armor;
        blocksBroken = data.metrics.blocksBroken; mobsKilled = data.metrics.mobsKilled;
        daysSurvived = data.metrics.daysSurvived; worldTime = data.metrics.worldTime;

        document.getElementById('statBroken').innerText = blocksBroken;
        document.getElementById('statMobs').innerText = mobsKilled;
        document.getElementById('statDays').innerText = daysSurvived;
        reconstructMeshes();
    } catch(err) {
        console.warn("Checksum matching failed. Generating clean slate.", err);
        worldBlocks = {}; buildProceduralMatrix(); populateFallbackStartingGear();
    }
}

function releaseEngineMemoryContext() {
    purgeRunningLoops();
    for(let key in activeMeshes) { scene.remove(activeMeshes[key]); }
    mobs.forEach(m => scene.remove(m));
    sharedBoxGeometry.dispose();
    if(renderer) { renderer.dispose(); renderer.domElement.remove(); }
}

function saveAndExitEngine() {
    serializeWorldData(); releaseEngineMemoryContext(); location.reload();
}

function triggerVoxelDebrisCloud(pos, colorHex) {
    if(!colorHex) colorHex = 0xffffff;
    const microGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    const microMat = new THREE.MeshBasicMaterial({ color: colorHex });
    for(let i=0; i<6; i++) {
        let singleDebris = new THREE.Mesh(microGeo, microMat); singleDebris.position.copy(pos);
        singleDebris.velocity = new THREE.Vector3(Math.random()-0.5, Math.random()*0.5, Math.random()-0.5).multiplyScalar(5);
        scene.add(singleDebris); particles.push(singleDebris);
        setTimeout(() => { 
            scene.remove(singleDebris); microGeo.dispose(); microMat.dispose(); 
            particles.splice(particles.indexOf(singleDebris), 1); 
        }, 500);
    }
}

// ==========================================================================
// RIGID COLLISION RESOLUTION AABB CORE ENGINE
// ==========================================================================

function queryCoordinatesSolidState(x, y, z) {
    let indexKey = `${Math.floor(x)},${Math.floor(y)},${Math.floor(z)}`;
    return worldBlocks[indexKey] && BLOCK_TYPES[worldBlocks[indexKey]].solid;
}

function runAABBPhysicsCalculations(delta, velocityScale) {
    let axisMovementVector = new THREE.Vector3();
    if(keys['KeyW']) axisMovementVector.z -= 1; if(keys['KeyS']) axisMovementVector.z += 1;
    if(keys['KeyA']) axisMovementVector.x -= 1; if(keys['KeyD']) axisMovementVector.x += 1;
    axisMovementVector.normalize().applyAxisAngle(new THREE.Vector3(0,1,0), player.rotation.y).multiplyScalar(velocityScale);

    player.velocity.x = axisMovementVector.x; player.velocity.z = axisMovementVector.z;
    player.velocity.y -= 22.0 * delta; 

    player.lastYVelocity = player.velocity.y;
    let computedStep = player.velocity.clone().multiplyScalar(delta);

    // Lateral Plane Resolving (X Axis)
    player.pos.x += computedStep.x;
    if (evaluateIntersections()) { player.pos.x -= computedStep.x; player.velocity.x = 0; }

    // Lateral Plane Resolving (Z Axis)
    player.pos.z += computedStep.z;
    if (evaluateIntersections()) { player.pos.z -= computedStep.z; player.velocity.z = 0; }

    // Vertical Plane Resolving (Y Axis & Protection Logic Check)
    player.pos.y += computedStep.y;
    if (evaluateIntersections()) {
        if (player.velocity.y < 0) { 
            player.pos.y = Math.ceil(player.pos.y - PLAYER_HEIGHT) + PLAYER_HEIGHT;
            
            // CRITICAL CHANGE: Only apply fall damage if the initial protection pass has cleared
            if(player.wasAirborne && player.lastYVelocity < -11.0) {
                if (player.hasSpawnedSafely) {
                    let fallDamageCalculated = Math.abs(Math.round((player.lastYVelocity + 10.0) * 1.5));
                    if(fallDamageCalculated > 0) inflictDamageOnPlayer(fallDamageCalculated, "High Velocity Elevation Kinetic Drop");
                }
            }
            
            player.velocity.y = 0; 
            player.onGround = true; 
            player.wasAirborne = false;
            player.hasSpawnedSafely = true; // Safe contact achieved, enable damage tracking going forward
        } else if (player.velocity.y > 0) { 
            player.pos.y = Math.floor(player.pos.y) - 0.01;
            player.velocity.y = 0;
        }
    } else {
        if (Math.abs(player.velocity.y) > 0.1) { player.onGround = false; player.wasAirborne = true; }
    }

    if(keys['Space'] && player.onGround) { player.velocity.y = 7.8; player.onGround = false; player.wasAirborne = true; }
}

function evaluateIntersections() {
    let lowerBoundX = Math.floor(player.pos.x - PLAYER_RADIUS), upperBoundX = Math.floor(player.pos.x + PLAYER_RADIUS);
    let lowerBoundY = Math.floor(player.pos.y - PLAYER_HEIGHT), upperBoundY = Math.floor(player.pos.y);
    let lowerBoundZ = Math.floor(player.pos.z - PLAYER_RADIUS), upperBoundZ = Math.floor(player.pos.z + PLAYER_RADIUS);

    for (let x = lowerBoundX; x <= upperBoundX; x++) {
        for (let y = lowerBoundY; y <= upperBoundY; y++) {
            for (let z = lowerBoundZ; z <= upperBoundZ; z++) {
                if (queryCoordinatesSolidState(x, y, z)) {
                    let matchX = (player.pos.x + PLAYER_RADIUS > x) && (player.pos.x - PLAYER_RADIUS < x + 1);
                    let matchY = (player.pos.y > y) && (player.pos.y - PLAYER_HEIGHT < y + 1);
                    let matchZ = (player.pos.z + PLAYER_RADIUS > z) && (player.pos.z - PLAYER_RADIUS < z + 1);
                    if (matchX && matchY && matchZ) return true;
                }
            }
        }
    }
    return false;
}

// ==========================================================================
// RENDER TICK PIPELINES & RADAR DISPLAY MAPS
// ==========================================================================

function animateEngineTick() {
    if (!gameActive) return;
    animationFrameId = requestAnimationFrame(animateEngineTick);
    
    let elapsedDelta = clock.getDelta();
    if(elapsedDelta > 0.1) elapsedDelta = 0.1;

    if (!activeContainerWindow) {
        worldTime += elapsedDelta * 15;
        if(worldTime >= 24000) { worldTime = 0; daysSurvived++; document.getElementById('statDays').innerText = daysSurvived; }
        
        let contextPhase = "Morning Flight";
        if(worldTime > 12000 && worldTime < 14000) { scene.fog.color.setHex(0xcc6633); contextPhase = "Sunset Dusk"; }
        else if(worldTime >= 14000 && worldTime < 22000) { scene.fog.color.setHex(0x0a0a1a); contextPhase = "Night Watch"; }
        else if(worldTime >= 22000) { scene.fog.color.setHex(0xddaa66); contextPhase = "Dawn Horizon"; }
        else { scene.fog.color.setHex(0x88ccff); }
        
        renderer.setClearColor(scene.fog.color);
        document.getElementById('timeDisplay').innerText = `${contextPhase} (${Math.floor(worldTime)})`;

        if(Math.floor(worldTime) % 30 === 0) processingThermalFurnaceBurnCycles();

        let adjustedVelocityScalar = keys['ShiftLeft'] ? 7.2 : 4.2;
        runAABBPhysicsCalculations(elapsedDelta, adjustedVelocityScalar);

        camera.position.copy(player.pos);
        if(player.velocity.clone().setY(0).lengthSq() > 0 && player.onGround) {
            walkBobTimer += elapsedDelta * 14;
            camera.position.y += Math.sin(walkBobTimer) * 0.04;
        }

        updateMobAITasks(elapsedDelta);
        particles.forEach(p => p.position.addScaledVector(p.velocity, elapsedDelta));
        renderRadarMinimapCanvas();
        
        document.getElementById('posDisplay').innerText = `${Math.floor(player.pos.x)}, ${Math.floor(player.pos.y)}, ${Math.floor(player.pos.z)}`;
    }
    renderer.render(scene, camera);
}

function renderRadarMinimapCanvas() {
    const contextCanvas = document.getElementById('minimap'); const ctx = contextCanvas.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0,0,120,120);
    let targetPx = Math.floor(player.pos.x); let targetPz = Math.floor(player.pos.z);
    let targetPy = Math.floor(player.pos.y - 1);

    for(let x = -15; x <= 15; x++) {
        for(let z = -15; z <= 15; z++) {
            let trackedVoxelId = worldBlocks[`${targetPx+x},${targetPy},${targetPz+z}`];
            if(!trackedVoxelId) trackedVoxelId = worldBlocks[`${targetPx+x},${targetPy-1},${targetPz+z}`]; 
            if(trackedVoxelId && BLOCK_TYPES[trackedVoxelId].color) {
                ctx.fillStyle = '#' + BLOCK_TYPES[trackedVoxelId].color.toString(16).padStart(6, '0');
                ctx.fillRect(60 + x*4, 60 + z*4, 4, 4);
            }
        }
    }
    ctx.fillStyle = '#ff3333'; ctx.fillRect(58, 58, 4, 4);
}