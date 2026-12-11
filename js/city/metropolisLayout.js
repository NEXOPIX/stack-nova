import { METROPOLIS } from '../modes/construction/metropolis.js';
const short = (id) => METROPOLIS.buildings.find((b) => b.id === id).art;
export const METRO_BUILDINGS = METROPOLIS.buildings
    .map((b) => ({ id: b.art, art: b.art, name: b.name, at: b.at, size: b.size, height: b.height, ruinHeight: b.ruinHeight, labelAt: b.labelAt }))
    // same drawing order as before (the view sorts by depth anyway)
    .sort((a, b) => ['metropole', 'horizon', 'residence', 'mall'].indexOf(a.id) - ['metropole', 'horizon', 'residence', 'mall'].indexOf(b.id));
export const METRO_LINKS = METROPOLIS.district.links.map((l) => ({ art: l.art, ends: [short(l.ends[0]), short(l.ends[1])], center: l.center, area: l.area }));
/** right-hand traffic: inbound lanes towards the crossroads, outbound lanes back to the edge of the city */
export const METRO_STREETS = METROPOLIS.view.streets;
