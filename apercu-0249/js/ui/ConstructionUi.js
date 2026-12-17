import { BUILDING_REWARD, CITIES, STAR_REWARDS, VISUAL_STATES, cityOf, levelById, nextVisualGoal } from '../modes/construction/cities.js';
import { CityView, BuildingStage } from '../city/CityView.js';
import { decors } from '../meta/CityDecor.js';
import { ITEM_BY_ID, ITEMS } from '../meta/catalog.js';
import { CurrencyIds } from '../core/ids.js';
import { fitBox } from '../city/cityLayout.js';
import { medGround } from '../city/medievalLayout.js';
import { WorldIds } from '../core/ids.js';
import { ICON, ic } from './art.js';
import { buildingSvg, cityPanorama } from './cityArt.js';
/**
 * Career interface (Construction levels): home card, city screen (interactive district + buildings +
 * levels + decorations), level sheet, in-run objective panel, level result screen with the building's
 * construction animation. No game logic: every number comes from Meta / the level data, and every
 * reward was already granted (ledger) when shown here. City sprites are cached on demand: offline
 * without them, the built-in silhouettes are shown instead.
 */
const artBase = (world) => `city/${world.replace(/^world\./, '')}`;
const sprite = (world, b, v) => `${artBase(world)}/${b.art}/s${v}@half.webp`;
/** precached pictures of a city (La Métropole): card thumbnails and the static capture of the finished city */
const offlineThumb = (city, b, v) => `${city.offline}/${b.art}-s${v}.webp`;
const offlineCity = (city) => `<div class="cs-capture" data-cap="${city.world}"><img alt="${esc(city.district.name)}, ville terminée" decoding="async"></div>`;
/** the same picture of the city in ruins (state 0 everywhere): for a city that is not finished yet */
const offlineRuins = (city) => `<div class="cs-capture" data-cap="${city.world}" data-ruins><img alt="${esc(city.district.name)}, ville en ruines" decoding="async"></div>`;
/** what the city looks like before any mission: every building at state 0 */
const ruinStates = (city) => Object.fromEntries(city.buildings.map((b) => [b.id, 0]));
/**
 * Places each static capture so that the city lands exactly where the live view draws it (same framing:
 * fitBox of the same box), whatever the size of the slot: the picture covers the slot, only sky is cut.
 */
function placeCaptures(root = document) {
    root.querySelectorAll('.cs-capture[data-cap]').forEach((box) => {
        const city = cityOf(box.dataset.cap ?? '');
        const cap = box.hasAttribute('data-ruins') ? city?.ruins : city?.capture;
        const img = box.querySelector('img');
        if (!cap || !city || !img)
            return;
        const w = box.clientWidth, h = box.clientHeight;
        if (w < 2 || h < 2)
            return;
        const [x0, y0, x1, y1] = cap.box;
        let pic = cap.images[0], s, o;
        if (cap.padPortrait == null) {
            // finished city: wider than the city → the picture framed by the height, narrower → the one framed by the width
            pic = cap.images[w / h >= (x1 - x0) / (y1 - y0) ? 0 : 1];
            ({ s, o } = fitBox(cap.box, w, h, cap.pad));
        }
        else {
            // city in ruins (CityView.fit: the width padding differs in portrait): the first picture that covers the slot
            ({ s, o } = fitBox(cap.box, w, h, cap.pad, h > w ? cap.padPortrait : cap.pad));
            pic = cap.images.find((p) => {
                const k = s / p.s, l = o[0] - p.o[0] * k, t = o[1] - p.o[1] * k;
                return l <= 0.5 && t <= 0.5 && l + p.w * k >= w - 0.5 && t + p.h * k >= h - 0.5;
            }) ?? cap.images[cap.images.length - 1];
        }
        const k = s / pic.s;
        const src = `${city.offline}/${pic.file}`;
        if (img.getAttribute('src') !== src)
            img.src = src;
        Object.assign(img.style, { width: `${pic.w * k}px`, height: `${pic.h * k}px`, left: `${o[0] - pic.o[0] * k}px`, top: `${o[1] - pic.o[1] * k}px` });
    });
}
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const UNIVERSES = [
    { world: WorldIds.SPACE, name: 'Space City', tone: 'violet' },
    { world: WorldIds.METROPOLIS, name: 'Monde Moderne', tone: 'cobalt' },
    { world: WorldIds.DINO, name: 'Préhistoire', tone: 'gold' },
    { world: WorldIds.CYBER, name: 'Futuriste', tone: 'cyan' },
    { world: WorldIds.MEDIEVAL, name: 'Monde Médiéval', tone: 'magenta' },
];
/** Aubefort: night from 19:00 to 7:00, local time of the device (the player can switch by hand on the city view) */
export const nightByClock = (d = new Date()) => (d.getHours() >= 19 || d.getHours() < 7 ? 1 : 0);
const stars = (n, max = 3, cls = '') => `<span class="stars ${cls}" aria-label="${n} étoile${n > 1 ? 's' : ''} sur ${max}">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;
export class ConstructionUi {
    constructor(meta, ui, hooks) {
        this.meta = meta;
        this.ui = ui;
        this.hooks = hooks;
        this.world = WorldIds.SPACE;
        /** level shown in the run HUD */
        this.hudLevel = null;
        /** the district view: created once, its canvas is moved into each render of the city screen */
        this.city = null;
        this.cityBox = null;
        this.cityFailed = false;
        /** world of the current district view (one view per city: rebuilt when the player switches city) */
        this.cityWorld = '';
        this.stage = null;
        this.focusB = '';
        /** Aubefort: night chosen by hand for this session (null = follow the clock); never saved */
        this.nightPick = null;
        /** Aubefort: the clock is read again every 30 s while the city screen is shown (19:00 / 7:00 reached on screen) */
        this.clockTimer = 0;
        /* ================================================================ result */
        this.lastLevel = '';
        window.addEventListener('resize', () => placeCaptures($('construction-body')));
        $('construction').addEventListener('click', (e) => this.onCityClick(e));
        $('level').addEventListener('click', (e) => this.onLevelClick(e));
        $('cresult').addEventListener('click', (e) => this.onResultClick(e));
    }
    get c() {
        return this.meta.construction;
    }
    /* ================================================================ home card */
    refreshHome() {
        const city = cityOf(WorldIds.SPACE);
        const cs = this.c.cityStars(city.world);
        const cur = this.c.nextGoal(city.world) ?? this.c.current(city.world);
        $('bc-stars').textContent = `${cs.stars}/${cs.max}`;
        // « terminée » only at 36/36 stars (v0.17)
        $('bc-sub').textContent = cs.stars === cs.max ? `${city.name} terminée · ${cs.max}/${cs.max} étoiles` : `${city.name} · niveau ${cur?.level.n ?? 1}/${cs.total}`;
        const b = city.buildings.find((x) => x.id === cur?.level.building) ?? city.buildings[0];
        const art = $('bc-art');
        const v = this.c.visual(city.world, b.id);
        if (art.dataset.v !== `${b.id}:${v}`) {
            art.dataset.v = `${b.id}:${v}`;
            art.innerHTML = this.thumb(city.world, b, 'bc-img');
            this.fallbacks(art);
        }
    }
    /** illustrated thumbnail of a building in its current state (silhouette if the image is unavailable) */
    thumb(world, b, cls, v = this.c.visual(world, b.id)) {
        return `<img class="${cls}" src="${sprite(world, b, v)}" alt="" decoding="async" data-fb="${b.id}" data-fbs="${Math.min(3, this.c.stage(world, b.id))}" data-fbv="${v}">`;
    }
    fallbacks(root) {
        root.querySelectorAll('img[data-fb]').forEach((img) => img.addEventListener('error', () => {
            // any city (the home card shows Space City while another city may be open)
            const city = CITIES.find((c) => c.buildings.some((x) => x.id === img.dataset.fb));
            const b = city?.buildings.find((x) => x.id === img.dataset.fb);
            if (!city || !b)
                return;
            // La Métropole: the precached reduction of the real render (never a drawn silhouette)
            if (city.offline) {
                img.src = offlineThumb(city, b, Number(img.dataset.fbv ?? 0));
                return;
            }
            const span = document.createElement('span');
            span.className = `${img.className} is-fallback`;
            span.innerHTML = buildingSvg(b, Number(img.dataset.fbs ?? 0), { w: 70, h: 98 });
            img.replaceWith(span);
        }, { once: true }));
    }
    /** Career screen visibility: the city animation only runs while it is shown */
    onScreen(id) {
        if (id === 'construction') {
            this.city?.start();
        }
        else
            this.city?.stop();
        clearInterval(this.clockTimer);
        if (id === 'construction')
            this.clockTimer = window.setInterval(() => this.clockTick(), 30000);
        if (id !== 'cresult')
            this.stage?.stop();
        this.ambience();
    }
    /* ================================================================ city screen */
    openCity(world = this.world) {
        this.world = world;
        this.renderCity();
        this.ui.show('construction');
        $('construction-body').scrollTop = 0;
        // first discovery: the short tutorial; otherwise a completed city opens its chest once per session
        if (this.hooks.firstVisit())
            return;
        this.hooks.autoChest(this.world, 450);
    }
    renderCity() {
        const city = cityOf(this.world) ?? cityOf(WorldIds.SPACE);
        if (!this.c.canPlay(city.world)) {
            this.renderLocked(city);
            this.ambience();
            return;
        }
        const ls = this.c.levels(city.world);
        const cs = this.c.cityStars(city.world);
        // next objective: first mission not succeeded, else first one still missing stars (none: all perfect)
        const cur = this.c.nextGoal(city.world);
        const sum = this.c.summary(city.world);
        const activeB = city.buildings.findIndex((b) => b.id === cur?.level.building);
        const visuals = Object.fromEntries(city.buildings.map((b) => [b.id, this.c.visual(city.world, b.id)]));
        const pct = Math.round((cs.stars / cs.max) * 100);
        const worlds = this.worldTabs(city.world);
        const buildings = city.buildings.map((b, bi) => {
            const levels = ls.filter((l) => l.level.building === b.id);
            const v = visuals[b.id];
            const bStars = levels.reduce((s, l) => s + l.stars, 0);
            const cleared = levels.filter((l) => l.cleared).length;
            const goal = nextVisualGoal(cleared, bStars);
            // « Terminé » only with its 3 missions at 3 stars (9/9); a bonus received under the former rule stays acquired
            const done = this.c.buildingDone(city.world, b.id);
            const paid = this.meta.data.ledger[`construction:${b.id}`] !== undefined;
            const nodes = levels.map((l) => this.levelNode(l)).join('');
            return `<article class="cs-bld${v >= 6 ? ' is-done' : ''}${bi === activeB ? ' is-active' : ''}" data-bi="${bi}" data-b="${b.id}">
        <button class="cs-bld-art tap-press" data-focus="${b.id}" aria-label="Voir ${esc(b.name)} dans la ville">${this.thumb(city.world, b, 'cs-bld-img', v)}</button>
        <div class="cs-bld-main">
          <header><h3>${esc(b.name)}</h3><span class="cs-stage">${v >= 6 ? ic('check', 'success') : ''}Étape ${v + 1}/7 · ${esc(VISUAL_STATES[v])}</span></header>
          <div class="cs-vbar" aria-hidden="true">${Array.from({ length: 7 }, (_, i) => `<i class="${i <= v ? 'on' : ''}"></i>`).join('')}</div>
          <div class="cs-nodes">${nodes}</div>
          <footer><span>${stars(Math.round(bStars / 3), 3, 'sm')} <b class="num">${bStars}/9</b> étoiles</span><span class="cs-brw${done ? ' is-paid' : ''}">${done ? `${ic('check', 'success')}Terminé · ${bStars}/9` : paid ? 'Prime déjà reçue · objectif 9/9' : `${ICON.coin}<b class="num">+${BUILDING_REWARD.coins}</b> à 9/9 étoiles`}</span></footer>
          ${goal ? `<p class="cs-goal">${ic('crane', 'gold')}<span>Prochaine étape · <b>${esc(VISUAL_STATES[goal.state])}</b> : ${esc(goal.need)}</span></p>` : `<p class="cs-goal is-done">${ic('crown', 'gold')}<span>Bâtiment entièrement terminé</span></p>`}
        </div>
      </article>`;
        }).join('');
        // the decorations of the Career belong to the Port (Space City): La Métropole has its own traffic instead
        const dec = city.world === WorldIds.SPACE ? decors(this.meta.data) : [];
        const decorList = dec.map(({ def, have, unlocked }) => `<li class="${unlocked ? 'is-on' : ''}">
        ${ic(unlocked ? 'check' : 'lock', unlocked ? 'success' : 'steel')}
        <div><b>${esc(def.name)}</b><small>${unlocked ? esc(def.desc) : `${def.need.kind === 'achievements' ? 'Succès débloqués' : 'Missions quotidiennes accomplies'} : ${Math.min(have, def.need.n)}/${def.need.n}`}</small></div>
      </li>`).join('');
        const ex = ITEM_BY_ID.get(city.exclusive);
        const exOwned = ex ? this.meta.wallet.owns(ex.id) : false;
        $('construction-body').innerHTML = `
      <header class="cs-head">
        <button class="btn--round cs-back" data-act="back" aria-label="Retour à l’accueil"><svg class="ic flip"><use href="#ic-chev"/></svg></button>
        <div class="cs-title"><p class="cs-kicker">${ic('crane', 'gold')} Carrière · ${esc(city.name)}</p><h2>${esc(city.district.name)}</h2></div>
        <div class="cs-total">${ic('star', 'gold')}<b class="num">${cs.stars}</b><small>/${cs.max}</small></div>
        <button class="btn--round cs-help" data-act="help" aria-label="Aide : comment fonctionne la Construction">?</button>
      </header>
      ${this.hooks.chestReady(city.world) ? `<button class="cs-chest tap-press" data-act="chest">${ic('crown', 'gold', 'glow')}<span><b>Coffre de la ville</b><small>Ville terminée · ta récompense t’attend</small></span><svg class="ic"><use href="#ic-chev"/></svg></button>` : ''}
      <nav class="cs-worlds" aria-label="Villes">${worlds}</nav>
      <section class="cs-city">
        <div id="cs-city-slot" class="cs-city-slot"></div>
        <div class="cs-city-foot">
          <p>${esc(city.tagline)}</p>
          <div class="cs-prog"><span class="bar bar-gold"><i style="width:${pct}%"></i></span><b class="num">${cs.stars}/${cs.max}</b><small>étoiles</small></div>
          <ul class="cs-sum">
            <li><b class="num">${sum.succeeded}/${sum.missions}</b><small>missions réussies</small></li>
            <li><b class="num">${sum.perfect}/${sum.missions}</b><small>parfaites (3/3)</small></li>
            <li><b class="num">${sum.remaining}</b><small>${sum.remaining > 1 ? 'restantes' : 'restante'}</small></li>
            <li><b class="num">${sum.buildingsDone}/${sum.buildings}</b><small>bâtiments terminés</small></li>
          </ul>
          <p class="cs-next">${cur ? `${ic('target', 'cyan')}<span>Objectif suivant · <b>niveau ${cur.level.n}</b> · ${cur.cleared ? `${cur.stars}/3 étoiles, ${3 - cur.stars} à gagner` : 'à réussir'}</span>` : `${ic('crown', 'gold')}<span><b>Toutes les missions sont parfaites</b> · ville terminée</span>`}</p>
        </div>
      </section>
      ${cur ? `<button class="btn btn--lg btn--play cs-cta" data-level="${cur.level.id}"><span>Continuer</span><small>Niveau ${cur.level.n} · ${esc(city.buildings.find((b) => b.id === cur.level.building).name)}${cur.cleared ? ` · ${cur.stars}/3 ★` : ''}</small></button>` : ''}
      <div class="cs-blds">${buildings}</div>
      ${dec.length ? `<section class="cs-decor">
        <h3>${ic('spark', 'cyan')} Décors de la ville</h3>
        <p>Débloqués par vos succès et vos missions quotidiennes.</p>
        <ul>${decorList}</ul>
      </section>` : ''}
      ${ex ? `<section class="cs-excl${exOwned ? ' is-owned' : ''}">
        <span class="cs-excl-ic">${ic('crown', 'gold', 'glow')}</span>
        <div><b>${esc(ex.name)}</b><small>${exOwned ? 'Obtenu · titre exclusif' : `Titre exclusif · ${esc(city.district.whole ?? 'tout le Port')} à 3 étoiles (${cs.stars}/${cs.max})`}</small></div>
        ${exOwned ? ic('check', 'success') : ''}
      </section>` : ''}`;
        this.fallbacks($('construction-body'));
        this.mountCity(city, visuals, dec.map((d) => d.unlocked), activeB >= 0 ? city.buildings[activeB].id : city.buildings[0].id);
        this.ambience();
    }
    /** universe tabs: playable city, locked city (its theme is not owned yet), or universe to come */
    worldTabs(current) {
        return UNIVERSES.map((u) => {
            const exists = !!cityOf(u.world);
            const open = exists && this.c.canPlay(u.world);
            const on = u.world === current;
            const state = !exists ? 'Bientôt' : open ? '' : 'Verrouillée';
            return `<button class="tab cs-world${on ? ' is-on' : ''}${exists ? '' : ' is-soon'}${exists && !open ? ' is-locked' : ''}" ${exists ? `data-world="${u.world}"` : 'disabled'}>
        ${open ? ic('planet', u.tone) : ic('lock', 'steel')}<span>${esc(u.name)}</span>${state ? `<small>${state}</small>` : ''}</button>`;
        }).join('');
    }
    /** a city whose universe theme is not owned yet: how to unlock it (player level or shop), nothing playable */
    renderLocked(city) {
        this.city?.stop();
        if (city.unlockAfter) {
            this.renderLockedAfter(city);
            return;
        }
        const theme = ITEMS.find((i) => i.type === 'theme' && i.world === city.world);
        const lv = this.meta.level().level;
        const need = 12;
        const price = theme?.price?.coins ?? 0;
        const coins = this.meta.data.currencies[CurrencyIds.COIN] ?? 0;
        const ex = ITEM_BY_ID.get(city.exclusive);
        $('construction-body').innerHTML = `
      <header class="cs-head">
        <button class="btn--round cs-back" data-act="back" aria-label="Retour à l’accueil"><svg class="ic flip"><use href="#ic-chev"/></svg></button>
        <div class="cs-title"><p class="cs-kicker">${ic('crane', 'gold')} Carrière · ${esc(city.name)}</p><h2>${esc(city.district.name)}</h2></div>
        <div class="cs-total">${ic('lock', 'steel')}</div>
        <button class="btn--round cs-help" data-act="help" aria-label="Aide : comment fonctionne la Construction">?</button>
      </header>
      <nav class="cs-worlds" aria-label="Villes">${this.worldTabs(city.world)}</nav>
      <section class="cs-city cs-locked">
        <div class="cs-locked-art"><div id="cs-city-slot" class="cs-city-slot">${city.ruins ? offlineRuins(city) : ''}</div><span class="cs-locked-badge">${ic('lock', 'steel')} Ville verrouillée</span></div>
        <div class="cs-city-foot">
          <p>${esc(city.tagline)}</p>
          <ul class="cs-unlock">
            <li class="${lv >= need ? 'is-on' : ''}">${ic(lv >= need ? 'check' : 'star', lv >= need ? 'success' : 'gold')}<div><b>Atteindre le niveau ${need}</b><small>Niveau actuel : ${lv}/${need} · le thème ${esc(theme?.name ?? '')} est offert au niveau ${need}</small></div></li>
            ${theme && price ? `<li>${ICON.coin}<div><b>Ou acheter le thème ${esc(theme.name)}</b><small>${fmt(price)} pièces dans la boutique · vous en avez ${fmt(coins)}</small></div></li>` : ''}
          </ul>
          <p class="cs-next">${ic('target', 'cyan')}<span>${city.buildings.length} bâtiments · ${city.levels.length} missions · ${city.levels.length * 3} étoiles à gagner</span></p>
        </div>
      </section>
      ${this.hooks.openShop && theme && price ? `<button class="btn btn--lg btn--play cs-cta" data-act="shop"><span>Voir le thème dans la boutique</span><small>${esc(theme.name)} · ${fmt(price)} pièces</small></button>` : ''}
      <div class="cs-blds cs-blds-locked">${city.buildings.map((b) => `<article class="cs-bld is-locked" data-b="${b.id}">
        <span class="cs-bld-art">${city.offline ? `<img class="cs-bld-img" src="${offlineThumb(city, b, 0)}" alt="" decoding="async">` : this.thumb(city.world, b, 'cs-bld-img', 0)}</span>
        <div class="cs-bld-main"><header><h3>${esc(b.name)}</h3><span class="cs-stage">${ic('lock', 'steel')}Verrouillé</span></header><p class="cs-goal">${esc(b.states[0])}</p></div>
      </article>`).join('')}</div>
      ${ex ? `<section class="cs-excl"><span class="cs-excl-ic">${ic('crown', 'gold', 'glow')}</span><div><b>${esc(ex.name)}</b><small>Titre exclusif · ${esc(city.district.whole ?? 'tout le Port')} à 3 étoiles</small></div></section>` : ''}`;
        this.fallbacks($('construction-body'));
        placeCaptures($('construction-body'));
        // the real city as it stands before any mission: in ruins (no names, nothing to tap); the static capture stays if it cannot load
        this.mountCity(city, ruinStates(city), [], city.buildings[0].id, true);
    }
    /** a city opened by rebuilding another one (Aubefort after La Métropole): progress towards it, nothing playable */
    renderLockedAfter(city) {
        const pre = this.c.prerequisite(city);
        const prev = cityOf(pre.world);
        const open = this.c.canPlay(pre.world);
        const ex = ITEM_BY_ID.get(city.exclusive);
        const pName = esc(prev?.district.name ?? '');
        $('construction-body').innerHTML = `
      <header class="cs-head">
        <button class="btn--round cs-back" data-act="back" aria-label="Retour à l’accueil"><svg class="ic flip"><use href="#ic-chev"/></svg></button>
        <div class="cs-title"><p class="cs-kicker">${ic('crane', 'gold')} Carrière · ${esc(city.name)}</p><h2>${esc(city.district.name)}</h2></div>
        <div class="cs-total">${ic('lock', 'steel')}</div>
        <button class="btn--round cs-help" data-act="help" aria-label="Aide : comment fonctionne la Construction">?</button>
      </header>
      <nav class="cs-worlds" aria-label="Villes">${this.worldTabs(city.world)}</nav>
      <section class="cs-city cs-locked">
        <div class="cs-locked-art"><div id="cs-city-slot" class="cs-city-slot">${city.ruins ? offlineRuins(city) : ''}</div><span class="cs-locked-badge">${ic('lock', 'steel')} Ville verrouillée</span></div>
        <div class="cs-city-foot">
          <p>${esc(city.tagline)}</p>
          <ul class="cs-unlock">
            <li class="${pre.done ? 'is-on' : ''}">${ic(pre.done ? 'check' : 'crane', pre.done ? 'success' : 'gold')}<div><b>Reconstruire ${pName}</b><small>${open ? `Missions réussies : ${pre.succeeded}/${pre.missions} · les étoiles manquantes ne sont pas nécessaires` : `${pName} n’est pas encore ouverte (${esc(prev?.name ?? '')})`}</small></div></li>
          </ul>
          <p class="cs-next">${ic('target', 'cyan')}<span>${city.buildings.length} bâtiments · ${city.levels.length} missions · ${city.levels.length * 3} étoiles à gagner</span></p>
        </div>
      </section>
      ${prev && open ? `<button class="btn btn--lg btn--play cs-cta" data-world="${prev.world}"><span>Continuer</span><small>${pName} · ${pre.succeeded}/${pre.missions} missions réussies</small></button>` : ''}
      <div class="cs-blds cs-blds-locked">${city.buildings.map((b) => `<article class="cs-bld is-locked" data-b="${b.id}">
        <span class="cs-bld-art">${city.offline ? `<img class="cs-bld-img" src="${offlineThumb(city, b, 0)}" alt="" decoding="async">` : this.thumb(city.world, b, 'cs-bld-img', 0)}</span>
        <div class="cs-bld-main"><header><h3>${esc(b.name)}</h3><span class="cs-stage">${ic('lock', 'steel')}Verrouillé</span></header><p class="cs-goal">${esc(b.states[0])}</p></div>
      </article>`).join('')}</div>
      ${ex ? `<section class="cs-excl"><span class="cs-excl-ic">${ic('crown', 'gold', 'glow')}</span><div><b>${esc(ex.name)}</b><small>Titre exclusif · ${esc(city.district.whole ?? 'tout le Port')} à 3 étoiles</small></div></section>` : ''}`;
        this.fallbacks($('construction-body'));
        placeCaptures($('construction-body'));
        this.mountCity(city, ruinStates(city), [], city.buildings[0].id, true);
    }
    /** Aubefort: the night shown (hand choice of the session, else the clock) */
    nightNow() {
        return this.nightPick ?? nightByClock();
    }
    /** the interactive district (built once, moved into the freshly rendered screen) */
    mountCity(city, visuals, unlocked, active, preview = false) {
        const slot = document.getElementById('cs-city-slot');
        if (!slot)
            return;
        const key = preview ? `${city.world}#preview` : city.world;
        if (this.cityBox && this.cityWorld !== key) {
            // another city: its own district view
            this.city?.stop();
            this.cityBox.remove();
            this.cityBox = null;
            this.city = null;
            this.cityFailed = false;
        }
        if (this.cityFailed) {
            if (!preview) {
                slot.innerHTML = this.fallbackPanorama(city);
                placeCaptures(slot);
            }
            return;
        }
        if (!this.cityBox) {
            this.cityWorld = key;
            this.cityBox = document.createElement('div');
            this.cityBox.className = 'cs-cityview';
            this.cityBox.innerHTML = `<canvas aria-label="Vue de la ville : glissez pour vous déplacer, pincez pour zoomer, touchez un bâtiment"></canvas>
        <div class="cs-zoom"><button type="button" data-z="in" aria-label="Zoomer">+</button><button type="button" data-z="out" aria-label="Dézoomer">−</button><button type="button" data-z="fit" aria-label="Vue d’ensemble">⤢</button></div>
        <p class="cs-city-loading">Chargement de la ville…</p>`;
            const cv = this.cityBox.querySelector('canvas');
            const med = city.view?.theme === 'medieval';
            if (med)
                this.cityBox.querySelector('.cs-zoom').insertAdjacentHTML('beforeend', `<button type="button" data-z="night" class="cs-daynight" aria-label="Passer au jour ou à la nuit"></button>`);
            this.city = city.view
                ? new CityView(cv, artBase(city.world), city.buildings.map((b) => ({ id: b.id, art: b.art, name: b.name, at: b.at, size: b.size, height: b.height, ruinHeight: b.ruinHeight, labelAt: b.labelAt })), city.district.links.map((l) => ({ art: l.art, ends: l.ends, center: l.center, area: l.area })), city.view.theme)
                : new CityView(cv, artBase(city.world), city.buildings.map((b) => ({ id: b.id, art: b.art, name: b.name, at: b.at, size: b.size, height: b.height })), city.district.links.map((l) => ({ art: l.art, ends: l.ends, center: l.center })));
            if (city.view)
                this.city.streets = city.view.streets;
            if (med) {
                // Aubefort: townsfolk climb the humped bridge; the wider city (river) keeps its tips in view in portrait
                this.city.ground = medGround;
                this.city.ruinPortraitPad = 0.9;
                this.city.night = this.city.nightTarget = this.nightNow();
                this.dayNightButton();
            }
            if (preview)
                this.city.showLabels = false;
            else
                this.city.onSelect = (id) => { this.ui.sfx('tab'); this.city?.select(id); this.highlight(id); };
            this.cityBox.addEventListener('click', (e) => {
                const z = e.target.closest('[data-z]')?.dataset.z;
                if (!z || !this.city)
                    return;
                this.ui.sfx('tab');
                if (z === 'night') {
                    this.nightPick = this.nightNow() ? 0 : 1;
                    this.city.nightSpeed = 1 / 1.2;
                    this.city.nightTarget = this.nightPick;
                    this.dayNightButton();
                    this.ambience();
                    return;
                }
                if (z === 'in')
                    this.city.zoomBy(1.35);
                else if (z === 'out')
                    this.city.zoomBy(1 / 1.35);
                else
                    this.city.fit(true);
            });
            const view = this.city;
            const box = this.cityBox;
            // preview: the static capture stays in place until the live city is ready
            if (preview && city.offline)
                box.classList.add('is-pending');
            slot.appendChild(box);
            view.init(visuals).then(() => {
                box.querySelector('.cs-city-loading')?.remove();
                if (box.classList.contains('is-pending')) {
                    // cross-fade: the live city appears over the capture, at the same place and scale, then the capture goes
                    view.resize();
                    requestAnimationFrame(() => box.classList.add('is-in'));
                    window.setTimeout(() => { box.classList.remove('is-pending', 'is-in'); box.parentElement?.querySelector('.cs-capture')?.remove(); }, 700);
                }
                view.select(active);
                if (this.ui.current === 'construction')
                    view.start();
            }).catch(() => {
                this.cityFailed = true;
                view.stop();
                box.remove();
                const s2 = document.getElementById('cs-city-slot');
                if (s2 && !preview) {
                    s2.innerHTML = this.fallbackPanorama(city);
                    placeCaptures(s2);
                }
            });
        }
        else {
            slot.querySelector('.cs-capture')?.remove();
            slot.appendChild(this.cityBox);
            this.city.setStates(visuals, true);
            this.city.resize();
        }
        if (this.city) {
            this.city.decor = city.view?.theme === 'medieval'
                ? { garlands: false, shuttles: false, drones: false, aurora: false, walkers: true }
                : city.view
                    ? { garlands: false, shuttles: false, drones: false, aurora: false, traffic: true }
                    : { garlands: unlocked[0], shuttles: unlocked[1], drones: unlocked[2], aurora: unlocked[3] };
            // Aubefort: the clock may have passed 19:00 / 7:00 since the last visit (a slow dusk or dawn)
            if (city.view?.theme === 'medieval' && this.city.nightTarget !== this.nightNow()) {
                this.city.nightSpeed = 1 / 8;
                this.city.nightTarget = this.nightNow();
                this.dayNightButton();
            }
            if (this.city.loaded)
                this.city.select(this.focusB || active, !!this.focusB);
            this.focusB = '';
        }
    }
    /** Aubefort, screen left open: at 19:00 / 7:00 the city slowly turns to night / day (unless chosen by hand) */
    clockTick() {
        const city = cityOf(this.world);
        if (this.nightPick !== null || city?.view?.theme !== 'medieval' || !this.city || this.ui.current !== 'construction')
            return;
        const n = nightByClock();
        if (this.city.nightTarget === n)
            return;
        this.city.nightSpeed = 1 / 8;
        this.city.nightTarget = n;
        this.dayNightButton();
        this.ambience();
    }
    /** the sun / moon button of the Aubefort view shows what a tap will give */
    dayNightButton() {
        const b = this.cityBox?.querySelector('[data-z="night"]');
        if (!b)
            return;
        const n = this.nightNow();
        b.textContent = n ? '☀' : '☾';
        b.setAttribute('aria-label', n ? 'Passer au jour' : 'Passer à la nuit');
        b.title = n ? 'Jour' : 'Nuit';
    }
    /** the city ambience follows the screen: Aubefort plays its day / night bed, other cities none */
    ambience() {
        const city = cityOf(this.world);
        const on = this.ui.current === 'construction' && city?.view?.theme === 'medieval' && this.c.canPlay(city.world);
        this.onCityAmbience?.(on ? city.world : null, on ? this.nightNow() : 0);
    }
    fallbackPanorama(city) {
        // La Métropole, Aubefort: a static capture of the real city, honest about what it shows; the finished city
        // only once every building is finished, otherwise the city in ruins (never the final state before its time)
        if (city.offline) {
            const done = city.buildings.every((b) => this.c.visual(city.world, b.id) >= 6);
            if (done || !city.ruins)
                return `<div class="cs-city-offline">${offlineCity(city)}<small>Aperçu de ${esc(city.district.name)} terminée · votre chantier s’affichera à la prochaine connexion</small></div>`;
            return `<div class="cs-city-offline">${offlineRuins(city)}<small>Aperçu de ${esc(city.district.name)} en ruines · votre chantier réel s’affichera à la prochaine connexion</small></div>`;
        }
        const stages = city.buildings.map((b) => this.c.stage(city.world, b.id));
        return `<div class="cs-city-offline">${cityPanorama(city.buildings, stages, -1)}<small>Illustrations de la ville disponibles à la prochaine connexion</small></div>`;
    }
    /** a building tapped in the city: bring its card into view (no highlight effect since v0.17) */
    highlight(id) {
        document.querySelector(`.cs-bld[data-b="${id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    levelNode(l) {
        const state = !l.unlocked ? 'is-locked' : l.perfect ? 'is-cleared is-perfect' : l.cleared ? 'is-cleared' : 'is-open';
        return `<button class="cs-node card-tap ${state}" data-level="${l.level.id}" ${l.unlocked ? '' : 'aria-disabled="true"'} aria-label="Niveau ${l.level.n}${!l.unlocked ? ' (verrouillé)' : l.perfect ? ' : parfait, 3 étoiles sur 3' : ` : ${l.stars} étoile${l.stars > 1 ? 's' : ''} sur 3`}">
      <span class="cs-node-n">${l.unlocked ? l.level.n : ic('lock', 'steel')}</span>
      ${stars(l.stars, 3, 'xs')}
      ${l.perfect ? '<small class="cs-node-ok">Parfait</small>' : ''}
    </button>`;
    }
    onCityClick(e) {
        const t = e.target.closest('[data-act],[data-level],[data-world],[data-focus]');
        if (!t)
            return;
        if (t.dataset.act === 'back') {
            this.ui.sfx('close');
            this.hooks.back();
            return;
        }
        if (t.dataset.act === 'chest') {
            this.hooks.openChest(this.world);
            return;
        }
        if (t.dataset.act === 'help') {
            this.ui.sfx('open');
            this.hooks.tutorial();
            return;
        }
        if (t.dataset.act === 'shop') {
            this.ui.sfx('open');
            this.hooks.openShop?.();
            return;
        }
        if (t.dataset.focus) {
            this.ui.sfx('tab');
            this.city?.select(t.dataset.focus, true);
            document.querySelector('.cs-cityview')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        if (t.dataset.world) {
            this.ui.sfx('tab');
            this.world = t.dataset.world;
            this.renderCity();
            return;
        }
        if (t.dataset.level) {
            const v = this.c.level(t.dataset.level);
            if (!v?.unlocked) {
                this.ui.sfx('error');
                this.ui.toast('Terminez le niveau précédent pour débloquer celui-ci');
                return;
            }
            this.openLevel(v.level.id);
        }
    }
    /* ================================================================ level sheet */
    openLevel(levelId) {
        const f = levelById(levelId);
        const v = this.c.level(levelId);
        if (!f || !v)
            return;
        const { city, level } = f;
        const b = city.buildings.find((x) => x.id === level.building);
        const paid = (s) => this.meta.data.ledger[`construction:${levelId}:star${s}`] !== undefined;
        const rw = (s) => {
            const r = STAR_REWARDS[s];
            const val = r.coins ? `${ICON.coin}<b class="num">+${r.coins}</b>` : `${ICON.gem}<b class="num">+${r.crystals}</b>`;
            return `<span class="lv-rw${paid(s) ? ' is-paid' : ''}">${paid(s) ? `${ic('check', 'success')}obtenu` : val}</span>`;
        };
        const vNow = this.c.visual(city.world, b.id);
        const vAfter = this.c.visualIf(levelId, 3);
        $('level-body').innerHTML = `
      <button class="btn--round btn--close modal-x" data-close aria-label="Fermer"><svg><use href="#i-close"/></svg></button>
      <p class="lv-kicker">${ic('crane', 'gold')} ${esc(city.name)} · niveau ${level.n}/${city.levels.length}</p>
      <h2 id="level-title">${esc(b.name)}</h2>
      <p class="lv-step">Bâtiment : étape ${vNow + 1}/7 · <b>${esc(VISUAL_STATES[vNow])}</b></p>
      <div class="lv-art${vAfter > vNow ? '' : ' is-single'}">
        <div class="lv-art-b">${this.thumb(city.world, b, 'lv-img', vNow)}<small>Aujourd’hui</small></div>
        ${vAfter > vNow ? `<svg class="ic lv-arrow t-cyan"><use href="#ic-chev"/></svg>
        <div class="lv-art-b is-after">${this.thumb(city.world, b, 'lv-img', vAfter)}<small>Avec 3 étoiles · ${esc(VISUAL_STATES[vAfter])}</small></div>` : ''}
      </div>
      <ul class="lv-goals">
        <li class="${v.stars >= 1 ? 'is-done' : ''}"><span class="lv-s">${stars(1, 1)}</span><span>Atteindre <b>${level.target} étages</b></span>${rw(1)}</li>
        <li class="${v.stars >= 2 ? 'is-done' : ''}"><span class="lv-s">${stars(2, 2)}</span><span>… avec <b>${level.perfects} placements parfaits</b></span>${rw(2)}</li>
        <li class="${v.stars >= 3 ? 'is-done' : ''}"><span class="lv-s">${stars(3, 3)}</span><span>… en gardant <b>${level.widthPct} %</b> de la largeur</span>${rw(3)}</li>
      </ul>
      <p class="lv-hint">${ic('spark', 'cyan')}${esc(level.hint)}</p>
      ${v.best ? `<p class="lv-best">Meilleur résultat : ${stars(v.stars, 3, 'sm')} · ${v.best} étages</p>` : ''}
      ${v.perfect
            ? `<p class="lv-perfect">${ic('check', 'success')}<span><b>Parfait · 3/3 étoiles</b><small>Mission définitivement validée : elle ne peut plus être rejouée.</small></span></p>`
            : `<button class="btn btn--lg btn--play" data-play="${level.id}"><span>${v.cleared ? `Rejouer · ${3 - v.stars} étoile${3 - v.stars > 1 ? 's' : ''} à gagner` : 'Construire'}</span></button>
      <p class="lv-note">Chaque étoile ne rapporte qu’une fois. Rejouer rapporte les gains habituels d’une partie. À 3 étoiles, la mission est validée et se ferme.</p>`}`;
        this.fallbacks($('level-body'));
        this.ui.open('level');
    }
    onLevelClick(e) {
        // the ✕ of the sheet is rendered with the content: it was never wired (fixed in v0.17)
        if (e.target.closest('[data-close]')) {
            this.ui.close('level');
            return;
        }
        const t = e.target.closest('[data-play]');
        if (!t)
            return;
        if (this.c.level(t.dataset.play)?.perfect)
            return;
        this.ui.close('level');
        this.hooks.play(t.dataset.play);
    }
    /* ================================================================ in-run objective */
    startHud(level) {
        this.hudLevel = level;
        $('hud-goal').hidden = !level;
        $('hud').classList.toggle('is-construction', !!level);
        if (!level)
            return;
        const f = levelById(level.id);
        $('hg-name').textContent = `Niveau ${level.n} · ${f.city.buildings.find((b) => b.id === level.building).name}`;
        $('hg-t').textContent = String(level.target);
        this.updateHud(0, 0, 1);
    }
    updateHud(height, perfects, widthRatio) {
        const l = this.hudLevel;
        if (!l)
            return;
        $('hg-h').textContent = String(Math.min(height, l.target));
        $('hg-bar').style.width = `${Math.min(100, (height / l.target) * 100)}%`;
        $('hg-s2-t').textContent = `${Math.min(perfects, l.perfects)}/${l.perfects} parfaits`;
        $('hg-s2').classList.toggle('is-ok', perfects >= l.perfects);
        const w = Math.round(widthRatio * 100);
        $('hg-s3-t').textContent = `largeur ${w} % (≥ ${l.widthPct})`;
        $('hg-s3').classList.toggle('is-ok', w >= l.widthPct);
        $('hg-s3').classList.toggle('is-lost', w < l.widthPct);
    }
    showResult(r) {
        this.lastLevel = r.levelId;
        const f = levelById(r.levelId);
        if (!f)
            return;
        const { city, level } = f;
        const b = city.buildings.find((x) => x.id === level.building);
        const o = r.outcome;
        const runStars = o?.stars ?? 0;
        const lat = Math.max(0, Math.min(0.25, r.audioLatency ?? 0));
        const next = city.levels.find((l) => l.n === level.n + 1);
        const vBefore = o?.visualBefore ?? this.c.visual(city.world, b.id);
        const vAfter = o?.visualAfter ?? vBefore;
        const built = vAfter > vBefore;
        const title = !r.cleared ? 'La tour s’est effondrée' : vAfter >= 6 && built ? 'Bâtiment terminé !' : built ? 'Le chantier avance !' : 'Objectif atteint !';
        const crit = [
            { ok: r.cleared, label: `${level.target} étages`, val: `${Math.min(r.height, level.target)}/${level.target}` },
            { ok: r.cleared && r.perfects >= level.perfects, label: `parfaits ≥ ${level.perfects}`, val: `${r.perfects}` },
            { ok: r.cleared && r.widthPct >= level.widthPct, label: `largeur ≥ ${level.widthPct} %`, val: `${r.widthPct} %` },
        ];
        const gains = [];
        if (r.coins)
            gains.push(`<span class="rw rw-coin">${ICON.coin}<b class="num">+${fmt(r.coins)}</b></span>`);
        if (r.crystals)
            gains.push(`<span class="rw rw-gem">${ICON.gem}<b class="num">+${r.crystals}</b></span>`);
        if (r.xp)
            gains.push(`<span class="rw rw-xp"><i class="xp-tag">XP</i><b class="num">+${r.xp}</b></span>`);
        const bonus = [];
        if (o?.newStars.length) {
            bonus.push(`<li>${stars(o.newStars.length, o.newStars.length, 'sm')}<span>Nouvelle${o.newStars.length > 1 ? 's' : ''} étoile${o.newStars.length > 1 ? 's' : ''}</span><span class="cr-b-v">${o.starGrant.coins ? `${ICON.coin}<b class="num">+${o.starGrant.coins}</b>` : ''}${o.starGrant.crystals ? ` ${ICON.gem}<b class="num">+${o.starGrant.crystals}</b>` : ''}</span></li>`);
        }
        if (o?.buildingGrant)
            bonus.push(`<li>${ic('tower', 'cyan')}<span>${esc(b.name)} terminé</span><span class="cr-b-v">${ICON.coin}<b class="num">+${o.buildingGrant.coins}</b></span></li>`);
        if (o?.cityGrant) {
            const ex = ITEM_BY_ID.get(city.exclusive);
            // a city with its own view says its own name (Aubefort, La Métropole): « Monde Médiéval à 3 étoiles » broke on 3 lines (audit A1)
            bonus.push(`<li class="is-excl">${ic('crown', 'gold', 'glow')}<span>${esc(city.view ? city.district.name : city.name)} à 3 étoiles</span><span class="cr-b-v">Titre « ${esc(ex?.name ?? '')} »</span></li>`);
        }
        // v0.17 buttons: never relaunch a perfect mission; when everything is perfect, back to the city
        const nowPerfect = !!this.c.level(level.id)?.perfect;
        const nextV = next ? this.c.level(next.id) : undefined;
        const goal = this.c.nextGoal(city.world);
        const bName = (id) => esc(city.buildings.find((x) => x.id === id).name);
        let primary = '';
        if (r.cleared && nextV?.playable)
            primary = `<button class="btn btn--lg btn--play" data-act="next" data-level="${nextV.level.id}"><span>Niveau suivant</span><small>${nextV.level.n} · ${bName(nextV.level.building)}</small></button>`;
        else if (nowPerfect && goal)
            primary = `<button class="btn btn--lg btn--play" data-act="next" data-level="${goal.level.id}"><span>Continuer</span><small>Niveau ${goal.level.n} · ${bName(goal.level.building)}${goal.cleared ? ` · ${goal.stars}/3 ★` : ''}</small></button>`;
        else if (!goal)
            primary = `<button class="btn btn--lg btn--play" data-act="city"><span>Revenir à la ville</span><small>Toutes les missions sont parfaites</small></button>`;
        const replay = nowPerfect ? '' : `<button class="btn ${primary ? 'btn--nav' : 'btn--lg btn--special'}" data-act="replay" data-level="${level.id}"><span>${r.cleared ? 'Rejouer' : 'Réessayer'}</span></button>`;
        const cityBtn = !goal ? '' : `<button class="btn btn--nav" data-act="city">${ic('crane', 'gold')}Voir la ville</button>`;
        const actions = primary + replay + cityBtn;
        $('cresult-body').innerHTML = `
      <p class="cr-kicker">${ic('crane', 'gold')} ${esc(city.name)} · niveau ${level.n} · ${esc(b.name)}</p>
      <h2 class="cr-title ${r.cleared ? 'is-win' : 'is-fail'}">${title}</h2>
      ${r.cleared ? `<div class="cr-stars">${[1, 2, 3].map((s) => `<i class="cr-star${s <= runStars ? ' on' : ''}" style="--d:${(0.25 + s * 0.35 + lat).toFixed(3)}s">★</i>`).join('')}</div>` : `<p class="cr-fail-sub">${Math.min(r.height, level.target)} / ${level.target} étages · encore ${Math.max(0, level.target - r.height)} pour réussir</p>`}
      <div class="cr-art${built ? ' is-built' : ''}">
        <canvas class="cr-canvas" aria-label="${esc(b.name)}"></canvas>
        <span class="cr-stage">${built ? `<b>Nouvelle étape</b> · ` : ''}${esc(VISUAL_STATES[vAfter])} · ${vAfter + 1}/7</span>
      </div>
      <ul class="cr-crit">${crit.map((c, i) => `<li class="${c.ok ? 'is-ok' : ''}">${stars(i + 1, i + 1, 'xs')}<span>${c.label}</span><b class="num">${c.val}</b></li>`).join('')}</ul>
      ${bonus.length ? `<ul class="cr-bonus">${bonus.join('')}</ul>` : ''}
      ${gains.length ? `<div class="cr-gains"><small>Gains de la partie</small><div>${gains.join('')}</div></div>` : ''}
      ${nowPerfect ? `<p class="cr-perfect">${ic('check', 'success')}<span><b>Parfait · 3/3 étoiles</b> · mission définitivement validée</span></p>` : ''}
      <div class="cr-actions">${actions}</div>`;
        this.ui.show('cresult');
        // the run that completed the city (always a 3★ run): the chest opens once the whole victory cue has ended.
        // 1★ / 2★ results never open it from here (it stays available on the city screen).
        if (r.cleared && runStars === 3 && this.hooks.chestReady(city.world)) {
            this.hooks.autoChest(city.world, Math.max(2600, (r.celebrationMs ?? 0) + Math.round(lat * 1000) + 250));
        }
        const cv = document.querySelector('#cresult-body .cr-canvas');
        if (cv) {
            this.stage?.stop();
            this.stage = city.view ? new BuildingStage(cv, artBase(city.world), city.view.theme) : new BuildingStage(cv, artBase(city.world));
            if (city.view?.theme === 'medieval')
                this.stage.night = this.nightNow();
            this.stage.play(b.art, vBefore, vAfter, 1.1).catch(() => {
                // offline without the illustrations: the built-in silhouette
                cv.replaceWith(Object.assign(document.createElement('span'), { className: 'cr-fallback', innerHTML: city.offline
                        ? `<img src="${offlineThumb(city, b, vAfter)}" alt="" width="120" height="${Math.round(120 * 1.45)}">`
                        : buildingSvg(b, Math.min(3, o?.stageAfter ?? 0), { w: 120, h: 168 }) }));
            });
        }
    }
    onResultClick(e) {
        const t = e.target.closest('[data-act]');
        if (!t)
            return;
        if (t.dataset.act === 'city') {
            const f = levelById(this.lastLevel);
            this.focusB = f?.level.building ?? '';
            this.openCity(f?.city.world ?? this.world);
            return;
        }
        if (t.dataset.level && this.c.level(t.dataset.level)?.playable)
            this.hooks.play(t.dataset.level);
    }
    cityName(world) {
        return cityOf(world)?.name ?? '';
    }
    cityOfLevel(levelId) {
        return levelById(levelId)?.city;
    }
}
