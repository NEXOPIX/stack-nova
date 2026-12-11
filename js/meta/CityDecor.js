import { ACHIEVEMENTS } from './Achievements.js';
export const DECORS = [
    { id: 'decor.port.garlands', name: 'Guirlandes des passerelles', desc: 'Des lumières courent le long des passerelles construites.', need: { kind: 'achievements', n: 3 } },
    { id: 'decor.port.shuttles', name: 'Navettes de ravitaillement', desc: 'Des navettes font la liaison entre les modules.', need: { kind: 'dailies', n: 5 } },
    { id: 'decor.port.drones', name: 'Drones de maintenance', desc: 'Des drones patrouillent au-dessus du Port.', need: { kind: 'achievements', n: 10 } },
    { id: 'decor.port.aurora', name: 'Aurore orbitale', desc: 'Un voile lumineux danse au-dessus de la station.', need: { kind: 'dailies', n: 15 } },
];
const DAILY_KEY = /^mission:\d{4}-\d{2}-\d{2}:/;
export function decorCounts(d) {
    const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
    return {
        achievements: Object.keys(d.achievements ?? {}).filter((k) => ids.has(k)).length,
        dailies: Object.keys(d.ledger ?? {}).filter((k) => DAILY_KEY.test(k)).length,
    };
}
export function decors(d) {
    const c = decorCounts(d);
    return DECORS.map((def) => {
        const have = c[def.need.kind];
        return { def, have, unlocked: have >= def.need.n };
    });
}
