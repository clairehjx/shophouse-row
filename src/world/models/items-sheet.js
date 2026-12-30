// Only for looking at the small items side by side (tools/models.html); the game doesn't load this.
import { ICON_PALETTE } from '../../pixel/icons.js';
import { TREASURE_SETS } from '../../pixel/treasures.js';
import { SHELF_SHAPES } from '../../pixel/shelf-shapes.js';
import { voxels } from '../kit.js';

const model = (sprite) => voxels(sprite, ICON_PALETTE, 1 / 16 * 1.2, 4);

export const treasures = () => TREASURE_SETS.flatMap((s) => s.items.map((i) => [i.name, model(i.sprite)]));
export const shapes = () => Object.entries(SHELF_SHAPES).flatMap(([kind, list]) => list.map((s) => [`${kind}: ${s.words[0]}`, model(s.sprite)]));
