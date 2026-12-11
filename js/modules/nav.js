/**
 * Navigation: Burger-Menü für kleine Screens.
 * Die aktuelle Seite ist im HTML mit aria-current="page" markiert,
 * dafür braucht es kein JavaScript.
 */

/** Öffnet oder schliesst das Menü und hält aria-expanded synchron. */
function setOpen(toggle, nav, open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
}

export function initNav() {
    const toggle = document.querySelector('[data-nav-toggle]');
    const nav = document.querySelector('[data-nav]');
    if (!toggle || !nav) return;

    toggle.addEventListener('click', () => {
        const isOpen = toggle.getAttribute('aria-expanded') === 'true';
        setOpen(toggle, nav, !isOpen);
    });

    // Event Delegation: ein Listener auf der Nav statt einer pro Link
    nav.addEventListener('click', (event) => {
        if (event.target.closest('a')) setOpen(toggle, nav, false);
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
            setOpen(toggle, nav, false);
            toggle.focus();
        }
    });

    // Wird das Fenster breit, gehört das Menü wieder in den Header
    window.matchMedia('(min-width: 860px)').addEventListener('change', (event) => {
        if (event.matches) setOpen(toggle, nav, false);
    });
}
