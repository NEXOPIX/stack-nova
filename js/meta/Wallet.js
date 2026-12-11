import { CurrencyIds } from '../core/ids.js';
import { levelFromTotal } from '../progression/Progression.js';
import { DUPLICATE_COINS, ITEM_BY_ID, levelReward } from './catalog.js';
import { calendarReward } from './Gifts.js';
import { ACHIEVEMENTS } from './Achievements.js';
/** how a grant id translates into an acquisition origin (inventory provenance) */
export function acquisitionOf(grantId) {
    const k = grantId.split(':')[0];
    if (k === 'buy' || k === 'bundle' || k === 'offer') {
        const it = ITEM_BY_ID.get(grantId.split(':')[1] ?? '');
        return it?.limited ? 'event' : 'shop';
    }
    if (k === 'level' || k.startsWith('levelfix') || k === 'lvitem')
        return 'progression';
    if (k === 'mission')
        return 'mission';
    if (k === 'login' || k === 'calitem')
        return 'calendar';
    if (k === 'chest')
        return 'chest';
    if (k === 'achievement' || k === 'achitem')
        return 'achievement';
    if (k === 'construction')
        return 'construction';
    return 'other';
}
export class Wallet {
    constructor(get) {
        this.get = get;
    }
    has(id) {
        return this.get().ledger[id] !== undefined;
    }
    owns(item) {
        const it = ITEM_BY_ID.get(item);
        return !!it && (it.starter === true || this.get().inventory.owned[item] !== undefined);
    }
    /** opts.skipDuplicates: owned items are silently skipped instead of compensated */
    grant(id, r, now = Date.now(), opts = {}) {
        const d = this.get();
        const res = { ok: false, coins: 0, crystals: 0, xp: 0, newItems: [], bonuses: {}, levelsReached: [] };
        if (d.ledger[id] !== undefined)
            return res;
        d.ledger[id] = now;
        res.ok = true;
        this.apply(d, r, res, now, opts.skipDuplicates === true, acquisitionOf(id));
        return res;
    }
    /** coins / diamonds given to the player: always counted in the exact earnings (v0.7) */
    gain(d, coins, diamonds) {
        if (coins)
            d.currencies[CurrencyIds.COIN] = (d.currencies[CurrencyIds.COIN] ?? 0) + coins;
        if (diamonds)
            d.currencies[CurrencyIds.CRYSTAL] = (d.currencies[CurrencyIds.CRYSTAL] ?? 0) + diamonds;
        if (d.history) {
            d.history.earnings.coins += coins;
            d.history.earnings.diamonds += diamonds;
        }
    }
    apply(d, r, res, now, skipDup = false, how = 'other') {
        if (r.coins) {
            this.gain(d, r.coins, 0);
            res.coins += r.coins;
        }
        if (r.crystals) {
            this.gain(d, 0, r.crystals);
            res.crystals += r.crystals;
        }
        for (const item of r.items ?? []) {
            const it = ITEM_BY_ID.get(item);
            if (!it)
                continue;
            if (this.owns(item)) {
                if (skipDup)
                    continue;
                const c = DUPLICATE_COINS[it.rarity];
                this.gain(d, c, 0);
                res.coins += c;
            }
            else {
                d.inventory.owned[item] = now;
                if (d.inventory.how)
                    d.inventory.how[item] = how;
                res.newItems.push(item);
            }
        }
        for (const [b, n] of Object.entries(r.bonuses ?? {})) {
            if (!n)
                continue;
            d.inventory.bonuses[b] = (d.inventory.bonuses[b] ?? 0) + n;
            res.bonuses[b] = (res.bonuses[b] ?? 0) + n;
        }
        if (r.xp) {
            const before = levelFromTotal(d.player.totalXp).level;
            d.player.totalXp += r.xp;
            res.xp += r.xp;
            const after = levelFromTotal(d.player.totalXp);
            d.player.level = after.level;
            d.player.xp = after.xp;
            for (let l = before + 1; l <= after.level; l++) {
                res.levelsReached.push(l);
                const lid = `level:${l}`;
                if (d.ledger[lid] === undefined) {
                    d.ledger[lid] = now;
                    d.ledger[`levelfix2:${l}`] = now; // current table delivered in full
                    d.ledger[`levelfix3:${l}`] = now;
                    // level rewards never contain XP, so this cannot recurse
                    this.apply(d, { ...levelReward(l), xp: 0 }, res, now, false, 'progression');
                }
            }
        }
    }
    balance(p) {
        const d = this.get();
        if (p.diamonds) {
            const have = d.currencies[CurrencyIds.CRYSTAL] ?? 0;
            return { ok: have >= p.diamonds, missing: Math.max(0, p.diamonds - have), currency: 'diamonds' };
        }
        const have = d.currencies[CurrencyIds.COIN] ?? 0;
        return { ok: have >= (p.coins ?? 0), missing: Math.max(0, (p.coins ?? 0) - have), currency: 'coins' };
    }
    /**
     * Atomic purchase: checks the balance, records the purchase id in the ledger, deducts the
     * price and grants the goods. The same purchase id can never be processed twice.
     */
    spend(id, p, goods, now = Date.now()) {
        const d = this.get();
        if (d.ledger[id] !== undefined)
            return { ok: false, reason: 'duplicate' };
        const b = this.balance(p);
        if (!b.ok)
            return { ok: false, reason: 'insufficient', missing: b.missing };
        if (p.diamonds)
            d.currencies[CurrencyIds.CRYSTAL] -= p.diamonds;
        else if (p.coins)
            d.currencies[CurrencyIds.COIN] -= p.coins;
        const grant = this.grant(id, goods, now, { skipDuplicates: true });
        return { ok: true, grant };
    }
    bonusCount(id) {
        return this.get().inventory.bonuses[id] ?? 0;
    }
    /** Use one bonus from the stock. */
    consume(id) {
        const d = this.get();
        const n = d.inventory.bonuses[id] ?? 0;
        if (n <= 0)
            return false;
        d.inventory.bonuses[id] = n - 1;
        return true;
    }
    /** Grants any level reward that is due but missing (e.g. after the XP curve migration). */
    settleLevels(now = Date.now()) {
        const d = this.get();
        const st = levelFromTotal(d.player.totalXp);
        d.player.level = st.level;
        d.player.xp = st.xp;
        const res = { ok: true, coins: 0, crystals: 0, xp: 0, newItems: [], bonuses: {}, levelsReached: [] };
        for (let l = 2; l <= st.level; l++) {
            const lid = `level:${l}`;
            if (d.ledger[lid] === undefined) {
                d.ledger[lid] = now;
                d.ledger[`levelfix2:${l}`] = now;
                d.ledger[`levelfix3:${l}`] = now;
                res.levelsReached.push(l);
                this.apply(d, { ...levelReward(l), xp: 0 }, res, now, false, 'progression');
            }
            else if (d.ledger[`levelfix2:${l}`] === undefined) {
                // the reward table gained items/bonuses after this level was reached: deliver only those
                d.ledger[`levelfix2:${l}`] = now;
                d.ledger[`levelfix3:${l}`] = now;
                const r = levelReward(l);
                this.apply(d, { items: r.items, bonuses: r.bonuses }, res, now, true, 'progression');
            }
            else if (d.ledger[`levelfix3:${l}`] === undefined) {
                // v0.6: the premium avatar collection replaced some level items — items only (bonuses already paid)
                d.ledger[`levelfix3:${l}`] = now;
                const r = levelReward(l);
                if (r.items?.length)
                    this.apply(d, { items: r.items }, res, now, true, 'progression');
            }
        }
        return res;
    }
    /**
     * Catch-up of reward ITEMS, item by item (v0.7). For every level reached, every achievement
     * unlocked and every completed calendar week, any item of the CURRENT reward table that the
     * player does not own is delivered once (ledger key per source + item). Coins, diamonds and
     * bonuses are never paid again. Robust to any future change of the reward tables.
     */
    settleRewardItems(now = Date.now()) {
        const d = this.get();
        const res = { ok: true, coins: 0, crystals: 0, xp: 0, newItems: [], bonuses: {}, levelsReached: [] };
        const deliver = (key, items, how) => {
            for (const item of items ?? []) {
                const k = `${key}:${item}`;
                if (d.ledger[k] !== undefined)
                    continue;
                d.ledger[k] = now;
                if (!this.owns(item))
                    this.apply(d, { items: [item] }, res, now, true, how);
            }
        };
        const level = levelFromTotal(d.player.totalXp).level;
        for (let l = 2; l <= level; l++)
            deliver(`lvitem:${l}`, levelReward(l).items, 'progression');
        for (const a of ACHIEVEMENTS)
            if (d.achievements[a.id] !== undefined)
                deliver(`achitem:${a.id}`, a.reward.items, 'achievement');
        for (let c = 0; c < d.login.cycle; c++)
            deliver(`calitem:${c}`, calendarReward(c, 6).items, 'calendar');
        // the current cycle: day 7 already claimed only if the cycle wrapped, so nothing else to do
        return res;
    }
    /**
     * v0.6 avatar collection swap (runs once). The original insignias left the shop; the ones a
     * player already had stay theirs. The four former starters are now real inventory entries for
     * players who existed before the swap (new players start with the Casquette Noire).
     */
    migrateCollection(now = Date.now()) {
        const d = this.get();
        if (d.ledger['collection:v2'] !== undefined)
            return;
        d.ledger['collection:v2'] = now;
        const old = ITEM_BY_ID.get(d.profile.avatar)?.retired === true;
        if (old || d.player.totalXp > 0) {
            for (const id of ['avatar.orbit', 'avatar.tower', 'avatar.comet', 'avatar.ring']) {
                if (d.inventory.owned[id] === undefined)
                    d.inventory.owned[id] = now;
            }
        }
        // an equipped avatar that is neither owned nor current falls back to the starter
        if (d.profile.avatar !== 'avatar.photo' && !this.owns(d.profile.avatar))
            d.profile.avatar = 'avatar.cap';
    }
}
