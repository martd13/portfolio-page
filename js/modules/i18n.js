/**
 * Mehrsprachigkeit (Deutsch, Englisch, Französisch)
 *
 * Idee: Der deutsche Text im HTML ist gleichzeitig der Schlüssel im Wörterbuch.
 *   data/i18n/en.json  →  { "Projekte ansehen": "View projects", … }
 * So bleibt das HTML lesbar und ohne JavaScript vollständig (auf Deutsch).
 *
 * Ablauf:
 * 1. Wörterbuch der gewählten Sprache per fetch() laden (Deutsch braucht keines).
 * 2. Alle Textknoten und einige Attribute (alt, aria-label, placeholder, title,
 *    meta description) durchgehen und ersetzen. Das deutsche Original merkt sich
 *    eine WeakMap, damit man jederzeit zurück auf Deutsch wechseln kann.
 * 3. Ein MutationObserver übersetzt alles, was JavaScript später einfügt
 *    (Projektkarten, GitHub-Repos, Ergebnisse der Security-Checks, Spieltexte).
 *
 * Texte mit Zahlen: Schlüssel mit Platzhaltern wie "{n} Lecks gefunden." werden
 * zu regulären Ausdrücken. {n}, {n2} … passen nur auf Zahlen, andere Namen auf
 * beliebigen Text. Was im Platzhalter steht, wird selbst wieder übersetzt.
 *
 * Für Text in Canvas und Chart.js gibt es t(); diese Stellen zeichnen beim
 * Event «languagechange» neu.
 */
import { readJSON, writeJSON } from './storage.js?v=20261218a';

export const LANGUAGES = ['de', 'en', 'fr'];
const STORAGE_KEY = 'lang';
const DICT_URL = (lang) => `data/i18n/${lang}.json?v=20261218a`;
const ATTRIBUTES = ['alt', 'aria-label', 'placeholder', 'title'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'SVG', 'OPTION']);

let current = 'de';
let exact = new Map();   // "Deutscher Text" → Übersetzung
let patterns = [];       // [{ regex, names, template }]
const dictionaries = {}; // geladene Wörterbücher, damit ein Wechsel zurück nicht neu lädt

// Original (deutsch) und zuletzt von uns geschriebener Wert pro Textknoten bzw. Attribut
const textOriginal = new WeakMap();
const textWritten = new WeakMap();
const attrOriginal = new WeakMap(); // Element → { attr: { de, written } }

/* ---------- Wörterbuch ---------- */

const normalize = (text) => text.replace(/\s+/g, ' ').trim();
const escapeRegex = (text) => text.replace(/[.*+?^$()|[\]\\]/g, '\\$&');

/** Baut aus "Gefunden in {n} Datenlecks." einen regulären Ausdruck. */
function compilePattern(key, template) {
    const names = [];
    const source = key.split(/(\{\w+\})/).map((part) => {
        const match = part.match(/^\{(\w+)\}$/);
        if (!match) return escapeRegex(part);
        names.push(match[1]);
        // {n}, {n2} … sind Zahlen (z. B. 218, 6.9, 1'978), alle anderen Platzhalter beliebiger Text
        return /^n\d*$/.test(match[1]) ? "([-+]?[\\d'’.,]+)" : '(.+?)';
    }).join('');
    return { regex: new RegExp(`^${source}$`), names, template };
}

function useDictionary(dict) {
    exact = new Map();
    patterns = [];
    Object.entries(dict).forEach(([key, value]) => {
        if (key.startsWith('_')) return; // Kommentare im JSON
        if (/\{\w+\}/.test(key)) patterns.push(compilePattern(key, value));
        else exact.set(key, value);
    });
}

async function loadDictionary(lang) {
    if (dictionaries[lang]) return dictionaries[lang];
    const response = await fetch(DICT_URL(lang));
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    dictionaries[lang] = await response.json();
    return dictionaries[lang];
}

/**
 * Übersetzt einen deutschen Text in die aktuelle Sprache.
 * Unbekannte Texte (Namen, Fachbegriffe) bleiben unverändert.
 * @param {string} text deutscher Text
 * @param {Object} [params] Werte für Platzhalter, z. B. { n: 3 }
 */
export function t(text, params) {
    let german = text;
    if (params) {
        // Erst die Werte einsetzen, dann übersetzen: «{n} Lecks» → «3 Lecks» → «3 breaches»
        Object.entries(params).forEach(([name, value]) => {
            german = german.replaceAll(`{${name}}`, String(value));
        });
    }
    return translateText(german);
}

function translateText(text) {
    if (current === 'de') return text;
    const key = normalize(text);
    if (!key) return text;
    if (exact.has(key)) return exact.get(key);

    for (const { regex, names, template } of patterns) {
        const match = key.match(regex);
        if (!match) continue;
        // Platzhalter einsetzen; deren Inhalt wird selbst wieder übersetzt (z. B. «2 über Par»)
        return names.reduce(
            (out, name, index) => out.replaceAll(`{${name}}`, translateText(match[index + 1])),
            template,
        );
    }
    return text;
}

/* ---------- DOM übersetzen ---------- */

function shouldSkip(element) {
    return !element || SKIP_TAGS.has(element.tagName) || element.closest('[translate="no"]');
}

function translateTextNode(node) {
    const written = textWritten.get(node);
    // Neuer Inhalt (nicht von uns geschrieben) ist immer deutsch und wird das neue Original
    if (written === undefined || node.nodeValue !== written) textOriginal.set(node, node.nodeValue);

    const original = textOriginal.get(node);
    if (!/\p{L}/u.test(original)) return;

    const lead = original.match(/^\s*/)[0];
    const tail = original.match(/\s*$/)[0];
    const translated = current === 'de' ? original : lead + translateText(original) + tail;
    if (node.nodeValue !== translated) node.nodeValue = translated;
    textWritten.set(node, translated);
}

function translateAttribute(element, attr) {
    const value = element.getAttribute(attr);
    if (value === null) return;
    const store = attrOriginal.get(element) || {};
    const entry = store[attr];
    if (!entry || value !== entry.written) store[attr] = { de: value };
    attrOriginal.set(element, store);

    const translated = current === 'de' ? store[attr].de : translateText(store[attr].de);
    store[attr].written = translated;
    if (value !== translated) element.setAttribute(attr, translated);
}

function translateTree(root) {
    if (root.nodeType === Node.TEXT_NODE) {
        if (!shouldSkip(root.parentElement)) translateTextNode(root);
        return;
    }
    if (root.nodeType !== Node.ELEMENT_NODE || shouldSkip(root)) return;

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        if (!shouldSkip(walker.currentNode.parentElement)) translateTextNode(walker.currentNode);
    }
    const selector = ATTRIBUTES.map((attr) => `[${attr}]`).join(',');
    [root, ...root.querySelectorAll(selector)].forEach((element) => {
        if (shouldSkip(element)) return;
        ATTRIBUTES.forEach((attr) => translateAttribute(element, attr));
    });
}

function translateHead() {
    document.title = current === 'de' ? document.documentElement.dataset.titleDe : translateText(document.documentElement.dataset.titleDe);
    document.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"]').forEach((meta) => {
        if (!meta.dataset.de) meta.dataset.de = meta.content;
        meta.content = current === 'de' ? meta.dataset.de : translateText(meta.dataset.de);
    });
}

function translatePage() {
    translateHead();
    translateTree(document.body);
    document.documentElement.lang = current;
}

/** Übersetzt alles, was JavaScript nach dem Laden einfügt oder ändert. */
function observe() {
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.type === 'childList') mutation.addedNodes.forEach(translateTree);
            else if (mutation.type === 'characterData') {
                if (!shouldSkip(mutation.target.parentElement)) translateTextNode(mutation.target);
            } else if (mutation.type === 'attributes' && !shouldSkip(mutation.target)) {
                translateAttribute(mutation.target, mutation.attributeName);
            }
        });
    });
    observer.observe(document.body, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ATTRIBUTES,
    });
}

/* ---------- Sprache wählen ---------- */

export function currentLanguage() {
    return current;
}

function storedLanguage() {
    const value = readJSON(STORAGE_KEY);
    return LANGUAGES.includes(value) ? value : 'de'; // ohne eigene Wahl immer Deutsch
}

async function setLanguage(lang) {
    try {
        if (lang !== 'de') useDictionary(await loadDictionary(lang));
        current = lang;
    } catch (error) {
        console.error('Übersetzung konnte nicht geladen werden:', error);
        current = 'de';
    }
    translatePage();
    document.querySelectorAll('[data-lang-select]').forEach((select) => { select.value = current; });
    document.dispatchEvent(new CustomEvent('languagechange', { detail: { lang: current } }));
    document.documentElement.classList.remove('i18n-pending'); // gesetzt von theme-init.js
}

export async function initI18n() {
    document.documentElement.dataset.titleDe = document.title;
    const select = document.querySelector('[data-lang-select]');
    if (select) {
        select.addEventListener('change', () => {
            writeJSON(STORAGE_KEY, select.value);
            setLanguage(select.value);
        });
    }
    observe();
    await setLanguage(storedLanguage());
}
