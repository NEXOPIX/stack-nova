import { BUILD } from '../env.js';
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
    let applying = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        // only the update the player accepted reloads the page (the first install never does)
        if (!applying)
            return;
        applying = false;
        location.reload();
    });
    const offer = (worker) => {
        showUpdate(() => {
            if (host.isRunActive())
                return;
            applying = true;
            host.persistNow();
            worker.postMessage({ type: 'SKIP_WAITING' });
        }, host);
    };
    navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' }).then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller)
            offer(reg.waiting);
        reg.addEventListener('updatefound', () => {
            const nw = reg.installing;
            nw?.addEventListener('statechange', () => {
                if (nw.state === 'installed' && navigator.serviceWorker.controller)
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
/* ------------------------------------------------------------------ update prompt */
function showUpdate(apply, host) {
    let pill = $('update-pill');
    if (!pill) {
        pill = document.createElement('div');
        pill.id = 'update-pill';
        pill.setAttribute('role', 'status');
        pill.innerHTML = '<span>Nouvelle version disponible</span><button type="button" class="btn btn--lg btn--md btn--special">Mettre à jour</button>';
        document.body.appendChild(pill);
        pill.querySelector('button').addEventListener('click', apply);
    }
    // hidden while a run is in progress, shown again on the menus
    const sync = () => { pill.hidden = host.isRunActive(); };
    sync();
    window.setInterval(sync, 1000);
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
