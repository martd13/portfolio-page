/**
 * Minigolf auf einem <canvas>: sechs Löcher, von oben gesehen.
 *
 * Bedienung
 *   Maus/Touch: vom Ball wegziehen (wie eine Steinschleuder) und loslassen.
 *   Tastatur:   ← → zielen, ↑ ↓ Stärke, Leertaste oder Enter schlagen.
 *
 * Physik pro Frame: Rollreibung (im Sand stärker), Abprallen an Banden
 * und Hindernissen, Loch nur bei langsamem Ball (sonst rollt er drüber).
 * Alle Koordinaten sind in einer festen Spielwelt von 800 × 480 Einheiten,
 * erst beim Zeichnen wird auf die Canvas-Grösse skaliert.
 */
import { readJSON, writeJSON } from './storage.js';

const WORLD = { width: 800, height: 480 };
const BALL_RADIUS = 9;
const HOLE_RADIUS = 14;
const MAX_POWER = 900;        // Startgeschwindigkeit bei voller Stärke (Einheiten/s)
const FRICTION = 260;         // Abbremsung pro Sekunde auf dem Green
const SAND_FRICTION = 900;    // im Bunker
const STOP_SPEED = 6;
const SINK_SPEED = 300;       // schneller als das: Ball springt übers Loch
const BEST_KEY = 'golf:best';

const COLORS = {
    rough: '#7e9a6b',
    green: '#9cb887',
    stripe: 'rgba(255,255,255,0.06)',
    wall: '#8c7a6b',
    wallTop: '#a89584',
    sand: '#e9e1d3',
    hole: '#2c1e16',
    flag: '#a2cffe',
    pole: '#faf6f0',
    ball: '#ffffff',
    aim: '#2c1e16',
};

/* Die sechs Löcher: Start, Loch, Par, Hindernisse (Rechtecke) und Bunker (Ellipsen) */
const COURSES = [
    {
        name: 'Loch 1',
        par: 2,
        start: { x: 130, y: 330 },
        hole: { x: 670, y: 150 },
        walls: [],
        sand: [{ x: 420, y: 230, rx: 80, ry: 40 }],
    },
    {
        name: 'Loch 2',
        par: 3,
        start: { x: 120, y: 380 },
        hole: { x: 680, y: 110 },
        walls: [{ x: 380, y: 140, w: 28, h: 300 }],
        sand: [{ x: 600, y: 330, rx: 80, ry: 40 }],
    },
    {
        name: 'Loch 3',
        par: 3,
        start: { x: 110, y: 110 },
        hole: { x: 690, y: 380 },
        walls: [
            { x: 230, y: 16, w: 28, h: 284 },   // hängt oben an der Bande: unten durch
            { x: 500, y: 180, w: 28, h: 284 },  // steht unten auf der Bande: oben drüber
        ],
        sand: [
            { x: 380, y: 400, rx: 70, ry: 32 },
            { x: 640, y: 150, rx: 60, ry: 30 },
        ],
    },
    {
        name: 'Loch 4',
        par: 3,
        start: { x: 110, y: 240 },
        hole: { x: 690, y: 240 },
        walls: [
            { x: 290, y: 16, w: 28, h: 190 },   // zwei Wände mit schmaler Lücke in der Mitte
            { x: 290, y: 274, w: 28, h: 190 },
            { x: 520, y: 140, w: 28, h: 324 },  // Durchgang nur oben
        ],
        sand: [{ x: 660, y: 390, rx: 70, ry: 36 }],
    },
    {
        name: 'Loch 5',
        par: 4,
        start: { x: 110, y: 400 },
        hole: { x: 690, y: 90 },
        walls: [
            { x: 16, y: 300, w: 500, h: 24 },   // Zickzack: erst rechts herum ...
            { x: 290, y: 160, w: 494, h: 24 },  // ... dann links herum nach oben
        ],
        sand: [{ x: 640, y: 240, rx: 60, ry: 30 }],
    },
    {
        name: 'Loch 6',
        par: 3,
        start: { x: 120, y: 240 },
        hole: { x: 620, y: 240 },
        walls: [
            { x: 540, y: 150, w: 170, h: 22 },  // Kasten um das Loch, offen nach links
            { x: 540, y: 308, w: 170, h: 22 },
            { x: 688, y: 150, w: 22, h: 180 },
        ],
        sand: [
            { x: 400, y: 150, rx: 60, ry: 34 },
            { x: 400, y: 330, rx: 60, ry: 34 },
        ],
    },
];

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/** Liegt der Punkt in einem Bunker (Ellipse)? */
function inSand(course, x, y) {
    return course.sand.some((s) => ((x - s.x) / s.rx) ** 2 + ((y - s.y) / s.ry) ** 2 <= 1);
}

export function initGolf() {
    const root = document.querySelector('[data-golf]');
    if (!root) return;

    const canvas = root.querySelector('[data-golf-canvas]');
    const ctx = canvas.getContext('2d');
    const status = root.querySelector('[data-golf-status]');
    const holeLabel = root.querySelector('[data-golf-hole]');
    const strokesLabel = root.querySelector('[data-golf-strokes]');
    const totalLabel = root.querySelector('[data-golf-total]');
    const bestLabel = root.querySelector('[data-golf-best]');
    const resetButton = root.querySelector('[data-golf-reset]');
    const nextButton = root.querySelector('[data-golf-next]');

    const state = {
        courseIndex: 0,
        ball: { x: 0, y: 0, vx: 0, vy: 0 },
        strokes: 0,
        scores: [],           // Schläge pro gespieltem Loch
        aimAngle: 0,          // Radiant, 0 = nach rechts
        aimPower: 0.5,        // 0–1
        dragging: false,
        sunk: false,
        moving: false,
    };

    let scale = 1;
    let dpr = 1;
    let frameId = null;
    let lastTime = 0;
    let best = readJSON(BEST_KEY, null);

    const course = () => COURSES[state.courseIndex];

    /* ---------- Spielablauf ---------- */

    function loadCourse(index) {
        state.courseIndex = index;
        const c = course();
        Object.assign(state.ball, { x: c.start.x, y: c.start.y, vx: 0, vy: 0 });
        state.strokes = 0;
        state.sunk = false;
        state.moving = false;
        state.aimAngle = 0; // zeigt nach rechts, zielen muss man selbst
        state.aimPower = 0.5;
        nextButton.hidden = true;
        status.textContent = `${c.name}, Par ${c.par}. Zieh vom Ball weg und lass los.`;
        updateLabels();
        draw();
    }

    function updateLabels() {
        const total = state.scores.reduce((sum, n) => sum + n, 0) + (state.sunk ? 0 : state.strokes);
        holeLabel.textContent = `${state.courseIndex + 1} / ${COURSES.length}`;
        strokesLabel.textContent = String(state.strokes);
        totalLabel.textContent = String(total);
        bestLabel.textContent = best === null ? '–' : String(best);
    }

    function shoot(angle, power) {
        if (state.moving || state.sunk) return;
        const speed = MAX_POWER * clamp(power, 0.05, 1);
        state.ball.vx = Math.cos(angle) * speed;
        state.ball.vy = Math.sin(angle) * speed;
        state.strokes += 1;
        state.moving = true;
        updateLabels();
        startLoop();
    }

    function describeScore(strokes, par) {
        const diff = strokes - par;
        if (strokes === 1) return 'Hole in One!';
        if (diff <= -2) return 'Eagle!';
        if (diff === -1) return 'Birdie!';
        if (diff === 0) return 'Par.';
        if (diff === 1) return 'Bogey.';
        return `${diff} über Par.`;
    }

    function sink() {
        state.sunk = true;
        state.moving = false;
        state.ball.vx = 0;
        state.ball.vy = 0;
        const c = course();
        state.scores.push(state.strokes);
        const label = describeScore(state.strokes, c.par);

        if (state.courseIndex < COURSES.length - 1) {
            status.textContent = `${label} ${state.strokes} ${state.strokes === 1 ? 'Schlag' : 'Schläge'} auf ${c.name}.`;
            nextButton.hidden = false;
            nextButton.focus();
        } else {
            const total = state.scores.reduce((sum, n) => sum + n, 0);
            const par = COURSES.reduce((sum, h) => sum + h.par, 0);
            const record = best === null || total < best;
            if (record) {
                best = total;
                writeJSON(BEST_KEY, best);
            }
            status.textContent = `${label} Runde fertig: ${total} Schläge (Par ${par}).${record ? ' Neue Bestleistung!' : ''}`;
        }
        updateLabels();
    }

    function nextHole() {
        if (state.courseIndex < COURSES.length - 1) {
            loadCourse(state.courseIndex + 1);
        }
    }

    function restartRound() {
        state.scores = [];
        loadCourse(0);
    }

    /* ---------- Physik ---------- */

    /** Ball an einer achsenparallelen Box abprallen lassen. */
    function collideBox(box) {
        const b = state.ball;
        const nearestX = clamp(b.x, box.x, box.x + box.w);
        const nearestY = clamp(b.y, box.y, box.y + box.h);
        const dx = b.x - nearestX;
        const dy = b.y - nearestY;
        if (dx * dx + dy * dy > BALL_RADIUS * BALL_RADIUS) return;

        // Von der Seite mit der kleineren Überlappung abprallen
        if (Math.abs(dx) > Math.abs(dy)) {
            b.x = nearestX + Math.sign(dx || 1) * BALL_RADIUS;
            b.vx *= -0.8;
        } else {
            b.y = nearestY + Math.sign(dy || 1) * BALL_RADIUS;
            b.vy *= -0.8;
        }
    }

    function update(dt) {
        if (!state.moving) return;
        const b = state.ball;
        const c = course();

        // Rollreibung: Geschwindigkeit nimmt gleichmässig ab
        const speed = Math.hypot(b.vx, b.vy);
        const friction = inSand(c, b.x, b.y) ? SAND_FRICTION : FRICTION;
        const newSpeed = Math.max(0, speed - friction * dt);
        if (speed > 0) {
            b.vx *= newSpeed / speed;
            b.vy *= newSpeed / speed;
        }

        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Banden am Rand
        if (b.x < BALL_RADIUS + 16) { b.x = BALL_RADIUS + 16; b.vx = Math.abs(b.vx) * 0.8; }
        if (b.x > WORLD.width - BALL_RADIUS - 16) { b.x = WORLD.width - BALL_RADIUS - 16; b.vx = -Math.abs(b.vx) * 0.8; }
        if (b.y < BALL_RADIUS + 16) { b.y = BALL_RADIUS + 16; b.vy = Math.abs(b.vy) * 0.8; }
        if (b.y > WORLD.height - BALL_RADIUS - 16) { b.y = WORLD.height - BALL_RADIUS - 16; b.vy = -Math.abs(b.vy) * 0.8; }

        c.walls.forEach(collideBox);

        // Loch: nur wenn der Ball langsam genug ist
        const toHole = Math.hypot(b.x - c.hole.x, b.y - c.hole.y);
        if (toHole < HOLE_RADIUS && newSpeed < SINK_SPEED) {
            b.x = c.hole.x;
            b.y = c.hole.y;
            sink();
            return;
        }

        if (newSpeed < STOP_SPEED) {
            b.vx = 0;
            b.vy = 0;
            state.moving = false;
            status.textContent = `Schlag ${state.strokes}. Weiter geht's.`;
        }
    }

    /* ---------- Zeichnen ---------- */

    function drawCourse() {
        const c = course();
        // Rough als Rahmen, Green innen
        ctx.fillStyle = COLORS.wall;
        ctx.fillRect(0, 0, WORLD.width, WORLD.height);
        ctx.fillStyle = COLORS.green;
        ctx.beginPath();
        ctx.roundRect(16, 16, WORLD.width - 32, WORLD.height - 32, 18);
        ctx.fill();

        // gemähte Streifen
        ctx.save();
        ctx.clip();
        ctx.fillStyle = COLORS.stripe;
        for (let x = 16; x < WORLD.width; x += 80) ctx.fillRect(x, 0, 40, WORLD.height);
        ctx.restore();

        // Bunker
        ctx.fillStyle = COLORS.sand;
        c.sand.forEach((s) => {
            ctx.beginPath();
            ctx.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, Math.PI * 2);
            ctx.fill();
        });

        // Hindernisse
        c.walls.forEach((w) => {
            ctx.fillStyle = COLORS.wall;
            ctx.beginPath();
            ctx.roundRect(w.x, w.y, w.w, w.h, 6);
            ctx.fill();
            ctx.fillStyle = COLORS.wallTop;
            ctx.beginPath();
            ctx.roundRect(w.x + 4, w.y + 4, w.w - 8, w.h - 8, 4);
            ctx.fill();
        });

        // Loch und Fahne
        ctx.fillStyle = COLORS.hole;
        ctx.beginPath();
        ctx.arc(c.hole.x, c.hole.y, HOLE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        if (!state.sunk) {
            ctx.strokeStyle = COLORS.pole;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(c.hole.x, c.hole.y);
            ctx.lineTo(c.hole.x, c.hole.y - 58);
            ctx.stroke();
            ctx.fillStyle = COLORS.flag;
            ctx.beginPath();
            ctx.moveTo(c.hole.x, c.hole.y - 58);
            ctx.lineTo(c.hole.x + 34, c.hole.y - 47);
            ctx.lineTo(c.hole.x, c.hole.y - 36);
            ctx.closePath();
            ctx.fill();
        }
    }

    function drawBall() {
        if (state.sunk) return;
        const b = state.ball;
        ctx.fillStyle = 'rgba(44,30,22,0.25)';
        ctx.beginPath();
        ctx.arc(b.x + 3, b.y + 4, BALL_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COLORS.ball;
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_RADIUS, 0, Math.PI * 2);
        ctx.fill();
    }

    /** Ziellinie: Punkte in Schlagrichtung, länger bei mehr Stärke. */
    function drawAim() {
        if (state.moving || state.sunk) return;
        const b = state.ball;
        const length = 40 + state.aimPower * 160;
        ctx.fillStyle = COLORS.aim;
        for (let d = 18; d < length; d += 12) {
            ctx.globalAlpha = 1 - d / (length + 30);
            ctx.beginPath();
            ctx.arc(b.x + Math.cos(state.aimAngle) * d, b.y + Math.sin(state.aimAngle) * d, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Stärke-Balken unten links
        ctx.fillStyle = 'rgba(44,30,22,0.35)';
        ctx.fillRect(30, WORLD.height - 36, 160, 10);
        ctx.fillStyle = COLORS.flag;
        ctx.fillRect(30, WORLD.height - 36, 160 * state.aimPower, 10);
    }

    function draw() {
        ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
        ctx.clearRect(0, 0, WORLD.width, WORLD.height);
        drawCourse();
        drawAim();
        drawBall();
    }

    /* ---------- Schleife ---------- */

    function frame(time) {
        const dt = Math.min((time - lastTime) / 1000, 1 / 30);
        lastTime = time;
        const steps = 4; // kleine Schritte, damit der Ball nicht durch Wände tunnelt
        for (let i = 0; i < steps; i += 1) update(dt / steps);
        draw();
        frameId = state.moving ? window.requestAnimationFrame(frame) : null;
    }

    function startLoop() {
        if (frameId !== null) return;
        lastTime = performance.now();
        frameId = window.requestAnimationFrame(frame);
    }

    /* ---------- Eingabe ---------- */

    /** Bildschirm-Koordinaten in Welt-Koordinaten umrechnen. */
    function toWorld(event) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: ((event.clientX - rect.left) / rect.width) * WORLD.width,
            y: ((event.clientY - rect.top) / rect.height) * WORLD.height,
        };
    }

    /** Schleuder: Richtung vom Zeiger zum Ball, Stärke nach Abstand. */
    function aimFromPointer(point) {
        const dx = state.ball.x - point.x;
        const dy = state.ball.y - point.y;
        state.aimAngle = Math.atan2(dy, dx);
        state.aimPower = clamp(Math.hypot(dx, dy) / 220, 0, 1);
    }

    canvas.addEventListener('pointerdown', (event) => {
        if (state.moving || state.sunk) return;
        event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
        state.dragging = true;
        aimFromPointer(toWorld(event));
        draw();
    });

    canvas.addEventListener('pointermove', (event) => {
        if (!state.dragging) return;
        aimFromPointer(toWorld(event));
        draw();
    });

    canvas.addEventListener('pointerup', () => {
        if (!state.dragging) return;
        state.dragging = false;
        if (state.aimPower > 0.05) shoot(state.aimAngle, state.aimPower);
    });

    canvas.addEventListener('pointercancel', () => {
        state.dragging = false;
        draw();
    });

    canvas.addEventListener('keydown', (event) => {
        const step = event.shiftKey ? 0.02 : 0.06;
        switch (event.key) {
            case 'ArrowLeft': state.aimAngle -= step; break;
            case 'ArrowRight': state.aimAngle += step; break;
            case 'ArrowUp': state.aimPower = clamp(state.aimPower + 0.05, 0.05, 1); break;
            case 'ArrowDown': state.aimPower = clamp(state.aimPower - 0.05, 0.05, 1); break;
            case ' ':
            case 'Enter':
                shoot(state.aimAngle, state.aimPower);
                break;
            default:
                return;
        }
        event.preventDefault(); // Pfeiltasten sollen nicht die Seite scrollen
        draw();
    });

    resetButton.addEventListener('click', restartRound);
    nextButton.addEventListener('click', nextHole);

    /* ---------- Grösse ---------- */

    function resize() {
        const rect = canvas.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        scale = rect.width / WORLD.width;
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        draw();
    }

    if ('ResizeObserver' in window) {
        new ResizeObserver(resize).observe(canvas);
    } else {
        window.addEventListener('resize', resize);
    }

    loadCourse(0);
    resize();
}
