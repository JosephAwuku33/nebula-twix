import { rand, playSound } from './utils.js';

export class Particle {
    constructor(x, y, color, speed, size, life) {
        this.x = x;
        this.y = y;
        this.color = color;
        const angle = Math.random() * Math.PI * 2;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.size = size;
        this.life = life;
        this.maxLife = life;
        this.friction = 0.95;
    }

    update(timeScale) {
        this.x += this.vx * timeScale;
        this.y += this.vy * timeScale;
        this.vx *= this.friction;
        this.vy *= this.friction;
        this.life -= 1 * timeScale;
    }

    draw(ctx) {
        ctx.globalAlpha = Math.max(0, this.life / this.maxLife);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

export class Projectile {
    constructor(x, y, angle, type) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.type = type; // 0: Rapid, 1: Scatter, 2: Rail
        this.markedForDeletion = false;
        this.trail = [];

        if (type === 0) { // Rapid
            this.speed = 15;
            this.damage = 15;
            this.color = '#00ff9d';
            this.size = 3;
            this.life = 60;
        } else if (type === 1) { // Scatter
            this.speed = 12;
            this.damage = 10;
            this.color = '#ff00ff';
            this.size = 4;
            this.life = 40;
        } else if (type === 2) { // Rail
            this.speed = 25;
            this.damage = 100;
            this.color = '#00f3ff';
            this.size = 2;
            this.life = 100;
        }

        this.vx = Math.cos(angle) * this.speed;
        this.vy = Math.sin(angle) * this.speed;
    }

    update(canvasWidth, canvasHeight) {
        this.x += this.vx;
        this.y += this.vy;
        this.life--;

        if (this.type === 2) {
            this.trail.push({ x: this.x, y: this.y, alpha: 1 });
            if (this.trail.length > 10) this.trail.shift();
        }

        if (this.life <= 0 ||
            this.x < 0 || this.x > canvasWidth ||
            this.y < 0 || this.y > canvasHeight) {
            this.markedForDeletion = true;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;

        if (this.type === 2) {
            ctx.fillRect(-10, -1, 20, 2);
        } else {
            ctx.beginPath();
            ctx.arc(0, 0, this.size, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // Draw Rail trail
        if (this.type === 2) {
            ctx.beginPath();
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 2;
            for (let t of this.trail) {
                ctx.lineTo(t.x, t.y);
                t.alpha -= 0.1;
            }
            ctx.stroke();
        }
    }
}

export class Enemy {
    constructor(canvasWidth, canvasHeight) {
        const edge = Math.floor(Math.random() * 4);
        if (edge === 0) { this.x = Math.random() * canvasWidth; this.y = -30; }
        if (edge === 1) { this.x = canvasWidth + 30; this.y = Math.random() * canvasHeight; }
        if (edge === 2) { this.x = Math.random() * canvasWidth; this.y = canvasHeight + 30; }
        if (edge === 3) { this.x = -30; this.y = Math.random() * canvasHeight; }

        this.type = Math.random() > 0.8 ? 'heavy' : 'drone';

        if (this.type === 'drone') {
            this.hp = 30;
            this.speed = 3;
            this.scoreVal = 100;
            this.color = '#ff3333';
            this.size = 15;
        } else {
            this.hp = 150;
            this.speed = 1.5;
            this.scoreVal = 500;
            this.color = '#ffaa00';
            this.size = 25;
        }

        this.vx = 0;
        this.vy = 0;
        this.angle = 0;
        this.markedForDeletion = false;
    }

    update(player, timeScale) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        this.angle = Math.atan2(dy, dx);

        const spd = this.speed * timeScale;

        this.vx = Math.cos(this.angle) * spd;
        this.vy = Math.sin(this.angle) * spd;

        this.x += this.vx;
        this.y += this.vy;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        ctx.shadowBlur = 5;
        ctx.shadowColor = this.color;
        ctx.fillStyle = '#111';
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;

        if (this.type === 'drone') {
            ctx.beginPath();
            ctx.moveTo(15, 0);
            ctx.lineTo(-10, 10);
            ctx.lineTo(-10, -10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
                ctx.lineTo(25 * Math.cos(i * Math.PI / 3), 25 * Math.sin(i * Math.PI / 3));
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Core
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(0, 0, 10, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.restore();
    }
}

export class Player {
    constructor(canvasWidth, canvasHeight, logFunc) {
        this.x = canvasWidth / 2;
        this.y = canvasHeight / 2;
        this.vx = 0;
        this.vy = 0;
        this.accel = 0.5;
        this.friction = 0.96;
        this.angle = 0;

        this.hp = 100;
        this.maxHp = 100;

        this.flux = 100;
        this.maxFlux = 100;
        this.fluxActive = false;

        this.weaponIndex = 0;
        this.lastShot = 0;
        this.fireRates = [5, 20, 45];
        this.log = logFunc;
    }

    switchWeapon(index) {
        if (this.weaponIndex !== index) {
            this.weaponIndex = index;
            playSound('switch');

            // UI Update
            document.querySelectorAll('.weapon-card').forEach((el, i) => {
                if (i === index) el.classList.add('active');
                else el.classList.remove('active');
            });

            const names = ["RAPID REPEATER", "SCATTER SHOT", "RAIL CANNON"];
            this.log(`WEAPON SYSTEM: ${names[index]} ENGAGED`, 'sys');
        }
    }

    update(keys, mouse, canvasWidth, canvasHeight) {
        // Movement
        if (keys['KeyW'] || keys['ArrowUp']) this.vy -= this.accel;
        if (keys['KeyS'] || keys['ArrowDown']) this.vy += this.accel;
        if (keys['KeyA'] || keys['ArrowLeft']) this.vx -= this.accel;
        if (keys['KeyD'] || keys['ArrowRight']) this.vx += this.accel;

        this.x += this.vx;
        this.y += this.vy;

        this.vx *= this.friction;
        this.vy *= this.friction;

        // Boundaries
        if (this.x < 0) { this.x = 0; this.vx *= -0.5; }
        if (this.x > canvasWidth) { this.x = canvasWidth; this.vx *= -0.5; }
        if (this.y < 0) { this.y = 0; this.vy *= -0.5; }
        if (this.y > canvasHeight) { this.y = canvasHeight; this.vy *= -0.5; }

        // Aiming
        const dx = mouse.x - this.x;
        const dy = mouse.y - this.y;
        this.angle = Math.atan2(dy, dx);

        // Flux
        let timeScale = 1.0;
        if (keys['ShiftLeft'] && this.flux > 0) {
            this.fluxActive = true;
            this.flux -= 0.5;
            timeScale = 0.2;
        } else {
            this.fluxActive = false;
            if (this.flux < this.maxFlux) this.flux += 0.1;
        }
        return timeScale;
    }

    shoot(projectiles, frames) {
        if (frames - this.lastShot >= this.fireRates[this.weaponIndex]) {
            const muzzleX = this.x + Math.cos(this.angle) * 20;
            const muzzleY = this.y + Math.sin(this.angle) * 20;

            if (this.weaponIndex === 0) { // Rapid
                projectiles.push(new Projectile(muzzleX, muzzleY, this.angle + rand(-0.05, 0.05), 0));
                playSound('shoot');
            } else if (this.weaponIndex === 1) { // Scatter
                for (let i = 0; i < 5; i++) {
                    projectiles.push(new Projectile(muzzleX, muzzleY, this.angle + rand(-0.3, 0.3), 1));
                }
                playSound('shoot');
            } else if (this.weaponIndex === 2) { // Rail
                projectiles.push(new Projectile(muzzleX, muzzleY, this.angle, 2));
                this.vx -= Math.cos(this.angle) * 5;
                this.vy -= Math.sin(this.angle) * 5;
                playSound('rail');
                this.lastShot = frames;
                return true; // Return true if railgun fired to trigger shake
            }
            this.lastShot = frames;
        }
        return false;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);

        // Flame
        if (Math.abs(this.vx) + Math.abs(this.vy) > 0.5) {
            ctx.beginPath();
            ctx.moveTo(-20, -5);
            ctx.lineTo(-35 - Math.random() * 10, 0);
            ctx.lineTo(-20, 5);
            ctx.fillStyle = this.fluxActive ? '#00ff9d' : '#00f3ff';
            ctx.shadowBlur = 15;
            ctx.shadowColor = ctx.fillStyle;
            ctx.fill();
        }

        // Body
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00f3ff';
        ctx.fillStyle = '#000';
        ctx.strokeStyle = '#00f3ff';
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(-15, 15);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-15, -15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cockpit
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}