/**
 * Height of the game area, one source for the page layout (CSS `--app-h`) and the game canvas.
 *
 * Normally the visible area of the browser (visualViewport), exactly as before. One exception: the app installed on
 * an iPhone home screen (iOS standalone, `navigator.standalone`). There iOS may report a layout height shorter than
 * the screen by the status bar (≈ 44–60 pt) while still drawing the page from the very top, behind the status bar:
 * the bottom of the screen then shows an empty band and the bottom of every screen is cut. In that case only, the
 * game area takes the real screen height. A larger gap (the keyboard is open, a split view…) is left alone.
 * Android, computers and Safari tabs are not concerned: `navigator.standalone` exists only in iOS Safari.
 */
const MAX_STATUS_BAR_GAP = 80; // pt: a status bar, never a keyboard
export function appHeight() {
    const vv = window.visualViewport;
    let h = vv?.height ?? window.innerHeight;
    if (navigator.standalone === true) {
        const landscape = window.innerWidth > window.innerHeight;
        const full = landscape ? Math.min(screen.width, screen.height) : Math.max(screen.width, screen.height);
        if (full > h && full - h <= MAX_STATUS_BAR_GAP)
            h = full;
    }
    return h;
}
/** writes `--app-h` on the root element and returns the height */
export function syncAppHeight() {
    const h = appHeight();
    document.documentElement.style.setProperty('--app-h', `${h}px`);
    return h;
}
/** keeps `--app-h` up to date (the game also calls syncAppHeight() itself before measuring) */
export function installViewport() {
    syncAppHeight();
    const later = () => setTimeout(syncAppHeight, 120);
    window.addEventListener('resize', () => { syncAppHeight(); });
    window.visualViewport?.addEventListener('resize', () => { syncAppHeight(); });
    window.addEventListener('orientationchange', later);
    window.addEventListener('pageshow', () => { syncAppHeight(); });
}
