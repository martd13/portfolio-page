/**
 * Projekte: lädt data/projects.json, rendert die Liste und filtert sie
 * nach Bereich (Chips) und Suchbegriff (Volltext).
 *
 * Datenfluss: state (Bereich + Suche) → filterProjects() → renderList().
 * Jede Eingabe ändert nur den state und rendert neu (einfache Datenbindung).
 */
import { observeReveal } from './reveal.js?v=20261217b';

const DATA_URL = 'data/projects.json';
const ALL = 'Alle';

const state = {
    projects: [],
    area: ALL,
    query: '',
};

/** Holt die Projektdaten. fetch wirft bei HTTP 404 keinen Fehler, darum response.ok prüfen. */
async function fetchProjects() {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
}

/** Hilfsfunktion: Element mit Klasse und Text (textContent statt innerHTML, Schutz vor XSS). */
function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

/** Text, in dem gesucht wird: Titel, Modul, Auszeichnung, Zusammenfassung, Tags und Ergebnisse. */
function searchableText(project) {
    const award = project.award ? `${project.award.rank} ${project.award.context}` : '';
    return [project.title, project.module, project.role || '', award, project.summary, ...project.tags, ...project.deliverables]
        .join(' ')
        .toLowerCase();
}

/** Reine Funktion: gibt die passenden Projekte zurück, ändert nichts. */
export function filterProjects(projects, area, query) {
    const needle = query.trim().toLowerCase();
    return projects.filter((project) => {
        const areaMatches = area === ALL || project.area === area;
        const queryMatches = needle === '' || searchableText(project).includes(needle);
        return areaMatches && queryMatches;
    });
}

function createImage(project) {
    const figure = el('figure', 'project__media');
    const image = document.createElement('img');
    image.className = 'project__image';
    image.src = project.image;
    image.alt = project.imageAlt || '';
    image.loading = 'lazy';
    image.decoding = 'async';

    if (!project.scrollable) {
        image.width = 1600;
        image.height = 1000;
        figure.append(image);
        return figure;
    }

    /*
     * Scrollbare Vorschau: ein ganzer Seiten-Screenshot in einem Fenster mit
     * fester Höhe. Man kann darin scrollen, aber nichts anklicken, weil es ein Bild ist.
     * tabindex="0" macht den Bereich auch per Tastatur (Pfeiltasten) scrollbar.
     */
    figure.classList.add('project__media--scroll');
    const scroller = el('div', 'project__scroller');
    scroller.tabIndex = 0;
    scroller.setAttribute('role', 'region');
    scroller.setAttribute('aria-label', `Startseite von ${project.title}, zum Ansehen scrollen`);
    scroller.append(image);
    figure.append(scroller, el('figcaption', 'project__scroll-hint', 'Scrollen zum Ansehen'));
    return figure;
}

/**
 * Klickbarer Figma-Prototyp im Handy-Rahmen. Das iframe lädt erst, wenn es
 * in die Nähe des Bildschirms kommt (loading="lazy"), sonst wäre die Seite träge.
 */
function createEmbed(project) {
    const wrap = el('div', 'project__embed');
    wrap.id = 'prototyp';
    const phone = el('div', 'phone-frame');
    const frame = document.createElement('iframe');
    frame.className = 'project__embed-frame';
    frame.src = project.embed.url;
    frame.title = project.embed.title;
    frame.loading = 'lazy';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'no-referrer-when-downgrade';

    const screen = el('div', 'phone-frame__screen');
    const island = el('span', 'phone-frame__island');
    island.setAttribute('aria-hidden', 'true');
    screen.append(island, frame);
    phone.append(screen);

    const note = el('p', 'project__embed-note', 'Klick dich durch die App: Buttons und Karten im Prototyp reagieren wie in der echten App.');

    wrap.append(phone, note);
    return wrap;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Auszeichnung, z. B. «1. Platz von 14 Gruppen im Modul». Das Pokal-Icon ist ein
 * SVG, das per createElementNS gebaut wird (SVG braucht den eigenen Namespace).
 */
function createAward(award) {
    const badge = el('p', 'project__award');
    const icon = document.createElementNS(SVG_NS, 'svg');
    icon.setAttribute('class', 'project__award-icon');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('aria-hidden', 'true');
    icon.setAttribute('focusable', 'false');
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', 'M7 4h10v4a5 5 0 0 1-10 0V4ZM7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 13v4M8.5 20h7M10 17h4');
    icon.append(path);
    badge.append(icon, el('strong', 'project__award-rank', award.rank), ` ${award.context}`);
    return badge;
}

function createProject(project) {
    const article = el('article', 'project');
    if (project.featured) article.classList.add('project--featured');
    if (project.scrollable) article.classList.add('project--wide');

    const body = el('div', 'project__body');
    const tags = el('ul', 'tag-list');
    tags.setAttribute('role', 'list');
    tags.setAttribute('aria-label', 'Themen und Technologien');
    project.tags.forEach((tag) => tags.append(el('li', 'tag', tag)));

    // <details> braucht kein JavaScript zum Auf- und Zuklappen
    const details = el('details', 'project__details');
    details.append(el('summary', '', 'Was dabei herauskam'));
    const list = el('ul', 'project__deliverables');
    project.deliverables.forEach((item) => list.append(el('li', '', item)));
    details.append(list);

    body.append(el('p', 'project__module', project.module), el('h2', 'project__title', project.title));
    if (project.award) body.append(createAward(project.award));
    if (project.role) body.append(el('p', 'project__role', project.role));
    body.append(el('p', 'project__summary', project.summary), details, tags);

    // optionaler Link auf eine externe Projektseite
    if (project.link) {
        const link = el('a', 'link-more project__link', project.link.label);
        link.href = project.link.url;
        link.target = '_blank';
        link.rel = 'noopener';
        body.append(link);
    }

    // Reihenfolge im DOM = Reihenfolge auf dem Handy: zuerst der Text, dann das Bild.
    // Auf breiten Screens stellt das CSS das Bild abwechselnd links und rechts daneben.
    article.append(body);
    if (project.image) article.append(createImage(project));
    if (project.embed) article.append(createEmbed(project));
    return article;
}

/** Bereiche mit Anzahl, z. B. «Entwicklung 2». Reihenfolge wie in der JSON-Datei. */
function getAreas(projects) {
    const counts = new Map([[ALL, projects.length]]);
    projects.forEach((project) => counts.set(project.area, (counts.get(project.area) || 0) + 1));
    return counts;
}

function renderChips(container) {
    const fragment = document.createDocumentFragment();
    getAreas(state.projects).forEach((count, area) => {
        const chip = el('button', 'chip', area);
        chip.type = 'button';
        chip.dataset.area = area;
        chip.setAttribute('aria-pressed', String(area === state.area));
        chip.append(el('span', 'chip__count', String(count)));
        fragment.append(chip);
    });
    container.replaceChildren(fragment);
}

function renderList(container, counter) {
    const visible = filterProjects(state.projects, state.area, state.query);

    if (visible.length === 0) {
        const label = state.query ? `«${state.query.trim()}»` : 'diesen Bereich';
        container.replaceChildren(el('p', 'status', `Kein Projekt passt zu ${label}. Versuch es mit einem anderen Begriff.`));
    } else {
        const list = el('div', 'project-list');
        visible.forEach((project) => list.append(createProject(project)));
        container.replaceChildren(list);
        list.querySelectorAll('.project').forEach(observeReveal);
    }

    counter.textContent = visible.length === state.projects.length
        ? `${visible.length} Projekte`
        : `${visible.length} von ${state.projects.length} Projekten`;
}

function showStatus(container, message, modifier) {
    const status = el('p', 'status', message);
    if (modifier) status.classList.add(`status--${modifier}`);
    container.replaceChildren(status);
}

/** Verzögert eine Funktion, bis eine Weile keine Eingabe mehr kam (Debounce). */
function debounce(fn, wait = 180) {
    let timer;
    return (...args) => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => fn(...args), wait);
    };
}

function bindFilter(form, chips, search, container, counter) {
    // Event Delegation: ein Listener für alle Chips
    chips.addEventListener('click', (event) => {
        const chip = event.target.closest('[data-area]');
        if (!chip) return;
        state.area = chip.dataset.area;
        chips.querySelectorAll('[data-area]').forEach((button) => {
            button.setAttribute('aria-pressed', String(button === chip));
        });
        renderList(container, counter);
    });

    search.addEventListener('input', debounce(() => {
        state.query = search.value;
        renderList(container, counter);
    }));

    form.addEventListener('submit', (event) => event.preventDefault());
}

export async function initProjects() {
    const container = document.querySelector('[data-projects]');
    const form = document.querySelector('[data-project-filter]');
    const chips = document.querySelector('[data-project-areas]');
    const search = document.querySelector('[data-project-search]');
    const counter = document.querySelector('[data-project-count]');
    if (!container || !form || !chips || !search || !counter) return;

    container.setAttribute('aria-busy', 'true');
    showStatus(container, 'Projekte werden geladen …');

    try {
        const data = await fetchProjects();
        state.projects = Array.isArray(data.projects) ? data.projects : [];

        if (state.projects.length === 0) {
            showStatus(container, 'Noch keine Projekte erfasst.');
            form.hidden = true;
            return;
        }

        renderChips(chips);
        renderList(container, counter);
        bindFilter(form, chips, search, container, counter);

    } catch (error) {
        console.error('Projekte konnten nicht geladen werden:', error);
        form.hidden = true;
        showStatus(container, 'Die Projekte konnten nicht geladen werden. Bitte lade die Seite neu.', 'error');
    } finally {
        container.removeAttribute('aria-busy');
    }
}
