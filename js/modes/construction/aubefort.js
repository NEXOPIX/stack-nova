import { WorldIds, buildingId, levelId } from '../../core/ids.js';
import { MED_STREETS } from '../../city/medievalLayout.js';
import { AUBEFORT_CAPTURE } from './aubefortCapture.js';
import { AUBEFORT_RUINS } from './ruinsCapture.js';
/**
 * Monde Médiéval · Aubefort — the third Career city (registered in CITIES).
 * Ids are STABLE (saved): never rename them. World id `world.medieval` is the one of the Infinite mode
 * universe (the old `world.kingdom` stays reserved); its Career progress goes into worlds[world.medieval],
 * which every save already has or creates empty: no migration.
 * Sprites: static/city/medieval/<art> (tools/city/medbuild.ts, medlinks.ts, then tools/city/medpublish.mjs):
 * day art at the root of each folder, night art (states 5 and 6, links state 1) in nuit/.
 * Layout (city units, validated 10 December 2026): Grand Château (0,0) at the back · Grande Cathédrale (13,0)
 * on the right · Forteresse royale (0,13) on the left · Village fortifié (16,16) in front; streets 3 units
 * wide meet on the market square, the river runs along the east edge under a humped bridge.
 * Unlocked once La Métropole is rebuilt: its 12 missions succeeded (no theme needed, validated decision 5).
 */
const W = WorldIds.MEDIEVAL;
const B = (slug) => buildingId(W, slug);
const L = (slug, n) => levelId(W, slug, n);
/** 1 · Village fortifié — the people's village, the most modest building (validated 10 December 2026) */
export const VILLAGE = {
    id: B('village'),
    name: 'Village fortifié',
    stages: ['Fondations', 'Colombages', 'Village'],
    art: 'village',
    at: [16, 16],
    size: [10, 10],
    height: 6.4,
    ruinHeight: 1.2,
    // its name stands over its front half, off the market square (readable on a phone)
    labelAt: [23.2, 23.2, 3.4],
    states: [
        'Un hameau brûlé : poutres calcinées, murets écroulés, puits effondré et herbes folles.',
        'Le terrain est dégagé : soubassements de pierre, premières sablières, tas de moellons et échafaudages.',
        'Les colombages s’élèvent : pans de bois de l’auberge et des maisons, la grue à roue est au travail.',
        'Les maisons sont montées, les charpentes des toits apparaissent, la place se pave.',
        'Toits de tuile et d’ardoise, cheminées, enceinte basse : le village est couvert.',
        'La vie revient : fenêtres et lanternes allumées, étals garnis, fumée des cheminées.',
        'Village terminé : fanions, fleurs, auberge animée et habitants dans les rues.',
    ],
};
/** 2 · Forteresse royale — dark granite bastion with moat and gatehouse (validated 10 December 2026) */
export const FORTERESSE = {
    id: B('forteresse'),
    name: 'Forteresse royale',
    stages: ['Douves', 'Remparts', 'Forteresse'],
    art: 'forteresse',
    at: [0, 13],
    size: [10, 10],
    height: 11.6,
    ruinHeight: 1.2,
    states: [
        'Des bastions éventrés : courtines effondrées, douves asséchées, blocs de granit épars.',
        'Les douves sont recreusées, les bases des tours rondes et des courtines sortent de terre.',
        'Les remparts montent à mi-hauteur, le châtelet d’entrée est en chantier, grue à roue sur le chantier.',
        'Remparts complets, chemin de ronde et créneaux, tours trapues à pleine hauteur.',
        'Toits et hourds sur les tours, cour d’armes aménagée, pont-levis en place.',
        'Torches et braseros allumés sur les tours et au châtelet, fumée de la forge.',
        'Forteresse terminée : douves en eau, oriflammes au vent, tour de guet veillant sur le royaume.',
    ],
};
/** 3 · Grande Cathédrale — gothic cathedral with stained glass lit at night (validated 10 December 2026) */
export const CATHEDRALE = {
    id: B('cathedrale'),
    name: 'Grande Cathédrale',
    stages: ['Fondations', 'Nef', 'Cathédrale'],
    art: 'cathedrale',
    at: [13, 0],
    size: [10, 10],
    height: 21,
    ruinHeight: 1.2,
    states: [
        'Une chapelle effondrée : colonnes brisées, voûtes tombées, éclats de vitraux dans l’herbe.',
        'Le plan de la nef est tracé au sol, les bases des piliers et du chœur sont posées.',
        'Le chœur et les premières voûtes s’élèvent, échafaudages et grue à roue.',
        'La nef est voûtée, les arcs-boutants posés, les tours de façade montent.',
        'Toitures couvertes, tours achevées, rosace et grands vitraux en place.',
        'Les vitraux s’illuminent de l’intérieur et les lanternes éclairent le parvis.',
        'Cathédrale terminée : flèche centrale, parvis pavé, vitraux flamboyants à la nuit tombée.',
    ],
};
/** 4 · Grand Château — the royal palace on its rocky motte, the city's tallest landmark (validated 10 December 2026) */
export const CHATEAU = {
    id: B('chateau'),
    name: 'Grand Château',
    stages: ['Motte', 'Donjon', 'Château'],
    art: 'chateau',
    at: [0, 0],
    size: [10, 10],
    height: 23.5,
    ruinHeight: 1.2,
    states: [
        'Une motte envahie de ronces : pans de murs effondrés, pierres noircies, corbeaux.',
        'La motte est dégagée : base du grand donjon et de l’enceinte, chariots de pierre, échafaudages.',
        'Le donjon monte à mi-hauteur, la première enceinte se ferme, grue à roue de bois.',
        'Donjon complet, tours d’angle montées, charpentes des toits apparentes.',
        'Toits coniques d’ardoise, logis couverts, premières bannières.',
        'Fenêtres et torches allumées sur les remparts, fumée des cuisines.',
        'Grand Château terminé : étendard royal au sommet, galerie et jardins, porte d’honneur ouverte.',
    ],
};
/**
 * Aubefort. Slightly harder than La Métropole (higher towers, faster blocks, narrower foundations from the
 * Cathédrale), with an accessible start; values from the validated design file, calibrated with
 * tools/construction_sim.ts (see tests/aubefort-career.test.ts).
 * Order: Village first, Forteresse, Cathédrale, the Grand Château as the finale.
 */
export const AUBEFORT = {
    world: W,
    name: 'Monde Médiéval',
    tab: 'Monde Médiéval',
    // precached pictures of the real city by day (tools/city/medieval_offline.py): locked and offline screens
    offline: 'offline/medieval',
    capture: AUBEFORT_CAPTURE,
    ruins: AUBEFORT_RUINS,
    tagline: 'Relevez Aubefort : chaque tour réussie rebâtit le royaume, du village du peuple jusqu’au Grand Château.',
    exclusive: 'title.architect.medieval',
    unlockAfter: WorldIds.METROPOLIS,
    district: {
        id: 'aubefort',
        name: 'Aubefort',
        whole: 'tout Aubefort',
        links: [
            // drawing order matters: the river first, the streets, the square, then the meadow before the Village
            { art: 'riviere-n', ends: [B('cathedrale'), B('village')], center: [26.375, 3.9], area: [22.85, -2.2, 29.9, 10] },
            { art: 'riviere-s', ends: [B('cathedrale'), B('village')], center: [27.875, 19.6], area: [25.85, 13, 29.9, 26.2] },
            { art: 'rue-n', ends: [B('chateau'), B('cathedrale')], center: [11.5, 3.9], area: [10, -2.2, 13, 10] },
            { art: 'rue-w', ends: [B('chateau'), B('forteresse')], center: [3.9, 11.5], area: [-2.2, 10, 10, 13] },
            { art: 'rue-e', ends: [B('cathedrale'), B('village')], center: [22.4, 11.5], area: [13, 10, 31.8, 13] },
            { art: 'rue-s', ends: [B('forteresse'), B('village')], center: [11.5, 19.1], area: [10, 13, 13, 25.2] },
            { art: 'place', ends: [B('cathedrale'), B('forteresse')], center: [11.5, 11.5], area: [10, 10, 13, 13] },
            { art: 'prairie', ends: [B('village'), B('village')], center: [16, 16], area: [13, 13, 26, 26] },
        ],
    },
    view: { theme: 'medieval', streets: MED_STREETS },
    buildings: [VILLAGE, FORTERESSE, CATHEDRALE, CHATEAU],
    levels: [
        // building 1 — Village fortifié: an accessible start
        { id: L('village', 1), n: 1, building: B('village'), step: 1, target: 11, perfects: 3, widthPct: 60, seed: 3101, hint: 'Les premières maisons du village : prenez vos marques.', config: { speed: { start: 7, max: 9, rampFloors: 40 } } },
        { id: L('village', 2), n: 2, building: B('village'), step: 2, target: 12, perfects: 4, widthPct: 55, seed: 3102, hint: 'Les colombages montent : visez le centre.', config: { speed: { start: 7.5, max: 10, rampFloors: 40 } } },
        { id: L('village', 3), n: 3, building: B('village'), step: 3, target: 14, perfects: 5, widthPct: 50, seed: 3103, hint: 'Le village se couvre de tuiles.', config: { speed: { start: 8, max: 11, rampFloors: 40 } } },
        // building 2 — Forteresse royale: longer towers
        { id: L('forteresse', 1), n: 4, building: B('forteresse'), step: 1, target: 15, perfects: 6, widthPct: 50, seed: 3201, hint: 'Des remparts plus hauts : la régularité paie.', config: { speed: { start: 8.5, max: 12, rampFloors: 40 } } },
        { id: L('forteresse', 2), n: 5, building: B('forteresse'), step: 2, target: 17, perfects: 6, widthPct: 45, seed: 3202, hint: 'Le bloc accélère au fil des étages.', config: { speed: { start: 9, max: 13, rampFloors: 36 } } },
        { id: L('forteresse', 3), n: 6, building: B('forteresse'), step: 3, target: 18, perfects: 7, widthPct: 45, seed: 3203, hint: 'Les parfaits enchaînés élargissent la tour.', config: { speed: { start: 9.5, max: 14, rampFloors: 34 } } },
        // building 3 — Grande Cathédrale: narrower foundation
        { id: L('cathedrale', 1), n: 7, building: B('cathedrale'), step: 1, target: 20, perfects: 8, widthPct: 40, seed: 3301, hint: 'Fondation étroite : chaque coupe compte.', config: { baseWidth: 9300, speed: { start: 9, max: 13.5, rampFloors: 34 } } },
        { id: L('cathedrale', 2), n: 8, building: B('cathedrale'), step: 2, target: 21, perfects: 8, widthPct: 40, seed: 3302, hint: 'Plus rapide, plus haut : les voûtes se referment.', config: { baseWidth: 9300, speed: { start: 9.5, max: 14, rampFloors: 32 } } },
        { id: L('cathedrale', 3), n: 9, building: B('cathedrale'), step: 3, target: 22, perfects: 9, widthPct: 35, seed: 3303, hint: 'La flèche de la cathédrale se mérite.', config: { baseWidth: 9000, speed: { start: 9.5, max: 14.5, rampFloors: 30 } } },
        // building 4 — Grand Château: the finale
        { id: L('chateau', 1), n: 10, building: B('chateau'), step: 1, target: 24, perfects: 9, widthPct: 35, seed: 3401, hint: 'Le grand donjon s’élève sur sa motte.', config: { baseWidth: 9000, speed: { start: 9.5, max: 14.5, rampFloors: 30 } } },
        { id: L('chateau', 2), n: 11, building: B('chateau'), step: 2, target: 25, perfects: 10, widthPct: 30, seed: 3402, hint: 'Vitesse de croisière élevée.', config: { baseWidth: 9000, speed: { start: 9.5, max: 15, rampFloors: 28 } } },
        { id: L('chateau', 3), n: 12, building: B('chateau'), step: 3, target: 26, perfects: 10, widthPct: 30, seed: 3403, hint: 'Le grand final : hissez l’étendard sur le Grand Château.', config: { baseWidth: 8800, speed: { start: 9.5, max: 15, rampFloors: 28 } } },
    ],
};
