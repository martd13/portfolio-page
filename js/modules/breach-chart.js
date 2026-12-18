/**
 * Balkendiagramm «Datenlecks pro Jahr» mit Chart.js (Third-Party-Bibliothek, per CDN).
 * Gleiches Muster wie das Sprachen-Diagramm: Farben aus den CSS-Variablen,
 * Text als Ersatz, wenn Chart.js nicht geladen werden konnte.
 */
import { themeColor } from './theme.js?v=20261218a';
import { t } from './i18n.js?v=20261218a';

/** Macht aus { y2019: 3, y2020: 5 } eine sortierte Liste ab dem ersten Jahr mit Treffern. */
export function yearSeries(yearwise) {
    const entries = Object.entries(yearwise || {})
        .map(([key, count]) => [Number(key.replace('y', '')), Number(count) || 0])
        .filter(([year]) => Number.isFinite(year))
        .sort((a, b) => a[0] - b[0]);
    const first = entries.findIndex(([, count]) => count > 0);
    return first === -1 ? [] : entries.slice(first);
}

function describe(series) {
    return series.filter(([, n]) => n > 0).map(([year, n]) => `${year}: ${n}`).join(', ');
}

export function createYearChart(canvas, caption) {
    if (!canvas) return { update() {} };

    if (typeof window.Chart === 'undefined') {
        canvas.hidden = true;
        return {
            update(series) {
                if (caption) caption.textContent = `Lecks pro Jahr: ${describe(series)}`;
            },
        };
    }

    const chart = new window.Chart(canvas, {
        type: 'bar',
        data: { labels: [], datasets: [{ data: [], backgroundColor: themeColor('--c-blue'), borderRadius: 6, maxBarThickness: 28 }] },
        options: {
            maintainAspectRatio: false,
            animation: { duration: 700 },
            scales: {
                x: { grid: { display: false }, ticks: { color: themeColor('--c-taupe-ink') } },
                y: { beginAtZero: true, ticks: { precision: 0, color: themeColor('--c-taupe-ink') }, grid: { color: themeColor('--c-line') } },
            },
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: (item) => ` ${t(item.raw === 1 ? '{n} Leck' : '{n} Lecks', { n: item.raw })}` } },
            },
        },
    });

    // Dark Mode: Farben neu aus den Variablen lesen
    document.addEventListener('themechange', () => {
        chart.data.datasets[0].backgroundColor = themeColor('--c-blue');
        chart.options.scales.x.ticks.color = themeColor('--c-taupe-ink');
        chart.options.scales.y.ticks.color = themeColor('--c-taupe-ink');
        chart.options.scales.y.grid.color = themeColor('--c-line');
        chart.update();
    });

    return {
        update(series) {
            chart.data.labels = series.map(([year]) => String(year));
            chart.data.datasets[0].data = series.map(([, count]) => count);
            chart.update();
            canvas.setAttribute('aria-label', `Balkendiagramm, Datenlecks pro Jahr: ${describe(series)}`);
        },
    };
}
