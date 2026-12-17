import { Game } from './game/Game.js';
import { BUILD } from './env.js';
import { registerPwa } from './pwa/pwa.js';
import { NEXOPIX_INTRO_ENABLED } from './studio/intro-config.js';
import { installViewport } from './pwa/viewport.js';
import { consumeImportMark, consumeRestartMark } from './pwa/updateUi.js';
if (!document.title.includes('aperçu') && 'serviceWorker' in navigator) {
    // APERÇU : page du jeu publié servie par son service worker -> installer celui de l'aperçu, puis recharger une fois
    document.documentElement.style.background = '#05040b';
    try {
        await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
        await navigator.serviceWorker.ready;
    }
    catch { /* no worker: the page stays as it is */ }
    location.reload();
    await new Promise(() => { });
}
// height of the game area first (iPhone home-screen app: the real screen height), before anything is laid out
installViewport();
// NEXOPIX studio intro, started BEFORE the game: its listeners come first, so no tap, click or key reaches the
// game while it is on screen. Its code is loaded only when it is on (switch off: nothing of it is loaded).
// Development builds (automated tests, screen comparisons) show it only with ?intro=1.
// Not after the restart that installs an update (pwa/updateUi.ts sets the mark just before reloading): that restart
// is not a new launch, the player comes back to the game at once.
const afterUpdate = consumeRestartMark() !== null;
const afterImport = consumeImportMark();
const introOn = NEXOPIX_INTRO_ENABLED && !afterUpdate && !afterImport && (BUILD.env !== 'development' || new URLSearchParams(location.search).get('intro') === '1');
/** same perceptual curve as the game's audio engine (slider position -> gain) */
const gain = (v) => (v <= 0.001 ? 0 : Math.pow(v, 2.2));
let introVolumes = () => ({ music: 1, sfx: 1 });
/** one AudioContext for the whole page: the intro plays on the game's, so the gesture that starts the intro also
 *  unlocks the game's sound (0.24.2); null before the game exists: the intro then makes its own */
let introAudioContext = () => null;
let resumeGame = () => { };
let introDone = null;
const introReady = !introOn ? null : import('./studio/nexopix/NexopixIntro.js').then((m) => {
    introDone = m.playIntro({
        assetsBase: 'studio/nexopix/',
        fontUrl: 'fonts/montserrat-var-latin.woff', // the game's own Montserrat: not downloaded twice
        volumes: () => introVolumes(),
        getAudioContext: () => introAudioContext(),
        // the game is drawn again as the intro starts to fade out, so it is already there when it appears
        onFadeStart: () => resumeGame(),
    });
}, () => { });
function boot() {
    const game = new Game();
    if (introDone) {
        // nothing to draw under the intro (it covers the screen): the game waits, then resumes on the next frame
        game.setRenderPaused(true);
        resumeGame = () => game.setRenderPaused(false);
        introVolumes = () => { const v = game.introVolumes(); return { music: gain(v.music), sfx: gain(v.sfx) }; };
        // the game's music and sounds wait for the end of the intro, then start without another tap
        game.holdAudio(true);
        introAudioContext = () => game.audioContext();
        void introDone.then(() => { resumeGame(); game.holdAudio(false); });
    }
    if (BUILD.env === 'development') {
        // developer tools exist only in the local development build (dist-dev/, never deployed);
        // the production build does not even contain this module
        void import('./dev/devhook.js').then((m) => m.install(game));
    }
    else {
        registerPwa(game);
    }
}
// with the intro, the game starts once the intro is on screen (so the intro's listeners come first)
const start = () => { if (introReady)
    void introReady.then(boot);
else
    boot(); };
if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', start);
else
    start();
