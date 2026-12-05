// MEADOWLIGHT — the interface colour tokens (Tutorial Part 12.2). Every colour the interface uses, derived from the
// palette (core/palette.js UI and the named palettes) with mixHex / shadeHex. ui/index.js writes them into CSS custom
// properties at start-up; ui.css carries the same values as fallbacks for the boot screen (before any script runs),
// generated from this table, so the palette stays the only source of colour.
import { UI as PAL, FLOWER, WALL, CLOTH, FABRIC, GROUND, CREAM, INK, SKY_KEYS, WATER, GRASS, FOLIAGE, FLOOR, mixHex, shadeHex } from '../core/palette.js';

export function uiTokens() {
  const day = SKY_KEYS.find((k) => k.h === 9) || SKY_KEYS[3];
  const t = {
    '--ml-panel': PAL.panel, '--ml-panel2': mixHex(PAL.panel, PAL.panelEdge, 0.35), '--ml-panel3': mixHex(PAL.panel, PAL.panelEdge, 0.75),
    '--ml-edge': PAL.panelEdge, '--ml-edge2': mixHex(PAL.panelEdge, FLOOR.oak, 0.3), '--ml-card': PAL.panel,
    '--ml-text': PAL.text, '--ml-soft': PAL.textSoft, '--ml-ink': INK, '--ml-cream': CREAM,
    '--ml-good': PAL.good, '--ml-warn': PAL.warn, '--ml-bad': PAL.bad, '--ml-coin': PAL.coin, '--ml-star': PAL.star, '--ml-shadow': PAL.shadow, '--ml-shadow2': PAL.shadow.replace(/[\d.]+\)$/, '.10)'),
    '--ml-heart': FLOWER.rose[1], '--ml-heart-d': shadeHex(FLOWER.rose[1], 0.84),
    '--ml-coin-d': shadeHex(PAL.coin, 0.82), '--ml-coin-l': mixHex(PAL.coin, PAL.panel, 0.7), '--ml-coin-t': shadeHex(PAL.coin, 0.6), '--ml-star-d': shadeHex(PAL.star, 0.86),
    '--ml-danger': mixHex(PAL.bad, PAL.panel, 0.62), '--ml-danger-d': mixHex(PAL.bad, PAL.panel, 0.4),
    '--ml-wx-sun': shadeHex(FLOWER.sunflower[0], 0.92), '--ml-wx-cloud': WALL.slate, '--ml-wx-rain': CLOTH.denim, '--ml-wx-moon': shadeHex(FABRIC.lilac, 0.82),
    '--ml-bed': mixHex(GROUND.soil, GROUND.path, 0.5), '--ml-soil': GROUND.soil, '--ml-soil-wet': shadeHex(GROUND.soil, 0.78), '--ml-soil-off': mixHex(GROUND.soil, CREAM, 0.3),
    '--ml-sky': mixHex(day.zen, day.hor, 0.5), '--ml-sky-l': mixHex(day.hor, CREAM, 0.4),
    '--ml-water': mixHex(WATER.shallow, WATER.lake, 0.25), '--ml-water-l': mixHex(WATER.shallow, CREAM, 0.72), '--ml-sea': mixHex(WATER.sea, WATER.shallow, 0.4),
    '--ml-meadow-l': mixHex(GRASS.spring, CREAM, 0.5), '--ml-hill': GRASS.spring, '--ml-hill2': GRASS.meadow, '--ml-xp2': FOLIAGE.jacaranda[0],
    '--ml-pin-people': FLOWER.tulip[3],
  };
  for (const [k, v] of [['good', PAL.good], ['warn', PAL.warn], ['bad', PAL.bad]]) { t[`--ml-${k}-l`] = mixHex(v, PAL.panel, 0.72); t[`--ml-${k}-t`] = shadeHex(v, 0.55); }
  for (const [k, v] of [['accent', PAL.accent], ['accent2', PAL.accent2], ['accent3', PAL.accent3]]) {
    t[`--ml-${k}`] = v; t[`--ml-${k}-d`] = shadeHex(v, 0.86); t[`--ml-${k}-l`] = mixHex(v, PAL.panel, 0.76); t[`--ml-${k}-t`] = shadeHex(v, 0.6);
  }
  return t;
}
export function applyTokens(el = document.documentElement) { for (const [k, v] of Object.entries(uiTokens())) el.style.setProperty(k, v); }
