/**
 * STABLE IDENTIFIERS
 * ------------------
 * Every value here is written into player saves. Rules:
 *  - never rename or reuse a value once shipped;
 *  - to retire an id, keep it here and mark it @deprecated;
 *  - new content gets a new id, following the documented pattern.
 */
export const WorldIds = {
    SPACE: 'world.space',
    /** Préhistoire */
    DINO: 'world.dino',
    METROPOLIS: 'world.metropolis',
    MOON: 'world.moon',
    /** Futuriste */
    CYBER: 'world.cyber',
    ANCIENT: 'world.ancient',
    /** @deprecated reserved, never reuse */
    WEST: 'world.west',
    /** @deprecated reserved, never reuse */
    OCEAN: 'world.ocean',
    /** @deprecated reserved, never reuse */
    KINGDOM: 'world.kingdom',
    /** Médiéval (new id: the old 'world.kingdom' stays reserved) */
    MEDIEVAL: 'world.medieval',
};
export const ModeIds = {
    ENDLESS: 'mode.endless',
    CONSTRUCTION: 'mode.construction',
};
export const CurrencyIds = {
    COIN: 'currency.coin',
    CRYSTAL: 'currency.crystal',
};
/** Records are stored per mode + world: `${recordId}@${modeId}/${worldId}` */
export const RecordIds = {
    BEST_SCORE: 'record.best_score',
    BEST_HEIGHT: 'record.best_height',
    BEST_COMBO: 'record.best_combo',
};
export const StatIds = {
    GAMES_PLAYED: 'stat.games_played',
    TOTAL_FLOORS: 'stat.total_floors',
    TOTAL_PERFECTS: 'stat.total_perfects',
    TOTAL_CRYSTALS: 'stat.total_crystals',
    PLAY_SECONDS: 'stat.play_seconds',
    MISSIONS_DONE: 'stat.missions_done',
    RECORDS_BEATEN: 'stat.records_beaten',
    BEST_PERFECT_START: 'stat.best_perfect_start',
    /** runs reaching goals.VICTORY_MIN_HEIGHT floors, counted from v0.7 */
    VICTORIES: 'stat.victories',
};
export const RewardIds = {
    ENDLESS_RUN: 'reward.endless.run',
};
/** Pattern reserved for step 2 (construction mode): level.<world>.<district>.<nn> */
export function levelId(world, district, n) {
    return `level.${world}.${district}.${String(n).padStart(2, '0')}`;
}
/** Pattern reserved for step 2 (city rebuild): building.<world>.<slug> */
export function buildingId(world, slug) {
    return `building.${world}.${slug}`;
}
export function recordKey(record, mode, world) {
    return `${record}@${mode}/${world}`;
}
