import { ITEMS, ITEM_BY_ID, LEVEL_REWARDS, RARITY_LABEL, TYPE_LABEL, levelReward } from '../meta/catalog.js';
import { ACHIEVEMENTS } from '../meta/Achievements.js';
import { CHEST_THRESHOLD, calendarReward } from '../meta/Gifts.js';
import { MISSION_REWARD } from '../meta/Missions.js';
import { formatCountdown, nextDayStart, nextWeekStart } from '../meta/time.js';
import { RecordIds, StatIds } from '../core/ids.js';
import { VICTORY_MIN_HEIGHT } from '../meta/goals.js';
import { loadPhoto, processPhoto, savePhoto } from '../save/PhotoStore.js';
import { BONUS_ICON, ICON, achIconSvg, avatarMedal, avatarSvg, bannerPreview, escapeHtml, frameArt, ic, mailboxArt } from './art.js';
import { badgeArt } from './ShopUi.js';
const $ = (id) => document.getElementById(id);
const fmt = (n) => n.toLocaleString('fr-FR').replace(/ | /g, ' ');
/** wallet chips: exact up to 99 999, then « 123,4 k » / « 1,23 M » (rounded DOWN, never overstated) */
const fmtWallet = (n) => n < 100000 ? fmt(n)
    : n < 1000000 ? `${(Math.floor(n / 100) / 10).toLocaleString('fr-FR')} k`
        : `${(Math.floor(n / 10000) / 100).toLocaleString('fr-FR')} M`;
export class MetaUi {
    constructor(ui, meta, fb, onPlay) {
        this.ui = ui;
        this.meta = meta;
        this.fb = fb;
        this.onPlay = onPlay;
        this.photo = null;
        this.pickerType = 'avatar';
        this.openShop = () => { };
        /** opens the inventory on a category (set by the game once the inventory exists) */
        this.openInventory = () => { };
        /* ================================================================ toasts */
        this.queue = [];
        this.visible = 0;
        this.showAllRuns = false;
        document.querySelectorAll('.st-ic[data-icon]').forEach((el) => (el.innerHTML = BONUS_ICON[el.dataset.icon] ?? ''));
        $('nav-ic-home').innerHTML = ICON.home;
        $('nav-ic-goals').innerHTML = ICON.goals;
        $('nav-ic-profile').innerHTML = ICON.profile;
        $('nav-ic-inv').innerHTML = ic('box');
        $('nav').querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', (e) => {
            e.stopPropagation();
            if (b.dataset.tab !== this.ui.current)
                this.fb.sfx('tab');
            this.ui.show(b.dataset.tab);
        }));
        ui.on('home-profile', () => ui.show('profile'));
        ui.on('card-missions', () => ui.show('objectives'));
        ui.on('card-gift', () => {
            if (this.meta.badges().gift)
                this.claimLogin();
            else
                ui.show('objectives');
        });
        $('objectives-body').addEventListener('click', (e) => this.onObjectivesClick(e));
        $('profile-body').addEventListener('click', (e) => this.onProfileClick(e));
        $('picker-grid').addEventListener('click', (e) => this.onPickerClick(e));
        $('photo-input').addEventListener('change', () => this.onPhoto());
        $('name-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveName();
        });
        ui.onScreen = (s) => {
            if (s === 'home')
                this.renderHome();
            if (s === 'objectives')
                this.renderObjectives();
            if (s === 'profile')
                this.renderProfile();
        };
        meta.onChange(() => this.refresh());
        loadPhoto().then((p) => { this.photo = p; this.refresh(); }).catch(() => { });
        // periods & countdowns: check every 20 s and when the app comes back
        setInterval(() => { if (!document.hidden) {
            this.meta.tick();
            this.refresh();
        } }, 20000);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) {
            this.meta.tick();
            this.refresh();
        } });
        window.addEventListener('storage', (e) => { if (e.key === 'apercu0249.save')
            this.meta.external(); });
        this.refresh();
        // first launch: ask for a pseudonym once
        if (!this.meta.data.profile.name)
            setTimeout(() => { if (this.ui.current === 'home' && !this.ui.topModal)
                this.openName(); }, 900);
    }
    refresh() {
        this.renderHome();
        this.renderBadges();
        if (this.ui.current === 'objectives')
            this.renderObjectives();
        if (this.ui.current === 'profile')
            this.renderProfile();
    }
    /* ================================================================ shared bits */
    avatarHtml(size, avatar = this.meta.data.profile.avatar, frame = this.meta.data.profile.frame) {
        const inner = avatar === 'avatar.photo' && this.photo
            ? `<img src="${escapeHtml(this.photo)}" alt="">`
            : avatarSvg(avatar === 'avatar.photo' ? 'avatar.cap' : avatar);
        return `<span class="avatar av-${size} ${escapeHtml(frame.replace('.', '-'))}${frameArt(frame) ? ' has-frame-art' : ''}">${inner}${frameArt(frame)}</span>`;
    }
    rewardChips(r) {
        const out = [];
        if (r.coins)
            out.push(`<span class="rw rw-coin">${ICON.coin}<b class="num">${fmt(r.coins)}</b></span>`);
        if (r.crystals)
            out.push(`<span class="rw rw-gem">${ICON.gem}<b class="num">${r.crystals}</b></span>`);
        if (r.xp)
            out.push(`<span class="rw rw-xp"><i class="xp-tag">XP</i><b class="num">${r.xp}</b></span>`);
        for (const id of r.items ?? []) {
            const it = ITEM_BY_ID.get(id);
            if (it)
                out.push(`<span class="rw rw-item r-${it.rarity}">${escapeHtml(typeLabel(it.type))} ${escapeHtml(it.name)}</span>`);
        }
        for (const [b, n] of Object.entries(r.bonuses ?? {})) {
            if (n)
                out.push(`<span class="rw rw-bonus">${BONUS_ICON[b] ?? ''}<b class="num">${n}</b></span>`);
        }
        return out.join('');
    }
    displayName() {
        return this.meta.data.profile.name || 'Joueur';
    }
    /* ================================================================ home */
    renderHome() {
        const m = this.meta;
        const lv = m.level();
        $('home-avatar').innerHTML = this.avatarHtml('sm');
        $('home-name').innerHTML = `${escapeHtml(this.displayName())}${badgeArt(m.data.profile.badge, 18)}`;
        const title = ITEM_BY_ID.get(m.data.profile.title);
        $('home-rank').textContent = title && title.id !== 'title.none' ? title.name : m.rank();
        $('home-level').textContent = String(lv.level);
        $('home-xp').style.width = `${Math.round(lv.progress * 100)}%`;
        $('home-coins').textContent = fmtWallet(m.coins());
        $('home-crystals').textContent = fmtWallet(m.crystals());
        $('home-coins').parentElement.title = `${fmt(m.coins())} pièces`;
        $('home-crystals').parentElement.title = `${fmt(m.crystals())} diamants`;
        $('world-pill').querySelector('.wp-name').textContent = ITEM_BY_ID.get(m.data.profile.theme)?.name ?? 'Space City';
        $('home-best').textContent = fmt(m.best(RecordIds.BEST_SCORE));
        $('home-best-h').textContent = String(m.best(RecordIds.BEST_HEIGHT));
        const daily = m.data.missions.daily?.list ?? [];
        const done = daily.filter((x) => x.progress >= x.target).length;
        $('hc-missions').textContent = `${done}/${daily.length || 3}`;
        $('hc-ring-fg').style.strokeDashoffset = String(94.2 * (1 - done / Math.max(1, daily.length)));
        const claim = m.missions.claimable();
        $('hc-missions-sub').textContent = claim ? `${claim} à récupérer` : done === daily.length && daily.length ? 'toutes terminées' : 'du jour';
        const b = m.badges();
        // "Courrier hebdo" is 14 px longer than "Coffre hebdo": slightly tighter letters keep the card on its height
        $('hc-gift-title').classList.toggle('hc-mail', !b.gift);
        $('hc-gift-icon').innerHTML = b.chest ? mailboxArt('icon') : ic('gift', 'gold', 'glow');
        if (b.gift) {
            $('hc-gift-title').textContent = 'Cadeau';
            $('hc-gift-sub').textContent = 'du jour à récupérer';
        }
        else if (b.chest) {
            $('hc-gift-title').textContent = 'Courrier hebdo';
            $('hc-gift-sub').textContent = 'prêt à ouvrir';
        }
        else {
            $('hc-gift-title').textContent = 'Courrier hebdo';
            $('hc-gift-sub').textContent = `${Math.min(m.data.chest.points, CHEST_THRESHOLD)}/${CHEST_THRESHOLD} points`;
        }
    }
    renderBadges() {
        const b = this.meta.badges();
        $('badge-missions').hidden = b.missions === 0;
        $('badge-gift').hidden = !(b.gift || b.chest);
        $('badge-nav-goals').hidden = !(b.missions || b.gift || b.chest);
    }
    /* ================================================================ objectives */
    renderObjectives() {
        const m = this.meta;
        const d = m.data;
        const now = new Date(m.now());
        const dayLeft = formatCountdown(nextDayStart(now).getTime() - now.getTime());
        const weekLeft = formatCountdown(nextWeekStart(now).getTime() - now.getTime());
        const canGift = m.gifts.canClaimLogin(now);
        const l = d.login;
        const days = Array.from({ length: 7 }, (_, i) => {
            const r = calendarReward(l.cycle, i);
            const state = i < l.next ? 'done' : i === l.next ? (canGift ? 'today' : 'next') : 'later';
            const main = r.items?.length ? `${ic('gift', 'magenta', 'glow')}<span class="cal-item">Objet</span>`
                : r.crystals ? `${ICON.gem}<b class="num">${r.crystals}</b>` : r.coins ? `${ICON.coin}<b class="num">${r.coins}</b>` : `${ICON.xp}<b class="num">${r.xp}</b>`;
            const label = r.items?.length ? ` title="${escapeHtml(ITEM_BY_ID.get(r.items[0]).name)}"` : '';
            return `<li class="cal ${state}${i === 6 ? ' big' : ''}"${label}><span class="cal-d">J${i + 1}</span><span class="cal-r">${main}</span>${state === 'done' ? `<span class="cal-ok">${ICON.check}</span>` : ''}</li>`;
        }).join('');
        const calItems = Array.from({ length: 7 }, (_, i) => ({ i, r: calendarReward(l.cycle, i) }))
            .filter((x) => x.r.items?.length)
            .map((x) => `J${x.i + 1} : <b>${escapeHtml(ITEM_BY_ID.get(x.r.items[0]).name)}</b>`).join(' · ');
        const mission = (ms, board, canReroll) => {
            const done = ms.progress >= ms.target;
            const pct = Math.round((ms.progress / ms.target) * 100);
            const tier = { easy: 'Facile', medium: 'Moyen', hard: 'Difficile', weekly: 'Semaine' }[ms.tier];
            const action = ms.claimed
                ? `<span class="m-done">${ICON.check}Récupérée</span>`
                : done
                    ? `<button class="btn btn--success btn-claim" data-act="claim" data-board="${board}" data-slot="${ms.slot}">Récupérer</button>`
                    : canReroll ? `<button class="btn btn--nav btn--sm m-reroll" data-act="reroll" data-slot="${ms.slot}" aria-label="Changer cette mission (gratuit, 1 par jour)">${ICON.reroll}<span>Changer</span></button>` : '';
            return `<li class="mission tile m-${ms.tier} ${done ? 'is-done' : ''} ${ms.claimed ? 'is-claimed' : ''}">
        <div class="m-main"><span class="m-tier t-${ms.tier}">${tier}</span><p class="m-title">${escapeHtml(m.missions.title(ms))}</p>
        <div class="m-prog"><span class="bar ${done ? 'bar-gold' : ''}"><i style="width:${pct}%"></i></span><span class="num">${fmt(ms.progress)}/${fmt(ms.target)}</span></div>
        <div class="m-rw">${this.rewardChips(MISSION_REWARD[ms.tier])}</div></div>
        <div class="m-act">${action}</div></li>`;
        };
        const daily = d.missions.daily, weekly = d.missions.weekly;
        // the free change is offered only when a mission can really be changed (not finished, not collected):
        // the header and the buttons follow the same rule (0.24.2)
        const canReroll = (daily?.rerolls ?? 1) < 1 && (daily?.list ?? []).some((x) => !x.claimed && x.progress < x.target);
        const pts = Math.min(d.chest.points, CHEST_THRESHOLD);
        $('objectives-body').innerHTML = `
      <header class="panel-head"><h2>Objectifs</h2><p>Nouvelles missions dans <b>${dayLeft}</b></p></header>
      <div class="obj-summary">
        <div class="tile"><span class="num">${[...(daily?.list ?? [])].filter((x) => x.progress >= x.target).length}/${daily?.list.length ?? 0}</span><small>du jour</small></div>
        <div class="tile"><span class="num">${[...(weekly?.list ?? [])].filter((x) => x.progress >= x.target).length}/${weekly?.list.length ?? 0}</span><small>de la semaine</small></div>
        <div class="tile gold"><span class="num">${pts}/${CHEST_THRESHOLD}</span><small>points de courrier</small></div>
      </div>
      <section class="pcard gift-card">
        <div class="pcard-head"><h3>${ic('gift', 'gold', 'glow')}Cadeau quotidien</h3><span class="muted">Un cadeau par jour · le calendrier ne recule jamais</span></div>
        <ol class="calendar">${days}</ol>
        ${calItems ? `<p class="cal-note">${calItems}</p>` : ''}
        ${canGift ? `<button class="btn btn--lg btn--md btn--success" data-act="gift">Récupérer le cadeau</button>` : `<p class="muted center">Prochain cadeau dans ${dayLeft}</p>`}
      </section>
      <section class="pcard">
        <div class="pcard-head"><h3>${ic('target', 'cyan', 'glow')}Missions du jour</h3><span class="muted">${canReroll ? '1 changement gratuit : touchez « Changer »' : 'Renouvelées à minuit'}</span></div>
        <ul class="missions">${(daily?.list ?? []).map((x) => mission(x, 'daily', canReroll)).join('')}</ul>
      </section>
      <section class="pcard">
        <div class="pcard-head"><h3>${ic('star', 'gold', 'glow')}Missions de la semaine</h3><span class="muted">Fin dans ${weekLeft}</span></div>
        <ul class="missions">${(weekly?.list ?? []).map((x) => mission(x, 'weekly', false)).join('')}</ul>
      </section>
      <section class="pcard chest-card ${m.gifts.canOpenChest() ? 'is-ready' : ''}">
        <div class="chest-art">${mailboxArt('card')}</div>
        <div class="chest-info"><h3>Courrier de la semaine</h3>
          <p class="muted">Chaque mission terminée rapporte des points (10 par mission du jour, 25 par mission de la semaine).</p>
          <div class="m-prog"><span class="bar bar-gold"><i style="width:${(pts / CHEST_THRESHOLD) * 100}%"></i></span><span class="num">${pts}/${CHEST_THRESHOLD}</span></div>
          ${d.chest.opened ? `<p class="muted">Ouvert cette semaine · nouveau courrier dans ${weekLeft}</p>` : `<button class="btn ${m.gifts.canOpenChest() ? 'btn--lg btn--md btn--success' : 'btn--nav'}" data-act="chest" ${m.gifts.canOpenChest() ? '' : 'disabled'}>Ouvrir courrier</button>`}
        </div>
      </section>`;
    }
    onObjectivesClick(e) {
        const b = e.target.closest('[data-act]');
        if (!b)
            return;
        e.stopPropagation();
        const act = b.dataset.act;
        if (act === 'gift')
            this.claimLogin();
        else if (act === 'claim') {
            const r = this.meta.claimMission(b.dataset.board, Number(b.dataset.slot));
            if (r) {
                this.fb.sfx('coins');
                this.fb.haptic(15);
                this.flyReward(b, r.grant);
                this.toastAchievements(r.achievements.map((x) => x.ach));
                this.toastLevels(r.grant.levelsReached);
            }
            this.refresh();
        }
        else if (act === 'reroll') {
            this.fb.click();
            // two steps: « Changer », then « Confirmer » (a stray tap does not spend the day's only change)
            if (!b.classList.contains('is-confirm')) {
                for (const o of $('objectives-body').querySelectorAll('.m-reroll.is-confirm'))
                    this.unconfirm(o);
                b.classList.add('is-confirm');
                b.querySelector('span').textContent = 'Confirmer';
                b.setAttribute('aria-label', 'Confirmer le changement de cette mission');
                window.setTimeout(() => this.unconfirm(b), 4000);
                return;
            }
            if (this.meta.reroll(Number(b.dataset.slot)))
                this.ui.toast('Mission remplacée');
            this.refresh();
        }
        else if (act === 'chest') {
            const g = this.meta.openChest();
            if (g)
                this.showReward('Courrier de la semaine', g, true);
        }
    }
    /** back to « Changer » (confirmation not given in time, or another mission chosen) */
    unconfirm(b) {
        if (!b.isConnected || !b.classList.contains('is-confirm'))
            return;
        b.classList.remove('is-confirm');
        b.querySelector('span').textContent = 'Changer';
        b.setAttribute('aria-label', 'Changer cette mission (gratuit, 1 par jour)');
    }
    claimLogin() {
        const r = this.meta.claimLogin();
        if (!r)
            return;
        this.showReward('Cadeau du jour', r.grant, false);
        this.toastAchievements(r.achievements.map((x) => x.ach));
    }
    /* ================================================================ reward reveal */
    showReward(title, g, chest) {
        $('reward-title').textContent = title;
        const stage = $('reward-stage');
        stage.innerHTML = chest ? mailboxArt('stage') : `<div class="gift-orb">${ICON.gift}</div>`;
        stage.classList.remove('opened');
        const items = $('reward-items');
        const lines = [];
        if (g.coins)
            lines.push(`<li>${ICON.coin}<b class="num">+${fmt(g.coins)}</b><span>pièces</span></li>`);
        if (g.crystals)
            lines.push(`<li>${ICON.gem}<b class="num">+${g.crystals}</b><span>diamants</span></li>`);
        if (g.xp)
            lines.push(`<li>${ICON.xp}<b class="num">+${g.xp}</b><span>XP</span></li>`);
        for (const [b, n] of Object.entries(g.bonuses ?? {})) {
            lines.push(`<li><span class="ri-bonus">${BONUS_ICON[b] ?? ''}</span><b class="num">+${n}</b><span>${escapeHtml(ITEM_BY_ID.get(b)?.name ?? '')}</span></li>`);
        }
        for (const id of g.newItems) {
            const it = ITEM_BY_ID.get(id);
            const art = it.type === 'avatar' ? this.avatarHtml('sm', id, 'frame.none')
                : it.type === 'frame' ? this.avatarHtml('sm', this.meta.data.profile.avatar, id)
                    : `<span class="ri-sw ${escapeHtml(it.id.replace('.', '-'))}"></span>`;
            lines.push(`<li class="ri-item r-${it.rarity}">${art}<b>${escapeHtml(it.name)}</b><span>${escapeHtml(typeLabel(it.type))} · ${RARITY_LABEL[it.rarity]}</span></li>`);
        }
        items.innerHTML = `<ul>${lines.join('')}</ul>`;
        items.classList.remove('show');
        this.ui.open('reward');
        // shake -> open -> reveal
        if (chest)
            setTimeout(() => this.fb.sfx('chest'), 600);
        setTimeout(() => { stage.classList.add('opened'); if (!chest)
            this.fb.reward(); this.fb.haptic(25); }, chest ? 650 : 350);
        setTimeout(() => items.classList.add('show'), chest ? 900 : 550);
        if (g.levelsReached.length)
            setTimeout(() => this.toastLevels(g.levelsReached), 1200);
    }
    /** small "+80 pièces" bubble rising from a claim button */
    flyReward(from, g) {
        const r = from.getBoundingClientRect();
        const el = document.createElement('div');
        el.className = 'fly';
        el.innerHTML = [g.coins ? `${ICON.coin}+${fmt(g.coins)}` : '', g.crystals ? `${ICON.gem}+${g.crystals}` : '', g.xp ? `+${g.xp} XP` : ''].filter(Boolean).join(' ');
        el.style.left = `${r.left + r.width / 2}px`;
        el.style.top = `${r.top}px`;
        document.getElementById('app').appendChild(el);
        setTimeout(() => el.remove(), 1100);
    }
    /** at most two notifications on screen; the rest wait their turn */
    toast(html, cls = '') {
        this.queue.push({ html, cls });
        this.pump();
    }
    pump() {
        while (this.visible < 2 && this.queue.length) {
            const { html, cls } = this.queue.shift();
            const el = document.createElement('div');
            el.className = `toast-card ${cls}`;
            el.innerHTML = html;
            $('toasts').appendChild(el);
            this.visible++;
            setTimeout(() => el.classList.add('out'), 2600);
            setTimeout(() => { el.remove(); this.visible--; this.pump(); }, 3000);
        }
    }
    toastAchievements(list) {
        list.forEach((a, i) => setTimeout(() => {
            if (i === 0)
                this.fb.achievement();
            this.toast(`<span class="ach-ic r-${a.rarity}">${achIconSvg(a.icon)}</span><span><small>Succès ${RARITY_LABEL[a.rarity].toLowerCase()}</small><b>${escapeHtml(a.name)}</b></span><span class="t-rw">${this.rewardChips({ coins: a.reward.coins, crystals: a.reward.crystals })}</span>`, `r-${a.rarity}`);
        }, i * 700));
    }
    toastLevels(levels) {
        if (levels.length)
            this.fb.sfx('levelup');
        for (const l of levels) {
            const r = levelReward(l);
            this.toast(`<span class="lvl-ic num">${l}</span><span><small>Niveau supérieur</small><b>Niveau ${l} atteint</b></span><span class="t-rw">${this.rewardChips(r)}</span>`, 'r-level');
        }
    }
    /* ================================================================ game over summary */
    overSummary(o) {
        const el = $('over-meta');
        const parts = [];
        const done = o.missions.filter((m) => m.completed);
        if (done.length)
            parts.push(`<span class="om ok">${ICON.check}${done.length} mission${done.length > 1 ? 's' : ''} terminée${done.length > 1 ? 's' : ''}</span>`);
        else if (o.missions.length)
            parts.push(`<span class="om">${o.missions.length} mission${o.missions.length > 1 ? 's' : ''} en progrès</span>`);
        if (o.achievements.length)
            parts.push(`<span class="om gold">${o.achievements.length} succès débloqué${o.achievements.length > 1 ? 's' : ''}</span>`);
        el.innerHTML = parts.join('');
        el.hidden = parts.length === 0;
        setTimeout(() => {
            this.toastAchievements(o.achievements.map((a) => a.ach));
            this.toastLevels(o.levelsReached);
        }, 900);
    }
    /* ================================================================ profile */
    worldName(id) {
        return ITEMS.find((i) => i.world === id)?.name ?? id.replace('world.', '');
    }
    recordsPanel(sc, ht, cb) {
        const tile = (label, icon, tone, r, unit) => {
            const worlds = Object.entries(r.perWorld).filter(([, v]) => v > 0);
            return `<div class="rec tile">${ic(icon, tone, 'glow')}<div class="rec-main"><span>${label}</span><b class="num">${r.value ? unit(r.value) : '—'}</b>
        ${worlds.length > 1 ? `<small class="rec-worlds">${worlds.map(([w, v]) => `<span>${escapeHtml(this.worldName(w))} ${unit(v)}</span>`).join('<i aria-hidden="true">&nbsp;· </i>')}</small>` : worlds.length ? `<small>${escapeHtml(this.worldName(worlds[0][0]))}</small>` : '<small>Aucune partie</small>'}</div></div>`;
        };
        return `<section class="pcard rec-panel" aria-label="Records"><div class="pcard-head"><h3>${ic('trophy', 'gold')}Records personnels</h3><span class="muted">tous univers</span></div>
      <div class="rec-grid">${tile('Record personnel', 'trophy', 'gold', sc, (v) => `${fmt(v)} pts`)}${tile('Meilleure hauteur', 'bars', 'violet', ht, (v) => `${fmt(v)} ét.`)}${tile('Meilleur combo', 'bolt', 'magenta', cb, (v) => `×${v}`)}</div></section>`;
    }
    earningsPanel() {
        const hist = this.meta.data.history;
        const since = new Date(hist.earnings.since).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
        const est = hist.estimate;
        const row = (icon, cls, label, exact, estimate) => `
      <div class="earn-row tile"><span class="earn-ic">${icon}</span><div class="earn-main"><span>${label}</span>
        <p><b class="num">${fmt(exact)}</b> <em>comptabilisés depuis le ${since}</em></p>
        ${estimate !== null ? `<p class="earn-est"><span class="est-tag">Estimation</span><span class="num">≈ ${fmt(estimate)}</span> avant cette date</p>` : ''}</div></div>`;
        return `<section class="pcard" aria-label="Gains"><div class="pcard-head"><h3>${ic('box', 'gold')}Gains</h3></div>
      ${row(ICON.coin, 'coin', 'Pièces gagnées', hist.earnings.coins, est ? est.coins : null)}
      ${row(ICON.gem, 'gem', 'Diamants gagnés', hist.earnings.diamonds, est ? est.diamonds : null)}
      ${est ? '<p class="muted stat-note">Les gains d’avant le suivi n’ont jamais été enregistrés : l’estimation additionne le solde de ce jour-là et le prix catalogue des achats connus. Elle reste approximative ; tout gain est désormais compté exactement (parties, missions, calendrier, courrier, succès, niveaux).</p>' : ''}</section>`;
    }
    progressPanel() {
        const ev = this.meta.data.history.records;
        const scores = ev.filter((e) => e.kind === 'score');
        if (!scores.length)
            return '';
        // step chart of the best score over time (all worlds)
        const pts = [];
        let cur = 0;
        for (const e of [...scores].sort((a, b) => a.t - b.t))
            if (e.value > cur) {
                cur = e.value;
                pts.push({ t: e.t, v: cur });
            }
        const W = 320, H = 110, P = 8;
        const t0 = pts[0].t, t1 = Math.max(pts[pts.length - 1].t, t0 + 1), vmax = pts[pts.length - 1].v || 1;
        const x = (t) => P + ((t - t0) / (t1 - t0)) * (W - 2 * P);
        const y = (v) => H - P - (v / vmax) * (H - 2 * P);
        let d = `M${x(pts[0].t).toFixed(1)},${y(pts[0].v).toFixed(1)}`;
        for (let i = 1; i < pts.length; i++)
            d += ` H${x(pts[i].t).toFixed(1)} V${y(pts[i].v).toFixed(1)}`;
        d += ` H${W - P}`;
        const area = `${d} V${H - P} H${P} Z`;
        const last = [...ev].sort((a, b) => b.t - a.t).slice(0, 5);
        const date = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
        return `<section class="pcard" aria-label="Progression"><div class="pcard-head"><h3>${ic('bars', 'violet')}Progression</h3><span class="muted">${pts.length} record${pts.length > 1 ? 's' : ''} de score</span></div>
      <svg class="prog-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Évolution du record de score">
        <defs><linearGradient id="pg-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffc64f" stop-opacity=".35"/><stop offset="1" stop-color="#ffc64f" stop-opacity="0"/></linearGradient></defs>
        <path d="${area}" fill="url(#pg-fill)"/><path d="${d}" fill="none" stroke="#ffc64f" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
        ${pts.map((p) => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3" fill="#ffe8a8"/>`).join('')}
      </svg>
      <div class="prog-axis"><span>${date(t0)}</span><b class="num">${fmt(vmax)} pts</b><span>${date(t1)}</span></div>
      <ul class="rec-log">${last.map((e) => `<li><span class="rl-k ${e.kind}">${e.kind === 'score' ? 'Score' : 'Hauteur'}</span><b class="num">${e.kind === 'score' ? fmt(e.value) : `${e.value} ét.`}</b><span>${escapeHtml(this.worldName(e.world))}</span><time>${date(e.t)}</time></li>`).join('')}</ul></section>`;
    }
    bestRunsPanel() {
        const best = this.meta.data.history.best;
        if (!best.length)
            return '';
        const list = this.showAllRuns ? best : best.slice(0, 5);
        const date = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
        return `<section class="pcard" aria-label="Meilleures parties"><div class="pcard-head"><h3>${ic('medal', 'gold')}Meilleures parties</h3><span class="muted">top ${best.length}</span></div>
      <ol class="best-runs">${list.map((r, i) => `<li class="${i < 3 ? `top${i + 1}` : ''}"><span class="br-rank num">${i + 1}</span><div class="br-main"><b class="num">${fmt(r.score)} pts</b><small>${r.height} ét. · ×${r.bestCombo} · ${escapeHtml(this.worldName(r.world))}${r.height >= VICTORY_MIN_HEIGHT ? ' · <em>victoire</em>' : ''}</small></div><time>${date(r.t)}</time></li>`).join('')}</ol>
      ${best.length > 5 ? `<button class="btn btn--nav br-more" data-act="runs">${this.showAllRuns ? 'Réduire' : `Voir les ${best.length}`}</button>` : ''}</section>`;
    }
    customRow(key, icon, tone, label, value, attrs, art = '') {
        return `<button class="custom-row card-tap" data-row="${key}" ${attrs}>${art || ic(icon, tone, 'glow')}<span>${label}</span><small>${escapeHtml(value)}</small><svg class="chev" aria-hidden="true"><use href="#ic-chev"/></svg></button>`;
    }
    renderProfile() {
        const m = this.meta;
        const d = m.data;
        const lv = m.level();
        const st = (id) => d.stats[id] ?? 0;
        const secs = st(StatIds.PLAY_SECONDS);
        const time = secs >= 3600 ? `${Math.floor(secs / 3600)} h ${String(Math.floor((secs % 3600) / 60)).padStart(2, '0')}` : secs < 60 ? '< 1 min' : `${Math.floor(secs / 60)} min`;
        const ach = m.achievements.count();
        const h = m.history;
        const best = (id) => h.globalBest(id);
        const sc = best(RecordIds.BEST_SCORE), ht = best(RecordIds.BEST_HEIGHT), cb = best(RecordIds.BEST_COMBO);
        const games = st(StatIds.GAMES_PLAYED);
        const vic = h.victories();
        const vicRate = games ? Math.round((vic.count / games) * 100) : 0;
        // career: every tile keeps its colour role (gold = records, magenta = combos, cyan = perfection…)
        const stats = [
            [fmt(games), 'Parties', 'pad', 'cobalt'],
            [`${vic.atLeast ? '≥ ' : ''}${fmt(vic.count)}`, `Victoires (≥ ${VICTORY_MIN_HEIGHT} ét.)`, 'medal', 'gold'],
            [`${vic.atLeast ? '≥ ' : ''}${vicRate} %`, 'Taux de victoire', 'target', 'gold'],
            [time, 'Temps de jeu', 'hourglass', 'cobalt'],
            [fmt(st(StatIds.TOTAL_FLOORS)), 'Étages construits', 'stack', 'violet'],
            [fmt(st(StatIds.TOTAL_PERFECTS)), 'Parfaits', 'spark', 'cyan'],
            [fmt(st(StatIds.MISSIONS_DONE)), 'Missions', 'target', 'violet'],
            [`${ach.unlocked}/${ach.total}`, 'Succès', 'check', 'cyan'],
            [fmt(st(StatIds.RECORDS_BEATEN)), 'Records battus', 'trophy', 'gold'],
        ];
        const next = Object.keys(LEVEL_REWARDS).map(Number).filter((l) => l > lv.level).slice(0, 3);
        // the collection counter covers the current collection (retired pieces stay equippable but are not counted)
        const owned = (t) => ITEMS.filter((i) => i.type === t && !i.retired && m.wallet.owns(i.id) && i.id !== 'avatar.photo').length;
        const total = (t) => ITEMS.filter((i) => i.type === t && !i.retired && i.id !== 'avatar.photo').length;
        const sorted = [...ACHIEVEMENTS].sort((a, b) => Number(m.achievements.unlocked(b)) - Number(m.achievements.unlocked(a)) || m.achievements.progress(b) - m.achievements.progress(a));
        $('profile-body').innerHTML = `
      <header class="profile-hero hero-card hb-${ITEM_BY_ID.get(d.profile.banner)?.rarity ?? 'common'}">
        <span class="hero-bg ${escapeHtml(d.profile.banner.replace('.', '-'))}${ITEM_BY_ID.get(d.profile.banner)?.art ? ' is-art' : ''}"></span><span class="hero-tint"></span>
        <svg class="sparkle s2" style="right:48px;top:16px"><use href="#ic-sparkle"/></svg><svg class="sparkle" style="right:22px;top:46px"><use href="#ic-sparkle"/></svg>
        <button class="hero-avatar tap-press${frameArt(d.profile.frame) ? ' has-frame' : ''}" data-act="pick" data-type="avatar" aria-label="Changer d'avatar">${this.avatarHtml('lg')}<span class="hero-edit">${ic('pencil', 'ink')}</span></button>
        <div class="hero-id">
          <button class="hero-name tap-press" data-act="name" aria-label="Changer de pseudo"><b>${escapeHtml(this.displayName())}</b>${badgeArt(d.profile.badge, 24)}${ic('pencil', 'violet')}</button>
          <p class="hero-rank">${ic('crown', 'gold', 'glow')}${d.profile.title !== 'title.none' ? `<span class="hero-title">${escapeHtml(ITEM_BY_ID.get(d.profile.title)?.name ?? '')}</span><span class="sep">·</span>` : ''}<span>${escapeHtml(m.rank())}</span></p>
          <div class="hero-lv"><span class="lv-hex num">${lv.level}</span><span class="bar"><i style="width:${Math.round(lv.progress * 100)}%"></i></span><span class="xp">${fmt(lv.xp)} / ${fmt(lv.need)} XP</span></div>
        </div>
      </header>
      ${this.recordsPanel(sc, ht, cb)}
      <section class="pcard stats-panel" aria-label="Carrière"><div class="pcard-head"><h3>${ic('bars', 'cobalt')}Carrière</h3></div><div class="stat-grid">${stats.map(([v, k, icon, tone]) => `<div class="stat tile">${ic(icon, tone, 'glow')}<b class="num">${escapeHtml(v)}</b><span>${k}</span></div>`).join('')}</div>
        ${vic.atLeast ? '<p class="muted stat-note">« ≥ » : seules les 60 dernières parties étaient conservées avant la mise à jour ; les victoires plus anciennes n’ont pas pu être recomptées.</p>' : ''}</section>
      ${this.earningsPanel()}
      ${this.progressPanel()}
      ${this.bestRunsPanel()}
      <section class="pcard custom-panel">
        <span class="stripes"></span>
        <div class="pcard-head"><h3>${ic('gear', 'violet')}Personnaliser</h3></div>
        <div class="custom-rows">
          ${this.customRow('avatar', 'person', 'violet', 'Avatar', `${owned('avatar')}/${total('avatar')}`, 'data-act="inv" data-cat="avatar" data-type="avatar"')}
          ${this.customRow('frame', 'frame', 'cobalt', 'Cadre', `${owned('frame')}/${total('frame')}`, 'data-act="inv" data-cat="frame" data-type="frame"')}
          ${this.customRow('banner', 'flag', 'magenta', 'Bannière', `${owned('banner')}/${total('banner')}`, 'data-act="inv" data-cat="banner" data-type="banner"')}
          ${this.customRow('title', 'star', 'gold', 'Titre', ITEM_BY_ID.get(d.profile.title)?.name ?? '', 'data-act="inv" data-cat="cosmetic" data-sub="title"')}
          ${this.customRow('badge', 'shield', 'gold', 'Badge', ITEM_BY_ID.get(d.profile.badge)?.name ?? '', 'data-act="inv" data-cat="cosmetic" data-sub="badge"', badgeArt(d.profile.badge, 30))}
          ${this.customRow('skin', 'tower', 'cyan', 'Skin de tour', ITEM_BY_ID.get(d.profile.skin)?.name ?? '', 'data-act="inv" data-cat="cosmetic" data-sub="skin"')}
          ${this.customRow('fx', 'spark', 'magenta', 'Effets', 'construction, chute, victoire', 'data-act="inv" data-cat="cosmetic" data-sub="fx"')}
          ${this.customRow('theme', 'planet', 'cobalt', 'Thème', ITEM_BY_ID.get(d.profile.theme)?.name ?? '', 'data-act="inv" data-cat="cosmetic" data-sub="theme"')}
        </div>
      </section>
      ${next.length ? `<section class="pcard"><div class="pcard-head"><h3>${ic('gift', 'gold')}Prochaines récompenses</h3></div><ul class="next-lv">${next.map((l) => `<li><span class="lv-badge num">${l}</span><span class="m-rw">${this.rewardChips(levelReward(l))}</span></li>`).join('')}</ul></section>` : ''}
      <section class="pcard">
        <div class="pcard-head"><h3>${ic('medal', 'gold')}Succès</h3><span class="muted">${ach.unlocked} sur ${ach.total}</span></div>
        <ul class="ach-list">${sorted.map((a) => this.achRow(a)).join('')}</ul>
      </section>`;
    }
    achRow(a) {
        const m = this.meta;
        const un = m.achievements.unlocked(a);
        const v = m.achievements.value(a);
        return `<li class="ach ${un ? 'unlocked' : ''} r-${a.rarity}">
      <span class="ach-ic r-${a.rarity}">${achIconSvg(a.icon)}</span>
      <div class="ach-main"><p><b>${escapeHtml(a.name)}</b><span class="rar">${RARITY_LABEL[a.rarity]}</span></p><small>${escapeHtml(a.desc)}</small>
      ${un ? `<span class="ach-ok">${ICON.check}Débloqué</span>` : `<div class="m-prog"><span class="bar"><i style="width:${Math.round((v / a.target) * 100)}%"></i></span><span class="num">${fmt(v)}/${fmt(a.target)}</span></div>`}</div>
      <div class="ach-rw">${this.rewardChips({ coins: a.reward.coins, crystals: a.reward.crystals, items: a.reward.items })}</div></li>`;
    }
    onProfileClick(e) {
        const b = e.target.closest('[data-act]');
        if (!b)
            return;
        e.stopPropagation();
        this.fb.click();
        if (b.dataset.act === 'name')
            this.openName();
        else if (b.dataset.act === 'pick')
            this.openPicker(b.dataset.type);
        else if (b.dataset.act === 'shop')
            this.openShop(b.dataset.cat, b.dataset.sub, 'owned');
        else if (b.dataset.act === 'runs') {
            this.showAllRuns = !this.showAllRuns;
            this.renderProfile();
        }
        else if (b.dataset.act === 'inv')
            this.openInventory(b.dataset.cat, b.dataset.sub ?? 'all');
    }
    openName() {
        const inp = $('name-input');
        inp.value = this.meta.data.profile.name;
        $('name-hint').classList.remove('err');
        this.ui.open('name');
        setTimeout(() => inp.focus(), 60);
    }
    saveName() {
        const inp = $('name-input');
        const raw = inp.value;
        const n = this.meta.setName(raw);
        if (Array.from(n).length < 2) {
            $('name-hint').classList.add('err');
            $('name-hint').textContent = 'Au moins 2 caractères (lettres, chiffres, espace, - _ . \')';
            return;
        }
        this.fb.reward();
        this.ui.close('name');
        this.refresh();
    }
    /** avatar picker with the personal photo slot (also reachable from the inventory) */
    openAvatarPicker() {
        this.openPicker('avatar');
    }
    openPicker(type) {
        this.pickerType = type;
        $('picker-title').textContent = typeLabel(type);
        this.renderPicker();
        this.ui.open('picker');
    }
    renderPicker() {
        const t = this.pickerType;
        const p = this.meta.data.profile;
        const current = t === 'avatar' ? p.avatar : t === 'frame' ? p.frame : p.banner;
        const list = ITEMS.filter((i) => i.type === t && (!i.retired || this.meta.wallet.owns(i.id)));
        $('picker-grid').className = `picker-grid pg-${t}`;
        $('picker-grid').innerHTML = list.map((it) => {
            const own = this.meta.wallet.owns(it.id);
            const sel = it.id === current;
            let art = '';
            if (it.id === 'avatar.photo')
                art = this.photo ? this.avatarHtml('md', 'avatar.photo', 'frame.none') : `<span class="avatar av-md photo-slot">${ICON.camera}</span>`;
            else if (t === 'avatar' && it.art)
                art = avatarMedal(it, { locked: !own });
            else if (t === 'avatar')
                art = this.avatarHtml('md', it.id, 'frame.none');
            else if (t === 'frame')
                art = this.avatarHtml('md', p.avatar, it.id);
            else
                art = bannerPreview(it, { locked: !own });
            return `<button class="pick card-tap ${own ? '' : 'locked'} ${sel ? 'sel' : ''} r-${it.rarity}" data-id="${escapeHtml(it.id)}" ${own || it.id === 'avatar.photo' ? '' : 'aria-disabled="true"'}>
        ${art}<b>${escapeHtml(it.name)}</b><small>${own ? (sel ? 'Équipé' : RARITY_LABEL[it.rarity]) : `${ICON.lock}${escapeHtml(it.source)}`}</small></button>`;
        }).join('');
    }
    onPickerClick(e) {
        const b = e.target.closest('[data-id]');
        if (!b)
            return;
        e.stopPropagation();
        const id = b.dataset.id;
        if (id === 'avatar.photo') {
            $('photo-input').click();
            return;
        }
        if (!this.meta.wallet.owns(id)) {
            this.ui.toast(`Verrouillé · ${ITEM_BY_ID.get(id)?.source ?? ''}`);
            return;
        }
        this.fb.click();
        this.meta.equip(id);
        this.renderPicker();
        this.refresh();
    }
    async onPhoto() {
        const inp = $('photo-input');
        const f = inp.files?.[0];
        inp.value = '';
        if (!f)
            return;
        try {
            const url = await processPhoto(f);
            await savePhoto(url);
            this.photo = url;
            this.meta.equip('avatar.photo');
            this.renderPicker();
            this.refresh();
            this.ui.toast('Photo de profil mise à jour');
        }
        catch {
            this.ui.toast('Impossible de lire cette image');
        }
    }
    /* ================================================================ bonuses */
    /** label: what LANCER starts ("Mode infini" or the Construction level) */
    openPrep(label = 'Mode infini') {
        const w = this.meta.wallet;
        const go = document.querySelector('#btn-prep-go small');
        if (go)
            go.textContent = label;
        const lo = this.meta.data.loadout;
        const row = (key, id, title, desc) => {
            const n = w.bonusCount(id);
            return `<label class="switch prep-row ${n ? '' : 'off'}"><span class="prep-ic st-ic">${BONUS_ICON[id]}</span><span class="prep-txt"><b>${title}</b><small>${desc}</small></span><span class="prep-n num">×${n}</span>
        <input type="checkbox" data-key="${key}" ${lo[key] && n ? 'checked' : ''} ${n ? '' : 'disabled'}><i></i></label>`;
        };
        $('prep-list').innerHTML = row('shield', 'bonus.shield', 'Bouclier', 'Annule la première erreur fatale') + row('boost', 'bonus.boost', 'Multiplicateur', 'Pièces ×1,5 pour cette partie');
        $('prep-list').querySelectorAll('input[data-key]').forEach((inp) => inp.addEventListener('change', () => {
            this.fb.click();
            this.meta.setLoadout(inp.dataset.key, inp.checked);
        }));
        $('prep-note').textContent = `En partie : Ralentissement ×${w.bonusCount('bonus.slow')} · Annulation ×${w.bonusCount('bonus.undo')} · Seconde chance ×${w.bonusCount('bonus.revive')}`;
        this.ui.open('prep');
    }
    openRevive(n, ms) {
        $('revive-n').textContent = String(n);
        const ring = $('revive-ring');
        ring.style.transition = 'none';
        ring.style.strokeDashoffset = '0';
        void ring.getBoundingClientRect();
        ring.style.transition = `stroke-dashoffset ${ms}ms linear`;
        ring.style.strokeDashoffset = '213.6';
        this.ui.open('revive');
    }
    /** used by the play button wiring */
    play() {
        this.onPlay();
    }
}
function typeLabel(t) {
    return TYPE_LABEL[t];
}
