import { WorldIds } from '../core/ids.js';
import { SpaceWorld } from './space/SpaceWorld.js';
import { MetroWorld } from './metropolis/MetroWorld.js';
import { DinoWorld } from './dino/DinoWorld.js';
import { CyberWorld } from './cyber/CyberWorld.js';
import { CastleWorld } from './medieval/CastleWorld.js';
/** Register worlds here. The engine and renderer never reference a concrete world. */
const FACTORIES = {
    [WorldIds.SPACE]: () => new SpaceWorld(),
    [WorldIds.METROPOLIS]: () => new MetroWorld(),
    [WorldIds.DINO]: () => new DinoWorld(),
    [WorldIds.CYBER]: () => new CyberWorld(),
    [WorldIds.MEDIEVAL]: () => new CastleWorld(),
};
export function createWorld(id) {
    const f = FACTORIES[id];
    if (!f)
        throw new Error(`World not available yet: ${id}`);
    return f();
}
export function availableWorlds() {
    return Object.keys(FACTORIES);
}
