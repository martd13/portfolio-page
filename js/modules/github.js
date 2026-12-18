/**
 * GitHub REST API: lädt meine öffentlichen Repositories seitenweise.
 *
 * - Pagination: per_page + page, ob es weitergeht, steht im Link-Header (rel="next").
 * - Cache mit TTL: jede Seite wird 30 Minuten in localStorage gehalten.
 * - Bedingte Anfrage: Ist der Cache abgelaufen, schicken wir den gespeicherten ETag mit
 *   (If-None-Match). Hat sich nichts geändert, antwortet GitHub mit 304 und das zählt
 *   nicht gegen das Rate Limit (60 Anfragen pro Stunde ohne Login).
 * - Rate Limit: Bei 403/429 mit X-RateLimit-Remaining = 0 zeigen wir, wann es wieder geht,
 *   und nutzen wenn möglich den alten Cache.
 * - Sprachen: Pro Repo laden wir /languages (Bytes pro Sprache), ebenfalls mit Cache und ETag.
 *   Daraus entsteht das Diagramm, mit denselben Anteilen wie die Sprachleiste auf GitHub.
 */
import { getCache, setCache, formatTime } from './cache.js?v=20261218a';
import { createLanguageChart } from './language-chart.js?v=20261218a';

const USER = 'martd13';
const PER_PAGE = 5;
const TTL_MS = 30 * 60 * 1000;
const API = 'https://api.github.com';

class RateLimitError extends Error {
    constructor(resetAt) {
        super('GitHub Rate Limit erreicht');
        this.resetAt = resetAt;
    }
}

/** Reduziert ein Repo-Objekt der API auf die Felder, die wir anzeigen. */
function toRepo(raw) {
    return {
        name: raw.name,
        url: raw.html_url,
        description: raw.description,
        language: raw.language,
        pushedAt: raw.pushed_at,
        fork: raw.fork,
    };
}

/** Ein Link-Header sieht so aus: <https://…&page=2>; rel="next", <…>; rel="last" */
function hasNextPage(linkHeader) {
    return Boolean(linkHeader && linkHeader.includes('rel="next"'));
}

/** Lädt eine Seite, nutzt Cache und ETag. Gibt { repos, hasNext, source, savedAt } zurück. */
async function loadPage(page) {
    const key = `github:${USER}:p${page}:n${PER_PAGE}`;
    const cached = getCache(key, TTL_MS);

    if (cached && cached.fresh) {
        return { ...cached.data, source: 'cache', savedAt: cached.savedAt };
    }

    const url = `${API}/users/${USER}/repos?sort=pushed&per_page=${PER_PAGE}&page=${page}`;
    const headers = { Accept: 'application/vnd.github+json' };
    if (cached && cached.etag) headers['If-None-Match'] = cached.etag;

    let response;
    try {
        response = await fetch(url, { headers });
    } catch (networkError) {
        // Offline oder blockiert: lieber alte Daten zeigen als gar keine
        if (cached) return { ...cached.data, source: 'stale', savedAt: cached.savedAt };
        throw networkError;
    }

    if (response.status === 304 && cached) {
        setCache(key, cached.data, cached.etag); // Zeitstempel erneuern
        return { ...cached.data, source: 'revalidated', savedAt: Date.now() };
    }

    if ((response.status === 403 || response.status === 429)
        && response.headers.get('X-RateLimit-Remaining') === '0') {
        if (cached) return { ...cached.data, source: 'stale', savedAt: cached.savedAt };
        const reset = Number(response.headers.get('X-RateLimit-Reset')) * 1000;
        throw new RateLimitError(reset || Date.now() + 60 * 60 * 1000);
    }

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const json = await response.json();
    const data = {
        repos: Array.isArray(json) ? json.map(toRepo) : [],
        hasNext: hasNextPage(response.headers.get('Link')),
    };
    setCache(key, data, response.headers.get('ETag') || undefined);
    return { ...data, source: 'live', savedAt: Date.now() };
}

/**
 * Lädt die Bytes pro Sprache eines Repositories, z. B. { JavaScript: 51234, HTML: 22000 }.
 * Gleiche Strategie wie bei den Repos: Cache mit TTL, ETag, bei Fehlern alter Cache.
 * Klappt gar nichts, gibt es ein leeres Objekt: Das Diagramm zeigt dann einfach weniger.
 */
async function loadLanguages(repo) {
    const key = `github:${USER}:lang:${repo.name}`;
    const cached = getCache(key, TTL_MS);
    if (cached && cached.fresh) return cached.data;

    const headers = { Accept: 'application/vnd.github+json' };
    if (cached && cached.etag) headers['If-None-Match'] = cached.etag;

    try {
        const response = await fetch(`${API}/repos/${USER}/${encodeURIComponent(repo.name)}/languages`, { headers });
        if (response.status === 304 && cached) {
            setCache(key, cached.data, cached.etag);
            return cached.data;
        }
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        setCache(key, data, response.headers.get('ETag') || undefined);
        return data;
    } catch (error) {
        console.warn(`Sprachen von ${repo.name} nicht geladen:`, error);
        return cached ? cached.data : {};
    }
}

/** Zählt die Bytes aller Repos pro Sprache zusammen: [[Sprache, Bytes], …] */
function sumLanguages(perRepo) {
    const totals = {};
    perRepo.forEach((languages) => {
        Object.entries(languages).forEach(([language, bytes]) => {
            totals[language] = (totals[language] || 0) + bytes;
        });
    });
    return Object.entries(totals);
}

/** Erstellt einen Listeneintrag für ein Repository. */
function createRepoItem(repo) {
    const item = document.createElement('li');
    item.className = 'repo';

    const name = document.createElement('p');
    name.className = 'repo__name';
    const link = document.createElement('a');
    link.href = repo.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = repo.fork ? `${repo.name} (Fork)` : repo.name;
    name.append(link);

    const lang = document.createElement('span');
    lang.className = 'repo__lang';
    lang.textContent = repo.language || 'ohne Sprache';

    const desc = document.createElement('p');
    desc.className = 'repo__desc';
    desc.textContent = repo.description || 'Keine Beschreibung.';

    const date = document.createElement('p');
    date.className = 'repo__date';
    const pushed = new Date(repo.pushedAt);
    date.textContent = `Zuletzt aktualisiert am ${pushed.toLocaleDateString('de-CH')}`;

    item.append(name, lang, desc, date);
    return item;
}

/** Text für die Meta-Zeile: woher kommen die Daten? */
function describeSource(source, savedAt) {
    const time = formatTime(savedAt);
    switch (source) {
        case 'cache': return `Aus dem Cache (Stand ${time}), wird nach 30 Minuten neu geladen.`;
        case 'revalidated': return `Bei GitHub geprüft: unverändert (${time}).`;
        case 'stale': return `GitHub nicht erreichbar, ältere Daten von ${time}.`;
        default: return `Live von GitHub geladen um ${time}.`;
    }
}

export function initGithub() {
    const root = document.querySelector('[data-github]');
    if (!root) return;

    const list = root.querySelector('[data-github-list]');
    const meta = root.querySelector('[data-github-meta]');
    const more = root.querySelector('[data-github-more]');
    const chart = createLanguageChart(root.querySelector('[data-github-chart]'), root.querySelector('[data-github-caption]'));

    const loaded = [];
    const languagesPerRepo = [];
    let page = 1;

    async function loadNext() {
        more.disabled = true;
        list.setAttribute('aria-busy', 'true');
        meta.textContent = page === 1 ? 'Repositories werden geladen …' : 'Weitere Repositories werden geladen …';

        try {
            const result = await loadPage(page);

            if (page === 1 && result.repos.length === 0) {
                meta.textContent = 'Noch keine öffentlichen Repositories.';
                return;
            }

            result.repos.forEach((repo) => list.append(createRepoItem(repo)));
            loaded.push(...result.repos);
            languagesPerRepo.push(...await Promise.all(result.repos.map(loadLanguages)));
            chart.update(sumLanguages(languagesPerRepo));

            meta.textContent = `${loaded.length} Repositories von github.com/${USER}. ${describeSource(result.source, result.savedAt)}`;
            more.hidden = !result.hasNext;
            page += 1;
        } catch (error) {
            console.error('GitHub konnte nicht geladen werden:', error);
            meta.textContent = error instanceof RateLimitError
                ? `GitHub-Limit erreicht. Ab ${formatTime(error.resetAt)} Uhr klappt es wieder.`
                : 'GitHub ist gerade nicht erreichbar. Versuch es später nochmals.';
        } finally {
            more.disabled = false;
            list.removeAttribute('aria-busy');
        }
    }

    more.addEventListener('click', loadNext);

    // Erst laden, wenn die Section in die Nähe kommt: spart Anfragen (Lazy Loading)
    if ('IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                observer.disconnect();
                loadNext();
            }
        }, { rootMargin: '400px 0px' });
        observer.observe(root);
    } else {
        loadNext();
    }
}
