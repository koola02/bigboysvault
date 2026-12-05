// MEADOWLIGHT — the icon set (Tutorial Part 12.3). One consistent family of inline SVG icons drawn on a 24 x 24 grid:
// rounded stroke lines (2 px at 24 px, round caps and joins), a 2 px safe margin, simple shapes that read at 18 px.
//
//   icon('coin')                     -> '<svg ...>' string (stroke = currentColor: the icon takes the text colour)
//   iconEl('map', { size: 28 })      -> an SVGElement ready to append
//   itemIcon('fish', '#4fb5cf')      -> a filled item glyph: body tinted with the item's palette colour, outline and
//                                       details in a darker shade of the same colour (so every item is recognisable by
//                                       shape first and colour second)
//   ICONS / ITEM_GLYPHS              -> the raw tables (names are the keys)
//
// Every item glyph key from game/items.js GLYPHS has a drawing here (checked by hasGlyph / the dev page's icon sheet).
import { INK, UI, CREAM, shadeHex, mixHex } from '../core/palette.js';

const S = (inner) => inner;   // readability marker: every entry is SVG inner markup on the 24 grid

// ---------------------------------------------------------------- interface icons (stroke only)
export const ICONS = {
  menu: S('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
  back: S('<path d="M15 5l-7 7 7 7"/>'),
  chevR: S('<path d="M9 5l7 7-7 7"/>'),
  chevL: S('<path d="M15 5l-7 7 7 7"/>'),
  chevD: S('<path d="M5 9l7 7 7-7"/>'),
  chevU: S('<path d="M5 15l7-7 7 7"/>'),
  plus: S('<path d="M12 5v14M5 12h14"/>'),
  minus: S('<path d="M5 12h14"/>'),
  check: S('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  coin: S('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5.2"/><path d="M12 9.6v4.8"/>'),
  star: S('<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>'),
  sparkle: S('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.5 6.5l2.2 2.2M15.3 15.3l2.2 2.2M17.5 6.5l-2.2 2.2M8.7 15.3l-2.2 2.2"/>'),
  clock: S('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>'),
  cloud: S('<path d="M7.5 18.5h9.5a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.2A3.4 3.4 0 0 0 7.5 18.5z"/>'),
  rain: S('<path d="M7.5 14.5h9.5a3.6 3.6 0 0 0 .4-7.2 5.2 5.2 0 0 0-10.1 1.1 3.1 3.1 0 0 0 .2 6.1z"/><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/>'),
  moon: S('<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>'),
  pin: S('<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
  map: S('<path d="M3.5 6.5l5-2 7 2.5 5-2v13l-5 2-7-2.5-5 2z"/><path d="M8.5 4.5v13M15.5 7v13"/>'),
  compass: S('<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>'),
  gift: S('<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3.5 9h17M12 9v11M12 9c-1-3-5-4.5-5.5-2S9.5 9 12 9zM12 9c1-3 5-4.5 5.5-2S14.5 9 12 9z"/>'),
  heart: S('<path d="M12 19.5s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7.5 2.5c0 5.4-7.5 10-7.5 10z"/>'),
  user: S('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>'),
  friends: S('<circle cx="9" cy="9" r="3.2"/><path d="M3 19.5c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2"/><path d="M15.5 6a3 3 0 0 1 0 6M17.5 14.6c2 .7 3.2 2.3 3.5 4.9"/>'),
  bag: S('<path d="M5.5 9.5h13l-1 10.5h-11z"/><path d="M9 9.5V7a3 3 0 0 1 6 0v2.5"/>'),
  backpack: S('<rect x="5.5" y="7" width="13" height="13.5" rx="4"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7M8.5 14h7v4h-7z"/>'),
  shirt: S('<path d="M9 4l3 2.5L15 4l5 3-2 4-2-1v10H8V10l-2 1-2-4z"/>'),
  sofa: S('<path d="M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11"/><path d="M3.5 13a2 2 0 0 1 4 0v1.5h9V13a2 2 0 0 1 4 0v4.5h-17zM6 17.5v2M18 17.5v2"/>'),
  hammer: S('<path d="M13 8l-8.5 8.5a1.6 1.6 0 0 0 2.3 2.3L15.2 10.2"/><path d="M11.5 6.5l3-3 6 6-3 3z"/>'),
  scroll: S('<path d="M7 4.5h10.5a2 2 0 0 1 2 2V8h-4"/><path d="M15.5 6.5v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V16h9.5v1.5a2 2 0 0 0 2 2"/><path d="M7 4.5a2 2 0 0 0-2 2V16M8.5 9h4M8.5 12h4"/>'),
  quest: S('<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 4V2.8h6V4M8.5 10l1.8 1.8 3.2-3.3M8.5 16h7"/>'),
  gear: S('<circle cx="12" cy="12" r="3"/><path d="M12 2.8l1.6 2.3 2.7-.6.8 2.7 2.6 1-.6 2.7 1.8 2.1-1.8 2.1.6 2.7-2.6 1-.8 2.7-2.7-.6L12 21.2l-1.6-2.3-2.7.6-.8-2.7-2.6-1 .6-2.7L3.1 12l1.8-2.1-.6-2.7 2.6-1 .8-2.7 2.7.6z"/>'),
  gamepad: S('<path d="M7 8h10a4 4 0 0 1 3.9 4.8l-.8 4a2.3 2.3 0 0 1-4 1L14.5 16h-5l-1.6 1.8a2.3 2.3 0 0 1-4-1l-.8-4A4 4 0 0 1 7 8z"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="15.5" cy="11" r=".6"/><circle cx="17" cy="13" r=".6"/>'),
  home: S('<path d="M4 11l8-6.5 8 6.5"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>'),
  door: S('<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M4 21h16"/><circle cx="14.8" cy="12.5" r=".9"/>'),
  doorOpen: S('<path d="M4 21h16M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M6 3.3l6 2.4V21"/><circle cx="10.3" cy="13" r=".8"/>'),
  chat: S('<path d="M5 5.5h14A1.5 1.5 0 0 1 20.5 7v8.5A1.5 1.5 0 0 1 19 17h-8l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"/><path d="M8 10h8M8 13h5"/>'),
  shop: S('<path d="M4 9.5l1.5-5h13l1.5 5"/><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 12.5V20h13v-7.5M10 20v-4.5h4V20"/>'),
  pot: S('<path d="M4.5 10h15v5.5a4.5 4.5 0 0 1-4.5 4.5H9a4.5 4.5 0 0 1-4.5-4.5z"/><path d="M2.5 10h2M19.5 10h2M9 6.5c0-1.3 1-1.3 1-2.6M13 6.5c0-1.3 1-1.3 1-2.6"/>'),
  sprout: S('<path d="M12 20v-8"/><path d="M12 12c0-3.5-2.5-5.5-6.5-5.5 0 3.5 2.5 5.5 6.5 5.5zM12 14c0-3.5 2.5-5.5 6.5-5.5 0 3.5-2.5 5.5-6.5 5.5z"/><path d="M7 20h10"/>'),
  water: S('<path d="M12 3.5s-5.5 6.2-5.5 10.2a5.5 5.5 0 0 0 11 0C17.5 9.7 12 3.5 12 3.5z"/><path d="M9.5 14.5a2.6 2.6 0 0 0 2.5 2.5"/>'),
  can: S('<path d="M6 10h9v8.5a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 6 18.5z"/><path d="M15 12.5l5-4.5M6 12.5H4.5A1.5 1.5 0 0 1 3 11V9.5M8 10a2.5 2.5 0 0 1 5 0"/><path d="M19 6.5l1.8.3M20.3 4.5l.9 1.4"/>'),
  harvest: S('<path d="M4 11h16l-1.8 8.2a1.5 1.5 0 0 1-1.5 1.3H7.3a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M8 11l2.5-6M16 11l-2.5-6M5 15h14"/>'),
  fish: S('<path d="M3.5 12c2.5-4 6-5.5 9.5-5.5 3 0 5.5 2 7 5.5-1.5 3.5-4 5.5-7 5.5-3.5 0-7-1.5-9.5-5.5z"/><path d="M3.5 12L2 8.5M3.5 12L2 15.5"/><circle cx="16" cy="11" r=".9"/>'),
  rod: S('<path d="M4 20L17 4"/><path d="M17 4c2 3 2.5 7 2.5 10"/><path d="M19.5 14v2.5a1.5 1.5 0 0 1-3 0"/><path d="M6.5 17l1.5 1.2"/>'),
  book: S('<path d="M12 6.5C10 5 7.5 4.5 4 4.5v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2z"/><path d="M12 6.5v13"/>'),
  hand: S('<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V5a1.5 1.5 0 0 1 3 0v6M14 11V6.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 6.5-6 6.5-2.6 0-4.2-1.4-5.4-3.5L4.4 14a1.6 1.6 0 0 1 2.7-1.7L8 13.5"/>'),
  pickup: S('<path d="M12 3.5v8M8.5 8.5L12 12l3.5-3.5"/><path d="M4 15.5h4l1.5 2h5l1.5-2h4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>'),
  search: S('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>'),
  brush: S('<path d="M19.5 4.5l-8 8"/><path d="M11.5 12.5c-2.5-.8-5 .7-5 3.2 0 1.6-.8 2.8-2 3.3 3.5 1.3 8 .5 8.2-3.4.1-1.2-.2-2.3-1.2-3.1z"/>'),
  paint: S('<path d="M5 4.5h11a1.5 1.5 0 0 1 1.5 1.5v2A1.5 1.5 0 0 1 16 9.5H5A1.5 1.5 0 0 1 3.5 8V6A1.5 1.5 0 0 1 5 4.5z"/><path d="M17.5 7h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H12v3"/><rect x="10.5" y="15" width="3" height="5.5" rx="1"/>'),
  palette: S('<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.4 0 2-.9 1.6-2-.5-1.3.2-2.5 1.6-2.5h1.8a3.5 3.5 0 0 0 3.5-3.5c0-5-3.8-9-8.5-9z"/><circle cx="7.5" cy="11.5" r="1"/><circle cx="10" cy="7.5" r="1"/><circle cx="14.5" cy="7.5" r="1"/>'),
  bed: S('<path d="M3 18.5V6M3 14h18v4.5M21 14v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="1.8"/>'),
  sleep: S('<path d="M18.5 14.5A7.5 7.5 0 0 1 9.5 5.5a7.5 7.5 0 1 0 9 9z"/><path d="M14 4h4l-4 4.5h4"/>'),
  eat: S('<path d="M7 3.5v6.5a2 2 0 0 0 2 2v8.5M9 3.5v5M11 3.5v6.5a2 2 0 0 1-2 2"/><path d="M17 20.5v-17c-2 1-3.5 4-3.5 7.5 0 1.5.8 2.5 2 2.5h1.5"/>'),
  swim: S('<path d="M3 16c1.5 0 1.5 1.3 3 1.3S7.5 16 9 16s1.5 1.3 3 1.3S13.5 16 15 16s1.5 1.3 3 1.3S19.5 16 21 16"/><path d="M3 20c1.5 0 1.5 1 3 1s1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1"/><circle cx="16" cy="6.5" r="2"/><path d="M5.5 13.5L10 9l3 2.5 2.5-1.5"/>'),
  sit: S('<path d="M7 3.5v9h10.5M7 12.5v8M17.5 12.5v8M7 16.5h10.5"/><path d="M10 9h7.5"/>'),
  read: S('<path d="M12 6.5C10 5 7.5 4.5 4 4.5v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2z"/><path d="M12 6.5v13M6.5 8.5h3M6.5 11.5h3M14.5 8.5h3"/>'),
  use: S('<circle cx="12" cy="12" r="8.5"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>'),
  inspect: S('<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5M10.5 8v5M8 10.5h5"/>'),
  decorate: S('<path d="M12 3.5l1.8 4.6 4.7 1.8-4.7 1.8L12 16.3l-1.8-4.6-4.7-1.8 4.7-1.8z"/><path d="M18 15l.9 2.1 2.1.9-2.1.9L18 21l-.9-2.1-2.1-.9 2.1-.9z"/>'),
  music: S('<path d="M9 18V5.5l10.5-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17" cy="16" r="2.5"/>'),
  computer: S('<rect x="3.5" y="4.5" width="17" height="11.5" rx="1.8"/><path d="M9 20h6M12 16v4"/>'),
  jump: S('<path d="M12 15V4.5M7 9.5l5-5 5 5"/><path d="M5 19.5h14"/>'),
  walk: S('<circle cx="12.5" cy="4.6" r="1.9"/><path d="M12 8.5l-1.3 5.5 2.3 2.5.8 4.5M10.7 14l-1.7 6.5M12 8.5l3 2.8 2-.3M12 8.5l-3.2 1.7-.8 3"/>'),
  jog: S('<circle cx="14" cy="4.6" r="1.9"/><path d="M12.8 8.5L11 13.5l3 2-.5 5M11 13.5l-2.5 2.5-3 .5M12.8 8.5l2.7 3 2.8-.5M12.8 8.5L9 9.5l-1.5 3"/>'),
  run: S('<circle cx="15.5" cy="4.3" r="1.9"/><path d="M14 8.3l-2.8 5 3.8 2-.8 5.2M11.2 13.3l-3 3.2-3.7-.3M14 8.3l2.8 3.4 3.2-.6M14 8.3l-4.3.7-2 3"/><path d="M2.5 8h3.5M2 11.5h2.5"/>'),
  lock: S('<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2.5"/>'),
  info: S('<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2"/>'),
  trophy: S('<path d="M8 4.5h8V10a4 4 0 0 1-8 0z"/><path d="M8 6H4.5v1.5A3 3 0 0 0 8 10.5M16 6h3.5v1.5a3 3 0 0 1-3.5 3M12 14v3.5M8.5 20.5h7l-.8-3h-5.4z"/>'),
  medal: S('<circle cx="12" cy="15" r="5"/><path d="M9 10.5L6.5 3.5h3.5l2 4.5M15 10.5l2.5-7H14l-2 4.5"/><path d="M12 12.8l.7 1.4 1.5.2-1.1 1 .3 1.5-1.4-.7-1.4.7.3-1.5-1.1-1 1.5-.2z"/>'),
  dice: S('<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="8.5" cy="8.5" r=".9"/><circle cx="15.5" cy="8.5" r=".9"/><circle cx="12" cy="12" r=".9"/><circle cx="8.5" cy="15.5" r=".9"/><circle cx="15.5" cy="15.5" r=".9"/>'),
  camera: S('<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.5-2.5h5.4L16.2 7h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/>'),
  volume: S('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>'),
  gauge: S('<path d="M4.2 16.5a8.5 8.5 0 1 1 15.6 0"/><path d="M12 14l4-5"/><circle cx="12" cy="14.5" r="1.3"/>'),
  save: S('<path d="M5.5 4h10.5l3.5 3.5v11A1.5 1.5 0 0 1 18 20H6a1.5 1.5 0 0 1-1.5-1.5v-13A1.5 1.5 0 0 1 5.5 4z"/><path d="M8 4v4.5h7V4M8 20v-6h8v6"/>'),
  eye: S('<path d="M2.5 12c2.5-4.5 5.8-6.5 9.5-6.5s7 2 9.5 6.5c-2.5 4.5-5.8 6.5-9.5 6.5S5 16.5 2.5 12z"/><circle cx="12" cy="12" r="3"/>'),
  bolt: S('<path d="M13 3L5.5 13.5H12L11 21l7.5-10.5H12z"/>'),
  smile: S('<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4.2 4.2 0 0 0 7 0"/><circle cx="9" cy="10" r=".6"/><circle cx="15" cy="10" r=".6"/>'),
  rotate: S('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4v4.5H15"/>'),
  rotateL: S('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4v4.5H9"/>'),
  undo: S('<path d="M9 14.5L4.5 10 9 5.5"/><path d="M4.5 10h10a5 5 0 0 1 0 10H11"/>'),
  redo: S('<path d="M15 14.5l4.5-4.5L15 5.5"/><path d="M19.5 10h-10a5 5 0 0 0 0 10H13"/>'),
  reset: S('<path d="M4.5 12a7.5 7.5 0 1 0 2.5-5.6L4.5 9"/><path d="M4.5 4.5V9H9"/>'),
  trash: S('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>'),
  box: S('<path d="M3.5 8L12 4l8.5 4v8.5L12 20.5l-8.5-4z"/><path d="M3.5 8L12 12l8.5-4M12 12v8.5"/>'),
  move: S('<path d="M12 3.5v17M3.5 12h17M12 3.5l-2.5 2.5M12 3.5l2.5 2.5M12 20.5l-2.5-2.5M12 20.5l2.5-2.5M3.5 12L6 9.5M3.5 12L6 14.5M20.5 12L18 9.5M20.5 12L18 14.5"/>'),
  scaleUp: S('<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>'),
  scaleDown: S('<path d="M20 4l-6 6M14 5v5h5M4 20l6-6M10 19v-5H5"/>'),
  layers: S('<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5"/>'),
  grid: S('<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>'),
  sort: S('<path d="M7 4.5v15M3.5 16L7 19.5l3.5-3.5M17 19.5v-15M13.5 8L17 4.5 20.5 8"/>'),
  sell: S('<circle cx="9.5" cy="12" r="6"/><path d="M9.5 9.5v5"/><path d="M16 8.5h5M18.5 6l2.5 2.5-2.5 2.5"/>'),
  buy: S('<path d="M3 4.5h2.5l2.2 10.5h10.3l2-7.5H6.6"/><circle cx="9" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/>'),
  tree: S('<path d="M12 21v-5"/><path d="M12 3.5c-3.6 0-6 2.6-6 5.6 0 .8.2 1.5.5 2.2A3.6 3.6 0 0 0 8.7 17h6.6a3.6 3.6 0 0 0 2.2-5.7c.3-.7.5-1.4.5-2.2 0-3-2.4-5.6-6-5.6z"/>'),
  leaf: S('<path d="M5 19c0-8 5-13.5 14.5-14.5C19 14 13.5 19 5 19z"/><path d="M5 19L14 10"/>'),
  person: S('<circle cx="12" cy="6" r="2.8"/><path d="M8 21v-6.5L6.5 13l1-4.5h9l1 4.5-1.5 1.5V21M12 14.5V21"/>'),
  face: S('<circle cx="12" cy="12" r="8.5"/><circle cx="9" cy="11" r=".8"/><circle cx="15" cy="11" r=".8"/><path d="M10 15.5a3 3 0 0 0 4 0"/><path d="M5.5 8.5c2-2.5 5-3.2 8-2.3"/>'),
  hair: S('<path d="M5 18c-1.5-7 1.5-13.5 7-13.5S20.5 11 19 18"/><path d="M8.5 9.5c2 .5 5-.5 7.5-3M7 18c.5-3 .5-6 1.5-8.5M17 18c-.5-3-1-6-1.5-8.5"/>'),
  body: S('<circle cx="12" cy="4.8" r="2.3"/><path d="M8 9.5c1-1.5 7-1.5 8 0l1 6h-2.2L14 21h-4l-.8-5.5H7z"/>'),
  text: S('<path d="M5 6.5V5h14v1.5M12 5v14M9.5 19h5"/>'),
  swap: S('<path d="M4.5 8.5h14M15 5l3.5 3.5L15 12M19.5 15.5h-14M9 12l-3.5 3.5L9 19"/>'),
  fence: S('<path d="M5 20V7l1.5-2L8 7v13M11 20V7l1.5-2L14 7v13M17 20V7l1.5-2L20 7v13M3.5 10h18M3.5 16h18"/>'),
  window: S('<rect x="4.5" y="3.5" width="15" height="17" rx="2"/><path d="M12 3.5v17M4.5 12h15"/>'),
  roof: S('<path d="M2.5 12.5L12 4.5l9.5 8"/><path d="M5.5 10.5V20h13v-9.5"/><path d="M16 7V4h2.5v5"/>'),
  wall: S('<rect x="3.5" y="5" width="17" height="14" rx="1.5"/><path d="M3.5 9.7h17M3.5 14.3h17M9 5v4.7M15 5v4.7M6 9.7v4.6M12 9.7v4.6M18 9.7v4.6M9 14.3V19M15 14.3V19"/>'),
  floor: S('<path d="M2.5 16.5L9 7h6l6.5 9.5z"/><path d="M12 7v9.5M6 11.8h12M5.5 16.5L10.5 7M18.5 16.5L13.5 7"/>'),
  achievement: S('<circle cx="12" cy="9.5" r="6"/><path d="M8.5 14.5L7 21l5-2.5 5 2.5-1.5-6.5"/><path d="M12 6.8l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z"/>'),
  calendar: S('<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>'),
  energy: S('<rect x="3.5" y="7.5" width="15" height="9" rx="2"/><path d="M20.5 10.5v3M7 10.5v3M10.5 10.5v3"/>'),
};

// ---------------------------------------------------------------- item glyphs (filled body + darker outline/details)
// class "b" = body (filled with the item colour), "l" = a lighter accent (filled with a light tint), "d" = line details
export const ITEM_GLYPHS = {
  seed: '<path class="b" d="M12 3.5c4.5 3.8 6 9.5 0 17-6-7.5-4.5-13.2 0-17z"/><path class="d" d="M12 7.5v9.5"/>',
  sprout: '<path class="l" d="M4.5 20.5c1-3 4-4.5 7.5-4.5s6.5 1.5 7.5 4.5z"/><path class="d" d="M12 16V9.5"/><path class="b" d="M12 10.5C12 7 9.5 5 5.5 5c0 3.5 2.5 5.5 6.5 5.5zM12 9.5c0-3.5 2.5-5.5 6.5-5.5 0 3.5-2.5 5.5-6.5 5.5z"/>',
  root: '<path class="b" d="M8 8.5h8c0 4.5-2 9-4 12.5-2-3.5-4-8-4-12.5z"/><path class="d" d="M9.5 12h2M10.5 15.5h2.5M12 8.5c-1.5-2-1.5-4-3.5-5M12 8.5c0-2 .5-4 0-5.5M12 8.5c1.5-2 2.5-3.5 4-4.5"/>',
  fruit: '<path class="b" d="M12 7.5c-1.5-1-5.5-1.5-7 1.5-2 4 .5 11.5 4.5 11.5 1 0 1.6-.5 2.5-.5s1.5.5 2.5.5c4 0 6.5-7.5 4.5-11.5-1.5-3-5.5-2.5-7-1.5z"/><path class="d" d="M12 7.5c0-2 .5-3 1.5-4"/><path class="l" d="M13 5.5c1.5-1.5 3.5-1.8 5-1.2-.8 1.6-2.8 2.4-5 1.2z"/>',
  leafy: '<path class="b" d="M12 20.5c-4.7 0-8-3-8-7.2C4 8.5 7.5 4.5 12 4.5s8 4 8 8.8c0 4.2-3.3 7.2-8 7.2z"/><path class="d" d="M12 20.5V10M12 14l-4-3.5M12 16.5l3.5-3.5M8 17c-2-1.5-2.5-3.5-2-5.5M16.5 7.5c1.5 1.5 2 3 2 5"/>',
  gourd: '<path class="b" d="M12 7.5c-2-1-4.5-1-6.5.5-3 2.5-2.5 9 .5 11.2 1.8 1.3 4 1 6 .3 2 .7 4.2 1 6-.3 3-2.2 3.5-8.7.5-11.2-2-1.5-4.5-1.5-6.5-.5z"/><path class="d" d="M12 7.5v12.5M8.5 8c-1.5 3-1.5 8 0 11.5M15.5 8c1.5 3 1.5 8 0 11.5M12 7.5c0-1.5.5-3 2-4"/>',
  grain: '<path class="b" d="M12 3.5c2.6 0 3.8 3.5 3.8 8S14.6 20 12 20s-3.8-4-3.8-8.5S9.4 3.5 12 3.5z"/><path class="l" d="M12 20.5c-3.5-1-6-5-6-10 2.5 1.5 4.5 5 6 10zM12 20.5c3.5-1 6-5 6-10-2.5 1.5-4.5 5-6 10z"/><path class="d" d="M10.5 7.5h3M10 10.5h4M10 13.5h4"/>',
  berry: '<path class="b" d="M5.5 9.5C7 7.5 17 7.5 18.5 9.5c1.5 2.5-2.5 10.5-6.5 11-4-.5-8-8.5-6.5-11z"/><path class="l" d="M12 8.5L9 5.5l-3 2 3 1.5zM12 8.5l3-3 3 2-3 1.5zM12 8.5l-.5-4.5h1z"/><path class="d" d="M9.5 12v.4M14.5 12v.4M12 14.5v.4M10 17v.4M14 17v.4"/>',
  flower: '<path class="d" d="M12 14v7"/><path class="l" d="M12 18.5c1.2-2.2 3.6-2.8 5.5-2.2-.9 2-3.3 2.9-5.5 2.2z"/><circle class="b" cx="12" cy="5.8" r="3.4"/><circle class="b" cx="16" cy="8.7" r="3.4"/><circle class="b" cx="14.5" cy="13.4" r="3.4"/><circle class="b" cx="9.5" cy="13.4" r="3.4"/><circle class="b" cx="8" cy="8.7" r="3.4"/><circle class="l" cx="12" cy="10" r="2.7"/>',
  fish: '<path class="b" d="M3.5 12c2.5-4 6-5.5 9.5-5.5 3 0 5.5 2 7 5.5-1.5 3.5-4 5.5-7 5.5-3.5 0-7-1.5-9.5-5.5z"/><path class="b" d="M5.5 12L2 8v8z"/><path class="d" d="M12 7.5c-1 3-1 6 0 9"/><circle class="e" cx="16.3" cy="11" r="1"/>',
  shell: '<path class="b" d="M12 20.5L4 11.5C4 7 7.5 4 12 4s8 3 8 7.5z"/><path class="d" d="M12 20.5V4.5M12 20.5L7.5 5.5M12 20.5l4.5-15M12 20.5L4.3 9.5M12 20.5l7.7-11"/>',
  leaf: '<path class="b" d="M5 19c0-8 5-13.5 14.5-14.5C19 14 13.5 19 5 19z"/><path class="d" d="M5 19L15 9M9.5 14.5h3.5M12 12V9"/>',
  mushroom: '<path class="b" d="M3.5 12c0-4.7 3.8-8 8.5-8s8.5 3.3 8.5 8c0 .8-.5 1.2-1.2 1.2H4.7c-.7 0-1.2-.4-1.2-1.2z"/><path class="l" d="M9.5 13.2h5l.7 5.5c.2 1.2-.8 1.8-3.2 1.8s-3.4-.6-3.2-1.8z"/><circle class="e2" cx="9" cy="8" r="1.1"/><circle class="e2" cx="14.5" cy="7.5" r=".9"/>',
  nut: '<path class="b" d="M6 10.5h12c0 5.5-3 9.5-6 10-3-.5-6-4.5-6-10z"/><path class="l" d="M5 10.5c0-3.5 3-5.5 7-5.5s7 2 7 5.5z"/><path class="d" d="M12 5V3"/>',
  egg: '<path class="b" d="M12 3.5c3.7 0 6.5 5.5 6.5 10a6.5 6.5 0 0 1-13 0c0-4.5 2.8-10 6.5-10z"/><path class="d" d="M8.5 12.5c0-2 .8-3.8 2-5"/>',
  bottle: '<path class="b" d="M9.5 8.5V6h5v2.5c2 1 3 2.5 3 4.5v6a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-6c0-2 1-3.5 3-4.5z"/><path class="l" d="M10 3h4v3h-4z"/><path class="d" d="M8.5 14h7"/>',
  jar: '<path class="b" d="M6.5 8.5h11v10a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z"/><path class="l" d="M7.5 4.5h9a1 1 0 0 1 1 1v3h-11v-3a1 1 0 0 1 1-1z"/><path class="d" d="M9 12.5h6v4H9z"/>',
  cheese: '<path class="b" d="M3.5 15l13-8.5 4 3.5v8.5h-17z"/><path class="l" d="M3.5 15h17v3.5h-17z"/><path class="d" d="M3.5 15h17"/><circle class="e" cx="9" cy="17" r="1"/><circle class="e" cx="15.5" cy="12" r="1.1"/>',
  bread: '<path class="b" d="M4 13.5C4 9 7.5 6.5 12 6.5s8 2.5 8 7v3.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17z"/><path class="d" d="M8 10l1.5 2.5M11.5 9l1.5 2.5M15 10l1.5 2.5"/>',
  bowl: '<path class="b" d="M3.5 11.5h17a8.5 8.5 0 0 1-17 0z"/><path class="d" d="M9 20h6M9 8.5c0-1.5 1-1.5 1-3M13 8.5c0-1.5 1-1.5 1-3"/>',
  plate: '<ellipse class="l" cx="12" cy="16" rx="9" ry="3.5"/><path class="b" d="M6.5 15c0-4 2.5-7 5.5-7s5.5 3 5.5 7z"/><path class="d" d="M12 8V6.5"/>',
  cake: '<path class="b" d="M4.5 12h15v8.5h-15z"/><path class="l" d="M4.5 12c0-1.5 1.5-3 7.5-3s7.5 1.5 7.5 3v2c-1.2 1-2.5 1-3.7 0-1.2 1-2.6 1-3.8 0-1.2 1-2.6 1-3.8 0-1.2 1-2.5 1-3.7 0z"/><circle class="e2" cx="12" cy="6.5" r="1.8"/><path class="d" d="M4.5 17h15"/>',
  cup: '<path class="b" d="M5 9.5h11v7a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z"/><path class="d" d="M16 11.5h1.5a2.3 2.3 0 0 1 0 4.6H16M8.5 6.5c0-1.3 1-1.3 1-2.6M12 6.5c0-1.3 1-1.3 1-2.6"/>',
  can: '<path class="b" d="M5.5 10h9.5v8.5a1.5 1.5 0 0 1-1.5 1.5H7a1.5 1.5 0 0 1-1.5-1.5z"/><path class="d" d="M15 12.5l5-4.5M5.5 12.5H4A1.5 1.5 0 0 1 2.5 11V9.5M7.5 10a2.8 2.8 0 0 1 5.5 0"/><path class="l" d="M18.5 6.5l3 2.5-1.5 1.5-2.8-2.2z"/>',
  hoe: '<path class="d" d="M20 3.5L9.5 14"/><path class="b" d="M6 11.5l6.5 6.5-2.5 2.5L3.5 14z"/>',
  rod: '<path class="d" d="M4 20L17 4M17 4c2 3 2.5 7 2.5 10M19.5 14v2.5a1.5 1.5 0 0 1-3 0"/><circle class="b" cx="7.5" cy="16" r="2.2"/>',
  basket: '<path class="b" d="M3.5 11h17l-1.8 8.2a1.5 1.5 0 0 1-1.5 1.3H6.8a1.5 1.5 0 0 1-1.5-1.3z"/><path class="d" d="M7 11a5 6 0 0 1 10 0M4.5 15h15M9 11l.8 9.5M15 11l-.8 9.5"/>',
  book: '<path class="b" d="M5 4.5h11.5a2 2 0 0 1 2 2V20h-12A1.5 1.5 0 0 1 5 18.5z"/><path class="l" d="M5 17.5h13.5V20H6.5A1.25 1.25 0 0 1 5 18.75z"/><path class="d" d="M8.5 8.5h6.5M8.5 11.5h4.5"/>',
  gift: '<path class="b" d="M4.5 10h15v9.5a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5z"/><path class="l" d="M3.5 7.5h17V11h-17zM10.8 7.5h2.4V21h-2.4z"/><path class="d" d="M12 7.5c-1-3-5-4.5-5.5-2.5S9.5 7.5 12 7.5zM12 7.5c1-3 5-4.5 5.5-2.5S14.5 7.5 12 7.5z"/>',
  gem: '<path class="b" d="M7 4.5h10l3.5 5L12 20.5 3.5 9.5z"/><path class="d" d="M3.5 9.5h17M9.5 4.5L8 9.5l4 11 4-11-1.5-5"/>',
  feather: '<path class="b" d="M19.5 4.5c-7.5 0-13 5-13 12.5l2.5-.5c6 0 10.5-5.5 10.5-12z"/><path class="d" d="M4.5 20.5l11-11M10 13.5h3.5M12.5 11V8"/>',
  cone: '<path class="b" d="M12 3.5c4 2 6 6.5 6 10.5 0 4-2.5 6.5-6 6.5S6 18 6 14c0-4 2-8.5 6-10.5z"/><path class="d" d="M7 11c3 1.5 7 1.5 10 0M6.3 15c3.5 1.8 7.9 1.8 11.4 0M9 7.5c2 1 4 1 6 0M9.5 11.8L12 20M14.5 11.8L12 20"/>',
  stone: '<path class="b" d="M4 15c0-4.5 3.5-8 8.5-8 4.5 0 7.5 3 7.5 6.5 0 4-3.5 6-8.5 6S4 18.5 4 15z"/><path class="d" d="M8 12.5c1.5-1.5 3.5-2 5.5-1.5"/>',
  star: '<path class="b" d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  chair: '<path class="b" d="M7 3.5h10a1 1 0 0 1 1 1v7H6v-7a1 1 0 0 1 1-1z"/><path class="l" d="M4.5 11.5h15v3.5h-15z"/><path class="d" d="M6 15v5.5M18 15v5.5M9 7h6"/>',
  shirt: '<path class="b" d="M9 4l3 2.5L15 4l5 3-2 4-2-1v10H8V10l-2 1-2-4z"/><path class="d" d="M10 4.8c.5 1.2 1.2 1.7 2 1.7s1.5-.5 2-1.7"/>',
  hat: '<ellipse class="l" cx="12" cy="16" rx="9.5" ry="3"/><path class="b" d="M7 15.5c0-5 2-8 5-8s5 3 5 8c-3 .8-7 .8-10 0z"/><path class="d" d="M7.3 13.5c3 .8 6.4.8 9.4 0"/>',
  shoe: '<path class="b" d="M3.5 9h5l2 3c3 .2 8 1.5 9.5 4.5v2.5h-16.5z"/><path class="l" d="M3.5 17h16.5v2H3.5z"/><path class="d" d="M10.5 12l-2 2M13 12.5l-1.5 2"/>',
  bag: '<path class="b" d="M5.5 8.5h13l-1 11.5h-11z"/><path class="d" d="M9 8.5V7a3 3 0 0 1 6 0v1.5M8.5 12.5h7"/>',
  scroll: '<path class="b" d="M6.5 5.5h11v12a2 2 0 0 1-2 2h-9"/><path class="l" d="M4.5 7.5a2 2 0 0 1 2-2 2 2 0 0 1 2 2v12a2 2 0 0 1-2-2zM15.5 17.5h4v.5a1.5 1.5 0 0 1-1.5 1.5h-4.5"/><path class="d" d="M10.5 9h4.5M10.5 12h4.5M10.5 15h3"/>',
  sack: '<path class="b" d="M9 7.5h6c3 2 5 5.5 5 8.5 0 3-2.5 4.5-8 4.5s-8-1.5-8-4.5c0-3 2-6.5 5-8.5z"/><path class="l" d="M8.5 4h7l-1.5 3.5h-4z"/><path class="d" d="M8.5 7.5h7"/>',
  candle: '<path class="b" d="M8 10h8v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1z"/><path class="l" d="M12 3c1.6 1.8 2 3 2 4a2 2 0 0 1-4 0c0-1 .4-2.2 2-4z"/><path class="d" d="M12 9V10M8 13.5c1.5.8 2.5-.3 3.5.5"/>',
};

// ---------------------------------------------------------------- builders
const SVG_NS = 'http://www.w3.org/2000/svg';
const LIGHT = (c) => mixHex(c, CREAM, 0.55);
export function icon(name, { size = null, cls = '' } = {}) {
  const inner = ICONS[name] || ICONS.info;
  const sz = size ? ` width="${size}" height="${size}"` : '';
  return `<svg class="ml-ico ${cls}" viewBox="0 0 24 24"${sz} fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
export function iconEl(name, opts) { const t = document.createElement('template'); t.innerHTML = icon(name, opts); return t.content.firstChild; }
export const hasIcon = (name) => !!ICONS[name];
export const hasGlyph = (g) => !!ITEM_GLYPHS[g];

// an item glyph: body tinted with the item's colour; outline/details a cool darker shade of the same colour (never
// black); a soft light tint for secondary parts; very light colours (cream, white) get a deeper outline so they read
export function itemIcon(glyph, color = UI.accent, { size = null, cls = '' } = {}) {
  const inner = ITEM_GLYPHS[glyph] || ITEM_GLYPHS.star;
  const c = /^#[0-9a-f]{6}$/i.test(color || '') ? color : UI.accent;
  const lum = lumaOf(c);
  const line = lum > 0.82 ? mixHex(shadeHex(c, 0.5), INK, 0.35) : mixHex(shadeHex(c, 0.55), INK, 0.25);
  const light = LIGHT(c), eye = INK, dot = mixHex(c, CREAM, 0.8);
  const sz = size ? ` width="${size}" height="${size}"` : '';
  // the .b/.l/.d/.e classes are styled inline so the glyph renders the same anywhere (canvas images, other pages)
  const styled = inner
    .replace(/class="b"/g, `fill="${c}" stroke="${line}"`)
    .replace(/class="l"/g, `fill="${light}" stroke="${line}"`)
    .replace(/class="d"/g, `fill="none" stroke="${line}"`)
    .replace(/class="e2"/g, `fill="${dot}" stroke="none"`)
    .replace(/class="e"/g, `fill="${eye}" stroke="none"`);
  return `<svg class="ml-glyph ${cls}" viewBox="0 0 24 24"${sz} stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${styled}</svg>`;
}
export function itemIconEl(glyph, color, opts) { const t = document.createElement('template'); t.innerHTML = itemIcon(glyph, color, opts); return t.content.firstChild; }
function lumaOf(hex) { const n = parseInt(hex.slice(1), 16); return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; }

// context action -> icon (the HUD's action bar uses this when an action gives no icon of its own)
export const ACTION_ICONS = {
  sit: 'sit', open: 'doorOpen', close: 'door', talk: 'chat', shop: 'shop', cook: 'pot', plant: 'sprout', water: 'can',
  harvest: 'harvest', fish: 'rod', read: 'read', use: 'use', pickup: 'pickup', 'pick up': 'pickup', inspect: 'inspect',
  decorate: 'decorate', sleep: 'sleep', eat: 'eat', swim: 'swim', 'swim out': 'swim', enter: 'doorOpen', leave: 'door',
  play: 'music', computer: 'computer', gift: 'gift', build: 'hammer', forage: 'leaf', stand: 'person', wardrobe: 'shirt',
  garden: 'sprout', wash: 'water', stop: 'close', swimming: 'swim', 'stand up': 'person',
};
export function actionIcon(idOrLabel) {
  const k = String(idOrLabel || '').toLowerCase();
  return ACTION_ICONS[k] || ACTION_ICONS[k.split(/[\s:_-]/)[0]] || (ICONS[k] ? k : 'hand');
}
// weather id -> icon
export const weatherIcon = (w, night = false) => (w === 'rain' ? 'rain' : w === 'cloudy' ? 'cloud' : night ? 'moon' : 'sun');
