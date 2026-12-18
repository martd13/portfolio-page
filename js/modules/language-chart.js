/**
 * Donut-Diagramm der Code-Anteile pro Programmiersprache mit Chart.js (Third-Party-Bibliothek, per CDN).
 * Grundlage sind die Bytes pro Sprache aus der GitHub-API (/repos/{owner}/{repo}/languages),
 * dieselbe Zahl, aus der GitHub die Sprachleiste im Repository berechnet.
 * update() wird nach jeder geladenen Seite aufgerufen: Das Diagramm wächst mit.
 */
import { themeColor } from './theme.js?v=20261218a';

/** Segmentfarben aus den Design-Variablen, damit sie auch im Dark Mode passen. */
function palette() {
    return [
        themeColor('--c-espresso'),
        themeColor('--c-blue'),
        themeColor('--c-taupe'),
        themeColor('--c-sand-2'),
        themeColor('--c-blue-2'),
        '#5b4636',
        '#c9bbab',
    ];
}

/**
 * Rechnet Bytes pro Sprache in Prozent um, gleich wie die Sprachleiste auf GitHub.
 * @param {Array<[string, number]>} entries  [[Sprache, Bytes], …]
 * @returns {Array<[string, number]>}        [[Sprache, Prozent], …], absteigend sortiert
 */
export function toShares(entries) {
    const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
    if (!total) return [];
    return entries
        .map(([language, bytes]) => [language, Math.round((bytes / total) * 1000) / 10])
        .sort((a, b) => b[1] - a[1]);
}

/** «54.3 %», Schweizer Zahlenformat */
const formatShare = (value) => `${value.toLocaleString('de-CH', { maximumFractionDigits: 1 })} %`;

export function createLanguageChart(canvas, caption) {
    if (!canvas) return { update() {} };

    // Ist Chart.js nicht geladen (CDN blockiert), zeigen wir die Zahlen als Text
    if (typeof window.Chart === 'undefined') {
        canvas.hidden = true;
        return {
            update(repos) {
                if (!caption) return;
                // repos = [[Sprache, Bytes], …]
                caption.textContent = toShares(repos).map(([lang, share]) => `${lang} ${formatShare(share)}`).join(', ');
            },
        };
    }

    const chart = new window.Chart(canvas, {
        type: 'doughnut',
        data: { labels: [], datasets: [{ data: [], backgroundColor: palette(), borderColor: themeColor('--c-cream'), borderWidth: 3 }] },
        options: {
            cutout: '58%',
            animation: { animateRotate: true, duration: 900 },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: themeColor('--c-espresso'), font: { family: 'Manrope', weight: '600' }, boxWidth: 14, padding: 14 },
                },
                tooltip: {
                    callbacks: { label: (item) => ` ${formatShare(item.raw)}` },
                },
            },
        },
    });

    // Farben neu setzen, wenn der Dark Mode umgeschaltet wird
    document.addEventListener('themechange', () => {
        const dataset = chart.data.datasets[0];
        dataset.backgroundColor = palette();
        dataset.borderColor = themeColor('--c-cream');
        chart.options.plugins.legend.labels.color = themeColor('--c-espresso');
        chart.update();
    });

    return {
        /** @param {Array<[string, number]>} bytesByLanguage  [[Sprache, Bytes], …] über alle geladenen Repos */
        update(bytesByLanguage) {
            const shares = toShares(bytesByLanguage);
            chart.data.labels = shares.map(([language, share]) => `${language} ${formatShare(share)}`);
            chart.data.datasets[0].data = shares.map(([, share]) => share);
            chart.update();
            canvas.setAttribute('aria-label', `Diagramm der Sprachen: ${shares.map(([l, v]) => `${l} ${formatShare(v)}`).join(', ')}`);
        },
    };
}
