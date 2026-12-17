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
 * Inventory: ONLY what the player really owns (0.25: never the catalogue, never a locked or unbought item),
 * grouped by category, filtered by rarity, with a detail sheet (provenance, equip). An item appears as soon as
 * it is obtained and a bonus disappears when its last unit is used. It reads the existing inventory and equips
 * through Meta — no parallel system. The shop stays the place to discover what can be obtained.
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
        this.detailId = null;
        $('inventory-body').addEventListener('click', (e) => this.onClick(e));
        $('item-body').addEventListener('click', (e) => this.onDetailClick(e));
    }
    /** opens the inventory on a category (used by the profile's customisation rows) */
    open(cat, sub = 'all') {
        this.cat = cat;
        this.sub = sub;
        this.rarity = 'all';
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
    /** what the player owns in a category (bonuses: those still in stock) */
    ownedIn(cat, sub = 'all') {
        return this.members(cat, sub).filter((it) => this.owns(it));
    }
    owns(it) {
        return it.type === 'bonus' ? this.meta.wallet.bonusCount(it.id) > 0 : this.meta.wallet.owns(it.id);
    }
    isEquipped(it) {
        return it.type !== 'bonus' && this.meta.equipped(it.type) === it.id;
    }
    /** number of owned collectibles (bonuses are consumables, counted apart) */
    ownedCount(cat) {
        const cats = cat ? [cat] : CATS.filter((c) => c.id !== 'bonus').map((c) => c.id);
        return cats.filter((c) => c !== 'bonus').reduce((n, c) => n + this.ownedIn(c).length, 0);
    }
    /* ------------------------------------------------------------------ render */
    render() {
        const total = this.ownedCount();
        const owned = this.ownedIn(this.cat, this.sub);
        let list = this.rarity === 'all' ? owned : owned.filter((it) => it.rarity === this.rarity);
        list = [...list].sort((a, b) => Number(this.isEquipped(b)) - Number(this.isEquipped(a)) || RANK[a.rarity] - RANK[b.rarity] || a.name.localeCompare(b.name, 'fr'));
        const present = RARITIES.filter((r) => owned.some((it) => it.rarity === r));
        const photo = this.cat === 'avatar' && (this.rarity === 'all' || this.rarity === 'common') ? this.photoCard() : '';
        const label = CATS.find((c) => c.id === this.cat).label;
        $('inventory-body').innerHTML = `
      <header class="panel-head inv-head">
        <h2>Inventaire</h2>
        <div class="inv-total"><b class="num">${fmt(total)}</b> ${total > 1 ? 'objets possédés' : 'objet possédé'}</div>
      </header>
      <div class="seg-row inv-cats" role="tablist">${CATS.map((c) => {
            const count = c.id === 'bonus' ? this.bonusTotal() : `${this.ownedCount(c.id)}`;
            return `<button class="tab inv-cat ${c.id === this.cat ? 'on' : ''}" role="tab" aria-selected="${c.id === this.cat}" data-cat="${c.id}">${ic(c.icon, c.tone)}<span>${c.label}</span><small class="num">${count}</small></button>`;
        }).join('')}</div>
      ${this.cat === 'cosmetic' ? `<div class="chip-row">${SUBS.map((s) => `<button class="tab mini-chip ${s.id === this.sub ? 'on' : ''}" data-sub="${s.id}">${s.label}</button>`).join('')}</div>` : ''}
      ${this.cat !== 'bonus' && present.length > 1 ? `
      <div class="rar-row inv-rar-row">${present.map((r) => `<button class="tab rar-chip rc-${r} ${this.rarity === r ? 'on' : ''}" data-rarity="${r}" aria-pressed="${this.rarity === r}"><i></i>${RARITY_LABEL[r]} <span class="num">${owned.filter((it) => it.rarity === r).length}</span></button>`).join('')}${this.rarity !== 'all' ? '<button class="tab rar-chip rc-all" data-rarity="all">Toutes</button>' : ''}</div>` : ''}
      ${this.cat === 'bonus' && list.length ? '<p class="muted inv-help">Les bonus se consomment en partie : leur quantité ne baisse que lorsque vous les utilisez.</p>' : ''}
      ${list.length || photo ? `<div class="grid ${this.cat === 'banner' ? 'inv-grid-wide' : ''}">${photo}${list.map((it) => this.card(it)).join('')}</div>` : this.empty(label)}`;
    }
    /** nothing owned here (yet): a clean empty state, the shop one tap away */
    empty(label) {
        const what = this.cat === 'cosmetic' && this.sub !== 'all' ? SUBS.find((s) => s.id === this.sub).label.toLowerCase() : label.toLowerCase();
        return `<div class="inv-empty-state pcard">
      <span class="inv-empty-ic">${ic(this.cat === 'bonus' ? 'bolt' : 'box', this.cat === 'bonus' ? 'gold' : 'violet', 'glow')}</span>
      <b>${this.cat === 'bonus' ? 'Aucun bonus en stock' : `Aucun objet dans « ${escapeHtml(what)} »`}</b>
      <p class="muted">${this.cat === 'bonus' ? 'Les bonus gagnés ou achetés apparaîtront ici.' : 'Les objets que vous obtenez apparaissent ici automatiquement.'}</p>
      <button class="btn btn--nav" data-act="shop">${ic('bag', 'cyan')}Voir la boutique</button>
    </div>`;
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
        if (t.closest('[data-act="shop"]')) {
            this.fb.click();
            const cat = this.cat === 'bonus' ? 'bonus' : this.cat === 'cosmetic' ? (this.sub === 'theme' ? 'themes' : this.sub === 'title' || this.sub === 'badge' ? 'identity' : 'skins') : 'identity';
            this.hooks.openShop(cat, cat === 'identity' ? (this.cat === 'cosmetic' ? this.sub : this.cat) : 'all');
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
