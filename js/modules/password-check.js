/**
 * Passwort-Check mit der «Pwned Passwords»-API von Have I Been Pwned (frei, ohne Key).
 *
 * k-Anonymität: Das Passwort verlässt den Browser nie.
 * 1. Im Browser SHA-1-Hash berechnen (Web Crypto API)
 * 2. Nur die ersten 5 Zeichen an die API senden
 * 3. Die API schickt alle bekannten Hashes mit diesem Anfang zurück (Hunderte)
 * 4. Im Browser prüfen, ob der Rest des eigenen Hashs dabei ist
 * Der Dienst weiss also nie, welches Passwort geprüft wurde.
 *
 * Kein Cache: Ergebnisse zu Passwörtern sollen nirgends gespeichert werden.
 */
import { hashText } from './hash.js?v=20261217';

const API = 'https://api.pwnedpasswords.com/range/';
const PREFIX_LENGTH = 5;
const whole = new Intl.NumberFormat('de-CH');

/** Liest die Antwort «SUFFIX:ANZAHL» Zeile für Zeile. Padding-Zeilen mit Anzahl 0 fallen weg. */
export function parseRange(text) {
    const map = new Map();
    text.split('\n').forEach((line) => {
        const [suffix, count] = line.trim().split(':');
        const n = Number(count);
        if (suffix && n > 0) map.set(suffix, n);
    });
    return map;
}

async function lookup(password) {
    const hash = await hashText(password, 'SHA-1');
    const prefix = hash.slice(0, PREFIX_LENGTH);
    const suffix = hash.slice(PREFIX_LENGTH);

    // Add-Padding: Die Antwort wird mit Fülleinträgen aufgefüllt,
    // damit nicht einmal ihre Grösse etwas über das Passwort verrät.
    const response = await fetch(API + prefix, { headers: { 'Add-Padding': 'true' } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const candidates = parseRange(await response.text());
    return { prefix, suffix, candidates: candidates.size, count: candidates.get(suffix) || 0 };
}

export function initPasswordCheck() {
    const root = document.querySelector('[data-pwned]');
    if (!root) return;

    const form = root.querySelector('[data-pwned-form]');
    const input = root.querySelector('[data-pwned-input]');
    const toggle = root.querySelector('[data-pwned-toggle]');
    const error = root.querySelector('[data-pwned-error]');
    const submit = root.querySelector('[data-pwned-submit]');
    const status = root.querySelector('[data-pwned-status]');
    const steps = root.querySelector('[data-pwned-steps]');
    const sentEl = root.querySelector('[data-pwned-sent]');
    const keptEl = root.querySelector('[data-pwned-kept]');
    const candidatesEl = root.querySelector('[data-pwned-candidates]');
    const verdict = root.querySelector('[data-pwned-verdict]');

    function setError(message) {
        error.textContent = message;
        input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }

    function showResult(result) {
        sentEl.textContent = result.prefix;
        keptEl.textContent = result.suffix;
        candidatesEl.textContent = `${whole.format(result.candidates)} Hashes mit dem Anfang ${result.prefix}`;
        steps.hidden = false;

        verdict.classList.toggle('pwned-verdict--bad', result.count > 0);
        verdict.classList.toggle('pwned-verdict--good', result.count === 0);
        verdict.textContent = result.count > 0
            ? `Dieses Passwort kommt ${whole.format(result.count)}-mal in Datenlecks vor. Nicht mehr verwenden.`
            : 'In keinem bekannten Datenleck gefunden. Das heisst noch nicht, dass es stark ist, aber es ist nicht öffentlich bekannt.';
        verdict.hidden = false;
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const password = input.value;
        if (!password) {
            setError('Bitte gib ein Passwort ein.');
            input.focus();
            return;
        }
        setError('');
        submit.disabled = true;
        status.textContent = 'Wird geprüft …';

        try {
            const result = await lookup(password);
            showResult(result);
            status.textContent = result.count > 0 ? 'Passwort gefunden.' : 'Passwort nicht gefunden.';
        } catch (err) {
            console.error('Passwort-Check fehlgeschlagen:', err);
            steps.hidden = true;
            verdict.hidden = true;
            status.textContent = 'Der Dienst ist gerade nicht erreichbar. Versuch es später nochmals.';
        } finally {
            submit.disabled = false;
        }
    });

    input.addEventListener('input', () => {
        if (input.getAttribute('aria-invalid') === 'true') setError('');
    });

    // Passwort ein-/ausblenden
    toggle.addEventListener('click', () => {
        const visible = input.type === 'text';
        input.type = visible ? 'password' : 'text';
        toggle.setAttribute('aria-pressed', String(!visible));
        toggle.textContent = visible ? 'Anzeigen' : 'Verbergen';
    });
}
