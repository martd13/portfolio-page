/**
 * «Was jede Website über dich weiss»
 *
 * Zwei Quellen:
 * 1. Netzwerk: ipwho.is (frei, ohne Key, CORS erlaubt) liefert zur IP-Adresse
 *    ungefähren Ort und Provider. Erst auf Knopfdruck, damit die Seite nicht
 *    ungefragt etwas an einen Dienst schickt.
 * 2. Gerät: Browser-APIs (navigator, screen, Intl, matchMedia), ganz ohne Netzwerk.
 *
 * Aus den Geräte-Merkmalen wird ein Fingerabdruck berechnet (SHA-256, Web Crypto).
 * Bewusst kein Cache: Diese Daten werden nirgends gespeichert.
 */
import { hashText } from './hash.js?v=20261218a';

const API = 'https://ipwho.is/';
// Ändern sich je nach Situation und gehören darum nicht in den Fingerabdruck
const UNSTABLE = ['Fenster', 'Farbschema', 'Verbindung'];

class RateLimitError extends Error {}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/** Browser und Betriebssystem aus dem User-Agent-Text (vereinfacht). */
function detectBrowser(ua) {
    const browsers = [
        ['Edge', /Edg\/(\d+)/],
        ['Opera', /OPR\/(\d+)/],
        ['Firefox', /Firefox\/(\d+)/],
        ['Chrome', /Chrome\/(\d+)/],
        ['Safari', /Version\/(\d+).*Safari/],
    ];
    const found = browsers.find(([, pattern]) => pattern.test(ua));
    return found ? `${found[0]} ${ua.match(found[1])[1]}` : 'Unbekannt';
}

function detectOs(ua) {
    if (/iPhone|iPad|iPod/.test(ua)) return 'iOS / iPadOS';
    if (/Android/.test(ua)) return 'Android';
    if (/Windows/.test(ua)) return 'Windows';
    if (/Mac OS X/.test(ua)) return 'macOS';
    if (/Linux/.test(ua)) return 'Linux';
    return 'Unbekannt';
}

/** Alles, was der Browser von sich aus verrät. Wert null = Browser gibt es nicht preis. */
export function readDevice() {
    const nav = window.navigator;
    const ua = nav.userAgent;
    const connection = nav.connection && nav.connection.effectiveType;

    return [
        ['Browser', detectBrowser(ua)],
        ['Betriebssystem', detectOs(ua)],
        ['Sprachen', (nav.languages || [nav.language]).join(', ')],
        ['Zeitzone', Intl.DateTimeFormat().resolvedOptions().timeZone],
        ['Bildschirm', `${window.screen.width} × ${window.screen.height} px (Faktor ${window.devicePixelRatio})`],
        ['Fenster', `${window.innerWidth} × ${window.innerHeight} px`],
        ['Prozessorkerne', nav.hardwareConcurrency ? String(nav.hardwareConcurrency) : null],
        ['Arbeitsspeicher', nav.deviceMemory ? `mind. ${nav.deviceMemory} GB` : null],
        ['Touchscreen', nav.maxTouchPoints > 0 ? 'Ja' : 'Nein'],
        ['Farbschema', window.matchMedia('(prefers-color-scheme: dark)').matches ? 'Dunkel' : 'Hell'],
        ['Verbindung', connection ? connection.toUpperCase() : null],
    ];
}

async function loadNetwork() {
    const response = await fetch(API);
    if (response.status === 429) throw new RateLimitError('Zu viele Anfragen');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data.success) throw new Error(data.message || 'Abfrage fehlgeschlagen');
    return data;
}

function networkFacts(data) {
    const place = [data.city, data.region, data.country].filter(Boolean).join(', ');
    const connection = data.connection || {};
    return [
        ['IP-Adresse', `${data.ip} (${data.type})`],
        ['Ungefährer Ort', place || null],
        ['Provider', connection.isp || connection.org || null],
        ['Zeitzone laut IP', data.timezone && data.timezone.id],
    ];
}

/** Vergleicht die Zeitzone der IP mit der des Geräts. Weichen sie ab, ist oft ein VPN im Spiel. */
function timezoneHint(data) {
    const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const ipZone = data.timezone && data.timezone.id;
    if (!ipZone) return '';
    return ipZone === deviceZone
        ? 'Die Zeitzone deiner IP passt zur Zeitzone deines Geräts.'
        : `Deine IP zeigt die Zeitzone ${ipZone}, dein Gerät ${deviceZone}. Das passiert oft mit VPN, Proxy oder Firmennetz.`;
}

function renderFacts(target, facts) {
    target.replaceChildren();
    facts.forEach(([label, value]) => {
        const row = el('div', 'exposure-fact');
        row.append(el('dt', 'exposure-fact__label', label), el('dd', 'exposure-fact__value', value || 'Gibt dein Browser nicht preis'));
        if (!value) row.classList.add('exposure-fact--hidden');
        target.append(row);
    });
}

export function initExposureCheck() {
    const root = document.querySelector('[data-exposure]');
    if (!root) return;

    const start = root.querySelector('[data-exposure-start]');
    const status = root.querySelector('[data-exposure-status]');
    const result = root.querySelector('[data-exposure-result]');
    const network = root.querySelector('[data-exposure-network]');
    const networkNote = root.querySelector('[data-exposure-network-note]');
    const device = root.querySelector('[data-exposure-device]');
    const fingerprint = root.querySelector('[data-exposure-fingerprint]');

    async function run() {
        start.disabled = true;
        status.textContent = 'Wird abgefragt …';
        result.setAttribute('aria-busy', 'true');

        // Gerät: sofort und lokal
        const deviceFacts = readDevice();
        renderFacts(device, deviceFacts);
        // Nur Merkmale, die sich nicht ständig ändern: Fenstergrösse, Farbschema und Verbindung bleiben draussen
        const signature = deviceFacts
            .filter(([label]) => !UNSTABLE.includes(label))
            .map(([label, value]) => `${label}=${value}`)
            .join('|');
        try {
            fingerprint.textContent = (await hashText(signature, 'SHA-256')).slice(0, 16);
        } catch (err) {
            fingerprint.textContent = 'Nicht verfügbar (nur über HTTPS)';
        }

        // Netzwerk: über die API
        try {
            const data = await loadNetwork();
            renderFacts(network, networkFacts(data));
            networkNote.textContent = timezoneHint(data);
            status.textContent = 'Fertig. So sieht dich jede Website, die du besuchst.';
        } catch (err) {
            console.error('IP-Abfrage fehlgeschlagen:', err);
            network.replaceChildren();
            networkNote.textContent = err instanceof RateLimitError
                ? 'Zu viele Anfragen in kurzer Zeit. Versuch es in einer Minute nochmals.'
                : 'Der IP-Dienst ist gerade nicht erreichbar (oder ein Werbeblocker blockiert ihn). Die Geräte-Daten unten stammen trotzdem direkt aus deinem Browser.';
            status.textContent = 'Netzwerk-Daten nicht verfügbar.';
        } finally {
            result.hidden = false;
            result.removeAttribute('aria-busy');
            start.disabled = false;
            start.textContent = 'Nochmals abfragen';
        }
    }

    start.addEventListener('click', run);
}
