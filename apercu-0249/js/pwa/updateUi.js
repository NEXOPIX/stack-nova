/**
 * Update screen: shown when a new version is ready (pwa.ts), never during a run.
 *
 * - the whole game is blurred and dimmed; in the centre, a panel: the new version, one sentence, a large
 *   « MISE À JOUR » button and an « i » button that opens the release notes (Nouveautés, Améliorations, Corrections);
 * - an important update (notes.importante) has no other choice; otherwise « Plus tard » hides it until the end of the
 *   next run or the next return to the app;
 * - after the tap: three real steps with their progress — the save is written and checked (the update is CANCELLED
 *   if it cannot be), the new version takes over, the game restarts; after the restart a short message confirms the
 *   version installed (and gives access to its notes again).
 *
 * The notes of the version being installed come from the NEW service worker (it carries them): available offline.
 */
export const UPDATE_RESTART_KEY = 'apercu0249.restart-after-update';
/** set just before the restart that follows an import (Game.bindTransfer): no intro for that restart */
export const IMPORT_RESTART_KEY = 'apercu0249.restart-after-import';
/** true once if the game restarts right after an import */
export function consumeImportMark() {
    try {
        const v = sessionStorage.getItem(IMPORT_RESTART_KEY);
        sessionStorage.removeItem(IMPORT_RESTART_KEY);
        return v !== null;
    }
    catch {
        return false;
    }
}
let mark;
/** the version installed by the update that just restarted the game, or null (read once per launch) */
export function consumeRestartMark() {
    if (mark === undefined) {
        try {
            mark = sessionStorage.getItem(UPDATE_RESTART_KEY);
            sessionStorage.removeItem(UPDATE_RESTART_KEY);
        }
        catch {
            mark = null;
        }
    }
    return mark;
}
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON_INFO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><rect x="11" y="10" width="2" height="7" rx="1" fill="currentColor"/><circle cx="12" cy="7" r="1.3" fill="currentColor"/></svg>';
const ICON_BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
function notesHtml(n) {
    const sec = (title, cls, items) => (items.length
        ? `<section class="upd-sec ${cls}"><h3>${title}</h3><ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>` : '');
    return sec('Nouveautés', 'is-new', n.nouveautes) + sec('Améliorations', 'is-better', n.ameliorations) + sec('Corrections', 'is-fix', n.corrections);
}
let current = null;
export function showUpdatePanel(notes, h) {
    if (current)
        return;
    const mandatory = notes?.importante !== false; // no notes (should not happen): treated as important
    const el = document.createElement('div');
    el.id = 'update-panel';
    el.className = 'upd';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'upd-title');
    el.innerHTML = `
    <div class="upd-card">
      <div class="upd-main">
        <img class="upd-logo" src="icons/icon-192.png" alt="" width="72" height="72">
        <p class="upd-kicker">${mandatory ? 'Mise à jour importante' : 'Nouvelle version disponible'}</p>
        <h2 id="upd-title">STACK NOVA ${notes ? esc(notes.version) : ''}</h2>
        <p class="upd-resume">${notes ? esc(notes.resume) : 'Une nouvelle version du jeu est prête.'}</p>
      </div>
      <div class="upd-notes" hidden>
        <header><button type="button" class="upd-back" aria-label="Retour">${ICON_BACK}</button><h3>Notes de version ${notes ? esc(notes.version) : ''}</h3></header>
        <div class="upd-notes-body" tabindex="0">${notes ? notesHtml(notes) : '<p>Notes indisponibles.</p>'}</div>
      </div>
      <div class="upd-actions">
        <button type="button" class="btn btn--lg btn--special upd-go">MISE À JOUR</button>
        <button type="button" class="upd-info" aria-label="Notes de version" aria-expanded="false" ${notes ? '' : 'disabled'}>${ICON_INFO}</button>
      </div>
      ${mandatory ? '' : '<button type="button" class="upd-later">Plus tard</button>'}
      <div class="upd-progress" hidden aria-live="polite">
        <div class="upd-ring" aria-hidden="true"><i></i></div>
        <ol class="upd-steps">
          <li data-s="save">Enregistrement de votre partie</li>
          <li data-s="install">Installation de la nouvelle version</li>
          <li data-s="restart">Redémarrage du jeu</li>
        </ol>
        <p class="upd-error" hidden></p>
      </div>
    </div>`;
    document.body.appendChild(el);
    const $ = (s) => el.querySelector(s);
    const card = $('.upd-card'), main = $('.upd-main'), notesEl = $('.upd-notes'), info = $('.upd-info');
    const go = $('.upd-go'), later = el.querySelector('.upd-later');
    const progress = $('.upd-progress'), actions = $('.upd-actions'), errorEl = $('.upd-error');
    let dismissed = false, running = false, wasActive = h.isRunActive();
    const visible = () => !running && !dismissed && !h.isRunActive();
    const sync = () => {
        const active = h.isRunActive();
        if (wasActive && !active && dismissed && !mandatory)
            dismissed = false; // end of a run: offered again
        wasActive = active;
        const show = running || visible();
        if (show !== !el.hidden) {
            el.hidden = !show;
            document.documentElement.classList.toggle('upd-open', show);
            h.coverGame?.(show);
            if (show && !running)
                go.focus({ preventScroll: true });
        }
    };
    el.hidden = true;
    sync();
    const timer = window.setInterval(sync, 400);
    const onVisible = () => { if (document.visibilityState === 'visible' && dismissed && !mandatory) {
        dismissed = false;
        sync();
    } };
    document.addEventListener('visibilitychange', onVisible);
    const toggleNotes = (open) => {
        notesEl.hidden = !open;
        main.hidden = open;
        card.classList.toggle('is-notes', open);
        info.setAttribute('aria-expanded', String(open));
        if (open)
            notesEl.querySelector('.upd-notes-body').scrollTop = 0;
    };
    info.addEventListener('click', () => toggleNotes(notesEl.hidden === true));
    $('.upd-back').addEventListener('click', () => { toggleNotes(false); info.focus(); });
    later?.addEventListener('click', () => { dismissed = true; sync(); });
    // nothing behind the panel receives taps or keys while it is shown
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('keydown', (e) => { if (e.key === 'Escape') {
        e.preventDefault();
        if (!notesEl.hidden)
            toggleNotes(false);
    } e.stopPropagation(); });
    const step = (s, state) => { const li = el.querySelector(`[data-s="${s}"]`); li.classList.remove('is-on', 'is-done', 'is-fail'); li.classList.add(`is-${state}`); };
    go.addEventListener('click', async () => {
        if (running || h.isRunActive())
            return;
        running = true;
        toggleNotes(false);
        main.hidden = false;
        actions.hidden = true;
        if (later)
            later.hidden = true;
        progress.hidden = false;
        errorEl.hidden = true;
        card.classList.add('is-running');
        progress.querySelectorAll('li').forEach((li) => li.classList.remove('is-on', 'is-done', 'is-fail'));
        const pause = (ms) => new Promise((r) => setTimeout(r, ms));
        step('save', 'on');
        await pause(250);
        if (!h.persist()) {
            // the save could not be written: never restart without it
            step('save', 'fail');
            errorEl.textContent = 'Votre partie n’a pas pu être enregistrée. La mise à jour est annulée : votre progression est intacte, réessayez plus tard.';
            errorEl.hidden = false;
            card.classList.remove('is-running');
            running = false;
            actions.hidden = false;
            if (later)
                later.hidden = false;
            return;
        }
        step('save', 'done');
        step('install', 'on');
        await h.install();
        step('install', 'done');
        step('restart', 'on');
        try {
            sessionStorage.setItem(UPDATE_RESTART_KEY, notes?.version ?? '');
        }
        catch { /* the intro will simply play */ }
        await pause(350);
        location.reload();
    });
    current = { el, close() { window.clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); el.remove(); document.documentElement.classList.remove('upd-open'); current = null; } };
}
/** after the restart of an update: « STACK NOVA x installée », with its notes one tap away */
export function showInstalledToast(notes) {
    const t = document.createElement('div');
    t.id = 'update-done';
    t.className = 'upd-toast';
    t.setAttribute('role', 'status');
    t.innerHTML = `<span><b>STACK NOVA ${esc(notes.version)}</b> installée</span><button type="button" class="upd-toast-more">Nouveautés</button>`;
    document.body.appendChild(t);
    let gone = false;
    const hide = () => { if (gone)
        return; gone = true; t.classList.add('is-out'); setTimeout(() => t.remove(), 400); };
    const timer = window.setTimeout(hide, 7000);
    t.querySelector('.upd-toast-more').addEventListener('click', () => {
        window.clearTimeout(timer);
        t.remove();
        gone = true;
        const v = document.createElement('div');
        v.className = 'upd';
        v.id = 'update-notes';
        v.setAttribute('role', 'dialog');
        v.setAttribute('aria-modal', 'true');
        v.setAttribute('aria-label', `Notes de version ${notes.version}`);
        v.innerHTML = `<div class="upd-card is-notes"><div class="upd-notes"><header><h3>Nouveautés de la version ${esc(notes.version)}</h3></header>
      <div class="upd-notes-body" tabindex="0">${notesHtml(notes)}</div></div>
      <div class="upd-actions"><button type="button" class="btn btn--lg btn--special upd-close">Continuer</button></div></div>`;
        document.body.appendChild(v);
        document.documentElement.classList.add('upd-open');
        const close = () => { v.remove(); document.documentElement.classList.remove('upd-open'); };
        v.querySelector('.upd-close').addEventListener('click', close);
        v.addEventListener('pointerdown', (e) => e.stopPropagation());
        v.querySelector('.upd-close').focus({ preventScroll: true });
    });
}
