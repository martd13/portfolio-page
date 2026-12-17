/**
 * E-Mail-Check: Steckt eine Adresse in bekannten Datenlecks?
 * Daten: XposedOrNot API (frei, ohne API-Key, CORS erlaubt).
 * Have I Been Pwned bietet die gleiche Suche nur mit kostenpflichtigem Key an,
 * und ein Key hätte im öffentlichen Repo nichts zu suchen.
 *
 * Ablauf: Formular prüfen → Cache fragen → fetch() → Zusammenfassung,
 * Diagramm (Chart.js) und Liste mit «Mehr anzeigen» (Pagination im Browser).
 */
import { getCache, setCache, formatTime } from './cache.js?v=20261217c';
import { hashText } from './hash.js?v=20261217c';
import { createYearChart, yearSeries } from './breach-chart.js?v=20261217c';

const API = 'https://api.xposedornot.com/v1/breach-analytics';
const TTL_MS = 60 * 60 * 1000; // 1 Stunde
const PAGE_SIZE = 6;
const EXAMPLE_EMAIL = 'test@example.com';
// Bewusst einfach: etwas@etwas.tld. Die genaue Prüfung macht der Dienst.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

class RateLimitError extends Error {}

const compact = new Intl.NumberFormat('de-CH', { notation: 'compact', maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat('de-CH');

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/** Nimmt aus der grossen API-Antwort nur, was die Seite braucht (spart Platz im Cache). */
function simplify(json) {
    const details = json && json.ExposedBreaches && json.ExposedBreaches.breaches_details;
    if (!Array.isArray(details)) return { breaches: [], years: [] };

    const breaches = details.map((item) => ({
        name: item.breach,
        domain: item.domain || '',
        industry: item.industry || '',
        year: item.xposed_date || '',
        records: Number(item.xposed_records) || 0,
        data: String(item.xposed_data || '').split(';').map((s) => s.trim()).filter(Boolean),
        details: item.details || '',
    }));
    const yearwise = json.BreachMetrics && json.BreachMetrics.yearwise_details && json.BreachMetrics.yearwise_details[0];
    return { breaches, years: yearSeries(yearwise) };
}

/**
 * Lädt die Lecks einer Adresse. Der Cache-Schlüssel ist ein SHA-256-Hash,
 * so steht die E-Mail-Adresse selbst nie im localStorage.
 */
async function loadBreaches(email) {
    const key = `breaches:${await hashText(email, 'SHA-256')}`;
    const cached = getCache(key, TTL_MS);
    if (cached && cached.fresh) return { ...cached.data, source: 'cache', savedAt: cached.savedAt };

    const response = await fetch(`${API}?email=${encodeURIComponent(email)}`);
    if (response.status === 429) throw new RateLimitError('Zu viele Anfragen');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const data = simplify(await response.json());
    setCache(key, data);
    return { ...data, source: 'live', savedAt: Date.now() };
}

function createBreachItem(breach) {
    const item = el('li', 'breach');

    const head = el('div', 'breach__head');
    head.append(el('h3', 'breach__name', breach.name));
    if (breach.year) head.append(el('span', 'breach__year', breach.year));
    item.append(head);

    const meta = [breach.domain, breach.industry, breach.records ? `${compact.format(breach.records)} Datensätze` : '']
        .filter(Boolean)
        .join(' · ');
    if (meta) item.append(el('p', 'breach__meta', meta));

    if (breach.data.length) {
        const tags = el('ul', 'tag-list breach__data');
        tags.setAttribute('role', 'list');
        tags.setAttribute('aria-label', 'Betroffene Daten');
        breach.data.slice(0, 4).forEach((entry) => tags.append(el('li', 'tag', entry)));
        if (breach.data.length > 4) tags.append(el('li', 'tag', `+${breach.data.length - 4}`));
        item.append(tags);
    }

    if (breach.details) {
        const more = el('details', 'breach__details');
        more.append(el('summary', '', 'Was ist passiert? (Englisch)'), el('p', '', breach.details));
        item.append(more);
    }
    return item;
}

function sourceText(result) {
    return result.source === 'cache'
        ? `Aus dem Cache (Stand ${formatTime(result.savedAt)}), gilt eine Stunde.`
        : `Live von XposedOrNot geladen um ${formatTime(result.savedAt)}.`;
}

export function initBreachCheck() {
    const root = document.querySelector('[data-breach]');
    if (!root) return;

    const form = root.querySelector('[data-breach-form]');
    const input = root.querySelector('[data-breach-email]');
    const error = root.querySelector('[data-breach-error]');
    const submit = root.querySelector('[data-breach-submit]');
    const example = root.querySelector('[data-breach-example]');
    const status = root.querySelector('[data-breach-status]');
    const result = root.querySelector('[data-breach-result]');
    const summary = root.querySelector('[data-breach-summary]');
    const list = root.querySelector('[data-breach-list]');
    const more = root.querySelector('[data-breach-more]');
    const source = root.querySelector('[data-breach-source]');
    let chart = null; // erst erstellen, wenn es etwas zu zeigen gibt (Canvas muss sichtbar sein)

    let breaches = [];
    let shown = 0;

    function setError(message) {
        error.textContent = message;
        input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    /** Pagination im Browser: zeigt die nächsten PAGE_SIZE Einträge. */
    function showNextPage() {
        breaches.slice(shown, shown + PAGE_SIZE).forEach((breach) => list.append(createBreachItem(breach)));
        shown = Math.min(shown + PAGE_SIZE, breaches.length);
        more.hidden = shown >= breaches.length;
        more.textContent = `Weitere anzeigen (${shown} von ${breaches.length})`;
    }

    function renderSummary(data) {
        summary.replaceChildren();
        const count = data.breaches.length;

        if (count === 0) {
            summary.append(
                el('p', 'breach-summary__headline', 'Keine bekannten Lecks gefunden.'),
                el('p', 'breach-summary__advice', 'Das ist gut, heisst aber nur: in den bekannten Lecks nicht enthalten. Ein eigenes Passwort pro Dienst und Zwei-Faktor-Login bleiben sinnvoll.'),
            );
            return;
        }

        const records = data.breaches.reduce((sum, breach) => sum + breach.records, 0);
        const stats = el('dl', 'breach-summary__stats');
        [
            ['Lecks', whole.format(count)],
            ['Datensätze darin', compact.format(records)],
            ['Neuestes', data.breaches[0].name],
        ].forEach(([label, value]) => {
            const box = el('div', 'breach-summary__stat');
            box.append(el('dt', '', label), el('dd', '', value));
            stats.append(box);
        });

        summary.append(
            el('p', 'breach-summary__headline', `Gefunden in ${whole.format(count)} Datenleck${count === 1 ? '' : 's'}.`),
            stats,
            el('p', 'breach-summary__advice', 'Was jetzt? Passwörter bei den betroffenen Diensten ändern, nirgends dasselbe Passwort nutzen und wo möglich Zwei-Faktor-Login einschalten.'),
        );
    }

    function render(data) {
        breaches = data.breaches;
        shown = 0;
        list.replaceChildren();
        renderSummary(data);

        const hasChart = data.years.length > 0;
        root.querySelector('[data-breach-chart-wrap]').hidden = !hasChart;
        result.hidden = false;
        if (hasChart) {
            if (!chart) chart = createYearChart(root.querySelector('[data-breach-chart]'), root.querySelector('[data-breach-caption]'));
            chart.update(data.years);
        }

        if (breaches.length) showNextPage();
        else more.hidden = true;
        source.textContent = sourceText(data);
    }

    async function check(email) {
        submit.disabled = true;
        status.textContent = 'Wird geprüft …';
        result.setAttribute('aria-busy', 'true');

        try {
            const data = await loadBreaches(email);
            render(data);
            status.textContent = data.breaches.length
                ? `${data.breaches.length} Lecks gefunden.`
                : 'Keine bekannten Lecks gefunden.';
        } catch (err) {
            console.error('Leck-Check fehlgeschlagen:', err);
            result.hidden = true;
            status.textContent = err instanceof RateLimitError
                ? 'Zu viele Anfragen in kurzer Zeit. Warte eine Minute und versuch es nochmals.'
                : 'Der Dienst ist gerade nicht erreichbar. Versuch es später nochmals.';
        } finally {
            submit.disabled = false;
            result.removeAttribute('aria-busy');
        }
    }

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const email = input.value.trim().toLowerCase();
        if (!email) {
            setError('Bitte gib eine E-Mail-Adresse ein.');
            input.focus();
            return;
        }
        if (!EMAIL_PATTERN.test(email)) {
            setError('Das sieht nicht nach einer E-Mail-Adresse aus.');
            input.focus();
            return;
        }
        setError('');
        check(email);
    });

    // Fehler verschwindet, sobald man tippt
    input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true') setError('');
    });

    example.addEventListener('click', () => {
        input.value = EXAMPLE_EMAIL;
        form.requestSubmit();
    });

    more.addEventListener('click', showNextPage);
}
