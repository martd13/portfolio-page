/**
 * Klavier mit der Web Audio API und das Spiel «Nachspielen» (wie Simon).
 *
 * Die Tasten werden aus einem Daten-Array erzeugt. Der Ton entsteht im Browser:
 * Oszillator (Schwingung) → Gain (Lautstärke-Hüllkurve) → Lautsprecher.
 */
import { readJSON, writeJSON } from './storage.js';

// event.code beschreibt die physische Taste. Auf einer Schweizer Tastatur
// liegt auf «KeyY» das Z, darum zeigen wir die Beschriftung separat an.
const NOTES = [
    { name: 'C', freq: 261.63, code: 'KeyA', label: 'A', black: false },
    { name: 'Cis', freq: 277.18, code: 'KeyW', label: 'W', black: true },
    { name: 'D', freq: 293.66, code: 'KeyS', label: 'S', black: false },
    { name: 'Dis', freq: 311.13, code: 'KeyE', label: 'E', black: true },
    { name: 'E', freq: 329.63, code: 'KeyD', label: 'D', black: false },
    { name: 'F', freq: 349.23, code: 'KeyF', label: 'F', black: false },
    { name: 'Fis', freq: 369.99, code: 'KeyT', label: 'T', black: true },
    { name: 'G', freq: 392.0, code: 'KeyG', label: 'G', black: false },
    { name: 'Gis', freq: 415.3, code: 'KeyY', label: 'Z', black: true },
    { name: 'A', freq: 440.0, code: 'KeyH', label: 'H', black: false },
    { name: 'Ais', freq: 466.16, code: 'KeyU', label: 'U', black: true },
    { name: 'H', freq: 493.88, code: 'KeyJ', label: 'J', black: false },
    { name: 'C', freq: 523.25, code: 'KeyK', label: 'K', black: false },
];

const BEST_KEY = 'piano:simon-best';

let audio = null;

/** AudioContext erst bei der ersten Interaktion erzeugen (Browser verlangen das). */
function getAudio() {
    if (!audio) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        audio = new AudioContext();
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
}

/** Spielt einen klavierähnlichen Ton: schneller Anschlag, langsames Ausklingen. */
function playTone(freq, duration = 1.2) {
    const context = getAudio();
    if (!context) return;
    const now = context.currentTime;

    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.32, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(context.destination);

    // Grundton plus leiser Oberton klingt runder als ein einzelner Sinus
    [[1, 'triangle', 1], [2, 'sine', 0.3]].forEach(([multiple, type, level]) => {
        const osc = context.createOscillator();
        const oscGain = context.createGain();
        osc.type = type;
        osc.frequency.value = freq * multiple;
        oscGain.gain.value = level;
        osc.connect(oscGain).connect(gain);
        osc.start(now);
        osc.stop(now + duration);
    });
}

const wait = (ms) => new Promise((resolve) => { window.setTimeout(resolve, ms); });

function renderKeys(container) {
    const fragment = document.createDocumentFragment();
    NOTES.forEach((note, index) => {
        const key = document.createElement('button');
        key.type = 'button';
        key.className = `piano__key ${note.black ? 'piano__key--black' : 'piano__key--white'}`;
        key.dataset.index = String(index);
        key.setAttribute('aria-label', `${note.name}, Taste ${note.label}`);
        const label = document.createElement('span');
        label.className = 'piano__label';
        label.textContent = note.label;
        key.append(label);
        fragment.append(key);
    });
    container.replaceChildren(fragment);
    return [...container.querySelectorAll('.piano__key')];
}

export function initPiano() {
    const root = document.querySelector('[data-piano]');
    if (!root) return;

    const keysContainer = root.querySelector('[data-piano-keys]');
    const startButton = root.querySelector('[data-simon-start]');
    const status = root.querySelector('[data-simon-status]');
    const bestOutput = root.querySelector('[data-simon-best]');
    const keys = renderKeys(keysContainer);

    const game = { sequence: [], step: 0, listening: false, best: readJSON(BEST_KEY, 0) };
    bestOutput.textContent = String(game.best);

    /** Taste kurz aufleuchten lassen und Ton spielen. */
    function flash(index, duration = 260) {
        const key = keys[index];
        key.classList.add('is-active');
        playTone(NOTES[index].freq);
        window.setTimeout(() => key.classList.remove('is-active'), duration);
    }

    async function playSequence() {
        game.listening = false;
        status.textContent = `Runde ${game.sequence.length}: gut zuhören …`;
        await wait(500);
        for (const index of game.sequence) {
            flash(index, 380);
            await wait(520);
        }
        game.step = 0;
        game.listening = true;
        status.textContent = `Runde ${game.sequence.length}: jetzt du.`;
    }

    /** Nur weisse Tasten im Spiel, das macht es fairer auf dem Handy. */
    function addRandomNote() {
        const whiteIndexes = NOTES.map((note, index) => (note.black ? null : index)).filter((i) => i !== null);
        game.sequence.push(whiteIndexes[Math.floor(Math.random() * whiteIndexes.length)]);
    }

    function startGame() {
        getAudio();
        game.sequence = [];
        addRandomNote();
        startButton.textContent = 'Neu starten';
        playSequence();
    }

    function gameOver() {
        game.listening = false;
        const reached = game.sequence.length - 1;
        if (reached > game.best) {
            game.best = reached;
            writeJSON(BEST_KEY, reached);
            bestOutput.textContent = String(reached);
            status.textContent = `Daneben! Aber ${reached} Runden sind deine neue Bestleistung.`;
        } else {
            status.textContent = `Daneben! Du hast ${reached} Runden geschafft.`;
        }
    }

    /** Wird bei jeder gespielten Taste aufgerufen. */
    function handleNote(index) {
        flash(index);
        if (!game.listening) return;

        if (index !== game.sequence[game.step]) {
            gameOver();
            return;
        }
        game.step += 1;
        if (game.step === game.sequence.length) {
            game.listening = false;
            status.textContent = 'Richtig!';
            addRandomNote();
            window.setTimeout(playSequence, 700);
        }
    }

    // Event Delegation: ein Listener für alle 13 Tasten
    keysContainer.addEventListener('pointerdown', (event) => {
        const key = event.target.closest('.piano__key');
        if (!key) return;
        event.preventDefault();
        handleNote(Number(key.dataset.index));
    });

    // Tastatur-Bedienung der fokussierten Taste (Enter/Leertaste löst click aus)
    keysContainer.addEventListener('click', (event) => {
        const key = event.target.closest('.piano__key');
        if (!key || event.detail !== 0) return; // detail 0 = per Tastatur ausgelöst
        handleNote(Number(key.dataset.index));
    });

    // Computertastatur: nur aktiv, wenn der Fokus im Klavierbereich ist
    root.addEventListener('keydown', (event) => {
        if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
        const index = NOTES.findIndex((note) => note.code === event.code);
        if (index === -1) return;
        event.preventDefault();
        handleNote(index);
    });

    startButton.addEventListener('click', startGame);
}
