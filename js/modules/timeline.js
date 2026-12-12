/**
 * Zeitstrahl auf «Mein Weg»: Eine Linie wächst beim Scrollen mit,
 * und jede Station, an der sie vorbei ist, wird markiert.
 *
 * Berechnung: Wie weit ist die Bildschirmmitte durch den Zeitstrahl gewandert?
 * 0 = Mitte noch oberhalb, 1 = Mitte schon unterhalb. Der Wert landet als
 * CSS-Variable --progress im Stylesheet (transform: scaleY(var(--progress))).
 */
export function initTimeline() {
    const timeline = document.querySelector('[data-timeline]');
    if (!timeline) return;

    const stations = [...timeline.querySelectorAll('.station')];
    let scheduled = false;

    function update() {
        scheduled = false;
        const rect = timeline.getBoundingClientRect();
        const middle = window.innerHeight * 0.55;
        const progress = Math.min(Math.max((middle - rect.top) / rect.height, 0), 1);
        timeline.style.setProperty('--progress', progress.toFixed(3));

        stations.forEach((station) => {
            const dot = station.getBoundingClientRect().top + 12;
            station.classList.toggle('is-passed', dot < middle);
        });
    }

    // scroll feuert sehr oft: pro Bild nur einmal rechnen (requestAnimationFrame)
    window.addEventListener('scroll', () => {
        if (scheduled) return;
        scheduled = true;
        window.requestAnimationFrame(update);
    }, { passive: true });

    window.addEventListener('resize', update);
    update();
}
