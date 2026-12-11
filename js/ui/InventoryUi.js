import { mountFxPreviews } from '../fx/FxPreview.js';
import { ITEMS, ITEM_BY_ID, RARITY_LABEL, TYPE_LABEL } from '../meta/catalog.js';
import { BONUS_ICON, ICON, escapeHtml, ic } from './art.js';
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
const CATS = [
    { id: 'banner', label: 'Bannières', icon: 'flag', tone: 'magenta' },
    { id: 'avatar', label: 'Avatars', icon: 'person', tone: 'violet' },
    { id: 'frame', label: 'Cadres', icon: 'frame', tone: 'cobalt' },
    { id: 'cosmetic', label: 'Cosmétiques', icon: 'spark', tone: 'cyan' },
    { id: 'bonus', label: 'Bonus', icon: 'bolt', tone: 'gold' },
];
const SUBS = [
    { id: 'all', label: 'Tout', types: ['skin', 'fxBuild', 'fxBreak', 'fxWin', 'theme', 'title', 'badge'] },
    { id: 'skin', label: 'Skins de tour', types: ['skin'] },
    { id: 'fx', label: 'Effets', types: ['fxBuild', 'fxBreak', 'fxWin'] },
    { id: 'theme', label: 'Thèmes', types: ['theme'] },
    { id: 'title', label: 'Titres', types: ['title'] },
    { id: 'badge', label: 'Badges', types: ['badge'] },
];
const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];
const RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
/** how the item was obtained (recorded since v0.7) */
const HOW_LABEL = {
    starter: 'Offert au départ', shop: 'Boutique', event: 'Événement', progression: 'Progression (niveau)',
    mission: 'Mission', calendar: 'Calendrier', chest: 'Courrier de la semaine', achievement: 'Succès', construction: 'Carrière', other: 'Récompense',
};
/**
 * Collection inventory: every cosmetic the player owns or can still get, grouped by category,
 * filtered by rarity and state, with collection progress and a detail sheet (provenance, equip).
 * It reads the existing inventory / ledger and equips through Meta — no parallel system.
 */
export class InventoryUi {
    constructor(ui, meta, fb, hooks) {
        this.ui = ui;
        this.meta = meta;
        this.fb = fb;
        this.hooks = hooks;
        this.cat = 'banner';
        this.sub = 'all';
        this.rarity = 'all';
        this.state = 'all';
        this.detailId = null;
        $('inventory-body').addEventListener('click', (e) => this.onClick(e));
        $('item-body').addEventListener('click', (e) => this.onDetailClick(e));
    }
    /** opens the inventory on a category (used by the profile's customisation rows) */
    open(cat, sub = 'all') {
        this.cat = cat;
        this.sub = sub;
        this.rarity = 'all';
        this.state = 'all';
        this.ui.show('inventory');
    }
    /* ------------------------------------------------------------------ data */
    typesOf(cat, sub = 'all') {
        if (cat === 'cosmetic')
            return SUBS.find((s) => s.id === sub).types;
        return [cat];
    }
    /** collection members of a category: '.none' placeholders and the photo slot are not collectibles */
    members(cat, sub = 'all') {
        const types = this.typesOf(cat, sub);
        const w = this.meta.wallet;
        return ITEMS.filter((it) => types.includes(it.type) && !it.id.endsWith('.none') && it.id !== 'avatar.photo'
            && (!it.retired || w.owns(it.id)));
    }
    owns(it) {
        return it.type === 'bonus' ? this.meta.wallet.bonusCount(it.id) > 0 : this.meta.wallet.owns(it.id);
    }
    isEquipped(it) {
        return it.type !== 'bonus' && this.meta.equipped(it.type) === it.id;
    }
    /** collection progress: bonuses are consumables, not part of the collection count */
    progress(cat) {
        const cats = cat ? [cat] : CATS.filter((c) => c.id !== 'bonus').map((c) => c.id);
        let owned = 0;
        let total = 0;
        for (const c of cats) {
            if (c === 'bonus')
                continue;
            const list = this.members(c).filter((it) => !it.retired);
            total += list.length;
            owned += list.filter((it) => this.meta.wallet.owns(it.id)).length;
        }
        return { owned, total };
    }
    /* ------------------------------------------------------------------ render */
    render() {
        const all = this.progress();
        const pct = all.total ? Math.round((all.owned / all.total) * 100) : 0;
        let list = this.members(this.cat, this.sub);
        if (this.rarity !== 'all')
            list = list.filter((it) => it.rarity === this.rarity);
        if (this.state === 'owned')
            list = list.filter((it) => this.owns(it));
        if (this.state === 'locked')
            list = list.filter((it) => !this.owns(it));
        list.sort((a, b) => Number(this.owns(b)) - Number(this.owns(a)) || RANK[a.rarity] - RANK[b.rarity] || a.name.localeCompare(b.name, 'fr'));
        const present = new Set(this.members(this.cat, this.sub).map((it) => it.rarity));
        const catP = this.progress(this.cat);
        const photo = this.cat === 'avatar' && (this.state !== 'locked') && (this.rarity === 'all' || this.rarity === 'common')
            ? this.photoCard() : '';
        $('inventory-body').innerHTML = `
      <header class="panel-head inv-head">
        <h2>Inventaire</h2>
        <div class="inv-total"><span class="num"><b>${all.owned}</b> / ${all.total}</span> objets de collection · <b class="num">${pct} %</b></div>
        <span class="bar bar-cyan inv-bar"><i style="width:${pct}%"></i></span>
      </header>
      <div class="seg-row inv-cats" role="tablist">${CATS.map((c) => {
            const p = this.progress(c.id);
            const count = c.id === 'bonus' ? this.bonusTotal() : `${p.owned}/${p.total}`;
            return `<button class="tab inv-cat ${c.id === this.cat ? 'on' : ''}" role="tab" aria-selected="${c.id === this.cat}" data-cat="${c.id}">${ic(c.icon, c.tone)}<span>${c.label}</span><small class="num">${count}</small></button>`;
        }).join('')}</div>
      ${this.cat === 'cosmetic' ? `<div class="chip-row">${SUBS.map((s) => `<button class="tab mini-chip ${s.id === this.sub ? 'on' : ''}" data-sub="${s.id}">${s.label}</button>`).join('')}</div>` : ''}
      ${this.cat !== 'bonus' ? `
      <div class="inv-progress pcard">
        <div class="inv-progress-top"><b>${CATS.find((c) => c.id === this.cat).label}</b><span class="num">${catP.owned} / ${catP.total}</span></div>
        <span class="bar inv-bar"><i style="width:${catP.total ? Math.round((catP.owned / catP.total) * 100) : 0}%"></i></span>
        <div class="rar-row">${RARITIES.filter((r) => present.has(r)).map((r) => {
            const m = this.members(this.cat, this.sub).filter((it) => it.rarity === r && !it.retired);
            const o = m.filter((it) => this.meta.wallet.owns(it.id)).length;
            return `<button class="tab rar-chip rc-${r} ${this.rarity === r ? 'on' : ''}" data-rarity="${r}" aria-pressed="${this.rarity === r}"><i></i>${RARITY_LABEL[r]} <span class="num">${o}/${m.length}</span></button>`;
        }).join('')}${this.rarity !== 'all' ? '<button class="tab rar-chip rc-all" data-rarity="all">Toutes</button>' : ''}</div>
      </div>
      <div class="segmented seg3" role="radiogroup" aria-label="État">
        ${['all', 'owned', 'locked'].map((s) => `<button role="radio" aria-checked="${this.state === s}" data-state="${s}">${s === 'all' ? 'Tous' : s === 'owned' ? 'Possédés' : 'À obtenir'}</button>`).join('')}
      </div>` : '<p class="muted inv-help">Les bonus se consomment en partie : leur quantité ne baisse que lorsque vous les utilisez.</p>'}
      <div class="grid ${this.cat === 'banner' ? 'inv-grid-wide' : ''}">${photo}${list.map((it) => this.card(it)).join('') || '<p class="muted center inv-empty">Aucun objet ici.</p>'}</div>`;
    }
    bonusTotal() {
        return `×${ITEMS.filter((i) => i.type === 'bonus').reduce((s, i) => s + this.meta.wallet.bonusCount(i.id), 0)}`;
    }
    card(it) {
        const own = this.owns(it);
        const eq = this.isEquipped(it);
        if (it.type === 'bonus') {
            const n = this.meta.wallet.bonusCount(it.id);
            return `<button class="inv-item item card-tap r-${it.rarity} ${n ? 'is-owned' : 'is-empty'}" data-id="${it.id}">
        <div class="item-art"><span class="bonus-art r-${it.rarity}">${BONUS_ICON[it.id] ?? ''}</span><span class="qty num">×${n}</span></div>
        <p class="item-name">${escapeHtml(it.name)}</p>
        <p class="inv-rar">${RARITY_LABEL[it.rarity]}</p>
        <span class="inv-state ${n ? 'st-own' : 'st-lock'}">${n ? 'En stock' : 'Épuisé'}</span></button>`;
        }
        return `<button class="inv-item item card-tap r-${it.rarity} ${own ? 'is-owned' : 'is-locked'} ${eq ? 'is-equipped' : ''} t-${it.type}" data-id="${it.id}">
      <div class="item-art">${this.hooks.preview(it)}</div>
      <p class="item-name">${escapeHtml(it.name)}</p>
      <p class="inv-rar">${this.cat === 'cosmetic' ? `${TYPE_LABEL[it.type]} · ` : ''}${RARITY_LABEL[it.rarity]}</p>
      ${eq ? `<span class="inv-state st-eq">${ICON.check}Équipé</span>` : own ? '<span class="inv-state st-own">Possédé</span>' : `<span class="inv-state st-lock">${ICON.lock}Non possédé</span>`}</button>`;
    }
    photoCard() {
        const eq = this.meta.data.profile.avatar === 'avatar.photo';
        return `<button class="inv-item item card-tap r-common is-owned ${eq ? 'is-equipped' : ''}" data-act="photo">
      <div class="item-art"><span class="avatar av-md photo-slot">${ICON.camera}</span></div>
      <p class="item-name">Ma photo</p><p class="inv-rar">Personnel</p>
      ${eq ? `<span class="inv-state st-eq">${ICON.check}Équipé</span>` : '<span class="inv-state st-own">Importer</span>'}</button>`;
    }
    /* ------------------------------------------------------------------ detail sheet */
    provenance(it) {
        const d = this.meta.data;
        const rows = [];
        if (it.type === 'bonus') {
            rows.push({ label: 'Quantité', value: `×${this.meta.wallet.bonusCount(it.id)}` });
            rows.push({ label: 'Provenance', value: 'Boutique, missions, courrier et niveaux' });
            return rows;
        }
        if (this.meta.wallet.owns(it.id)) {
            const how = d.inventory.how?.[it.id];
            const at = d.inventory.owned[it.id];
            const when = at && at > 1e12 ? new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
            const origin = how ? HOW_LABEL[how] : it.starter ? HOW_LABEL.starter : it.retired ? 'Collection d’origine' : 'Acquis avant le suivi de provenance';
            rows.push({ label: 'Obtenu', value: when && !it.starter ? `${origin} · ${when}` : origin });
        }
        else {
            const ways = [];
            if (it.source && !/^Boutique/.test(it.source))
                ways.push(it.source);
            if (it.price && this.meta.shop.available(it, new Date(this.meta.now())))
                ways.push(`Boutique · ${it.price.diamonds ? `${fmt(it.price.diamonds)} diamants` : `${fmt(it.price.coins ?? 0)} pièces`}`);
            else if (it.limited)
                ways.push(`Événement « ${it.limited.label} » (${it.limited.from.split('-').reverse().join('/')} – ${it.limited.to.split('-').reverse().join('/')})`);
            rows.push({ label: 'Pour l’obtenir', value: ways.join(' ou ') || it.source });
        }
        rows.push({ label: 'Catégorie', value: TYPE_LABEL[it.type] });
        return rows;
    }
    openDetail(id) {
        const it = ITEM_BY_ID.get(id);
        if (!it)
            return;
        this.detailId = id;
        this.renderDetail();
        this.ui.open('item');
    }
    renderDetail() {
        const it = ITEM_BY_ID.get(this.detailId ?? '');
        if (!it)
            return;
        const own = this.owns(it);
        const eq = this.isEquipped(it);
        const canUnequip = eq && (it.type === 'title' || it.type === 'badge' || it.type === 'frame') && !it.id.endsWith('.none');
        let actions = '';
        if (it.type === 'bonus')
            actions = `<button class="btn btn--nav" data-b="shop">${ic('bag', 'cyan')}Voir en boutique</button>`;
        else if (own && !eq)
            actions = `<button class="btn btn--lg btn--md btn--special" data-b="equip">Équiper</button>`;
        else if (canUnequip)
            actions = `<button class="btn btn--nav" data-b="unequip">Retirer</button>`;
        else if (!own && it.price)
            actions = `<button class="btn btn--lg btn--md btn--special" data-b="shop">Voir en boutique</button>`;
        $('item-body').innerHTML = `
      <header class="card-head"><span></span><button class="btn--round btn--close" data-b="close" aria-label="Fermer"><svg><use href="#i-close"/></svg></button></header>
      <div class="item-sheet-art r-${it.rarity}">${it.type === 'bonus' ? `<span class="bonus-art r-${it.rarity}">${BONUS_ICON[it.id] ?? ''}</span>` : this.hooks.preview(it)}</div>
      <span class="rar-pill rc-${it.rarity}">${RARITY_LABEL[it.rarity]}</span>
      <h2 id="item-title">${escapeHtml(it.name)}</h2>
      <p class="item-desc">${escapeHtml(it.desc || TYPE_LABEL[it.type])}</p>
      <p class="item-state ${eq ? 'st-eq' : own ? 'st-own' : 'st-lock'}">${eq ? `${ICON.check}Équipé` : own ? (it.type === 'bonus' ? 'En stock' : 'Possédé · débloqué définitivement') : `${ICON.lock}Non possédé`}</p>
      <dl class="item-info">${this.provenance(it).map((r) => `<div><dt>${r.label}</dt><dd>${escapeHtml(r.value)}</dd></div>`).join('')}</dl>
      <div class="stack">${actions}</div>`;
        mountFxPreviews($('item-body'));
    }
    onDetailClick(e) {
        const b = e.target.closest('[data-b]');
        const it = ITEM_BY_ID.get(this.detailId ?? '');
        if (!b || !it)
            return;
        e.stopPropagation();
        const act = b.dataset.b;
        if (act === 'close') {
            this.ui.close('item');
            return;
        }
        if (act === 'equip') {
            if (this.meta.equip(it.id)) {
                this.fb.sfx('toggleOn');
                this.ui.toast(`${it.name} équipé`);
            }
            this.ui.close('item');
            this.render();
            return;
        }
        if (act === 'unequip') {
            this.meta.equip(`${it.type}.none`);
            this.fb.sfx('toggleOff');
            this.ui.close('item');
            this.render();
            return;
        }
        if (act === 'shop') {
            this.ui.close('item');
            const cat = it.type === 'bonus' ? 'bonus' : it.type === 'theme' ? 'themes'
                : ['skin', 'fxBuild', 'fxBreak', 'fxWin'].includes(it.type) ? 'skins' : 'identity';
            this.hooks.openShop(cat, cat === 'identity' || it.type === 'skin' ? it.type : 'all');
        }
    }
    /* ------------------------------------------------------------------ events */
    onClick(e) {
        const t = e.target;
        const pick = (attr) => t.closest(`[data-${attr}]`)?.dataset[attr];
        const cat = pick('cat');
        if (cat) {
            this.fb.sfx('tab');
            this.cat = cat;
            this.sub = 'all';
            this.rarity = 'all';
            this.render();
            $('inventory-body').scrollTop = 0;
            return;
        }
        const sub = pick('sub');
        if (sub) {
            this.fb.click();
            this.sub = sub;
            this.rarity = 'all';
            this.render();
            return;
        }
        const r = pick('rarity');
        if (r) {
            this.fb.click();
            this.rarity = this.rarity === r ? 'all' : r;
            this.render();
            return;
        }
        const st = pick('state');
        if (st) {
            this.fb.click();
            this.state = st;
            this.render();
            return;
        }
        if (t.closest('[data-act="photo"]')) {
            this.fb.click();
            this.hooks.openPhotoPicker();
            return;
        }
        const id = pick('id');
        if (id) {
            this.fb.click();
            this.openDetail(id);
        }
    }
}
