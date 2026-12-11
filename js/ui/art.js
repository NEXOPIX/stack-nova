import { ITEM_BY_ID, RARITY_LABEL } from '../meta/catalog.js';
import { RARITY_ART } from './theme.js';
/**
 * Vector art for the meta screens: avatar insignia, achievement icons, reward icons.
 * Everything is generated SVG markup from constant strings (no user input is ever injected).
 */
/** two-tone background + foreground per rarity (shared with the stylesheet tokens) */
const PAL = RARITY_ART;
const EMBLEM = {
    orbit: '<circle cx="32" cy="32" r="9" fill="url(#hl)"/><ellipse cx="32" cy="32" rx="20" ry="7" fill="none" stroke="currentColor" stroke-width="2" transform="rotate(-20 32 32)"/><circle cx="50" cy="26" r="2.6" fill="currentColor"/>',
    tower: '<rect x="22" y="40" width="20" height="6" rx="1" fill="url(#hl)"/><rect x="23" y="32" width="18" height="6" rx="1" fill="url(#hl)"/><rect x="25" y="24" width="16" height="6" rx="1" fill="url(#hl)"/><rect x="28" y="16" width="12" height="6" rx="1" fill="currentColor"/>',
    comet: '<circle cx="40" cy="24" r="7" fill="url(#hl)"/><path d="M35 29 L14 50 M37 31 L20 52 M33 27 L12 44" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" opacity=".75"/>',
    ring: '<circle cx="32" cy="32" r="11" fill="url(#hl)"/><path d="M10 38 Q32 22 54 26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
    helmet: '<path d="M18 40 a14 15 0 1 1 28 0 v4 h-28z" fill="url(#hl)"/><path d="M22 34 a10 8 0 0 1 20 0 v3 h-20z" fill="#0d0a22"/><path d="M25 32 q3-4 8-4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
    crane: '<path d="M24 50 V16 M24 18 H50 M24 18 L16 24 H24 M46 18 V30" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/><rect x="41" y="30" width="10" height="7" rx="1" fill="url(#hl)"/><path d="M24 22 L30 18 M24 28 L30 18" stroke="currentColor" stroke-width="1.2"/>',
    crystal: '<path d="M32 12 L44 28 L32 52 L20 28 Z" fill="url(#hl)"/><path d="M20 28 H44 M32 12 L28 28 L32 52 L36 28 Z" stroke="currentColor" stroke-width="1.2" fill="none" opacity=".8"/>',
    station: '<ellipse cx="32" cy="32" rx="20" ry="6" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="27" y="22" width="10" height="20" rx="3" fill="url(#hl)"/><rect x="12" y="29" width="8" height="6" fill="currentColor" opacity=".7"/><rect x="44" y="29" width="8" height="6" fill="currentColor" opacity=".7"/>',
    nova: '<path d="M32 10 L36 28 L54 32 L36 36 L32 54 L28 36 L10 32 L28 28 Z" fill="url(#hl)"/><circle cx="32" cy="32" r="4" fill="#fff"/>',
    architect: '<path d="M32 12 L22 50 M32 12 L42 50" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="32" cy="14" r="3.5" fill="url(#hl)"/><path d="M24 40 Q32 46 40 40" stroke="currentColor" stroke-width="2" fill="none"/>',
    crown: '<path d="M16 42 L18 22 L26 32 L32 18 L38 32 L46 22 L48 42 Z" fill="url(#hl)"/><rect x="16" y="43" width="32" height="5" rx="1.5" fill="currentColor"/>',
    eclipse: '<circle cx="32" cy="32" r="14" fill="url(#hl)"/><circle cx="36" cy="29" r="13" fill="#0a0716"/><circle cx="32" cy="32" r="18" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".6"/>',
};
const AVATAR_RARITY = {
    orbit: 'common', tower: 'common', comet: 'common', ring: 'common', helmet: 'rare', crane: 'rare', crystal: 'rare',
    station: 'epic', nova: 'epic', architect: 'epic', crown: 'legendary', eclipse: 'legendary',
};
let uid = 0;
/** SVG insignia for a catalog avatar id ('avatar.orbit'...). */
export function avatarSvg(id) {
    const art = ITEM_BY_ID.get(id)?.art;
    if (art)
        return `<img class="av-img" src="${art}" alt="" draggable="false" decoding="async">`;
    const key = id.replace('avatar.', '');
    const em = EMBLEM[key] ?? EMBLEM.orbit;
    const [a, b, ink] = PAL[AVATAR_RARITY[key] ?? 'common'];
    const g = `av${uid++}`;
    const emU = em.split('url(#hl)').join(`url(#${g}h)`);
    return `<svg viewBox="0 0 64 64" class="av-svg" style="color:${ink}" aria-hidden="true">
<defs><radialGradient id="${g}" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>
<linearGradient id="${g}h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>
<circle cx="32" cy="32" r="32" fill="url(#${g})"/><circle cx="32" cy="32" r="31" fill="none" stroke="rgba(255,255,255,.14)"/>${emU}</svg>`;
}
const ACH_ICON = {
    tower: '<rect x="8" y="17" width="8" height="3" rx=".6"/><rect x="8.5" y="13" width="7" height="3" rx=".6"/><rect x="9" y="9" width="6" height="3" rx=".6"/><rect x="10" y="5" width="4" height="3" rx=".6"/>',
    floors: '<rect x="4" y="16" width="16" height="3" rx=".6"/><rect x="6" y="11" width="12" height="3" rx=".6"/><rect x="8" y="6" width="8" height="3" rx=".6"/>',
    runs: '<path d="M12 4a8 8 0 1 0 8 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    perfect: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3"/>',
    combo: '<path d="M13 3 L6 13 h5 l-1 8 7-10 h-5z"/>',
    score: '<path d="M12 3 l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z"/>',
    record: '<path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M12 13v4M8 20h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    crystal: '<path d="M12 2.5l6.5 9.5L12 21.5 5.5 12z"/>',
    mission: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M4 10h16M8 3v4M16 3v4" stroke="currentColor" stroke-width="2"/>',
    level: '<path d="M12 3l8 5v8l-8 5-8-5V8z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    time: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    start: '<path d="M6 20V4M6 4h11l-2.5 4L17 12H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
};
export function achIconSvg(icon) {
    return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ACH_ICON[icon]}</svg>`;
}
export function ic(name, tone = '', extra = '') {
    return `<svg class="ic${tone ? ` t-${tone}` : ''}${extra ? ` ${extra}` : ''}" aria-hidden="true"><use href="#ic-${name}"/></svg>`;
}
export const ICON = {
    coin: '<svg class="coin" aria-hidden="true"><use href="#i-coin"/></svg>',
    gem: '<svg class="gem" aria-hidden="true"><use href="#i-gem"/></svg>',
    xp: '<svg viewBox="0 0 24 24" class="xp-ic" aria-hidden="true"><path d="M12 3l8 5v8l-8 5-8-5V8z" fill="currentColor"/><text x="12" y="15" text-anchor="middle" font-size="7" font-weight="800" fill="#140c2a" font-family="Oxanium, sans-serif">XP</text></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    reroll: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z M14 6l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    home: '<svg class="ic" aria-hidden="true"><use href="#ic-home"/></svg>',
    goals: '<svg class="ic" aria-hidden="true"><use href="#ic-target"/></svg>',
    profile: '<svg class="ic" aria-hidden="true"><use href="#ic-person"/></svg>',
    shop: '<svg class="ic" aria-hidden="true"><use href="#ic-bag"/></svg>',
    gift: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 7h18v3H3zM12 7v13M12 7c-2-4-6-4-6-1.5S10 7 12 7c2 0 6 1 6-1.5S14 3 12 7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
};
/**
 * Weekly mail: the validated mailbox picture (art/mail/boite-aux-lettres-detouree.png, scaled without loss),
 * inside a fixed zone that takes the place of the former chest. The picture is never redrawn, cut or stretched
 * (object-fit: contain); halo and envelopes are separate layers around it.
 *   'icon'  home card icon (zone 40×40)
 *   'card'  Objectives card (zone of the former chest art: same width)
 *   'stage' reward window (zone of the former chest: same box), with the envelopes of the opening animation
 */
export function mailboxArt(where) {
    const src = where === 'icon' ? 'ui/mail/boite-aux-lettres-128.webp' : 'ui/mail/boite-aux-lettres-400.webp';
    const env = '<svg viewBox="0 0 28 20" aria-hidden="true"><rect x="1" y="1" width="26" height="18" rx="2.5" fill="#fff7e2" stroke="#d9a63e" stroke-width="1.6"/><path d="M2 2.5l12 9 12-9" fill="none" stroke="#d9a63e" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const letters = where === 'stage' ? `<span class="mb-letters" aria-hidden="true"><i class="mb-l1">${env}</i><i class="mb-l2">${env}</i><i class="mb-l3">${env}</i></span>` : '';
    return `<span class="mb-zone mb-${where}"><span class="mb-halo" aria-hidden="true"></span><img class="mailbox-img" src="${src}" width="626" height="772" alt="" decoding="async" draggable="false">${letters}</span>`;
}
/** Treasure chest (former art of the weekly reward, replaced by mailboxArt; kept for reference). */
export function chestSvg(open = false) {
    return `<svg viewBox="0 0 120 100" class="chest-svg${open ? ' open' : ''}" aria-hidden="true">
<defs><linearGradient id="cb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3fb4"/><stop offset="1" stop-color="#241552"/></linearGradient>
<linearGradient id="cg" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b8903e"/><stop offset=".5" stop-color="#ffe6a8"/><stop offset="1" stop-color="#b8903e"/></linearGradient>
<radialGradient id="cl" cx="50%" cy="100%" r="80%"><stop offset="0" stop-color="#fff3d0"/><stop offset="1" stop-color="#e9c47a" stop-opacity="0"/></radialGradient></defs>
<ellipse cx="60" cy="92" rx="44" ry="5" fill="rgba(0,0,0,.45)"/>
<g class="chest-glow"><ellipse cx="60" cy="48" rx="40" ry="26" fill="url(#cl)"/></g>
<rect x="18" y="46" width="84" height="44" rx="6" fill="url(#cb)" stroke="#120a2a" stroke-width="2"/>
<rect x="18" y="46" width="84" height="7" fill="url(#cg)"/><rect x="54" y="46" width="12" height="44" fill="url(#cg)"/>
<rect x="52" y="58" width="16" height="13" rx="2" fill="#1a1030" stroke="url(#cg)" stroke-width="2"/><circle cx="60" cy="64" r="2.2" fill="#ffe6a8"/>
<g class="chest-lid"><path d="M18 46 V34 a42 18 0 0 1 84 0 V46 Z" fill="url(#cb)" stroke="#120a2a" stroke-width="2"/>
<path d="M18 40 a42 18 0 0 1 84 0" fill="none" stroke="url(#cg)" stroke-width="5"/><rect x="54" y="17" width="12" height="29" fill="url(#cg)"/></g></svg>`;
}
/** Bonus icons (24×24, currentColor). */
export const BONUS_ICON = {
    'bonus.revive': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="currentColor" opacity=".9"/><path d="M9 11.5h6M12 8.5v6" stroke="#140c2a" stroke-width="2" stroke-linecap="round"/></svg>',
    'bonus.slow': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10 18.5h4l-2-2.2z" fill="currentColor"/></svg>',
    'bonus.shield': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5.5c0 4.6-3 8-7 9.5-4-1.5-7-4.9-7-9.5V6z" fill="currentColor" opacity=".9"/><path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke="#140c2a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    'bonus.undo': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7H5V3M5.5 7.5A8 8 0 1 1 4 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    'bonus.boost': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l7-7 7 7M5 19l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
export function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
const MEDAL_MARK = { common: 'star', uncommon: 'star', rare: 'star', epic: 'gem', legendary: 'crown', mythic: 'crown' };
/**
 * Premium avatar medallion: illustrated disc, luminous ring in the rarity colour,
 * rarity mark at the bottom, lock when the player does not own it.
 */
export function avatarMedal(it, opts = {}) {
    const mark = MEDAL_MARK[it.rarity] === 'gem'
        ? '<svg aria-hidden="true"><use href="#i-gem"/></svg>'
        : `<svg aria-hidden="true"><use href="#ic-${MEDAL_MARK[it.rarity]}"/></svg>`;
    return `<span class="medal m-${it.rarity} medal-${opts.size ?? 'md'}${opts.locked ? ' is-locked' : ''}" role="img" aria-label="${escapeHtml(it.name)}, ${RARITY_LABEL[it.rarity]}${opts.locked ? ', verrouillé' : ''}">
    <span class="medal-disc">${avatarSvg(it.id)}</span>
    <span class="medal-mark">${mark}</span>${opts.locked ? '<span class="medal-lock"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg></span>' : ''}
  </span>`;
}
/**
 * Banner preview in its rarity frame (6 tiers: border, glow and animation grow with rarity).
 * Illustrated banners get their picture from CSS (.banner-<key>), so every surface shows the same art.
 */
export function bannerPreview(it, opts = {}) {
    const key = it.id.replace('.', '-');
    return `<span class="bframe bf-${it.rarity}${opts.locked ? ' is-locked' : ''}" role="img" aria-label="${escapeHtml(it.name)}, ${RARITY_LABEL[it.rarity]}${opts.locked ? ', verrouillée' : ''}">
    ${opts.label ? `<span class="bf-pill">${RARITY_LABEL[it.rarity]}</span>` : ''}<span class="banner-sw ${escapeHtml(key)}"></span>${opts.locked ? '<span class="medal-lock bf-lock"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2"/></svg></span>' : ''}
  </span>`;
}
/**
 * Illustrated frame overlay (catalogue items with `art`): a 1024² image whose transparent hole
 * (radius 300) sits exactly on the avatar disc, so any avatar works with any frame.
 */
export function frameArt(frameId) {
    const art = ITEM_BY_ID.get(frameId)?.art;
    return art ? `<img class="frame-art" src="${art}" alt="" draggable="false" decoding="async">` : '';
}
