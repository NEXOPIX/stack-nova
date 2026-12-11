/**
 * Interface colours shared by the TypeScript-generated art (src/ui/art.ts) and the stylesheet.
 * Mirror of the rarity tokens of static/css/tokens.css (--rar-a, --rar-b, --rar-ink of each r-<rarity> class);
 * tests/theme.test.ts checks that both stay identical. Presentation only: rarity data and logic live in
 * src/meta/catalog.ts and are not touched here.
 */
export const RARITY_ART = {
    common: ['#3b2a7a', '#1a1238', '#cbb8ff'],
    uncommon: ['#1f6a4a', '#0c2a1e', '#b8f5d6'],
    rare: ['#2a4a8a', '#121a3a', '#a9e6f0'],
    epic: ['#6a2a8a', '#22103a', '#f0c8ff'],
    legendary: ['#8a6420', '#2a1a08', '#ffe6a8'],
    mythic: ['#9a2a7a', '#2a0a2a', '#ffc8ee'],
};
