/**
 * Donut-Diagramm der Programmiersprachen mit Chart.js (Third-Party-Bibliothek, per CDN).
 * update() wird nach jeder geladenen Seite aufgerufen: Das Diagramm wächst mit.
 */
const COLORS = ['#ffc928', '#4e6fd8', '#ffffff', '#e2483a', '#9fb3f2', '#2f8f57', '#b9c4e6'];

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
        data: { labels: [], datasets: [{ data: [], backgroundColor: COLORS, borderColor: '#0e1b3d', borderWidth: 3 }] },
        options: {
            cutout: '58%',
            animation: { animateRotate: true, duration: 900 },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#ffffff', font: { family: 'Archivo', weight: '600' }, boxWidth: 14, padding: 14 },
                },
                tooltip: {
                    callbacks: { label: (item) => ` ${item.label}: ${item.raw} Repo${item.raw === 1 ? '' : 's'}` },
                },
            },
        },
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
