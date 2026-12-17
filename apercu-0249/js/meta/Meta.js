import { CurrencyIds, ModeIds, RecordIds, StatIds, recordKey } from '../core/ids.js';
import { levelFromTotal, rankFor, runXp } from '../progression/Progression.js';
import { ITEM_BY_ID } from './catalog.js';
import { Shop } from './Shop.js';
import { Wallet } from './Wallet.js';
import { Missions } from './Missions.js';
import { Gifts } from './Gifts.js';
import { Achievements } from './Achievements.js';
import { guardedNow } from './time.js';
import { History } from './History.js';
import { Construction } from './Construction.js';
export const NAME_MAX = 16;
const EQUIP_KEY = {
    avatar: 'avatar', frame: 'frame', banner: 'banner', title: 'title', badge: 'badge',
    skin: 'skin', fxBuild: 'fxBuild', fxBreak: 'fxBreak', fxWin: 'fxWin', theme: 'theme',
};
export function sanitizeName(raw) {
    // letters (any script), digits, space, - _ . ' ; collapse spaces; max 16 chars
    const s = raw.normalize('NFC').replace(/[^\p{L}\p{N} _\-.']/gu, '').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, NAME_MAX).join('');
}
export class Meta {
    constructor(save, world, mode, clock = () => Date.now()) {
        this.save = save;
        this.clock = clock;
        this.listeners = new Set();
        const get = () => this.save.data;
        this.world = world;
        this.mode = mode;
        this.wallet = new Wallet(get);
        this.history = new History(get);
        this.missions = new Missions(get);
        this.gifts = new Gifts(get);
        this.achievements = new Achievements(get, (id) => recordKey(id, this.mode, this.world));
        this.shop = new Shop(get, this.wallet);
        this.construction = new Construction(get, this.wallet);
        // v0.7 statistics history first (it estimates the gains made BEFORE this update, so it must
        // run before any catch-up grant below, which is counted as a real gain)
        this.history.migrate(this.now());
        this.wallet.migrateCollection(this.now());
        // a migrated save may owe level rewards (whole rewards), then reward items of the current tables
        this.wallet.settleLevels(this.now());
        this.wallet.settleRewardItems(this.now());
        this.tick();
        this.save.flush();
    }
    get data() {
        return this.save.data;
    }
    now() {
        return guardedNow(this.clock(), this.save.data.clock.lastSeen);
    }
    onChange(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }
    commit() {
        this.save.data.clock.lastSeen = Math.max(this.save.data.clock.lastSeen, this.clock());
        this.save.flush();
        for (const l of this.listeners)
            l();
    }
    /** Renew boards/chest if a period boundary was crossed. Call on start, resume and periodically. */
    tick() {
        const now = new Date(this.now());
        const changed = this.missions.refresh(now);
        this.gifts.refresh(now);
        if (changed)
            this.commit();
        return changed;
    }
    /** Another tab wrote the save: adopt it. */
    external() {
        this.save.reload();
        for (const l of this.listeners)
            l();
    }
    rk(id) {
        return recordKey(id, this.mode, this.world);
    }
    best(id) {
        return this.save.data.records[this.rk(id)] ?? 0;
    }
    /* ------------------------------------------------------------------ runs */
    onRunEnd(r) {
        this.save.reload();
        const d = this.save.data;
        // records, victories and the record history belong to the Infinite mode only
        const endless = r.mode === ModeIds.ENDLESS;
        const prevHeight = this.best(RecordIds.BEST_HEIGHT);
        let t = this.now();
        const last = d.runs[d.runs.length - 1];
        if (last && last.t >= t)
            t = last.t + 1;
        const recordBeaten = endless && prevHeight > 0 && r.height > prevHeight;
        const scoreRecord = endless && this.submit(RecordIds.BEST_SCORE, r.score) && r.score > 0;
        const heightRecord = endless && this.submit(RecordIds.BEST_HEIGHT, r.height) && r.height > 0;
        if (endless)
            this.submit(RecordIds.BEST_COMBO, r.bestCombo);
        const add = (id, n) => (d.stats[id] = (d.stats[id] ?? 0) + n);
        add(StatIds.GAMES_PLAYED, 1);
        add(StatIds.TOTAL_FLOORS, r.height);
        add(StatIds.TOTAL_PERFECTS, r.perfects);
        add(StatIds.TOTAL_CRYSTALS, r.crystals);
        add(StatIds.PLAY_SECONDS, Math.round(r.seconds));
        if (recordBeaten)
            add(StatIds.RECORDS_BEATEN, 1);
        d.stats[StatIds.BEST_PERFECT_START] = Math.max(d.stats[StatIds.BEST_PERFECT_START] ?? 0, r.perfectStart);
        const report = {
            t, world: r.world, score: r.score, height: r.height, perfects: r.perfects, bestCombo: r.bestCombo,
            crystals: r.crystals, perfectStart: r.perfectStart, recordBeaten, seconds: Math.round(r.seconds),
            ...(r.bonusesUsed?.length ? { bonusesUsed: r.bonusesUsed } : {}),
            ...(endless ? {} : { mode: r.mode, ...(r.construction ? { level: r.construction.levelId } : {}) }),
        };
        d.runs.push(report);
        if (endless)
            this.history.onRun(report, scoreRecord, heightRecord);
        if (d.runs.length > 60)
            d.runs.splice(0, d.runs.length - 60);
        this.missions.refresh(new Date(t));
        const missions = this.missions.onRun(report);
        const grant = this.wallet.grant(`run:${t}`, { ...r.payout, xp: runXp(report) }, t);
        const construction = !endless && r.construction
            ? this.construction.record(r.construction.levelId, { world: r.world, height: r.height, perfects: r.perfects, topWidth: r.construction.topWidth, baseWidth: r.construction.baseWidth }, t)
            : undefined;
        const achievements = this.achievements.evaluate(this.wallet, t);
        if (achievements.length)
            this.missions.onEvent('achievements', achievements.length);
        const levelsReached = [...grant.levelsReached, ...achievements.flatMap((a) => a.grant.levelsReached)];
        this.commit();
        return { report, scoreRecord, heightRecord, grant, missions, achievements, level: levelFromTotal(d.player.totalXp), levelsReached, ...(construction ? { construction } : {}) };
    }
    submit(id, v) {
        const k = this.rk(id);
        if (v > (this.save.data.records[k] ?? 0)) {
            this.save.data.records[k] = v;
            return true;
        }
        return false;
    }
    /* ------------------------------------------------------------------ claims */
    claimMission(board, slot) {
        this.save.reload();
        this.tick();
        const g = this.missions.claim(board, slot, this.wallet, this.now());
        if (!g) {
            this.commit();
            return null;
        }
        const achievements = this.achievements.evaluate(this.wallet, this.now());
        if (achievements.length)
            this.missions.onEvent('achievements', achievements.length);
        this.commit();
        return { grant: g, achievements };
    }
    reroll(slot) {
        this.tick();
        const ok = this.missions.reroll(slot);
        if (ok)
            this.commit();
        return ok;
    }
    claimLogin() {
        this.save.reload();
        const g = this.gifts.claimLogin(new Date(this.now()), this.wallet);
        if (!g) {
            this.commit();
            return null;
        }
        const achievements = this.achievements.evaluate(this.wallet, this.now());
        if (achievements.length)
            this.missions.onEvent('achievements', achievements.length);
        this.commit();
        return { grant: g, achievements };
    }
    openChest() {
        this.save.reload();
        this.tick();
        const g = this.gifts.openChest(this.wallet, this.now());
        if (g)
            this.achievements.evaluate(this.wallet, this.now());
        this.commit();
        return g;
    }
    /** City-completion chest as shown (draws and remembers the item; pays nothing). */
    cityChestOffer(world) {
        this.save.reload();
        const o = this.construction.chestOffer(world, this.now());
        if (o?.changed)
            this.commit();
        return o ? { item: o.item } : null;
    }
    /** « Récupérer »: pays the city chest once (ledger), saved immediately. */
    claimCityChest(world) {
        this.save.reload();
        const claim = this.construction.claimChest(world, this.now());
        if (!claim) {
            this.commit();
            return null;
        }
        const achievements = this.achievements.evaluate(this.wallet, this.now());
        if (achievements.length)
            this.missions.onEvent('achievements', achievements.length);
        this.commit();
        return { claim, achievements };
    }
    /** a tutorial was already shown (or the player already knows the mode) */
    tutorialSeen(id) {
        return this.save.data.tutorials?.[id] !== undefined;
    }
    markTutorial(id) {
        var _a;
        if (this.tutorialSeen(id))
            return;
        ((_a = this.save.data).tutorials ?? (_a.tutorials = {}))[id] = this.now();
        this.commit();
    }
    /* ------------------------------------------------------------------ profile */
    setName(raw) {
        const n = sanitizeName(raw);
        this.save.data.profile.name = n;
        this.commit();
        return n;
    }
    equip(itemId) {
        const it = ITEM_BY_ID.get(itemId);
        if (!it || it.type === 'bonus' || !this.wallet.owns(itemId))
            return false;
        const key = EQUIP_KEY[it.type];
        this.save.data.profile[key] = itemId;
        this.commit();
        return true;
    }
    equipped(type) {
        return this.save.data.profile[EQUIP_KEY[type]];
    }
    /* ------------------------------------------------------------------ shop */
    buyDone(r) {
        if (r.ok) {
            const ach = this.achievements.evaluate(this.wallet, this.now());
            if (ach.length)
                this.missions.onEvent('achievements', ach.length);
        }
        this.commit();
        return r;
    }
    buyItem(id) {
        this.save.reload();
        return this.buyDone(this.shop.buyItem(id, new Date(this.now())));
    }
    buyBonus(id, qty, token) {
        this.save.reload();
        return this.buyDone(this.shop.buyBonus(id, qty, token, new Date(this.now())));
    }
    buyOffer(o) {
        this.save.reload();
        return this.buyDone(this.shop.buyOffer(o, new Date(this.now())));
    }
    buyBundle(id) {
        this.save.reload();
        return this.buyDone(this.shop.buyBundle(id, new Date(this.now())));
    }
    markShopSeen() {
        if (this.shop.markSeen(new Date(this.now())))
            this.commit();
    }
    /* ------------------------------------------------------------------ bonuses */
    setLoadout(key, on) {
        const id = key === 'shield' ? 'bonus.shield' : 'bonus.boost';
        this.save.data.loadout[key] = on && this.wallet.bonusCount(id) > 0;
        this.commit();
    }
    /** Consume the armed start bonuses for a run that is starting. */
    takeLoadout() {
        const l = this.save.data.loadout;
        const shield = l.shield && this.wallet.consume('bonus.shield');
        const boost = l.boost && this.wallet.consume('bonus.boost');
        if (this.wallet.bonusCount('bonus.shield') <= 0)
            l.shield = false;
        if (this.wallet.bonusCount('bonus.boost') <= 0)
            l.boost = false;
        this.commit();
        return { shield, boost };
    }
    /** Use an in-run bonus from the stock (slow, undo, revive). */
    useBonus(id) {
        const ok = this.wallet.consume(id);
        if (ok)
            this.commit();
        return ok;
    }
    /* ------------------------------------------------------------------ read models */
    level() {
        return levelFromTotal(this.save.data.player.totalXp);
    }
    rank() {
        return rankFor(this.level().level);
    }
    coins() {
        return this.save.data.currencies[CurrencyIds.COIN] ?? 0;
    }
    crystals() {
        return this.save.data.currencies[CurrencyIds.CRYSTAL] ?? 0;
    }
    badges() {
        const now = new Date(this.now());
        return { missions: this.missions.claimable(), gift: this.gifts.canClaimLogin(now), chest: this.gifts.canOpenChest() };
    }
}
