/**
 * Perspective projection world -> screen (CSS pixels).
 * World: x right, y up, z away from the viewer. The front of the tower sits at z = 0.
 * The camera looks horizontally (verticals stay vertical) from (camX, camY, -dist).
 * The same projection is used for every element, so depth is always coherent.
 */
export class Projection {
    constructor() {
        /** pixels per world unit at z = 0 */
        this.s0 = 0.02;
        /** camera distance from z = 0, in world units */
        this.dist = 42000;
        /** screen x of camX, screen y of camY (vanishing point) */
        this.cx = 0;
        this.vpY = 0;
        this.camX = 0;
        this.camY = 0;
    }
    k(z) {
        return (this.s0 * this.dist) / (this.dist + z);
    }
    sx(x, z = 0) {
        return this.cx + (x - this.camX) * this.k(z);
    }
    sy(y, z = 0) {
        return this.vpY - (y - this.camY) * this.k(z);
    }
    /** Inverse at z = 0 (used by tests and hit-checks). */
    worldX(sx) {
        return (sx - this.cx) / this.s0 + this.camX;
    }
    worldY(sy) {
        return this.camY - (sy - this.vpY) / this.s0;
    }
}
/** Layout rules shared by the renderer and the tests: depend only on the viewport. */
export function layoutScale(viewW, viewH, baseWidth) {
    // the foundation fills ~50 % of a portrait screen; capped by height on tablets / landscape
    const byW = viewW * 0.5;
    const byH = viewH * 0.34;
    return Math.min(byW, byH) / baseWidth;
}
