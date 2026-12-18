/**
 * Speerwurf-Spiel auf einem <canvas>.
 *
 * Ablauf (Zustandsautomat / state machine):
 *   ready → run (gedrückt halten) → aim (losgelassen, Winkel pendelt)
 *         → fly (zweiter Druck = Abwurf) → done
 *   Wer die weisse Abwurflinie überquert, hat übergetreten (foul).
 *
 * Physik pro Frame: Schwerkraft, Luftwiderstand und echter Wind aus Thun.
 * Weltkoordinaten in Metern (x = 0 ist die Abwurflinie, y = 0 der Boden),
 * erst beim Zeichnen wird in Pixel umgerechnet.
 */
import { t } from './i18n.js?v=20261218a';

const G = 9.81;
const RUNWAY = 22;            // Anlauf in Metern vor der Linie
const RELEASE_HEIGHT = 1.9;   // Abwurfhöhe in Metern
const MIN_RUN = 2.5;          // Anlaufgeschwindigkeit in m/s
const MAX_RUN = 9;
const POWER_TIME = 2.4;       // Sekunden bis volles Tempo
const DRAG = 0.0011;          // Luftwiderstand
const WIND_PUSH = 0.25;       // wie stark der Wind den Speer schiebt
const AIM_PERIOD = 1.6;       // Sekunden für ein Pendeln des Winkels
const AIM_TIMEOUT = 3.2;      // danach wird automatisch geworfen
const WORLD_RECORD = 98.48;   // Jan Železný, 1996

const COLORS = {
    skyTop: '#a2cffe',
    skyBottom: '#faf6f0',
    mountainFar: '#d9cfc1',
    mountainNear: '#bfae9c',
    snow: '#faf6f0',
    grass: '#8fa876',
    grassAlt: '#86a06d',
    tartan: '#a65e44',      // klassische rotbraune Tartanbahn
    line: '#ffffff',
    navy: '#2c1e16',        // Espresso für Athlet und Schrift
    tape: '#89cff0',        // Babyblau für Bestweite und Griff
    foul: '#a4342a',
    steel: '#ece6dc',
};

const metersFormat = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatMeters = (value) => `${metersFormat.format(value)} m`;

/** Hilfsfunktion: Wert zwischen min und max halten. */
const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

/** Weiche Annäherung an einen Zielwert (für die Kamera). */
const approach = (current, target, factor) => current + (target - current) * factor;

export function createJavelinGame(canvas, { onPhaseChange, onResult, onFlight } = {}) {
    const ctx = canvas.getContext('2d');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;

    let wind = 0;
    let personalBest = null;

    const state = {
        phase: 'ready',
        power: 0,
        athleteX: -RUNWAY,
        runSpeed: 0,
        stride: 0,
        aimTime: 0,
        angle: 35,
        javelin: null,
        trail: [],
        result: null,
        camLeft: -RUNWAY - 4,
        view: 30,
        targetView: 30,
        flightView: 0,
    };

    let lastTime = 0;
    let frameId = null;

    /* ---------- Zustand ---------- */

    function setPhase(phase) {
        state.phase = phase;
        if (onPhaseChange) onPhaseChange(phase);
    }

    function reset() {
        Object.assign(state, {
            power: 0,
            athleteX: -RUNWAY,
            runSpeed: 0,
            stride: 0,
            aimTime: 0,
            angle: 35,
            javelin: null,
            trail: [],
            result: null,
            flightView: 0,
        });
        setPhase('ready');
        startLoop();
    }

    function foul() {
        state.result = { foul: true, distance: null };
        setPhase('done');
        if (onResult) onResult(state.result);
    }

    function release() {
        // Abwurfgeschwindigkeit hängt vom Anlauftempo ab
        const speed = 11 + 18 * state.power;
        const radians = (state.angle * Math.PI) / 180;
        state.javelin = {
            x: state.athleteX + 0.4,
            y: RELEASE_HEIGHT,
            vx: speed * Math.cos(radians),
            vy: speed * Math.sin(radians),
            rotation: radians,
            releaseSpeed: speed,
            releaseAngle: state.angle,
        };
        state.trail = [];
        setPhase('fly');
    }

    function land() {
        const javelin = state.javelin;
        javelin.y = 0;
        const distance = Math.round(javelin.x * 100) / 100;
        state.result = {
            foul: false,
            distance,
            angle: Math.round(javelin.releaseAngle),
            speed: javelin.releaseSpeed,
        };
        setPhase('done');
        if (onResult) onResult(state.result);
    }

    /* ---------- Eingabe ---------- */

    function press() {
        if (state.phase === 'ready') {
            setPhase('run');
            startLoop();
        } else if (state.phase === 'aim') {
            release();
        } else if (state.phase === 'done') {
            reset();
        }
    }

    function letGo() {
        if (state.phase === 'run') {
            state.aimTime = 0;
            setPhase('aim');
        }
    }

    /* ---------- Physik ---------- */

    function update(dt) {
        if (state.phase === 'run') {
            state.power = clamp(state.power + dt / POWER_TIME, 0, 1);
            state.runSpeed = MIN_RUN + (MAX_RUN - MIN_RUN) * state.power ** 0.8;
            state.athleteX += state.runSpeed * dt;
            state.stride += state.runSpeed * dt * 1.6;
            if (state.athleteX >= 0) foul();
        } else if (state.phase === 'aim') {
            // Athlet bremst ab, der Winkel pendelt zwischen 10° und 70°
            state.runSpeed = Math.max(0, state.runSpeed - 14 * dt);
            state.athleteX += state.runSpeed * dt;
            state.stride += state.runSpeed * dt * 1.6;
            state.aimTime += dt;
            const cycle = (state.aimTime % AIM_PERIOD) / AIM_PERIOD;
            const swing = cycle < 0.5 ? cycle * 2 : 2 - cycle * 2;
            state.angle = 10 + 60 * swing;
            if (state.athleteX >= 0) foul();
            else if (state.aimTime > AIM_TIMEOUT) release();
        } else if (state.phase === 'fly') {
            const j = state.javelin;
            const relative = j.vx - wind;
            j.vx += (-DRAG * relative * Math.abs(relative) + WIND_PUSH * wind) * dt;
            j.vy += (-G - DRAG * j.vy * Math.abs(j.vy)) * dt;
            j.x += j.vx * dt;
            j.y += j.vy * dt;
            j.rotation = Math.atan2(j.vy, j.vx);
            state.trail.push({ x: j.x, y: j.y });
            if (state.trail.length > 400) state.trail.shift();
            if (onFlight) onFlight(Math.max(0, j.x));
            if (j.y <= 0) land();
        }
        updateCamera(dt);
    }

    /**
     * Kamera: folgt erst dem Athleten, dann dem Speer. Im Flug zoomt sie so weit
     * heraus, dass der Speer auch am höchsten Punkt im Bild bleibt.
     */
    function updateCamera(dt) {
        const narrow = width < 560;
        const baseView = narrow ? 24 : 32;
        let targetView = baseView;
        let targetLeft = state.athleteX - baseView * 0.3;

        if (state.javelin) {
            const fitHeight = ((state.javelin.y + 3) * width) / (0.6 * height);
            state.flightView = Math.max(state.flightView || 0, narrow ? 60 : 70, fitHeight);
            targetView = state.flightView;
            targetLeft = state.javelin.x - targetView * 0.55;
        }

        state.targetView = targetView;
        const factor = reducedMotion ? 1 : clamp(dt * 4, 0, 1);
        state.view = approach(state.view, targetView, factor);
        state.camLeft = approach(state.camLeft, Math.max(targetLeft, -RUNWAY - 4), factor);
    }

    /* ---------- Zeichnen ---------- */

    const ppm = () => width / state.view;                 // Pixel pro Meter
    const groundY = () => height * 0.7;
    const toX = (x) => (x - state.camLeft) * ppm();
    const toY = (y) => groundY() - y * ppm();

    function drawSky() {
        const gradient = ctx.createLinearGradient(0, 0, 0, groundY());
        gradient.addColorStop(0, COLORS.skyTop);
        gradient.addColorStop(1, COLORS.skyBottom);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, groundY());
    }

    /** Berge rund um Thun, mit Parallaxe: weiter weg = bewegt sich langsamer. */
    function drawMountains() {
        const base = groundY();
        const shiftFar = -state.camLeft * 0.6;
        const shiftNear = -state.camLeft * 1.4;

        // Pyramide wie der Niesen
        ctx.fillStyle = COLORS.mountainFar;
        ctx.beginPath();
        const peakX = width * 0.62 + shiftFar;
        ctx.moveTo(peakX - width * 0.5, base);
        ctx.lineTo(peakX, base - height * 0.46);
        ctx.lineTo(peakX + width * 0.5, base);
        ctx.closePath();
        ctx.fill();

        // Schneekappe
        ctx.fillStyle = COLORS.snow;
        ctx.beginPath();
        ctx.moveTo(peakX, base - height * 0.46);
        ctx.lineTo(peakX - width * 0.06, base - height * 0.405);
        ctx.lineTo(peakX - width * 0.02, base - height * 0.415);
        ctx.lineTo(peakX + width * 0.015, base - height * 0.4);
        ctx.lineTo(peakX + width * 0.06, base - height * 0.405);
        ctx.closePath();
        ctx.fill();

        // nähere, zackige Kette
        ctx.fillStyle = COLORS.mountainNear;
        ctx.beginPath();
        ctx.moveTo(-width, base);
        const points = [0.18, 0.26, 0.12, 0.22, 0.3, 0.17, 0.24, 0.14, 0.2, 0.28, 0.16];
        const step = width / 4;
        for (let i = -4; i < 12; i += 1) {
            const p = points[(i + 44) % points.length];
            ctx.lineTo(i * step + (shiftNear % step), base - height * p * 0.75);
        }
        ctx.lineTo(width * 2, base);
        ctx.closePath();
        ctx.fill();
    }

    function drawGround() {
        const top = groundY();
        const bottom = height;
        const m = ppm();

        // Rasen in 5-m-Streifen
        const firstStripe = Math.floor(state.camLeft / 5) * 5;
        for (let x = Math.max(firstStripe, 0); x < state.camLeft + state.view + 5; x += 5) {
            ctx.fillStyle = (x / 5) % 2 === 0 ? COLORS.grass : COLORS.grassAlt;
            ctx.fillRect(toX(x), top, 5 * m + 1, bottom - top);
        }

        // Anlaufbahn aus Tartan
        if (toX(0) > 0) {
            ctx.fillStyle = COLORS.tartan;
            ctx.fillRect(0, top, toX(0), bottom - top);
            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.fillRect(0, top + (bottom - top) * 0.18, toX(0), 2);
            ctx.fillRect(0, top + (bottom - top) * 0.82, toX(0), 2);
        }

        // Abwurflinie
        ctx.fillStyle = COLORS.line;
        ctx.fillRect(toX(0) - 3, top, 6, bottom - top);

        drawMarkers(top, bottom);
    }

    function drawMarkers(top, bottom) {
        const fontSize = Math.max(11, Math.round(height * 0.045));
        ctx.font = `700 ${fontSize}px Manrope, sans-serif`;
        ctx.textAlign = 'center';

        for (let meter = 10; meter <= 100; meter += 10) {
            const x = toX(meter);
            if (x < -40 || x > width + 40) continue;
            ctx.fillStyle = 'rgba(255,255,255,0.55)';
            ctx.fillRect(x - 1, top, 2, bottom - top);
            ctx.fillStyle = COLORS.line;
            ctx.fillText(`${meter} m`, x, bottom - fontSize * 0.6);
        }

        drawFlag(WORLD_RECORD, 'WR', COLORS.foul, top);
        if (personalBest) drawFlag(personalBest, 'PB', COLORS.tape, top);
    }

    function drawFlag(meters, label, color, top) {
        const x = toX(meters);
        if (x < -40 || x > width + 40) return;
        const poleHeight = height * 0.16;
        ctx.fillStyle = COLORS.navy;
        ctx.fillRect(x - 1.5, top - poleHeight, 3, poleHeight + 6);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(x + 1.5, top - poleHeight);
        ctx.lineTo(x + poleHeight * 0.55, top - poleHeight * 0.82);
        ctx.lineTo(x + 1.5, top - poleHeight * 0.64);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = COLORS.navy;
        ctx.font = `800 ${Math.max(10, Math.round(height * 0.035))}px Manrope, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(t(label), x + 5, top - poleHeight - 4);
    }

    /** Zeichnet einen Speer an Position (x, y) in Metern, gedreht um rotation (Radiant). */
    function drawJavelin(x, y, rotation) {
        const length = 2.7 * ppm() * 1.35; // etwas grösser als massstäblich, damit man ihn sieht
        const thickness = Math.max(3, ppm() * 0.1);
        ctx.save();
        ctx.translate(toX(x), toY(y));
        ctx.rotate(-rotation);
        ctx.lineCap = 'round';
        // dunkle Kontur, damit der Speer auch vor hellem Himmel sichtbar ist
        ctx.strokeStyle = COLORS.navy;
        ctx.lineWidth = thickness + 2;
        ctx.beginPath();
        ctx.moveTo(-length * 0.55, 0);
        ctx.lineTo(length * 0.45, 0);
        ctx.stroke();
        // Schaft
        ctx.strokeStyle = COLORS.steel;
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(-length * 0.55, 0);
        ctx.lineTo(length * 0.38, 0);
        ctx.stroke();
        // Griff
        ctx.strokeStyle = COLORS.tape;
        ctx.beginPath();
        ctx.moveTo(-length * 0.08, 0);
        ctx.lineTo(length * 0.06, 0);
        ctx.stroke();
        ctx.restore();
    }

    /** Strichfigur mit Laufbewegung. Etwas grösser als massstäblich, damit man sie sieht. */
    function drawAthlete() {
        const scale = ppm() * 1.25;
        const x = toX(state.athleteX);
        const ground = groundY();
        const swing = Math.sin(state.stride) * (state.runSpeed > 0.2 ? 0.75 : 0.1);
        const hip = { x, y: ground - scale * 0.95 };
        const shoulder = { x: x + scale * 0.06, y: ground - scale * 1.5 };

        ctx.strokeStyle = COLORS.navy;
        ctx.fillStyle = COLORS.navy;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2.5, scale * 0.11);

        // Beine
        [swing, -swing].forEach((phase) => {
            const knee = { x: hip.x + Math.sin(phase) * scale * 0.45, y: hip.y + Math.cos(phase) * scale * 0.45 };
            const foot = { x: knee.x - Math.max(0, -phase) * scale * 0.35 + 0.05 * scale, y: Math.min(ground, knee.y + scale * 0.48) };
            ctx.beginPath();
            ctx.moveTo(hip.x, hip.y);
            ctx.lineTo(knee.x, knee.y);
            ctx.lineTo(foot.x, foot.y);
            ctx.stroke();
        });

        // Rumpf
        ctx.beginPath();
        ctx.moveTo(hip.x, hip.y);
        ctx.lineTo(shoulder.x, shoulder.y);
        ctx.stroke();

        // Startnummer auf der Brust
        ctx.fillStyle = COLORS.line;
        ctx.fillRect(shoulder.x - scale * 0.02, shoulder.y + scale * 0.12, scale * 0.16, scale * 0.16);

        // Kopf
        ctx.fillStyle = COLORS.navy;
        ctx.beginPath();
        ctx.arc(shoulder.x + scale * 0.05, shoulder.y - scale * 0.2, scale * 0.14, 0, Math.PI * 2);
        ctx.fill();

        // vorderer Arm
        ctx.beginPath();
        ctx.moveTo(shoulder.x, shoulder.y + scale * 0.05);
        ctx.lineTo(shoulder.x + scale * 0.3, shoulder.y + scale * 0.3 - swing * scale * 0.15);
        ctx.stroke();

        // Wurfarm: hinten mit Speer oder nach dem Wurf vorne
        const thrown = Boolean(state.javelin);
        const handX = thrown ? shoulder.x + scale * 0.45 : shoulder.x - scale * 0.42;
        const handY = thrown ? shoulder.y - scale * 0.15 : shoulder.y - scale * 0.05;
        ctx.beginPath();
        ctx.moveTo(shoulder.x, shoulder.y + scale * 0.05);
        ctx.lineTo(handX, handY);
        ctx.stroke();

        if (!thrown) {
            const rotation = state.phase === 'aim' ? (state.angle * Math.PI) / 180 : 0.12;
            const handMeters = {
                x: state.camLeft + handX / ppm(),
                y: (groundY() - handY) / ppm(),
            };
            drawJavelin(handMeters.x + 0.2, handMeters.y, rotation);
        }
    }

    /** Winkelanzeige: Viertelkreis mit Zeiger und markiertem Bereich um 40°. */
    function drawAimMeter() {
        if (state.phase !== 'aim') return;
        const centerX = toX(state.athleteX) + ppm() * 0.5;
        const centerY = toY(RELEASE_HEIGHT);
        const radius = Math.max(46, height * 0.2);

        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(44,30,22,0.25)';
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, -Math.PI / 2, 0);
        ctx.stroke();

        ctx.strokeStyle = COLORS.tape;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, -(44 * Math.PI) / 180, -(36 * Math.PI) / 180);
        ctx.stroke();

        const radians = (state.angle * Math.PI) / 180;
        ctx.strokeStyle = COLORS.navy;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + Math.cos(radians) * radius * 1.1, centerY - Math.sin(radians) * radius * 1.1);
        ctx.stroke();

        ctx.fillStyle = COLORS.navy;
        ctx.font = `800 ${Math.max(13, Math.round(height * 0.05))}px Manrope, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(`${Math.round(state.angle)}°`, centerX + radius * 0.75, centerY - radius * 0.95);
    }

    function drawTrail() {
        if (state.trail.length < 2) return;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        const size = Math.max(1.5, ppm() * 0.08);
        state.trail.forEach((point, index) => {
            if (index % 6 !== 0) return;
            ctx.beginPath();
            ctx.arc(toX(point.x), toY(point.y), size, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    /** Tempo-Balken während des Anlaufs. */
    function drawPowerBar() {
        if (state.phase !== 'run' && state.phase !== 'aim') return;
        const barWidth = Math.min(width * 0.35, 220);
        const x = 16;
        const y = 16;
        ctx.fillStyle = 'rgba(44,30,22,0.55)';
        ctx.fillRect(x, y, barWidth, 12);
        ctx.fillStyle = COLORS.tape;
        ctx.fillRect(x, y, barWidth * state.power, 12);
        ctx.fillStyle = COLORS.navy;
        ctx.font = `700 ${Math.max(11, Math.round(height * 0.04))}px Manrope, sans-serif`;
        ctx.textAlign = 'left';
        ctx.fillText(t('Tempo'), x, y + 32);
    }

    /** Grosse Weite oben in der Mitte, während der Speer fliegt und danach. */
    function drawDistance() {
        let text = null;
        let color = COLORS.navy;
        if (state.phase === 'fly') {
            text = formatMeters(Math.max(0, state.javelin.x));
        } else if (state.phase === 'done' && state.result) {
            if (state.result.foul) {
                text = t('Übergetreten!');
                color = COLORS.foul;
            } else {
                text = formatMeters(state.result.distance);
            }
        }
        if (!text) return;
        ctx.font = `500 ${Math.round(height * 0.13)}px "Bodoni Moda", serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillText(text, width / 2 + 2, height * 0.2 + 2);
        ctx.fillStyle = color;
        ctx.fillText(text, width / 2, height * 0.2);
    }

    function draw() {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        drawSky();
        drawMountains();
        drawGround();
        drawTrail();
        drawAthlete();
        if (state.javelin) drawJavelin(state.javelin.x, Math.max(state.javelin.y, -0.25), state.javelin.rotation);
        drawAimMeter();
        drawPowerBar();
        drawDistance();
    }

    /* ---------- Schleife ---------- */

    function isActive() {
        return ['run', 'aim', 'fly'].includes(state.phase);
    }

    function frame(time) {
        const dt = Math.min((time - lastTime) / 1000, 1 / 30); // grosse Sprünge abfangen (Tab im Hintergrund)
        lastTime = time;

        // feste kleine Physik-Schritte, damit die Flugbahn nicht von der Bildrate abhängt
        const steps = Math.ceil(dt / (1 / 240));
        for (let i = 0; i < steps; i += 1) update(dt / steps);
        draw();

        const cameraSettling = Math.abs(state.view - state.targetView) > 0.05;
        if (isActive() || cameraSettling) {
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

    /* ---------- Grösse ---------- */

    function resize() {
        const rect = canvas.getBoundingClientRect();
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = rect.width;
        height = rect.height;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        if (state.phase === 'ready') {
            state.view = width < 560 ? 24 : 32;
            state.camLeft = state.athleteX - state.view * 0.3;
        }
        draw();
    }

    if ('ResizeObserver' in window) {
        new ResizeObserver(resize).observe(canvas);
    } else {
        window.addEventListener('resize', resize);
    }
    resize();

    return {
        press,
        release: letGo,
        get phase() {
            return state.phase;
        },
        setWind(value) {
            wind = Number.isFinite(value) ? value : 0;
        },
        setPersonalBest(value) {
            personalBest = value;
            draw();
        },
    };
}
