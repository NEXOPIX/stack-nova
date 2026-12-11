import { hash01 } from '../gameplay/rng.js';
import { ITEMS, ITEM_BY_ID } from './catalog.js';
import { dayId, weekId } from './time.js';
export const CATEGORY_TYPES = {
    identity: ['avatar', 'frame', 'banner', 'title', 'badge'],
    skins: ['skin', 'fxBuild', 'fxBreak', 'fxWin'],
    themes: ['theme'],
    bonus: ['bonus'],
};
export const BUNDLES = [
    { id: 'bundle.winter', name: 'Collection Hiver 2026', desc: 'Cadre Givre, bannière Nuit d’hiver, titre, badge Flocon et effet Neige.', items: ['frame.frost', 'banner.winter', 'title.winter', 'badge.snow', 'fxw.snow'], limited: { from: '2026-12-01', to: '2026-12-31', label: 'Hiver 2026' } },
    { id: 'bundle.gold', name: 'Collection Or', desc: 'Skin Or, cadre Or, bannière Âge d’or et effet Pluie d’or.', items: ['skin.gold', 'frame.gold', 'banner.gold', 'fxw.goldrain'] },
    { id: 'bundle.neon', name: 'Collection Néon', desc: 'Skin Néon, cadre Néon, effet Fusion stellaire et titre Architecte nocturne.', items: ['skin.neon', 'frame.neon', 'fxb.plasma', 'title.night'] },
    { id: 'bundle.nature', name: 'Collection Matières', desc: 'Skins Marbre, Bois ancien et Glace.', items: ['skin.marble', 'skin.wood', 'skin.ice'] },
];
const DAILY_PACK_BONUSES = ['bonus.slow', 'bonus.undo', 'bonus.shield', 'bonus.boost'];
function scale(p, k) {
    return p.diamonds ? { diamonds: Math.max(1, Math.round(p.diamonds * k)) } : { coins: Math.max(10, Math.round(((p.coins ?? 0) * k) / 10) * 10) };
}
export class Shop {
    constructor(get, wallet) {
        this.get = get;
        this.wallet = wallet;
    }
    available(it, now) {
        if (!it.price)
            return false;
        if (!it.limited)
            return true;
        const d = dayId(now);
        return d >= it.limited.from && d <= it.limited.to;
    }
    isNew(it, now) {
        return !!it.newUntil && dayId(now) <= it.newUntil && !this.wallet.owns(it.id);
    }
    /** items shown in a category: owned ones (to equip) + purchasable ones */
    listing(cat, filter, now) {
        const types = CATEGORY_TYPES[cat];
        return ITEMS.filter((it) => {
            if (!types.includes(it.type) || it.id === 'avatar.photo')
                return false;
            const own = it.type !== 'bonus' && this.wallet.owns(it.id);
            if (it.retired && !own)
                return false; // retired collection: only shown to its owners
            if (filter === 'owned')
                return own || (it.type === 'bonus' && this.wallet.bonusCount(it.id) > 0);
            if (filter === 'locked')
                return !own;
            return own || this.available(it, now) || it.type === 'bonus' || !!it.source;
        }).sort((a, b) => rankOf(a) - rankOf(b));
    }
    seedOf(s) {
        let h = 2166136261;
        for (let i = 0; i < s.length; i++)
            h = Math.imul(h ^ s.charCodeAt(i), 16777619);
        return h >>> 0;
    }
    /** 3 daily offers: a discounted bonus pack + two cosmetics at -25 % */
    dailyOffers(now) {
        const day = dayId(now);
        const seed = this.seedOf(day);
        const bonus = DAILY_PACK_BONUSES[Math.floor(hash01(seed, 1) * DAILY_PACK_BONUSES.length)];
        const bi = ITEM_BY_ID.get(bonus);
        const out = [{
                id: `offer:${day}:0`, itemId: bonus, qty: 3, kind: 'daily', once: true,
                was: scale(bi.price, 3), price: scale(bi.price, 3 * 0.7),
            }];
        const pool = ITEMS.filter((it) => it.price && !it.limited && !it.noRotation && it.type !== 'bonus' && it.type !== 'theme');
        const picked = new Set();
        for (let k = 0; out.length < 3 && k < 40; k++) {
            const it = pool[Math.floor(hash01(seed, 10 + k) * pool.length)];
            if (picked.has(it.id))
                continue;
            picked.add(it.id);
            out.push({ id: `offer:${day}:${out.length}`, itemId: it.id, qty: 1, kind: 'daily', once: false, was: it.price, price: scale(it.price, 0.75) });
        }
        return out;
    }
    /** 6 featured cosmetics for the week at -10 % */
    weeklyShop(now) {
        const week = weekId(now);
        const seed = this.seedOf(week);
        const pool = ITEMS.filter((it) => it.price && !it.limited && !it.noRotation && it.type !== 'bonus' && (it.rarity !== 'common'));
        const out = [];
        const picked = new Set();
        for (let k = 0; out.length < 6 && k < 80; k++) {
            const it = pool[Math.floor(hash01(seed, 100 + k) * pool.length)];
            if (picked.has(it.id))
                continue;
            picked.add(it.id);
            out.push({ id: `week:${week}:${out.length}`, itemId: it.id, qty: 1, kind: 'weekly', once: false, was: it.price, price: scale(it.price, 0.9) });
        }
        return out;
    }
    bundleAvailable(b, now) {
        if (!b.limited)
            return true;
        const d = dayId(now);
        return d >= b.limited.from && d <= b.limited.to;
    }
    /** Bundle price counts only the items not owned yet, at -25 %, in diamonds (40 coins = 1 diamond). */
    bundlePrice(b) {
        const missing = b.items.filter((i) => !this.wallet.owns(i));
        let dia = 0;
        for (const id of missing) {
            const p = ITEM_BY_ID.get(id)?.price ?? {};
            dia += p.diamonds ?? Math.ceil((p.coins ?? 0) / 40);
        }
        return { price: { diamonds: Math.ceil(dia * 0.75) }, was: { diamonds: dia }, missing };
    }
    /* ------------------------------------------------------------------ purchases */
    buyItem(itemId, now, priceOverride) {
        const it = ITEM_BY_ID.get(itemId);
        if (!it || !it.price)
            return { ok: false, reason: 'unavailable' };
        if (it.type === 'bonus')
            return { ok: false, reason: 'unavailable' };
        if (this.wallet.owns(itemId))
            return { ok: false, reason: 'owned' };
        if (!priceOverride && !this.available(it, now))
            return { ok: false, reason: 'unavailable' };
        return this.pay(`buy:${itemId}`, priceOverride ?? it.price, { items: [itemId] }, now);
    }
    /** consumables: `token` is unique per confirmation dialog, so a double tap buys once */
    buyBonus(bonusId, qty, token, now) {
        const it = ITEM_BY_ID.get(bonusId);
        if (!it || it.type !== 'bonus' || !it.price || qty < 1 || qty > 10)
            return { ok: false, reason: 'unavailable' };
        return this.pay(`buy:${bonusId}:${token}`, scale(it.price, qty), { bonuses: { [bonusId]: qty } }, now);
    }
    buyOffer(o, now) {
        const current = [...this.dailyOffers(now), ...this.weeklyShop(now)].find((x) => x.id === o.id);
        if (!current)
            return { ok: false, reason: 'unavailable' };
        const it = ITEM_BY_ID.get(current.itemId);
        if (it.type === 'bonus') {
            return this.pay(current.id, current.price, { bonuses: { [it.id]: current.qty } }, now);
        }
        return this.buyItem(it.id, now, current.price);
    }
    buyBundle(bundleId, now) {
        const b = BUNDLES.find((x) => x.id === bundleId);
        if (!b || !this.bundleAvailable(b, now))
            return { ok: false, reason: 'unavailable' };
        const { price, missing } = this.bundlePrice(b);
        if (!missing.length)
            return { ok: false, reason: 'owned' };
        return this.pay(`bundle:${b.id}:${missing.join('+')}`, price, { items: missing }, now);
    }
    pay(id, price, goods, now) {
        const r = this.wallet.spend(id, price, goods, now.getTime());
        if (r.ok)
            return { ok: true, grant: r.grant, spent: price };
        if (r.reason === 'insufficient')
            return { ok: false, reason: 'insufficient', missing: r.missing, currency: price.diamonds ? 'diamonds' : 'coins' };
        return { ok: false, reason: 'duplicate' };
    }
    offerBought(o) {
        const it = ITEM_BY_ID.get(o.itemId);
        if (it.type === 'bonus')
            return this.get().ledger[o.id] !== undefined;
        return this.wallet.owns(it.id);
    }
    unseenNew(now) {
        const seen = this.get().shop.seen;
        return ITEMS.filter((it) => this.isNew(it, now) && this.available(it, now) && seen[it.id] === undefined).length;
    }
    /** returns true when something was newly marked */
    markSeen(now) {
        const seen = this.get().shop.seen;
        let changed = false;
        for (const it of ITEMS)
            if (this.isNew(it, now) && seen[it.id] === undefined) {
                seen[it.id] = now.getTime();
                changed = true;
            }
        return changed;
    }
}
const RANK = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
const TYPE_ORDER = ['theme', 'skin', 'fxBuild', 'fxBreak', 'fxWin', 'avatar', 'frame', 'banner', 'title', 'badge', 'bonus'];
function rankOf(it) {
    return TYPE_ORDER.indexOf(it.type) * 10 + RANK[it.rarity] + (it.starter ? -5 : 0);
}
