import { WorldIds, buildingId, levelId } from '../../core/ids.js';
import { METRO_CAPTURE } from './metropolisCapture.js';
import { METROPOLIS_RUINS } from './ruinsCapture.js';
/**
 * Monde Moderne · La Métropole — the second Career city (registered in CITIES).
 * Ids are STABLE (saved): never rename them.
 * Sprites: static/city/metropolis/<art> (tools/city/build.ts + pack.py, same scale and camera as Space City).
 * Layout (city units, validated): Tour Métropole (0,0) at the back · Tour Horizon (13,0) on the right ·
 * Résidence Nova (0,13) on the left · Centre commercial (16,16) in front, behind its forecourt; avenues
 * 3 units wide cross in the middle.
 * Unlocked with the « Ville moderne » theme: reward of player level 12, or 6 000 coins in the shop.
 */
const W = WorldIds.METROPOLIS;
const B = (slug) => buildingId(W, slug);
const L = (slug, n) => levelId(W, slug, n);
/** 1 · Tour Horizon — glass-and-steel office skyscraper (validated 9 December 2026) */
export const HORIZON = {
    id: buildingId(W, 'horizon'),
    name: 'Tour Horizon',
    stages: ['Fondations', 'Ossature', 'Tour vitrée'],
    art: 'horizon',
    at: [13, 0],
    size: [10, 10],
    height: 19.5,
    ruinHeight: 4.7,
    states: [
        'Le terrain dévasté : noyau éclaté, poteaux tordus, dalles effondrées et un pan de façade de verre brisé au sol.',
        'Le terrain est dégagé : radier en béton, massifs des poteaux, premières parois du noyau et attentes d’armatures.',
        'Le noyau monte en coffrage grimpant, l’ossature métallique et les premières dalles s’élèvent, grue et monte-charge en place.',
        'Les premiers étages sont coulés jusqu’au 12ᵉ, filets de sécurité au niveau de travail, la grue a grimpé.',
        'La tour atteint sa hauteur finale, la charpente de la couronne est posée et le mur-rideau habille déjà la moitié basse.',
        'Façades vitrées sur toute la hauteur, couronne inclinée, hall vitré et marquise, parvis en pierre et jardinières.',
        'Tour terminée et illuminée : lignes de lumière, couronne dorée, jardin suspendu, toiture végétalisée, fontaine et balises.',
    ],
};
/** 2 · Résidence Nova — contemporary residential ensemble with a courtyard (validated 9 December 2026) */
export const RESIDENCE = {
    id: buildingId(W, 'residence'),
    name: 'Résidence Nova',
    stages: ['Fondations', 'Ossature', 'Résidence'],
    art: 'residence',
    at: [0, 13],
    size: [10, 10],
    height: 8.5,
    ruinHeight: 4.0,
    states: [
        'Une friche : l’ancien immeuble de briques éventré, charpente effondrée, voiture abandonnée, herbes folles et clôture tombée.',
        'Terrain dégagé et terrassé : dalles des trois bâtiments, attentes d’armatures, rampe du parking en creusement, grue mobile.',
        'L’ossature béton sort de terre : poteaux et dalles des premiers niveaux, tables de coffrage, grue à tour dans la cour.',
        'Les ailes atteignent leur hauteur, le grand bâtiment monte au 7ᵉ, la maçonnerie ferme les premiers étages.',
        'Gros œuvre achevé : toits et acrotères, ossature de l’attique, échafaudages et filets sur les façades.',
        'Façades blanches et bois, balcons décalés, angle arrondi aux balcons filants, toits verts, cour avec piscine.',
        'Résidence terminée et illuminée : rubans de lumière des balcons, pergolas sur les toits, piscine éclairée, mur végétal.',
    ],
};
/** 3 · Centre commercial — shopping centre with bronze fins, glass gallery and roof vaults (validated 9 December 2026) */
export const MALL = {
    id: buildingId(W, 'mall'),
    name: 'Centre commercial',
    stages: ['Fondations', 'Charpente', 'Centre'],
    art: 'mall',
    at: [16, 16],
    size: [10, 10],
    height: 5.5,
    ruinHeight: 4.8,
    // its name stands over its front half, off the crossroads
    labelAt: [23.5, 23.5, 3.8],
    states: [
        'Une ancienne halle de marché à l’abandon : portiques rouillés, bardage arraché, conteneurs et camionnette délaissés.',
        'Le terrain est dégagé : foreuse de pieux, semelles des poteaux, dalle du centre et murs de la future entrée du parking.',
        'La charpente acier se dresse : poteaux, plancher du premier niveau, poutres, et une grue sur chenilles au travail.',
        'Deuxième plancher, grandes fermes de toiture pour le cinéma et la halle gourmande, portique de la galerie d’entrée.',
        'Toiture posée, murs habillés, arcs des voûtes sur le toit et de la galerie, premières lames de bronze à l’arrière.',
        'Vitrines tout autour, lames de bronze, galerie vitrée voûtée, voûtes en membrane, terrasse sur le toit, parvis.',
        'Centre terminé et illuminé : mur d’images, enseignes, lignes de lumière, guirlandes de la terrasse, fontaine et drapeaux.',
    ],
};
/** 4 · Tour Métropole — the district's twisting landmark tower (validated 9 December 2026) */
export const METROPOLE = {
    id: buildingId(W, 'metropole'),
    name: 'Tour Métropole',
    stages: ['Fondations', 'Noyau', 'Tour'],
    art: 'metropole',
    at: [0, 0],
    size: [10, 10],
    height: 25.5,
    ruinHeight: 6.7,
    states: [
        'Les ruines d’un ancien immeuble de bureaux : ossature béton éventrée, planchers effondrés, vieux mât radio couché en travers.',
        'Fondations profondes : grand radier circulaire, semelles des méga-poteaux, première levée du noyau, pompe à béton.',
        'Le noyau monte en coffrage glissant, les quatre méga-poteaux et les premiers planchers tournent déjà ; deux grues.',
        'Les étages atteignent le hall suspendu et sa ceinture d’acier, les grues grimpent, filets au niveau de travail.',
        'La tour atteint sa hauteur finale, squelette de la couronne posé, la peau vitrée bronze habille la moitié basse.',
        'Peau vitrée torsadée jusqu’en haut, couronne lanterne et ses quatre lames, flèche, hall, bassins et parvis.',
        'Le phare de la Métropole : lignes de lumière en hélice, halo du hall suspendu, couronne et flèche illuminées.',
    ],
};
/**
 * La Métropole. Slightly harder than Space City (higher towers, faster blocks, narrower foundations
 * for the last two buildings), with the same gentle start and a third star that stays reachable;
 * values calibrated with tools/construction_sim.ts (see tests/construction.test.ts).
 * Order: Tour Horizon first, Résidence Nova and the Centre commercial, Tour Métropole as the finale.
 */
export const METROPOLIS = {
    world: W,
    name: 'Monde Moderne',
    tab: 'Monde Moderne',
    offline: 'offline/metropolis',
    capture: METRO_CAPTURE,
    ruins: METROPOLIS_RUINS,
    tagline: 'Relevez La Métropole : chaque tour réussie remet un quartier debout, du premier gratte-ciel au phare de la ville.',
    exclusive: 'title.architect.metropolis',
    district: {
        id: 'metropole',
        name: 'La Métropole',
        whole: 'toute La Métropole',
        links: [
            { art: 'avenue-n', ends: [B('metropole'), B('horizon')], center: [11.5, 3.9], area: [10, -2.2, 13, 10] },
            { art: 'avenue-w', ends: [B('metropole'), B('residence')], center: [3.9, 11.5], area: [-2.2, 10, 10, 13] },
            { art: 'avenue-e', ends: [B('horizon'), B('mall')], center: [19.1, 11.5], area: [13, 10, 25.2, 13] },
            { art: 'avenue-s', ends: [B('residence'), B('mall')], center: [11.5, 19.1], area: [10, 13, 13, 25.2] },
            { art: 'carrefour', ends: [B('horizon'), B('residence')], center: [11.5, 11.5], area: [10, 10, 13, 13] },
            // forecourt of the Centre commercial (drawn after avenue-e / avenue-s, before the mall)
            { art: 'parvis', ends: [B('mall'), B('mall')], center: [16, 16], area: [13, 13, 26, 26] },
        ],
    },
    view: {
        theme: 'metro',
        // right-hand traffic: inbound lanes towards the crossroads, outbound lanes back to the edge of the city
        streets: {
            hub: 'carrefour',
            hubSize: 3,
            arms: [
                { art: 'avenue-n', inbound: [[11, -2], [11, 10]], outbound: [[12, 10], [12, -2]] },
                { art: 'avenue-e', inbound: [[25, 11], [13, 11]], outbound: [[13, 12], [25, 12]] },
                { art: 'avenue-s', inbound: [[12, 25], [12, 13]], outbound: [[11, 13], [11, 25]] },
                { art: 'avenue-w', inbound: [[-2, 12], [10, 12]], outbound: [[10, 11], [-2, 11]] },
            ],
        },
    },
    buildings: [HORIZON, RESIDENCE, MALL, METROPOLE],
    levels: [
        // building 1 — Tour Horizon: an accessible start
        { id: L('horizon', 1), n: 1, building: B('horizon'), step: 1, target: 10, perfects: 3, widthPct: 60, seed: 2101, hint: 'Les fondations de la première tour : prenez vos marques.', config: { speed: { start: 6.5, max: 8.5, rampFloors: 40 } } },
        { id: L('horizon', 2), n: 2, building: B('horizon'), step: 2, target: 12, perfects: 4, widthPct: 55, seed: 2102, hint: 'L’ossature monte : visez le centre.', config: { speed: { start: 7, max: 9.5, rampFloors: 40 } } },
        { id: L('horizon', 3), n: 3, building: B('horizon'), step: 3, target: 13, perfects: 5, widthPct: 50, seed: 2103, hint: 'La tour vitrée prend sa hauteur.', config: { speed: { start: 7.5, max: 10.5, rampFloors: 40 } } },
        // building 2 — Résidence Nova: longer towers
        { id: L('residence', 1), n: 4, building: B('residence'), step: 1, target: 15, perfects: 6, widthPct: 50, seed: 2201, hint: 'Une résidence plus haute : la régularité paie.', config: { speed: { start: 8, max: 11.5, rampFloors: 40 } } },
        { id: L('residence', 2), n: 5, building: B('residence'), step: 2, target: 16, perfects: 6, widthPct: 45, seed: 2202, hint: 'Le bloc accélère au fil des étages.', config: { speed: { start: 8.5, max: 12.5, rampFloors: 36 } } },
        { id: L('residence', 3), n: 6, building: B('residence'), step: 3, target: 17, perfects: 7, widthPct: 45, seed: 2203, hint: 'Les parfaits enchaînés élargissent la tour.', config: { speed: { start: 9, max: 13.5, rampFloors: 34 } } },
        // building 3 — Centre commercial: narrower foundation
        { id: L('mall', 1), n: 7, building: B('mall'), step: 1, target: 19, perfects: 7, widthPct: 40, seed: 2301, hint: 'Fondation étroite : chaque coupe compte.', config: { baseWidth: 9300, speed: { start: 9, max: 13.5, rampFloors: 34 } } },
        { id: L('mall', 2), n: 8, building: B('mall'), step: 2, target: 20, perfects: 8, widthPct: 40, seed: 2302, hint: 'Plus rapide, plus haut.', config: { baseWidth: 9300, speed: { start: 9.5, max: 14.5, rampFloors: 32 } } },
        { id: L('mall', 3), n: 9, building: B('mall'), step: 3, target: 21, perfects: 8, widthPct: 35, seed: 2303, hint: 'Les voûtes du centre se méritent.', config: { baseWidth: 8800, speed: { start: 9.5, max: 15, rampFloors: 30 } } },
        // building 4 — Tour Métropole: the finale
        { id: L('metropole', 1), n: 10, building: B('metropole'), step: 1, target: 23, perfects: 9, widthPct: 35, seed: 2401, hint: 'Le noyau de la grande tour s’élève.', config: { baseWidth: 9000, speed: { start: 9.5, max: 15, rampFloors: 30 } } },
        { id: L('metropole', 2), n: 11, building: B('metropole'), step: 2, target: 24, perfects: 9, widthPct: 30, seed: 2402, hint: 'Vitesse de croisière élevée.', config: { baseWidth: 8800, speed: { start: 9.5, max: 15.5, rampFloors: 28 } } },
        { id: L('metropole', 3), n: 12, building: B('metropole'), step: 3, target: 25, perfects: 10, widthPct: 30, seed: 2403, hint: 'Le grand final : allumez le phare de la Métropole.', config: { baseWidth: 8800, speed: { start: 9.5, max: 15.5, rampFloors: 28 } } },
    ],
};
