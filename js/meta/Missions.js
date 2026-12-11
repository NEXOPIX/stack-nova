import { hash01 } from '../gameplay/rng.js';
import { dayId, weekId } from './time.js';
export function estimateSkill(runs) {
    const recent = runs.slice(-10);
    if (recent.length < 3)
        return { height: 7, perfects: 3, combo: 3, score: 300, runs: runs.length };
    const med = (f) => {
        const v = recent.map(f).sort((a, b) => a - b);
        return v[Math.floor(v.length / 2)];
    };
    return {
        height: Math.max(5, med((r) => r.height)),
        perfects: Math.max(2, med((r) => r.perfects)),
        combo: Math.max(2, med((r) => r.bestCombo)),
        score: Math.max(200, med((r) => r.score)),
        runs: runs.length,
    };
}
const nice = (n, step) => Math.max(step, Math.round(n / step) * step);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const TEMPLATES = {
    floors: {
        id: 'floors', kind: 'sum', metric: (r) => r.height,
        title: (n) => `Construire ${n} étages`,
        target: (s, t) => (t === 'weekly' ? nice(Math.max(100, s.height * 22), 10) : clamp(nice(s.height * 2.2, 5), 10, 150)),
    },
    runs: {
        id: 'runs', kind: 'sum', metric: () => 1,
        title: (n) => `Jouer ${n} parties`,
        target: () => 3,
    },
    perfects: {
        id: 'perfects', kind: 'sum', metric: (r) => r.perfects,
        title: (n) => `Réussir ${n} placements parfaits`,
        target: (s, t) => (t === 'weekly' ? nice(Math.max(60, s.perfects * 14), 10) : clamp(nice(s.perfects * (t === 'easy' ? 1.5 : 2.5), 5), 5, 120)),
    },
    reach: {
        id: 'reach', kind: 'max', metric: (r) => r.height,
        title: (n) => `Atteindre ${n} étages en une partie`,
        target: (s, t) => (t === 'hard' ? Math.max(10, Math.round(s.height * 1.3)) : t === 'weekly' ? Math.max(15, Math.round(s.height * 1.5)) : Math.max(8, Math.round(s.height * 1.05))),
    },
    combo: {
        id: 'combo', kind: 'max', metric: (r) => r.bestCombo,
        title: (n) => `Enchaîner ${n} parfaits d'affilée`,
        target: (s, t) => (t === 'hard' ? clamp(Math.round(s.combo * 1.4) + 1, 4, 25) : clamp(Math.round(s.combo), 3, 15)),
    },
    score: {
        id: 'score', kind: 'max', metric: (r) => r.score,
        title: (n) => `Marquer ${n.toLocaleString('fr-FR')} points en une partie`,
        target: (s, t) => nice(s.score * (t === 'hard' ? 1.35 : 1), s.score > 2000 ? 100 : 50),
    },
    crystals: {
        id: 'crystals', kind: 'sum', metric: (r) => r.crystals,
        title: (n) => (n > 1 ? `Récolter ${n} diamants` : 'Récolter un diamant'),
        target: (s) => (s.height >= 25 ? 2 : 1),
        ok: (s) => s.height >= 9,
    },
    perfectStart: {
        id: 'perfectStart', kind: 'max', metric: (r) => r.perfectStart,
        title: (n) => `Commencer une partie par ${n} parfaits`,
        target: (s) => clamp(Math.round(s.combo * 0.8), 3, 12),
    },
    runsOver: {
        id: 'runsOver', kind: 'count', metric: (r, h) => (r.height >= (h ?? 10) ? 1 : 0),
        title: (n, h) => `Faire ${n} parties de ${h} étages ou plus`,
        target: () => 3,
        param: (s) => Math.max(10, Math.round(s.height)),
    },
    record: {
        id: 'record', kind: 'sum', metric: (r) => (r.recordBeaten ? 1 : 0),
        title: () => 'Battre son record personnel',
        target: () => 1,
        ok: (s) => s.runs >= 3,
    },
    dailies: {
        id: 'dailies', kind: 'event',
        title: (n) => `Terminer ${n} missions quotidiennes`,
        target: () => 10,
    },
    achievements: {
        id: 'achievements', kind: 'event',
        title: (n) => `Débloquer ${n} succès`,
        target: () => 2,
    },
};
const DAILY = {
    easy: ['floors', 'runs', 'perfects'],
    medium: ['reach', 'combo', 'score', 'perfects'],
    hard: ['reach', 'combo', 'score', 'crystals', 'perfectStart'],
};
export const MISSION_REWARD = {
    easy: { coins: 80, xp: 30 },
    medium: { coins: 120, xp: 45, bonuses: { 'bonus.undo': 1 } },
    hard: { coins: 180, xp: 70, crystals: 2, bonuses: { 'bonus.slow': 1 } },
    weekly: { coins: 400, xp: 160, crystals: 6, bonuses: { 'bonus.shield': 1, 'bonus.boost': 1 } },
};
export const CHEST_POINTS = { daily: 10, weekly: 25 };
export class Missions {
    constructor(get) {
        this.get = get;
    }
    seed(period) {
        let h = 7;
        for (let i = 0; i < period.length; i++)
            h = Math.imul(h ^ period.charCodeAt(i), 0x01000193);
        return h >>> 0;
    }
    make(tid, tier, slot, s) {
        const t = TEMPLATES[tid];
        const m = { slot, template: tid, tier, target: t.target(s, tier), progress: 0, claimed: false };
        if (t.param)
            m.param = t.param(s);
        return m;
    }
    pickDaily(period, tier, slot, s, avoid, salt) {
        const pool = DAILY[tier].filter((id) => !avoid.includes(id) && (TEMPLATES[id].ok?.(s) ?? true));
        const k = Math.floor(hash01(this.seed(period), slot * 31 + salt) * pool.length);
        return this.make(pool[k], tier, slot, s);
    }
    newDaily(period, s) {
        const list = [];
        ['easy', 'medium', 'hard'].forEach((tier, slot) => {
            list.push(this.pickDaily(period, tier, slot, s, list.map((m) => m.template), 0));
        });
        return { period, list, rerolls: 0 };
    }
    newWeekly(period, s) {
        const rotating = ['dailies', 'achievements', 'perfects'][Math.floor(hash01(this.seed(period), 5) * 3)];
        const ids = ['floors', 'runsOver', TEMPLATES.record.ok(s) ? 'record' : 'reach', rotating];
        return { period, list: ids.map((id, slot) => this.make(id, 'weekly', slot, s)), rerolls: 0 };
    }
    /** Make sure both boards belong to the current period. Periods never move backwards. */
    refresh(now) {
        const d = this.get();
        const s = estimateSkill(d.runs.filter((r) => !r.mode)); // skill = Infinite runs only (Construction targets cap the height)
        const day = dayId(now), week = weekId(now);
        let changed = false;
        if (!d.missions.daily || d.missions.daily.period < day) {
            d.missions.daily = this.newDaily(day, s);
            changed = true;
        }
        if (!d.missions.weekly || d.missions.weekly.period < week) {
            d.missions.weekly = this.newWeekly(week, s);
            changed = true;
        }
        if (d.missions.dailyDoneThisWeek.week < week)
            d.missions.dailyDoneThisWeek = { week, n: 0 };
        return changed;
    }
    title(m) {
        return TEMPLATES[m.template].title(m.target, m.param);
    }
    reward(m) {
        return MISSION_REWARD[m.tier];
    }
    isDone(m) {
        return m.progress >= m.target;
    }
    /** Apply a finished run to every mission of both boards. */
    onRun(r) {
        const d = this.get();
        const out = [];
        for (const board of ['daily', 'weekly']) {
            const b = d.missions[board];
            if (!b)
                continue;
            for (const m of b.list) {
                const t = TEMPLATES[m.template];
                if (!t.metric || m.claimed || m.progress >= m.target)
                    continue;
                const v = t.metric(r, m.param);
                const before = m.progress;
                if (t.kind === 'max')
                    m.progress = Math.max(m.progress, v);
                else
                    m.progress += v;
                m.progress = Math.min(m.progress, m.target);
                if (m.progress !== before) {
                    out.push({ board, slot: m.slot, title: this.title(m), before, after: m.progress, target: m.target, completed: m.progress >= m.target });
                }
            }
        }
        return out;
    }
    /** Non-run events feeding weekly missions. */
    onEvent(kind, n) {
        const b = this.get().missions.weekly;
        if (!b)
            return;
        for (const m of b.list) {
            if (m.template === kind && !m.claimed)
                m.progress = Math.min(m.target, m.progress + n);
        }
    }
    claim(board, slot, wallet, now) {
        const d = this.get();
        const b = d.missions[board];
        const m = b?.list.find((x) => x.slot === slot);
        if (!b || !m || m.claimed || !this.isDone(m))
            return null;
        const res = wallet.grant(`mission:${b.period}:${slot}`, this.reward(m), now);
        m.claimed = true; // also set when the ledger already had it (no double reward either way)
        if (!res.ok)
            return null;
        d.chest.points += board === 'daily' ? CHEST_POINTS.daily : CHEST_POINTS.weekly;
        d.stats['stat.missions_done'] = (d.stats['stat.missions_done'] ?? 0) + 1;
        if (board === 'daily') {
            d.missions.dailyDoneThisWeek.n++;
            this.onEvent('dailies', 1);
        }
        return res;
    }
    /** One free reroll per day, for an unfinished daily mission. */
    reroll(slot) {
        const d = this.get();
        const b = d.missions.daily;
        if (!b || b.rerolls >= 1)
            return false;
        const i = b.list.findIndex((x) => x.slot === slot);
        const m = b.list[i];
        if (!m || m.claimed || this.isDone(m))
            return false;
        const s = estimateSkill(d.runs.filter((r) => !r.mode)); // skill = Infinite runs only (Construction targets cap the height)
        const tier = m.tier;
        const avoid = b.list.map((x) => x.template);
        if (DAILY[tier].filter((id) => !avoid.includes(id) && (TEMPLATES[id].ok?.(s) ?? true)).length === 0)
            return false;
        const n = this.pickDaily(b.period, tier, slot, s, avoid, 97 + b.rerolls);
        b.list[i] = n;
        b.rerolls++;
        return true;
    }
    claimable() {
        const d = this.get();
        let n = 0;
        for (const b of [d.missions.daily, d.missions.weekly])
            for (const m of b?.list ?? [])
                if (!m.claimed && this.isDone(m))
                    n++;
        return n;
    }
}
