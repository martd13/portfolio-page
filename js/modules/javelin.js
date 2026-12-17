/**
 * Verbindet das Speerwurf-Spiel mit der Seite:
 * Steuerung (Maus, Touch, Tastatur), Live-Wind, Statistik, Verlaufsdiagramm
 * (Chart.js) und die lokale Bestenliste mit Formularvalidierung.
 */
import { createJavelinGame } from './javelin-game.js?v=20261217d';
import {
    fetchThunWeather, windAlongThrow, windAcrossThrow, describeWind, compassName, formatSpeed,
} from './weather.js?v=20261217d';
import { readJSON, writeJSON } from './storage.js?v=20261217d';
import { showToast } from './toast.js?v=20261217d';
import { themeColor } from './theme.js?v=20261217d';
import { t } from './i18n.js?v=20261217d';

const KEYS = {
    attempts: 'javelin:attempts',
    best: 'javelin:best',
    board: 'javelin:board',
};
const MAX_ATTEMPTS = 15;
const BOARD_SIZE = 5;
const NAME_PATTERN = /^[\p{L}][\p{L} .'-]{1,19}$/u; // 2–20 Zeichen, beginnt mit Buchstabe

const BUTTON_LABELS = {
    ready: 'Gedrückt halten',
    run: 'Loslassen vor der Linie!',
    aim: 'Jetzt werfen!',
    fly: 'Flieg …',
    done: 'Nochmal',
};

const metersFormat = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatMeters = (value) => `${metersFormat.format(value)} m`;

/* ---------- Steuerung ---------- */

/** Pointer Events decken Maus, Touch und Stift mit einem Code ab. */
function bindPointer(element, game) {
    element.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        element.setPointerCapture(event.pointerId); // Loslassen kommt auch ausserhalb an
        game.press();
    });
    element.addEventListener('pointerup', () => game.release());
    element.addEventListener('pointercancel', () => game.release());
    element.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** Leertaste und Enter. Wiederholte keydown-Events beim Halten werden ignoriert. */
function bindKeyboard(elements, game) {
    const isActionKey = (event) => event.code === 'Space' || event.key === 'Enter';
    elements.forEach((element) => {
        element.addEventListener('keydown', (event) => {
            if (!isActionKey(event)) return;
            event.preventDefault(); // verhindert Scrollen und den Button-Klick
            if (!event.repeat) game.press();
        });
        element.addEventListener('keyup', (event) => {
            if (!isActionKey(event)) return;
            event.preventDefault();
            game.release();
        });
    });
}

/* ---------- Diagramm ---------- */

function createAttemptChart(canvas) {
    if (!canvas || typeof window.Chart === 'undefined') {
        if (canvas) canvas.closest('figure').hidden = true;
        return { update() {} };
    }

    const chart = new window.Chart(canvas, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Weite',
                data: [],
                borderColor: themeColor('--c-espresso'),
                backgroundColor: themeColor('--c-blue'),
                pointBorderColor: themeColor('--c-espresso'),
                pointRadius: 5,
                pointHoverRadius: 7,
                tension: 0.25,
                spanGaps: false,
            }],
        },
        options: {
            maintainAspectRatio: false,
            scales: {
                x: { ticks: { color: themeColor('--c-taupe-ink') }, grid: { color: themeColor('--c-line') }, title: { display: true, text: t('Versuch'), color: themeColor('--c-taupe-ink') } },
                y: { beginAtZero: true, suggestedMax: 60, ticks: { color: themeColor('--c-taupe-ink') }, grid: { color: themeColor('--c-line') }, title: { display: true, text: t('Meter'), color: themeColor('--c-taupe-ink') } },
            },
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: (item) => (item.raw === null ? ` ${t('übergetreten')}` : ` ${formatMeters(item.raw)}`) } },
            },
        },
    });

    // Achsentitel in der gewählten Sprache
    document.addEventListener('languagechange', () => {
        chart.options.scales.x.title.text = t('Versuch');
        chart.options.scales.y.title.text = t('Meter');
        chart.update();
    });

    // Achsen und Linie an den Dark Mode anpassen
    document.addEventListener('themechange', () => {
        const dataset = chart.data.datasets[0];
        dataset.borderColor = themeColor('--c-espresso');
        dataset.pointBorderColor = themeColor('--c-espresso');
        dataset.backgroundColor = themeColor('--c-blue');
        ['x', 'y'].forEach((axis) => {
            const scale = chart.options.scales[axis];
            scale.ticks.color = themeColor('--c-taupe-ink');
            scale.title.color = themeColor('--c-taupe-ink');
            scale.grid.color = themeColor('--c-line');
        });
        chart.update();
    });

    return {
        update(attempts) {
            chart.data.labels = attempts.map((_, index) => index + 1);
            chart.data.datasets[0].data = attempts.map((attempt) => (attempt.foul ? null : attempt.distance));
            chart.update();
        },
    };
}

/* ---------- Bestenliste ---------- */

/** Prüft den Namen und gibt eine Fehlermeldung zurück (oder '' wenn gültig). */
export function validateName(value, hasBest) {
    const name = value.trim();
    if (!hasBest) return 'Wirf zuerst einen gültigen Versuch, dann kannst du dich eintragen.';
    if (name.length === 0) return 'Bitte gib einen Namen ein.';
    if (name.length < 2) return 'Der Name braucht mindestens 2 Zeichen.';
    if (!NAME_PATTERN.test(name)) return 'Bitte nur Buchstaben, Leerzeichen, Punkt, Bindestrich oder Apostroph.';
    return '';
}

function renderBoard(list, board) {
    if (board.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'leaderboard__empty';
        empty.textContent = 'Noch leer. Sei die erste Person auf der Liste.';
        list.replaceChildren(empty);
        return;
    }
    const items = board.map((entry) => {
        const item = document.createElement('li');
        item.className = 'leaderboard__item';
        const name = document.createElement('span');
        name.className = 'leaderboard__name';
        name.textContent = entry.name;
        const distance = document.createElement('span');
        distance.className = 'leaderboard__distance';
        distance.textContent = formatMeters(entry.distance);
        item.append(name, distance);
        return item;
    });
    list.replaceChildren(...items);
}

function initLeaderboard(form, list, getBest) {
    const input = form.querySelector('[data-leaderboard-name]');
    const error = form.querySelector('[data-leaderboard-error]');
    let board = readJSON(KEYS.board, []);
    renderBoard(list, board);

    function showError(message) {
        error.textContent = message;
        input.setAttribute('aria-invalid', String(Boolean(message)));
    }

    // Nach einem Fehler sofort neu prüfen, sobald getippt wird
    input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true') showError(validateName(input.value, getBest() !== null));
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const best = getBest();
        const message = validateName(input.value, best !== null);
        showError(message);
        if (message) {
            input.focus();
            return;
        }

        board = [...board, { name: input.value.trim(), distance: best, date: Date.now() }]
            .sort((a, b) => b.distance - a.distance)
            .slice(0, BOARD_SIZE);
        writeJSON(KEYS.board, board);
        renderBoard(list, board);
        form.reset();
        showToast('Eingetragen. Gut geworfen!');
    });
}

/* ---------- Wind-Kompass ---------- */

/**
 * Zeigt den Wind im Kompass. Die Messung sagt, WOHER der Wind kommt.
 * Der Pfeil zeigt, WOHIN er bläst, darum + 180°. Gedreht wird per SVG-Attribut
 * transform="rotate(Winkel Mitte-x Mitte-y)", so braucht es kein Inline-CSS.
 */
function renderWind(ui, weather, along) {
    const { speed, direction, temperature } = weather;
    const calm = speed < 0.2;
    const towards = (direction + 180) % 360;

    // SVG-Elemente kennen die Eigenschaft .hidden nicht, darum das Attribut setzen
    ui.arrow.toggleAttribute('hidden', calm);
    ui.calm.toggleAttribute('hidden', !calm);
    ui.arrow.setAttribute('transform', `rotate(${towards} 50 50)`);

    const from = compassName(direction);
    ui.text.textContent = calm
        ? `Thun jetzt: ${Math.round(temperature)} °C, praktisch windstill`
        : `Thun jetzt: ${Math.round(temperature)} °C, Wind ${formatSpeed(speed)} m/s aus ${from} (${Math.round(direction)}°)`;

    const across = windAcrossThrow(speed, direction);
    const side = Math.abs(across) < 0.2 ? '' : `, Seitenwind von ${across > 0 ? 'links' : 'rechts'} ${formatSpeed(across)} m/s`;
    ui.detail.textContent = calm
        ? 'Geworfen wird nach Norden, wie im Stadion Lachen in Thun.'
        : `Wurf nach Norden: ${describeWind(along)}${side}. Ins Spiel fliesst der Anteil in Wurfrichtung.`;

    ui.compass.setAttribute('aria-label', calm
        ? 'Kompass: kein Wind'
        : `Kompass: Wind bläst Richtung ${compassName(towards)}, Wurfrichtung ist Norden`);
}

/* ---------- Initialisierung ---------- */

export function initJavelin() {
    const root = document.querySelector('[data-javelin]');
    if (!root) return;

    const canvas = root.querySelector('[data-javelin-canvas]');
    const button = root.querySelector('[data-javelin-button]');
    const windText = root.querySelector('[data-wind]');
    const windUi = {
        text: windText,
        detail: root.querySelector('[data-wind-detail]'),
        compass: root.querySelector('[data-wind-compass]'),
        arrow: root.querySelector('[data-wind-arrow]'),
        calm: root.querySelector('[data-wind-calm]'),
    };
    const message = root.querySelector('[data-javelin-message]');
    const stats = {
        last: root.querySelector('[data-stat-last]'),
        best: root.querySelector('[data-stat-best]'),
        count: root.querySelector('[data-stat-count]'),
    };

    let attempts = readJSON(KEYS.attempts, []);
    let best = readJSON(KEYS.best, null);
    const chart = createAttemptChart(root.querySelector('[data-attempt-chart]'));

    function renderStats() {
        const last = attempts[attempts.length - 1];
        stats.last.textContent = last ? (last.foul ? 'X' : formatMeters(last.distance)) : '–';
        stats.best.textContent = best !== null ? formatMeters(best) : '–';
        stats.count.textContent = String(attempts.length);
        chart.update(attempts);
    }

    function handleResult(result) {
        attempts = [...attempts, result].slice(-MAX_ATTEMPTS);
        writeJSON(KEYS.attempts, attempts);

        if (result.foul) {
            message.textContent = 'Übergetreten. Lass früher los, die weisse Linie ist die Grenze.';
        } else {
            const isRecord = best === null || result.distance > best;
            message.textContent = `${formatMeters(result.distance)} bei ${result.angle}°. ${isRecord ? 'Neue Bestweite!' : ''}`.trim();
            if (isRecord) {
                best = result.distance;
                writeJSON(KEYS.best, best);
                game.setPersonalBest(best);
                if (attempts.length > 1) showToast(`Neue Bestweite: ${formatMeters(best)}`);
            }
            if (result.distance > 98.48) showToast('Weltrekord! Jan Železný muss sich warm anziehen.');
        }
        renderStats();
    }

    const game = createJavelinGame(canvas, {
        onPhaseChange(phase) {
            button.textContent = BUTTON_LABELS[phase];
            root.dataset.phase = phase;
            if (phase === 'run') message.textContent = '';
        },
        onResult: handleResult,
    });

    game.setPersonalBest(best);
    bindPointer(button, game);
    bindPointer(canvas, game);
    bindKeyboard([button, canvas], game);
    initLeaderboard(root.querySelector('[data-leaderboard-form]'), root.querySelector('[data-leaderboard-list]'), () => best);
    renderStats();

    // Live-Wind laden, an die Physik übergeben und im Kompass anzeigen
    fetchThunWeather().then((weather) => {
        if (!weather) {
            windText.textContent = 'Windmessung nicht erreichbar, das Spiel rechnet mit Windstille.';
            game.setWind(0);
            return;
        }
        const along = windAlongThrow(weather.speed, weather.direction);
        game.setWind(along);
        renderWind(windUi, weather, along);
    });
}
