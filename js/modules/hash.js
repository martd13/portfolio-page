/**
 * Hashfunktionen über die Web Crypto API (im Browser eingebaut, keine Library).
 * crypto.subtle gibt es nur in einem «sicheren Kontext»: über HTTPS oder auf localhost.
 */

/** Wandelt die Bytes eines Hashs in Hex-Text um, z. B. «5BAA61E4…». */
function toHex(buffer) {
    return [...new Uint8Array(buffer)]
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')
        .toUpperCase();
}

/**
 * Berechnet einen Hash eines Textes.
 * @param {'SHA-1' | 'SHA-256'} algorithm
 * @returns {Promise<string>} Hash in Grossbuchstaben (Hex)
 */
export async function hashText(text, algorithm) {
    if (!window.crypto || !window.crypto.subtle) {
        throw new Error('Web Crypto ist hier nicht verfügbar (nur über HTTPS).');
    }
    const bytes = new TextEncoder().encode(text);
    const digest = await window.crypto.subtle.digest(algorithm, bytes);
    return toHex(digest);
}
