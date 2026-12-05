// MEADOWLIGHT — the world plan (Tutorial Part 13). One map, eight areas, one road network, the water, the building
// plots and where the plants grow. Every other world system reads this plan: the terrain shapes itself to it, roads
// flatten their ground, buildings stand on their plots, plants fill their zones, the map screen draws it.
// Units: metres. x east, z south (three.js), y up. The playable land is the square -320..320; beyond it the mountains
// (north and east) and the sea (south) close the view.

export const WORLD = { half: 320, seaLevel: 0, outer: 900 };

// ---------------------------------------------------------------- the eight areas
export const AREAS = [
  { id: 'village', name: 'Central Village', x: 0, z: 0, r: 70, music: 'village', ground: 'grass', desc: 'The heart of Meadowlight: the plaza, the fountain, the town hall, cafés and the bakery.' },
  { id: 'commercial', name: 'Commercial District', x: 125, z: 15, r: 70, music: 'village', ground: 'grass', desc: 'Shops along Market Lane: clothes, flowers, groceries, furniture, books and the salon.' },
  { id: 'residential', name: 'Residential District', x: -85, z: 115, r: 75, music: 'home', ground: 'grass', desc: 'Quiet streets of homes and gardens. Your own house is here.' },
  { id: 'meadow', name: 'Flower Meadow', x: -175, z: -150, r: 95, music: 'meadow', ground: 'meadow', desc: 'Rolling fields of flowers, blossom trees and the community gardens.' },
  { id: 'forest', name: 'Whisperwood Forest', x: 30, z: -205, r: 95, music: 'forest', ground: 'forest', desc: 'Old trees, mossy trails, mushrooms and the river.' },
  { id: 'mountain', name: 'Mountain Village', x: 235, z: -205, r: 80, music: 'mountain', ground: 'grass', desc: 'Cottages on a high plateau, the waterfall and the best view in Meadowlight.' },
  { id: 'lakeside', name: 'Lakeside', x: -195, z: 45, r: 80, music: 'lake', ground: 'grass', desc: 'Mirror Lake: the fishing dock, the boardwalk and the lakeside cabins.' },
  { id: 'beach', name: 'Sunny Beach', x: 40, z: 222, r: 110, music: 'beach', ground: 'sand', desc: 'Warm sand, beach houses, the pier and the swimming cove.' },
];
export function areaAt(x, z) {
  let best = null, bd = 1e9;
  for (const a of AREAS) { const d = Math.hypot(x - a.x, z - a.z) / a.r; if (d < bd) { bd = d; best = a; } }
  return best;
}

// ---------------------------------------------------------------- terrain features (the terrain recipe reads these)
export const PLATEAU = { x: 235, z: -205, rx: 85, rz: 72, h: 26 };          // the mountain village stands on it
export const LAKE = { x: -190, z: 45, rx: 52, rz: 40, depth: 5, level: 1.2, seed: 3 };
export const POND = { x: -150, z: -120, r: 14, depth: 1.6, level: 2.35 };    // in the flower meadow
export const COAST = { z: 228, amp: 14, beach: 42 };                         // sea south of z ~ 228; sand 42 m deep
// the river: from the waterfall at the plateau's west cliff down through the forest into the lake; the stream from the
// lake to the sea. Points: [x, z, width]
export const RIVER = [[140, -200, 8], [122, -188, 8], [100, -170, 9], [60, -140, 9], [20, -110, 10], [-30, -85, 10], [-80, -55, 10], [-120, -20, 10], [-160, 15, 11]];
export const STREAM = [[-225, 75, 5], [-238, 115, 5], [-236, 160, 5], [-225, 200, 6], [-215, 240, 7]];
export const WATERFALL = { x: 152, z: -203, top: 26, bottom: 3.2, width: 9, dir: -1 };   // pours west off the plateau's cliff
export const FOUNTAIN = { x: 0, z: 0, r: 4.2 };
export const SWIM = { x: 95, z: 238, r: 26 };                                // the sheltered swimming cove (buoys)

// ---------------------------------------------------------------- roads and paths (Part 2.3)
// type: asphalt | cobble | brick | granite | stone | dirt | wood | garden; width in metres; sidewalk: brick/stone/none
// points: [x, z] control points; the curve runs smoothly through them (Catmull-Rom); `level` true flattens the ground
export const ROADS = [
  { id: 'main', name: 'Main Street', type: 'asphalt', width: 8, sidewalk: 'sidewalk', pts: [[-150, 2], [-100, 0], [-50, -2], [0, 0], [60, 2], [120, 0], [175, -4]] },
  { id: 'south', name: 'Seaside Road', type: 'asphalt', width: 7, sidewalk: 'sidewalk', pts: [[0, 0], [2, 50], [-6, 100], [6, 150], [18, 192]] },
  { id: 'ring', name: 'Plaza Ring', type: 'cobble', width: 6, sidewalk: 'none', loop: true, pts: [[34, 0], [24, 24], [0, 34], [-24, 24], [-34, 0], [-24, -24], [0, -34], [24, -24]] },
  { id: 'market', name: 'Market Lane', type: 'brick', width: 6, sidewalk: 'none', pts: [[60, 2], [80, 34], [118, 46], [160, 40], [175, -4]] },
  { id: 'shops2', name: 'Baker Row', type: 'brick', width: 5, sidewalk: 'none', pts: [[80, 2], [96, -30], [132, -36], [175, -4]] },
  { id: 'res1', name: 'Rose Avenue', type: 'asphalt', width: 6, sidewalk: 'sidewalk', pts: [[-6, 100], [-50, 96], [-100, 100], [-140, 110]] },
  { id: 'res2', name: 'Willow Lane', type: 'asphalt', width: 5.5, sidewalk: 'sidewalk', pts: [[-50, 96], [-56, 135], [-60, 170]] },
  { id: 'res3', name: 'Garden Close', type: 'asphalt', width: 5.5, sidewalk: 'sidewalk', pts: [[-100, 100], [-104, 140], [-96, 172], [-60, 170]] },
  { id: 'lake', name: 'Lakeshore Path', type: 'stone', width: 4, sidewalk: 'none', pts: [[-140, 110], [-150, 85], [-142, 62]] },
  { id: 'boardwalk', name: 'Lake Boardwalk', type: 'wood', width: 3.5, sidewalk: 'none', bridgeAll: true, pts: [[-142, 62], [-148, 40], [-158, 22]] },
  { id: 'lakewest', name: 'Cabin Trail', type: 'dirt', width: 3.5, sidewalk: 'none', pts: [[-150, 2], [-190, -5], [-230, 10], [-250, 45], [-245, 85]] },
  { id: 'forest', name: 'Forest Road', type: 'dirt', width: 5, sidewalk: 'none', pts: [[0, -34], [6, -70], [-4, -110], [12, -150], [30, -200], [22, -255]] },
  { id: 'trail', name: 'Mossy Trail', type: 'dirt', width: 2.6, sidewalk: 'none', pts: [[12, -150], [60, -175], [95, -225], [80, -268]] },
  { id: 'meadow', name: 'Meadow Path', type: 'garden', width: 3.5, sidewalk: 'none', pts: [[-50, -2], [-80, -40], [-120, -80], [-160, -110], [-200, -150], [-215, -200]] },
  { id: 'meadow2', name: 'Blossom Walk', type: 'garden', width: 3, sidewalk: 'none', pts: [[-160, -110], [-130, -160], [-150, -215]] },
  { id: 'mountain', name: 'Mountain Road', type: 'asphalt', width: 6, sidewalk: 'none', grade: true, pts: [[175, -4], [215, -25], [250, -60], [262, -100], [240, -130], [200, -138], [188, -160], [205, -178]] },
  { id: 'peak', name: 'Cottage Walk', type: 'stone', width: 3.5, sidewalk: 'none', pts: [[205, -178], [230, -200], [262, -212], [280, -240]] },
  { id: 'beach', name: 'Beach Boardwalk', type: 'wood', width: 4, sidewalk: 'none', pts: [[-80, 196], [-20, 194], [18, 192], [80, 196], [150, 194], [200, 190]] },
  { id: 'pier', name: 'Pier', type: 'wood', width: 4, sidewalk: 'none', bridgeAll: true, pts: [[60, 196], [62, 230], [63, 262]] },
];
export const PLAZA = { x: 0, z: 0, r: 30, type: 'granite' };

// ---------------------------------------------------------------- building plots (Part 5). type -> build/catalog.js
// facing: the direction the front door looks (radians, 0 = +z south). home: the player can own it
export const PLOTS = [
  // Central Village
  { id: 'townhall', type: 'community', x: 0, z: -52, facing: 0, name: 'Town Hall' },
  { id: 'cafe', type: 'cafe', x: 46, z: -22, facing: Math.PI / 2 * 3, name: 'Meadow Café' },
  { id: 'bakery', type: 'bakery', x: -46, z: -22, facing: Math.PI / 2, name: 'Honeycrust Bakery' },
  { id: 'restaurant', type: 'restaurant', x: 46, z: 26, facing: Math.PI / 2 * 3, name: 'Lantern Bistro' },
  { id: 'pizza', type: 'pizza', x: -46, z: 26, facing: Math.PI / 2, name: 'Sunny Slice' },
  { id: 'vhouse1', type: 'european', x: -28, z: -58, facing: 0 },
  { id: 'vhouse2', type: 'european', x: 30, z: -58, facing: 0 },
  // Commercial District
  { id: 'clothes', type: 'clothing', x: 98, z: 54, facing: Math.PI, name: 'Thread & Bloom' },
  { id: 'flowers', type: 'flowershop', x: 130, z: 60, facing: Math.PI, name: 'Petal Post' },
  { id: 'grocery', type: 'grocery', x: 160, z: 56, facing: Math.PI, name: 'Green Basket Grocer' },
  { id: 'furniture', type: 'furniture', x: 100, z: -50, facing: 0, name: 'Cosy Corner Furnishings' },
  { id: 'convenience', type: 'convenience', x: 132, z: -52, facing: 0, name: 'Corner Mart' },
  { id: 'books', type: 'bookshop', x: 70, z: 22, facing: Math.PI / 2 * 3, name: 'Inkwell Books' },
  { id: 'salon', type: 'salon', x: 150, z: -24, facing: 0, name: 'Glow Salon' },
  // Residential District (the player's home is 'home')
  { id: 'home', type: 'modern', x: -72, z: 118, facing: 0, home: true, name: 'Your Home' },
  { id: 'r1', type: 'country', x: -30, z: 118, facing: 0 },
  { id: 'r2', type: 'wooden', x: -112, z: 118, facing: 0 },
  { id: 'r3', type: 'european', x: -36, z: 80, facing: Math.PI },
  { id: 'r4', type: 'traditional', x: -82, z: 80, facing: Math.PI },
  { id: 'r5', type: 'multilevel', x: -128, z: 84, facing: Math.PI },
  { id: 'r6', type: 'modern', x: -78, z: 150, facing: Math.PI / 2 * 3 },
  { id: 'r7', type: 'country', x: -122, z: 150, facing: Math.PI / 2 },
  // Lakeside
  { id: 'lake1', type: 'lakeside', x: -222, z: -6, facing: Math.PI / 4 },
  { id: 'lake2', type: 'lakeside', x: -258, z: 60, facing: Math.PI / 2 },
  { id: 'bait', type: 'convenience', x: -134, z: 36, facing: -Math.PI / 2, name: 'Bait & Tackle' },
  // Mountain Village
  { id: 'm1', type: 'cottage', x: 222, z: -222, facing: Math.PI / 4 },
  { id: 'm2', type: 'cottage', x: 255, z: -192, facing: Math.PI / 2 * 3 },
  { id: 'm3', type: 'cottage', x: 270, z: -232, facing: Math.PI },
  { id: 'mcafe', type: 'cafe', x: 236, z: -180, facing: Math.PI, name: 'Summit Tea House' },
  // Beach
  { id: 'b1', type: 'beach', x: -50, z: 178, facing: 0 },
  { id: 'b2', type: 'beach', x: 120, z: 176, facing: 0 },
  { id: 'b3', type: 'beach', x: 170, z: 172, facing: 0 },
  { id: 'kiosk', type: 'convenience', x: 34, z: 178, facing: 0, name: 'Shell Shack' },
  // Flower Meadow
  { id: 'greenhouse', type: 'community', x: -188, z: -112, facing: Math.PI / 2, name: 'Meadow Greenhouse', small: true },
  { id: 'mfarm', type: 'country', x: -232, z: -176, facing: Math.PI / 2 },
];

// ---------------------------------------------------------------- where plants grow (Part 3): density per 100 m2
export const PLANT_ZONES = {
  village: { trees: 0.15, bushes: 0.8, flowers: 2.5, species: ['cherry', 'maple', 'linden', 'magnolia', 'oak'] },
  commercial: { trees: 0.12, bushes: 0.6, flowers: 1.5, species: ['linden', 'maple', 'plum', 'ornamental'] },
  residential: { trees: 0.3, bushes: 1.2, flowers: 3, species: ['apple', 'cherry', 'birch', 'magnolia', 'maple', 'lemon'] },
  meadow: { trees: 0.18, bushes: 0.6, flowers: 14, species: ['sakura', 'cherry', 'jacaranda', 'plum', 'wisteria', 'apple', 'magnolia'] },
  forest: { trees: 1.4, bushes: 1.4, flowers: 1.0, species: ['oak', 'pine', 'spruce', 'fir', 'birch', 'maple', 'linden', 'ginkgo'] },
  mountain: { trees: 0.6, bushes: 0.8, flowers: 2, species: ['pine', 'spruce', 'fir', 'birch', 'cypress'] },
  lakeside: { trees: 0.45, bushes: 1.0, flowers: 2, species: ['willow', 'birch', 'oak', 'maple', 'cypress'] },
  beach: { trees: 0.12, bushes: 0.3, flowers: 0.4, species: ['palm', 'olive', 'lemon'] },
};
// spots that are kept clear of planting (besides roads, water and plots): the plaza, the dock, the swimming cove
export const CLEAR = [{ x: 0, z: 0, r: 34 }, { x: -140, z: 45, r: 10 }, { x: 95, z: 238, r: 30 }, { x: -150, z: -120, r: 18 }];

// gardening beds (Part 11.3): the community garden in the meadow and the player's own garden
export const GARDEN_BEDS = [
  { id: 'home', x: -72, z: 140, w: 10, d: 6, plots: 8, owner: 'player' },
  { id: 'community', x: -150, z: -150, w: 16, d: 10, plots: 12, owner: 'community' },
];
// fishing spots (Part 11.5)
export const FISHING = [
  { id: 'dock', name: 'Lake Dock', x: -160, z: 28, water: 'lake' },
  { id: 'river', name: 'River Bend', x: 22, z: -112, water: 'river' },
  { id: 'pier', name: 'Pier End', x: 63, z: 262, water: 'sea' },
  { id: 'pond', name: 'Lily Pond', x: -150, z: -134, water: 'pond' },
  { id: 'falls', name: 'Falls Pool', x: 132, z: -192, water: 'river' },
];
export const SPAWN = { x: 4, z: 12, facing: Math.PI };
