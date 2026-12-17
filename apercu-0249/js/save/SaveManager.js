import { CurrencyIds, WorldIds } from '../core/ids.js';
/**
 * Versioned local save. Every key is a stable id from core/ids.ts.
 * - automatic local persistence (debounced + on app hide)
 * - backup slot written before each overwrite, used if the main slot is corrupt
 * - migration hook per schema version
 * - CloudSyncProvider interface ready for a real backend (none is faked here)
 */
export const SAVE_VERSION = 2;
export function freshSave(now = Date.now()) {
    return {
        version: SAVE_VERSION,
        createdAt: now,
        updatedAt: now,
        player: { level: 1, xp: 0, totalXp: 0 },
        profile: {
            name: '', avatar: 'avatar.cap', frame: 'frame.none', banner: 'banner.nebula', title: 'title.none', badge: 'badge.none',
            skin: 'skin.classic', fxBuild: 'fxb.classic', fxBreak: 'fxx.classic', fxWin: 'fxw.classic', theme: 'theme.space',
        },
        inventory: { owned: { 'theme.space': 1, 'theme.metropolis': 1, 'theme.dino': 1, 'theme.cyber': 1, 'theme.medieval': 1 }, bonuses: {}, how: { 'theme.space': 'other', 'theme.metropolis': 'other', 'theme.dino': 'other', 'theme.cyber': 'other', 'theme.medieval': 'other' } }, /* APERÇU : tous les thèmes */
        loadout: { shield: false, boost: false },
        shop: { seen: {} },
        missions: { daily: null, weekly: null, dailyDoneThisWeek: { week: '', n: 0 } },
        login: { lastClaimDay: null, cycle: 0, next: 0, totalDays: 0 },
        chest: { week: '', points: 0, opened: false },
        ledger: {},
        runs: [],
        clock: { lastSeen: now },
        currencies: { [CurrencyIds.COIN]: 0, [CurrencyIds.CRYSTAL]: 0 },
        records: {},
        stats: {},
        worlds: { [WorldIds.SPACE]: { unlocked: true, buildings: {}, levels: {} } },
        collections: {},
        achievements: {},
        settings: { musicVolume: 0.7, sfxVolume: 0.85, ambienceVolume: 0.6, haptics: true, showFps: false, quality: 'auto' },
        history: { best: [], records: [], earnings: { since: now, coins: 0, diamonds: 0 }, estimate: null, victoriesBefore: null },
    };
}
export class LocalStorageAdapter {
    constructor() {
        this.mem = new Map();
    }
    read(key) {
        try {
            return window.localStorage.getItem(key);
        }
        catch {
            return this.mem.get(key) ?? null;
        }
    }
    write(key, value) {
        try {
            window.localStorage.setItem(key, value);
        }
        catch {
            this.mem.set(key, value);
        }
    }
}
export class MemoryAdapter {
    constructor() {
        this.data = new Map();
    }
    read(key) { return this.data.get(key) ?? null; }
    write(key, value) { this.data.set(key, value); }
}
const KEY = 'apercu0249.save';
const BACKUP = 'apercu0249.save.backup';
/** the game as it was just before an import (v0.24), never read by the game itself: a last resort */
const PRE_IMPORT = 'apercu0249.save.avant-import';
/** MIGRATIONS[n] upgrades a version-n save to version n+1. */
const MIGRATIONS = {
    // v1 -> v2: meta-progression. The old level curve is converted to total XP so nobody loses progress.
    1: (d) => {
        const lvl = Math.max(1, d.player?.level ?? 1);
        let total = d.player?.xp ?? 0;
        for (let l = 1; l < lvl; l++)
            total += Math.round(120 * Math.pow(l, 1.45));
        return { ...d, player: { level: 1, xp: 0, totalXp: total } };
    },
};
export function migrate(raw) {
    let d = raw;
    let v = typeof d?.version === 'number' ? d.version : 0;
    while (v < SAVE_VERSION) {
        const m = MIGRATIONS[v];
        if (!m)
            throw new Error(`no migration from v${v}`);
        d = m(d);
        v++;
        d.version = v;
    }
    // merge onto defaults so newly added fields always exist
    const base = freshSave(d.createdAt ?? Date.now());
    return {
        ...base,
        ...d,
        player: { ...base.player, ...d.player },
        profile: { ...base.profile, ...d.profile },
        inventory: { owned: { 'theme.space': 1, 'theme.metropolis': 1, 'theme.dino': 1, 'theme.cyber': 1, 'theme.medieval': 1, ...(d.inventory?.owned ?? {}) }, bonuses: { ...(d.inventory?.bonuses ?? {}) }, how: { 'theme.space': 'other', 'theme.metropolis': 'other', 'theme.dino': 'other', 'theme.cyber': 'other', 'theme.medieval': 'other', ...(d.inventory?.how ?? {}) } }, /* APERÇU : tous les thèmes */
        loadout: { ...base.loadout, ...d.loadout },
        shop: { seen: { ...(d.shop?.seen ?? {}) } },
        missions: { ...base.missions, ...d.missions },
        login: { ...base.login, ...d.login },
        chest: { ...base.chest, ...d.chest },
        ledger: { ...(d.ledger ?? {}) },
        runs: Array.isArray(d.runs) ? d.runs.slice(-60) : [],
        clock: { ...base.clock, ...d.clock },
        currencies: { ...base.currencies, ...d.currencies },
        records: { ...d.records },
        stats: { ...d.stats },
        worlds: { ...base.worlds, ...d.worlds },
        collections: { ...d.collections },
        achievements: { ...d.achievements },
        settings: migrateSettings(base.settings, d.settings),
        // a save from before v0.7 has no history: `null` marks "not initialised yet" (History.migrate fills it once)
        history: d.history ? {
            best: Array.isArray(d.history.best) ? d.history.best : [],
            records: Array.isArray(d.history.records) ? d.history.records : [],
            earnings: { ...base.history.earnings, ...d.history.earnings },
            estimate: d.history.estimate ?? null,
            victoriesBefore: d.history.victoriesBefore ?? null,
        } : null,
    };
}
/** v0.1 stored on/off switches (`sound`, `music`); map them onto volumes. */
function migrateSettings(base, old) {
    const s = { ...base, ...(old ?? {}) };
    if (old && old.musicVolume === undefined && old.music === false)
        s.musicVolume = 0;
    if (old && old.sfxVolume === undefined && old.sound === false)
        s.sfxVolume = 0;
    delete s.music;
    delete s.sound;
    const clamp = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.min(1, Math.max(0, v)) : d);
    s.musicVolume = clamp(s.musicVolume, base.musicVolume);
    s.sfxVolume = clamp(s.sfxVolume, base.sfxVolume);
    s.ambienceVolume = clamp(s.ambienceVolume, base.ambienceVolume);
    if (!['auto', 'high', 'balanced', 'low'].includes(s.quality))
        s.quality = 'auto';
    return s;
}
function valid(d) {
    return d && typeof d === 'object' && typeof d.version === 'number' && d.currencies && d.records;
}
export class SaveManager {
    constructor(store = new LocalStorageAdapter()) {
        this.store = store;
        this.timer = null;
        this.cloud = null;
        this.data = this.load();
    }
    parse(s) {
        if (!s)
            return null;
        try {
            const d = JSON.parse(s);
            if (!valid(d) || d.version > SAVE_VERSION)
                return null;
            return migrate(d);
        }
        catch {
            return null;
        }
    }
    load() {
        return this.parse(this.store.read(KEY)) ?? this.parse(this.store.read(BACKUP)) ?? freshSave();
    }
    /** Re-read the stored save (another tab may have written it). Unsaved local changes are flushed first by callers. */
    reload() {
        // pending local changes win: write them first
        if (this.timer !== null) {
            this.flush();
            return;
        }
        const d = this.parse(this.store.read(KEY));
        // adopt only a STRICTLY newer save written by someone else
        if (d && d.updatedAt > this.data.updatedAt)
            this.data = d;
    }
    /** Debounced save. */
    touch() {
        if (this.timer !== null)
            return;
        this.timer = window.setTimeout(() => this.flush(), 400);
    }
    flush() {
        if (this.timer !== null) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        this.data.updatedAt = Math.max(Date.now(), this.data.updatedAt + 1);
        const json = JSON.stringify(this.data);
        const prev = this.store.read(KEY);
        if (prev && this.parse(prev))
            this.store.write(BACKUP, prev);
        this.store.write(KEY, json);
    }
    /**
     * Replace the whole game by an imported one (src/save/transfer.ts, already checked and migrated). The current save
     * is kept first under `apercu0249.save.avant-import` (and as the usual backup), then the new one is written at once.
     */
    replaceAll(d) {
        const prev = this.store.read(KEY);
        if (prev)
            this.store.write(PRE_IMPORT, prev);
        d.updatedAt = Math.max(Date.now(), this.data.updatedAt + 1, d.updatedAt + 1);
        this.data = d;
        this.flush();
    }
    addCurrency(id, n) {
        this.data.currencies[id] = (this.data.currencies[id] ?? 0) + n;
    }
    /** Sets record if better. Returns true when a new record was set. */
    submitRecord(key, value) {
        const old = this.data.records[key] ?? 0;
        if (value > old) {
            this.data.records[key] = value;
            return true;
        }
        return false;
    }
    addStat(id, n) {
        this.data.stats[id] = (this.data.stats[id] ?? 0) + n;
    }
}
SaveManager.KEY = KEY;
