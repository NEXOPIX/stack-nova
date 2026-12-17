import { RecordIds, StatIds, WorldIds } from '../core/ids.js';
const R = {
    common: { coins: 100, xp: 20 },
    uncommon: { coins: 175, xp: 40, crystals: 1 },
    rare: { coins: 250, xp: 60, crystals: 3 },
    epic: { coins: 500, xp: 150, crystals: 8 },
    legendary: { coins: 1000, xp: 300, crystals: 20 },
    mythic: { coins: 2000, xp: 500, crystals: 40 },
};
const st = (id) => (c) => c.stat(id);
const best = (id) => (c) => c.best(id);
const H = best(RecordIds.BEST_HEIGHT);
const HW = (world) => (c) => c.bestIn(RecordIds.BEST_HEIGHT, world);
function a(id, name, desc, icon, rarity, target, metric, extra) {
    return { id: `ach.${id}`, name, desc, icon, rarity, target, metric, reward: { ...R[rarity], ...extra } };
}
export const ACHIEVEMENTS = [
    a('first_build', 'Première pierre', 'Poser votre premier étage', 'tower', 'common', 1, st(StatIds.TOTAL_FLOORS)),
    a('height_10', 'Dix étages', 'Atteindre 10 étages en une partie', 'tower', 'common', 10, H),
    a('height_25', 'Gratte-ciel', 'Atteindre 25 étages en une partie', 'tower', 'rare', 25, H),
    a('height_50', 'Tour d’ivoire', 'Atteindre 50 étages en une partie', 'tower', 'epic', 50, H),
    a('height_100', 'Cent étages', 'Atteindre 100 étages en une partie', 'tower', 'legendary', 100, H, { crystals: 60 }),
    a('height_150', 'Au-delà des nuages', 'Atteindre 150 étages en une partie', 'tower', 'legendary', 150, H, { items: ['frame.spatial'] }),
    a('floors_100', 'Chantier lancé', 'Construire 100 étages au total', 'floors', 'common', 100, st(StatIds.TOTAL_FLOORS)),
    a('floors_1000', 'Mille étages', 'Construire 1 000 étages au total', 'floors', 'rare', 1000, st(StatIds.TOTAL_FLOORS), { items: ['banner.gold'] }),
    a('floors_5000', 'Bâtisseur de ville', 'Construire 5 000 étages au total', 'floors', 'epic', 5000, st(StatIds.TOTAL_FLOORS)),
    a('floors_20000', 'Métropole', 'Construire 20 000 étages au total', 'floors', 'legendary', 20000, st(StatIds.TOTAL_FLOORS)),
    a('runs_1', 'Premier chantier', 'Terminer une partie', 'runs', 'common', 1, st(StatIds.GAMES_PLAYED), { items: ['frame.silverline'] }),
    a('runs_10', 'Habitué', 'Terminer 10 parties', 'runs', 'common', 10, st(StatIds.GAMES_PLAYED), { items: ['frame.nature'] }),
    a('runs_100', 'Persévérant', 'Terminer 100 parties', 'runs', 'rare', 100, st(StatIds.GAMES_PLAYED)),
    a('runs_500', 'Infatigable', 'Terminer 500 parties', 'runs', 'epic', 500, st(StatIds.GAMES_PLAYED)),
    a('perfect_50', 'Œil précis', 'Réussir 50 placements parfaits', 'perfect', 'common', 50, st(StatIds.TOTAL_PERFECTS)),
    a('perfect_500', 'Main sûre', 'Réussir 500 placements parfaits', 'perfect', 'rare', 500, st(StatIds.TOTAL_PERFECTS), { items: ['frame.cyber'] }),
    a('perfect_2500', 'Précision absolue', 'Réussir 2 500 placements parfaits', 'perfect', 'epic', 2500, st(StatIds.TOTAL_PERFECTS)),
    a('combo_5', 'Maîtrise', 'Enchaîner 5 parfaits d’affilée', 'combo', 'common', 5, best(RecordIds.BEST_COMBO), { items: ['avatar.hoodie'] }),
    a('combo_10', 'Légendaire', 'Enchaîner 10 parfaits d’affilée', 'combo', 'rare', 10, best(RecordIds.BEST_COMBO), { items: ['frame.aurora'] }),
    a('combo_20', 'Métronome', 'Enchaîner 20 parfaits d’affilée', 'combo', 'epic', 20, best(RecordIds.BEST_COMBO)),
    a('combo_40', 'Perfection', 'Enchaîner 40 parfaits d’affilée', 'combo', 'legendary', 40, best(RecordIds.BEST_COMBO), { items: ['frame.starry'] }),
    a('start_5', 'Départ lancé', 'Commencer une partie par 5 parfaits', 'start', 'common', 5, st(StatIds.BEST_PERFECT_START)),
    a('start_15', 'Fondations parfaites', 'Commencer une partie par 15 parfaits', 'start', 'epic', 15, st(StatIds.BEST_PERFECT_START)),
    a('score_1000', 'Premier millier', 'Marquer 1 000 points en une partie', 'score', 'common', 1000, best(RecordIds.BEST_SCORE)),
    a('score_5000', 'Haute voltige', 'Marquer 5 000 points en une partie', 'score', 'rare', 5000, best(RecordIds.BEST_SCORE)),
    a('score_15000', 'Virtuose', 'Marquer 15 000 points en une partie', 'score', 'epic', 15000, best(RecordIds.BEST_SCORE)),
    a('score_40000', 'Inégalable', 'Marquer 40 000 points en une partie', 'score', 'legendary', 40000, best(RecordIds.BEST_SCORE)),
    a('record_1', 'Nouveau sommet', 'Battre votre record personnel', 'record', 'common', 1, st(StatIds.RECORDS_BEATEN)),
    a('record_10', 'Toujours plus haut', 'Battre votre record 10 fois', 'record', 'rare', 10, st(StatIds.RECORDS_BEATEN)),
    a('crystal_10', 'Prospecteur', 'Récolter 10 diamants en jeu', 'crystal', 'common', 10, st(StatIds.TOTAL_CRYSTALS)),
    a('crystal_100', 'Filon', 'Récolter 100 diamants en jeu', 'crystal', 'rare', 100, st(StatIds.TOTAL_CRYSTALS)),
    a('mission_1', 'Au rapport', 'Terminer une mission', 'mission', 'common', 1, st(StatIds.MISSIONS_DONE)),
    a('mission_25', 'Fiable', 'Terminer 25 missions', 'mission', 'rare', 25, st(StatIds.MISSIONS_DONE)),
    a('mission_150', 'Chef de chantier', 'Terminer 150 missions', 'mission', 'epic', 150, st(StatIds.MISSIONS_DONE)),
    a('login_7', 'Fidèle', 'Récupérer 7 cadeaux quotidiens', 'calendar', 'common', 7, (c) => c.loginDays),
    a('login_30', 'Résident', 'Récupérer 30 cadeaux quotidiens', 'calendar', 'rare', 30, (c) => c.loginDays, { items: ['frame.hivernal'] }),
    a('level_5', 'En progression', 'Atteindre le niveau 5', 'level', 'common', 5, (c) => c.level),
    a('level_15', 'Architecte', 'Atteindre le niveau 15', 'level', 'rare', 15, (c) => c.level),
    a('level_30', 'Légende', 'Atteindre le niveau 30', 'level', 'legendary', 30, (c) => c.level),
    a('time_1h', 'Une heure de chantier', 'Jouer une heure au total', 'time', 'common', 3600, st(StatIds.PLAY_SECONDS)),
    a('time_10h', 'Dix heures de chantier', 'Jouer dix heures au total', 'time', 'rare', 36000, st(StatIds.PLAY_SECONDS)),
    // v0.11 — one ladder per new universe (10 / 25 / 50 floors in that universe); each unlocks its cosmetic
    a('dino_10', 'Âge de pierre', 'Atteindre 10 étages dans l’univers Préhistoire', 'tower', 'common', 10, HW(WorldIds.DINO), { items: ['title.firekeeper'] }),
    a('dino_25', 'Maître du feu', 'Atteindre 25 étages dans l’univers Préhistoire', 'tower', 'rare', 25, HW(WorldIds.DINO), { items: ['badge.flint'] }),
    a('dino_50', 'Seigneur des volcans', 'Atteindre 50 étages dans l’univers Préhistoire', 'tower', 'epic', 50, HW(WorldIds.DINO), { items: ['fxb.flint'] }),
    a('cyber_10', 'Ville de demain', 'Atteindre 10 étages dans l’univers Futuriste', 'tower', 'common', 10, HW(WorldIds.CYBER), { items: ['title.pioneer'] }),
    a('cyber_25', 'Anneau orbital', 'Atteindre 25 étages dans l’univers Futuriste', 'tower', 'rare', 25, HW(WorldIds.CYBER), { items: ['badge.orbit'] }),
    a('cyber_50', 'Stratosphère', 'Atteindre 50 étages dans l’univers Futuriste', 'tower', 'epic', 50, HW(WorldIds.CYBER), { items: ['fxb.holo'] }),
    a('medieval_10', 'Premier donjon', 'Atteindre 10 étages dans l’univers Médiéval', 'tower', 'common', 10, HW(WorldIds.MEDIEVAL), { items: ['title.knight'] }),
    a('medieval_25', 'Rempart', 'Atteindre 25 étages dans l’univers Médiéval', 'tower', 'rare', 25, HW(WorldIds.MEDIEVAL), { items: ['badge.shield'] }),
    a('medieval_50', 'Citadelle', 'Atteindre 50 étages dans l’univers Médiéval', 'tower', 'epic', 50, HW(WorldIds.MEDIEVAL), { items: ['fxb.petals'] }),
];
export class Achievements {
    constructor(get, recordKey) {
        this.get = get;
        this.recordKey = recordKey;
    }
    ctx() {
        const d = this.get();
        return {
            stat: (id) => d.stats[id] ?? 0,
            best: (id) => d.records[this.recordKey(id)] ?? 0,
            bestIn: (id, world) => {
                let v = 0;
                for (const [k, x] of Object.entries(d.records))
                    if (k.startsWith(`${id}@`) && k.endsWith(`/${world}`))
                        v = Math.max(v, x);
                return v;
            },
            level: d.player.level,
            loginDays: d.login.totalDays,
        };
    }
    progress(a) {
        return Math.min(1, a.metric(this.ctx()) / a.target);
    }
    value(a) {
        return Math.min(a.target, Math.floor(a.metric(this.ctx())));
    }
    unlocked(a) {
        return this.get().achievements[a.id] !== undefined;
    }
    /**
     * Unlock everything newly reached. Rewards can raise the level, which can unlock level
     * achievements, so it loops until stable.
     */
    evaluate(wallet, now) {
        const d = this.get();
        const out = [];
        for (let pass = 0; pass < 4; pass++) {
            let any = false;
            const c = this.ctx();
            for (const ach of ACHIEVEMENTS) {
                if (d.achievements[ach.id] !== undefined)
                    continue;
                if (ach.metric(c) >= ach.target) {
                    d.achievements[ach.id] = now;
                    out.push({ ach, grant: wallet.grant(`achievement:${ach.id}`, ach.reward, now) });
                    any = true;
                }
            }
            if (!any)
                break;
        }
        return out;
    }
    count() {
        const d = this.get();
        return { unlocked: ACHIEVEMENTS.filter((a) => d.achievements[a.id] !== undefined).length, total: ACHIEVEMENTS.length };
    }
}
