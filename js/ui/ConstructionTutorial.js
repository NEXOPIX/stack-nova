import { BUILDING_REWARD, CITY_CHEST, STAR_REWARDS, VISUAL_STARS, cityOf } from '../modes/construction/cities.js';
import { WorldIds } from '../core/ids.js';
import { ITEM_BY_ID } from '../meta/catalog.js';
import { ICON, escapeHtml as esc, ic } from './art.js';
/**
 * Construction tutorial (v0.17): 5 short steps, « Suivant » then « Commencer ».
 * Shown automatically on the first discovery of the mode only (no Construction progress and never
 * shown before), and from the « ? » help button of the city screen at any time. Every number comes
 * from the game data (rewards, level 1 objectives, building thresholds): nothing is invented.
 * Seen = save.tutorials.construction (optional field; older saves just do not have it).
 */
const ID = 'construction';
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
const star = (n) => `<span class="ct-stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`;
export class ConstructionTutorial {
    constructor(meta, ui) {
        this.meta = meta;
        this.ui = ui;
        this.step = 0;
        $('ctuto').addEventListener('click', (e) => {
            const t = e.target.closest('[data-ct]');
            if (!t)
                return;
            if (t.dataset.ct === 'next') {
                this.ui.sfx('tab');
                this.go(this.step + 1);
            }
            else if (t.dataset.ct === 'prev') {
                this.ui.sfx('tab');
                this.go(this.step - 1);
            }
            else if (t.dataset.ct === 'start' || t.dataset.ct === 'skip')
                this.finish();
        });
    }
    /** first discovery: never shown and no Construction progress yet */
    shouldAutoShow() {
        if (this.meta.tutorialSeen(ID))
            return false;
        const w = this.meta.data.worlds[WorldIds.SPACE];
        const played = Object.values(w?.levels ?? {}).some((l) => (l?.stars ?? 0) > 0 || (l?.best ?? 0) > 0)
            || this.meta.data.runs.some((r) => r.mode === 'mode.construction');
        return !played;
    }
    open() {
        this.go(0);
        this.ui.open('ctuto');
    }
    finish() {
        this.meta.markTutorial(ID);
        if (this.ui.isOpen('ctuto'))
            this.ui.close('ctuto');
    }
    /** closed by the backdrop / Escape / ✕: counts as seen (never shown automatically again) */
    onClosed() {
        this.meta.markTutorial(ID);
    }
    steps() {
        const city = cityOf(WorldIds.SPACE);
        const l1 = city.levels[0];
        const b0 = city.buildings[0];
        const sprite = (v) => `<img class="ct-img" src="city/space/${b0.art}/s${v}@half.webp" alt="" decoding="async">`;
        const ex = ITEM_BY_ID.get(city.exclusive);
        const nb = city.buildings.length, nl = city.levels.length, per = nl / nb;
        return [
            {
                title: 'Reconstruis la ville',
                art: `<div class="ct-pair">${sprite(0)}<svg class="ic ct-arrow t-cyan"><use href="#ic-chev"/></svg>${sprite(6)}</div>`,
                body: `<p>${esc(city.name)} est en ruine. Ton objectif : remettre debout les <b>${nb} bâtiments</b> du ${esc(city.district.name)}.</p>
          <p>Chaque bâtiment se reconstruit grâce à <b>${per} missions</b>, soit <b>${nl} missions</b> en tout.</p>`,
            },
            {
                title: 'Une mission = une tour',
                art: `<div class="ct-goal"><span>${ic('tower', 'cyan')}</span><b class="num">${l1.target}</b><small>étages à atteindre<br>(mission 1)</small></div>`,
                body: `<p>On joue comme en mode Infini : <b>tapote</b> pour poser chaque bloc, le plus droit possible.</p>
          <p>Pour <b>réussir la mission</b>, atteins la hauteur demandée. La mission suivante se débloque aussitôt.</p>`,
            },
            {
                title: '1, 2 ou 3 étoiles',
                art: `<ul class="ct-rules">
            <li>${star(1)}<span>Atteindre la hauteur</span><em>${ICON.coin}+${STAR_REWARDS[1].coins}</em></li>
            <li>${star(2)}<span>… avec les placements parfaits demandés</span><em>${ICON.coin}+${STAR_REWARDS[2].coins}</em></li>
            <li>${star(3)}<span>… en gardant la largeur demandée</span><em>${ICON.gem}+${STAR_REWARDS[3].crystals}</em></li>
          </ul>`,
                body: `<p>Exemple, mission 1 : ${l1.target} étages, ${l1.perfects} parfaits, ${l1.widthPct} % de largeur.</p>
          <p>Chaque étoile ne rapporte <b>qu’une seule fois</b>.</p>`,
            },
            {
                title: 'Ce que tu gagnes',
                art: `<div class="ct-gains"><span>${ICON.coin}<small>pièces</small></span><span>${ICON.xp}<small>XP</small></span><span class="ct-perfect">${ic('check', 'success')}<small>Parfait 3/3</small></span></div>`,
                body: `<p>À la fin de chaque partie : les <b>pièces et l’XP</b> habituels, plus les récompenses des <b>nouvelles étoiles</b>.</p>
          <p>Avec 1 ou 2 étoiles, tu peux rejouer pour gagner les étoiles manquantes. À <b>3/3</b>, la mission est parfaite et validée pour de bon : elle ne se rejoue plus.</p>`,
            },
            {
                title: 'Tes victoires bâtissent la ville',
                art: `<div class="ct-steps">${[0, 1, 2, 3, 4, 5, 6].map((v) => `<i class="${v === 6 ? 'is-end' : ''}">${v + 1}</i>`).join('')}</div>`,
                body: `<p>Chaque mission réussie fait avancer le chantier du bâtiment, puis ses étoiles l’embellissent (${VISUAL_STARS.join(', ')} étoiles).</p>
          <p>Un bâtiment est <b>terminé à 9/9 étoiles</b> : ${ICON.coin}<b class="num">+${BUILDING_REWARD.coins}</b>. La ville à <b>${nl * 3}/${nl * 3}</b> : le titre « ${esc(ex?.name ?? '')} » et un coffre de ${ICON.coin}<b class="num">${fmt(CITY_CHEST.coins)}</b>, ${ICON.gem}<b class="num">${CITY_CHEST.crystals}</b> et un objet épique.</p>`,
            },
        ];
    }
    go(i) {
        const all = this.steps();
        this.step = Math.max(0, Math.min(all.length - 1, i));
        const s = all[this.step];
        const last = this.step === all.length - 1;
        $('ctuto-body').innerHTML = `
      <button class="btn--round btn--close modal-x" data-ct="skip" aria-label="Fermer le tutoriel"><svg><use href="#i-close"/></svg></button>
      <p class="ct-kicker">${ic('crane', 'gold')} Construction · ${this.step + 1}/${all.length}</p>
      <h2 id="ctuto-title">${s.title}</h2>
      <div class="ct-art">${s.art}</div>
      <div class="ct-text">${s.body}</div>
      <div class="ct-dots" aria-hidden="true">${all.map((_, k) => `<i class="${k === this.step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="ct-actions">
        ${this.step > 0 ? '<button class="btn btn--nav" data-ct="prev">Précédent</button>' : '<button class="btn btn--nav" data-ct="skip">Passer</button>'}
        ${last ? '<button class="btn btn--lg btn--play" data-ct="start"><span>Commencer</span></button>' : '<button class="btn btn--lg btn--special" data-ct="next"><span>Suivant</span></button>'}
      </div>`;
        setTimeout(() => $('ctuto-body').querySelector('[data-ct="next"],[data-ct="start"]')?.focus({ preventScroll: true }), 30);
    }
}
