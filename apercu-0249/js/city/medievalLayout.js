export const MED_BUILDINGS = [
    { id: 'chateau', art: 'chateau', name: 'Grand Château', at: [0, 0], size: [10, 10], height: 23.5, ruinHeight: 1.2 },
    { id: 'cathedrale', art: 'cathedrale', name: 'Grande Cathédrale', at: [13, 0], size: [10, 10], height: 21, ruinHeight: 1.2 },
    { id: 'forteresse', art: 'forteresse', name: 'Forteresse royale', at: [0, 13], size: [10, 10], height: 11.6, ruinHeight: 1.2 },
    // its name stands over its front half, off the market square (readable on a phone)
    { id: 'village', art: 'village', name: 'Village fortifié', at: [16, 16], size: [10, 10], height: 6.4, ruinHeight: 1.2, labelAt: [23.2, 23.2, 3.4] },
];
const rect = (r) => ({ center: [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], area: r });
export const MED_LINKS = [
    { art: 'riviere-n', ends: ['cathedrale', 'village'], ...rect([22.85, -2.2, 29.9, 10]) },
    { art: 'riviere-s', ends: ['cathedrale', 'village'], ...rect([25.85, 13, 29.9, 26.2]) },
    { art: 'rue-n', ends: ['chateau', 'cathedrale'], ...rect([10, -2.2, 13, 10]) },
    { art: 'rue-w', ends: ['chateau', 'forteresse'], ...rect([-2.2, 10, 10, 13]) },
    { art: 'rue-e', ends: ['cathedrale', 'village'], ...rect([13, 10, 31.8, 13]) },
    { art: 'rue-s', ends: ['forteresse', 'village'], ...rect([10, 13, 13, 25.2]) },
    { art: 'place', ends: ['cathedrale', 'forteresse'], ...rect([10, 10, 13, 13]) },
    // the meadow and the mill before the Village (drawn after rue-e / rue-s, before the Village)
    { art: 'prairie', ends: ['village', 'village'], center: [16, 16], area: [13, 13, 26, 26] },
];
/** the townsfolk keep to the right of the street, both ways, and cross the market square */
export const MED_STREETS = {
    hub: 'place',
    hubSize: 3,
    perArm: 7,
    arms: [
        { art: 'rue-n', inbound: [[11.1, -2], [11.1, 10]], outbound: [[11.9, 10], [11.9, -2]] },
        { art: 'rue-e', inbound: [[31.4, 11.1], [13, 11.1]], outbound: [[13, 11.9], [31.4, 11.9]] },
        { art: 'rue-s', inbound: [[11.9, 25], [11.9, 13]], outbound: [[11.1, 13], [11.1, 25]] },
        { art: 'rue-w', inbound: [[-2, 11.9], [10, 11.9]], outbound: [[10, 11.1], [-2, 11.1]] },
    ],
};
/** height of the street under the townsfolk: the east street climbs the humped bridge (tools/city/medlinks.ts:
 *  ramps of 1.6 from x 24.3 and 30.0, deck at 0.62 from 25.9 to 30.0) */
export function medGround(x, y) {
    if (y < 10 || y > 13 || x < 24.3 || x > 31.6)
        return 0.02;
    const D = 0.62;
    if (x < 25.9)
        return 0.02 + (D * (x - 24.3)) / 1.6;
    if (x <= 30.0)
        return D + 0.02;
    return 0.02 + (D * (31.6 - x)) / 1.6;
}
