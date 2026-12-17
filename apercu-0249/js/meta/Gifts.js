import { dayId, weekId } from './time.js';
/**
 * Login calendar (7 steps) + weekly chest.
 * Generous by design: the calendar advances one step per day you claim — a missed day
 * never resets it. The chest opens with points earned from missions (10 per daily, 25 per weekly).
 */
export const CHEST_THRESHOLD = 60;
export function calendarReward(cycle, step) {
    const base = [
        { coins: 100 },
        { xp: 40, coins: 50, bonuses: { 'bonus.slow': 2 } },
        { crystals: 3 },
        { coins: 200, bonuses: { 'bonus.undo': 2 } },
        { xp: 80, bonuses: { 'bonus.shield': 1 } },
        { crystals: 5, coins: 100 },
        { crystals: 15, coins: 300, bonuses: { 'bonus.revive': 1 } },
    ];
    const r = { ...base[step] };
    if (step === 6) {
        if (cycle === 0)
            r.items = ['avatar.sneaker'];
        else if (cycle === 1)
            r.items = ['banner.rings'];
        else if (cycle === 2)
            r.items = ['banner.tropical'];
    }
    return r;
}
export function chestReward(firstEver) {
    const b = { 'bonus.revive': 1, 'bonus.shield': 2, 'bonus.boost': 1 };
    return firstEver ? { coins: 500, crystals: 10, xp: 120, items: ['frame.orbit'], bonuses: b } : { coins: 600, crystals: 12, xp: 150, bonuses: b };
}
export class Gifts {
    constructor(get) {
        this.get = get;
    }
    refresh(now) {
        const c = this.get().chest;
        const w = weekId(now);
        if (c.week < w) {
            c.week = w;
            c.points = 0;
            c.opened = false;
        }
    }
    canClaimLogin(now) {
        const l = this.get().login;
        return l.lastClaimDay === null || dayId(now) > l.lastClaimDay;
    }
    /** what the next claim gives */
    nextLoginReward() {
        const l = this.get().login;
        return calendarReward(l.cycle, l.next);
    }
    claimLogin(now, wallet) {
        if (!this.canClaimLogin(now))
            return null;
        const d = this.get();
        const l = d.login;
        const day = dayId(now);
        const res = wallet.grant(`login:${day}`, calendarReward(l.cycle, l.next), now.getTime());
        l.lastClaimDay = day;
        if (!res.ok)
            return null;
        l.totalDays++;
        l.next++;
        if (l.next >= 7) {
            l.next = 0;
            l.cycle++;
        }
        return res;
    }
    canOpenChest() {
        const c = this.get().chest;
        return !c.opened && c.points >= CHEST_THRESHOLD;
    }
    openChest(wallet, now) {
        if (!this.canOpenChest())
            return null;
        const d = this.get();
        const first = !Object.keys(d.ledger).some((k) => k.startsWith('chest:'));
        const res = wallet.grant(`chest:${d.chest.week}`, chestReward(first), now);
        d.chest.opened = true;
        return res.ok ? res : null;
    }
}
