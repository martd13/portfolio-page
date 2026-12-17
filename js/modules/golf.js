/**
 * Golf: sechs echte Golflöcher von oben gesehen.
 *
 * Bedienung
 *   Maus/Touch: aufs Ziel tippen oder ziehen, loslassen = Schlag.
 *   Tastatur:   ← → zielen, ↑ ↓ Stärke, 1–6 Schläger, Leertaste oder Enter schlagen.
 *
 * Spielmechanik
 *   - Schläger mit unterschiedlicher Weite (Driver bis Putter). Nach jedem Schlag
 *     schlägt das Spiel den passenden Schläger für die Restdistanz vor.
 *   - Volle Schläge fliegen (Flugkurve mit Höhe) und rollen danach je nach Boden aus.
 *     Der Putter rollt nur.
 *   - Die Lage zählt: aus dem Rough und dem Bunker fliegt der Ball weniger weit und streut mehr.
 *   - Bäume stoppen tiefe Bälle, Wasser und Out of Bounds kosten einen Strafschlag.
 *   - Jedes Green ist geneigt: Beim Putten muss man das Gefälle mit einrechnen.
 *
 * Masse: Die Spielwelt ist 800 × 480 Einheiten gross, 1 Einheit = 0.5 Meter.
 * Erst beim Zeichnen wird auf die Canvas-Grösse skaliert.
 */
import { readJSON, writeJSON } from './storage.js?v=20261217d';
import { t } from './i18n.js?v=20261217d';

const WORLD = { width: 800, height: 480 };
const METERS_PER_UNIT = 0.5;
const BALL_RADIUS = 4;
const HOLE_RADIUS = 4;        // gezeichnete Grösse
const CUP_RADIUS = 1.6;       // so nah muss der Ball wirklich ans Loch (0.8 m, sonst wäre es zu leicht)
const CAPTURE_SPEED = 70;     // schneller als das: Ball läuft übers Loch
const TREE_HEIGHT = 26;       // tiefer fliegende Bälle bleiben im Baum hängen
const BEST_KEY = 'golf:best-round';

/* Schläger: maximale Weite in Metern, Flughöhe und Ausrollen nach der Landung */
const CLUBS = [
    { id: 'driver', name: 'Driver', meters: 230, apex: 46, roll: 0.14 },
    { id: 'wood', name: 'Holz 3', meters: 200, apex: 48, roll: 0.12 },
    { id: 'iron5', name: 'Eisen 5', meters: 165, apex: 54, roll: 0.09 },
    { id: 'iron8', name: 'Eisen 8', meters: 125, apex: 60, roll: 0.07 },
    { id: 'wedge', name: 'Wedge', meters: 80, apex: 70, roll: 0.04 },
    { id: 'putter', name: 'Putter', meters: 30, apex: 0, roll: 0 },
];

/* Wie stark bremst der Boden (Einheiten pro s²) und wie viel Weite bleibt aus dieser Lage */
const SURFACES = {
    tee: { name: 'Abschlag', friction: 240, carry: 1, spread: 1 },
    fairway: { name: 'Fairway', friction: 240, carry: 1, spread: 1 },
    green: { name: 'Green', friction: 60, carry: 1, spread: 1 },
    rough: { name: 'Rough', friction: 650, carry: 0.8, spread: 1.8 },
    bunker: { name: 'Bunker', friction: 1600, carry: 0.6, spread: 2.2 },
    water: { name: 'Wasser', friction: 9999, carry: 0, spread: 1 },
};

const COLORS = {
    rough: '#7e9a6b',
    roughDark: '#78945f',
    fairway: '#9cb887',
    fairwayStripe: 'rgba(255,255,255,0.07)',
    green: '#b4cf98',
    fringe: '#a6c38c',
    tee: '#a9c494',
    sand: '#e9e1d3',
    water: '#a2cffe',
    waterLine: 'rgba(255,255,255,0.45)',
    tree: '#55704a',
    treeLight: '#6a8a5c',
    hole: '#2c1e16',
    flag: '#a65e44',
    pole: '#faf6f0',
    ball: '#ffffff',
    aim: '#2c1e16',
};

/*
 * Die sechs Löcher. Formen:
 *   fairways: Kapseln (Strecke von a nach b mit Radius r)
 *   green: Kreis, bunkers/water: Ellipsen, trees: Kreise
 */
const COURSE = [
    {
        name: 'Loch 1',
        par: 4,
        tee: { x: 70, y: 390 },
        hole: { x: 700, y: 110 },
        fairways: [{ a: { x: 130, y: 360 }, b: { x: 640, y: 140 }, r: 46 }],
        green: { x: 700, y: 110, r: 38 },
        slope: { x: -36, y: 20 },   // Neigung des Greens: zieht rollende Bälle in diese Richtung
        bunkers: [{ x: 640, y: 60, rx: 34, ry: 16 }, { x: 420, y: 300, rx: 40, ry: 18 }],
        water: [],
        trees: [{ x: 300, y: 170, r: 18 }, { x: 340, y: 150, r: 15 }, { x: 560, y: 330, r: 18 }],
    },
    {
        name: 'Loch 2',
        par: 3,
        tee: { x: 150, y: 400 },
        hole: { x: 470, y: 130 },
        fairways: [{ a: { x: 160, y: 380 }, b: { x: 190, y: 350 }, r: 26 }],
        green: { x: 470, y: 130, r: 44 },
        slope: { x: 30, y: 26 },   // Neigung des Greens: zieht rollende Bälle in diese Richtung
        bunkers: [{ x: 540, y: 190, rx: 28, ry: 14 }],
        water: [{ x: 320, y: 270, rx: 130, ry: 62 }],
        trees: [{ x: 620, y: 90, r: 20 }, { x: 640, y: 140, r: 16 }],
    },
    {
        name: 'Loch 3',
        par: 5,
        tee: { x: 60, y: 80 },
        hole: { x: 720, y: 400 },
        fairways: [
            { a: { x: 110, y: 85 }, b: { x: 540, y: 120 }, r: 44 },
            { a: { x: 540, y: 120 }, b: { x: 700, y: 360 }, r: 44 },
        ],
        green: { x: 720, y: 400, r: 40 },
        slope: { x: -33, y: -23 },   // Neigung des Greens: zieht rollende Bälle in diese Richtung
        bunkers: [{ x: 600, y: 60, rx: 40, ry: 18 }, { x: 650, y: 440, rx: 30, ry: 14 }],
        water: [{ x: 430, y: 330, rx: 110, ry: 70 }],
        trees: [{ x: 640, y: 210, r: 18 }, { x: 610, y: 250, r: 16 }, { x: 330, y: 40, r: 16 }],
    },
    {
        name: 'Loch 4',
        par: 4,
        tee: { x: 740, y: 420 },
        hole: { x: 120, y: 100 },
        fairways: [
            { a: { x: 690, y: 410 }, b: { x: 380, y: 380 }, r: 44 },
            { a: { x: 380, y: 380 }, b: { x: 150, y: 140 }, r: 42 },
        ],
        green: { x: 120, y: 100, r: 38 },
        slope: { x: 36, y: -16 },   // Neigung des Greens: zieht rollende Bälle in diese Richtung
        bunkers: [{ x: 200, y: 60, rx: 32, ry: 14 }, { x: 60, y: 170, rx: 18, ry: 30 }],
        water: [],
        trees: [
            { x: 470, y: 290, r: 20 }, { x: 430, y: 260, r: 18 }, { x: 490, y: 240, r: 16 },
            { x: 400, y: 220, r: 18 }, { x: 350, y: 250, r: 15 },
        ],
    },
    {
        name: 'Loch 5',
        par: 3,
        tee: { x: 100, y: 240 },
        hole: { x: 440, y: 240 },
        fairways: [{ a: { x: 110, y: 240 }, b: { x: 160, y: 240 }, r: 26 }],
        green: { x: 440, y: 240, r: 40 },
        slope: { x: 0, y: 40 },   // Neigung des Greens: zieht rollende Bälle in diese Richtung
        bunkers: [{ x: 495, y: 200, rx: 18, ry: 12 }],
        // Inselgrün: Wasser rundherum, nur das Green selbst ist trocken
        water: [{ x: 440, y: 240, rx: 140, ry: 110, island: true }],
        trees: [{ x: 700, y: 100, r: 22 }, { x: 720, y: 380, r: 20 }],
    },
    {
        name: 'Loch 6',
        par: 4,
        tee: { x: 80, y: 420 },
        hole: { x: 700, y: 110 },
        fairways: [
            { a: { x: 130, y: 400 }, b: { x: 330, y: 320 }, r: 44 },
            { a: { x: 470, y: 260 }, b: { x: 650, y: 150 }, r: 40 },
        ],
        green: { x: 700, y: 110, r: 38 },
        slope: { x: -40, y: 7 },   // Neigung des Greens: zieht rollende Bälle in diese Richtung
        bunkers: [{ x: 640, y: 60, rx: 30, ry: 14 }, { x: 760, y: 170, rx: 18, ry: 30 }],
        water: [{ x: 400, y: 260, rx: 36, ry: 260 }],
        trees: [{ x: 220, y: 300, r: 18 }, { x: 560, y: 330, r: 18 }, { x: 590, y: 300, r: 15 }],
    },
];

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
const toMeters = (units) => Math.round(units * METERS_PER_UNIT);
const toUnits = (meters) => meters / METERS_PER_UNIT;
const randomBetween = (min, max) => min + Math.random() * (max - min);
const randomSign = () => (Math.random() < 0.5 ? -1 : 1);

/* ---------- Geometrie: Auf welchem Boden liegt ein Punkt? ---------- */

function inEllipse(p, e) {
    return ((p.x - e.x) / e.rx) ** 2 + ((p.y - e.y) / e.ry) ** 2 <= 1;
}

/** Abstand eines Punkts zur Strecke a–b (für die Kapsel-Fairways). */
function distanceToSegment(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function onGreen(hole, p, margin = 0) {
    return Math.hypot(p.x - hole.green.x, p.y - hole.green.y) <= hole.green.r + margin;
}

/** Reihenfolge = Priorität: Wasser schlägt Bunker, Bunker schlägt Green usw. */
function surfaceAt(hole, p) {
    const wet = hole.water.some((w) => inEllipse(p, w) && !(w.island && onGreen(hole, p, 6)));
    if (wet) return 'water';
    if (hole.bunkers.some((b) => inEllipse(p, b))) return 'bunker';
    if (onGreen(hole, p)) return 'green';
    if (Math.hypot(p.x - hole.tee.x, p.y - hole.tee.y) <= 16) return 'tee';
    if (hole.fairways.some((f) => distanceToSegment(p, f.a, f.b) <= f.r)) return 'fairway';
    return 'rough';
}

function outOfBounds(p) {
    return p.x < 8 || p.y < 8 || p.x > WORLD.width - 8 || p.y > WORLD.height - 8;
}

/** Kleinster Schläger, der die Distanz schafft; auf dem Green immer der Putter. */
function suggestClub(distanceUnits, surface) {
    if (surface === 'green') return CLUBS.length - 1;
    const meters = distanceUnits * METERS_PER_UNIT;
    const carry = SURFACES[surface].carry || 1;
    for (let i = CLUBS.length - 2; i >= 0; i -= 1) {
        if (CLUBS[i].meters * carry >= meters * 0.95) return i;
    }
    return 0;
}

/* ---------- Modul ---------- */

export function initGolf() {
    const root = document.querySelector('[data-golf]');
    if (!root) return;

    const canvas = root.querySelector('[data-golf-canvas]');
    const ctx = canvas.getContext('2d');
    const clubBar = root.querySelector('[data-golf-clubs]');
    const status = root.querySelector('[data-golf-status]');
    const labels = {
        hole: root.querySelector('[data-golf-hole]'),
        strokes: root.querySelector('[data-golf-strokes]'),
        distance: root.querySelector('[data-golf-distance]'),
        lie: root.querySelector('[data-golf-lie]'),
    };
    const card = root.querySelector('[data-golf-card]');
    const resetButton = root.querySelector('[data-golf-reset]');
    const pad = root.querySelector('[data-golf-pad]');

    const state = {
        holeIndex: 0,
        phase: 'aim',          // aim → flying → rolling → aim … → holed
        ball: { x: 0, y: 0, h: 0 },
        lastLie: { x: 0, y: 0 },
        strokes: 0,
        scores: [],
        club: 0,
        aimAngle: 0,
        power: 1,
        flight: null,
        roll: null,
        dragging: false,
        result: null,          // Ergebnis nach dem Einlochen, z. B. { strokes: 2, par: 3, label: 'Birdie!' }
    };

    let scale = 1;
    let dpr = 1;
    // Hochformat (Handy): Die Spielwelt wird um 90° gedreht gezeichnet, damit sie den Platz ausnutzt.
    // Die Physik bleibt unverändert in 800 × 480 Einheiten.
    let rotated = false;
    let screen = { width: 0, height: 0 };
    let frameId = null;
    let lastTime = 0;
    let best = readJSON(BEST_KEY, null);
    let nextHoleTimer = null;
    const NEXT_HOLE_DELAY = 2400; // so lange bleibt das Ergebnis stehen (ms)

    const hole = () => COURSE[state.holeIndex];
    const lie = () => surfaceAt(hole(), state.ball);
    const distanceToHole = () => Math.hypot(hole().hole.x - state.ball.x, hole().hole.y - state.ball.y);

    /**
     * «Oben» und «rechts» auf dem Bildschirm, ausgedrückt in Weltkoordinaten.
     * Fahne und Ballhöhe sollen immer nach oben zeigen, auch wenn die Welt gedreht ist.
     */
    const screenUp = () => (rotated ? { x: 1, y: 0 } : { x: 0, y: -1 });
    const screenRight = () => (rotated ? { x: 0, y: 1 } : { x: 1, y: 0 });

    /* ---------- Anzeige ---------- */

    function renderClubs() {
        const fragment = document.createDocumentFragment();
        CLUBS.forEach((club, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'club';
            button.dataset.club = String(index);
            button.textContent = club.name;
            button.title = `${club.name}: bis ${club.meters} m (Taste ${index + 1})`;
            fragment.append(button);
        });
        clubBar.replaceChildren(fragment);
    }

    function updateClubButtons() {
        clubBar.querySelectorAll('[data-club]').forEach((button) => {
            const active = Number(button.dataset.club) === state.club;
            button.setAttribute('aria-pressed', String(active));
            button.disabled = state.phase !== 'aim';
        });
        pad.querySelectorAll('button').forEach((button) => {
            button.disabled = state.phase !== 'aim';
        });
    }

    /** Scorekarte als Tabelle: Loch, Par und die eigenen Schläge. */
    function renderCard() {
        const table = document.createElement('table');
        table.className = 'scorecard';
        const caption = document.createElement('caption');
        caption.className = 'visually-hidden';
        caption.textContent = 'Scorekarte';
        table.append(caption);

        const played = state.scores.filter((n) => n !== undefined);
        const rows = [
            ['Loch', ...COURSE.map((_, i) => String(i + 1)), 'Total'],
            ['Par', ...COURSE.map((h) => String(h.par)), String(COURSE.reduce((s, h) => s + h.par, 0))],
            ['Du', ...COURSE.map((_, i) => (state.scores[i] === undefined ? '' : String(state.scores[i]))),
                played.length ? String(played.reduce((s, n) => s + n, 0)) : ''],
        ];

        rows.forEach((cells, rowIndex) => {
            const tr = document.createElement('tr');
            cells.forEach((text, cellIndex) => {
                const cell = document.createElement(cellIndex === 0 ? 'th' : 'td');
                if (cellIndex === 0) cell.scope = 'row';
                cell.textContent = text;
                if (rowIndex === 2 && cellIndex > 0 && cellIndex <= COURSE.length && text) {
                    const diff = Number(text) - COURSE[cellIndex - 1].par;
                    // Kreis = unter Par, Quadrat = über Par; ab 2 Schlägen Unterschied doppelt (Eagle, Doppel-Bogey)
                    if (diff < 0) cell.className = diff <= -2 ? 'scorecard__under scorecard__under--double' : 'scorecard__under';
                    if (diff > 0) cell.className = diff >= 2 ? 'scorecard__over scorecard__over--double' : 'scorecard__over';
                }
                if (rowIndex === 0 && cellIndex === state.holeIndex + 1) cell.className = 'scorecard__current';
                tr.append(cell);
            });
            table.append(tr);
        });
        card.replaceChildren(table);
    }

    function updateLabels() {
        labels.hole.textContent = `${state.holeIndex + 1} / ${COURSE.length}`;
        labels.strokes.textContent = String(state.strokes);
        labels.distance.textContent = state.phase === 'holed' ? 'im Loch' : `${toMeters(distanceToHole())} m`;
        labels.lie.textContent = state.phase === 'holed' ? '–' : SURFACES[lie()].name;
        updateClubButtons();
    }

    /* ---------- Spielablauf ---------- */

    function prepareShot() {
        state.phase = 'aim';
        state.ball.h = 0;
        const target = hole().hole;
        state.club = suggestClub(distanceToHole(), lie());
        const club = CLUBS[state.club];
        const reach = toUnits(club.meters) * (club.id === 'putter' ? 1 : SURFACES[lie()].carry);

        // Absichtlich nicht perfekt: Richtung und Stärke starten daneben, man muss selbst zielen
        const toHole = Math.atan2(target.y - state.ball.y, target.x - state.ball.x);
        state.aimAngle = toHole + randomSign() * randomBetween(0.17, 0.45); // 10° bis 26° daneben
        const ideal = distanceToHole() / reach;
        const factor = Math.random() < 0.5 ? randomBetween(0.5, 0.8) : randomBetween(1.2, 1.45);
        state.power = clamp(ideal * factor, 0.1, 1);
        updateLabels();
        draw();
    }

    function loadHole(index) {
        state.holeIndex = index;
        const h = hole();
        Object.assign(state.ball, { x: h.tee.x, y: h.tee.y, h: 0 });
        state.strokes = 0;
        window.clearTimeout(nextHoleTimer);
        state.result = null;
        status.textContent = `${h.name}, Par ${h.par}, ${toMeters(distanceToHole())} m. Tippe aufs Ziel oder ziehe dorthin.`;
        renderCard();
        prepareShot();
    }

    function penalty(reason) {
        state.strokes += 1;
        state.flight = null;
        state.roll = null;
        Object.assign(state.ball, { x: state.lastLie.x, y: state.lastLie.y, h: 0 });
        prepareShot();
        status.textContent = `${reason} Ein Strafschlag, nochmals von der gleichen Stelle.`;
    }

    function startRoll(angle, speed) {
        state.roll = { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
        state.phase = 'rolling';
    }

    function shoot() {
        if (state.phase !== 'aim') return;
        const club = CLUBS[state.club];
        const surface = SURFACES[lie()];
        state.lastLie = { x: state.ball.x, y: state.ball.y };
        state.strokes += 1;

        if (club.id === 'putter') {
            // Putten: Anfangsgeschwindigkeit so, dass der Ball auf dem Green die gewünschte Strecke rollt.
            // Auch Putts streuen leicht, sonst wäre jeder Putt drin.
            const distance = toUnits(club.meters) * state.power * (1 + (Math.random() - 0.5) * 0.3);
            const angle = state.aimAngle + (Math.random() - 0.5) * 0.12;
            startRoll(angle, Math.sqrt(2 * SURFACES.green.friction * distance));
        } else {
            // Streuung: aus Rough und Bunker deutlich grösser
            const angleError = (Math.random() - 0.5) * 0.15 * surface.spread;
            const distanceError = 1 + (Math.random() - 0.5) * 0.16 * surface.spread;
            const carry = toUnits(club.meters) * state.power * surface.carry * distanceError;
            const angle = state.aimAngle + angleError;
            state.flight = {
                from: { x: state.ball.x, y: state.ball.y },
                to: { x: state.ball.x + Math.cos(angle) * carry, y: state.ball.y + Math.sin(angle) * carry },
                angle,
                carry,
                apex: club.apex * Math.max(state.power, 0.4),
                roll: club.roll,
                t: 0,
                duration: 0.7 + carry / 420,
            };
            state.phase = 'flying';
        }
        status.textContent = `${club.name} …`;
        updateLabels();
        startLoop();
    }

    function land() {
        const f = state.flight;
        state.flight = null;
        state.ball.h = 0;
        if (outOfBounds(state.ball)) {
            penalty('Out of Bounds!');
            return;
        }
        const surface = lie();
        if (surface === 'water') {
            penalty('Wasser!');
            return;
        }
        // Ausrollen: Strecke abhängig vom Schläger, Geschwindigkeit aus der Bremswirkung des Bodens
        // Auf dem Green bremst der Spin den Ball, im Rough bleibt er fast liegen
        const lieFactor = { rough: 0.4, green: 0.45 }[surface] || 1;
        const rollDistance = f.carry * f.roll * lieFactor;
        startRoll(f.angle, Math.sqrt(2 * SURFACES[surface].friction * rollDistance));
    }

    function stopBall(message) {
        state.roll = null;
        state.flight = null;
        if (outOfBounds(state.ball)) {
            penalty('Out of Bounds!');
            return;
        }
        if (lie() === 'water') {
            penalty('Ins Wasser gerollt!');
            return;
        }
        prepareShot();
        const prefix = message ? `${message} ` : '';
        status.textContent = `${prefix}Noch ${toMeters(distanceToHole())} m, Lage: ${SURFACES[lie()].name}.`;
    }

    function describeScore(strokes, par) {
        const diff = strokes - par;
        if (strokes === 1) return 'Hole in One!';
        if (diff <= -3) return 'Albatross!';
        if (diff === -2) return 'Eagle!';
        if (diff === -1) return 'Birdie!';
        if (diff === 0) return 'Par.';
        if (diff === 1) return 'Bogey.';
        if (diff === 2) return 'Doppel-Bogey.';
        return `${diff} über Par.`;
    }

    function holeOut() {
        state.phase = 'holed';
        state.roll = null;
        const h = hole();
        Object.assign(state.ball, { x: h.hole.x, y: h.hole.y, h: 0 });
        state.scores[state.holeIndex] = state.strokes;
        const label = describeScore(state.strokes, h.par);
        const word = state.strokes === 1 ? 'Schlag' : 'Schläge';

        state.result = { strokes: state.strokes, par: h.par, label, last: state.holeIndex === COURSE.length - 1 };

        if (!state.result.last) {
            status.textContent = `${label} ${state.strokes} ${word} auf ${h.name}. Gleich geht es weiter.`;
            // Ergebnis kurz zeigen, dann automatisch zum nächsten Loch
            nextHoleTimer = window.setTimeout(() => loadHole(state.holeIndex + 1), NEXT_HOLE_DELAY);
        } else {
            const total = state.scores.reduce((s, n) => s + n, 0);
            const par = COURSE.reduce((s, x) => s + x.par, 0);
            const diff = total - par;
            const record = best === null || total < best;
            if (record) {
                best = total;
                writeJSON(BEST_KEY, best);
            }
            const relation = diff === 0 ? 'genau Par' : `${Math.abs(diff)} ${diff > 0 ? 'über' : 'unter'} Par`;
            status.textContent = `${label} Runde fertig: ${total} Schläge, ${relation}.${record ? ' Neue Bestleistung!' : ` Beste Runde: ${best}.`}`;
        }
        renderCard();
        updateLabels();
        draw();
    }

    /* ---------- Physik pro Frame ---------- */

    function update(dt) {
        if (state.phase === 'flying') {
            const f = state.flight;
            f.t = Math.min(f.t + dt / f.duration, 1);
            state.ball.x = f.from.x + (f.to.x - f.from.x) * f.t;
            state.ball.y = f.from.y + (f.to.y - f.from.y) * f.t;
            state.ball.h = 4 * f.apex * f.t * (1 - f.t);   // Parabel: 0 am Anfang und am Ende

            // Baum: tief fliegende Bälle bleiben hängen und fallen herunter
            const hitTree = f.t > 0.08 && state.ball.h < TREE_HEIGHT
                && hole().trees.some((tree) => Math.hypot(state.ball.x - tree.x, state.ball.y - tree.y) < tree.r);
            if (hitTree) {
                state.ball.h = 0;
                stopBall('Baum getroffen!');
                return;
            }
            if (f.t >= 1) land();
        } else if (state.phase === 'rolling') {
            const r = state.roll;
            const surface = lie();

            // Gefälle: Auf dem Green zieht die Neigung den Ball zur Seite (Beschleunigung)
            if (surface === 'green') {
                r.vx += hole().slope.x * dt;
                r.vy += hole().slope.y * dt;
            }

            // Reibung bremst entgegen der Bewegungsrichtung
            const speed = Math.hypot(r.vx, r.vy);
            const newSpeed = Math.max(0, speed - SURFACES[surface].friction * dt);
            if (speed > 0) {
                r.vx *= newSpeed / speed;
                r.vy *= newSpeed / speed;
            }
            state.ball.x += r.vx * dt;
            state.ball.y += r.vy * dt;

            if (distanceToHole() < CUP_RADIUS && newSpeed < CAPTURE_SPEED) {
                holeOut();
                return;
            }
            // Auf dem Green bleibt ein sehr langsamer Ball liegen, sobald die Reibung die Neigung überwiegt
            if (surface === 'water' || outOfBounds(state.ball) || newSpeed < 2) stopBall();
        }
    }

    /* ---------- Zeichnen ---------- */

    function ellipse(e, color) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, Math.PI * 2);
        ctx.fill();
    }

    function drawHole() {
        const h = hole();

        // Rough mit leichtem Schachbrettmuster
        ctx.fillStyle = COLORS.rough;
        ctx.fillRect(0, 0, WORLD.width, WORLD.height);
        ctx.fillStyle = COLORS.roughDark;
        for (let x = 0; x < WORLD.width; x += 40) {
            for (let y = (x / 40) % 2 ? 0 : 20; y < WORLD.height; y += 40) ctx.fillRect(x, y, 20, 20);
        }

        // Fairways als Kapseln (dicke Linie mit runden Enden)
        ctx.lineCap = 'round';
        ctx.strokeStyle = COLORS.fairway;
        h.fairways.forEach((f) => {
            ctx.lineWidth = f.r * 2;
            ctx.beginPath();
            ctx.moveTo(f.a.x, f.a.y);
            ctx.lineTo(f.b.x, f.b.y);
            ctx.stroke();
        });

        // gemähte Streifen nur auf dem Fairway
        ctx.save();
        ctx.beginPath();
        h.fairways.forEach((f) => {
            const angle = Math.atan2(f.b.y - f.a.y, f.b.x - f.a.x);
            const length = Math.hypot(f.b.x - f.a.x, f.b.y - f.a.y);
            ctx.save();
            ctx.translate(f.a.x, f.a.y);
            ctx.rotate(angle);
            ctx.roundRect(-f.r, -f.r, length + 2 * f.r, 2 * f.r, f.r);
            ctx.restore();
        });
        ctx.clip();
        ctx.fillStyle = COLORS.fairwayStripe;
        for (let x = -WORLD.height; x < WORLD.width; x += 36) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x + 18, 0);
            ctx.lineTo(x + 18 + WORLD.height, WORLD.height);
            ctx.lineTo(x + WORLD.height, WORLD.height);
            ctx.fill();
        }
        ctx.restore();

        // Wasser mit kleinen Wellen
        h.water.forEach((w) => {
            ellipse(w, COLORS.water);
            ctx.strokeStyle = COLORS.waterLine;
            ctx.lineWidth = 2;
            for (let i = -2; i <= 2; i += 1) {
                ctx.beginPath();
                ctx.arc(w.x + i * w.rx * 0.32, w.y + (i % 2 ? 0.55 : -0.55) * w.ry, 7, Math.PI * 1.15, Math.PI * 1.85);
                ctx.stroke();
            }
        });

        // Abschlag
        ctx.fillStyle = COLORS.tee;
        ctx.beginPath();
        ctx.roundRect(h.tee.x - 16, h.tee.y - 12, 32, 24, 5);
        ctx.fill();

        // Green mit Vorgrün
        ctx.fillStyle = COLORS.fringe;
        ctx.beginPath();
        ctx.arc(h.green.x, h.green.y, h.green.r + 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COLORS.green;
        ctx.beginPath();
        ctx.arc(h.green.x, h.green.y, h.green.r, 0, Math.PI * 2);
        ctx.fill();

        drawSlope(h);

        h.bunkers.forEach((b) => ellipse(b, COLORS.sand));

        // Bäume mit Schatten
        h.trees.forEach((t) => {
            ctx.fillStyle = 'rgba(44,30,22,0.25)';
            ctx.beginPath();
            ctx.arc(t.x + 5, t.y + 6, t.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = COLORS.tree;
            ctx.beginPath();
            ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = COLORS.treeLight;
            ctx.beginPath();
            ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.5, 0, Math.PI * 2);
            ctx.fill();
        });

        // Loch und Fahne
        ctx.fillStyle = COLORS.hole;
        ctx.beginPath();
        ctx.arc(h.hole.x, h.hole.y, HOLE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        if (state.phase !== 'holed') {
            ctx.strokeStyle = COLORS.pole;
            ctx.lineWidth = 2.5;
            // Punkt = Loch + a × oben + b × rechts (so steht die Fahne auch gedreht aufrecht)
            const up = screenUp();
            const right = screenRight();
            const at = (a, b) => ({ x: h.hole.x + up.x * a + right.x * b, y: h.hole.y + up.y * a + right.y * b });
            const top = at(44, 0);
            const tip = at(36, 26);
            const foot = at(28, 0);
            ctx.beginPath();
            ctx.moveTo(h.hole.x, h.hole.y);
            ctx.lineTo(top.x, top.y);
            ctx.stroke();
            ctx.fillStyle = COLORS.flag;
            ctx.beginPath();
            ctx.moveTo(top.x, top.y);
            ctx.lineTo(tip.x, tip.y);
            ctx.lineTo(foot.x, foot.y);
            ctx.closePath();
            ctx.fill();
        }
    }

    /** Neigung des Greens als kleine Pfeilspitzen, die bergab zeigen. */
    function drawSlope(h) {
        const angle = Math.atan2(h.slope.y, h.slope.x);
        ctx.save();
        ctx.strokeStyle = 'rgba(44,30,22,0.28)';
        ctx.lineWidth = 1.5;
        [[-0.45, -0.3], [0.1, 0.35], [0.4, -0.35], [-0.35, 0.4]].forEach(([ox, oy]) => {
            const x = h.green.x + ox * h.green.r;
            const y = h.green.y + oy * h.green.r;
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            ctx.beginPath();
            ctx.moveTo(-4, -5);
            ctx.lineTo(2, 0);
            ctx.lineTo(-4, 5);
            ctx.stroke();
            ctx.restore();
        });
        ctx.restore();
    }

    /** Ziellinie und Landezone für den geplanten Schlag. */
    function drawAim() {
        if (state.phase !== 'aim') return;
        const club = CLUBS[state.club];
        const surface = SURFACES[lie()];
        const isPutt = club.id === 'putter';
        const length = toUnits(club.meters) * state.power * (isPutt ? 1 : surface.carry);
        const target = {
            x: state.ball.x + Math.cos(state.aimAngle) * length,
            y: state.ball.y + Math.sin(state.aimAngle) * length,
        };

        ctx.strokeStyle = COLORS.aim;
        ctx.globalAlpha = 0.75;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(state.ball.x, state.ball.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (!isPutt) {
            // Landezone: so gross wie die mögliche Streuung
            const spread = Math.max(8, length * 0.07 * surface.spread);
            ctx.beginPath();
            ctx.ellipse(target.x, target.y, spread, spread * 0.7, state.aimAngle, 0, Math.PI * 2);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        drawPowerHud(club, length);
    }

    /**
     * Kraftanzeige unten links. Gezeichnet in Bildschirm-Pixeln (nicht in der Spielwelt),
     * damit die Schrift auch bei gedrehter Welt waagrecht bleibt und auf dem Handy lesbar ist.
     */
    function drawPowerHud(club, length) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const x = 8;
        const y = screen.height - 36;
        ctx.fillStyle = 'rgba(44,30,22,0.6)';
        ctx.beginPath();
        ctx.roundRect(x, y, 228, 28, 14);
        ctx.fill();
        ctx.fillStyle = 'rgba(250,246,240,0.3)';
        ctx.beginPath();
        ctx.roundRect(x + 12, y + 10, 80, 8, 4);
        ctx.fill();
        ctx.fillStyle = COLORS.pole;
        ctx.beginPath();
        ctx.roundRect(x + 12, y + 10, 80 * state.power, 8, 4);
        ctx.fill();
        ctx.font = '700 13px Manrope, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${t(club.name)}, ${toMeters(length)} m`, x + 102, y + 14);
        ctx.restore();
    }

    /**
     * Ergebnis nach dem Einlochen gross in der Mitte, z. B. «2 / 3» und «Birdie!».
     * In Bildschirm-Pixeln gezeichnet, damit es auch bei gedrehter Welt waagrecht steht.
     */
    function drawResult() {
        if (state.phase !== 'holed' || !state.result) return;
        const { strokes, par, label, last } = state.result;
        const cx = screen.width / 2;
        const cy = screen.height / 2;
        const boxWidth = Math.min(260, screen.width - 32);

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = 'rgba(44,30,22,0.88)';
        ctx.beginPath();
        ctx.roundRect(cx - boxWidth / 2, cy - 70, boxWidth, 140, 22);
        ctx.fill();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#faf6f0';
        ctx.font = '600 52px "Bodoni Moda", serif';
        ctx.fillText(`${strokes} / ${par}`, cx, cy - 22);
        ctx.fillStyle = '#a2cffe';
        ctx.font = '800 18px Manrope, sans-serif';
        ctx.fillText(t(label), cx, cy + 22);
        ctx.fillStyle = 'rgba(250,246,240,0.7)';
        ctx.font = '600 13px Manrope, sans-serif';
        ctx.fillText(t(last ? 'Runde fertig' : 'Nächstes Loch …'), cx, cy + 48);
        ctx.restore();
    }

    function drawBall() {
        if (state.phase === 'holed') return;
        const { x, y, h } = state.ball;
        const up = screenUp();
        const right = screenRight();
        // Schatten am Boden (leicht nach rechts unten), Ball darüber in der Höhe (etwas grösser, je höher er fliegt)
        ctx.fillStyle = 'rgba(44,30,22,0.3)';
        ctx.beginPath();
        ctx.ellipse(
            x + right.x * h * 0.25 - up.x * (2 + h * 0.1),
            y + right.y * h * 0.25 - up.y * (2 + h * 0.1),
            BALL_RADIUS, BALL_RADIUS * 0.6, rotated ? Math.PI / 2 : 0, 0, Math.PI * 2,
        );
        ctx.fill();
        ctx.fillStyle = COLORS.ball;
        ctx.strokeStyle = 'rgba(44,30,22,0.5)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x + up.x * h * 0.6, y + up.y * h * 0.6, BALL_RADIUS * (1 + h / 90), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
    }

    function draw() {
        const k = dpr * scale;
        if (rotated) {
            // 90° gegen den Uhrzeigersinn: Welt-x zeigt nach oben, Welt-y nach rechts.
            // Bildschirm = (y · k, (800 − x) · k), so liegt der Abschlag meist unten.
            ctx.setTransform(0, -k, k, 0, 0, WORLD.width * k);
        } else {
            ctx.setTransform(k, 0, 0, k, 0, 0);
        }
        ctx.clearRect(0, 0, WORLD.width, WORLD.height);
        drawHole();
        drawAim();
        drawBall();
        drawResult();
    }

    const moving = () => state.phase === 'flying' || state.phase === 'rolling';

    function frame(time) {
        const dt = Math.min((time - lastTime) / 1000, 1 / 30);
        lastTime = time;
        // kleine Schritte, damit schnelle Bälle nicht übers Loch oder durch Bäume «springen»
        for (let i = 0; i < 4 && moving(); i += 1) update(dt / 4);
        draw();
        if (moving()) {
            labels.distance.textContent = `${toMeters(distanceToHole())} m`;
            frameId = window.requestAnimationFrame(frame);
        } else {
            frameId = null;
        }
    }

    function startLoop() {
        if (frameId !== null) return;
        lastTime = performance.now();
        frameId = window.requestAnimationFrame(frame);
    }

    /* ---------- Eingabe ---------- */

    function toWorld(event) {
        const rect = canvas.getBoundingClientRect();
        const sx = event.clientX - rect.left;
        const sy = event.clientY - rect.top;
        // Umkehrung der Transformation aus draw()
        if (rotated) return { x: WORLD.width - sy / scale, y: sx / scale };
        return { x: sx / scale, y: sy / scale };
    }

    /** Zielen auf einen Punkt: Richtung dorthin, Kraft so, dass der Ball etwa dort landet. */
    function aimAt(point) {
        const dx = point.x - state.ball.x;
        const dy = point.y - state.ball.y;
        state.aimAngle = Math.atan2(dy, dx);
        const club = CLUBS[state.club];
        const reach = toUnits(club.meters) * (club.id === 'putter' ? 1 : SURFACES[lie()].carry);
        state.power = clamp(Math.hypot(dx, dy) / reach, 0.05, 1);
    }

    /*
     * Maus: ziehen und loslassen = Schlag (schnell und präzise).
     * Finger: tippen oder ziehen setzt nur das Ziel, geschlagen wird mit dem Button.
     * So verdeckt der Finger beim Schlag nichts und man kann vorher korrigieren.
     */
    let pointerType = 'mouse';

    canvas.addEventListener('pointerdown', (event) => {
        if (state.phase !== 'aim') return;
        pointerType = event.pointerType;
        if (pointerType === 'mouse') event.preventDefault();
        canvas.setPointerCapture(event.pointerId);
        state.dragging = true;
        aimAt(toWorld(event));
        draw();
    });

    canvas.addEventListener('pointermove', (event) => {
        if (!state.dragging) return;
        aimAt(toWorld(event));
        draw();
    });

    canvas.addEventListener('pointerup', () => {
        if (!state.dragging) return;
        state.dragging = false;
        if (pointerType === 'mouse') {
            shoot();
        } else {
            status.textContent = 'Ziel gesetzt. Fein einstellen mit den Pfeilen, dann «Schlagen».';
        }
    });

    canvas.addEventListener('pointercancel', () => {
        state.dragging = false;
    });

    canvas.addEventListener('keydown', (event) => {
        if (state.phase !== 'aim') return;
        const fine = event.shiftKey;
        const number = Number(event.key);
        if (Number.isInteger(number) && number >= 1 && number <= CLUBS.length) {
            state.club = number - 1;
        } else {
            switch (event.key) {
                case 'ArrowLeft': state.aimAngle -= fine ? 0.01 : 0.04; break;
                case 'ArrowRight': state.aimAngle += fine ? 0.01 : 0.04; break;
                case 'ArrowUp': state.power = clamp(state.power + (fine ? 0.01 : 0.05), 0.05, 1); break;
                case 'ArrowDown': state.power = clamp(state.power - (fine ? 0.01 : 0.05), 0.05, 1); break;
                case ' ':
                case 'Enter':
                    event.preventDefault();
                    shoot();
                    return;
                default:
                    return;
            }
        }
        event.preventDefault(); // Pfeiltasten sollen nicht die Seite scrollen
        updateClubButtons();
        draw();
    });

    // Event Delegation: ein Listener für alle Schläger-Buttons
    clubBar.addEventListener('click', (event) => {
        const button = event.target.closest('[data-club]');
        if (!button || state.phase !== 'aim') return;
        state.club = Number(button.dataset.club);
        updateClubButtons();
        draw();
    });

    // Steuerfeld unter dem Platz: Feineinstellung und Schlag (Event Delegation)
    const NUDGES = {
        left: () => { state.aimAngle -= 0.02; },
        right: () => { state.aimAngle += 0.02; },
        shorter: () => { state.power = clamp(state.power - 0.03, 0.05, 1); },
        longer: () => { state.power = clamp(state.power + 0.03, 0.05, 1); },
    };

    pad.addEventListener('click', (event) => {
        const button = event.target.closest('button');
        if (!button || state.phase !== 'aim') return;
        if (button.hasAttribute('data-golf-shoot')) {
            shoot();
            return;
        }
        const nudge = NUDGES[button.dataset.golfNudge];
        if (nudge) {
            nudge();
            draw();
        }
    });

    resetButton.addEventListener('click', () => {
        state.scores = [];
        loadHole(0);
    });

    function resize() {
        const rect = canvas.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        // Das CSS entscheidet über das Format, JavaScript folgt: höher als breit = gedreht
        rotated = rect.height > rect.width;
        scale = rotated ? rect.width / WORLD.height : rect.width / WORLD.width;
        screen = { width: rect.width, height: rect.height };
        canvas.width = Math.round(rect.width * dpr);
        canvas.height = Math.round(rect.height * dpr);
        draw();
    }

    if ('ResizeObserver' in window) {
        new ResizeObserver(resize).observe(canvas);
    } else {
        window.addEventListener('resize', resize);
    }

    renderClubs();
    loadHole(0);
    resize();
}
