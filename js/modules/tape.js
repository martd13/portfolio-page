/**
 * Messband im Header: zeigt den Scroll-Fortschritt als Weite von 0 bis 100 m.
 * Das scroll-Event feuert sehr oft, darum wird pro Frame nur einmal gerechnet
 * (requestAnimationFrame als «Drossel»).
 */
const MAX_METERS = 100;

export function initTape() {
    const fill = document.querySelector('[data-tape-fill]');
    const readout = document.querySelector('[data-tape-readout]');
    if (!fill) return;

    const format = new Intl.NumberFormat('de-CH', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    let scheduled = false;

    function update() {
        scheduled = false;
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const progress = scrollable > 0 ? Math.min(window.scrollY / scrollable, 1) : 0;

        // CSS-Variable statt Inline-Style: CSS entscheidet, wie der Wert aussieht
        fill.style.setProperty('--progress', progress.toFixed(4));
        if (readout) readout.textContent = format.format(progress * MAX_METERS);
    }

    window.addEventListener('scroll', () => {
        if (scheduled) return;
        scheduled = true;
        window.requestAnimationFrame(update);
    }, { passive: true });

    window.addEventListener('resize', update);
    update();
}
