import { WorldIds, buildingId, levelId } from '../../core/ids.js';
import { METROPOLIS } from './metropolis.js';
import { AUBEFORT } from './aubefort.js';
/** Rewards validated for the Construction mode (once per level / building / city, ledger-protected). */
export const STAR_REWARDS = {
    1: { coins: 60 },
    2: { coins: 40 },
    3: { crystals: 2 },
};
export const BUILDING_REWARD = { coins: 150 };
/**
 * City-completion chest (validated): 36/36 stars (every level at 3 stars, so the 4 buildings are
 * finished), once per city, ledger key `construction:chest:<world>`. Contents: coins + diamonds +
 * one cosmetic of `rarity` the player does not own yet, drawn among the purchasable cosmetics
 * (themes, bonuses, retired and limited-time items excluded). If every such item is owned, the next
 * rarity of `fallback` is used; if the whole catalogue is owned, the usual duplicate compensation of
 * the requested rarity is paid instead (DUPLICATE_COINS).
 */
export const CITY_CHEST = {
    coins: 1500,
    crystals: 15,
    rarity: 'epic',
    fallback: ['legendary', 'rare', 'mythic', 'uncommon', 'common'],
};
/**
 * CAREER — the 7 visual states of a building (validated plan):
 *   0 ruin · 1-3 = its levels 1, 2, 3 cleared · 4, 5, 6 = then 5, 7 and 9 stars on the building.
 * Purely derived from the saved levels: nothing new is stored, nothing is paid for a state.
 */
export const VISUAL_STATES = ['Ruine', 'Fondations', 'Structure', 'Étages', 'Façades & équipements', 'Éclairage & décoration', 'Terminé'];
export const VISUAL_STARS = [5, 7, 9];
/** state from which the building's lights are on */
export const VISUAL_LIT = 5;
export function visualStage(cleared, stars) {
    if (cleared < 3)
        return Math.max(0, cleared);
    return 3 + VISUAL_STARS.filter((n) => stars >= n).length;
}
/** what the next state asks for (null when finished) */
export function nextVisualGoal(cleared, stars) {
    const v = visualStage(cleared, stars);
    if (v >= 6)
        return null;
    if (v < 3)
        return { state: v + 1, need: `Réussir le niveau ${v + 1} du bâtiment` };
    const n = VISUAL_STARS[v - 3];
    return { state: v + 1, need: `${n} étoiles sur le bâtiment (${stars}/${n})` };
}
const W = WorldIds.SPACE;
const B = (slug) => buildingId(W, slug);
const L = (district, n) => levelId(W, district, n);
/**
 * Space City. Difficulty rises through target height, speed and starting width;
 * values calibrated with tools/construction_sim.ts (see tests/construction.test.ts).
 */
const SPACE = {
    world: W,
    name: 'Space City',
    tagline: 'Rebâtissez le Port de la station abandonnée : chaque tour réussie remet un bâtiment debout.',
    exclusive: 'title.architect.space',
    district: {
        id: 'port',
        name: 'Le Port',
        links: [
            { art: 'link-spire-observatory', ends: [B('spire'), B('observatory')], center: [11.5, 5] },
            { art: 'link-spire-greenhouse', ends: [B('spire'), B('greenhouse')], center: [5, 11.5] },
            { art: 'link-observatory-dock', ends: [B('observatory'), B('dock')], center: [15.1, 11.5] },
            { art: 'link-greenhouse-dock', ends: [B('greenhouse'), B('dock')], center: [12, 18.9] },
        ],
    },
    buildings: [
        { id: B('dock'), name: 'Quai d’amarrage', shape: 'dock', stages: ['Fondations', 'Hangar', 'Quai en service'], art: 'dock', at: [13, 13], size: [15, 10], height: 4.4, states: [
                'Arches effondrées, débris qui dérivent, une balise qui clignote encore.',
                'Plateforme orbitale, propulseurs, piste d’atterrissage et semelles.',
                'Charpente des hangars et du bloc arrière, grue et échafaudages.',
                'Coques des hangars, étages, passerelle et poste de contrôle.',
                'Vitrages, portails, pistes balisées, conteneurs, réservoirs, antennes.',
                'La station s’allume : néons, lampadaires, bannières, arbres, écran holographique.',
                'Tour de contrôle, navettes à quai, drones et hologramme au-dessus de la piste.'
            ] },
        { id: B('greenhouse'), name: 'Serre orbitale', shape: 'dome', stages: ['Socle', 'Armature du dôme', 'Serre en culture'], art: 'greenhouse', at: [0, 13], size: [11, 11], height: 4.6, states: [
                'Le dôme est éventré, le jardin est mort, les vitres jonchent le sol.',
                'Plateforme neuve et fondation annulaire du dôme.',
                'Structure géodésique du dôme et charpente du laboratoire.',
                'Jardins en terrasses, laboratoire et sas d’entrée.',
                'Vitrage du dôme, réservoirs d’eau, panneaux solaires.',
                'Le jardin pousse : arbres, fleurs et lampes de croissance.',
                'Le grand arbre, la fontaine, la lanterne du sommet et les lucioles.'
            ] },
        { id: B('observatory'), name: 'Observatoire', shape: 'observatory', stages: ['Tour', 'Coupole', 'Télescope en marche'], art: 'observatory', at: [13, 0], size: [10, 10], height: 5.6, states: [
                'La coupole s’est effondrée et le télescope est tombé sur le pont.',
                'Plateforme neuve, fondation circulaire et socle du télescope.',
                'Colonnes de la rotonde, nervures de la coupole, grue.',
                'Rotonde sur deux niveaux, coupole et laboratoire.',
                'Trappe d’observation, grand télescope, radiotélescope, vitrages.',
                'Anneaux lumineux, lampadaires, jardinières et bannière.',
                'Laser de guidage, carte du ciel holographique et terrasse d’observation.'
            ] },
        { id: B('spire'), name: 'Tour de transmission', shape: 'spire', stages: ['Pylône', 'Anneaux', 'Signal rétabli'], art: 'spire', at: [0, 0], size: [10, 10], height: 12.4, states: [
                'La tour s’est brisée : le fût gît en travers de la plateforme, un câble crépite encore.',
                'Plateforme neuve, massif octogonal et tranchées de câbles.',
                'Mât en treillis sur toute la hauteur, grue grimpante et échafaudage.',
                'Podium vitré, fût habillé et contreforts.',
                'Partie haute, paraboles, anneaux de transmission et antennes.',
                'Les anneaux s’embrasent, feux d’obstacle et jardinières.',
                'Flèche finale, couronne lumineuse et impulsions de transmission.'
            ] },
    ],
    levels: [
        // building 1 — gentle introduction
        { id: L('dock', 1), n: 1, building: B('dock'), step: 1, target: 8, perfects: 3, widthPct: 60, seed: 1101, hint: 'Premiers pas : prenez votre temps.', config: { speed: { start: 6, max: 8, rampFloors: 40 } } },
        { id: L('dock', 2), n: 2, building: B('dock'), step: 2, target: 10, perfects: 4, widthPct: 55, seed: 1102, hint: 'Visez le centre pour garder la largeur.', config: { speed: { start: 6.5, max: 9, rampFloors: 40 } } },
        { id: L('dock', 3), n: 3, building: B('dock'), step: 3, target: 12, perfects: 5, widthPct: 50, seed: 1103, hint: 'Un premier étage doré vous attend au 10ᵉ.', config: { speed: { start: 7, max: 10, rampFloors: 40 } } },
        // building 2 — longer towers
        { id: L('greenhouse', 1), n: 4, building: B('greenhouse'), step: 1, target: 14, perfects: 6, widthPct: 50, seed: 1201, hint: 'Une tour plus haute : la régularité paie.', config: { speed: { start: 7.5, max: 11, rampFloors: 40 } } },
        { id: L('greenhouse', 2), n: 5, building: B('greenhouse'), step: 2, target: 15, perfects: 6, widthPct: 45, seed: 1202, hint: 'Le bloc accélère au fil des étages.', config: { speed: { start: 8, max: 12, rampFloors: 36 } } },
        { id: L('greenhouse', 3), n: 6, building: B('greenhouse'), step: 3, target: 16, perfects: 6, widthPct: 45, seed: 1203, hint: 'Les parfaits enchaînés élargissent la tour.', config: { speed: { start: 8.5, max: 13, rampFloors: 34 } } },
        // building 3 — narrower foundation
        { id: L('observatory', 1), n: 7, building: B('observatory'), step: 1, target: 18, perfects: 7, widthPct: 40, seed: 1301, hint: 'Fondation étroite : chaque coupe compte.', config: { baseWidth: 9500, speed: { start: 8.5, max: 13, rampFloors: 34 } } },
        { id: L('observatory', 2), n: 8, building: B('observatory'), step: 2, target: 19, perfects: 7, widthPct: 40, seed: 1302, hint: 'Plus rapide, plus haut.', config: { baseWidth: 9500, speed: { start: 9, max: 14, rampFloors: 32 } } },
        { id: L('observatory', 3), n: 9, building: B('observatory'), step: 3, target: 20, perfects: 8, widthPct: 35, seed: 1303, hint: 'La coupole se mérite.', config: { baseWidth: 9000, speed: { start: 9, max: 14.5, rampFloors: 30 } } },
        // building 4 — the finale
        { id: L('spire', 1), n: 10, building: B('spire'), step: 1, target: 22, perfects: 8, widthPct: 35, seed: 1401, hint: 'Le pylône s’élève vers les étoiles.', config: { baseWidth: 9000, speed: { start: 9.5, max: 15, rampFloors: 30 } } },
        { id: L('spire', 2), n: 11, building: B('spire'), step: 2, target: 23, perfects: 9, widthPct: 30, seed: 1402, hint: 'Vitesse de croisière élevée.', config: { baseWidth: 9000, speed: { start: 9.5, max: 16, rampFloors: 28 } } },
        { id: L('spire', 3), n: 12, building: B('spire'), step: 3, target: 24, perfects: 10, widthPct: 30, seed: 1403, hint: 'Le grand final : rétablissez le signal.', config: { baseWidth: 9000, speed: { start: 9.5, max: 15.5, rampFloors: 28 } } },
    ],
};
export const CITIES = [SPACE, METROPOLIS, AUBEFORT];
export function cityOf(world) {
    return CITIES.find((c) => c.world === world);
}
export function levelById(id) {
    for (const city of CITIES) {
        const level = city.levels.find((l) => l.id === id);
        if (level)
            return { city, level };
    }
    return undefined;
}
/** Star count for a finished run (0 if the target was not reached). Pure: used by Meta and by the tests. */
export function starsFor(level, r) {
    if (r.height < level.target)
        return 0;
    let s = 1;
    if (r.perfects >= level.perfects)
        s++;
    if (r.topWidth * 100 >= level.widthPct * r.baseWidth)
        s++;
    return s;
}
