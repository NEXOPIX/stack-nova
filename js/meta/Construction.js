import { WorldIds } from '../core/ids.js';
import { BUILDING_REWARD, CITIES, CITY_CHEST, STAR_REWARDS, cityOf, levelById, starsFor, visualStage } from '../modes/construction/cities.js';
import { DUPLICATE_COINS, ITEMS } from './catalog.js';
/** cosmetics that can come out of the city chest: purchasable, permanent, not a theme nor a bonus */
export function chestPool() {
    return ITEMS.filter((it) => !!it.price && !it.limited && !it.retired && it.type !== 'bonus' && it.type !== 'theme');
}
export class Construction {
    constructor(get, wallet) {
        this.get = get;
        this.wallet = wallet;
    }
    /** universes whose campaign exists in this version */
    cities() {
        return CITIES;
    }
    /**
     * Space City is free; a city with `unlockAfter` opens once every mission of that city is succeeded
     * (Aubefort, after La Métropole: derived from the saved levels, nothing new stored); any other campaign
     * needs its universe theme.
     */
    canPlay(world) {
        const city = cityOf(world);
        if (!city)
            return false;
        if (world === WorldIds.SPACE)
            return true;
        if (city.unlockAfter)
            return this.prerequisite(city).done;
        const theme = ITEMS.find((i) => i.type === 'theme' && i.world === world);
        return !!theme && this.wallet.owns(theme.id);
    }
    /** missions of the prerequisite city succeeded (Aubefort: La Métropole 12/12); done also needs that city open */
    prerequisite(city) {
        const after = city.unlockAfter ?? '';
        const ls = this.levels(after);
        const succeeded = ls.filter((l) => l.cleared).length;
        return { world: after, succeeded, missions: ls.length, done: ls.length > 0 && succeeded === ls.length && this.canPlay(after) };
    }
    progress(world) {
        const d = this.get();
        if (!d.worlds[world])
            d.worlds[world] = { unlocked: world === WorldIds.SPACE, buildings: {}, levels: {} };
        const w = d.worlds[world];
        w.buildings ?? (w.buildings = {});
        w.levels ?? (w.levels = {});
        return w;
    }
    /** read-only view (does not create save entries) */
    peek(world) {
        return this.get().worlds[world];
    }
    levels(world) {
        const city = cityOf(world);
        if (!city)
            return [];
        const p = this.peek(world);
        let prevCleared = true;
        return city.levels.map((level) => {
            const rec = p?.levels?.[level.id];
            const stars = rec?.stars ?? 0;
            const perfect = stars >= 3;
            const v = { level, stars, best: rec?.best ?? 0, unlocked: prevCleared, cleared: stars > 0, perfect, playable: prevCleared && !perfect };
            prevCleared = stars > 0;
            return v;
        });
    }
    level(levelId) {
        const f = levelById(levelId);
        return f ? this.levels(f.city.world).find((v) => v.level.id === levelId) : undefined;
    }
    /** first level not cleared yet (or the last one when everything is cleared) */
    current(world) {
        const ls = this.levels(world);
        return ls.find((l) => l.unlocked && !l.cleared) ?? ls[ls.length - 1];
    }
    /**
     * The player's next objective: the first playable mission not succeeded yet, otherwise the first
     * mission still missing stars. undefined = every mission is perfect (nothing left to play).
     */
    nextGoal(world) {
        const ls = this.levels(world);
        return ls.find((l) => l.playable && !l.cleared) ?? ls.find((l) => l.playable);
    }
    /** counters shown to the player (missions succeeded / perfect / remaining, stars) */
    summary(world) {
        const ls = this.levels(world);
        const city = cityOf(world);
        const perfect = ls.filter((l) => l.perfect).length;
        return {
            missions: ls.length, succeeded: ls.filter((l) => l.cleared).length, perfect, remaining: ls.length - perfect,
            stars: ls.reduce((a, l) => a + l.stars, 0), maxStars: ls.length * 3,
            buildingsDone: city ? city.buildings.filter((b) => this.buildingDone(world, b.id)).length : 0, buildings: city?.buildings.length ?? 0,
        };
    }
    /** a building is finished only when ALL its missions have 3 stars (9/9) */
    buildingDone(world, buildingId) {
        const ls = this.levels(world).filter((l) => l.level.building === buildingId);
        return ls.length > 0 && ls.every((l) => l.perfect);
    }
    /** stage of a building = number of its levels cleared (0 ruin … 3 finished) */
    stage(world, buildingId) {
        return this.levels(world).filter((l) => l.level.building === buildingId && l.cleared).length;
    }
    /** stars earned on a building's levels (0..9) */
    buildingStars(world, buildingId) {
        return this.levels(world).filter((l) => l.level.building === buildingId).reduce((s, l) => s + l.stars, 0);
    }
    /** Career visual state of a building (0 ruin … 6 finished), derived from its levels: never stored */
    visual(world, buildingId) {
        return visualStage(this.stage(world, buildingId), this.buildingStars(world, buildingId));
    }
    /** the visual state the building would reach if `levelId` were done with `stars` stars (level sheet preview) */
    visualIf(levelId, stars) {
        const f = levelById(levelId);
        if (!f)
            return 0;
        const ls = this.levels(f.city.world).filter((l) => l.level.building === f.level.building);
        let cleared = 0, total = 0;
        for (const l of ls) {
            const s = l.level.id === levelId ? Math.max(l.stars, stars) : l.stars;
            if (s > 0)
                cleared++;
            total += s;
        }
        return visualStage(cleared, total);
    }
    cityStars(world) {
        const ls = this.levels(world);
        return { stars: ls.reduce((s, l) => s + l.stars, 0), max: ls.length * 3, cleared: ls.filter((l) => l.cleared).length, total: ls.length };
    }
    /* ---------------------------------------------------------------- city chest */
    /** the city is complete: 36/36 stars (every level at 3 stars, so every building is finished) */
    cityComplete(world) {
        const city = cityOf(world);
        if (!city || !this.canPlay(world))
            return false;
        const cs = this.cityStars(world);
        return cs.total > 0 && cs.stars === cs.max && city.buildings.every((b) => this.visual(world, b.id) >= 6);
    }
    chestKey(world) {
        return `construction:chest:${world}`;
    }
    chestState(world) {
        if (this.wallet.has(this.chestKey(world)))
            return 'claimed';
        return this.cityComplete(world) ? 'ready' : 'locked';
    }
    /**
     * Draw an item the player does not own: CITY_CHEST.rarity first, then the fallback rarities in order.
     * null = everything is owned. `rng` returns [0, 1) (injected for the tests).
     */
    pickChestItem(rng = Math.random) {
        const pool = chestPool();
        for (const r of [CITY_CHEST.rarity, ...CITY_CHEST.fallback]) {
            const free = pool.filter((it) => it.rarity === r && !this.wallet.owns(it.id));
            if (free.length)
                return free[Math.min(free.length - 1, Math.floor(rng() * free.length))].id;
        }
        return null;
    }
    /**
     * The chest as shown to the player (does NOT pay anything). The drawn item is remembered in the
     * save, so closing and reopening the chest shows the same item; it is drawn again only if the player
     * obtained it in the meantime. Returns null when the chest is not available.
     */
    chestOffer(world, now, rng = Math.random) {
        if (this.chestState(world) !== 'ready')
            return null;
        const p = this.progress(world);
        const kept = p.cityChest?.item;
        if (kept && !this.wallet.owns(kept) && chestPool().some((it) => it.id === kept))
            return { item: kept, changed: false };
        const item = this.pickChestItem(rng);
        if (item) {
            p.cityChest = { item, at: now };
            return { item, changed: true };
        }
        const had = p.cityChest !== undefined;
        delete p.cityChest;
        return { item: null, changed: had };
    }
    /** Pay the chest (only from the « Récupérer » button). Once per city, ever (ledger). */
    claimChest(world, now, rng = Math.random) {
        const offer = this.chestOffer(world, now, rng);
        if (!offer)
            return null;
        const compensation = offer.item ? 0 : DUPLICATE_COINS[CITY_CHEST.rarity];
        const grant = this.wallet.grant(this.chestKey(world), {
            coins: CITY_CHEST.coins + compensation,
            crystals: CITY_CHEST.crystals,
            ...(offer.item ? { items: [offer.item] } : {}),
        }, now);
        if (!grant.ok)
            return null;
        return { grant, item: offer.item, compensation };
    }
    /**
     * Record a finished Construction run (called by Meta.onRunEnd, inside the same save commit).
     */
    record(levelId, run, now) {
        const found = levelById(levelId);
        const base = {
            accepted: false, levelId, stars: 0, starsBefore: 0, starsAfter: 0, newStars: [], starGrant: { coins: 0, crystals: 0 },
            buildingId: found?.level.building ?? '', stageBefore: 0, stageAfter: 0, visualBefore: 0, visualAfter: 0, buildingGrant: null, cityGrant: null, unlockedNext: null,
        };
        if (!found || found.city.world !== run.world)
            return { ...base, reason: 'unknown' };
        const { city, level } = found;
        if (!this.canPlay(city.world))
            return { ...base, reason: 'theme' };
        const view = this.level(levelId);
        if (!view.unlocked)
            return { ...base, reason: 'locked' };
        // a mission already at 3 stars is closed for good: nothing to record (the run itself is still counted by Meta)
        if (view.perfect)
            return { ...base, reason: 'perfect', starsBefore: 3, starsAfter: 3, stars: 0 };
        const stars = starsFor(level, run);
        const stageBefore = this.stage(city.world, level.building);
        const visualBefore = this.visual(city.world, level.building);
        const nextBefore = this.levels(city.world).find((l) => l.level.n === level.n + 1);
        const p = this.progress(city.world);
        const prev = p.levels[levelId] ?? { stars: 0, best: 0 };
        p.levels[levelId] = { stars: Math.max(prev.stars, stars), best: Math.max(prev.best, run.height) };
        // star rewards: each rank once, ever (ledger)
        const newStars = [];
        const starGrant = { coins: 0, crystals: 0 };
        for (let s = 1; s <= stars; s++) {
            const g = this.wallet.grant(`construction:${levelId}:star${s}`, STAR_REWARDS[s], now);
            if (g.ok) {
                newStars.push(s);
                starGrant.coins += g.coins;
                starGrant.crystals += g.crystals;
            }
        }
        const stageAfter = this.stage(city.world, level.building);
        p.buildings[level.building] = stageAfter;
        let buildingGrant = null;
        // v0.17: the building bonus is paid when the building is really finished (its 3 missions at 3 stars).
        // Same ledger key as before: a bonus already received under the former rule stays acquired, never paid twice.
        if (this.buildingDone(city.world, level.building)) {
            const g = this.wallet.grant(`construction:${level.building}`, BUILDING_REWARD, now);
            if (g.ok)
                buildingGrant = g;
        }
        let cityGrant = null;
        const cs = this.cityStars(city.world);
        if (cs.stars === cs.max) {
            const g = this.wallet.grant(`construction:city:${city.world}`, { items: [city.exclusive] }, now);
            if (g.ok)
                cityGrant = g;
        }
        const nextAfter = this.levels(city.world).find((l) => l.level.n === level.n + 1);
        return {
            accepted: true, levelId, stars, starsBefore: prev.stars, starsAfter: p.levels[levelId].stars, newStars, starGrant,
            buildingId: level.building, stageBefore, stageAfter, visualBefore, visualAfter: this.visual(city.world, level.building), buildingGrant, cityGrant,
            unlockedNext: nextAfter && nextAfter.unlocked && !(nextBefore?.unlocked) ? nextAfter.level.id : null,
        };
    }
}
