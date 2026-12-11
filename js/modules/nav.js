/**
 * Navigation: Burger-Menü für kleine Screens und aktiver Link je nach Section.
 */

/** Öffnet oder schliesst das Menü und hält aria-expanded synchron. */
function setOpen(toggle, nav, open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
}

/** Burger-Menü: Klick, Escape-Taste und Klick auf einen Link schliessen es. */
function initToggle(toggle, nav) {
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
}

/** Markiert den Link der Section, die gerade in der Mitte des Bildschirms ist. */
function initActiveLink(nav) {
    const links = [...nav.querySelectorAll('a[href^="#"]')];
    const sections = links
        .map((link) => document.querySelector(link.getAttribute('href')))
        .filter(Boolean);

    if (!('IntersectionObserver' in window) || sections.length === 0) return;

    // Auch der Hero wird beobachtet: Ist er in der Mitte, ist kein Link aktiv
    const hero = document.querySelector('#top');
    if (hero) sections.push(hero);

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            links.forEach((link) => {
                const active = link.getAttribute('href') === `#${entry.target.id}`;
                link.classList.toggle('is-active', active);
                if (active) link.setAttribute('aria-current', 'location');
                else link.removeAttribute('aria-current');
            });
        });
    }, { rootMargin: '-45% 0px -50% 0px' }); // nur ein schmaler Streifen in der Mitte zählt

    sections.forEach((section) => observer.observe(section));
}

export function initNav() {
    const toggle = document.querySelector('[data-nav-toggle]');
    const nav = document.querySelector('[data-nav]');
    if (!toggle || !nav) return;

    initToggle(toggle, nav);
    initActiveLink(nav);
}
