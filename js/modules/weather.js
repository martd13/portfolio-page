/**
 * Live-Wetter aus Thun über die Open-Meteo API (kostenlos, ohne API-Key, CORS erlaubt).
 * Der Wind fliesst direkt in die Physik des Speerwurf-Spiels ein.
 * Cache: 10 Minuten in localStorage, damit nicht jeder Seitenaufruf eine Anfrage auslöst.
 */
import { getCache, setCache } from './cache.js?v=20261218a';

// Stadion Lachen in Thun (gerundet)
const THUN = { latitude: 46.75, longitude: 7.63 };
const TTL_MS = 10 * 60 * 1000;
const CACHE_KEY = 'weather:thun';

const URL = 'https://api.open-meteo.com/v1/forecast'
    + `?latitude=${THUN.latitude}&longitude=${THUN.longitude}`
    + '&current=temperature_2m,wind_speed_10m,wind_direction_10m'
    + '&wind_speed_unit=ms&timezone=Europe%2FZurich';

/**
 * Lädt Temperatur und Wind. Gibt bei einem Fehler null zurück,
 * das Spiel rechnet dann mit Windstille.
 */
export async function fetchThunWeather() {
    const cached = getCache(CACHE_KEY, TTL_MS);
    if (cached && cached.fresh) return cached.data;

    try {
        const response = await fetch(URL);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const json = await response.json();
        const current = json.current;
        if (!current) throw new Error('Unerwartete Antwort');

        const data = {
            temperature: current.temperature_2m,
            speed: current.wind_speed_10m,
            direction: current.wind_direction_10m,
            time: current.time,
        };
        setCache(CACHE_KEY, data);
        return data;
    } catch (error) {
        console.warn('Wetter nicht verfügbar:', error);
        return cached ? cached.data : null;
    }
}

/**
 * Anteil des Windes in Wurfrichtung (angenommen: Wurf nach Norden).
 * Die Windrichtung sagt, WOHER der Wind kommt: 180° = aus Süden = Rückenwind.
 * Positiv = Rückenwind, negativ = Gegenwind.
 */
export function windAlongThrow(speed, direction) {
    const radians = (direction * Math.PI) / 180;
    return -speed * Math.cos(radians);
}

/** Lesbare Beschreibung, z. B. «Rückenwind 2,3 m/s». */
export function describeWind(along) {
    const value = Math.abs(along).toLocaleString('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    if (Math.abs(along) < 0.2) return 'praktisch windstill';
    return along > 0 ? `Rückenwind ${value} m/s` : `Gegenwind ${value} m/s`;
}

const COMPASS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];

/** Himmelsrichtung in Worten, z. B. 225° → «Südwesten» (8 Sektoren à 45°). */
export function compassName(direction) {
    const index = Math.round((((direction % 360) + 360) % 360) / 45) % 8;
    return COMPASS[index];
}

/**
 * Seitenwind beim Wurf nach Norden: positiv = Wind bläst von links nach rechts
 * (kommt aus Westen), negativ = von rechts nach links.
 */
export function windAcrossThrow(speed, direction) {
    const radians = (direction * Math.PI) / 180;
    return -speed * Math.sin(radians);
}

/** Zahl mit einer Nachkommastelle im Schweizer Format, z. B. «2,3». */
export function formatSpeed(value) {
    return Math.abs(value).toLocaleString('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
