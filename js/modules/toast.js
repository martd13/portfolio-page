/**
 * Kurze Einblendung am unteren Rand (Toast), z. B. für einen neuen Rekord.
 * Das Element hat role="status", Screenreader lesen den Text vor.
 */
let hideTimer = null;

export function showToast(message, duration = 2600) {
    const toast = document.querySelector('[data-toast]');
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add('is-visible');

    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => toast.classList.remove('is-visible'), duration);
}
