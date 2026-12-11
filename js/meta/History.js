import { CurrencyIds, ModeIds, RecordIds, StatIds } from '../core/ids.js';
import { ITEM_BY_ID } from './catalog.js';
import { BUNDLES } from './Shop.js';
import { isVictory } from './goals.js';
export const BEST_RUNS_KEPT = 20;
/** coins ↔ diamonds rate used by bundles (to value diamond purchases in the estimate) */
const COINS_PER_DIAMOND = 40;
/**
 * Personal statistics history (v0.7). Purely additive: it reads the existing save
 * (runs window, ledger, balances) and never rewrites records, stats or inventory.
 */
export class History {
    constructor(get) {
        this.get = get;
    }
    /**
     * One-time initialisation for saves created before v0.7:
     *  - best runs + record timeline rebuilt from the 60 runs that were kept
     *  - gains before today ESTIMATED as balance + value of the purchases found in the ledger
     *  - victories found in the 60-run window (a lower bound if older runs were not kept)
     */
    migrate(now) {
        var _a;
        const d = this.get();
        if (d.history)
            return;
        const runs = [...d.runs].sort((a, b) => a.t - b.t);
        const played = d.stats[StatIds.GAMES_PLAYED] ?? 0;
        const est = this.estimateBefore(d);
        const isNew = played === 0 && est.coins === 0 && est.diamonds === 0;
        d.history = {
            best: [],
            records: [],
            earnings: { since: now, coins: 0, diamonds: 0 },
            estimate: isNew ? null : { coins: est.coins, diamonds: est.diamonds, at: now },
            victoriesBefore: isNew ? null : { count: runs.filter((r) => isVictory(r.height)).length, partial: played > runs.length },
        };
        for (const r of runs)
            this.pushBest(r);
        // record timeline: running maxima per world over the runs we still have
        const top = {};
        for (const r of runs) {
            const m = (top[_a = r.world] ?? (top[_a] = { score: 0, height: 0 }));
            if (r.score > m.score) {
                m.score = r.score;
                d.history.records.push({ t: r.t, kind: 'score', value: r.score, world: r.world });
            }
            if (r.height > m.height) {
                m.height = r.height;
                d.history.records.push({ t: r.t, kind: 'height', value: r.height, world: r.world });
            }
        }
    }
    /** balance + catalogue value of every purchase recorded in the ledger (offers valued at list price) */
    estimateBefore(d) {
        let coins = d.currencies[CurrencyIds.COIN] ?? 0;
        let diamonds = d.currencies[CurrencyIds.CRYSTAL] ?? 0;
        const add = (p, k = 1) => { if (!p)
            return; coins += (p.coins ?? 0) * k; diamonds += (p.diamonds ?? 0) * k; };
        for (const id of Object.keys(d.ledger)) {
            const [kind, a, b] = id.split(':');
            if (kind === 'buy')
                add(ITEM_BY_ID.get(a)?.price); // bonus quantity unknown -> counted once (lower bound)
            else if (kind === 'bundle') {
                const bundle = BUNDLES.find((x) => x.id === a);
                if (!bundle)
                    continue;
                const items = (b ?? '').split('+').filter(Boolean);
                const value = items.reduce((s, i) => s + (ITEM_BY_ID.get(i)?.price?.coins ?? 0) + (ITEM_BY_ID.get(i)?.price?.diamonds ?? 0) * COINS_PER_DIAMOND, 0);
                diamonds += Math.round((value * 0.75) / COINS_PER_DIAMOND);
            }
            else if (kind === 'offer') {
                // daily/weekly offers: the item is not in the id; ignored (keeps the estimate a lower bound)
            }
        }
        return { coins: Math.max(0, Math.round(coins)), diamonds: Math.max(0, Math.round(diamonds)) };
    }
    /** every coin / diamond given to the player, whatever the source */
    onGain(coins, diamonds) {
        const h = this.get().history;
        if (!h)
            return;
        h.earnings.coins += coins;
        h.earnings.diamonds += diamonds;
    }
    onRun(r, scoreRecord, heightRecord) {
        const d = this.get();
        if (isVictory(r.height))
            d.stats[StatIds.VICTORIES] = (d.stats[StatIds.VICTORIES] ?? 0) + 1;
        this.pushBest(r);
        if (scoreRecord)
            d.history.records.push({ t: r.t, kind: 'score', value: r.score, world: r.world });
        if (heightRecord)
            d.history.records.push({ t: r.t, kind: 'height', value: r.height, world: r.world });
    }
    pushBest(r) {
        const h = this.get().history;
        if (h.best.some((x) => x.t === r.t))
            return;
        h.best.push({ ...r });
        h.best.sort((a, b) => b.score - a.score || b.height - a.height || a.t - b.t);
        if (h.best.length > BEST_RUNS_KEPT)
            h.best.length = BEST_RUNS_KEPT;
    }
    /** victories: counted since v0.7 + those found in the old 60-run window */
    victories() {
        const d = this.get();
        const before = d.history?.victoriesBefore;
        return { count: (d.stats[StatIds.VICTORIES] ?? 0) + (before?.count ?? 0), atLeast: !!before?.partial };
    }
    /** best value over every world (records are stored per world + mode) */
    globalBest(id) {
        const perWorld = {};
        let value = 0;
        for (const [k, v] of Object.entries(this.get().records)) {
            if (!k.startsWith(`${id}@${ModeIds.ENDLESS}/`))
                continue; // profile records = Infinite mode
            const world = k.split('/')[1] ?? '';
            perWorld[world] = Math.max(perWorld[world] ?? 0, v);
            value = Math.max(value, v);
        }
        return { value, perWorld };
    }
}
export { RecordIds };
