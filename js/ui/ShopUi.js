import { fxPreviewHtml, fxThumb, mountFxPreviews } from '../fx/FxPreview.js';
import { ITEMS, ITEM_BY_ID, RARITY_LABEL, TYPE_LABEL } from '../meta/catalog.js';
import { BUNDLES, CATEGORY_TYPES } from '../meta/Shop.js';
import { dayId, formatCountdown, nextDayStart, nextWeekStart } from '../meta/time.js';
import { BONUS_ICON, ICON, avatarMedal, avatarSvg, bannerPreview, escapeHtml, frameArt, ic } from './art.js';
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
/** wallet chips: exact up to 99 999, then « 123,4 k » / « 1,23 M » (rounded DOWN, never overstated) */
const fmtWallet = (n) => n < 100000 ? fmt(n)
    : n < 1000000 ? `${(Math.floor(n / 100) / 10).toLocaleString('fr-FR')} k`
        : `${(Math.floor(n / 10000) / 100).toLocaleString('fr-FR')} M`;
const SUBTYPES = {
    identity: [
        { t: 'all', label: 'Tout' }, { t: 'avatar', label: 'Avatars' }, { t: 'frame', label: 'Cadres' },
        { t: 'banner', label: 'Bannières' }, { t: 'title', label: 'Titres' }, { t: 'badge', label: 'Badges' },
    ],
    skins: [
        { t: 'all', label: 'Tout' }, { t: 'skin', label: 'Tours' }, { t: 'fxBuild', label: 'Construction' },
        { t: 'fxBreak', label: 'Destruction' }, { t: 'fxWin', label: 'Victoire' },
    ],
};
const CAT_LABEL = { offers: 'À la une', identity: 'Identité', skins: 'Skins', themes: 'Thèmes', bonus: 'Bonus' };
/** effect previews: small illustrations, consistent with the rest of the iconography */
const FX_ART = {
    'fxw.classic': '<ellipse cx="40" cy="44" rx="28" ry="8" fill="none" stroke="#e9c47a" stroke-width="2"/><ellipse cx="40" cy="44" rx="18" ry="5" fill="none" stroke="#fff0c8" stroke-width="1.4"/>',
    'fxw.fireworks': '<g stroke-linecap="round" stroke-width="2">' + [[26, 28, '#ff7ae6'], [52, 22, '#7ff6ff'], [44, 46, '#ffe58a']].map(([x, y, c]) => Array.from({ length: 8 }, (_, i) => `<path d="M${x} ${y} l${Math.round(Math.cos(i * 0.785) * 9)} ${Math.round(Math.sin(i * 0.785) * 9)}" stroke="${c}"/>`).join('')).join('') + '</g>',
    'fxw.goldrain': '<g stroke="#e9c47a" stroke-width="2" stroke-linecap="round">' + Array.from({ length: 12 }, (_, i) => `<path d="M${10 + i * 5} ${10 + ((i * 17) % 30)} v6"/>`).join('') + '</g>',
    'fxw.snow': '<g fill="#ffffff">' + Array.from({ length: 16 }, (_, i) => `<circle cx="${10 + ((i * 31) % 60)}" cy="${10 + ((i * 19) % 56)}" r="${1 + (i % 3) * 0.7}"/>`).join('') + '</g>',
};
/** the shop badges (0.24.3): one picture per badge, cut from the badge sheet (tools/art/extract_badges.py, art/badges/),
 *  in 64, 128 and 256 px — the screen picks the size it needs (srcset), sharp from the name tag to the purchase sheet */
const BADGE_FILE = {
    'badge.star': 'etoile', 'badge.bolt': 'eclair', 'badge.flint': 'silex', 'badge.orbit': 'orbite', 'badge.shield': 'ecu',
    'badge.diamond': 'diamant', 'badge.flame': 'flamme', 'badge.snow': 'flocon', 'badge.comet': 'comete', 'badge.crown': 'couronne',
};
/** the badge's picture, drawn about `px` CSS pixels wide where it is shown; '' for « no badge » */
export function badgeArt(id, px = 20) {
    const f = BADGE_FILE[id];
    if (!f)
        return '';
    const b = `ui/badges/badge-${f}`;
    return `<img class="badge-ic" src="${b}-128.png" srcset="${b}-64.png 64w, ${b}-128.png 128w, ${b}-256.png 256w" sizes="${px}px" alt="" aria-hidden="true" decoding="async" draggable="false">`;
}
export class ShopUi {
    constructor(ui, meta, fb, prev, goObjectives) {
        this.ui = ui;
        this.meta = meta;
        this.fb = fb;
        this.prev = prev;
        this.goObjectives = goObjectives;
        this.cat = 'offers';
        this.sub = 'all';
        this.filter = 'all';
        this.photoFrame = (frameId) => `<span class="avatar av-md ${escapeHtml(frameId.replace('.', '-'))}${frameArt(frameId) ? ' has-frame-art' : ''}">${avatarSvg(this.meta.data.profile.avatar === 'avatar.photo' ? 'avatar.cap' : this.meta.data.profile.avatar)}${frameArt(frameId)}</span>`;
        this.rendering = false;
        this.pending = null;
        $('nav-ic-shop').innerHTML = ICON.shop;
        $('shop-body').addEventListener('click', (e) => this.onClick(e));
        $('buy-body').addEventListener('click', (e) => this.onBuyClick(e));
        meta.onChange(() => { if (this.ui.current === 'shop' && !this.rendering)
            this.render(); this.badge(); });
        this.badge();
    }
    /** open the shop on a category (used by the profile "Personnaliser" rows) */
    open(cat, sub = 'all', filter = 'all') {
        this.cat = cat;
        this.sub = sub;
        this.filter = filter;
        this.ui.show('shop');
    }
    badge() {
        $('badge-nav-shop').hidden = this.meta.shop.unseenNew(new Date(this.meta.now())) === 0;
    }
    render() {
        this.rendering = true;
        try {
            this.renderInner();
        }
        finally {
            this.rendering = false;
        }
    }
    renderInner() {
        const m = this.meta;
        const now = new Date(m.now());
        const tabs = Object.keys(CAT_LABEL).map((c) => `<button class="tab seg-chip ${c === this.cat ? 'on' : ''}" data-cat="${c}">${CAT_LABEL[c]}</button>`).join('');
        let body = '';
        if (this.cat === 'offers')
            body = this.renderOffers(now);
        else
            body = this.renderCategory(now);
        $('shop-body').innerHTML = `
      <header class="panel-head shop-head"><h2>Boutique</h2>
        <div class="wallet"><div class="chip" title="${fmt(m.coins())} pièces">${ICON.coin}<span class="num">${fmtWallet(m.coins())}</span></div><div class="chip" title="${fmt(m.crystals())} diamants">${ICON.gem}<span class="num">${fmtWallet(m.crystals())}</span></div></div>
      </header>
      <nav class="seg-row" aria-label="Catégories">${tabs}</nav>
      ${body}`;
        if (this.cat !== 'offers')
            m.markShopSeen();
    }
    /* ------------------------------------------------------------------ offers */
    renderOffers(now) {
        const m = this.meta;
        const daily = m.shop.dailyOffers(now);
        const weekly = m.shop.weeklyShop(now);
        const dayLeft = formatCountdown(nextDayStart(now).getTime() - now.getTime());
        const weekLeft = formatCountdown(nextWeekStart(now).getTime() - now.getTime());
        const bundles = BUNDLES.filter((b) => m.shop.bundleAvailable(b, now));
        const limited = bundles.find((b) => b.limited);
        const bundleCard = (b, hero = false) => {
            const bp = m.shop.bundlePrice(b);
            const done = bp.missing.length === 0;
            const end = b.limited ? formatCountdown(new Date(+b.limited.to.slice(0, 4), +b.limited.to.slice(5, 7) - 1, +b.limited.to.slice(8, 10) + 1).getTime() - now.getTime()) : '';
            return `<article class="bundle ${hero ? 'hero' : ''}" data-bundle="${b.id}">
        <div class="bundle-art">${b.items.slice(0, 5).map((i) => `<span class="mini">${this.preview(ITEM_BY_ID.get(i), true)}</span>`).join('')}</div>
        <div class="bundle-info">
          ${b.limited ? `<span class="tag tag-limited">Édition limitée · encore ${end}</span>` : '<span class="tag">Collection</span>'}
          <h3>${escapeHtml(b.name)}</h3><p class="muted">${escapeHtml(b.desc)}</p>
          ${done ? `<span class="owned-state">${ICON.check}Collection complète</span>` : `<button class="btn btn--price btn-buy" data-act="bundle" data-id="${b.id}">${this.priceHtml(bp.price)}<s class="was">${this.priceText(bp.was)}</s></button>`}
        </div></article>`;
        };
        return `
      ${limited ? bundleCard(limited, true) : ''}
      <section class="pcard"><div class="pcard-head"><h3>${ic('clock', 'cyan', 'glow')}Sélection du jour</h3><span class="muted">Renouvelée dans ${dayLeft}</span></div>
        <div class="grid">${daily.map((o) => this.offerCard(o)).join('')}</div></section>
      <section class="pcard"><div class="pcard-head"><h3>${ic('star', 'gold', 'glow')}Boutique de la semaine</h3><span class="muted">−10 % · fin dans ${weekLeft}</span></div>
        <div class="grid">${weekly.map((o) => this.offerCard(o)).join('')}</div></section>
      <section class="pcard"><div class="pcard-head"><h3>${ic('box', 'magenta', 'glow')}Collections</h3><span class="muted">−25 % sur les objets manquants</span></div>
        ${bundles.filter((b) => !b.limited).map((b) => bundleCard(b)).join('')}</section>
      <p class="muted center legal">Aucun achat en argent réel. Tous les objets et bonus s’obtiennent aussi en jouant.</p>`;
    }
    offerCard(o) {
        const it = ITEM_BY_ID.get(o.itemId);
        const bought = this.meta.shop.offerBought(o);
        const pct = Math.round((1 - (o.price.coins ?? o.price.diamonds) / (o.was.coins ?? o.was.diamonds)) * 100);
        return `<article class="item r-${it.rarity} ${bought ? 'is-owned' : ''}" data-offer="${o.id}">
      <span class="tag tag-sale">−${pct} %</span>
      <div class="item-art">${this.preview(it)}</div>
      <p class="item-name">${escapeHtml(it.name)}${o.qty > 1 ? ` ×${o.qty}` : ''}</p>
      <p class="item-type">${TYPE_LABEL[it.type]} · ${RARITY_LABEL[it.rarity]}</p>
      ${bought ? `<span class="owned-state">${ICON.check}${it.type === 'bonus' ? 'Acheté aujourd’hui' : 'Possédé'}</span>` : `<button class="btn btn--price btn-buy" data-act="offer" data-id="${o.id}">${this.priceHtml(o.price)}<s class="was">${this.priceText(o.was)}</s></button>`}
    </article>`;
    }
    /* ------------------------------------------------------------------ categories */
    renderCategory(now) {
        const m = this.meta;
        const cat = this.cat;
        let list = m.shop.listing(cat, this.filter, now);
        if (this.sub !== 'all')
            list = list.filter((i) => i.type === this.sub);
        const subs = SUBTYPES[cat];
        const subRow = subs ? `<div class="chip-row">${subs.map((s) => `<button class="tab mini-chip ${s.t === this.sub ? 'on' : ''}" data-sub="${s.t}">${s.label}</button>`).join('')}</div>` : '';
        const filterRow = cat === 'bonus' ? `<p class="muted bonus-help">Les bonus aident sans retirer le défi : ils s’obtiennent aussi gratuitement (missions, calendrier, courrier, niveaux).</p>`
            : `<div class="segmented seg3">${['all', 'owned', 'locked'].map((f) => `<button data-filter="${f}" aria-checked="${f === this.filter}">${{ all: 'Tout', owned: 'Possédés', locked: 'À débloquer' }[f]}</button>`).join('')}</div>`;
        return `${subRow}${filterRow}
      <div class="grid ${cat === 'themes' ? 'grid-wide' : ''}">${list.map((it) => this.itemCard(it, now)).join('') || '<p class="muted">Rien ici pour le moment.</p>'}</div>`;
    }
    itemCard(it, now) {
        const m = this.meta;
        const own = it.type !== 'bonus' && m.wallet.owns(it.id);
        const equipped = own && it.type !== 'bonus' && m.equipped(it.type) === it.id;
        const buyable = m.shop.available(it, now);
        const isNew = m.shop.isNew(it, now);
        let action;
        if (it.type === 'bonus')
            action = `<span class="stock num">×${m.wallet.bonusCount(it.id)}</span><button class="btn btn--price btn-buy" data-act="item" data-id="${it.id}">${this.priceHtml(it.price)}</button>`;
        else if (equipped)
            action = `<span class="owned-state eq">${ICON.check}Équipé</span>`;
        else if (own)
            action = `<button class="btn btn--price btn-equip" data-act="equip" data-id="${it.id}">Équiper</button>`;
        else if (buyable)
            action = `<button class="btn btn--price btn-buy" data-act="item" data-id="${it.id}">${this.priceHtml(it.price)}</button>`;
        else
            action = `<span class="locked-state">${ICON.lock}${escapeHtml(it.source)}</span>`;
        if (it.type === 'avatar' && it.art) {
            // premium avatar card: medallion, name, rarity, price or unlock condition, action
            const cond = !own && it.source && it.source !== 'Boutique · diamants' && buyable ? `<p class="av-cond">ou ${escapeHtml(it.source)}</p>` : '';
            return `<article class="item card-tap av-item r-${it.rarity} ${own ? 'is-owned' : ''} ${equipped ? 'is-equipped' : ''}" data-item="${it.id}">
        ${isNew ? '<span class="tag tag-new">Nouveau</span>' : ''}
        <div class="item-art av-art">${avatarMedal(it, { locked: !own })}</div>
        <p class="item-name">${escapeHtml(it.name)}</p>
        <p class="av-rarity">${RARITY_LABEL[it.rarity]}</p>
        <div class="item-act">${action}</div>${cond}
      </article>`;
        }
        if (it.type === 'banner') {
            // banner card: rarity pill, framed preview, name, price or unlock condition, action
            const cond = !own && buyable && it.source && it.source !== 'Boutique' ? `<p class="av-cond">ou ${escapeHtml(it.source)}</p>` : '';
            return `<article class="item card-tap bn-item r-${it.rarity} ${own ? 'is-owned' : ''} ${equipped ? 'is-equipped' : ''}" data-item="${it.id}">
        <div class="item-art bn-art">${bannerPreview(it, { locked: !own, label: true })}</div>
        <p class="item-name">${escapeHtml(it.name)}${isNew ? ' <span class="tag-inline">Nouveau</span>' : it.limited && buyable ? ' <span class="tag-inline tag-inline-lim">Limité</span>' : ''}</p>
        <div class="item-act">${action}</div>${cond}
      </article>`;
        }
        return `<article class="item card-tap r-${it.rarity} ${own ? 'is-owned' : ''} ${it.type === 'theme' ? 'item-wide' : ''}" data-item="${it.id}">
      ${isNew ? '<span class="tag tag-new">Nouveau</span>' : it.limited && buyable ? '<span class="tag tag-limited">Limité</span>' : ''}
      <div class="item-art">${this.preview(it)}</div>
      <p class="item-name">${escapeHtml(it.name)}</p>
      <p class="item-type">${TYPE_LABEL[it.type]} · ${RARITY_LABEL[it.rarity]}</p>
      <div class="item-act">${action}</div>
    </article>`;
    }
    /* ------------------------------------------------------------------ previews & prices */
    preview(it, small = false) {
        switch (it.type) {
            case 'avatar': return it.art && !small ? avatarMedal(it, { locked: !this.meta.wallet.owns(it.id) }) : `<span class="avatar ${small ? 'av-sm' : 'av-md'}">${avatarSvg(it.id === 'avatar.photo' ? 'avatar.cap' : it.id)}</span>`;
            case 'frame': return this.photoFrame(it.id);
            case 'banner': return small ? `<span class="banner-sw ${escapeHtml(it.id.replace('.', '-'))}"></span>` : bannerPreview(it, { locked: !this.meta.wallet.owns(it.id) });
            case 'title': return `<span class="title-pill">${escapeHtml(it.name)}</span>`;
            case 'badge': return `<span class="badge-big">${badgeArt(it.id, small ? 40 : 90) || '—'}</span>`;
            case 'skin': return `<img class="pv-img" alt="" src="${this.prev.skin(it.id)}">`;
            case 'theme': return small ? `<span class="theme-dot"></span>` : `<img class="pv-img pv-wide" alt="" src="${this.prev.theme(it.world)}">`;
            case 'bonus': return `<span class="bonus-art r-${it.rarity}">${BONUS_ICON[it.id] ?? ''}</span>`;
            case 'fxBuild':
            case 'fxBreak': return small ? `<img class="pv-img fx-thumb" alt="" src="${fxThumb(it.id)}">` : fxPreviewHtml(it.id);
            default: return `<svg viewBox="0 0 80 80" class="fx-art" aria-hidden="true"><defs><linearGradient id="pr" x1="0" x2="1"><stop offset="0" stop-color="#7ff6ff"/><stop offset=".5" stop-color="#ff7ae6"/><stop offset="1" stop-color="#ffe58a"/></linearGradient></defs><rect x="22" y="44" width="36" height="12" rx="2" fill="#3a2e6a"/>${FX_ART[it.id] ?? ''}</svg>`;
        }
    }
    priceHtml(p) {
        return p.diamonds ? `${ICON.gem}<b class="num">${fmt(p.diamonds)}</b>` : `${ICON.coin}<b class="num">${fmt(p.coins ?? 0)}</b>`;
    }
    priceText(p) {
        return p.diamonds ? fmt(p.diamonds) : fmt(p.coins ?? 0);
    }
    /* ------------------------------------------------------------------ interactions */
    onClick(e) {
        const t = e.target;
        const cat = t.closest('[data-cat]');
        if (cat) {
            this.fb.click();
            this.cat = cat.dataset.cat;
            this.sub = 'all';
            this.filter = 'all';
            this.render();
            $('shop-body').scrollTop = 0;
            return;
        }
        const sub = t.closest('[data-sub]');
        if (sub) {
            this.fb.click();
            this.sub = sub.dataset.sub;
            this.render();
            return;
        }
        const f = t.closest('[data-filter]');
        if (f) {
            this.fb.click();
            this.filter = f.dataset.filter;
            this.render();
            return;
        }
        const act = t.closest('[data-act]');
        if (act) {
            e.stopPropagation();
            const id = act.dataset.id;
            if (act.dataset.act === 'equip') {
                this.fb.click();
                this.meta.equip(id);
                this.ui.toast(`${ITEM_BY_ID.get(id)?.name} équipé`);
                return;
            }
            if (act.dataset.act === 'item')
                return this.openBuy({ kind: 'item', id });
            if (act.dataset.act === 'offer')
                return this.openBuy({ kind: 'offer', id });
            if (act.dataset.act === 'bundle')
                return this.openBuy({ kind: 'bundle', id });
        }
        const card = t.closest('[data-item]');
        if (card)
            this.openBuy({ kind: 'item', id: card.dataset.item });
    }
    openBuy(sel) {
        this.fb.click();
        this.pending = { ...sel, qty: 1, token: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}` };
        this.renderBuy();
        this.ui.open('buy');
    }
    resolve() {
        const m = this.meta;
        const now = new Date(m.now());
        const p = this.pending;
        if (p.kind === 'bundle') {
            const b = BUNDLES.find((x) => x.id === p.id);
            const bp = m.shop.bundlePrice(b);
            return {
                title: b.name, desc: b.desc, owned: bp.missing.length === 0, price: bp.price, was: bp.was, qtyable: false,
                art: `<div class="bundle-art big">${b.items.map((i) => `<span class="mini ${m.wallet.owns(i) ? 'have' : ''}">${this.preview(ITEM_BY_ID.get(i), true)}</span>`).join('')}</div>`,
                note: bp.missing.length < b.items.length ? `${b.items.length - bp.missing.length} objet(s) déjà possédé(s) : non facturé(s).` : undefined,
            };
        }
        if (p.kind === 'offer') {
            const o = [...m.shop.dailyOffers(now), ...m.shop.weeklyShop(now)].find((x) => x.id === p.id);
            const it = ITEM_BY_ID.get(o?.itemId ?? '');
            return { title: `${it.name}${o && o.qty > 1 ? ` ×${o.qty}` : ''}`, desc: it.desc, art: this.preview(it), price: o ? o.price : null, was: o?.was, owned: o ? m.shop.offerBought(o) : true, it, qtyable: false };
        }
        const it = ITEM_BY_ID.get(p.id);
        const own = it.type !== 'bonus' && m.wallet.owns(it.id);
        const price = it.price && (it.type === 'bonus' || m.shop.available(it, now)) ? (it.type === 'bonus' ? scalePrice(it.price, p.qty) : it.price) : null;
        return { title: it.name, desc: it.desc, art: this.preview(it), price, owned: own, it, qtyable: it.type === 'bonus' };
    }
    renderBuy(done) {
        const m = this.meta;
        const r = this.resolve();
        const it = r.it;
        let foot;
        if (done && done.ok) {
            const equipable = it && it.type !== 'bonus' && m.wallet.owns(it.id) && m.equipped(it.type) !== it.id;
            foot = `<div class="buy-done">${ICON.check}<b>Achat confirmé</b></div>
        ${equipable ? `<button class="btn btn--lg btn--md btn--special" data-b="equip">Équiper maintenant</button>` : ''}
        <button class="btn btn--nav" data-b="close">Continuer</button>`;
        }
        else if (r.owned && it && it.type !== 'bonus') {
            const eq = m.equipped(it.type) === it.id;
            foot = eq ? `<span class="owned-state eq">${ICON.check}Équipé</span><button class="btn btn--nav" data-b="close">Fermer</button>`
                : `<button class="btn btn--lg btn--md btn--special" data-b="equip">Équiper</button><button class="btn btn--nav" data-b="close">Fermer</button>`;
        }
        else if (r.owned) {
            foot = `<span class="owned-state">${ICON.check}Déjà acheté</span><button class="btn btn--nav" data-b="close">Fermer</button>`;
        }
        else if (!r.price) {
            foot = `<span class="locked-state">${ICON.lock}${escapeHtml(it?.source ?? 'Indisponible')}</span><button class="btn btn--nav" data-b="close">Fermer</button>`;
        }
        else {
            const bal = m.wallet.balance(r.price);
            const cur = r.price.diamonds ? 'diamants' : 'pièces';
            const have = r.price.diamonds ? m.crystals() : m.coins();
            const cost = r.price.diamonds ?? r.price.coins ?? 0;
            const qty = r.qtyable ? `<div class="qty" role="group" aria-label="Quantité">${[1, 3, 5].map((q) => `<button class="tab mini-chip ${q === this.pending.qty ? 'on' : ''}" data-q="${q}">×${q}</button>`).join('')}</div>` : '';
            foot = `${qty}
        <div class="buy-sum"><span>Solde</span><b class="num">${fmt(have)} ${cur}</b><span>Après achat</span><b class="num ${bal.ok ? '' : 'neg'}">${bal.ok ? fmt(have - cost) : '—'}</b></div>
        ${bal.ok ? `<button class="btn btn--lg btn--md btn--special" data-b="buy">Acheter · ${this.priceHtml(r.price)}</button>`
                : `<p class="insufficient">Il vous manque <b class="num">${fmt(bal.missing)}</b> ${cur}. Gagnez-en en jouant, avec les missions et le courrier de la semaine.</p><button class="btn btn--nav" data-b="goals">Voir les objectifs</button>`}
        <button class="btn btn--nav" data-b="close">Annuler</button>`;
        }
        $('buy-body').innerHTML = `
      <div class="buy-art r-${it?.rarity ?? 'epic'}">${r.art}</div>
      ${it ? `<p class="item-type">${TYPE_LABEL[it.type]} · ${RARITY_LABEL[it.rarity]}${it.limited ? ` · ${escapeHtml(it.limited.label)}` : ''}</p>` : '<p class="item-type">Collection</p>'}
      <h2>${escapeHtml(r.title)}</h2>
      <p class="buy-desc">${escapeHtml(r.desc)}</p>
      ${r.was && !done ? `<p class="muted">Prix habituel : <s>${this.priceText(r.was)}</s></p>` : ''}
      ${r.note ? `<p class="muted">${escapeHtml(r.note)}</p>` : ''}
      <div class="buy-foot ${done ? 'cooldown' : ''}">${foot}</div>`;
        mountFxPreviews($('buy-body'));
        // the confirmation replaces the buy button in place: ignore the rest of a double tap
        if (done)
            setTimeout(() => document.querySelector('.buy-foot')?.classList.remove('cooldown'), 450);
    }
    onBuyClick(e) {
        const t = e.target;
        const q = t.closest('[data-q]');
        if (q && this.pending) {
            this.fb.click();
            this.pending.qty = Number(q.dataset.q);
            this.renderBuy();
            return;
        }
        const b = t.closest('[data-b]');
        if (!b || !this.pending)
            return;
        e.stopPropagation();
        const what = b.dataset.b;
        if (what === 'close') {
            this.ui.close('buy');
            return;
        }
        if (what === 'goals') {
            this.ui.close('buy');
            this.goObjectives();
            return;
        }
        if (what === 'equip') {
            const r = this.resolve();
            if (r.it) {
                this.meta.equip(r.it.id);
                this.fb.click();
                this.ui.toast(`${r.it.name} équipé`);
            }
            this.ui.close('buy');
            return;
        }
        if (what === 'buy') {
            b.disabled = true; // a second tap cannot buy again
            const p = this.pending;
            let res;
            if (p.kind === 'bundle')
                res = this.meta.buyBundle(p.id);
            else if (p.kind === 'offer') {
                const now = new Date(this.meta.now());
                const o = [...this.meta.shop.dailyOffers(now), ...this.meta.shop.weeklyShop(now)].find((x) => x.id === p.id);
                res = this.meta.buyOffer(o);
            }
            else {
                const it = ITEM_BY_ID.get(p.id);
                res = it.type === 'bonus' ? this.meta.buyBonus(it.id, p.qty, p.token) : this.meta.buyItem(it.id);
            }
            if (res.ok) {
                this.fb.sfx('buy');
                this.fb.haptic(20);
                this.renderBuy(res);
            }
            else if (res.reason === 'insufficient') {
                this.fb.sfx('error');
                this.renderBuy();
            }
            else {
                this.ui.toast(res.reason === 'owned' || res.reason === 'duplicate' ? 'Déjà acheté' : 'Cet objet n’est plus disponible');
                this.renderBuy();
            }
        }
    }
}
function scalePrice(p, q) {
    return p.diamonds ? { diamonds: p.diamonds * q } : { coins: (p.coins ?? 0) * q };
}
export { CATEGORY_TYPES, ITEMS, dayId };
