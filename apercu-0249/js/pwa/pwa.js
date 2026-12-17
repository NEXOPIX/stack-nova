import { BUILD, NOTES } from '../env.js';
import { consumeRestartMark, showInstalledToast, showUpdatePanel } from './updateUi.js';
const $ = (id) => document.getElementById(id);
function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
function isIos() {
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}
export function registerPwa(host) {
    renderVersion();
    // embedded (e.g. a preview inside another site): no install, no service worker
    let embedded = true;
    try {
        embedded = window.self !== window.top;
    }
    catch { /* cross-origin parent: embedded */ }
    if (embedded)
        return;
    setupInstall();
    if (isStandalone())
        void keepStorage();
    if (!('serviceWorker' in navigator) || !window.isSecureContext)
        return;
    // the restart of an update the player accepted: confirm the version (its notes one tap away)
    if (consumeRestartMark() !== null)
        showInstalledToast(NOTES);
    let offered = false;
    const offer = (worker) => {
        if (offered)
            return;
        offered = true;
        void notesOf(worker).then((notes) => showUpdatePanel(notes, {
            isRunActive: () => host.isRunActive(),
            coverGame: (covered) => host.setRenderPaused?.(covered),
            persist: () => {
                try {
                    host.persistNow();
                    const raw = localStorage.getItem('apercu0249.save');
                    return !!raw && typeof JSON.parse(raw) === 'object';
                }
                catch {
                    return false;
                }
            },
            install: () => new Promise((done) => {
                // the new version takes over; the panel restarts the game once it controls the page (10 s at most)
                const t = window.setTimeout(done, 10000);
                navigator.serviceWorker.addEventListener('controllerchange', () => { window.clearTimeout(t); done(); }, { once: true });
                worker.postMessage({ type: 'SKIP_WAITING' });
            }),
        }));
    };
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).then((reg) => {
        if (reg.waiting && reg.active && navigator.serviceWorker.controller)
            offer(reg.waiting);
        reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            nw?.addEventListener('statechange', () => {
                if (nw.state === 'installed' && reg.active && navigator.serviceWorker.controller)
                    offer(nw);
            });
        });
        const check = () => { reg.update().catch(() => { }); };
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible')
            check(); });
        window.setInterval(check, 60 * 60 * 1000);
    }).catch(() => {
        // no service worker (private mode, embedded preview…): the game simply runs online
    });
}
/* ------------------------------------------------------------------ release notes of the waiting version */
/** asks the new (waiting) service worker for its release notes; null if it does not answer within 1.5 s */
function notesOf(worker) {
    return new Promise((resolve) => {
        const ch = new MessageChannel();
        const t = window.setTimeout(() => resolve(null), 1500);
        ch.port1.onmessage = (e) => {
            window.clearTimeout(t);
            const n = e.data?.notes;
            resolve(n && typeof n.version === 'string' ? n : null);
        };
        try {
            worker.postMessage({ type: 'GET_NOTES' }, [ch.port2]);
        }
        catch {
            window.clearTimeout(t);
            resolve(null);
        }
    });
}
/* ------------------------------------------------------------------ install */
function setupInstall() {
    const group = $('app-group');
    const btn = $('btn-install');
    const hint = $('install-hint');
    if (!group || !btn || !hint)
        return;
    let deferred = null;
    const render = () => {
        group.hidden = false;
        if (isStandalone()) {
            btn.hidden = true;
            hint.textContent = 'Stack Nova est installé sur cet appareil.';
        }
        else if (deferred) {
            btn.hidden = false;
            hint.textContent = 'Lancez le jeu depuis votre écran d’accueil ou votre bureau, en plein écran.';
        }
        else if (isIos()) {
            btn.hidden = true;
            hint.textContent = 'Sur iPhone et iPad : dans Safari, touchez Partager puis « Sur l’écran d’accueil ».';
        }
        else {
            btn.hidden = true;
            hint.textContent = 'Utilisez « Installer » ou « Ajouter à l’écran d’accueil » dans le menu de votre navigateur.';
        }
    };
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault(); // shown from our own button instead of an unsolicited banner
        deferred = e;
        render();
    });
    window.addEventListener('appinstalled', () => { deferred = null; render(); void keepStorage(); });
    btn.addEventListener('click', async () => {
        if (!deferred)
            return;
        const d = deferred;
        deferred = null;
        await d.prompt();
        await d.userChoice.catch(() => null);
        render();
    });
    render();
}
function renderVersion() {
    const v = $('app-version');
    if (v)
        v.textContent = `STACK NOVA · A NEXOPIX GAME · Version ${BUILD.version} · ${BUILD.id}`;
}
/** Ask the browser not to evict local data (granted silently by most browsers for installed apps). */
async function keepStorage() {
    try {
        if (navigator.storage?.persisted && !(await navigator.storage.persisted()))
            await navigator.storage.persist?.();
    }
    catch {
        /* not supported: nothing to do */
    }
}
