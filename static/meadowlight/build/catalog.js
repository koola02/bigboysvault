// MEADOWLIGHT — the building catalog (Tutorial Part 5.2 - 5.4, 6.1). Every building type used by world/layout.js PLOTS:
// its footprint, floors, room plan, colours, roof, windows, doors, decorations and how each room is furnished.
//
// A type is a recipe: spec(r, plot) -> a plain description that build/building.js turns into geometry, collision and
// interaction data. r is the plot's seeded random generator, so each plot gets its own tasteful variation (colours,
// mirrored plan, roof colour, door colour, flower boxes) and the same plot always looks the same.
//
// Plan coordinates (local frame): metres, origin at the plot centre at ground level, x to the right when facing the
// front door from outside, z towards the street (+z = front). Rooms are rectangles on the wall centre lines; outer
// rooms reach the outer face (the builder insets them by the wall thickness). Rooms on a floor must tile the footprint.
// links: [a, b, kind, at] — kind 'door' (0.9 m door with a leaf), 'open' (a wide opening), 'merge' (no wall);
//   a = 'out' makes an outside door in the front wall at x = at (entrance). at = the position along the shared edge.
// stairs: a stair CORE is a room of kind 'stair' (same rectangle on every floor); it holds a U stair (two flights and a
// half landing) going up from every floor but the top one. open: the edge it opens from ('s' = +z, 'n' = -z, 'e', 'w');
// up: which side the first flight climbs on ('l' / 'r', seen from the open end looking in).
import { WALL, ROOF, TRIM, DOOR, FABRIC, WOOD, METAL, shadeHex, pick } from '../core/palette.js';
import { KC } from './kit.js';
import { TEX } from '../core/materials.js';

const R = (id, kind, x0, x1, z0, z1, name) => ({ id, kind, x0, x1, z0, z1, name: name || NAMES[kind] || id });
const NAMES = { hall: 'Hall', landing: 'Landing', living: 'Living Room', kitchen: 'Kitchen', dining: 'Dining Room', bedroom: 'Bedroom',
  bathroom: 'Bathroom', study: 'Study', game: 'Game Room', storage: 'Storage', stair: 'Stairs', shop: 'Shop Floor', backroom: 'Back Room',
  ckitchen: 'Kitchen', office: 'Office', event: 'Event Hall', meeting: 'Meeting Room', library: 'Library', greenhouse: 'Greenhouse', sunroom: 'Sun Room' };

// ---------------------------------------------------------------- floor plan templates
// two-storey family house, 10 x 8.4 (european, wooden, country, modern)
function planHouse2() {
  return {
    w: 10, d: 8.4,
    floors: [
      { h: 3.0, rooms: [R('hall', 'hall', -1.2, 1.2, -0.3, 4.2), R('stair', 'stair', -1.2, 1.2, -4.2, -0.3), R('living', 'living', -5, -1.2, -4.2, 4.2),
        R('kitchen', 'kitchen', 1.2, 5, -4.2, 0.4), R('dining', 'dining', 1.2, 5, 0.4, 4.2)] },
      { h: 3.0, rooms: [R('landing', 'landing', -1.2, 1.2, -0.3, 4.2), R('stair1', 'stair', -1.2, 1.2, -4.2, -0.3), R('bed1', 'bedroom', -5, -1.2, -4.2, 0.9, 'Main Bedroom'),
        R('study', 'study', -5, -1.2, 0.9, 4.2), R('bath', 'bathroom', 1.2, 5, -4.2, 0.9), R('bed2', 'bedroom', 1.2, 5, 0.9, 4.2, 'Small Bedroom')] },
    ],
    links: [['out', 'hall', 'door', 0], ['hall', 'stair', 'open'], ['hall', 'living', 'door', 1.6], ['hall', 'dining', 'door', 2.0], ['kitchen', 'dining', 'open'],
      ['landing', 'stair1', 'open'], ['landing', 'bed1', 'door', 0.3], ['landing', 'study', 'door', 2.6], ['landing', 'bath', 'door', 0.3], ['landing', 'bed2', 'door', 2.6]],
    stairs: { open: 's', up: 'r' },
  };
}
// one-storey house, 11 x 8.4 (cottage, lakeside, beach, traditional)
function planHouse1(w = 11, d = 8.4) {
  const hw = w / 2, hd = d / 2;
  return {
    w, d,
    floors: [{ h: 3.0, rooms: [R('living', 'living', -hw, 0.8, -0.6, hd), R('kitchen', 'kitchen', -hw, -1.6, -hd, -0.6), R('bath', 'bathroom', -1.6, 0.8, -hd, -0.6),
      R('bed', 'bedroom', 0.8, hw, -hd, 1.0), R('study', 'study', 0.8, hw, 1.0, hd, 'Cosy Room')] }],
    links: [['out', 'living', 'door', -1.9], ['living', 'kitchen', 'open'], ['living', 'bath', 'door', -0.4], ['living', 'bed', 'door', 0.2], ['living', 'study', 'door', 2.7]],
  };
}
// three-storey home, 10.4 x 9.2 (multilevel)
function planHouse3() {
  return {
    w: 10.4, d: 9.2,
    floors: [
      { h: 3.0, rooms: [R('hall', 'hall', -1.2, 1.2, -0.4, 4.6), R('stair', 'stair', -1.2, 1.2, -4.6, -0.4), R('living', 'living', -5.2, -1.2, -4.6, 4.6),
        R('kitchen', 'kitchen', 1.2, 5.2, -4.6, 0.4), R('dining', 'dining', 1.2, 5.2, 0.4, 4.6)] },
      { h: 3.0, rooms: [R('landing1', 'landing', -1.2, 1.2, -0.4, 4.6), R('stair1', 'stair', -1.2, 1.2, -4.6, -0.4), R('bed1', 'bedroom', -5.2, -1.2, -4.6, 1.0, 'Main Bedroom'),
        R('bath', 'bathroom', -5.2, -1.2, 1.0, 4.6), R('bed2', 'bedroom', 1.2, 5.2, -4.6, 1.0, 'Guest Room'), R('bed3', 'bedroom', 1.2, 5.2, 1.0, 4.6, 'Kids Room')] },
      { h: 3.0, rooms: [R('landing2', 'landing', -1.2, 1.2, -0.4, 4.6), R('stair2', 'stair', -1.2, 1.2, -4.6, -0.4), R('study', 'study', -5.2, -1.2, -4.6, 1.0),
        R('sun', 'sunroom', -5.2, -1.2, 1.0, 4.6), R('game', 'game', 1.2, 5.2, -4.6, 4.6)] },
    ],
    links: [['out', 'hall', 'door', 0], ['hall', 'stair', 'open'], ['hall', 'living', 'door', 1.6], ['hall', 'dining', 'door', 2.0], ['kitchen', 'dining', 'open'],
      ['landing1', 'stair1', 'open'], ['landing1', 'bed1', 'door', 0.3], ['landing1', 'bath', 'door', 2.6], ['landing1', 'bed2', 'door', 0.3], ['landing1', 'bed3', 'door', 2.6],
      ['landing2', 'stair2', 'open'], ['landing2', 'study', 'door', 0.3], ['landing2', 'sun', 'door', 2.6], ['landing2', 'game', 'door', 1.6]],
    stairs: { open: 's', up: 'r' },
  };
}
// two-storey shop with the shopkeeper's flat above. w x d: 12 x 9.6 or 13.6 x 10.4. sales: the shop floor's kind
function planShop2(w = 12, d = 9.6, o = {}) {
  const hw = w / 2, hd = d / 2, zb = o.zb ?? -0.8, cx = 1.2;
  const back = o.back || 'backroom', upper = o.upper || 'flat';
  const f0 = [R('shop', 'shop', -hw, hw, zb, hd, o.shopName || 'Shop Floor'), R('back', back, -hw, -cx, -hd, zb), R('stair', 'stair', -cx, cx, -hd, zb), R('store', 'storage', cx, hw, -hd, zb)];
  let f1, l1;
  if (upper === 'flat') {
    f1 = [R('hall1', 'landing', -cx, cx, zb, zb + 2.2), R('stair1', 'stair', -cx, cx, -hd, zb), R('living', 'living', -hw, -cx, zb, hd), R('kitchen', 'kitchen', -hw, -cx, -hd, zb),
      R('bed', 'bedroom', cx, hw, zb, hd), R('bath', 'bathroom', cx, hw, -hd, zb), R('study', 'study', -cx, cx, zb + 2.2, hd, 'Reading Nook')];
    l1 = [['hall1', 'stair1', 'open'], ['hall1', 'living', 'door', zb + 1.1], ['hall1', 'bed', 'door', zb + 1.1], ['hall1', 'study', 'door', 0], ['living', 'kitchen', 'door', -hw + 2.2], ['bed', 'bath', 'door', hw - 2.2]];
  } else {                                                   // storage and an office upstairs
    f1 = [R('hall1', 'landing', -cx, cx, zb, hd), R('stair1', 'stair', -cx, cx, -hd, zb), R('store1', 'storage', -hw, -cx, -hd, hd, 'Stock Room'), R('office', 'office', cx, hw, -hd, hd)];
    l1 = [['hall1', 'stair1', 'open'], ['hall1', 'store1', 'door', zb + 1.5], ['hall1', 'office', 'door', zb + 1.5]];
  }
  return {
    w, d,
    floors: [{ h: o.h0 ?? 3.3, rooms: f0 }, { h: 3.0, rooms: f1 }],
    links: [['out', 'shop', 'door', o.door ?? 0], ['shop', 'stair', 'open'], ['shop', 'back', 'door', -hw + 2.4], ['shop', 'store', 'door', hw - 2.4], ...l1],
    stairs: { open: 's', up: 'r' },
  };
}
// one-storey shop (convenience, kiosk, bait shop), 10 x 8
function planShop1(w = 10, d = 8) {
  const hw = w / 2, hd = d / 2;
  return { w, d, floors: [{ h: 3.3, rooms: [R('shop', 'shop', -hw, hw, -1.2, hd), R('store', 'storage', -hw, 1.4, -hd, -1.2), R('wc', 'bathroom', 1.4, hw, -hd, -1.2, 'Washroom')] }],
    links: [['out', 'shop', 'door', 0], ['shop', 'store', 'door', -2.2], ['shop', 'wc', 'door', 3.2]] };
}
// three-storey narrow shop (bookshop), 9.6 x 9.4
function planShop3() {
  return {
    w: 9.6, d: 9.4,
    floors: [
      { h: 3.2, rooms: [R('shop', 'shop', -4.8, 4.8, -0.6, 4.7, 'Bookshop'), R('stair', 'stair', -1.2, 1.2, -4.7, -0.6), R('store', 'storage', -4.8, -1.2, -4.7, -0.6), R('office', 'office', 1.2, 4.8, -4.7, -0.6)] },
      { h: 3.0, rooms: [R('reading', 'shop', -4.8, 4.8, -0.6, 4.7, 'Reading Room'), R('stair1', 'stair', -1.2, 1.2, -4.7, -0.6), R('store1', 'storage', -4.8, -1.2, -4.7, -0.6, 'Book Store'), R('wc', 'bathroom', 1.2, 4.8, -4.7, -0.6, 'Washroom')] },
      { h: 2.9, rooms: [R('living', 'living', -4.8, 4.8, -0.6, 4.7, 'Attic Flat'), R('stair2', 'stair', -1.2, 1.2, -4.7, -0.6), R('bed', 'bedroom', -4.8, -1.2, -4.7, -0.6), R('bath', 'bathroom', 1.2, 4.8, -4.7, -0.6)] },
    ],
    links: [['out', 'shop', 'door', 0], ['shop', 'stair', 'open'], ['shop', 'store', 'door', -3.0], ['shop', 'office', 'door', 3.0],
      ['reading', 'stair1', 'open'], ['reading', 'store1', 'door', -3.0], ['reading', 'wc', 'door', 3.0],
      ['living', 'stair2', 'open'], ['living', 'bed', 'door', -3.0], ['living', 'bath', 'door', 3.0]],
    stairs: { open: 's', up: 'r' },
  };
}
// the town hall, 16 x 12, three floors
function planHall() {
  return {
    w: 16, d: 12,
    floors: [
      { h: 3.4, rooms: [R('lobby', 'hall', -2.6, 2.6, -1.2, 6, 'Lobby'), R('stair', 'stair', -1.2, 1.2, -6, -1.2), R('wc', 'bathroom', -2.6, -1.2, -6, -1.2, 'Washroom'),
        R('closet', 'storage', 1.2, 2.6, -6, -1.2, 'Closet'), R('event', 'event', -8, -2.6, -6, 6), R('office', 'office', 2.6, 8, -6, 0, 'Clerk’s Office'), R('post', 'shop', 2.6, 8, 0, 6, 'Service Desk')] },
      { h: 3.2, rooms: [R('lobby1', 'landing', -2.6, 2.6, -1.2, 6, 'Gallery'), R('stair1', 'stair', -1.2, 1.2, -6, -1.2), R('wc1', 'bathroom', -2.6, -1.2, -6, -1.2, 'Washroom'),
        R('closet1', 'storage', 1.2, 2.6, -6, -1.2, 'Closet'), R('meeting', 'meeting', -8, -2.6, -6, 6), R('library', 'library', 2.6, 8, -6, 6)] },
      { h: 3.0, rooms: [R('lobby2', 'landing', -2.6, 2.6, -1.2, 6, 'Upper Gallery'), R('stair2', 'stair', -1.2, 1.2, -6, -1.2), R('wc2', 'storage', -2.6, -1.2, -6, -1.2, 'Closet'),
        R('closet2', 'storage', 1.2, 2.6, -6, -1.2, 'Closet'), R('archive', 'storage', -8, -2.6, -6, 6, 'Archive'), R('mayor', 'office', 2.6, 8, -6, 0, 'Mayor’s Office'), R('lounge', 'sunroom', 2.6, 8, 0, 6, 'Lounge')] },
    ],
    links: [['out', 'lobby', 'door', 0], ['lobby', 'stair', 'open'], ['lobby', 'wc', 'door', -1.9], ['lobby', 'closet', 'door', 1.9], ['lobby', 'event', 'door', 2.0],
      ['lobby', 'office', 'door', -0.6], ['lobby', 'post', 'open'],
      ['lobby1', 'stair1', 'open'], ['lobby1', 'wc1', 'door', -1.9], ['lobby1', 'closet1', 'door', 1.9], ['lobby1', 'meeting', 'door', 2.0], ['lobby1', 'library', 'door', 2.0],
      ['lobby2', 'stair2', 'open'], ['lobby2', 'wc2', 'door', -1.9], ['lobby2', 'closet2', 'door', 1.9], ['lobby2', 'archive', 'door', 2.0], ['lobby2', 'mayor', 'door', -0.6], ['lobby2', 'lounge', 'door', 2.6]],
    stairs: { open: 's', up: 'r' },
  };
}
function planGreenhouse() {
  return { w: 9, d: 7, floors: [{ h: 3.0, rooms: [R('green', 'greenhouse', -4.5, 4.5, -3.5, 3.5, 'Greenhouse')] }], links: [['out', 'green', 'door', 0]] };
}

// ---------------------------------------------------------------- colour choices (palette keys, chosen per plot)
const any = (r, list) => pick(list, r());
const plaster = ['cream', 'butter', 'peach', 'blush', 'mint', 'sky', 'lilac', 'sage', 'white'];

// ---------------------------------------------------------------- the types
// Each spec returns { plan, style }. style:
//   walls: per floor { mat: plaster|siding|log|brick|stone|glass, color }   plinth: colour, plinthH
//   roof: { type: gable|hip|hipkick|mansard|flat|shed|round|glass, axis 'x'|'z', pitch, over, color, tex }
//   win: { style, w, h, sill, shutters, boxes, upper: {...overrides per upper floors} }   door: { style, color, transom }
//   trim, frame, shutter: colours   extras: decorations (see build/building.js exteriorExtras)
export const TYPES = {
  // ------------------------------------------------ homes
  european: {
    name: 'European Townhouse', category: 'home',
    spec(r) {
      const wall = WALL[any(r, ['cream', 'butter', 'peach', 'blush', 'sky'])], roof = ROOF[any(r, ['red', 'terracotta', 'slate', 'blue'])];
      return { plan: planHouse2(), style: {
        walls: [{ mat: 'plaster', color: wall }, { mat: 'plaster', color: wall }], plinth: WALL.stone, plinthH: 0.55,
        roof: { type: 'mansard', color: roof, h1: 1.9 }, trim: TRIM.white, frame: TRIM.white, shutter: DOOR[any(r, ['green', 'blue', 'navy', 'plum'])],
        win: { style: 'sash', w: 1.0, h: 1.6, sill: 0.85, shutters: true, boxes: true }, door: { style: 'panel', color: DOOR[any(r, ['red', 'blue', 'green', 'navy', 'yellow'])], transom: true },
        extras: [{ k: 'band', floor: 1 }, { k: 'cornice' }, { k: 'quoins', color: TRIM.cream }, { k: 'lantern', side: 'front', at: 'door' }, { k: 'chimney', x: -3.2, z: -2.6 },
          { k: 'dormers', n: 2, side: 'front' }, { k: 'steps' }, { k: 'item', id: 'planter', x: 1.3, z: 4.75 }, { k: 'item', id: 'planter', x: -1.3, z: 4.75 }] } };
    },
  },
  wooden: {
    name: 'Wooden House', category: 'home',
    spec(r) {
      const wall = WALL[any(r, ['wood', 'sky', 'sage', 'mint', 'butter'])], roof = ROOF[any(r, ['green', 'brown', 'slate', 'teal'])];
      return { plan: planHouse2(), style: {
        walls: [{ mat: 'siding', color: wall }, { mat: 'siding', color: wall }], plinth: WALL.stone, plinthH: 0.4,
        roof: { type: 'gable', axis: 'x', pitch: 0.6, color: roof, tex: TEX.shingle }, trim: TRIM.white, frame: TRIM.white, shutter: DOOR[any(r, ['white', 'navy', 'red'])],
        win: { style: 'casement', w: 1.0, h: 1.5, sill: 0.9, shutters: r() < 0.5, boxes: true }, door: { style: 'glazed', color: DOOR[any(r, ['red', 'yellow', 'navy', 'white'])] },
        extras: [{ k: 'porch', w: 4.2, depth: 1.8, h: 2.75, rail: true }, { k: 'chimney', x: 3.4, z: -1.5, color: WALL.stone, tex: TEX.stone }, { k: 'lantern', side: 'front', at: 'door' },
          { k: 'item', id: 'garden_bench', x: -3.2, z: 5.1 }, { k: 'item', id: 'planter', x: 3.4, z: 4.9 }] } };
    },
  },
  country: {
    name: 'Country House', category: 'home',
    spec(r) {
      const up = WALL[any(r, ['cream', 'white', 'butter'])], roof = ROOF[any(r, ['red', 'brown', 'thatch'])];
      return { plan: planHouse2(), style: {
        walls: [{ mat: 'stone', color: WALL.stone }, { mat: 'plaster', color: up }], plinth: shadeHex(WALL.stone, 0.92), plinthH: 0.3,
        roof: { type: roof === ROOF.thatch ? 'round' : 'gable', axis: 'x', pitch: 0.72, color: roof, tex: roof === ROOF.thatch ? TEX.shingle : TEX.roofTile },
        trim: TRIM.wood, frame: TRIM.cream, shutter: DOOR[any(r, ['green', 'blue', 'wood'])],
        win: { style: 'casement', w: 0.95, h: 1.4, sill: 0.9, shutters: true, boxes: true }, door: { style: 'plank', color: DOOR[any(r, ['wood', 'green', 'blue'])] },
        extras: [{ k: 'halftimber', floor: 1 }, { k: 'chimney', x: -3.6, z: 0, color: WALL.stone, tex: TEX.stone, w: 0.9 }, { k: 'canopy', at: 'door' }, { k: 'lantern', side: 'front', at: 'door' },
          { k: 'item', id: 'planter', x: 2.0, z: 4.8 }, { k: 'item', id: 'garden_bench', x: -2.6, z: 5.0 }] } };
    },
  },
  modern: {
    name: 'Modern House', category: 'home',
    spec(r) {
      const wall = WALL[any(r, ['white', 'cream', 'sky', 'sage'])];
      return { plan: planHouse2(), style: {
        walls: [{ mat: 'plaster', color: wall }, { mat: 'siding', color: WALL.wood }], plinth: WALL.slate, plinthH: 0.25,
        roof: { type: 'flat', color: wall, para: 0.5 }, trim: TRIM.dark, frame: TRIM.dark, shutter: TRIM.dark,
        win: { style: 'slim', w: 1.6, h: 1.9, sill: 0.6, shutters: false, boxes: false, upper: { w: 1.6, h: 1.8, sill: 0.7 } }, door: { style: 'glazed', color: DOOR[any(r, ['yellow', 'navy', 'wood'])] },
        extras: [{ k: 'balcony', floor: 1, x: -3.1, w: 3.2, depth: 1.3, rail: 'glass', room: 'study' }, { k: 'canopy', at: 'door', flat: true }, { k: 'lantern', side: 'front', at: 'door' },
          { k: 'item', id: 'planter', x: 2.2, z: 4.8 }, { k: 'item', id: 'planter', x: 3.4, z: 4.8 }] } };
    },
  },
  traditional: {
    name: 'Garden House', category: 'home',
    spec(r) {
      return { plan: planHouse1(11, 8.4), style: {
        walls: [{ mat: 'plaster', color: WALL.white }], plinth: WALL.stone, plinthH: 0.5, base: 0.45,
        roof: { type: 'hipkick', pitch: 0.62, over: 0.9, color: ROOF[any(r, ['slate', 'charcoal', 'slate', 'teal', 'brown'])], tex: TEX.roofTile },
        trim: KC.timber, frame: KC.timber, shutter: KC.timber,
        win: { style: 'lattice', w: 1.5, h: 1.5, sill: 0.75, shutters: false, boxes: false }, door: { style: 'glazed', color: WOOD.honey },
        extras: [{ k: 'posts' }, { k: 'veranda', depth: 1.6 }, { k: 'lantern', side: 'front', at: 'door', paper: true }, { k: 'item', id: 'planter', x: 4.6, z: 6.0 },
          { k: 'item', id: 'garden_bench', x: -3.4, z: 5.5 }] } };
    },
  },
  cottage: {
    name: 'Mountain Cottage', category: 'home',
    spec(r) {
      return { plan: planHouse1(10.4, 8), style: {
        walls: [{ mat: 'log', color: WALL.log }], plinth: WALL.stone, plinthH: 0.55,
        roof: { type: r() < 0.5 ? 'gable' : 'round', axis: 'x', pitch: 0.78, over: 0.7, color: ROOF[any(r, ['red', 'green', 'brown'])], tex: TEX.shingle },
        trim: WOOD.walnut, frame: TRIM.cream, shutter: DOOR[any(r, ['red', 'green', 'blue'])],
        win: { style: 'casement', w: 0.9, h: 1.25, sill: 0.95, shutters: true, boxes: true }, door: { style: 'plank', color: DOOR.wood },
        extras: [{ k: 'chimney', x: 3.2, z: -1.2, color: WALL.stone, tex: TEX.stone, w: 0.9 }, { k: 'porch', w: 3.4, depth: 1.6, h: 2.6, square: true, rail: true },
          { k: 'lantern', side: 'front', at: 'door' }, { k: 'item', id: 'crate', x: 3.6, z: 4.6 }] } };
    },
  },
  lakeside: {
    name: 'Lakeside Cabin', category: 'home',
    spec(r) {
      const wall = WALL[any(r, ['sky', 'sage', 'wood', 'white'])];
      return { plan: planHouse1(10.6, 8), style: {
        walls: [{ mat: 'siding', color: wall }], plinth: WALL.stone, plinthH: 0.35,
        roof: { type: 'shed', pitch: 0.24, over: 0.6, color: ROOF[any(r, ['slate', 'charcoal', 'teal'])], tex: TEX.shingle },
        trim: TRIM.white, frame: TRIM.white, shutter: TRIM.navy,
        win: { style: 'casement', w: 1.5, h: 1.7, sill: 0.6, shutters: false, boxes: false }, door: { style: 'glazed', color: DOOR[any(r, ['white', 'navy', 'green'])] },
        extras: [{ k: 'veranda', depth: 2.0, rail: true, roof: true }, { k: 'chimney', x: -3.6, z: -2.0, color: WALL.stone, tex: TEX.stone }, { k: 'lantern', side: 'front', at: 'door' },
          { k: 'item', id: 'garden_bench', x: 2.6, z: 5.3 }] } };
    },
  },
  beach: {
    name: 'Beach House', category: 'home',
    spec(r) {
      const wall = WALL[any(r, ['mint', 'sky', 'butter', 'blush', 'white'])];
      return { plan: planHouse1(11, 8.4), style: {
        walls: [{ mat: 'siding', color: wall }], plinth: WALL.white, plinthH: 0.4,
        roof: { type: 'hip', pitch: 0.42, over: 0.6, color: ROOF[any(r, ['cream', 'teal', 'blue', 'terracotta'])], tex: TEX.shingle, caps: true },
        trim: TRIM.white, frame: TRIM.white, shutter: DOOR[any(r, ['blue', 'white', 'yellow'])],
        win: { style: 'casement', w: 1.2, h: 1.5, sill: 0.8, shutters: true, boxes: false }, door: { style: 'glazed', color: DOOR[any(r, ['blue', 'white', 'yellow'])] },
        extras: [{ k: 'veranda', depth: 1.8, rail: true, roof: true, white: true }, { k: 'lantern', side: 'front', at: 'door' },
          { k: 'item', id: 'parasol_set', x: 4.2, z: 6.6 }] } };
    },
  },
  multilevel: {
    name: 'Three-Storey Home', category: 'home',
    spec(r) {
      const wall = WALL[any(r, ['cream', 'white', 'sky', 'peach'])];
      return { plan: planHouse3(), style: {
        walls: [{ mat: 'brick', color: WALL.brick }, { mat: 'plaster', color: wall }, { mat: 'siding', color: WALL.wood }], plinth: WALL.stone, plinthH: 0.3,
        roof: { type: 'gable', axis: 'x', pitch: 0.52, color: ROOF[any(r, ['slate', 'charcoal', 'red'])], tex: TEX.roofTile }, trim: TRIM.white, frame: TRIM.white, shutter: TRIM.navy,
        win: { style: 'casement', w: 1.2, h: 1.6, sill: 0.85, shutters: false, boxes: true, boxFloors: [1] }, door: { style: 'glazed', color: DOOR[any(r, ['navy', 'green', 'red'])] },
        extras: [{ k: 'band', floor: 1 }, { k: 'band', floor: 2 }, { k: 'balcony', floor: 2, x: -3.2, w: 3.4, depth: 1.3, rail: 'iron', room: 'sun' }, { k: 'canopy', at: 'door', flat: true },
          { k: 'lantern', side: 'front', at: 'door' }, { k: 'chimney', x: 3.6, z: -2.2 }, { k: 'item', id: 'planter', x: 1.4, z: 5.0 }] } };
    },
  },
  // ------------------------------------------------ shops
  cafe: {
    name: 'Café', category: 'shop',
    spec(r, plot) {
      const wall = WALL[any(r, ['cream', 'butter', 'mint'])], aw = any(r, ['teal', 'coral', 'sage', 'navy']);
      return { plan: planShop2(12, 9.6, { back: 'ckitchen', shopName: 'Café' }), style: {
        walls: [{ mat: 'plaster', color: wall }, { mat: 'plaster', color: wall }], plinth: WALL.stone, plinthH: 0.35,
        roof: { type: 'gable', axis: 'x', pitch: 0.55, color: ROOF[any(r, ['terracotta', 'red', 'teal'])] }, trim: TRIM.white, frame: TRIM.white, shutter: DOOR.green,
        win: { style: 'casement', w: 1.1, h: 1.6, sill: 0.85, shutters: false, boxes: true }, door: { style: 'shop', color: METAL.black },
        shopfront: { color: TRIM[aw === 'teal' ? 'sage' : 'navy'], awning: [FABRIC[aw], FABRIC.cream] },
        extras: [{ k: 'sign' }, { k: 'hsign' }, { k: 'lantern', side: 'front', at: 'shop' }, { k: 'chimney', x: -4.2, z: -2.6 },
          { k: 'item', id: 'parasol_set', x: -3.6, z: 6.4 }, { k: 'item', id: 'parasol_set', x: 3.6, z: 6.4 }, { k: 'item', id: 'planter', x: -1.4, z: 5.3 }, { k: 'item', id: 'menu_board', x: 1.6, z: 5.3, ry: 0.4 }] } };
    },
  },
  bakery: {
    name: 'Bakery', category: 'shop',
    spec(r) {
      return { plan: planShop2(12, 9.6, { back: 'ckitchen', shopName: 'Bakery' }), style: {
        walls: [{ mat: 'brick', color: WALL.brick }, { mat: 'plaster', color: WALL.cream }], plinth: WALL.stone, plinthH: 0.35,
        roof: { type: 'gable', axis: 'x', pitch: 0.7, color: ROOF[any(r, ['brown', 'red', 'slate'])] }, trim: TRIM.cream, frame: TRIM.cream, shutter: DOOR.blue,
        win: { style: 'casement', w: 1.0, h: 1.45, sill: 0.9, shutters: true, boxes: true }, door: { style: 'shop', color: TRIM.dark },
        shopfront: { color: TRIM.dark, awning: [FABRIC.mustard, FABRIC.cream] },
        extras: [{ k: 'halftimber', floor: 1 }, { k: 'sign' }, { k: 'hsign' }, { k: 'chimney', x: -3.8, z: -2.4, w: 0.9 }, { k: 'item', id: 'garden_bench', x: -3.8, z: 5.6 }, { k: 'item', id: 'menu_board', x: 2.0, z: 5.3, ry: -0.3 }] } };
    },
  },
  restaurant: {
    name: 'Restaurant', category: 'shop',
    spec(r) {
      return { plan: planShop2(13.6, 10.4, { back: 'ckitchen', shopName: 'Dining Room' }), style: {
        walls: [{ mat: 'brick', color: WALL.brick }, { mat: 'brick', color: WALL.brick }], plinth: WALL.stone, plinthH: 0.4,
        roof: { type: 'hip', pitch: 0.5, over: 0.5, color: ROOF[any(r, ['slate', 'charcoal', 'teal'])], caps: true }, trim: TRIM.cream, frame: TRIM.dark, shutter: TRIM.dark,
        win: { style: 'arched', w: 1.1, h: 2.0, sill: 0.7, shutters: false, boxes: false, upper: { style: 'arched', h: 1.8, sill: 0.8, boxes: true } }, door: { style: 'double', color: DOOR.wood, w: 1.6 },
        shopfront: { color: TRIM.dark, awning: [FABRIC.navy, FABRIC.cream], noWindows: true },
        extras: [{ k: 'band', floor: 1 }, { k: 'cornice' }, { k: 'sign' }, { k: 'lantern', side: 'front', at: 'door', pair: true }, { k: 'chimney', x: 4.6, z: -3.0 },
          { k: 'item', id: 'planter', x: -1.6, z: 5.6 }, { k: 'item', id: 'planter', x: 1.6, z: 5.6 }, { k: 'item', id: 'menu_board', x: 3.2, z: 5.6, ry: -0.3 }] } };
    },
  },
  pizza: {
    name: 'Pizzeria', category: 'shop',
    spec(r) {
      return { plan: planShop2(12, 9.6, { back: 'ckitchen', shopName: 'Pizzeria' }), style: {
        walls: [{ mat: 'plaster', color: WALL.terracotta }, { mat: 'plaster', color: WALL.peach }], plinth: WALL.stone, plinthH: 0.4,
        roof: { type: 'flat', color: WALL.peach, para: 0.7 }, trim: TRIM.cream, frame: TRIM.white, shutter: DOOR.green,
        win: { style: 'arched', w: 1.0, h: 1.8, sill: 0.8, shutters: false, boxes: true }, door: { style: 'shop', color: DOOR.green },
        shopfront: { color: DOOR.green, awning: [FABRIC.terracotta, FABRIC.cream] },
        extras: [{ k: 'band', floor: 1 }, { k: 'sign' }, { k: 'hsign' }, { k: 'chimney', x: -4.0, z: -3.0, color: WALL.brick, tall: 1.6 },
          { k: 'item', id: 'parasol_set', x: -3.4, z: 6.4 }, { k: 'item', id: 'parasol_set', x: 3.4, z: 6.4 }] } };
    },
  },
  clothing: {
    name: 'Clothing Boutique', category: 'shop',
    spec(r) {
      const wall = WALL[any(r, ['blush', 'lilac', 'white'])];
      return { plan: planShop2(12, 9.6, { upper: 'stock', shopName: 'Boutique' }), style: {
        walls: [{ mat: 'plaster', color: wall }, { mat: 'plaster', color: wall }], plinth: WALL.stone, plinthH: 0.3,
        roof: { type: 'mansard', color: ROOF[any(r, ['slate', 'plum', 'charcoal'])], h1: 1.7 }, trim: TRIM.white, frame: TRIM.white, shutter: TRIM.rose,
        win: { style: 'sash', w: 1.0, h: 1.6, sill: 0.85, shutters: false, boxes: true }, door: { style: 'shop', color: TRIM.dark },
        shopfront: { color: TRIM.dark, awning: [FABRIC.rose, FABRIC.cream] },
        extras: [{ k: 'sign' }, { k: 'band', floor: 1 }, { k: 'cornice' }, { k: 'dormers', n: 2, side: 'front' }, { k: 'item', id: 'planter', x: -1.3, z: 5.3 }, { k: 'item', id: 'planter', x: 1.3, z: 5.3 }] } };
    },
  },
  grocery: {
    name: 'Grocer', category: 'shop',
    spec(r) {
      return { plan: planShop2(13.6, 10.4, { shopName: 'Market Hall' }), style: {
        walls: [{ mat: 'siding', color: WALL[any(r, ['sage', 'butter', 'wood'])] }, { mat: 'plaster', color: WALL.cream }], plinth: WALL.stone, plinthH: 0.35,
        roof: { type: 'gable', axis: 'x', pitch: 0.5, color: ROOF[any(r, ['green', 'red'])] }, trim: TRIM.white, frame: TRIM.white, shutter: DOOR.green,
        win: { style: 'casement', w: 1.1, h: 1.5, sill: 0.9, shutters: true, boxes: true }, door: { style: 'shop', color: DOOR.green },
        shopfront: { color: DOOR.green, awning: [FABRIC.sage, FABRIC.cream] },
        extras: [{ k: 'sign' }, { k: 'item', id: 'produce_stand', x: -4.4, z: 6.0 }, { k: 'item', id: 'produce_stand', x: 4.4, z: 6.0 }, { k: 'item', id: 'crate', x: -2.4, z: 5.8 },
          { k: 'item', id: 'crate', x: 2.4, z: 5.8, ry: 0.3 }] } };
    },
  },
  flowershop: {
    name: 'Flower Shop', category: 'shop',
    spec(r) {
      return { plan: planShop2(12, 9.6, { shopName: 'Flower Shop' }), style: {
        walls: [{ mat: 'plaster', color: WALL[any(r, ['mint', 'sage', 'white'])] }, { mat: 'plaster', color: WALL.cream }], plinth: WALL.stone, plinthH: 0.3,
        roof: { type: 'gable', axis: 'x', pitch: 0.6, color: ROOF[any(r, ['teal', 'green', 'terracotta'])] }, trim: TRIM.white, frame: TRIM.white, shutter: TRIM.sage,
        win: { style: 'casement', w: 1.0, h: 1.5, sill: 0.9, shutters: true, boxes: true }, door: { style: 'shop', color: TRIM.sage },
        shopfront: { color: TRIM.sage, awning: [FABRIC.mint, FABRIC.cream] },
        extras: [{ k: 'sign' }, { k: 'hsign' }, { k: 'item', id: 'flower_stand', x: -4.0, z: 5.9 }, { k: 'item', id: 'flower_stand', x: 4.0, z: 5.9 }, { k: 'item', id: 'planter', x: -1.5, z: 5.4 }, { k: 'item', id: 'planter', x: 1.5, z: 5.4 }] } };
    },
  },
  furniture: {
    name: 'Furniture Store', category: 'shop',
    spec(r) {
      return { plan: planShop2(13.6, 10.4, { upper: 'stock', shopName: 'Showroom' }), style: {
        walls: [{ mat: 'brick', color: WALL.brick }, { mat: 'brick', color: WALL.brick }], plinth: WALL.stone, plinthH: 0.3,
        roof: { type: 'flat', color: WALL.brick, wallTex: TEX.brick, para: 0.9 }, trim: TRIM.cream, frame: TRIM.dark, shutter: TRIM.dark,
        win: { style: 'casement', w: 1.3, h: 1.7, sill: 0.8, shutters: false, boxes: false }, door: { style: 'shop', color: TRIM.dark },
        shopfront: { color: TRIM.navy, awning: [FABRIC.mustard, FABRIC.navy] },
        extras: [{ k: 'sign' }, { k: 'cornice' }, { k: 'band', floor: 1 }, { k: 'item', id: 'garden_bench', x: -4.4, z: 5.9 }, { k: 'item', id: 'planter', x: 4.4, z: 5.7 }] } };
    },
  },
  convenience: {
    name: 'Corner Shop', category: 'shop',
    spec(r) {
      return { plan: planShop1(10, 8), style: {
        walls: [{ mat: 'plaster', color: WALL[any(r, ['white', 'sky', 'butter'])] }], plinth: WALL.slate, plinthH: 0.3,
        roof: { type: 'flat', color: WALL.white, para: 0.6 }, trim: TRIM.white, frame: TRIM.white, shutter: TRIM.navy,
        win: { style: 'casement', w: 1.1, h: 1.4, sill: 0.95, shutters: false, boxes: false }, door: { style: 'shop', color: TRIM.navy },
        shopfront: { color: TRIM[any(r, ['navy', 'sage', 'rose'])], awning: [FABRIC[any(r, ['sky', 'coral', 'mustard'])], FABRIC.cream] },
        extras: [{ k: 'sign' }, { k: 'item', id: 'crate', x: 3.6, z: 4.9 }, { k: 'item', id: 'planter', x: -3.6, z: 4.8 }] } };
    },
  },
  bookshop: {
    name: 'Bookshop', category: 'shop',
    spec(r) {
      const wall = WALL[any(r, ['sage', 'sky', 'cream'])];
      return { plan: planShop3(), style: {
        walls: [{ mat: 'plaster', color: wall }, { mat: 'plaster', color: wall }, { mat: 'plaster', color: wall }], plinth: WALL.stone, plinthH: 0.3,
        roof: { type: 'gable', axis: 'z', pitch: 0.78, over: 0.35, color: ROOF[any(r, ['slate', 'plum', 'blue'])] }, trim: TRIM.white, frame: TRIM.white, shutter: TRIM.navy,
        win: { style: 'sash', w: 1.0, h: 1.7, sill: 0.85, shutters: false, boxes: true }, door: { style: 'shop', color: TRIM.navy },
        shopfront: { color: TRIM.navy, awning: null },
        extras: [{ k: 'sign' }, { k: 'hsign' }, { k: 'band', floor: 1 }, { k: 'band', floor: 2 }, { k: 'lantern', side: 'front', at: 'shop' }, { k: 'item', id: 'garden_bench', x: 3.4, z: 5.4 }] } };
    },
  },
  salon: {
    name: 'Salon', category: 'shop',
    spec(r) {
      return { plan: planShop2(12, 9.6, { shopName: 'Salon' }), style: {
        walls: [{ mat: 'plaster', color: WALL[any(r, ['lilac', 'blush', 'peach'])] }, { mat: 'plaster', color: WALL.cream }], plinth: WALL.stone, plinthH: 0.3,
        roof: { type: 'hip', pitch: 0.5, color: ROOF[any(r, ['plum', 'slate', 'blue'])], caps: true }, trim: TRIM.white, frame: TRIM.white, shutter: TRIM.rose,
        win: { style: 'round', w: 1.1, h: 1.1, sill: 1.1, shutters: false, boxes: false, upper: { style: 'casement', w: 1.0, h: 1.5, sill: 0.9, boxes: true } }, door: { style: 'shop', color: TRIM.rose },
        shopfront: { color: TRIM.rose, awning: [FABRIC.lilac, FABRIC.cream] },
        extras: [{ k: 'sign' }, { k: 'hsign' }, { k: 'item', id: 'planter', x: -1.4, z: 5.3 }, { k: 'item', id: 'planter', x: 1.4, z: 5.3 }] } };
    },
  },
  community: {
    name: 'Town Hall', category: 'community',
    spec(r) {
      return { plan: planHall(), style: {
        walls: [{ mat: 'stone', color: WALL.stone }, { mat: 'plaster', color: WALL.cream }, { mat: 'plaster', color: WALL.cream }], plinth: shadeHex(WALL.stone, 0.92), plinthH: 0.5, base: 0.36,
        roof: { type: 'hip', pitch: 0.45, over: 0.5, color: ROOF.slate, caps: true }, trim: TRIM.white, frame: TRIM.white, shutter: TRIM.navy,
        win: { style: 'arched', w: 1.1, h: 2.1, sill: 0.8, shutters: false, boxes: false, upper: { style: 'sash', w: 1.1, h: 1.8, sill: 0.8, boxes: true } }, door: { style: 'double', color: DOOR.navy, w: 1.8 },
        extras: [{ k: 'band', floor: 1 }, { k: 'band', floor: 2 }, { k: 'cornice' }, { k: 'quoins', color: TRIM.cream }, { k: 'portico', w: 6.4, depth: 2.4 }, { k: 'tower' },
          { k: 'steps', wide: 5.6 }, { k: 'lantern', side: 'front', at: 'door', pair: true }, { k: 'item', id: 'planter', x: -4.4, z: 7.0 }, { k: 'item', id: 'planter', x: 4.4, z: 7.0 },
          { k: 'item', id: 'garden_bench', x: -6.0, z: 7.2 }, { k: 'item', id: 'garden_bench', x: 6.0, z: 7.2 }] } };
    },
  },
  greenhouse: {
    name: 'Greenhouse', category: 'community',
    spec(r) {
      return { plan: planGreenhouse(), style: {
        walls: [{ mat: 'glass', color: TRIM.white }], plinth: WALL.brick, plinthH: 0.55, base: 0.12,
        roof: { type: 'glass', pitch: 0.62 }, trim: TRIM.white, frame: TRIM.white, door: { style: 'glazed', color: TRIM.white },
        win: { style: 'casement', w: 1, h: 1, sill: 1 },
        extras: [{ k: 'item', id: 'planter', x: -2, z: 4.3 }, { k: 'item', id: 'planter', x: 2, z: 4.3 }, { k: 'item', id: 'potting_bench', x: 3.4, z: -4.4, ry: Math.PI }] } };
    },
  },
};

// the type name a plot uses (community plots marked small are the greenhouse)
export const typeOf = (plot) => (plot.type === 'community' && plot.small ? 'greenhouse' : plot.type);
// plot radii the footprints must fit within (world/terrain.js flattens this much ground)
export const FIT = { house: 12, shop: 13, big: 14, community: 17, greenhouse: 9 };

// ---------------------------------------------------------------- interiors: finishes per room kind
const WOODF = ['oak', 'walnut', 'ash', 'cherry'];
export const ROOM_FINISH = {
  hall: { floor: ['oak', 'walnut'], wall: ['cream', 'sage', 'white'] }, landing: { floor: ['oak', 'walnut'], wall: ['cream', 'white'] },
  living: { floor: WOODF, wall: ['cream', 'peach', 'sage', 'butter', 'sky'] }, kitchen: { floor: ['tileWhite', 'tileTerracotta'], wall: ['white', 'mint', 'butter'] },
  dining: { floor: ['oak', 'cherry'], wall: ['cream', 'blush', 'sage'] }, bedroom: { floor: ['carpetCream', 'carpetSage', 'carpetRose', 'ash'], wall: ['lilac', 'sky', 'blush', 'mint', 'cream'] },
  bathroom: { floor: ['tileBlue', 'tileWhite'], wall: ['white', 'sky', 'mint'] }, study: { floor: ['walnut', 'oak'], wall: ['sage', 'cream', 'butter'] },
  game: { floor: ['carpetSage', 'walnut'], wall: ['sky', 'lilac'] }, storage: { floor: ['stone'], wall: ['grey'] }, stair: { floor: ['oak'], wall: ['cream'] },
  shop: { floor: ['oak', 'ash', 'stone'], wall: ['cream', 'white', 'butter'] }, backroom: { floor: ['stone'], wall: ['grey', 'white'] }, ckitchen: { floor: ['tileWhite'], wall: ['white'] },
  office: { floor: ['walnut'], wall: ['cream', 'sage'] }, event: { floor: ['oak'], wall: ['cream'] }, meeting: { floor: ['carpetSage'], wall: ['cream'] },
  library: { floor: ['walnut'], wall: ['butter'] }, greenhouse: { floor: ['stone'], wall: ['white'] }, sunroom: { floor: ['ash'], wall: ['butter', 'mint'] },
};
// room light colour per kind (warm, except shop floors and kitchens which are a touch whiter)
export const ROOM_LIGHT = { kitchen: '#ffe2b8', ckitchen: '#fff0d8', shop: '#ffe8c4', bathroom: '#fff0dc' };

// ---------------------------------------------------------------- how rooms are furnished (Part 6.1)
// Each entry places one piece (build/furniture.js id) with a strategy:
//   wall (back to a wall; edge: 'long' | 'short' | 'far' (away from the entrance) | 'near' | 'any'; pos: 'centre' | 'corner')
//   facing <tag> (the opposite wall, facing it)   front <tag> (in front of it; gap)   beside <tag> (side: 1 | -1 | 2 both)
//   around <tag> (chairs round a table)   on <tag> (on its top)   above <tag> (on the wall above it)
//   centre (middle of the free floor)   corner (a free corner)   windows (one per window: curtains)   ceiling (pendant)
//   run (a kitchen run: list of ids along one wall, from a corner)   grid (n x m in the free middle area)
//   tag: a name later entries refer to   opt: true = skip quietly when it does not fit   each: apply to every item of the tag
// pick: [ids] chooses one by the plot's seed.
export const RECIPES = {
  hall: [{ id: 'rug_runner', at: 'centre', axis: 'long' }, { id: 'shoe_cabinet', at: 'wall', edge: 'any', tag: 'sc', opt: true }, { id: 'mirror_round', at: 'above', of: 'sc', opt: true },
    { id: 'coat_rack', at: 'corner', opt: true }, { id: 'plant_tall', at: 'corner', opt: true }, { id: 'painting', at: 'wall', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
  landing: [{ id: 'rug_runner', at: 'centre', axis: 'long', opt: true }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true, small: true }, { id: 'plant_fern', at: 'corner', opt: true },
    { id: 'painting', at: 'wall', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
  living: [{ id: 'rug_rect', at: 'centre', tag: 'rug' }, { pick: ['sofa_classic', 'sofa_modern'], at: 'wall', edge: 'long', pos: 'centre', tag: 'sofa', wantFacing: 'tvs' },
    { id: 'coffee_table', at: 'front', of: 'sofa', gap: 0.42, tag: 'ct' }, { id: 'tv_stand', at: 'facing', of: 'sofa', tag: 'tvs', opt: true }, { id: 'tv', at: 'on', of: 'tvs', opt: true },
    { id: 'side_table', at: 'beside', of: 'sofa', side: 1, tag: 'st', opt: true }, { id: 'table_lamp', at: 'on', of: 'st', opt: true }, { id: 'floor_lamp', at: 'beside', of: 'sofa', side: -1, opt: true },
    { id: 'armchair', at: 'corner', facing: 'ct', opt: true }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'plant_monstera', at: 'corner', opt: true },
    { id: 'painting', at: 'above', of: 'sofa', opt: true }, { id: 'book_stack', at: 'on', of: 'ct', opt: true }, { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling' }, { id: 'wall_clock', at: 'wall', opt: true }],
  sunroom: [{ id: 'rug_round', at: 'centre' }, { id: 'loveseat', at: 'wall', edge: 'long', tag: 'sofa' }, { id: 'coffee_table', at: 'front', of: 'sofa', gap: 0.4, tag: 'ct' },
    { id: 'rocking_chair', at: 'corner', facing: 'ct', opt: true }, { id: 'plant_monstera', at: 'corner', opt: true }, { id: 'plant_fern', at: 'corner', opt: true }, { id: 'vase_flowers', at: 'on', of: 'ct', opt: true },
    { id: 'floor_lamp', at: 'beside', of: 'sofa', side: 2, opt: true }, { id: 'painting', at: 'above', of: 'sofa', opt: true }, { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling' }],
  kitchen: [{ at: 'run', ids: ['fridge', 'counter', 'stove', 'counter', 'sink_counter', 'counter'], tag: 'run', edge: 'far' }, { id: 'wall_cabinet', at: 'above', of: 'run', each: true, only: ['counter', 'sink_counter'], opt: true },
    { id: 'table_round', at: 'centre', tag: 'kt', opt: true, minFree: 2.6 }, { id: 'chair_dining', at: 'around', of: 'kt', n: 2, opt: true }, { id: 'fruit_bowl', at: 'on', of: 'kt', opt: true },
    { id: 'coffee_machine', at: 'on', of: 'run', only: ['counter'], opt: true }, { id: 'curtain_cafe', at: 'windows' }, { id: 'plant_cactus', at: 'corner', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
  dining: [{ id: 'rug_rect', at: 'centre', opt: true }, { id: 'table_dining', at: 'centre', tag: 'dt' }, { id: 'chair_dining', at: 'around', of: 'dt', n: 6 }, { id: 'vase_flowers', at: 'on', of: 'dt', opt: true },
    { id: 'sideboard', at: 'wall', edge: 'any', tag: 'sb', opt: true }, { id: 'candles', at: 'on', of: 'sb', opt: true }, { id: 'painting', at: 'above', of: 'sb', opt: true }, { id: 'plant_fern', at: 'corner', opt: true },
    { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling', over: 'dt' }],
  bedroom: [{ pick: ['bed_double', 'bed_double', 'bed_canopy'], at: 'wall', edge: 'far', pos: 'centre', tag: 'bed', fallback: 'bed_single' }, { id: 'nightstand', at: 'beside', of: 'bed', side: 2, tag: 'ns', opt: true },
    { id: 'table_lamp', at: 'on', of: 'ns', each: true, opt: true }, { id: 'rug_rect', at: 'front', of: 'bed', gap: -1.2, opt: true, layer: 'rug' }, { pick: ['wardrobe', 'armoire'], at: 'wall', edge: 'any', opt: true },
    { id: 'dresser', at: 'wall', edge: 'any', tag: 'dr', opt: true }, { id: 'mirror_round', at: 'above', of: 'dr', opt: true }, { id: 'plant_fern', at: 'corner', opt: true },
    { id: 'painting', at: 'above', of: 'bed', opt: true }, { id: 'armchair', at: 'corner', opt: true }, { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling' }],
  bathroom: [{ id: 'bathtub', at: 'wall', edge: 'long', pos: 'corner', opt: true }, { id: 'toilet', at: 'wall', edge: 'any', pos: 'corner' }, { id: 'basin', at: 'wall', edge: 'any', tag: 'bs' },
    { id: 'mirror_round', at: 'above', of: 'bs', opt: true }, { id: 'towel_rack', at: 'wall', opt: true }, { id: 'washer', at: 'wall', edge: 'any', opt: true }, { id: 'rug_round', at: 'centre', opt: true, s: 0.6 },
    { id: 'plant_fern', at: 'corner', opt: true }, { id: 'ceiling_light', at: 'ceiling' }],
  study: [{ pick: ['desk_computer', 'desk_writing'], at: 'wall', edge: 'any', tag: 'desk', pos: 'centre' }, { id: 'office_chair', at: 'front', of: 'desk', gap: -0.25, opt: true },
    { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'armchair', at: 'corner', opt: true, tag: 'ac' }, { id: 'floor_lamp', at: 'corner', opt: true },
    { id: 'rug_round', at: 'centre', opt: true }, { id: 'plant_monstera', at: 'corner', opt: true }, { id: 'painting', at: 'above', of: 'desk', opt: true }, { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling' }],
  game: [{ id: 'pool_table', at: 'centre', tag: 'pt' }, { id: 'arcade', at: 'wall', edge: 'any', opt: true }, { id: 'arcade', at: 'wall', edge: 'any', opt: true }, { id: 'piano', at: 'wall', edge: 'any', opt: true },
    { id: 'sofa_modern', at: 'wall', edge: 'long', opt: true, tag: 'gs' }, { id: 'stool_bar', at: 'beside', of: 'gs', side: 2, opt: true }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'painting', at: 'wall', opt: true }, { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling', over: 'pt' }],
  storage: [{ id: 'cube_shelf', at: 'wall', edge: 'any' }, { id: 'cube_shelf', at: 'wall', edge: 'any', opt: true }, { id: 'crate', at: 'corner', opt: true }, { id: 'crate', at: 'corner', opt: true },
    { id: 'wardrobe', at: 'wall', edge: 'any', opt: true }, { id: 'ceiling_light', at: 'ceiling' }],
  backroom: [{ id: 'cube_shelf', at: 'wall', edge: 'any' }, { id: 'cube_shelf', at: 'wall', edge: 'any', opt: true }, { id: 'desk_writing', at: 'wall', edge: 'any', tag: 'd', opt: true }, { id: 'chair_dining', at: 'front', of: 'd', gap: -0.25, opt: true },
    { id: 'crate', at: 'corner', opt: true }, { id: 'crate', at: 'corner', opt: true }, { id: 'ceiling_light', at: 'ceiling' }],
  ckitchen: [{ at: 'run', ids: ['fridge', 'counter', 'stove', 'stove', 'counter', 'sink_counter', 'counter'], tag: 'run', edge: 'far' }, { id: 'wall_cabinet', at: 'above', of: 'run', each: true, only: ['counter', 'sink_counter'], opt: true },
    { id: 'pizza_oven', at: 'wall', edge: 'any', opt: true, onlyShop: ['pizza', 'bakery', 'restaurant'] }, { id: 'table_display', at: 'centre', tag: 'prep', opt: true }, { id: 'fruit_bowl', at: 'on', of: 'prep', opt: true },
    { id: 'cube_shelf', at: 'wall', edge: 'any', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
  office: [{ id: 'desk_writing', at: 'wall', edge: 'any', tag: 'desk' }, { id: 'office_chair', at: 'front', of: 'desk', gap: -0.25 }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true },
    { id: 'cube_shelf', at: 'wall', edge: 'any', opt: true }, { id: 'armchair', at: 'corner', opt: true }, { id: 'plant_tall', at: 'corner', opt: true }, { id: 'painting', at: 'wall', opt: true },
    { id: 'rug_rect', at: 'centre', opt: true }, { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling' }],
  event: [{ id: 'chair_dining', at: 'grid', cols: 4, rows: 4, gap: [0.55, 0.9], face: 'far' }, { id: 'table_display', at: 'wall', edge: 'far', opt: true, tag: 'lect' }, { id: 'vase_flowers', at: 'on', of: 'lect', opt: true },
    { id: 'piano', at: 'wall', edge: 'any', opt: true }, { id: 'notice_board', at: 'wall', opt: true }, { id: 'plant_tall', at: 'corner', opt: true }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling' }],
  meeting: [{ id: 'rug_rect', at: 'centre' }, { id: 'table_dining', at: 'centre', tag: 'mt', s: 1.3 }, { id: 'chair_dining', at: 'around', of: 'mt', n: 8 }, { id: 'sideboard', at: 'wall', edge: 'any', opt: true, tag: 'sb' },
    { id: 'vase_flowers', at: 'on', of: 'mt', opt: true }, { id: 'notice_board', at: 'wall', opt: true }, { id: 'painting', at: 'above', of: 'sb', opt: true }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling', over: 'mt' }],
  library: [{ id: 'bookshelf', at: 'wall', edge: 'any' }, { id: 'bookshelf', at: 'wall', edge: 'any' }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true },
    { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'rug_rect', at: 'centre' }, { id: 'table_dining', at: 'centre', tag: 'lt' }, { id: 'chair_dining', at: 'around', of: 'lt', n: 4 },
    { id: 'armchair', at: 'corner', opt: true }, { id: 'armchair', at: 'corner', opt: true }, { id: 'floor_lamp', at: 'corner', opt: true }, { id: 'book_stack', at: 'on', of: 'lt', opt: true }, { id: 'pendant_lamp', at: 'ceiling', over: 'lt' }],
  greenhouse: [{ id: 'potting_bench', at: 'wall', edge: 'any' }, { id: 'potting_bench', at: 'wall', edge: 'any', opt: true }, { id: 'potting_bench', at: 'wall', edge: 'any', opt: true },
    { id: 'planter', at: 'grid', cols: 3, rows: 1, gap: [1.0, 1.0] }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'table_display', at: 'centre', tag: 'gt', opt: true }, { id: 'vase_flowers', at: 'on', of: 'gt', opt: true }, { id: 'plant_tall', at: 'corner' }, { id: 'plant_monstera', at: 'corner', opt: true }, { id: 'plant_fern', at: 'corner', opt: true },
    { id: 'plant_cactus', at: 'corner', opt: true }, { id: 'garden_bench', at: 'wall', edge: 'any', opt: true }],
  stair: [],
  // shop floors, by building type (Part 6.5: shop interiors)
  shop_cafe: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'coffee_machine', at: 'on', of: 'counter', opt: true },
    { id: 'bakery_case', at: 'beside', of: 'counter', side: 2, opt: true }, { id: 'table_round', at: 'grid', cols: 3, rows: 2, tag: 'ct', gap: [1.4, 1.2] }, { id: 'chair_cafe', at: 'around', of: 'ct', each: true, n: 2 },
    { id: 'vase_flowers', at: 'on', of: 'ct', each: true, opt: true, small: true }, { id: 'plant_monstera', at: 'corner', opt: true }, { id: 'plant_tall', at: 'corner', opt: true }, { id: 'menu_board', at: 'wall', opt: true, wall: true },
    { id: 'painting', at: 'wall', opt: true }, { id: 'pendant_lamp', at: 'ceiling', over: 'ct', each: true }],
  shop_bakery: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'centre', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'bakery_case', at: 'beside', of: 'counter', side: 2, tag: 'bc', opt: true }, { id: 'bakery_case', at: 'wall', edge: 'any', opt: true },
    { id: 'display_shelf', at: 'wall', edge: 'any', opt: true, tag: 'ds' }, { id: 'display_shelf', at: 'wall', edge: 'any', opt: true }, { id: 'table_round', at: 'grid', cols: 2, rows: 1, tag: 'ct', gap: [1.6, 1.2] },
    { id: 'chair_cafe', at: 'around', of: 'ct', each: true, n: 2 }, { id: 'plant_fern', at: 'corner', opt: true }, { id: 'menu_board', at: 'wall', opt: true, wall: true }, { id: 'pendant_lamp', at: 'ceiling', over: 'ct', each: true }],
  shop_restaurant: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'table_dining', at: 'grid', cols: 3, rows: 2, tag: 'rt', s: 0.75, gap: [1.3, 1.25] },
    { id: 'chair_dining', at: 'around', of: 'rt', each: true, n: 4 }, { id: 'candles', at: 'on', of: 'rt', each: true, opt: true }, { id: 'sideboard', at: 'wall', edge: 'any', opt: true, tag: 'sb' }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'plant_tall', at: 'corner', opt: true }, { id: 'painting', at: 'above', of: 'sb', opt: true }, { id: 'painting', at: 'wall', opt: true }, { id: 'pendant_lamp', at: 'ceiling', over: 'rt', each: true }],
  shop_pizza: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'pizza_oven', at: 'beside', of: 'counter', side: 2, opt: true, tag: 'ov' }, { id: 'pizza_oven', at: 'wall', edge: 'any', opt: true, unless: 'ov' },
    { id: 'table_dining', at: 'grid', cols: 3, rows: 2, tag: 'rt', s: 0.7, gap: [1.3, 1.2] }, { id: 'chair_cafe', at: 'around', of: 'rt', each: true, n: 4 }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'menu_board', at: 'wall', opt: true, wall: true }, { id: 'painting', at: 'wall', opt: true }, { id: 'pendant_lamp', at: 'ceiling', over: 'rt', each: true }],
  shop_clothing: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'clothes_rack', at: 'wall', edge: 'any', opt: true },
    { id: 'clothes_rack', at: 'wall', edge: 'any', opt: true }, { id: 'clothes_rack', at: 'grid', cols: 2, rows: 1, gap: [1.6, 1.5] }, { id: 'mirror_floor', at: 'wall', edge: 'any', opt: true }, { id: 'mirror_floor', at: 'wall', edge: 'any', opt: true },
    { id: 'table_display', at: 'centre', tag: 'td', opt: true }, { id: 'book_stack', at: 'on', of: 'td', opt: true }, { id: 'armchair', at: 'corner', opt: true }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'rug_round', at: 'centre', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
  shop_grocery: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'fridge_case', at: 'wall', edge: 'any', opt: true },
    { id: 'display_shelf', at: 'wall', edge: 'any', opt: true }, { id: 'display_shelf', at: 'wall', edge: 'any', opt: true }, { id: 'produce_stand', at: 'grid', cols: 3, rows: 2, gap: [1.2, 1.4] },
    { id: 'crate', at: 'corner', opt: true }, { id: 'plant_fern', at: 'corner', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
  shop_flowershop: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'flower_stand', at: 'wall', edge: 'any', opt: true },
    { id: 'flower_stand', at: 'wall', edge: 'any', opt: true }, { id: 'flower_stand', at: 'grid', cols: 3, rows: 1, gap: [1.2, 1.4] }, { id: 'plant_tall', at: 'corner', opt: true }, { id: 'plant_monstera', at: 'corner', opt: true },
    { id: 'plant_fern', at: 'corner', opt: true }, { id: 'potting_bench', at: 'wall', edge: 'any', opt: true }, { id: 'vase_flowers', at: 'on', of: 'counter', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
  shop_furniture: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'sofa_classic', at: 'wall', edge: 'any', tag: 'sf' },
    { id: 'coffee_table', at: 'front', of: 'sf', gap: 0.42 }, { id: 'armchair', at: 'corner', opt: true }, { id: 'bed_double', at: 'wall', edge: 'any', opt: true, tag: 'bd' }, { id: 'nightstand', at: 'beside', of: 'bd', side: 1, opt: true },
    { id: 'table_dining', at: 'centre', tag: 'dt', opt: true }, { id: 'chair_dining', at: 'around', of: 'dt', n: 4, opt: true }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'floor_lamp', at: 'corner', opt: true },
    { id: 'dresser', at: 'wall', edge: 'any', opt: true }, { id: 'rocking_chair', at: 'corner', opt: true }, { id: 'rug_round', at: 'centre', opt: true }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'pendant_lamp', at: 'ceiling' }],
  shop_convenience: [{ id: 'shop_counter', at: 'wall', edge: 'near', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'fridge_case', at: 'wall', edge: 'far', opt: true },
    { id: 'fridge_case', at: 'wall', edge: 'far', opt: true }, { id: 'display_shelf', at: 'grid', cols: 2, rows: 1, gap: [1.4, 1.3], rotate: true }, { id: 'display_shelf', at: 'wall', edge: 'any', opt: true },
    { id: 'crate', at: 'corner', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
  shop_bookshop: [{ id: 'shop_counter', at: 'wall', edge: 'any', pos: 'corner', tag: 'counter', s: 0.8 }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'bookshelf', at: 'wall', edge: 'any' },
    { id: 'bookshelf', at: 'wall', edge: 'any' }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true },
    { id: 'table_display', at: 'centre', tag: 'td' }, { id: 'book_stack', at: 'on', of: 'td' }, { id: 'armchair', at: 'corner', opt: true }, { id: 'rug_round', at: 'centre', opt: true }, { id: 'plant_tall', at: 'corner', opt: true },
    { id: 'pendant_lamp', at: 'ceiling' }],
  shop_bookshop_reading: [{ id: 'rug_rect', at: 'centre' }, { id: 'bookshelf', at: 'wall', edge: 'any' }, { id: 'bookshelf', at: 'wall', edge: 'any' }, { id: 'bookshelf', at: 'wall', edge: 'any', opt: true },
    { id: 'bookshelf', at: 'wall', edge: 'any', opt: true }, { id: 'sofa_classic', at: 'wall', edge: 'long', opt: true, tag: 'sf' }, { id: 'coffee_table', at: 'front', of: 'sf', gap: 0.42, opt: true, tag: 'ct' },
    { id: 'book_stack', at: 'on', of: 'ct', opt: true }, { id: 'armchair', at: 'corner', opt: true }, { id: 'armchair', at: 'corner', opt: true }, { id: 'floor_lamp', at: 'corner', opt: true }, { id: 'plant_monstera', at: 'corner', opt: true },
    { id: 'curtain_long', at: 'windows' }, { id: 'pendant_lamp', at: 'ceiling' }],
  shop_salon: [{ id: 'shop_counter', at: 'wall', edge: 'near', pos: 'corner', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'vanity', at: 'wall', edge: 'far', tag: 'v1' },
    { id: 'salon_chair', at: 'front', of: 'v1', gap: 0.2 }, { id: 'vanity', at: 'wall', edge: 'far', tag: 'v2', opt: true }, { id: 'salon_chair', at: 'front', of: 'v2', gap: 0.2, opt: true },
    { id: 'vanity', at: 'wall', edge: 'any', tag: 'v3', opt: true }, { id: 'salon_chair', at: 'front', of: 'v3', gap: 0.2, opt: true }, { id: 'loveseat', at: 'wall', edge: 'any', opt: true, tag: 'ls' },
    { id: 'side_table', at: 'beside', of: 'ls', side: 1, opt: true }, { id: 'plant_tall', at: 'corner', opt: true }, { id: 'plant_monstera', at: 'corner', opt: true }, { id: 'rug_round', at: 'centre', opt: true },
    { id: 'pendant_lamp', at: 'ceiling' }],
  shop_community: [{ id: 'shop_counter', at: 'wall', edge: 'far', pos: 'centre', tag: 'counter' }, { id: 'cash_register', at: 'on', of: 'counter' }, { id: 'garden_bench', at: 'wall', edge: 'any', opt: true },
    { id: 'notice_board', at: 'wall', opt: true }, { id: 'plant_tall', at: 'corner', opt: true }, { id: 'plant_tall', at: 'corner', opt: true }, { id: 'pendant_lamp', at: 'ceiling' }],
};
// which recipe a room uses
export function recipeFor(room, type) {
  if (room.kind === 'shop') {
    if (type === 'bookshop' && room.id !== 'shop') return RECIPES.shop_bookshop_reading;
    return RECIPES['shop_' + type] || RECIPES.shop_convenience;
  }
  return RECIPES[room.kind] || [];
}
// what the shop sells (the shop interaction's `shop` value) per building type
export const SHOP_OF = { cafe: 'cafe', bakery: 'bakery', restaurant: 'restaurant', pizza: 'pizza', clothing: 'clothing', grocery: 'grocery', flowershop: 'flowers',
  furniture: 'furniture', convenience: 'general', bookshop: 'books', salon: 'salon', community: 'townhall' };
