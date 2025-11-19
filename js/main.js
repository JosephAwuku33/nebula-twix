import { dist, playSound } from './utils.js';
import { Player, Enemy, Particle } from './entities.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- UI Elements ---
const scoreEl = document.getElementById('score-display');
const hpBar = document.getElementById('health-bar');
const hpText = document.getElementById('hp-text');
const fluxBar = document.getElementById('flux-bar');
const fluxText = document.getElementById('flux-text');
const logEl = document.getElementById('system-log');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreEl = document.getElementById('final-score');

// --- Game State ---
let gameActive = false;
let score = 0;
let frames = 0;
let timeScale = 1.0;
let screenShake = 0;
let animationId;

// --- Entities ---
let player;
let projectiles = [];
let enemies = [];
let particles = [];

// --- Input Handling ---
const keys = {};
const mouse = { x: 0, y: 0, down: false };

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (!gameActive) return;
    if (e.code === 'Digit1') player.switchWeapon(0);
    if (e.code === 'Digit2') player.switchWeapon(1);
    if (e.code === 'Digit3') player.switchWeapon(2);
});
window.addEventListener('keyup', e => keys[e.code] = false);
window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('mousedown', () => mouse.down = true);
window.addEventListener('mouseup', () => mouse.down = false);

// --- Helpers ---

function log(msg, type = 'info') {
    const entry = document.createElement('div');
    entry.className = `log-entry ${type}`;
    entry.innerText = `> ${msg}`;
    logEl.prepend(entry);
    if (logEl.children.length > 6) logEl.lastChild.remove();
}

function spawnParticles(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
        particles.push(new Particle(x, y, color, speed * Math.random(), Math.random() * 3, 30 + Math.random() * 20));
    }
}

// --- Core Loop ---

function init() {
    player = new Player(canvas.width, canvas.height, log);
    projectiles = [];
    enemies = [];
    particles = [];
    score = 0;
    frames = 0;
    gameActive = true;
    scoreEl.innerText = "000000";
    log("SYSTEM INITIALIZED. ENGINES ONLINE.", 'sys');
    log("WARNING: HOSTILE SIGNATURES DETECTED.", 'warn');

    // Clear any existing loop
    if (animationId) cancelAnimationFrame(animationId);
    update();
}

function update() {
    if (!gameActive) return;

    // 1. Clear & Shake
    if (screenShake > 0) {
        const rx = (Math.random() - 0.5) * screenShake;
        const ry = (Math.random() - 0.5) * screenShake;
        ctx.setTransform(1, 0, 0, 1, rx, ry);
        screenShake *= 0.9;
        if (screenShake < 0.5) screenShake = 0;
    } else {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
    }

    ctx.fillStyle = 'rgba(5, 5, 10, 0.4)'; // Trails
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid Background
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.05)';
    ctx.lineWidth = 1;
    const gridSize = 50;
    const offsetX = -player.x * 0.5 % gridSize;
    const offsetY = -player.y * 0.5 % gridSize;

    ctx.beginPath();
    for (let x = offsetX; x < canvas.width; x += gridSize) { ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); }
    for (let y = offsetY; y < canvas.height; y += gridSize) { ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); }
    ctx.stroke();

    // 2. Player Logic
    timeScale = player.update(keys, mouse, canvas.width, canvas.height);
    player.draw(ctx);

    if (mouse.down) {
        const isRail = player.shoot(projectiles, frames);
        if (isRail) screenShake = 10;
    }

    // 3. Projectiles
    projectiles.forEach((p, index) => {
        p.update(canvas.width, canvas.height);
        p.draw(ctx);
        if (p.markedForDeletion) projectiles.splice(index, 1);
    });

    // 4. Enemies
    if (frames % (Math.max(20, 60 - Math.floor(score / 1000))) === 0) {
        enemies.push(new Enemy(canvas.width, canvas.height));
    }

    enemies.forEach((e, eIndex) => {
        e.update(player, timeScale);
        e.draw(ctx);

        // Collision: Player
        if (dist(player.x, player.y, e.x, e.y) < e.size + 15) {
            player.hp -= 20;
            screenShake = 15;
            spawnParticles(player.x, player.y, '#ff0000', 10, 5);
            playSound('hit');
            e.markedForDeletion = true;
            log("HULL DAMAGE DETECTED!", 'warn');
            if (player.hp <= 0) gameOver();
        }

        // Collision: Projectiles
        projectiles.forEach((p) => {
            if (dist(p.x, p.y, e.x, e.y) < e.size + p.size) {
                e.hp -= p.damage;
                spawnParticles(e.x, e.y, e.color, 3, 2);

                if (p.type !== 2) p.markedForDeletion = true;

                if (e.hp <= 0 && !e.markedForDeletion) {
                    e.markedForDeletion = true;
                    score += e.scoreVal;
                    scoreEl.innerText = score.toString().padStart(6, '0');
                    spawnParticles(e.x, e.y, e.color, 15, 5);
                    screenShake = 5;
                    playSound('explosion');
                } else {
                    playSound('hit');
                }
            }
        });

        if (e.markedForDeletion) enemies.splice(eIndex, 1);
    });

    // 5. Particles
    particles.forEach((p, index) => {
        p.update(timeScale);
        p.draw(ctx);
        if (p.life <= 0) particles.splice(index, 1);
    });

    // 6. UI Updates
    hpBar.style.width = `${player.hp}%`;
    hpText.innerText = `${Math.max(0, Math.floor(player.hp))}%`;

    fluxBar.style.width = `${player.flux}%`;
    fluxText.innerText = player.flux < 20 ? "RECHARGING..." : (player.fluxActive ? "ACTIVE" : "READY");
    fluxBar.style.backgroundColor = player.fluxActive ? '#fff' : '#00ff9d';

    frames++;
    animationId = requestAnimationFrame(update);
}

function gameOver() {
    gameActive = false;
    gameOverScreen.classList.remove('hidden');
    finalScoreEl.innerText = score;
    log("CRITICAL FAILURE. SIMULATION ENDED.", 'warn');
}

// --- Button Listeners ---
document.getElementById('start-btn').addEventListener('click', () => {
    startScreen.classList.add('hidden');
    init();
});

document.getElementById('restart-btn').addEventListener('click', () => {
    gameOverScreen.classList.add('hidden');
    init();
});