/**
 * Donut-Diagramm der Programmiersprachen mit Chart.js (Third-Party-Bibliothek, per CDN).
 * update() wird nach jeder geladenen Seite aufgerufen: Das Diagramm wächst mit.
 */
import { themeColor } from './theme.js?v=20261214c';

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

/** Zählt, wie viele Repositories welche Sprache haben. */
export function countLanguages(repos) {
    const counts = {};
    repos.forEach((repo) => {
        const language = repo.language || 'Andere';
        counts[language] = (counts[language] || 0) + 1;
    });
    // nach Häufigkeit sortiert
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

export function createLanguageChart(canvas, caption) {
    if (!canvas) return { update() {} };

    // Ist Chart.js nicht geladen (CDN blockiert), zeigen wir die Zahlen als Text
    if (typeof window.Chart === 'undefined') {
        canvas.hidden = true;
        return {
            update(repos) {
                if (!caption) return;
                caption.textContent = countLanguages(repos).map(([lang, n]) => `${lang}: ${n}`).join(', ');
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
                    callbacks: { label: (item) => ` ${item.label}: ${item.raw} Repo${item.raw === 1 ? '' : 's'}` },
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
        update(repos) {
            const entries = countLanguages(repos);
            chart.data.labels = entries.map(([language]) => language);
            chart.data.datasets[0].data = entries.map(([, count]) => count);
            chart.update();
            canvas.setAttribute('aria-label', `Diagramm der Sprachen: ${entries.map(([l, n]) => `${l} ${n}`).join(', ')}`);
        },
    };
}
