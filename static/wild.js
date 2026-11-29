// Wild Adventures (the owner, 21 Nov 2026): a small Pokémon-style RPG in Vault Arcade. Unofficial fan project, free to play.
// This draws the world (static/wild-map.js), moves the trainer, and shows battles and menus. Everything worth something
// (who appears, every battle turn, catches, experience, coins, items, badges) is decided and saved by the server
// (src/wild.rs), so the game follows a trainer to any device and can't be changed from the browser.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const ROOT = $('#wa'), CAN = $('#waWorld'), LAYER = $('#waLayer');
  // Music and sound (release 15a, static/wild-audio.js); silent where the browser can't play sound.
  const snd = window.WAAUDIO || { place() {}, battle() {}, endBattle() {}, jingle() {}, move() {}, hit() {}, cry() {}, ui() {}, status() {}, stat() {}, note() {}, settings: null };
  const SIGNED = ROOT.dataset.signed === 'true';
  const SITE_NAME = ROOT.dataset.name || '';
  const API = '/arcade/wild-adventures';
  // The Pokémon pictures come from our own site now (release 13a): fetched once from PokeAPI's collection by the
  // server, then kept by every device for a year.
  const SPR = '/arcade/wild-adventures/sprites';
  // Moving pictures: the Black and White ones up to No. 649, the Showdown ones after (the plain picture if one is missing).
  // The newest Megas (No. 10300 on) have no moving pictures yet.
  const spr = (id, o = {}) => { const n = parseInt(String(id).replace('female/', ''), 10); return (o.anim && !(n >= 10300 && n < 20000) && n < 30000 /* release 26a: costume pictures are still */
    ? (n <= 649 ? `${SPR}/versions/generation-v/black-white/animated/${o.back ? 'back/' : ''}${o.shiny ? 'shiny/' : ''}${id}.gif`
      : `${SPR}/other/showdown/${o.back ? 'back/' : ''}${o.shiny ? 'shiny/' : ''}${id}.gif`)
    : `${SPR}/${o.back ? 'back/' : ''}${o.shiny ? 'shiny/' : ''}${id}.png`); };
  // A picture that isn't there steps down (release 13b): moving to still, female or form to its kind's. Screens that
  // handle the first step themselves go first; this waits a moment and only acts if nothing else did.
  document.addEventListener('error', (ev) => {
    const img = ev.target;
    if (!(img instanceof HTMLImageElement) || !img.src.includes('/wild-adventures/sprites/')) return;
    const was = img.src;
    setTimeout(() => {
      if (img.src !== was) return;
      let next = was;
      if (/\.gif$/.test(was)) next = was.replace(/\/versions\/generation-v\/black-white\/animated\/|\/other\/showdown\//, '/').replace(/\.gif$/, '.png');
      else if (was.includes('/female/')) next = was.replace('/female/', '/');
      else if (/\/\d+-[a-z0-9-]+\.png$/.test(was)) next = was.replace(/-[a-z0-9-]+\.png$/, '.png');
      if (next !== was) img.src = next;
    }, 30);
  }, true);
  // ♂ or ♀ after a Pokémon's name (release 13b).
  const gsym = (p) => (p && (p.gender === 'm' || p.gender === 'f') ? h('span', { class: `wa-g ${p.gender}`, title: p.gender === 'm' ? 'Male' : 'Female' }, p.gender === 'm' ? '♂' : '♀') : null);
  // The shiny mark (the owner, 21 Nov 2026: it "looks like just a dot"): a gold sparkle, with the word unless `icon`.
  const SPARKLE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 1.5l1.9 6.1 6.1 1.9-6.1 1.9L10 17.5l-1.9-6.1-6.1-1.9 6.1-1.9z"/><path d="M19 13l.9 2.6 2.6.9-2.6.9L19 20l-.9-2.6-2.6-.9 2.6-.9z"/></svg>';
  const shinyMark = (icon) => { const s = document.createElement('span'); s.className = `wa-shiny${icon ? ' icon' : ''}`; s.title = 'Shiny'; s.innerHTML = SPARKLE + (icon ? '' : '<b>Shiny</b>'); return s; };
  const TYPE_C = { normal: '#9fa19f', fire: '#e8622c', water: '#3b8fe5', electric: '#e5b900', grass: '#3fa129', ice: '#3fc7d9', fighting: '#ff8000', poison: '#9141cb', ground: '#915121', flying: '#81b9ef', psychic: '#ef4179', bug: '#91a119', rock: '#afa981', ghost: '#704170', dragon: '#5060e1', dark: '#624d4e', steel: '#60a1b8', fairy: '#ef70ef' };
  // The owner's rarities (21 Nov 2026, second table).
  // Release 33f (the owner: "Add colorful icons as well ... add the pokemon typings (you can add just the icons of the
  // typings)"): a type as a small coloured circle with its sign (`TYPE_GLYPH`, the Poké Tools' signs).
  const typeIcon = (t) => h('i', { class: 'wa-ti', style: `--tc:${TYPE_C[t] || '#888'}`, title: title(t), 'aria-label': title(t), html: `<svg viewBox="0 0 48 48" aria-hidden="true">${(typeof TYPE_GLYPH !== 'undefined' && TYPE_GLYPH[t]) || ''}</svg>` });
  const typeIcons = (types) => h('span', { class: 'wa-types' }, ...(types || []).map(typeIcon));
  const RARITY = { common: ['Common', '#c9cbd8'], uncommon: ['Uncommon', '#7ee2a8'], rare: ['Rare', '#6cb8ff'], very_rare: ['Very Rare', '#c08bff'], ultra_rare: ['Ultra Rare', '#ffd166'], legendary: ['Epic', '#ff9f43'], shiny_legendary: ['Celestial', '#ff7ab6'], divine: ['Divine', '#fff3a0'], special: ['Epic', '#ff9f43'] }; // (release 33a: no Special rarity; an old encounter's shows Epic)
  // Release 33a (the owner's seven rarities): the Pokémon's, commonest first (Ultra Rare stays for items).
  const MON_RARITIES = ['common', 'uncommon', 'rare', 'very_rare', 'legendary', 'shiny_legendary', 'divine'];
  const rarityChip = (tier, item) => { const [n0, c] = RARITY[tier] || RARITY.common; const n = n0; return h('span', { class: 'wa-rchip', style: `--rc:${c}` }, n); };
  const STATUS = { par: 'PAR', brn: 'BRN', psn: 'PSN', tox: 'TOX', slp: 'SLP', frz: 'FRZ' };
  const STATUS_NAME = { par: 'Paralyzed', brn: 'Burned', psn: 'Poisoned', tox: 'Badly Poisoned', slp: 'Asleep', frz: 'Frozen' };
  const STATUS_C = { par: '#f2d14b', brn: '#ff7a3c', psn: '#b86ad8', tox: '#9b3fd0', slp: '#b6bfcf', frz: '#8fdcff' };
  const CLS = { physical: 'Physical', special: 'Special', status: 'Status' };
  const WEATHER = { rain: 'Rain', sun: 'Harsh Sunlight', sand: 'Sandstorm', hail: 'Hail' };
  const TERRAIN = { electric: 'Electric Terrain', grassy: 'Grassy Terrain', misty: 'Misty Terrain', psychic: 'Psychic Terrain' };
  // Shows the field's terrain, Trick Room, and each side's screens and traps (the battle view's `field`).
  function showField(fieldEl, f, meHud, foeHud) {
    if (!f) return;
    fieldEl.dataset.terrain = f.terrain || ''; fieldEl.dataset.tr = f.trick_room ? '1' : '';
    let chip = fieldEl.querySelector('.wb-ter');
    if (!chip) { chip = h('span', { class: 'wb-ter', hidden: true }); fieldEl.append(chip); }
    const words = [TERRAIN[f.terrain], f.trick_room ? 'Trick Room' : ''].filter(Boolean);
    chip.hidden = !words.length; chip.textContent = words.join(' · ');
    meHud.side(f.me); foeHud.side(f.foe);
  }
  const BALL_C = { 'poke-ball': '#e33', 'great-ball': '#3b7be5', 'ultra-ball': '#2a2a2a', 'master-ball': '#7b3fb5', 'quick-ball': '#2f8fd8', 'timer-ball': '#d8d8d8', 'dusk-ball': '#2f7a3a', 'net-ball': '#2aa7a0', 'dive-ball': '#3a5fd0', 'nest-ball': '#8fbf3a', 'repeat-ball': '#e8a12a', 'level-ball': '#c8a52a', 'heal-ball': '#ef7fb0', 'friend-ball': '#58b84a', 'luxury-ball': '#1c1c1c', 'beast-ball': '#3d6fd6' };
  const BALLS = ['poke-ball', 'great-ball', 'ultra-ball', 'quick-ball', 'timer-ball', 'dusk-ball', 'net-ball', 'dive-ball', 'nest-ball', 'repeat-ball', 'level-ball', 'heal-ball', 'friend-ball', 'luxury-ball', 'beast-ball', 'master-ball'];
  const title = (s) => String(s || '').replace(/(^|[\s-])(\w)/g, (m, a, b) => a + b.toUpperCase());

  let D = null;           // the game's data (Pokémon, moves, types, regions)
  let S = null;           // the trainer's save, as the server last said
  let META = { badges: [], items: [] };
  const MAPS = window.WAMap.build();
  window.WAMaps = MAPS;   // (release 40: for the map check, tests/browser/oldart.mjs)

  // ---------------------------------------------------------------- small helpers
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v;
      else if (k === 'ref') setTimeout(() => v(e), 0); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(what, body) {
    const opts = body === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    let r;
    // Release 18j: a request the server couldn't take just then (busy, or the connection blinked) is tried once more.
    for (let tries = 0; ; tries++) {
      try { r = await fetch(`${API}/${what}`, opts); } catch (_) { if (tries < 1) { await sleep(400); continue; } throw new Error('No connection. Please try again.'); }
      if (r.status >= 500 && tries < 1) { await sleep(400); continue; }
      break;
    }
    let j = {}; try { j = await r.json(); } catch (_) { /* nothing to read */ }
    if (!r.ok) throw new Error(j.error || 'That didn’t go through. Try again in a moment.');
    // The newest save wins: an older answer arriving late doesn't undo a newer one.
    if (j.save && S && (j.save.slot || 0) !== (S.slot || 0)) { /* release 26d: an answer about the character played before a switch */ }
    else if (j.save && !(S && S.rev != null && j.save.rev != null && j.save.rev < S.rev)) { S = j.save; if (S.train) clockSkew = S.train.now - Date.now() / 1000; syncStoryPeople(); }
    else if (j.rev != null && S) S.rev = Math.max(S.rev || 0, j.rev);
    return j;
  }
  // Release 18j: an error on this device is reported (the message, where in the code, what the game was doing).
  let oopsLeft = 5;
  function reportOops(msg, at) {
    if (oopsLeft-- <= 0 || !SIGNED) return;
    try { fetch(`${API}/oops`, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ msg: String(msg || '').slice(0, 300), at: String(at || '').slice(0, 600), mode: typeof mode === 'string' ? mode : '', map: (typeof P === 'object' && P && P.map) || '' }) }); } catch (_) { /* nothing more to do */ }
  }
  addEventListener('error', (e) => reportOops(e.message, e.error && e.error.stack ? e.error.stack : `${e.filename}:${e.lineno}`));
  addEventListener('unhandledrejection', (e) => reportOops(e.reason && e.reason.message ? e.reason.message : e.reason, e.reason && e.reason.stack));
  function toast(text, ms = 2600) {
    const t = h('div', { class: 'wa-toast', role: 'status' }, text);
    LAYER.append(t); setTimeout(() => t.remove(), ms);
  }
  const typeChip = (t) => h('span', { class: 'wa-type', style: `--tc:${TYPE_C[t] || '#888'}` }, t);
  const types = (list) => h('span', { class: 'wa-types' }, (list || []).map(typeChip));
  const sp = (slug) => D.species[slug];
  const areaOf = (id) => D.regions.flatMap((r) => r.areas).find((a) => a.id === id);
  // The game's clock (the same as the server's `is_night`): every hour, the last 15 minutes are night.
  // The game's clock (release 18i, src/wild.rs `game_time`): a day every 24 real minutes, a game hour each real minute;
  // night 20:00 to 05:00.
  const gameClock = () => { const t = Date.now() / 1000 + (typeof clockSkew === 'number' ? clockSkew : 0), s = ((Math.floor(t) % 1440) + 1440) % 1440; const hh = Math.floor(s / 60), mm = s % 60; return { h: hh, m: mm, night: hh >= 20 || hh < 5 }; };
  const nightNow = () => gameClock().night;
  // Low tide on the coast (release 16h): fifteen minutes of every game hour, after the half hour (src/wild.rs is_low_tide).
  const lowTideNow = () => { const t = Date.now() / 1000 + (typeof clockSkew === 'number' ? clockSkew : 0), s = ((t % 3600) + 3600) % 3600; return s >= 1800 && s < 2700; };

  // ---------------------------------------------------------------- trainer sprites (drawn here, 16×20 each)
  const LOOKS = {
    // release 62: the five original trainers (their drawn sheets are what shows; these colours only stand in while they load)
    kaiarden: { name: 'Kai', skin: '#f6d0b0', hair: '#d8a85a', style: 'short', eye: '#1e9a88', top: '#f2782a', top2: '#2fb8ac', under: '#f3ecdc', sleeve: 'short', legs: '#6f7c4a', shorts: true, shoes: '#22a3a0', mouth: 'grin' },
    coral: { name: 'Coral', skin: '#f0c49c', hair: '#2b3f9e', style: 'short', eye: '#c88a2a', top: '#1d2f5a', top2: '#2fae9a', sleeve: 'none', legs: '#f0c49c', skirt: true, skirtCol: '#f07860', shoes: '#e2d2b0', f: true },
    tobin: { name: 'Tobin', skin: '#f3c9a2', hair: '#a8482a', style: 'short', eye: '#3a7a3a', hat: '#c99a3a', top: '#a8482e', vest: '#5a78a8', sleeve: 'short', legs: '#5a78a8', shoes: '#6a4428' },
    wren: { name: 'Sister Wren', skin: '#f8dcc8', hair: '#d8dde6', style: 'long', eye: '#7a5ab8', top: '#9ad8c0', top2: '#f4f5f8', jacket: '#9ad8c0', sleeve: 'long', legs: '#f4f5f8', shoes: '#8a6a52', f: true },
    hale: { name: 'Professor Hale', skin: '#7a4a2e', hair: '#eceef2', style: 'short', eye: '#2a1a10', top: '#2e6a6a', jacket: '#c99a2e', sleeve: 'long', legs: '#5a6a3a', shoes: '#5a3a22' },
    ash: { name: 'Ash', skin: '#f6c9a0', hair: '#1f1a26', style: 'ash', eye: '#6a4428', cheeks: 'z', hat: '#e0393b', hat2: '#ffffff', top: '#2f5fb8', jacket: '#2f5fb8', under: '#1f1f28', collar: '#f2f2f2', sleeve: 'short', sleeveTrim: '#f2f2f2', top2: '#f2f2f2', gloves: '#3fae4a', fingerless: true, legs: '#36507e', shoes: '#e0393b', backpack: '#3fae4a', mouth: 'grin' },
    misty: { name: 'Misty', skin: '#f8d0a8', hair: '#f28a2e', style: 'misty', eye: '#3a8a9a', top: '#f5d742', top2: '#e8bf22', crop: true, sleeve: 'none', straps: '#d8343a', legs: '#3b6fd1', shorts: true, shoes: '#d33', f: true },
    brock: { name: 'Brock', skin: '#b97a4a', hair: '#3a2618', style: 'brock', eyes: 'line', top: '#e47a2e', vest: '#4a7a3c', under: '#e47a2e', sleeve: 'short', legs: '#7a6040', belt: '#4a3020', shoes: '#2a3a6a' },
    gary: { name: 'Gary', skin: '#f3c49b', hair: '#a8642c', style: 'gary', eye: '#3a2a20', browStyle: 'cocky', top: '#5a3fa0', top2: '#3a2870', legs: '#2a2a3a', shoes: '#2a2a2a', necklace: '#e8e8e8' },
    may: { name: 'May', skin: '#f6c9a0', hair: '#8a4a24', style: 'may', eye: '#3a5ad8', hat: '#e0393b', top: '#e0393b', top2: '#ffffff', sleeve: 'short', sleeveTrim: '#ffffff', legs: '#222228', shorts: true, skirt: true, skirtCol: '#f4f4f4', gloves: '#f4f4f4', fanny: '#f2c94c', shoes: '#e0393b', f: true },
    dawn: { name: 'Dawn', skin: '#f8d4b4', hair: '#1f2a5a', style: 'dawn', eye: '#3a5ad8', hat: '#f4f4f4', hat2: '#e05a9a', top: '#222431', top2: '#f4f4f4', sleeve: 'none', scarf: '#e05a9a', legs: '#222431', skirt: true, skirtCol: '#e05a9a', pleats: true, socks: '#222431', boots: '#e05a9a', shoes: '#e05a9a', f: true },
    serena: { name: 'Serena', skin: '#f8d4b4', hair: '#e5c06b', style: 'serena', eye: '#3a6ad8', hat: '#e86aa0', hat2: '#2a2a33', top: '#2a2a33', top2: '#f4f4f4', sleeve: 'none', legs: '#2a2a33', skirt: true, skirtCol: '#c0393b', socks: '#2a2a33', shoes: '#3a2a2a', necklace: '#f4f4f4', f: true },
    jessie: { name: 'Jessie', skin: '#f8d4b4', hair: '#d0407f', style: 'jessie', eye: '#3a6ad8', earrings: '#3fc05a', top: '#f4f4f4', jacket: '#f4f4f4', under: '#1f1f28', top2: '#1f1f28', crop: true, under2: '#1f1f28', mark: 'R', gloves: '#1f1f28', gloveLong: true, legs: '#f4f4f4', skirt: true, skirtCol: '#f4f4f4', boots: '#1f1f28', bootsHigh: true, shoes: '#1f1f28', f: true },
    james: { name: 'James', skin: '#f6d8bc', hair: '#8f92e8', style: 'james', eye: '#3f8a5a', top: '#f4f4f4', jacket: '#f4f4f4', under: '#1f1f28', top2: '#1f1f28', mark: 'R', gloves: '#1f1f28', legs: '#f4f4f4', boots: '#1f1f28', shoes: '#1f1f28', rose: true, f: false },
    // Region 2's people (release 12a).
    flannery: { name: 'Flannery', skin: '#f6c9a0', hair: '#d8343a', style: 'flannery', eye: '#b8402a', top: '#2a2a2a', top2: '#f4f4f4', crop: true, sleeve: 'none', legs: '#3b5fb8', belt: '#6a4a2a', shoes: '#2a2a2a', f: true },
    blaine: { name: 'Blaine', skin: '#e9b98c', hair: 'none', style: 'bald', noEars: false, mustache: '#f2f2f2', shades: true, brow: '#f2f2f2', top: '#f2f2f2', top2: '#d8343a', coat: true, coatCol: '#f6f6f2', tie: '#d8343a', legs: '#3a3a3a', shoes: '#2a2a2a' },
    daisuke: { name: 'Hiker Daisuke', skin: '#c98a5a', hair: '#3a2a20', style: 'bucket', hat: '#8a6a3a', hat2: '#6a4a2a', top: '#b8573a', top2: '#8a3a2a', legs: '#5a4a3a', shoes: '#3a2a20', vest: true },
    kento: { name: 'Miner Kento', skin: '#d9a070', hair: '#2a2430', style: 'cap', hat: '#f2c94c', hat2: '#d8a830', top: '#6b7280', top2: '#f2a93b', legs: '#3a4a6a', shoes: '#3a2a20' },
    // Region 3's people (release 12b).
    marina: { name: 'Marina', skin: '#f6c9a0', hair: '#3a8ab8', style: 'long', top: '#f2f2f2', top2: '#3a8ab8', legs: '#2a4a7a', shoes: '#3a3a3a', coat: true },
    hiro: { name: 'Captain Hiro', skin: '#d9a070', hair: '#3a2a20', style: 'cap', hat: '#1f2f6a', hat2: '#f2f2f2', top: '#f2f2f2', top2: '#1f2f6a', legs: '#1f2f6a', shoes: '#2a2a2a' },
    aiko: { name: 'Aiko', skin: '#f8d4b4', hair: '#e8a03a', style: 'pony', top: '#f2c94c', top2: '#e05a3a', legs: '#3b6fd1', shorts: true, shoes: '#c9a46a' },
    kai: { name: 'Kai', skin: '#e9b98c', hair: '#2a2430', style: 'short', top: '#1f8a8a', top2: '#2fb3b3', legs: '#1f2f6a', shorts: true, shoes: '#2fb3b3' },
    riku: { name: 'Riku', skin: '#f0c49a', hair: '#8a8a8a', style: 'short', top: '#c0393b', top2: '#f2f2f2', legs: '#3a3a3a', shoes: '#2a2a2a', vest: true },
    hana: { name: 'Attendant Hana', skin: '#f8d4b4', hair: '#2a2430', style: 'long', top: '#f08ab0', top2: '#ffffff', legs: '#c8507a', skirt: true, shoes: '#6b4424' },
    oak: { name: 'Professor Oak', skin: '#f0c7a0', hair: '#bdbdbd', style: 'oak', eye: '#5a4a3a', brow: '#9a9a9a', top: '#a8443a', top2: '#7a2a22', coat: true, coatCol: '#f6f6f2', legs: '#6b4a2e', belt: '#4a3020', shoes: '#4a3020' },
    joy: { name: 'Nurse Joy', skin: '#f8d4b4', hair: '#f07aa8', style: 'joy', eye: '#3a6ad8', top: '#ffd0e0', top2: '#f07aa8', apron: '#ffffff', sleeve: 'short', legs: '#ffffff', skirt: true, skirtCol: '#ffd0e0', shoes: '#ffffff', f: true },
    clerk: { name: 'Clerk', skin: '#e9b98c', hair: '#3a2a20', style: 'cap', hat: '#3a6fd1', hat2: '#3a6fd1', top: '#3a6fd1', top2: '#ffffff', legs: '#2a2f45', shoes: '#222' },
    villager1: { name: 'Youngster', skin: '#f0c49a', hair: '#6b4220', style: 'short', top: '#3f9a54', top2: '#2f7a40', legs: '#3a4a7a', shorts: true, shoes: '#5a3a2a' },
    villager2: { name: 'Lass', skin: '#f8d4b4', hair: '#e8c45a', style: 'long', top: '#f08ab0', top2: '#ffffff', legs: '#5a7ad8', skirt: true, shoes: '#c0393b' },
    fisher: { name: 'Fisherman', skin: '#d9a070', hair: '#3a2a20', style: 'bucket', hat: '#c9a46a', hat2: '#a8864e', top: '#6f7d3a', top2: '#4f5a2a', legs: '#3a4a6a', shoes: '#3a2a20' },
    bugcatcher: { name: 'Bug Catcher', skin: '#f0c49a', hair: '#2a2430', style: 'straw', hat: '#e8cf7a', hat2: '#c9a24a', top: '#f4f4f4', top2: '#dddddd', legs: '#4a8a3a', shorts: true, shoes: '#5a3a2a' },
    hiker: { name: 'Hiker', skin: '#c98a5a', hair: '#4a3020', style: 'bucket', hat: '#8a5a2a', hat2: '#6a4220', top: '#e07a2e', top2: '#8a5a2a', legs: '#5a4a3a', shoes: '#3a2a20', coat: true },
    butch: { name: 'Butch', skin: '#f0c49a', hair: '#3a9a8a', style: 'butch', eye: '#2a2a33', browStyle: 'sharp', top: '#24242c', top2: '#d33', mark: 'R', gloves: '#3a3a44', legs: '#24242c', boots: '#8a8a95', shoes: '#8a8a95' },
    grunt: { name: 'Team Rocket Grunt', skin: '#f0c49a', hair: '#2a2a33', style: 'grunt', hat: '#24242c', top: '#24242c', top2: '#d33', mark: 'R', gloves: '#8a8a95', legs: '#24242c', belt: '#8a8a95', boots: '#8a8a95', shoes: '#8a8a95' },
    gruntf: { name: 'Team Rocket Grunt', skin: '#f8d4b4', hair: '#b0443a', style: 'long', top: '#24242c', top2: '#d33', mark: 'R', gloves: '#8a8a95', legs: '#24242c', skirt: true, skirtCol: '#24242c', boots: '#8a8a95', shoes: '#8a8a95', f: true },
    rocketadmin: { name: 'Team Rocket Admin', skin: '#f0c49a', hair: '#7a2a3a', style: 'spiky', top: '#f2f2f2', top2: '#d33', mark: 'R', gloves: '#24242c', legs: '#f2f2f2', boots: '#24242c', shoes: '#2a2a33', coat: true, coatCol: '#f2f2f2' },
    pirate: { name: 'Blacktide Deckhand', skin: '#d9a070', hair: '#2a2020', style: 'bandana', hat: '#1f2a4a', hat2: '#f2f2f2', top: '#f2f2f2', top2: '#1f2a4a', legs: '#5a4a3a', shoes: '#2a2020', vest: true },
    pirate2: { name: 'Blacktide Gunner', skin: '#f0c49a', hair: '#8a3a20', style: 'bandana', hat: '#8a1f2a', hat2: '#f2f2f2', top: '#e8e0d0', top2: '#8a1f2a', legs: '#3a3a44', shoes: '#2a2020', vest: true },
    captain: { name: 'Blacktide Captain', skin: '#d9a070', hair: '#1a1a22', style: 'bucket', hat: '#1a1a22', hat2: '#c9a43a', top: '#5a1a22', top2: '#c9a43a', legs: '#2a2a33', shoes: '#2a2020', coat: true },
    cassidy: { name: 'Cassidy', skin: '#f8d4b4', hair: '#f0d060', style: 'cassidy', eye: '#8a3a3a', top: '#24242c', top2: '#d33', mark: 'R', gloves: '#3a3a44', gloveLong: true, legs: '#24242c', skirt: true, skirtCol: '#24242c', boots: '#8a8a95', bootsHigh: true, shoes: '#8a8a95', f: true },
    jenny: { name: 'Officer Jenny', skin: '#f6c9a0', hair: '#3fbf9a', style: 'jenny', eye: '#2a6a5a', hat: '#2f4fa8', top: '#2f4fa8', top2: '#24407e', tie: '#f0d040', gloves: '#f4f4f4', legs: '#2f4fa8', skirt: true, skirtCol: '#2f4fa8', boots: '#1f1f28', shoes: '#1f1f28', belt: '#1f1f28', f: true },
    tracey: { name: 'Tracey', skin: '#e9b98c', hair: '#2f4a2a', style: 'tracey', headband: '#d8343a', top: '#e5833a', top2: '#c8601a', sleeve: 'short', legs: '#3f7a3a', shorts: true, socks: '#f4f4f4', shoes: '#5a3a2a', backpack: '#c9a46a' },
    vendor1: { name: 'Vendor', skin: '#e9b98c', hair: '#2a2430', style: 'bandana', hat: '#ffffff', hat2: '#e0393b', top: '#ffffff', top2: '#2f4fa8', legs: '#2a2f45', shoes: '#222', coat: true },
    vendor2: { name: 'Sushi Chef', skin: '#f0c49a', hair: '#2a2430', style: 'bucket', hat: '#ffffff', hat2: '#e8e8f0', top: '#ffffff', top2: '#1f2f6a', legs: '#1f2f6a', shoes: '#222', coat: true },
    vendor3: { name: 'Vendor', skin: '#f8d4b4', hair: '#7a4a2a', style: 'pony', top: '#f2a93b', top2: '#ffffff', legs: '#3a3f55', shoes: '#222', straps: true },
    shopper1: { name: 'Shopper', skin: '#f8d4b4', hair: '#3a2a20', style: 'long', top: '#7fd1c7', top2: '#ffffff', legs: '#3a4a7a', skirt: true, shoes: '#c0393b', bag: '#e8c45a' },
    shopper2: { name: 'Shopper', skin: '#e9b98c', hair: '#1f1f2a', style: 'short', top: '#e0393b', top2: '#ffffff', legs: '#2a2f45', shoes: '#3a3a3a', bag: '#f4f4f4' },
    trainerm: { name: 'Trainer', skin: '#f0c49a', hair: '#5a3a22', style: 'cap', hat: '#2f9e5a', hat2: '#ffffff', top: '#2f6fd1', top2: '#ffffff', legs: '#3a3f55', shoes: '#e0393b' },
    trainerf: { name: 'Trainer', skin: '#f8d4b4', hair: '#e8a03a', style: 'pony', top: '#c2577e', top2: '#ffffff', legs: '#2a2f45', shorts: true, shoes: '#ffffff' },
    elder: { name: 'Old Man', skin: '#e9b98c', hair: '#dcdcdc', style: 'short', top: '#6b5a3a', top2: '#8a7a5a', legs: '#4a4a4a', shoes: '#3a2a20', coat: true },
    attendant: { name: 'Training Attendant', skin: '#f3c9a0', hair: '#3a2a20', style: 'short', top: '#3fa05a', top2: '#ffffff', legs: '#2a2f45', shoes: '#222' },
    // Release 20c (the owner: "add npcs that wear ski or snow related clothes still pokemon characters"): the Frostveil
    // Tundra's people in winter clothes: parkas (puffy, quilted, fur at the collar), beanies with pompoms, scarves,
    // earmuffs, ski goggles, mittens, skis and poles.
    joywinter: { name: 'Nurse Joy', skin: '#f8d4b4', hair: '#f07aa8', style: 'joy', top: '#ffc2d8', top2: '#f07aa8', legs: '#ffffff', skirt: true, shoes: '#ffffff', parka: true, fur: '#ffffff', muffs: '#ffffff', mitt: '#ffffff' },
    clerkwinter: { name: 'Clerk', skin: '#e9b98c', hair: '#3a2a20', style: 'short', top: '#3a6fd1', top2: '#ffffff', legs: '#2a2f45', shoes: '#222', beanie: '#3a6fd1', pom: '#ffffff', scarf: '#ffffff', mitt: '#3a6fd1' },
    // Release 20f: Hoshiyuki Village's shrine maiden, in winter.
    miko: { name: 'Shrine Maiden', skin: '#f8d4b4', hair: '#1f1a24', style: 'long', top: '#ffffff', top2: '#c0392b', legs: '#c0392b', skirt: true, shoes: '#ffffff', scarf: '#c0392b', mitt: '#ffffff' },
    skier: { name: 'Skier', skin: '#f0c49a', hair: '#5a3a22', style: 'short', top: '#e0393b', top2: '#ffffff', legs: '#2a2f45', shoes: '#2a2a33', parka: true, fur: '#dddddd', beanie: '#2a2a33', pom: '#e0393b', goggles: true, mitt: '#2a2a33', skis: '#ffd34d' },
    skierf: { name: 'Skier', skin: '#f8d4b4', hair: '#e8c45a', style: 'long', top: '#3fc0c0', top2: '#ffffff', legs: '#2a2f45', shoes: '#2a2a33', parka: true, fur: '#ffffff', beanie: '#ffffff', pom: '#3fc0c0', scarf: '#f07aa8', mitt: '#f07aa8', skis: '#e0393b' },
    boarder: { name: 'Snowboarder', skin: '#d9a070', hair: '#2a2430', style: 'short', top: '#6b4bb0', top2: '#ffd34d', legs: '#3a3a44', shoes: '#2a2a33', parka: true, fur: '#bbbbbb', beanie: '#ffd34d', pom: '#6b4bb0', goggles: true, mitt: '#2a2a33', board: '#2fa6b3' },
    skater: { name: 'Ice Skater', skin: '#f8d4b4', hair: '#2a2430', style: 'pony', top: '#a06bff', top2: '#ffffff', legs: '#ffffff', skirt: true, shoes: '#ffffff', scarf: '#ffffff', muffs: '#a06bff', mitt: '#ffffff' },
    snowkid: { name: 'Youngster', skin: '#f0c49a', hair: '#6b4220', style: 'short', top: '#ff8a3a', top2: '#ffd34d', legs: '#3a4a7a', shoes: '#5a3a2a', parka: true, fur: '#ffffff', beanie: '#3fa05a', pom: '#ffffff', scarf: '#e0393b', mitt: '#e0393b' },
    woodsman: { name: 'Woodsman', skin: '#c98a5a', hair: '#4a3020', style: 'short', eyes: 'line', top: '#c0392b', top2: '#2a2a33', legs: '#4a3a2a', shoes: '#3a2a20', coat: true, plaid: true, trapper: '#7a4f2e', mitt: '#7a4f2e' },
    caroler: { name: 'Old Lady', skin: '#e9b98c', hair: '#dcdcdc', style: 'long', top: '#2f6a3a', top2: '#e0393b', legs: '#2f6a3a', skirt: true, shoes: '#3a2a20', scarf: '#e0393b', beanie: '#e0393b', pom: '#ffffff', mitt: '#ffffff' },
    // Release 23a: the people of Regions 4 to 6's gyms, arenas and secret places. The Far Hearths' Wardens (Sigrun in
    // a white parka, Morrow in a long dusk-coloured coat, Vesna in an engineer's vest and goggles), the Frostfang
    // Poachers in dark parkas, the Mirewraith Gang under their ghost sheets, and the marsh's and the city's people.
    sigrun: { name: 'Hearthwarden Sigrun', skin: '#f4dcd0', hair: '#e8eef5', style: 'long', top: '#3a6fd1', top2: '#ffffff', legs: '#2a2f45', shoes: '#ffffff', parka: true, fur: '#ffffff', mitt: '#ffffff' },
    morrow: { name: 'Hearthwarden Morrow', skin: '#e9cdb4', hair: '#3a3a44', style: 'long', top: '#2a2433', top2: '#6a5acd', legs: '#1f1a24', shoes: '#1f1a24', coat: true },
    vesna: { name: 'Hearthwarden Vesna', skin: '#f0c49a', hair: '#ff9f1c', style: 'pony', top: '#ffd34d', top2: '#2a2f45', legs: '#2a2f45', shoes: '#2a2a33', goggles: true, vest: true },
    poacher: { name: 'Frostfang Trapper', skin: '#e0b08a', hair: '#3a3020', style: 'short', top: '#4a4f5a', top2: '#8a2a2a', legs: '#2a2a33', shoes: '#2a2a33', parka: true, fur: '#8a7a6a', trapper: '#5a4a3a', mitt: '#2a2a33' },
    poacher2: { name: 'Frostfang Hunter', skin: '#f0c49a', hair: '#5a3a22', style: 'pony', top: '#3a3f4a', top2: '#8a2a2a', legs: '#2a2a33', shoes: '#2a2a33', parka: true, fur: '#8a7a6a', beanie: '#2a2a33', pom: '#8a2a2a', mitt: '#2a2a33' },
    poacherboss: { name: 'Frostfang Boss', skin: '#c98a5a', hair: '#1f1a1a', style: 'spiky', top: '#2a2a33', top2: '#c0392b', legs: '#1f1a24', shoes: '#1f1a24', parka: true, fur: '#dddddd', goggles: true, mitt: '#c0392b' },
    wraith: { name: 'Mirewraith Lookout', skin: '#e9e4f0', hair: '#f4f2f8', style: 'long', top: '#dcd8e8', top2: '#a8a2bc', legs: '#dcd8e8', skirt: true, shoes: '#6a6a7a', coat: true },
    wraith2: { name: 'Mirewraith Smuggler', skin: '#e9e4f0', hair: '#f4f2f8', style: 'long', top: '#cfc9dd', top2: '#8a84a0', legs: '#cfc9dd', skirt: true, shoes: '#4a4a5a', coat: true },
    wraithboss: { name: 'Mirewraith Boss', skin: '#d0c8e0', hair: '#4a3a5a', style: 'spiky', top: '#3a2a4a', top2: '#a06bff', legs: '#2a1f33', shoes: '#1f1a24', coat: true },
    hexmaniac: { name: 'Medium', skin: '#f4dcd0', hair: '#5a2a7a', style: 'long', top: '#3a2a4a', top2: '#a06bff', legs: '#3a2a4a', skirt: true, shoes: '#1f1a24' },
    marshranger: { name: 'Marsh Ranger', skin: '#c98a5a', hair: '#3a3020', style: 'bucket', hat: '#4a6a3a', hat2: '#3a5a2a', top: '#5a7a4a', top2: '#3a4a2a', legs: '#4a4a3a', shoes: '#3a2a20', vest: true },
    scientist: { name: 'Scientist', skin: '#f0c49a', hair: '#8a8a95', style: 'short', top: '#ffffff', top2: '#6cb8ff', legs: '#2a2f45', shoes: '#2a2a33', coat: true },
    engineer: { name: 'Engineer', skin: '#c98a5a', hair: '#2a2020', style: 'cap', hat: '#ffd34d', hat2: '#e0b020', top: '#ff7a2a', top2: '#ffd34d', legs: '#2a2f45', shoes: '#3a2a20', vest: true },
    officeworker: { name: 'Office Worker', skin: '#f0c49a', hair: '#3a2a20', style: 'short', top: '#2a2f45', top2: '#ffffff', legs: '#2a2f45', shoes: '#1f1a24' },
    jogger: { name: 'Jogger', skin: '#e0a878', hair: '#2a2020', style: 'pony', top: '#5ee0d0', top2: '#ffffff', legs: '#2a2a33', shoes: '#ff6a8a', shorts: true },
  };
  // Release 19a: a game event as a short phrase for the map.
  function shortLine(e) {
    const t = e.text || '';
    switch (e.t) {
      case 'xp': { const m = t.match(/^(.*) gained/); return `${m ? m[1] : 'Exp.'} +${(e.n || 0).toLocaleString()} Exp.`; }
      case 'level': { const m = t.match(/^(.*) grew to/); return `${m ? m[1] : 'Level Up'}: Lv. ${e.level}!`; }
      case 'coins': return `+${(e.n || 0).toLocaleString()} Coins`;
      case 'txp': return e.n ? `+${e.n} Trainer Exp.` : '';
      case 'ap': return `+${e.n} Arena Points`;
      case 'cup_champion': case 'grand_result': return '';
      case 'badge': return `${e.name}!`;
      case 'trainer_level': return `Trainer Lv. ${e.level}!`;
      case 'evolve_ask': case 'evolve_ready': case 'switch_needed': case 'learn_ask': return '';
      // A trainer's parting words stay with the trainer (talk to them again); the map only says who was beaten.
      default: return /^You beat [^!]+!/.test(t) ? t.match(/^You beat [^!]+!/)[0] : t;
    }
  }
  // Release 23d: a fight's Exp. totals on the map, counting up like a hit counter: each Pokémon that gained Exp. (its
  // picture, its name, the total, and its new level if it grew), then the Trainer Exp. Goes by itself (or at a tap);
  // returns how long it stays, so the other phrases follow it.
  // Release 29g (the owner: "this box is not needed, it should be an individual small hit counter instead that
  // disappears very quickly in quick successions"): after a fight each Pokémon's Exp., then the Trainer's, pops up as
  // its own small counter under the top bar, one after another a fifth of a second apart; each counts up in a blink and
  // is gone in about a second (a level gained stays a little longer). Returns how long they take, so other phrases
  // follow them.
  function showTally(t) {
    const items = [];
    for (const m of t.mons.values()) {
      if (!m.n && !m.to) continue;
      const p = (S && S.party || []).find((x) => x.id === m.id) || {};
      items.push({ pic: p.dex ? spr(p.pic || p.dex, { shiny: p.shiny }) : '', name: p.call || p.name || 'Your Pokémon', n: m.n || 0, unit: 'Exp.', up: m.to ? `Lv. ${m.to}!` : '', bonus: m.bonus || 0 });
    }
    if (t.txp || t.tlevel) items.push({ star: true, name: 'Trainer', n: t.txp || 0, unit: 'Trainer Exp.', up: t.tlevel ? `Trainer Lv. ${t.tlevel}!` : '' });
    if (!items.length) return 0;
    let box = document.querySelector('.wa-hits');
    if (!box) { box = h('div', { class: 'wa-hits', role: 'status', 'aria-live': 'polite' }); LAYER.append(box); }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, GAP = 190;
    items.forEach((it, i) => setTimeout(() => {
      const num = h('span', { class: 'wh-n' }, `+0 ${it.unit}`);
      const el = h('div', { class: `wa-hit${it.up ? ' up' : ''}${it.star ? ' tr' : ''}` },
        it.star ? h('i', { class: 'wh-star', 'aria-hidden': 'true' }, '★') : it.pic ? h('img', { src: it.pic, alt: '' }) : null,
        h('b', null, it.name), num, it.bonus ? h('i', { class: 'wh-bonus' }, `+${it.bonus.toLocaleString()} Lucky Bell`) : null, it.up ? h('em', null, it.up) : null);
      box.append(el);
      const t0 = performance.now(), RUN = still ? 0 : 260;
      const step = (now) => { const k = RUN ? Math.min(1, (now - t0) / RUN) : 1; num.textContent = `+${Math.round(it.n * (1 - (1 - k) ** 3)).toLocaleString()} ${it.unit}`; if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
      if (it.up) snd.jingle('level'); else snd.ui('tap');
      const life = it.up ? 1700 : 1050;
      setTimeout(() => el.classList.add('out'), life);
      setTimeout(() => { el.remove(); if (!box.children.length) box.remove(); }, life + 260);
    }, i * GAP));
    return (items.length - 1) * GAP + 600;
  }
  // Short phrases popping up over the map one after another, like a hit counter; each goes by itself (release 19a).
  let popBox = null, popTimer = 0;
  const popQ = [];
  function mapPops(list) {
    popQ.push(...list.filter((x) => x && x.text));
    if (!popBox || !popBox.isConnected) { popBox = h('div', { class: 'wa-pops', 'aria-live': 'polite' }); LAYER.append(popBox); }
    if (!popTimer) popNext();
  }
  function popNext() {
    const x = popQ.shift();
    if (!x) { popTimer = 0; return; }
    const big = x.t === 'level' || x.t === 'trainer_level' || x.t === 'badge';
    const el = h('div', { class: `wa-pop ${big ? 'big' : ''} ${x.t === 'coins' ? 'coins' : ''}` }, x.text);
    popBox.append(el);
    if (big) snd.jingle('level');
    setTimeout(() => el.remove(), 1800);
    popTimer = setTimeout(popNext, 300);
  }
  // Release 19a: a game left open across an update picks the update up by itself (the owner kept seeing the old Menu
  // button: a game opened before an update keeps the old look until the page is loaded again). Every few minutes, and
  // whenever the tab comes back, it asks which version is current; when it changed, it keeps the trainer's spot and
  // reloads at the next quiet moment (on the map, not in a battle, a menu or a talk).
  let updateReady = false;
  async function checkVersion() {
    try { const j = await (await fetch(`${API}/version`, { credentials: 'same-origin', cache: 'no-store' })).json(); if (j.v && ROOT.dataset.asset && j.v !== ROOT.dataset.asset) updateReady = true; } catch (_) { /* next time */ }
  }
  setInterval(checkVersion, 4 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
  setInterval(() => {
    if (!updateReady || mode !== 'world' || (typeof P !== 'undefined' && P.moving) || !S || !S.starter) return;
    updateReady = false; toast('Updating the game…', 1500);
    Promise.resolve(savePos()).catch(() => {}).then(() => setTimeout(() => location.reload(), 500));
  }, 1000);
  // (release 62: the five original trainers, from their own drawn sheets)
  // (release 63: the five original trainers first, in place of Ash, Misty and Brock; a player who already plays as one of
  // those keeps that look)
  const PLAYER_LOOKS = ['kaiarden', 'coral', 'tobin', 'wren', 'hale', 'gary', 'may', 'dawn', 'serena', 'jessie', 'james'];
  const sheets = new Map();
  function sheet(look) {
    // Release 28c: drawn with curves and an eight-frame walk (static/wild-people.js); the old flat one without it.
    if (window.WAPeople) return window.WAPeople.sheet(look, LOOKS[look] || LOOKS.ash);
    if (sheets.has(look)) return sheets.get(look);
    const L = LOOKS[look] || LOOKS.ash;
    const c = document.createElement('canvas'); c.width = 16 * 5; c.height = 20 * 4;
    const x = c.getContext('2d');
    // Frames: 0 standing, 1 and 2 walking, 3 blinking, 4 a gesture (an arm up).
    ['down', 'up', 'left', 'right'].forEach((dir, row) => { for (let f = 0; f < 5; f++) drawTrainer(x, f * 16, row * 20, L, dir, f); });
    sheets.set(look, c); return c;
  }
  // Release 28c: a person drawn from the detailed sheet (static/wild-people.js) at the screen's own sharpness, as the
  // Pokémon are; the same source rectangle as the small sheet's (16 × 20 a frame).
  function person(ctx, look, sx, sy, sw, sh, dx, dy, dw, dh, run) {
    if (!window.WAPeople) { ctx.drawImage(sheet(look), sx, sy, sw, sh, dx, dy, dw, dh); return; }
    // (release 37c: the players run: their own run sheet once it has loaded)
    const H = (run && window.WAPeople.hiRun && window.WAPeople.hiRun(look)) || window.WAPeople.hi(look, LOOKS[look] || LOOKS.ash), U = window.WAPeople.U, was = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(H, sx * U, sy * U, sw * U, sh * U, dx, dy, dw, dh);
    ctx.imageSmoothingEnabled = was;
  }
  // A place in the stride (0 to 1) as the sheet's frame (release 28c: eight walking frames; two without them).
  function walkFrame(p) { return window.WAPeople ? window.WAPeople.walkFrame(p) : (((p % 1) + 1) % 1) < 0.5 ? 1 : 2; }
  function drawTrainer(ctx, ox, oy, L, dir, frame) {
    const cell = document.createElement('canvas'); cell.width = 16; cell.height = 20;
    const g = cell.getContext('2d');
    const R = (x, y, w, hh, col) => { g.fillStyle = col; g.fillRect(dir === 'right' ? 16 - x - w : x, y, w, hh); };
    const side = dir === 'left' || dir === 'right';
    const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    const blink = frame === 3, wave = frame === 4;
    // Legs and shoes.
    const leg = (x, lift) => {
      const top = 15 - (lift ? 1 : 0);
      if (L.shorts) { R(x, top, 3, 1, L.legs); R(x, top + 1, 3, 2, L.skin); } else R(x, top, 3, 3, L.legs);
      R(x, top + 3, 3, 1, L.shoes);
    };
    if (side) { leg(6 - step, step === 1); leg(7 + step, step === -1); } else { leg(5, step === 1); leg(8, step === -1); }
    if (L.skirt) R(4, 13, 8, 3, L.legs);
    if (L.bag && dir !== 'up') { if (side) { R(9, 12, 4, 4, L.bag); R(10, 11, 2, 1, '#7a4f2e'); } else { R(12, 13, 3, 4, L.bag); R(13, 12, 1, 1, '#7a4f2e'); } }
    const hand = L.mitt || L.skin; // mittens in the cold (release 20c)
    // Body and arms.
    R(4, 10, 8, 5, L.top);
    if (L.coat) { R(4, 10, 8, 7, L.top); R(7, 11, 2, 5, L.top2); }
    if (L.vest && !side) { R(4, 10, 2, 5, L.top2); R(10, 10, 2, 5, L.top2); }
    if (L.straps && !side) { R(5, 10, 1, 5, L.top2); R(10, 10, 1, 5, L.top2); }
    if (L.mark && dir === 'down') { R(7, 11, 2, 2, L.top2); }
    if (dir === 'down' && !L.vest && !L.straps && !L.coat) R(4, 10, 8, 1, L.top2);
    if (side && wave) { R(8, 10, 4, 2, L.top); R(12, 10, 1, 2, hand); }
    else if (side) { R(7 - step, 11, 2, 4, L.top); R(7 - step, 14, 2, 1, hand); }
    else if (wave) { R(3, 10, 1, 4, L.top); R(3, 14, 1, 1, hand); R(12, 6, 1, 4, L.top); R(12, 5, 1, 1, hand); }
    else { R(3, 10 + (step === -1 ? 1 : 0), 1, 4, L.top); R(3, 14 + (step === -1 ? 1 : 0), 1, 1, hand); R(12, 10 + (step === 1 ? 1 : 0), 1, 4, L.top); R(12, 14 + (step === 1 ? 1 : 0), 1, 1, hand); }
    // Head.
    R(4, 3, 8, 7, L.skin); R(5, 2, 6, 1, L.skin);
    // Hair and hats.
    const H = L.hair;
    switch (L.style) {
      case 'cap':
        if (dir === 'up') { R(4, 4, 8, 4, H); R(4, 1, 8, 3, L.hat); }
        else if (side) { R(4, 1, 8, 3, L.hat); R(1, 4, 5, 1, L.hat); R(9, 4, 3, 4, H); R(10, 8, 2, 1, H); }
        else { R(4, 1, 8, 3, L.hat); R(6, 1, 4, 2, L.hat2); R(3, 4, 10, 1, L.hat); R(3, 5, 1, 3, H); R(12, 5, 1, 3, H); }
        break;
      case 'spiky':
        R(3, 1, 10, 4, H); R(3, 0, 1, 1, H); R(6, 0, 2, 1, H); R(10, 0, 1, 1, H); R(12, 1, 1, 1, H);
        if (dir === 'up') R(3, 4, 10, 4, H); else if (side) { R(8, 4, 4, 4, H); R(4, 4, 2, 1, H); } else { R(4, 5, 1, 1, H); R(11, 5, 1, 1, H); R(6, 4, 1, 1, H); }
        break;
      case 'pony':
        R(4, 1, 8, 3, H);
        if (dir === 'up') { R(4, 3, 8, 4, H); R(12, 3, 2, 4, H); }
        else if (side) { R(9, 3, 3, 3, H); R(12, 3, 2, 5, H); R(4, 4, 1, 1, H); }
        else { R(4, 4, 1, 1, H); R(11, 4, 1, 1, H); R(12, 3, 2, 5, H); }
        break;
      case 'long':
        R(4, 1, 8, 3, H);
        if (dir === 'up') R(3, 2, 10, 10, H); else if (side) { R(8, 3, 5, 8, H); R(4, 4, 1, 1, H); } else { R(3, 3, 2, 8, H); R(11, 3, 2, 8, H); }
        if (L.hatKind === 'beanie') { R(4, 0, 8, 3, L.hat); R(7, 1, 2, 1, L.hat2); }
        if (L.hatKind === 'fedora') { R(4, 0, 8, 2, L.hat); R(4, 2, 8, 1, L.hat2); R(2, 3, 12, 1, L.hat); }
        break;
      case 'bandana':
        R(4, 2, 8, 3, H); R(4, 1, 8, 2, L.hat); R(5, 1, 1, 1, L.hat2); R(9, 1, 1, 1, L.hat2);
        if (dir === 'up') R(4, 3, 8, 4, H); else if (side) { R(9, 3, 3, 4, H); R(12, 5, 2, 4, H); } else { R(2, 5, 2, 4, H); R(12, 5, 2, 4, H); }
        break;
      case 'jessie':
        R(3, 1, 10, 3, H);
        if (dir === 'up') R(1, 1, 14, 13, H); else if (side) { R(8, 2, 7, 12, H); } else { R(1, 3, 3, 11, H); R(12, 3, 3, 11, H); }
        break;
      case 'james':
        R(4, 1, 8, 3, H);
        if (dir === 'up') R(3, 2, 10, 6, H); else if (side) { R(8, 3, 4, 4, H); R(4, 4, 2, 2, H); } else { R(3, 3, 2, 5, H); R(11, 3, 2, 5, H); R(6, 4, 2, 1, H); }
        break;
      case 'joy':
        R(4, 1, 8, 3, H); R(6, 0, 4, 2, '#ffffff'); R(7, 0, 2, 1, '#e03050');
        if (dir === 'up') R(4, 3, 8, 4, H); if (!side) { R(1, 5, 3, 4, H); R(12, 5, 3, 4, H); } else R(10, 4, 4, 5, H);
        break;
      case 'bucket':
        R(4, 2, 8, 2, H); R(4, 0, 8, 2, L.hat); R(2, 2, 12, 2, L.hat); R(2, 3, 12, 1, L.hat2);
        if (dir === 'up') R(4, 4, 8, 3, H);
        break;
      case 'straw':
        R(4, 2, 8, 2, H); R(5, 0, 6, 2, L.hat); R(1, 2, 14, 2, L.hat); R(5, 2, 6, 1, L.hat2);
        if (dir === 'up') R(4, 4, 8, 3, H);
        break;
      default: // short
        R(4, 1, 8, 3, H);
        if (dir === 'up') R(4, 3, 8, 4, H); else if (side) R(9, 3, 3, 4, H); else { R(4, 4, 1, 1, H); R(11, 4, 1, 1, H); }
    }
    // Winter gear (release 20c): a puffy parka, a scarf, mittens (above), a beanie or trapper hat, earmuffs, goggles,
    // skis and poles or a snowboard.
    if (L.parka) { R(3, 10, 10, 6, L.top); R(3, 12, 10, 1, L.top2); R(3, 14, 10, 1, L.top2); R(4, 9, 8, 2, L.fur || '#ffffff'); if (dir === 'up') R(4, 8, 8, 3, L.fur || '#ffffff'); }
    if (L.plaid) { for (let yy = 10; yy < 17; yy += 2) R(4, yy, 8, 1, L.top2); for (const xx of [5, 8, 10]) R(xx, 10, 1, 7, L.top2); }
    if (L.scarf) { R(4, 9, 8, 2, L.scarf); if (dir === 'down') R(9, 11, 2, 3, L.scarf); else if (side) R(10, 10, 2, 4, L.scarf); else R(5, 10, 2, 3, L.scarf); }
    if (L.beanie) { R(4, 0, 8, 3, L.beanie); R(4, 3, 8, 1, L.pom || '#ffffff'); R(7, 0, 2, 1, L.pom || '#ffffff'); }
    if (L.trapper) { R(3, 1, 10, 3, L.trapper); R(3, 4, 2, 4, '#d9c79a'); R(11, 4, 2, 4, '#d9c79a'); R(4, 1, 8, 1, '#d9c79a'); }
    if (L.muffs && dir !== 'up') { if (side) R(6, 4, 3, 3, L.muffs); else { R(2, 5, 2, 3, L.muffs); R(12, 5, 2, 3, L.muffs); } R(4, 1, 8, 1, L.muffs); }
    if (L.goggles) { if (dir === 'up') R(4, 3, 8, 1, '#2a2a33'); else if (side) { R(3, 3, 6, 2, '#2a2a33'); R(3, 3, 3, 2, '#7fd4ff'); } else { R(4, 3, 8, 2, '#2a2a33'); R(5, 3, 2, 2, '#7fd4ff'); R(9, 3, 2, 2, '#7fd4ff'); } }
    if (L.skis) { if (side) { R(0, 19, 16, 1, L.skis); R(13, 18, 2, 1, L.skis); } else { R(5, 15, 2, 5, L.skis); R(9, 15, 2, 5, L.skis); } R(side ? 11 : 2, 9, 1, 10, '#9aa3ae'); if (!side) R(13, 9, 1, 10, '#9aa3ae'); }
    if (L.board && !L.skis) { if (side) R(1, 19, 14, 1, L.board); else R(2, 18, 12, 2, L.board); }
    // Face.
    const eye = '#1c1c28';
    if (dir === 'down' && blink) { R(5, 7, 2, 1, eye); R(9, 7, 2, 1, eye); R(5, 8, 1, 1, 'rgba(255,120,120,.45)'); R(10, 8, 1, 1, 'rgba(255,120,120,.45)'); }
    else if (side && blink) R(4, 7, 2, 1, eye);
    else if (dir === 'down') { if (L.eyes === 'line') { R(5, 6, 2, 1, eye); R(9, 6, 2, 1, eye); } else { R(6, 6, 1, 2, eye); R(9, 6, 1, 2, eye); } R(5, 8, 1, 1, 'rgba(255,120,120,.45)'); R(10, 8, 1, 1, 'rgba(255,120,120,.45)'); }
    else if (side) { if (L.eyes === 'line') R(4, 6, 2, 1, eye); else R(5, 6, 1, 2, eye); }
    // An outline round the whole figure, then the figure.
    const o = document.createElement('canvas'); o.width = 16; o.height = 20;
    const og = o.getContext('2d');
    og.drawImage(cell, 0, 0); og.globalCompositeOperation = 'source-in'; og.fillStyle = '#16131c'; og.fillRect(0, 0, 16, 20);
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(ox + 8, oy + 19, 5, 1.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.drawImage(o, ox + dx, oy + dy);
    ctx.drawImage(cell, ox, oy);
  }
  // Release 37c (the owner: "It appears blurred in My trainer - also pls make it bigger display. And should only show face
  // on the trainer menu icon"): a named character's sharp picture (its reference design: the whole figure, or the face),
  // the small drawn one for anyone else.
  function artPic(look, kind, scale) {
    const im = window.WAPeople && window.WAPeople.art && window.WAPeople.art(look, kind);
    return im || portrait(look, scale);
  }
  function portrait(look, scale = 4, dir = 'down') {
    if (window.WAPeople) return window.WAPeople.portrait(look, LOOKS[look] || LOOKS.ash, scale, dir); // release 28c: sharp
    const c = document.createElement('canvas'); c.width = 16 * scale; c.height = 20 * scale;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const row = ['down', 'up', 'left', 'right'].indexOf(dir);
    x.drawImage(sheet(look), 0, row * 20, 16, 20, 0, 0, 16 * scale, 20 * scale);
    return c;
  }

  // ---------------------------------------------------------------- tiles (drawn here, 16×16, a few looks each)
  const tiles = new Map();
  function prand(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function tile(code, v, f) {
    const key = `${code}${v}.${f}`;
    if (tiles.has(key)) return tiles.get(key);
    const c = document.createElement('canvas'); c.width = 16; c.height = 16;
    const g = c.getContext('2d');
    const r = prand(code.charCodeAt(0) * 97 + v * 13 + 1);
    const px = (x, y, col, w = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, w, hh); };
    const grass = (base = '#79c653') => { px(0, 0, base, 16, 16); for (let i = 0; i < 14; i++) { const x = (r() * 16) | 0, y = (r() * 16) | 0; px(x, y, r() < 0.5 ? '#68b447' : '#8fd768'); } for (let i = 0; i < 3; i++) { const x = (r() * 14) | 0, y = 3 + ((r() * 11) | 0); px(x, y, '#5aa53c'); px(x + 1, y - 1, '#5aa53c'); } };
    const stones = (n, rmin, rmax, base, lit, dark) => { for (let i = 0; i < n; i++) { const x = 2 + r() * 12, y = 2 + r() * 12, rr = rmin + r() * (rmax - rmin); g.fillStyle = dark; g.beginPath(); g.ellipse(x + 0.8, y + 0.8, rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = base; g.beginPath(); g.ellipse(x, y, rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = lit; g.beginPath(); g.ellipse(x - rr * 0.3, y - rr * 0.3, rr * 0.45, rr * 0.3, 0, 0, Math.PI * 2); g.fill(); } };
    if (window.WATown && window.WATown.tile(code, px, r, v)) { tiles.set(key, c); return c; }
    if (window.WARegion && window.WARegion.tile(code, px, r, v, f, g)) { tiles.set(key, c); return c; }
    switch (code) {
      case 'G': grass(); break;
      case 'g': grass('#6bb548'); for (let i = 0; i < 10; i++) px((r() * 16) | 0, (r() * 16) | 0, '#4f8f36'); break;
      case 'F': {
        grass();
        const cols = [['#ff6b6b', '#ffd34d'], ['#fff', '#ffd34d'], ['#ffd34d', '#e8622c'], ['#c79cff', '#fff']][v % 4];
        for (const [x, y] of [[3, 4], [10, 3], [6, 10], [12, 11]]) { const yy = y + (f ? 0 : 0); px(x, yy, cols[0]); px(x - 1, yy + 1, cols[0]); px(x + 1, yy + 1, cols[0]); px(x, yy + 2, cols[0]); px(x, yy + 1, cols[1]); px(x, yy + 3, '#3f8a2a'); }
        break;
      }
      case 'T': {
        px(0, 0, '#4b9a37', 16, 16);
        const sway = f ? 1 : 0;
        for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
          const bx = i * 4 + (row % 2) * 2, by = 4 + row * 5;
          g.fillStyle = '#2f7a2a'; g.beginPath(); g.moveTo(bx, by + 5); g.lineTo(bx + 1 + sway, by); g.lineTo(bx + 2, by + 3); g.lineTo(bx + 3 + sway, by - 1); g.lineTo(bx + 4, by + 5); g.fill();
          px(bx + 1 + sway, by, '#9be37a'); px(bx + 3 + sway, by - 1, '#9be37a');
        }
        break;
      }
      case 'P': px(0, 0, '#dcc28c', 16, 16); for (let i = 0; i < 12; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.6 ? '#c9ad74' : '#ecd6a6'); for (let i = 0; i < 2; i++) px((r() * 14) | 0, (r() * 14) | 0, '#b39459', 2, 1); break;
      case 'L': px(0, 0, '#cfc8ba', 16, 16); px(0, 0, '#b7af9f', 16, 1); px(0, 8, '#b7af9f', 16, 1); px(v % 2 ? 4 : 10, 0, '#b7af9f', 1, 8); px(v % 2 ? 12 : 6, 8, '#b7af9f', 1, 8); px(1, 1, '#ddd7ca', 6, 1); px(9, 9, '#ddd7ca', 5, 1); break;
      case 'S': px(0, 0, '#efdca4', 16, 16); for (let i = 0; i < 3; i++) { const y = 3 + i * 5 + (v % 2); px(2 + (i % 2) * 3, y, '#ddc584', 6, 1); } for (let i = 0; i < 5; i++) px((r() * 16) | 0, (r() * 16) | 0, '#f8ecc6'); break;
      case 'W': {
        px(0, 0, '#3a8bd6', 16, 16);
        const o = (f + v) % 4;
        for (let i = 0; i < 3; i++) { const y = (i * 6 + o * 2) % 16; px((i * 5 + o * 3) % 12, y, '#79bdf0', 4, 1); px((i * 5 + o * 3 + 2) % 12 + 1, y + 1, '#5aa6e6', 3, 1); }
        break;
      }
      case 'R': { // a marshy bank: wet grass, a little mud and water, clumps of reeds and cattails
        grass();
        for (let i = 0; i < 6; i++) px((r() * 16) | 0, 8 + ((r() * 8) | 0), '#5a9a44', 2, 1);
        if (v % 2) { g.fillStyle = 'rgba(70,120,140,.55)'; g.beginPath(); g.ellipse(3 + r() * 9, 11 + r() * 3, 3, 1.3, 0, 0, Math.PI * 2); g.fill(); }
        const sway = f ? 1 : 0;
        for (let k = 0; k < 2; k++) {
          const cx = 2 + ((r() * 10) | 0), base = 13 + ((r() * 2) | 0);
          for (let i = 0; i < 4; i++) { const x = cx + i - 1, hh = 6 + ((r() * 5) | 0), s = i % 2 ? sway : 0; px(x + s, base - hh, i % 2 ? '#3f8a2a' : '#4f9c36', 1, hh); }
          px(cx + sway, base - 10, '#6b4423', 1, 3); px(cx + 2, base - 9, '#7a5228', 1, 3);
        }
        break;
      }
      case 'Q': px(0, 0, '#3a8bd6', 16, 16); px(1, 0, '#b07c45', 14, 16); for (let y = 0; y < 16; y += 4) px(1, y, '#7a5228', 14, 1); px(1, 0, '#8a5d30', 1, 16); px(14, 0, '#8a5d30', 1, 16); break;
      case 'M': case 'N': { // weathered rock: rounded stones lit from the top left, a crack, a little moss
        px(0, 0, '#8c735e', 16, 16);
        for (let i = 0; i < 22; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#7c6551' : '#9c836c');
        stones(3, 2.2, 4.2, '#9a8169', '#b8a088', '#634d3c');
        const kx = 2 + ((r() * 11) | 0), ky = (r() * 9) | 0; px(kx, ky, '#5a4536', 1, 2); px(kx + 1, ky + 2, '#5a4536', 1, 2); px(kx + 2, ky + 4, '#5a4536', 1, 1);
        if (v % 3 === 0) { px((r() * 12) | 0, (r() * 3) | 0, '#6e8f48', 3, 1); px((r() * 12) | 0, 1 + ((r() * 3) | 0), '#86a55a', 2, 1); }
        break;
      }
      case 'X': case 'fX': // a wooden rail fence: shaded rails between capped posts (the owner, 21 Nov 2026); on snow in the tundra (release 20c)
        if (code === 'fX') { px(0, 0, '#eef3f8', 16, 16); for (let i = 0; i < 8; i++) px((r() * 16) | 0, (r() * 16) | 0, '#dfe7f0', 2, 1); } else grass();
        px(0, 14, 'rgba(0,0,0,.18)', 16, 2);
        for (const ry of [5, 10]) { px(0, ry, '#5e3c1e', 16, 3); px(0, ry, '#c08a52', 16, 1); px(0, ry + 1, '#9a6a38', 16, 1); px(0, ry + 3, 'rgba(0,0,0,.2)', 16, 1); }
        for (const x of [1, 11]) { px(x, 2, '#4a2e18', 4, 13); px(x + 1, 3, '#a8743f', 2, 12); px(x + 1, 3, '#d29a5a', 1, 11); px(x, 1, '#4a2e18', 4, 2); px(x + 1, 1, '#d8a56a', 2, 1); const tuft = code === 'fX' ? '#dfe7f0' : '#5a9a3c'; px(x - 1, 14, tuft, 1, 1); px(x + 4, 14, tuft, 1, 1); if (code === 'fX') px(x, 0, '#f4f8ff', 4, 2); }
        if (code === 'fX') for (const ry of [5, 10]) px(0, ry - 1, '#f4f8ff', 16, 1); // snow along the rails
        break;
      case 'C': { // cave floor: packed earth and flat stones with hairline cracks
        px(0, 0, '#64534a', 16, 16);
        for (let i = 0; i < 22; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#57473d' : '#73625a');
        stones(2, 1.6, 3.2, '#6f5e53', '#827064', '#4b3d34');
        const cx = (r() * 12) | 0, cy = (r() * 12) | 0; px(cx, cy, '#4a3c32', 1, 1); px(cx + 1, cy + 1, '#4a3c32', 2, 1); px(cx + 3, cy + 2, '#4a3c32', 1, 1);
        break;
      }
      case 'D': { // the depths: dark volcanic rock with glowing seams that flicker
        px(0, 0, '#4e261c', 16, 16);
        for (let i = 0; i < 16; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#3e1d15' : '#653022');
        stones(2, 1.6, 3, '#5a2a1e', '#6e3626', '#341710');
        if (v % 3 === 0) { // a glowing seam in some stones, flickering
          const sx = (r() * 10) | 0, sy = 2 + ((r() * 11) | 0);
          const glow = ['#e8662a', '#ff8a3a', '#ffa850'][f % 3];
          px(sx, sy, '#2a110b', 5, 1); px(sx + 1, sy, glow, 2, 1); px(sx + 3, sy + 1, '#2a110b', 3, 1); px(sx + 4, sy + 1, glow, 1, 1);
        }
        break;
      }
      case 'c': { // cave rock: blocky, layered, lit faintly from above
        px(0, 0, '#32281f', 16, 16);
        for (let i = 0; i < 18; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#2a211a' : '#3b3027');
        stones(3, 2.4, 4.4, '#3d3128', '#4a3d32', '#211913');
        break;
      }
      case 'cw': { // an underground pool: dark, still water with slow rings
        px(0, 0, '#143241', 16, 16);
        for (let i = 0; i < 4; i++) px((r() * 14) | 0, (r() * 16) | 0, '#1b4254', 3, 1);
        const o = (f + v) % 4;
        px(3 + o * 2, 5 + (v % 5), '#2f6a80', 3, 1); px(9 - o, 11 - (v % 4), '#28596d', 2, 1);
        break;
      }
      case 'U': {
        px(0, 0, '#64534a', 16, 16);
        for (let i = 0; i < 16; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#57473d' : '#73625a');
        const lg = g.createLinearGradient(0, 0, 0, 16); lg.addColorStop(0, 'rgba(255,236,190,0)'); lg.addColorStop(0.6, 'rgba(255,236,190,.45)'); lg.addColorStop(1, 'rgba(255,248,225,.85)');
        g.fillStyle = lg; g.fillRect(0, 0, 16, 16);
        px(0, 13, '#4f4036', 16, 1); px(1, 14, 'rgba(255,255,240,.6)', 14, 1);
        break;
      }
      case 'V': px(0, 0, '#5c2c20', 16, 16); for (let y = 2; y < 16; y += 4) px(2, y, '#c9a46a', 12, 1); px(2, 0, '#8a5d30', 1, 16); px(13, 0, '#8a5d30', 1, 16); break;
      // Indoors: the Training Center.
      case 'w': px(0, 0, '#b98a57', 16, 16); px(0, 0, '#c99a66', 16, 1); for (let y = 4; y < 16; y += 4) px(0, y, '#9c7045', 16, 1); px(v % 2 ? 5 : 11, 0, '#9c7045', 1, 4); px(v % 2 ? 12 : 3, 8, '#9c7045', 1, 4); break;
      case 'Z': px(0, 0, '#efe4cf', 16, 16); px(0, 10, '#8a5d30', 16, 6); px(0, 10, '#a8743f', 16, 1); px(0, 15, '#5a3c1e', 16, 1); if (v % 4 === 0) { px(4, 2, '#3fa05a', 8, 6); px(5, 3, '#9be37a', 6, 2); } break;
      case 'z': px(0, 0, '#4a3220', 16, 16); px(0, 0, '#5e4029', 16, 2); px(v % 2 ? 4 : 10, 0, '#3a2616', 1, 16); break;
      case 'n': px(0, 0, '#b98a57', 16, 16); px(0, 3, '#6b4424', 16, 11); px(0, 2, '#d8b07a', 16, 3); px(0, 13, '#4a2e18', 16, 1); break;
      case 'm': px(0, 0, '#3b6fd1', 16, 16); px(1, 1, '#5a8be0', 14, 14); px(7, 1, '#e8e8f0', 2, 14); break;
      case 'e': px(0, 0, '#b98a57', 16, 16); px(1, 2, '#c0393b', 14, 12); px(2, 3, '#e05a5c', 12, 10); break;
      case 'r': px(0, 0, '#7a2a2e', 16, 16); px(1, 1, '#a8343a', 14, 14); px(0, 0, '#e8c46a', 16, 1); px(0, 15, '#e8c46a', 16, 1); if (v % 2) { px(6, 6, '#e8c46a', 4, 4); px(7, 7, '#a8343a', 2, 2); } break;
      case 't': px(0, 0, '#efe4cf', 16, 16); px(0, 10, '#8a5d30', 16, 6); px(0, 1, '#1c1f2b', 16, 9); px(1, 2, v % 2 ? '#3fa05a' : '#2f6fd1', 14, 7); px(2, 3, 'rgba(255,255,255,.35)', 5, 2); px(9, 5, '#ffd34d', 4, 2); break;
      case 'b': px(0, 0, '#efe4cf', 16, 16); px(0, 10, '#8a5d30', 16, 6); px(1, 4, '#6b4424', 14, 1); px(1, 8, '#6b4424', 14, 1); px(3, 1, '#f2c94c', 3, 3); px(4, 0, '#f2c94c', 1, 1); px(10, 1, '#c9cbd8', 3, 3); px(4, 5, '#c08a4e', 2, 3); px(11, 5, '#f2c94c', 3, 3); break;
      default: grass();
    }
    tiles.set(key, c); return c;
  }
  // Water and caves that look real (the owner, 22 Nov 2026: "Improve the lake and cave design ... more realistic").
  // How far each water tile is from the shore, worked out once a map: deep water is darker.
  const TS = 16; // a tile's size
  function waterDepth(m) {
    if (m._depth) return m._depth;
    const wet = (x, y) => x < 0 || y < 0 || x >= m.w || y >= m.h || m.t[y][x] === 'W' || m.t[y][x] === 'Q';
    const d = m.t.map((row) => row.map(() => 0));
    const q = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (m.t[y][x] !== 'W') continue;
      d[y][x] = -1;
      if (!wet(x + 1, y) || !wet(x - 1, y) || !wet(x, y + 1) || !wet(x, y - 1)) { d[y][x] = 1; q.push([x, y]); }
    }
    for (let i = 0; i < q.length; i++) {
      const [x, y] = q[i];
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b; if (nx >= 0 && ny >= 0 && nx < m.w && ny < m.h && d[ny][nx] === -1) { d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); } }
    }
    m._depth = d; return d;
  }
  function waterLook(m, x, y, dx, dy, now) {
    const dep = Math.max(1, waterDepth(m)[y][x]);
    const land = (a, b) => { const nx = x + a, ny = y + b; return nx >= 0 && ny >= 0 && nx < m.w && ny < m.h && m.t[ny][nx] !== 'W' && m.t[ny][nx] !== 'Q'; };
    if (!m.dark && dep > 1) { bg.fillStyle = `rgba(14,48,104,${Math.min(0.45, (dep - 1) * 0.12)})`; bg.fillRect(dx, dy, TS, TS); }
    if (m.dark) { bg.fillStyle = `rgba(0,0,0,${Math.min(0.4, (dep - 1) * 0.15)})`; bg.fillRect(dx, dy, TS, TS); }
    // The shore: wet sand, then a line of foam that comes and goes.
    const foam = `rgba(255,255,255,${m.dark ? 0.12 : 0.4 + 0.18 * Math.sin(now / 700 + x + y)})`, wetc = m.dark ? 'rgba(0,0,0,.35)' : 'rgba(96,74,44,.42)';
    if (land(0, -1)) { bg.fillStyle = wetc; bg.fillRect(dx, dy, TS, 2); bg.fillStyle = foam; bg.fillRect(dx, dy + 2, TS, 1); }
    if (land(0, 1)) { bg.fillStyle = foam; bg.fillRect(dx, dy + TS - 2, TS, 1); bg.fillStyle = wetc; bg.fillRect(dx, dy + TS - 1, TS, 1); }
    if (land(-1, 0)) { bg.fillStyle = wetc; bg.fillRect(dx, dy, 2, TS); bg.fillStyle = foam; bg.fillRect(dx + 2, dy, 1, TS); }
    if (land(1, 0)) { bg.fillStyle = foam; bg.fillRect(dx + TS - 3, dy, 1, TS); bg.fillStyle = wetc; bg.fillRect(dx + TS - 2, dy, 2, TS); }
    // Rounded corners where land meets the water on two sides.
    const GROUND = { G: '#79c653', F: '#79c653', T: '#4b9a37', g: '#6bb548', R: '#79c653', S: '#efdca4', P: '#dcc28c', C: '#64534a', D: '#4e261c', c: '#32281f', '1': '#5a4a40', L: '#cfc8ba' };
    const corner = (cx, cy, sx, sy) => { const nb = (m.t[y + (sy > 0 ? -1 : 1)] || [])[x] || 'G'; bg.fillStyle = GROUND[nb] || (m.dark ? '#64534a' : '#79c653'); bg.beginPath(); bg.moveTo(cx, cy); bg.lineTo(cx + 5 * sx, cy); bg.quadraticCurveTo(cx, cy, cx, cy + 5 * sy); bg.closePath(); bg.fill(); bg.fillStyle = foam; bg.beginPath(); bg.moveTo(cx + 5 * sx, cy + 0.5 * sy); bg.quadraticCurveTo(cx + 1 * sx, cy + 1 * sy, cx + 0.5 * sx, cy + 5 * sy); bg.lineTo(cx + 1.5 * sx, cy + 5 * sy); bg.quadraticCurveTo(cx + 2 * sx, cy + 2 * sy, cx + 5 * sx, cy + 1.5 * sy); bg.fill(); };
    if (land(0, -1) && land(-1, 0)) corner(dx, dy, 1, 1);
    if (land(0, -1) && land(1, 0)) corner(dx + TS, dy, -1, 1);
    if (land(0, 1) && land(-1, 0)) corner(dx, dy + TS, 1, -1);
    if (land(0, 1) && land(1, 0)) corner(dx + TS, dy + TS, -1, -1);
    const hsh = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    // Lily pads on Crystal Lake, some in flower; a glint of light now and then.
    if (m.id === 'valley' && dep >= 2 && hsh % 9 === 0) {
      const px0 = dx + 3 + (hsh % 7), py0 = dy + 4 + ((hsh >> 3) % 6);
      bg.fillStyle = '#3f8a34'; bg.beginPath(); bg.ellipse(px0, py0, 3.5, 2.4, 0, 0.35, Math.PI * 2 - 0.05); bg.lineTo(px0, py0); bg.fill();
      bg.fillStyle = '#5fae4a'; bg.fillRect(px0 - 2, py0 - 1, 2, 1);
      if (hsh % 4 === 0) { bg.fillStyle = '#ffb3cf'; bg.fillRect(px0 - 1, py0 - 2, 2, 2); bg.fillStyle = '#fff4c2'; bg.fillRect(px0, py0 - 2, 1, 1); }
    }
    if (!m.dark && (hsh + Math.floor(now / 450)) % 37 === 0) { bg.fillStyle = 'rgba(255,255,255,.8)'; bg.fillRect(dx + (hsh % 12) + 2, dy + ((hsh >> 4) % 12) + 2, 2, 1); }
  }
  // Lava that glows onto the ground beside it, with a black crust along its banks (release 12f).
  function lavaLook(m, x, y, c, dx, dy, now) {
    const lav = (a, b) => { const nx = x + a, ny = y + b; return nx >= 0 && ny >= 0 && nx < m.w && ny < m.h && m.t[ny][nx] === '3'; };
    const glow = 0.22 + 0.08 * Math.sin(now / 500 + x * 0.7 + y);
    if (c === '3') {
      bg.fillStyle = '#2a0e08';
      if (!lav(0, -1)) bg.fillRect(dx, dy, TS, 2);
      if (!lav(0, 1)) bg.fillRect(dx, dy + TS - 2, TS, 2);
      if (!lav(-1, 0)) bg.fillRect(dx, dy, 2, TS);
      if (!lav(1, 0)) bg.fillRect(dx + TS - 2, dy, 2, TS);
      return;
    }
    if (c === 'Q') return;
    const sides = [[0, -1, dx, dy, TS, 5], [0, 1, dx, dy + TS - 5, TS, 5], [-1, 0, dx, dy, 5, TS], [1, 0, dx + TS - 5, dy, 5, TS]];
    for (const [a, b, gx, gy, gw, gh] of sides) if (lav(a, b)) { bg.fillStyle = `rgba(255,110,40,${glow})`; bg.fillRect(gx, gy, gw, gh); }
  }
  // Hot springs: a ring of rounded stones where the pool meets the ground, and steam rising and fading.
  function springLook(m, x, y, dx, dy, now) {
    const dry = (a, b) => { const nx = x + a, ny = y + b; return nx >= 0 && ny >= 0 && nx < m.w && ny < m.h && m.t[ny][nx] !== '5'; };
    const stone = (sx, sy) => { bg.fillStyle = '#2a2426'; bg.beginPath(); bg.ellipse(sx + 0.5, sy + 0.5, 2.6, 2, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#6a5e62'; bg.beginPath(); bg.ellipse(sx, sy, 2.4, 1.8, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#8a7e80'; bg.fillRect(sx - 1, sy - 1, 2, 1); };
    if (dry(0, -1)) for (let i = 2; i < TS; i += 5) stone(dx + i, dy + 1.5);
    if (dry(0, 1)) for (let i = 2; i < TS; i += 5) stone(dx + i, dy + TS - 2);
    if (dry(-1, 0)) for (let i = 2; i < TS; i += 5) stone(dx + 1.5, dy + i);
    if (dry(1, 0)) for (let i = 2; i < TS; i += 5) stone(dx + TS - 2, dy + i);
    const hsh = ((x * 2654435761) ^ (y * 40503)) >>> 0;
    if (hsh % 2 === 0) {
      const t = ((now / 2600) + (hsh % 97) / 97) % 1;
      bg.fillStyle = `rgba(255,255,255,${0.35 * (1 - t)})`;
      bg.beginPath(); bg.ellipse(dx + 4 + (hsh % 8) + Math.sin(now / 900 + hsh) * 2, dy + 10 - t * 14, 3 + t * 3, 2 + t * 2, 0, 0, Math.PI * 2); bg.fill();
    }
  }
  // Embers drifting up over the highlands.
  function embers(now, vw, vh) {
    for (let i = 0; i < 18; i++) {
      const sp = 0.012 + (i % 5) * 0.004, x = ((i * 97 + now * 0.01 * ((i % 3) + 1)) % (vw + 20)) - 10, y = vh - ((now * sp + i * 131) % (vh + 30)) + 10;
      const wob = Math.sin(now / 700 + i) * 4;
      bg.fillStyle = i % 3 ? 'rgba(255,150,60,.75)' : 'rgba(255,210,120,.85)';
      bg.fillRect(Math.round(x + wob), Math.round(y), i % 4 ? 1 : 2, i % 4 ? 1 : 2);
    }
  }
  // Cave walls with a real face where they meet the floor below, a lip where the floor is above, shade along their
  // feet, and small things on the floor: pebbles, stalagmites, glowing crystals and puddles.
  function caveLook(m, x, y, c, dx, dy, now) {
    const at = (a, b) => { const nx = x + a, ny = y + b; return nx < 0 || ny < 0 || nx >= m.w || ny >= m.h ? 'c' : m.t[ny][nx]; };
    const hsh = ((x * 2654435761) ^ (y * 40503)) >>> 0;
    const depths = m.z[y][x] === 'depths';
    if (c === 'c') {
      if (at(0, 1) !== 'c') { // the wall's face, seen from the floor below
        const g2 = bg.createLinearGradient(0, dy + 6, 0, dy + TS); g2.addColorStop(0, '#3a2e26'); g2.addColorStop(1, '#16100c');
        bg.fillStyle = g2; bg.fillRect(dx, dy + 6, TS, TS - 6);
        bg.fillStyle = '#4d3f34'; bg.fillRect(dx, dy + 6, TS, 1);
        bg.fillStyle = '#271e18'; for (let i = 0; i < 3; i++) bg.fillRect(dx + ((hsh >> (i * 3)) % 15), dy + 8, 1, 6 - i);
        if (hsh % 3 === 0) { bg.fillStyle = '#2b2119'; const sx = dx + 3 + (hsh % 9); bg.beginPath(); bg.moveTo(sx, dy + TS - 2); bg.lineTo(sx + 3, dy + TS - 2); bg.lineTo(sx + 1.5, dy + TS + 0.5); bg.fill(); }
        if (depths || hsh % 5 === 0) { bg.fillStyle = depths ? 'rgba(255,120,50,.35)' : 'rgba(120,200,255,.18)'; bg.fillRect(dx, dy + TS - 1, TS, 1); }
      }
      if (at(0, -1) !== 'c') { bg.fillStyle = '#56473b'; bg.fillRect(dx, dy, TS, 2); bg.fillStyle = '#6a5848'; bg.fillRect(dx, dy, TS, 1); }
      if (at(-1, 0) !== 'c') { bg.fillStyle = 'rgba(0,0,0,.35)'; bg.fillRect(dx, dy, 1, TS); }
      if (at(1, 0) !== 'c') { bg.fillStyle = 'rgba(255,230,200,.07)'; bg.fillRect(dx + TS - 1, dy, 1, TS); }
      return;
    }
    if (c !== 'C' && c !== 'D') return;
    // Shade at the foot of the walls.
    bg.fillStyle = 'rgba(0,0,0,.3)';
    if (at(0, -1) === 'c') bg.fillRect(dx, dy, TS, 3);
    if (at(-1, 0) === 'c') bg.fillRect(dx, dy, 2, TS);
    if (at(1, 0) === 'c') bg.fillRect(dx + TS - 2, dy, 2, TS);
    const by = dy + 4 + ((hsh >> 5) % 8), bx = dx + 2 + (hsh % 10);
    if (hsh % 11 === 0) { // pebbles
      bg.fillStyle = '#4a3c32'; bg.fillRect(bx, by + 2, 3, 1); bg.fillRect(bx + 5, by + 1, 2, 1);
      bg.fillStyle = '#8a7867'; bg.fillRect(bx, by + 1, 2, 1); bg.fillRect(bx + 5, by, 2, 1);
    } else if (hsh % 17 === 0 && at(0, -1) === 'c') { // a stalagmite against the wall
      bg.fillStyle = depths ? '#3a1a12' : '#4a3d33'; bg.beginPath(); bg.moveTo(bx, dy + 13); bg.lineTo(bx + 5, dy + 13); bg.lineTo(bx + 2.5, dy + 3); bg.fill();
      bg.fillStyle = depths ? '#5e2c1e' : '#6d5b4c'; bg.fillRect(bx + 1, dy + 7, 1, 5);
    } else if (hsh % 23 === 0) { // crystals that glow, slowly
      const a = 0.55 + 0.3 * Math.sin(now / 800 + hsh);
      const col = depths ? `rgba(255,150,60,${a})` : hsh % 2 ? `rgba(140,210,255,${a})` : `rgba(190,150,255,${a})`;
      bg.fillStyle = col; bg.beginPath(); bg.moveTo(bx, by + 4); bg.lineTo(bx + 1.5, by - 2); bg.lineTo(bx + 3, by + 4); bg.fill();
      bg.beginPath(); bg.moveTo(bx + 2, by + 4); bg.lineTo(bx + 4.5, by); bg.lineTo(bx + 5.5, by + 4); bg.fill();
      bg.fillStyle = 'rgba(255,255,255,.6)'; bg.fillRect(bx + 1, by, 1, 2);
    } else if (!depths && hsh % 29 === 0) { // a puddle from the dripping roof
      bg.fillStyle = 'rgba(30,60,80,.55)'; bg.beginPath(); bg.ellipse(bx + 3, by + 2, 4, 1.6, 0, 0, Math.PI * 2); bg.fill();
      bg.fillStyle = 'rgba(160,210,230,.35)'; bg.fillRect(bx + 1, by + 1, 2, 1);
    }
  }
  // Things that stand up from the ground, drawn after the ground and sorted by how far down they are.
  const props = new Map();
  function prop(kind, v) {
    const key = kind + v; if (props.has(key)) return props.get(key);
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const px = (x, y, col, w = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, w, hh); };
    const circ = (x, y, rr, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); };
    if (kind === 'cavemouth') { // a rock arch round a dark opening; the opening sits over the cave tile
      c.width = 40; c.height = 30;
      // The outcrop: stacked boulders, lit from the top left.
      for (const [x, y, rr, col] of [[6, 18, 8, '#7b634f'], [33, 18, 8, '#7b634f'], [10, 9, 8, '#8a705a'], [29, 9, 8, '#8a705a'], [20, 6, 10, '#937963'], [20, 4, 8, '#a08670']]) { circ(x, y, rr, col); circ(x - 2, y - 2, rr - 3, 'rgba(255,240,220,.12)'); }
      g.fillStyle = '#6a5442'; g.fillRect(2, 22, 36, 8);
      // The opening: darkest deep inside.
      const grd = g.createRadialGradient(20, 30, 1, 20, 26, 14); grd.addColorStop(0, '#000'); grd.addColorStop(0.7, '#0d0907'); grd.addColorStop(1, '#2a1d14');
      g.fillStyle = grd; g.beginPath(); g.moveTo(10, 30); g.lineTo(10, 22); g.quadraticCurveTo(11, 12, 20, 11); g.quadraticCurveTo(29, 12, 30, 22); g.lineTo(30, 30); g.closePath(); g.fill();
      // Rim stones and a few hanging points.
      g.strokeStyle = '#b29a82'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(10, 29); g.lineTo(10, 22); g.quadraticCurveTo(11, 12, 20, 11); g.quadraticCurveTo(29, 12, 30, 22); g.lineTo(30, 29); g.stroke();
      for (const [x, l] of [[15, 3], [19, 4], [24, 3], [27, 2]]) { g.fillStyle = '#5a4636'; g.beginPath(); g.moveTo(x - 1, 13); g.lineTo(x + 1, 13); g.lineTo(x, 13 + l); g.fill(); }
      for (const [x, y] of [[4, 27], [35, 26], [8, 28]]) { circ(x, y, 2, '#9c846c'); circ(x - 0.5, y - 0.5, 1, '#c0aa92'); }
      props.set(key, c); return c;
    }
    if (kind === 'tree') {
      c.width = 20; c.height = 28;
      g.globalAlpha = 0.25; g.fillStyle = '#000'; g.beginPath(); g.ellipse(10, 26, 7, 2.5, 0, 0, 7); g.fill(); g.globalAlpha = 1;
      px(8, 18, '#6b4424', 4, 8); px(8, 18, '#865a30', 1, 8);
      const kind = [0, 0, 1, 2, 0, 1, 3, 4][v % 8];
      // A clump of leaves: a dark rim, its colour, light on its upper left, a few darker leaves.
      const clump = (x, y, rr, dk, mid, lt) => { circ(x + 0.6, y + 0.8, rr + 0.7, dk); circ(x, y, rr, mid); circ(x - rr * 0.35, y - rr * 0.35, rr * 0.5, lt); px(Math.round(x + rr * 0.3), Math.round(y + rr * 0.2), dk, 1, 1); };
      const crown = (pts, dk, mid, lt) => { pts.slice().sort((a, b) => a[1] - b[1]).forEach(([x, y, rr]) => clump(x, y, rr, dk, mid, lt)); };
      if (kind === 1) { // a pine: tiers of needled branches with ragged edges, dark below, light above
        px(9, 18, '#4a2e1a', 3, 8); px(9, 18, '#6a4428', 1, 8);
        for (let i = 0; i < 4; i++) {
          const top = 1 + i * 4, bot = 11 + i * 3, half = 3.5 + i * 2;
          g.fillStyle = '#10301c'; g.beginPath(); g.moveTo(10, top - 1); for (let k = 0; k <= 6; k++) { const t2 = k / 6; g.lineTo(10 - half - 1 + t2 * (half + 1) * 2, bot + 1 + (k % 2 ? 1.5 : 0)); } g.closePath(); g.fill();
          g.fillStyle = '#21502e'; g.beginPath(); g.moveTo(10, top); for (let k = 0; k <= 6; k++) { const t2 = k / 6; g.lineTo(10 - half + t2 * half * 2, bot + (k % 2 ? 1.2 : 0)); } g.closePath(); g.fill();
          g.fillStyle = '#3a7444'; g.beginPath(); g.moveTo(10, top + 1); g.lineTo(10 - half + 1.5, bot - 1); g.lineTo(9.5, bot - 2); g.fill();
          px(10 + Math.round(half / 2), bot - 1, '#143a22', 1, 1);
        }
      } else if (kind === 2) { // a birch: a slim white trunk with dark marks, an airy light-green crown
        px(9, 12, '#e8e4dc', 3, 14); px(9, 12, '#ffffff', 1, 14); px(10, 15, '#3a3530', 2, 1); px(9, 19, '#3a3530', 2, 1); px(10, 23, '#3a3530', 1, 1); px(7, 14, '#d8d2c8', 2, 1);
        crown([[10, 5, 3.6], [6, 8, 3.4], [14, 8, 3.4], [8, 12, 3.2], [13, 12, 3.2], [10, 9, 3.6]], '#3a6a2a', '#6aa84a', '#9ccc6a');
      } else if (kind === 3) { // a cypress: tall and narrow, stacked dark clumps
        px(9, 22, '#5a3a20', 2, 4);
        crown([[10, 3, 2.6], [9, 6, 3.2], [11, 9, 3.4], [9, 12, 3.6], [11, 15, 3.6], [10, 18, 3.4]], '#132e1c', '#2a5a34', '#3f7a46');
      } else if (kind === 4) { // a maple in early autumn: muted rust and amber among green
        px(9, 17, '#5a3a22', 3, 9); px(7, 15, '#5a3a22', 2, 3); px(12, 14, '#5a3a22', 2, 3); px(8, 25, '#5a3a22', 1, 1); px(12, 25, '#5a3a22', 1, 1);
        // Mostly green, turning at the top: a few muted rust clumps among the leaves.
        crown([[5, 9, 3.8], [15, 9, 3.8], [7, 13, 3.6], [13, 13, 3.6], [10, 10, 4.2]], '#1a4420', '#3a6e30', '#5a8e44');
        clump(10, 5, 3.8, '#4a2616', '#8e4a26', '#b8703a'); clump(6, 7, 2.6, '#4a2616', '#a0582c', '#c8803e'); clump(14, 6, 2.4, '#3a3a18', '#8a7a2a', '#b0a040');
      } else { // an oak: a broad crown of leaf clumps over a branching trunk with roots
        px(9, 16, '#5a3a22', 3, 10); px(9, 16, '#7a5232', 1, 10); px(6, 15, '#5a3a22', 3, 2); px(12, 14, '#5a3a22', 3, 2); px(7, 25, '#5a3a22', 2, 1); px(12, 25, '#5a3a22', 2, 1);
        const shade = v % 2 ? ['#163f22', '#2f6e36', '#4f9448'] : ['#183f20', '#346f33', '#5a9a46'];
        crown([[10, 4, 4.2], [5, 7, 3.8], [15, 7, 3.8], [3, 12, 3.4], [17, 12, 3.4], [7, 12, 4.2], [13, 12, 4.2], [10, 9, 4.6], [10, 15, 3.4]], ...shade);
      }
    } else if (kind === 'bush') {
      c.width = 16; c.height = 16;
      circ(8, 10, 6.5, '#245f2c'); circ(8, 9.5, 6, '#3a8a3f'); circ(6, 7, 2.6, '#5fb35a'); px(4, 9, '#e8584a'); px(11, 11, '#e8584a');
    } else if (kind === 'rock') {
      c.width = 16; c.height = 16;
      g.fillStyle = '#5c5650'; g.beginPath(); g.ellipse(8, 10, 7, 5.5, 0, 0, 7); g.fill(); g.fillStyle = '#8f877e'; g.beginPath(); g.ellipse(7, 8.5, 5.5, 4, 0, 0, 7); g.fill(); px(4, 6, '#b4aca2', 3, 1);
    } else if (kind === 'sign') {
      c.width = 16; c.height = 18;
      px(7, 9, '#6b4424', 2, 8); px(2, 3, '#4a2e18', 12, 8); px(3, 4, '#c08a4e', 10, 6); px(4, 5, '#8a5d30', 8, 1); px(4, 7, '#8a5d30', 6, 1);
    } else if (kind === 'chair') {
      // A modern chair: a teal cushion on a thin steel frame.
      c.width = 16; c.height = 16;
      px(3, 12, '#9aa3b5', 1, 4); px(12, 12, '#9aa3b5', 1, 4); px(2, 2, '#1f8a8a', 12, 6); px(2, 2, '#2fb3b3', 12, 2); px(2, 8, '#26a0a0', 12, 4); px(2, 11, '#156b6b', 12, 1);
    } else if (kind === 'table') {
      c.width = 16; c.height = 16;
      px(2, 5, 'rgba(180,220,240,.85)', 12, 6); px(2, 5, '#e8f6ff', 12, 1); px(7, 11, '#9aa3b5', 2, 5); px(4, 6, '#f2c94c', 2, 2); px(9, 7, '#e33', 3, 2);
    } else if (kind === 'vending') {
      c.width = 16; c.height = 26;
      px(1, 0, '#c0393b', 14, 26); px(2, 1, '#e05a5c', 12, 2); px(3, 4, '#1c1f2b', 7, 14); for (let y = 5; y < 17; y += 4) { px(4, y, '#3b8fe5', 2, 2); px(7, y, '#f2c94c', 2, 2); } px(11, 5, '#e8e8f0', 2, 6); px(11, 13, '#1c1f2b', 2, 2); px(3, 20, '#1c1f2b', 10, 3);
    } else if (kind === 'plant') {
      c.width = 16; c.height = 20;
      px(4, 13, '#a8582a', 8, 6); px(4, 13, '#c9743f', 8, 2);
      circ(8, 9, 6, '#2f7d3c'); circ(6, 7, 3, '#4ea34e'); circ(11, 10, 3, '#3a8a3f');
    }
    props.set(key, c); return c;
  }
  const buildingArt = new Map();
  const FLAT_KINDS = new Set(['home1', 'home2', 'home3', 'home4', 'home5', 'home6', 'home7', 'home8', 'ramen', 'general', 'takoyaki', 'sushi', 'taiyaki', 'yakitori', 'boba', 'minerals', 'ores', 'fossils', 'charms', 'billboard', 'shrine']);
  const KEEP_FLAT = (b, m) => FLAT_KINDS.has(b.kind) || (m.z[b.y] && m.z[b.y][b.x] === 'hoshiyuki') || (m.z[b.y + b.h - 1] && m.z[b.y + b.h - 1][b.x] === 'hoshiyuki');
  // The village's buildings, each drawn to look like what it is (the owner, 21 Nov 2026): the Poké Center a clinic,
  // the Pokémart a shop, the Training Center a big modern building; the Lab and the house keep their roofs.
  function building(b) {
    if (window.WARegion && window.WARegion.isHouse && window.WARegion.isHouse(b.kind)) return window.WARegion.house(b);
    if (window.WATown && window.WATown.isTown(b.kind)) return window.WATown.building(b);
    const key = b.kind + b.w + b.h; if (buildingArt.has(key)) return buildingArt.get(key);
    const W = b.w * 16, H = b.h * 16 + (b.kind === 'training' ? 20 : 14);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const px = (x, y, col, w = 1, hh = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, hh); };
    const dx = (b.door[0] - b.x) * 16;
    const glassDoor = (x, w, top) => { px(x - 1, top - 1, '#4a4f5e', w + 2, H - top); px(x, top, '#8fd0f0', w, H - top - 2); px(x + w / 2 - 0.5, top, '#4a4f5e', 1, H - top - 2); px(x + 1, top + 1, 'rgba(255,255,255,.6)', 2, H - top - 5); px(x + w / 2 + 1, top + 1, 'rgba(255,255,255,.4)', 1, H - top - 5); };
    const pokeball = (cx, cy, r) => { g.fillStyle = '#16131c'; g.beginPath(); g.arc(cx, cy, r + 1, 0, 7); g.fill(); g.fillStyle = '#e03a3e'; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI); g.fill(); px(cx - r, cy - 0.5, '#16131c', r * 2, 1); g.fillStyle = '#16131c'; g.beginPath(); g.arc(cx, cy, 2, 0, 7); g.fill(); px(cx - 1, cy - 1, '#fff', 2, 2); };
    const GLYPH = { A: '010101111101101', C: '011100100100011', E: '111100110100111', 'É': '111100110100111', G: '011100101101011', I: '111010010010111', K: '101101110101101', M: '101111101101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', R: '110101110101101', T: '111010010010010', ' ': '000000000000000' };
    // Sign letters, 3×5 pixels each, centred on (x, y).
    const text = (s, x, y, col) => {
      const w = s.length * 4 - 1; let cx = Math.round(x - w / 2); const top = Math.round(y - 2.5);
      g.fillStyle = col;
      for (const ch of s) {
        const bits = GLYPH[ch] || GLYPH[' '];
        for (let i = 0; i < 15; i++) if (bits[i] === '1') g.fillRect(cx + (i % 3), top + Math.floor(i / 3), 1, 1);
        if (ch === 'É') g.fillRect(cx + 1, top - 2, 1, 1);
        cx += 4;
      }
    };
    if (b.kind === 'center') {
      // A clinic: white walls, a red roof band with a Poké Ball, red crosses, wide sliding glass doors.
      const top = 12;
      px(0, top, '#f4f1ea', W, H - top); px(0, H - 3, '#d9d2c4', W, 3);
      px(0, 2, '#d8423c', W, top); px(0, 2, '#f06a60', W, 2); px(0, top - 1, '#a82c28', W, 2);
      pokeball(12, 8, 6);
      text('POKÉ CENTER', W / 2 + 6, 8, '#ffffff');
      px(0, top + 1, '#e03a3e', W, 2);
      for (const x of [6, W - 20]) { px(x, top + 7, '#5a8be0', 14, 10); px(x, top + 7, '#bfe0ff', 14, 3); px(x + 5, top + 9, '#e03a3e', 4, 8); px(x + 3, top + 11, '#e03a3e', 8, 4); px(x + 6, top + 10, '#fff', 2, 6); px(x + 4, top + 12, '#fff', 6, 2); }
      px(dx - 3, top + 4, '#e03a3e', 22, 3); px(dx - 3, top + 4, '#f06a60', 22, 1);
      glassDoor(dx - 1, 18, top + 8);
    } else if (b.kind === 'mart') {
      // A shop: a blue sign band saying MART, a striped awning, a display window of balls and potions, a glass door.
      const top = 12;
      px(0, top, '#f4f1ea', W, H - top); px(0, H - 3, '#d9d2c4', W, 3);
      px(0, 2, '#2652a8', W, top); px(0, 2, '#3a72d8', W, 2);
      px(W / 2 - 13, 4, '#ffffff', 26, 9); text('MART', W / 2, 8.5, '#2652a8');
      for (let x = 0; x < W; x += 6) { px(x, top + 2, x % 12 ? '#ffffff' : '#3a72d8', 6, 5); }
      px(0, top + 7, '#2652a8', W, 1);
      const wx = dx > W / 2 ? 4 : dx + 20, ww = W - 20 - 8;
      px(wx, top + 10, '#4a4f5e', Math.min(ww, 44), 16); px(wx + 1, top + 11, '#cfe8ff', Math.min(ww, 44) - 2, 14);
      for (let k = 0; k < 4; k++) { const ix = wx + 4 + k * 10; if (ix > wx + Math.min(ww, 44) - 8) break; if (k % 2) { px(ix, top + 16, '#7b3fb5', 4, 7); px(ix + 1, top + 14, '#c9cbd8', 2, 2); } else { g.fillStyle = '#e33'; g.beginPath(); g.arc(ix + 3, top + 19, 3, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ix + 3, top + 19, 3, 0, Math.PI); g.fill(); } }
      glassDoor(dx + 1, 14, top + 10);
    } else if (b.kind === 'training') {
      // A modern two-storey building: glass floors, a flat roof with a lit sign, pillars and a canopy over glass doors.
      const top = 10;
      px(0, top, '#5d6b78', W, H - top); px(0, top, '#748392', W, 2);
      px(2, 1, '#2c7a42', W - 4, top); px(2, 1, '#3fa05a', W - 4, 2); px(W / 2 - 34, 2, '#16131c', 68, 8); text('TRAINING CENTER', W / 2, 6, '#9be37a');
      for (const row of [top + 5, top + 23]) for (let x = 6; x < W - 10; x += 14) { if (row > top + 20 && Math.abs(x + 5 - (dx + 8)) < 16) continue; px(x, row, '#2a3644', 11, 13); px(x + 1, row + 1, '#7fc0e8', 9, 11); px(x + 1, row + 1, '#bfe4fa', 9, 3); px(x + 5, row + 1, '#2a3644', 1, 11); }
      px(0, top + 20, '#3fa05a', W, 2);
      for (const x of [dx - 6, dx + 20]) px(x, top + 22, '#c9cbd8', 3, H - top - 25);
      px(dx - 8, top + 22, '#16131c', 32, 3); px(dx - 8, top + 22, '#3fa05a', 32, 1);
      glassDoor(dx - 1, 18, top + 27);
      px(0, H - 3, '#3a4552', W, 3);
    } else {
      // The Lab and the house keep their sloped roofs.
      const roof = { lab: ['#8a96a8', '#646f82'], house: ['#d87a3a', '#a8582a'] }[b.kind] || ['#8a96a8', '#646f82'];
      const wallH = Math.round(H * 0.5);
      px(2, H - wallH, '#f2ede2', W - 4, wallH - 1); px(2, H - 4, '#cfc7b6', W - 4, 3);
      g.fillStyle = roof[1]; g.beginPath(); g.moveTo(0, H - wallH + 2); g.lineTo(6, 2); g.lineTo(W - 6, 2); g.lineTo(W, H - wallH + 2); g.fill();
      g.fillStyle = roof[0]; g.beginPath(); g.moveTo(3, H - wallH); g.lineTo(8, 4); g.lineTo(W - 8, 4); g.lineTo(W - 3, H - wallH); g.fill();
      for (let y = 8; y < H - wallH; y += 5) px(6, y, roof[1], W - 12, 1);
      for (let x = 8; x < W - 12; x += 18) if (Math.abs(x + 5 - (dx + 8)) > 12) { px(x, H - wallH + 7, '#5a7ad8', 10, 8); px(x, H - wallH + 7, '#9ec3ff', 10, 3); px(x - 1, H - wallH + 15, '#8a7a66', 12, 1); }
      px(dx + 3, H - 17, '#4a3a2e', 10, 14); px(dx + 4, H - 16, '#8a5d30', 8, 13); px(dx + 7, H - 16, '#e8e8e8', 2, 13);
    }
    buildingArt.set(key, c); return c;
  }

  // ---------------------------------------------------------------- Pokémon on the map
  // The small menu pictures (Generation 7 icons, up to No. 807), or the plain picture made small after that.
  const icons = new Map();
  function monIcon(id, shiny) {
    // The small icons only come in normal colours: a shiny one is drawn from its shiny picture (the owner, 21 Nov
    // 2026: Selhio's green shiny Trapinch looked like a plain one on the map).
    if (shiny) {
      const k = `${id}s`; if (icons.has(k)) return icons.get(k);
      const im = new Image(); im.big = true; im.shinyBig = true; im.dex = id; im.shinyMon = true; im.src = spr(id, { shiny: true }); icons.set(k, im); return im;
    }
    if (icons.has(id)) return icons.get(id);
    const im = new Image(); im.dex = id;
    im.onerror = () => { if (!im.big) { im.big = true; im.src = spr(id); } };
    im.src = id <= 807 ? `${SPR}/versions/generation-vii/icons/${id}.png` : (im.big = true, spr(id));
    icons.set(id, im); return im;
  }
  function drawIcon(im, x, y, shiny, now) {
    if (!im.complete || !im.naturalWidth) return;
    if (im.shinyBig) { bg.drawImage(im, x + 8 - 20, y + 17 - 34, 40, 40); }
    else if (im.big) { bg.imageSmoothingEnabled = true; bg.drawImage(im, x + 8 - 15, y + 16 - 28, 30, 30); bg.imageSmoothingEnabled = false; }
    else bg.drawImage(im, Math.round(x + 8 - im.naturalWidth / 2), Math.round(y + 17 - im.naturalHeight));
    if (shiny) { const s = Math.floor(now / 250) % 3; bg.fillStyle = '#fff6b0'; bg.fillRect(x + 2 + s * 4, y - 6 + s, 2, 2); bg.fillRect(x + 12 - s * 3, y - 2 - s, 1, 1); }
  }
  // Pokémon as creatures (release 17d, static/wild-mons.js): sized by their real height against the trainer, their own
  // idle animation (breathing, blinking), walking, flying, floating, slithering or hopping by their body.
  let dexIndex = null;
  const byDex = (dex) => { if (!D || !D.species) return null; if (!dexIndex) { dexIndex = {}; for (const s of Object.values(D.species)) if (!dexIndex[s.id]) dexIndex[s.id] = s; } return dexIndex[dex] || (typeof dex === 'string' && dex.startsWith('female/') ? dexIndex[dex.slice(7)] || null : null); }; // (release 29d: a female form's picture is still its kind)
  const MONS = window.WAMons ? window.WAMons.create({ species: byDex, strip: (key) => `${API}/strip/${key}`, walk: (dex) => `${API}/walk/${dex}?v=42`, still: (dex, shiny, back) => spr(dex, { shiny, back }), hd: (dex, shiny) => (Number(dex) === 10084 ? `${SPR}/other/official-artwork/${shiny ? 'shiny/' : ''}10084.png` : `${SPR}/other/home/${shiny ? 'shiny/' : ''}${dex}.png`), model: `${API}/model`, zoom: () => view.k, sheetWorker: `${API}/js/wild-sheets.js?v=1` }) : null; // (release 43: `zoom`, the screen pixels per map pixel; `sheetWorker`, the helper that makes the moving sheets ready; release 29d: `hd`, the big ones' sharp pictures; 33b: `model`, its 3D model)
  // Indoors and in yards the biggest are held to the room there is (about two and a quarter tiles).
  const ROOM_CAP = 36;
  // The Buddy: it faces the way it walks (the menu picture faces left, so it is mirrored for right; its back for up),
  // steps along when it has feet and floats when it hasn't.
  const FEET = new Set(['upright', 'quadruped', 'humanoid', 'armor', 'legs']);
  const backs = new Map();
  function backPic(id, shiny) {
    const k = `${id}${shiny ? 's' : ''}`; if (backs.has(k)) return backs.get(k);
    const holder = { ready: false, c: null };
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        // Cut the empty space around it, then halve it pixel by pixel (the 96-pixel back to the menu picture's size).
        const t = document.createElement('canvas'); t.width = im.naturalWidth; t.height = im.naturalHeight;
        const tx = t.getContext('2d'); tx.drawImage(im, 0, 0);
        const d = tx.getImageData(0, 0, t.width, t.height).data;
        let x0 = t.width, y0 = t.height, x1 = -1, y1 = -1;
        for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) if (d[(y * t.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
        if (x1 < 0) return;
        const w = x1 - x0 + 1, hgt = y1 - y0 + 1, s = Math.min(1, 21 / Math.max(w, hgt));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(hgt * s));
        const cx = c.getContext('2d'); cx.imageSmoothingEnabled = false; cx.drawImage(t, x0, y0, w, hgt, 0, 0, c.width, c.height);
        holder.c = c; holder.ready = true;
      } catch (_) { /* no picture: the menu picture is used */ }
    };
    im.src = spr(id, { back: true, shiny }); backs.set(k, holder); return holder;
  }
  function drawBuddy(bud, x, y, now, st = B) {
    // Release 19j: with its body (`st`), so its legs keep time with its steps, it turns round naturally, flies at its height.
    if (MONS && MONS.draw(bg, bud.dex, bud.shiny, x, y, { moving: st.moving, dir: st.dir, back: st.dir === 'up', flip: st.dir === 'right', seed: dnaSeed(bud), far: indiv(bud), traits: window.WAMons && window.WAMons.traits ? window.WAMons.traits(bud) : null, cap: map().indoor ? ROOM_CAP : 0, body: st, prio: 100 }, now)) return;
    const float = !FEET.has(bud.shape || '');
    const lift = float ? 3 + Math.round(Math.sin(now / 260) * 2) : (st.moving && Math.floor(now / 110) % 2 ? 1 : 0);
    // A shadow on the ground; smaller under a Pokémon in the air.
    bg.globalAlpha = 0.25; bg.fillStyle = '#000'; bg.beginPath(); bg.ellipse(x + 8, y + 15, float ? 4 : 5, float ? 1.2 : 1.6, 0, 0, Math.PI * 2); bg.fill(); bg.globalAlpha = 1;
    if (st.dir === 'up') {
      const b = backPic(bud.dex, bud.shiny);
      if (b.ready) { bg.drawImage(b.c, x + 8 - b.c.width / 2, y + 16 - b.c.height - lift); if (bud.shiny) drawIcon({ complete: false }, x, y, true, now); return; }
    }
    const im = monIcon(bud.dex, bud.shiny);
    if (!im.complete || !im.naturalWidth) return;
    if (st.dir === 'right') { bg.save(); bg.translate(x * 2 + 16, 0); bg.scale(-1, 1); drawIcon(im, x, y - lift, bud.shiny, now); bg.restore(); }
    else drawIcon(im, x, y - lift, bud.shiny, now);
  }
  function drawRing(x, y, col, now) {
    const r = 7 + (Math.floor(now / 200) % 2);
    bg.globalAlpha = 0.55; bg.strokeStyle = col; bg.lineWidth = 1.5; bg.beginPath(); bg.ellipse(x + 8, y + 15, r, r * 0.38, 0, 0, Math.PI * 2); bg.stroke(); bg.globalAlpha = 1;
  }
  function drawBang(x, y, now) {
    if (Math.floor(now / 400) % 2) return;
    bg.fillStyle = '#16131c'; bg.fillRect(x + 4, y - 22, 8, 10); bg.fillStyle = '#fff'; bg.fillRect(x + 5, y - 21, 6, 8); bg.fillStyle = '#e33'; bg.fillRect(x + 7, y - 20, 2, 4); bg.fillRect(x + 7, y - 15, 2, 1);
  }

  // The ground a square shows (release 38: taken out of the map loop so the new art can look at a square's neighbours).
  window.WAGroundOf = (m, x, y) => groundOf(m, x, y);   // (release 40: for the map check)
  function groundOf(m, x, y) {
    const k = y * m.w + x; if (m._gc && m._gc[k] !== undefined && m._gcT && m._gcT[k] === m.t[y][x]) return m._gc[k];
    const c = m.t[y][x], ember = m.id === 'emberfall';
    let ground = c;
    if (c === 'E' || c === 'B' || c === 'Y' || c === 'H' || c === 'O' || c === 'y') ground = m.id === 'emberfall' ? '1' : m.id === 'azure' ? 'S' : 'G';
    if (c === 'f') ground = 'S';
    if (c === 'M' && window.WAArt && window.WAArt.hasMountains(m)) ground = 'G';   // release 40: under a drawn mountain
    // release 39-40 (the owner: "the floor where the signs stood is always grass"): a tree, a bush, a sign or a building
    // stands on the ground round it (a path, the paving, a lawn), never on a square of the region's plain ground
    if ('EBYyHO'.includes(c) && !m.indoor && !m.hall && !(m.z && m.z[y] && m.z[y][x] === 'hoshiyuki')) {
      const tally = {}; let best = null;
      const plain = (n) => !!n && 'GgFTRPLSd6912{}XxCD7U'.includes(n);   // real ground only (never a palm, a lantern or a post)
      if (c === 'H' || c === 'O') {   // a building: the ground round it, looking out each way past its walls
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { for (let r = 1; r < 14; r++) { const n = m.t[y + b * r] && m.t[y + b * r][x + a * r]; if (n === 'H' || n === 'O') continue; if (plain(n)) { tally[n] = (tally[n] || 0) + 1; if (!best || tally[n] > tally[best]) best = n; } break; } }
      } else for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const n = m.t[y + b] && m.t[y + b][x + a]; if (!plain(n)) continue; tally[n] = (tally[n] || 0) + (a && b ? 1 : 2); if (!best || tally[n] > tally[best]) best = n; }
      if (best) ground = best === 'T' ? 'G' : best;
    }
    if ((c === 'H' || c === 'O') && (m.z[y][x] === 'village' || m.z[y][x] === 'cinderpeak')) ground = 'L';
    if ((c === 'H' || c === 'O') && m.city) ground = 'L';                              // paving under the city's buildings (release 38d)
    if (ember && c === 'M') ground = 'eM';
    if (ember && c === 'Q') ground = 'eQ';
    if (ember && c === '%') ground = '1';
    if (ember && c === 'E' && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => { const n = m.t[y + b] && m.t[y + b][x + a]; return n === 'E' || n === '4' || n === 'M' || n === undefined; }).length >= 2) ground = 'eF'; // the forest floor, where trees stand together
    if (c === 'p' || c === 'q' || c === 'j' || c === 'v') ground = m.indoor ? 'w' : window.WATown.ground(m, x, y);
    if (window.WATown.PROP_OF[c]) ground = window.WATown.ground(m, x, y);
    if (c === 'Z' && y >= 2) ground = 'z';
    if (m.lab && c === '*') ground = 'L'; // release 23a: the Genetics Lab's machines and tanks stand on its floor
    if (c === 'K') ground = m.dark ? (m.z[y][x] === 'depths' ? 'D' : 'C') : m.id === 'emberfall' ? '1' : 'M';
    if (c === 'W' && m.dark) ground = 'cw';
    if (ground === 'L' && m.id === 'emberfall') ground = m.z[y] && m.z[y][x] === 'cinderpeak' ? 'ecL' : 'eL';   // release 39: Cinderpeak's square in a darker stone, one with its basalt walks
    if (c === '8' && m.id === 'obsidian') ground = '7';                                // release 38g: the crystals are drawn standing on it
    if (c === '~' || c === '^') ground = m.id === 'obsidian' ? '7' : m.dark ? 'C' : m.id === 'emberfall' ? '1' : 'G';
    if (c === '=') ground = (m.under && m.under[`${x},${y}`]) || 'G'; // a gateway's post stands on the ground that was there (release 19l)
    if (m.station && c === 'Q') ground = 'sQ';
    if (m.station && c === 'Z') ground = y + 1 < m.h && m.walk(x, y + 1) ? 'sF' : 'sZ'; // the station's timber walls                                        // the station's stair (release 20e)
    if (c === '|') ground = 'G';                                                        // under a cable car pylon
    if (m.snowy && (c === ',' || c === '&')) ground = m.z[y][x] === 'hoshiyuki' || m.z[y][x] === 'snowcrest' ? 'L' : 'G'; // lanterns, igloos (release 20f)
    if (m.snowy && (c === 'K' || c === '*' || c === '<')) ground = m.z[y][x] === 'snowcrest' ? 'L' : 'G'; // boulders and snowmen stand on snow (release 20c)
    if (m.snowy && SNOWY[ground]) ground = SNOWY[ground];
    if (m.marsh && (c === ',' || c === '~' || c === 'K')) ground = m.z[y][x] === 'murkhollow' ? 'L' : 'G';
    if (m.marsh && MARSH[ground]) ground = MARSH[ground];
    if (m.desert && DESERT[ground] && !(m.green && m.green.has(y * m.w + x))) ground = DESERT[ground]; // (release 29e: the oasis and the hidden valley stay green)
    if (m.celestial && CELESTIAL[ground]) ground = CELESTIAL[ground];
    if (m.city && (c === 'K' || c === '~' || c === '|')) ground = m.z[y][x] === 'rustbelt' ? 'S' : c === 'K' && m.z[y][x] === 'circuit_park' ? 'G' : 'L';   // (release 45: the park's boulders on the grass)
    if (m.city && c === 'f' && m.roadGrid && x <= m.roadGrid.blvd + 3) ground = 'L';  // release 25a: palms along the promenade
    if (m.city && CITYGROUND[ground] && !(ground === 'S' && m.roadGrid && x > m.roadGrid.blvd + 1)) ground = CITYGROUND[ground];
    if (ground === 'cL' && m.plaza && x >= m.plaza[0] && x <= m.plaza[2] && y >= m.plaza[1] && y <= m.plaza[3]) ground = 'vL';   // release 45: the square's own paving
    if (ground === 'cL' && m.shibPlaza && x >= m.shibPlaza[0] && x <= m.shibPlaza[2] && y >= m.shibPlaza[1] && y <= m.shibPlaza[3]) ground = 'sL';   // release 46: the scramble plaza
    if (ground === 'cL' && m.brick && m.brick.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) ground = 'bL';
    // release 48 (the owner: "Pier bricks should only be applied to small narrow walking path beside the roads. So the walking
    // path is highlighted - not the entire city. Dont add pier bricks on grassy area or parks"): the pier's brick only on the
    // pavement strips along the roads (within two squares of one), never in the parks, the desert park or the squares
    if (ground === 'cL' && m.city && !/^(circuit_park|rustbelt|ironport)$/.test((m.z[y] && m.z[y][x]) || '') && !(x >= 114 && y >= 118)) {
      const rd = (a, b) => { const r = m.t[b]; const t = r && r[a]; return t === 'A' || t === 'J'; };
      if (rd(x - 1, y) || rd(x + 1, y) || rd(x, y - 1) || rd(x, y + 1) || rd(x - 2, y) || rd(x + 2, y) || rd(x, y - 2) || rd(x, y + 2)) ground = 'bL';
    }   // release 46: the pier's brick floor // (the beach keeps its own sand)               // release 20a: the tundra in snow and ice
    if (m.icy) ground = ground === 'c' ? 'ic' : 'CDK~'.includes(ground) ? 'iC' : ground;
    if (m.keep) { // release 19k: the keep's own stone, carpet and walls
      if (c === 'Z') ground = y + 1 < m.h && m.walk(x, y + 1) ? 'kF' : 'kZ';
      else if (c === 'D') ground = 'kD';
      else if (c === 'r') ground = 'kr';
      else if (c !== 'e') ground = 'kL';
    }
    if (!m._gc) { m._gc = new Array(m.w * m.h); m._gcT = new Array(m.w * m.h); }
    m._gc[k] = ground; m._gcT[k] = c; return ground;
  }
  // ---------------------------------------------------------------- the world
  const view = { S: 3, dpr: 1, bw: 0, bh: 0 };
  const out = CAN.getContext('2d', { alpha: false });
  const bg = out;
  const B = { map: 'valley', x: 0, y: 0, px: 0, py: 0, from: [0, 0], moving: false, dir: 'down' }; // the Buddy
  let spot = null, spotEl = null;                                                       // a wild Pokémon waiting on the map
  const P = { map: 'valley', x: 31, y: 50, px: 31 * 16, py: 50 * 16, dir: 'down', moving: false, from: null, t: 0, frame: 0, run: false, look: 'kaiarden' };
  let mode = 'title';        // title, world, battle, menu, dialog, busy
  let camX = 0, camY = 0;
  let lastArea = '';
  let stepsSince = 0;
  let pathQueue = [];
  let posDirty = false;

  function resize() {
    const vw = innerWidth, vh = innerHeight;
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    // About 12 tiles across a phone and 11 tiles tall on a computer (the owner: "too small for desktop"); a whole
    // number of screen pixels per world pixel, so every pixel is the same size.
    const want = Math.max(2, Math.min(vw / (16 * 15), vh / (16 * 11)));
    // Release 43 (the owner, 27 Nov 2026: the map lagged on phones): a phone held upright shows about twelve squares
    // across, as first meant, not sixteen across and thirty-five tall (three times what a computer's screen draws).
    const upright = vh > vw && vw < 700, wantK = upright ? Math.round((vw / (16 * 12)) * view.dpr) : Math.floor(want * view.dpr);
    // A forced zoom (the map overview checks set window.__waZoom to see a whole map at once).
    view.k = Number(window.__waZoom) > 0 ? Number(window.__waZoom) : Math.max(2, wantK);
    view.S = view.k / view.dpr;
    CAN.width = Math.round(vw * view.dpr); CAN.height = Math.round(vh * view.dpr);
    view.bw = Math.ceil(CAN.width / view.k) + 2; view.bh = Math.ceil(CAN.height / view.k) + 2;
    out.imageSmoothingEnabled = false;
  }
  addEventListener('resize', resize); resize();

  const map = () => MAPS[P.map];
  // Pinewood's shops (the owner, 21 Nov 2026: the look first, buying later).
  const TOWN_LINES = {
    toolshop: 'The Poké Tool Shop. Tools for your Pokémon to wear. Walk in through the door!',
    ramen: 'Steam and the smell of rich broth. Every seat at the counter is taken. Come back later!',
    pokegoods: 'Plushies, posters and Poké Ball keychains fill the shelves. The shop opens to trainers in a later update.',
    boutique: 'New trainer fashion this season! The fitting rooms are busy right now.',
    konbini: 'Open 24 hours: rice balls, drinks and snacks for the road. The till opens in a later update.',
    gear: 'Bags, caps and running shoes for trainers. Opening soon!',
    general: 'Brooms, buckets, umbrellas: a little of everything.',
    souvenir: 'Pinewood keychains and Poké Ball cookies. A good gift from your travels!',
    store_forge: 'Hammers ring on the anvil. The smith shapes Fire Stones and iron charms in the heat of the volcano.',
    store_gems: 'Crystals from Obsidian Cavern glow on velvet: violet, teal and ember orange.',
    minerals: 'Raw crystals from the highlands, still warm from the ground.',
    ores: 'Iron, copper and a little gold, dug out of Magma Pass.',
    fossils: 'Old bones and shells found in the ash. Some look like Pokémon long gone!',
    charms: 'Fire charms on red string, said to keep a Pokémon warm and brave.',
  };
  // The living world (static/wild-life.js): trainers and Pokémon in the background, and idle movements.
  const life = window.WALife.create({ toast: (t, ms) => toast(t, ms), maps: MAPS, map, player: () => P, buddy: () => (S && S.buddy ? B : null), sheet, person: (...a) => person(...a), monIcon: (d, s) => monIcon(d, s), ctx: () => bg, mons: MONS, roomCap: ROOM_CAP, data: () => D });
  if (/[?&]lifetest=/.test(location.search)) window.__life = life;
  // Release 29c: the great buildings and monuments of Regions 7 and 8 (static/wild-monuments.js).
  const MONU = window.WAMonu ? window.WAMonu.create({ spr: SPR, ctx: () => bg }) : null;
  // Release 29b: the sky of the Celestial Highlands (static/wild-sky.js): clouds in layers, far islands, flyers.
  const SKY = window.WASky && MONS ? window.WASky.create({ mons: MONS, data: () => D, hour: () => { const c = gameClock(); return c.h + c.m / 60; }, ctx: () => bg, cam: () => ({ ox: camX, oy: camY, bw: view.bw, bh: view.bh }), perches: (m) => (MONU ? MONU.perches(m) : []) }) : null;
  if (SKY && /[?&]lifetest=/.test(location.search)) window.__sky = SKY;
  // Release 29c: the Solstice Desert's dunes, drifting sand, storms, heat haze and Pokémon moments (static/wild-desert.js).
  const DSRT = window.WADesert && MONS ? window.WADesert.create({ mons: MONS, hour: () => { const c = gameClock(); return c.h + c.m / 60; }, ctx: () => bg, player: () => P }) : null;
  if (DSRT && /[?&]lifetest=/.test(location.search)) window.__desert = DSRT;
  function solidNpc(m, x, y) { return m.npcs.some((n) => n.x === x && n.y === y); }
  // A gate is shut below its Trainer Level, unless the owner opened every region to this player.
  function gateShut(m, x, y) { return m.npcs.find((n) => n.blocks && n.blocks[0] === x && n.blocks[1] === y && npcBlocks(n) && !gateInside(m, n)); }
  // Release 18m (the owner: a trainer who beat Zapdos on Starfall Hill after dawn was stuck there, "the old man thinks
  // the player cant get in"): a gate only stops the way in. Whoever is already inside walks out. The inside is the ground
  // the gate's keeper can't reach without crossing the gate (worked out once per gate). Blockade trainers are left out:
  // they stand on either side of their line, and once beaten they stand aside for good anyway.
  function gateInside(m, n) {
    if (n.trainer) return false;
    if (!n._sides || n._sides.m !== m) {
      const [gx, gy] = n.blocks, key = (x, y) => y * 4096 + x;
      const open = (x, y) => m.walk(x, y) && !(x === gx && y === gy) && !m.npcs.some((o) => !o.bg && o !== n && o.x === x && o.y === y);
      const flood = (starts, skip) => {
        const seen = new Set(starts.map(([x, y]) => key(x, y))), q = starts.slice();
        while (q.length) {
          const [x, y] = q.pop();
          for (const [a, b] of Object.values(DIRS)) { const nx = x + a, ny = y + b, k = key(nx, ny); if (seen.has(k) || (skip && skip.has(k)) || !open(nx, ny)) continue; seen.add(k); q.push([nx, ny]); }
        }
        return seen;
      };
      const out = flood([[n.x, n.y]]);
      const ins = flood(Object.values(DIRS).map(([a, b]) => [gx + a, gy + b]).filter(([x, y]) => open(x, y) && !out.has(key(x, y))), out);
      // Only when the keeper clearly stands outside (the inside is the smaller side).
      n._sides = { m, ins: ins.size < out.size ? ins : new Set(), key };
    }
    return n._sides.ins.has(n._sides.key(P.x, P.y));
  }
  // Release 16h: blockade trainers stand aside once beaten; night, tide and puzzle gates open by themselves.
  function npcBlocks(n) {
    const sec = (S && S.secrets) || {};
    if (n.trainer) return !(sec.beaten || []).includes(n.trainer);
    if (n.gateKind === 'night') return !nightNow();
    if (n.gateKind === 'tide') return !lowTideNow();
    if (n.gateKind === 'flag') return !(sec.flags || []).includes(n.flag);
    return !(S && S.pass) && (S ? S.level : 1) < n.unlock;
  }
  function canWalk(m, x, y) { return m.walk(x, y) && !solidNpc(m, x, y) && !gateShut(m, x, y) && !breakAt(m, x, y); }
  // Riding a Pokémon (release 18g): water ('W', hot springs '5') on a Water Pokémon, lava ('3') on a Fire one.
  let RIDE = null, rideAsking = false, rideHintAt = 0;
  const gateSaid = new Set(); // gateways already pointed out this visit (release 19l)
  // Release 20e (the owner: "add a cable car ... Trainers can ride on it. Up to two trainers at a time. Back and fort.
  // Trainers have to climb the cable car build first before riding"): boarding at the top of the station's stairs, a
  // few seconds docked while a second trainer may hop in, then along the cable over the tundra (no wild Pokémon), and
  // out onto the other station's platform.
  let CABLE = null;
  // Release 22a: the city's cars. Release 25c (the owner: "Cars must be solid ... If a car encounters a trainer in its
  // path, it must immediately stop ... Vehicles must only travel on designated roads ... follow connected road networks
  // and respect intersections"): cars drive the road network (`m.roadGrid`): down an avenue's west lane and up its east
  // one, east along a street's south lane and west along its north one; at each junction they go on, turn right or turn
  // left onto a road that is really there (never east off Beach Boulevard), wait at red and amber lights (static/
  // wild-city.js `lightGo`), for traffic crossing the junction and for room on the road they turn onto, keep their
  // distance, and stop for anyone in front of them (trainers, other players, people walking) until the way is clear.
  // They leave only where a road leaves the map. A trainer can't walk into a car (`carAt`).
  const CARS = []; let carsMap = '', lastTraffic = 0, dtFrame = 16; window.WA_CARS = CARS; // (read by the browser checks)
  const CAR_KINDS = [['sedan', 1, 4.6], ['sedan', 1, 4.4], ['sedan', 1, 4.8], ['hatch', 1, 4.6], ['hatch', 1, 4.4], ['suv', 1.2, 4.4], ['suv', 1.2, 4.2], ['pickup', 1.3, 4.3], ['taxi', 1, 5], ['taxi', 1, 4.8], ['police', 1, 5.4], ['sports', 1, 6.2], ['van', 1.4, 4], ['bus', 2.4, 3.2], ['truck', 2, 3.4], ['flatbed', 2, 3.4], ['garbage', 2, 3.2], ['jeepney', 1.6, 3.8], ['jeepney', 1.6, 3.6]];   // release 38g: jeepneys (the owner, 26 Nov 2026)
  const LEFT_OF = { down: 'right', up: 'left', right: 'up', left: 'down' }, RIGHT_OF = { down: 'left', up: 'right', right: 'down', left: 'up' };
  const VEC = { down: [0, 1], up: [0, -1], right: [1, 0], left: [-1, 0] };
  const laneOf = (dir, jx, jy) => (dir === 'down' ? jx : dir === 'up' ? jx + 1 : dir === 'right' ? jy + 1 : jy); // a lane's column or row
  function carAt(m, tx, ty) {
    for (const c of CARS) {
      const half = c.len / 2 + 0.1;
      if (c.dir === 'up' || c.dir === 'down') { if (Math.abs(c.x - tx) < 0.6 && ty + 0.5 > c.y - half && ty - 0.5 < c.y + half) return c; }
      else if (Math.abs(c.y - ty) < 0.6 && tx + 0.5 > c.x - half && tx - 0.5 < c.x + half) return c;
    }
    return null;
  }
  function traffic(m, dt, now) {
    const G = m.roadGrid; if (!G) return;
    const W = m.w, H = m.h;
    const inBox = (x, y, [jx, jy]) => x > jx - 0.55 && x < jx + 1.55 && y > jy - 0.55 && y < jy + 1.55;
    const boxOf = (x, y) => m.junctions.findIndex((j) => inBox(x, y, j));
    // The roads leaving a junction: north and south always (the avenues run the whole way), west always (the streets
    // start at the west edge), east unless it's Beach Boulevard.
    const road = (x, y) => m.t[y] && (m.t[y][x] === 'A' || m.t[y][x] === 'J');
    const exits = ([jx, jy]) => ['down', 'up', 'left', ...(jx === G.blvd ? [] : ['right'])].filter((d) => (d === 'down' ? road(jx, jy + 3) : d === 'up' ? road(jx, jy - 2) : d === 'left' ? road(jx - 2, jy) : road(jx + 3, jy)) || (d === 'down' ? jy + 3 >= H : d === 'up' ? jy - 2 < 0 : d === 'left' ? jx - 2 < 0 : jx + 3 >= W));
    const model = () => { const k = CAR_KINDS[Math.floor(Math.random() * CAR_KINDS.length)]; return { kind: k[0], len: k[1], top: k[2] * (0.85 + Math.random() * 0.3) }; };
    const colourOf = (kind) => (kind === 'taxi' ? '#ffd34d' : kind === 'police' ? '#f4f4f4' : kind === 'bus' ? ['#2f9e5a', '#2f6fd1', '#c0392b'][Math.floor(Math.random() * 3)] : kind === 'truck' ? '#e8e8ec' : WACity.CARCOL[Math.floor(Math.random() * WACity.CARCOL.length)]);
    const room = (x, y, r) => !CARS.some((o) => Math.abs(o.x - x) + Math.abs(o.y - y) < r);
    const add = (dir, x, y) => { if (!room(x, y, 3)) return; if (x >= 0 && y >= 0 && x < W && y < H && !(m.t[Math.floor(y)] && 'AJ'.includes(m.t[Math.floor(y)][Math.floor(x)]))) return; const md = model(); CARS.push({ dir, x, y, ...md, colour: colourOf(md.kind), v: md.top * 0.7, plan: null, turn: 0, done: -1 }); };
    // Where cars come in: the avenues' ends and the streets' west ends.
    const entries = [...G.av.flatMap((x) => [['down', x, -1.5], ['up', x + 1, H + 0.5]]), ...G.st.map((y) => ['right', -1.5, y + 1])].filter(([d, x, y]) => road(Math.max(0, Math.min(W - 1, Math.floor(x))), Math.max(0, Math.min(H - 1, Math.floor(y)))));
    if (carsMap !== m.id) {
      CARS.length = 0; carsMap = m.id;
      for (let i = 0; i < 40 && CARS.length < 28; i++) {
        if (Math.random() < 0.55) { const x = G.av[Math.floor(Math.random() * G.av.length)], dir = Math.random() < 0.5 ? 'down' : 'up', y = 2 + Math.random() * (H - 4); if (boxOf(dir === 'down' ? x : x + 1, y) < 0) add(dir, dir === 'down' ? x : x + 1, y); }
        else { const y = G.st[Math.floor(Math.random() * G.st.length)], dir = Math.random() < 0.5 ? 'right' : 'left', x = 2 + Math.random() * (G.blvd - 4); if (boxOf(x, dir === 'right' ? y + 1 : y) < 0) add(dir, x, dir === 'right' ? y + 1 : y); }
      }
    }
    // Who is on foot in the road: the trainer, other players, people walking.
    const feet = [[P.px / 16, P.py / 16]];
    for (const o of others.values()) feet.push([o.px / 16, o.py / 16]);
    if (life && life.groups) for (const g of life.groups.values()) if (g.present && g.def.map === m.id) for (const e of g.members) if (e.px != null) feet.push([e.px / 16, e.py / 16]);
    const step = Math.min(0.1, dt / 1000);
    for (let i = CARS.length - 1; i >= 0; i--) {
      const c = CARS[i], [vx, vy] = VEC[c.dir], vertical = vx === 0;
      const front = (vertical ? c.y : c.x) + (vertical ? vy : vx) * c.len / 2;
      let want = c.top;
      // The car ahead in the same lane.
      for (const o of CARS) {
        if (o === c || o.dir !== c.dir || (vertical ? Math.abs(o.x - c.x) > 0.3 : Math.abs(o.y - c.y) > 0.3)) continue;
        const gap = ((vertical ? o.y - c.y : o.x - c.x) * (vertical ? vy : vx)) - (c.len + o.len) / 2;
        if (gap > -0.2 && gap < 1.4) want = Math.min(want, Math.max(0, o.v * (gap > 0.6 ? 1 : 0)));
      }
      // Anyone on foot just ahead.
      for (const [fx, fy] of feet) {
        const along = ((vertical ? fy : fx) - (vertical ? c.y : c.x)) * (vertical ? vy : vx) - c.len / 2, across = Math.abs((vertical ? fx - c.x : fy - c.y));
        if (across < 0.8 && along > -0.6 && along < 1.7) want = 0;
      }
      // The next junction: decide where to go before reaching it; wait at the line if the light isn't ours, if traffic
      // is crossing, or if there is no room where we're going.
      const here = boxOf(c.x, c.y);
      if (here < 0) {
        const jn = m.junctions.findIndex(([jx, jy], k) => k !== c.done && (vertical ? laneOf(c.dir, jx, jy) === Math.round(c.x) : laneOf(c.dir, jx, jy) === Math.round(c.y)) && (() => { const start = vertical ? (vy > 0 ? jy - 0.5 : jy + 1.5) : (vx > 0 ? jx - 0.5 : jx + 1.5); const dist = (start - front) * (vertical ? vy : vx); return dist > -0.3 && dist < 2.2; })());
        if (jn >= 0) {
          const j = m.junctions[jn], [jx, jy] = j;
          if (!c.plan || c.plan.j !== jn) {
            const opts = exits(j).filter((d) => d !== ({ up: 'down', down: 'up', left: 'right', right: 'left' })[c.dir]);
            const r = Math.random(), straight = opts.includes(c.dir), right = opts.includes(RIGHT_OF[c.dir]), left = opts.includes(LEFT_OF[c.dir]);
            const back = ({ up: 'down', down: 'up', left: 'right', right: 'left' })[c.dir];
            if (!opts.length) {   // (release 48: a dead end - the avenue that now ends at the park - turns the car round, never into the park)
              c.plan = { j: jn, nd: back, u: true, tx: vertical ? laneOf(back, jx, jy) : jx + 0.5, ty: vertical ? jy + 0.5 : laneOf(back, jx, jy) };
            } else {
            const nd = straight && r < 0.6 ? c.dir : right && (r < 0.85 || !left) ? RIGHT_OF[c.dir] : left ? LEFT_OF[c.dir] : straight ? c.dir : RIGHT_OF[c.dir];
            c.plan = { j: jn, nd, tx: (nd === 'up' || nd === 'down') ? laneOf(nd, jx, jy) : laneOf(c.dir, jx, jy), ty: (nd === 'left' || nd === 'right') ? laneOf(nd, jx, jy) : laneOf(c.dir, jx, jy) };
            }
          }
          const start = vertical ? (vy > 0 ? jy - 0.5 : jy + 1.5) : (vx > 0 ? jx - 0.5 : jx + 1.5), toLine = (start - front) * (vertical ? vy : vx);
          const axis = vertical ? 'ns' : 'ew', [go, st] = WACity.lightGo(jn, now);
          const crossing = CARS.some((o) => o !== c && inBox(o.x, o.y, j) && ((o.dir === 'up' || o.dir === 'down') !== vertical));
          const [nvx, nvy] = VEC[c.plan.nd], ex = c.plan.nd === 'up' || c.plan.nd === 'down' ? c.plan.tx : (nvx > 0 ? jx + 2 : jx - 1), ey = c.plan.nd === 'left' || c.plan.nd === 'right' ? c.plan.ty : (nvy > 0 ? jy + 2 : jy - 1);
          const full = CARS.some((o) => o !== c && o.dir === c.plan.nd && Math.abs(o.x - ex - nvx) + Math.abs(o.y - ey - nvy) < 1.8);
          if (toLine > -0.2 && (go !== axis || st !== 'g' || crossing || full)) want = Math.min(want, toLine > 0.15 ? want * Math.min(1, toLine / 1.2) : 0);
        }
      } else if (c.plan && c.plan.j === here) {
        // Turning (release 48, the owner: "The turns of all cars look weird - fix that"): a little before the lane it turns
        // onto, the car starts round a curve through the corner (static/wild.js draws it along the curve, its picture
        // turning with it); a U-turn swings wide through the junction.
        const p = c.plan, early = p.u ? 0 : -0.45;
        if (p.nd !== c.dir && (vertical ? (c.y - p.ty) * vy >= early : (c.x - p.tx) * vx >= early)) {
          const from = c.dir, sx = c.x, sy = c.y, [nvx, nvy] = VEC[p.nd];
          if (p.u) {
            const [ovx, ovy] = VEC[from];
            c.arc = { sx, sy, qx: (sx + p.tx) / 2 + ovx * 0.9, qy: (sy + p.ty) / 2 + ovy * 0.9, ex: p.tx, ey: p.ty, from, to: p.nd, mid: vertical ? (p.tx > sx ? 'right' : 'left') : (p.ty > sy ? 'down' : 'up'), t0: now };
            c.arc.sgn = RIGHT_OF[from] === c.arc.mid ? 1 : -1; c.arc.dur = Math.max(450, Math.min(1500, 1700 / Math.max(0.7, c.v)));
            c.x = p.tx; c.y = p.ty;
          } else {
            const qx = vertical ? sx : p.tx, qy = vertical ? p.ty : sy, ex = qx + nvx * 0.45, ey = qy + nvy * 0.45;
            c.arc = { sx, sy, qx, qy, ex, ey, from, to: p.nd, sgn: RIGHT_OF[from] === p.nd ? 1 : -1, t0: now, dur: Math.max(260, Math.min(1100, 800 / Math.max(0.7, c.v))) };
            c.x = ex; c.y = ey;
          }
          c.dir = p.nd; c.turn = 0;
        }
        c.done = here;
      }
      if (c.turn && now - (c.turnAt || 0) > 260) c.turn = 0;
      if (boxOf(c.x, c.y) < 0 && c.done >= 0 && !inBox(c.x, c.y, m.junctions[c.done])) c.done = -1;
      c.braking = want < c.v - 0.1;
      c.v += Math.max(-c.top * 3 * step, Math.min(c.top * step, want - c.v));
      const [ux, uy] = VEC[c.dir];
      c.x += ux * c.v * step; c.y += uy * c.v * step;
      if (c.x < -3 || c.y < -3 || c.x > W + 2 || c.y > H + 2) CARS.splice(i, 1);
    }
    // New cars come in where the roads come into the city, now and then.
    if (now > lastTraffic && CARS.length < 30) {
      lastTraffic = now + 600 + Math.random() * 1400;
      const [dir, x, y] = entries[Math.floor(Math.random() * entries.length)];
      add(dir, x, y);
    }
  }
  function drawCar(car, cx, cy, now) { WACity.car(bg, car, cx, cy, now, nightNow()); }
  async function cableFlow() {
    if (CABLE || mode !== 'world') return;
    const to = map().id === 'cable_snowcrest' ? 'Aurora Summit' : 'Snowcrest Town';
    const pick = await say([`Ride the cable car to ${to}? It takes two trainers at a time.`], { who: 'Cable Car', choices: ['Ride', 'Not Now'] });
    if (pick !== 0) return;
    let j;
    try { j = await api('cable', {}); } catch (e) { toast(e.message, 3600); return; }
    const e = (j.events || []).find((x) => x.t === 'cable');
    if (!e) return;
    const t0 = performance.now();
    CABLE = { phase: 'wait', dir: e.dir, to: e.to, toName: e.to_name, with: e.with || [], look: S.look, leave: t0 + Math.max(0, e.depart - e.now) * 1000, travel: e.travel * 1000, lift: 34 };
    pathQueue = []; held.clear(); padSet(null);
    toast(e.text, 3000);
  }
  function cableTick(now) {
    const C = CABLE;
    if (C.phase === 'wait') {
      const left = Math.ceil((C.leave - now) / 1000);
      if (left !== C.said && left > 0) { C.said = left; toast(`The cable car leaves in ${left}…`, 900); }
      if (now >= C.leave && !C.busy) {
        C.busy = true;
        fadeTo(async () => {
          const f = MAPS.frostveil.cable, pts = [f.a, ...f.pylons, f.b];
          C.pts = C.dir === 'up' ? pts : pts.slice().reverse();
          C.lens = C.pts.slice(1).map((p, i) => Math.hypot(p[0] - C.pts[i][0], p[1] - C.pts[i][1])); C.total = C.lens.reduce((a, b) => a + b, 0);
          P.map = 'frostveil'; C.phase = 'ride'; C.start = performance.now(); cablePlace(0); posDirty = true;
        }).then(() => { C.busy = false; });
      }
      return;
    }
    if (C.phase === 'ride') {
      const q = Math.min(1, (now - C.start) / C.travel);
      cablePlace(q < 0.08 ? (q / 0.08) * (q / 0.08) * 0.04 : q > 0.92 ? 1 - ((1 - q) / 0.08) * ((1 - q) / 0.08) * 0.04 : 0.04 + (q - 0.08) / 0.84 * 0.92);
      if (now - (C.posAt || 0) > 1000) { C.posAt = now; posDirty = true; }
      if (q >= 1 && !C.busy) {
        C.busy = true;
        fadeTo(async () => { P.map = C.to; P.x = 7; P.y = 3; P.px = P.x * 16; P.py = P.y * 16; P.dir = 'down'; P.moving = false; CABLE = null; placeBuddy(); posDirty = true; })
          .then(() => toast(`Welcome to ${C.toName}!`, 2400));
      }
    }
  }
  function cablePlace(q) {
    const C = CABLE; let d = q * C.total, i = 0;
    while (i < C.lens.length - 1 && d > C.lens[i]) { d -= C.lens[i]; i++; }
    const k = C.lens[i] ? d / C.lens[i] : 0, [x0, y0] = C.pts[i], [x1, y1] = C.pts[i + 1];
    const gx = x0 + (x1 - x0) * k, gy = y0 + (y1 - y0) * k;
    P.px = gx * 16; P.py = gy * 16; P.x = Math.round(gx); P.y = Math.round(gy); P.dir = y1 < y0 ? 'up' : 'down';
    C.lift = 34 - Math.sin(k * Math.PI) * 6; // hanging lower between the pylons
  }
  // The gondola: a red cabin with windows hanging from its wheel; the trainer (and a second) seen through the windows.
  // Release 40: the Voltaris LRT. A solid concrete deck over the middle avenue, raised on the piers (drawn with the
  // street things), its rails hidden behind its parapets; a train each way, always running, stopping at each station
  // under its canopy; the deck's shadow on the road below.
  let LRT_DEST = null;
  // Release 44 (the owner, 27 Nov 2026: cover option 1, the train, the stations inside and outside approved): one track,
  // one train (the approved two-car train) running from West Gate to Bayfront and back, stopping at Central; the line
  // under the approved glass cover; the stations stand on the pavement on the pillars' line, the line running into
  // their upper floors (drawn with the street things, so whoever walks in front of one is drawn in front of it).
  const LRT_E = 60, LRT_D = 12;
  window.WA_LRT_UNDER = 76 * 16 + 6 - LRT_E + LRT_D + 6;   // the deck's underside, for the piers (static/wild-art.js)
  function lrtPos(m, now) {   // where the train is (squares along the line, its middle): out and back, a stop at each station
    const L = m.lrt, stops = L.stations.map((s) => s.x).sort((a, b) => a - b), seq = [...stops, ...stops.slice(0, -1).reverse()];
    const V = 8, DW = 6000, legs = []; let tot = 0;
    for (let i = 0; i < seq.length - 1; i++) { const d = Math.abs(seq[i + 1] - seq[i]) / V * 1000; legs.push([seq[i], seq[i + 1], d]); tot += d + DW; }
    let t = now % tot;
    for (const [a, b, d] of legs) { if (t < DW) return a; t -= DW; if (t < d) { const f = t / d, e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2; return a + (b - a) * e; } t -= d; }
    return seq[0];
  }
  function lrtDraw(m, ox, oy, now) {
    const L = m.lrt, T = 16, D = LRT_D, y0 = L.y * T + 6 - LRT_E - oy, x0 = Math.max(L.x0 * T - ox, -40), x1 = Math.min((L.x1 + 1) * T - ox, view.bw + 40);
    if (y0 > view.bh + 40 || y0 + 60 < 0 || x1 < x0) return;
    bg.save();
    // inside a station the line is the station's (it runs into its upper floor): nothing of it is drawn there
    bg.beginPath(); bg.rect(-50, -50, view.bw + 100, view.bh + 100);
    for (const q of m.lrtStations || []) bg.rect(q.x0 * T - ox, -50, (q.x1 - q.x0 + 1) * T, view.bh + 100);
    bg.clip('evenodd');
    // The line: always solid (the owner: "The railway line must remain solid, fully visible ... The train should run
    // directly on top of the solid elevated railway support ... edges should naturally hide the train's wheels"): plain
    // warm concrete, one track; the train on it, its wheels behind the near edge.
    bg.fillStyle = 'rgba(20,24,30,.18)'; bg.fillRect(x0 + 5, L.y * T - oy + 10, x1 - x0, D);                    // its shadow on the road
    const g1 = bg.createLinearGradient(0, y0, 0, y0 + D); g1.addColorStop(0, '#c9c4bb'); g1.addColorStop(1, '#b6b0a6');
    bg.fillStyle = g1; bg.fillRect(x0, y0, x1 - x0, D);
    bg.fillStyle = '#d3cec5'; bg.fillRect(x0, y0 - 1, x1 - x0, 1.5);
    const sprite = window.WAArt && window.WAArt.sprite, TW = 820 / 4;
    const tx = Math.max(L.x0 * T - ox, Math.min((L.x1 + 1) * T - ox - TW, lrtPos(m, now) * T + 8 - ox - TW / 2));
    if (sprite) sprite('x_lrt_train2', bg, tx, y0 + D + 1.5, 1);
    bg.fillStyle = '#d6d1c8'; bg.fillRect(x0, y0 + D - 2.5, x1 - x0, 2.8);                                      // the near edge: it hides the wheels
    bg.fillStyle = '#e4e0d8'; bg.fillRect(x0, y0 + D - 2.5, x1 - x0, 0.7);
    const g2 = bg.createLinearGradient(0, y0 + D, 0, y0 + D + 6); g2.addColorStop(0, '#a8a298'); g2.addColorStop(1, '#7a746b');
    bg.fillStyle = g2; bg.fillRect(x0, y0 + D, x1 - x0, 6);
    bg.fillStyle = 'rgba(0,0,0,.12)'; for (let x = Math.floor((x0 + ox) / 48) * 48 - ox; x < x1; x += 48) bg.fillRect(x, y0 + D, 0.8, 6);   // its joints
    // the approved cover (option 1): a low arch of clear glass on slim steel ribs, just clearing the train
    const cr = y0 - 38, cb = y0 + D - 2.5;
    const gc = bg.createLinearGradient(0, cr, 0, cb); gc.addColorStop(0, 'rgba(236,245,251,.42)'); gc.addColorStop(0.3, 'rgba(205,226,240,.18)'); gc.addColorStop(1, 'rgba(178,208,228,.10)');
    bg.fillStyle = gc; bg.fillRect(x0, cr, x1 - x0, cb - cr);
    bg.fillStyle = 'rgba(255,255,255,.22)'; bg.fillRect(x0, cr + 1, x1 - x0, 5);
    bg.strokeStyle = 'rgba(139,145,152,.85)'; bg.lineWidth = 1;
    bg.beginPath();
    for (let x = Math.floor((x0 + ox) / 24) * 24 - ox; x < x1; x += 24) { bg.moveTo(x, cb); bg.bezierCurveTo(x, cr + 12, x + 2, cr, x + 5, cr); }
    bg.stroke();
    bg.fillStyle = 'rgba(154,160,166,.9)'; for (const yy of [cr, cr + 11, cb - 6.5]) bg.fillRect(x0, yy, x1 - x0, 0.8);
    bg.fillStyle = 'rgba(255,255,255,.12)'; for (let x = Math.floor((x0 + ox) / 60) * 60 - ox; x < x1; x += 60) { bg.beginPath(); bg.moveTo(x, cb - 2); bg.lineTo(x + 3, cb - 2); bg.lineTo(x + 20, cr + 2); bg.lineTo(x + 17, cr + 2); bg.fill(); }
    const gs = bg.createLinearGradient(0, 0, 1, 0); void gs;
    bg.fillStyle = '#a4aab0'; bg.fillRect(x0, cb - 2, x1 - x0, 2.2); bg.fillRect(x0, cr - 1.5, x1 - x0, 1.8);
    bg.restore();
    // the trainer, if the line hides them: seen through it as a soft outline, the line itself staying solid
    if (P && P.map === m.id && S && S.look && !RIDE && !CABLE) {
      const dx = P.px - ox, dy = P.py - oy - 6;
      if (dy + 20 > cr && dy < y0 + D + 6 && dx + 16 > x0 && dx < x1) {
        const row = ['down', 'up', 'left', 'right'].indexOf(P.dir);
        bg.save(); bg.globalAlpha = 0.5; person(bg, P.look, P.frame * 16, row * 20, 16, 20, dx, dy, 16, 20, true); bg.restore();
      }
    }
  }
  // Release 45: the raised north half of Voltaris: its retaining wall (warm concrete, panel joints, a coping) with a steel
  // railing on top, its shadow on the pavement below; cement steps where it can be walked down; each avenue's ramp, its
  // road sloping down between low walls.
  function terraceDraw(m, ox, oy, things) {
    const T = 16, Q = m.terrace, Y = Q.y, py = Y * T - oy;
    if (py < -40 || py > view.bh + 40) return;
    const xa = Math.max(Q.x0, Math.floor(ox / T) - 1), xb = Math.min(Q.x1, Math.ceil((ox + view.bw) / T) + 1);
    const stairs = new Set(Q.stairs), rampAt = (x) => Q.ramps.some((r) => x === r || x === r + 1);
    // the ramps: the road darkening as it falls, its low walls rising either side (drawn on the ground, under people)
    for (const r of Q.ramps) {
      const rx = r * T - ox; if (rx < -40 || rx > view.bw + 40) continue;
      const top = Y * T - oy, bot = (Y + 6) * T - oy;   // (it falls southwards, from the wall's top to the street below)
      const g = bg.createLinearGradient(0, top, 0, bot); g.addColorStop(0, 'rgba(0,0,0,.05)'); g.addColorStop(0.45, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      bg.fillStyle = g; bg.fillRect(rx, top, 2 * T, bot - top);
    }
    things.push({ y: Y * T + 0.5, draw: () => {
      for (let x = xa; x <= xb; x++) {
        if (rampAt(x)) continue;
        const px = x * T - ox;
        const F = 34;   // the wall a storey high: its face falls two squares
        if (Q.portal === x) {   // release 48: the Underline's entrance set into the wall: a lit doorway, steps down into it, its roundel above
          bg.fillStyle = '#e2ddd3'; bg.fillRect(px - 3, py - 1, T + 6, 3);
          bg.fillStyle = '#8a8378'; bg.fillRect(px - 3, py + 2, T + 6, F - 2);
          bg.fillStyle = '#1a1d22'; bg.fillRect(px + 1, py + 5, T - 2, F - 5);
          for (let k = 0; k < 6; k++) { const sy = py + 9 + k * 4.2; bg.fillStyle = k % 2 ? '#5a5e66' : '#4a4e56'; bg.fillRect(px + 2, sy, T - 4, 4.2); bg.fillStyle = 'rgba(255,230,170,.18)'; bg.fillRect(px + 2, sy, T - 4, 1); }
          const gl = bg.createLinearGradient(0, py + 5, 0, py + 14); gl.addColorStop(0, 'rgba(255,224,150,.55)'); gl.addColorStop(1, 'rgba(255,224,150,0)'); bg.fillStyle = gl; bg.fillRect(px + 1, py + 5, T - 2, 9);
          bg.fillStyle = '#c9ced4'; bg.fillRect(px - 1, py + 3, 2, F - 3); bg.fillRect(px + T - 1, py + 3, 2, F - 3); bg.fillRect(px - 1, py + 3, T + 2, 2);
          const cx0 = px + T / 2, cy0 = py - 12;   // the roundel on a post above the railing
          bg.fillStyle = '#4a5058'; bg.fillRect(cx0 - 0.7, cy0, 1.4, 12);
          bg.fillStyle = '#d63a2e'; bg.beginPath(); bg.arc(cx0, cy0, 6, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#ffffff'; bg.beginPath(); bg.arc(cx0, cy0, 3.8, 0, Math.PI * 2); bg.fill();
          bg.fillStyle = '#1f3f8a'; bg.fillRect(cx0 - 8, cy0 - 1.6, 16, 3.2); bg.fillStyle = '#ffffff'; bg.font = 'bold 2.4px Arial, sans-serif'; bg.textAlign = 'center'; bg.fillText('UNDERLINE', cx0, cy0 + 0.9); bg.textAlign = 'left';
          continue;
        }
        if (stairs.has(x)) {   // cement steps, six, pale treads and shadowed risers, cheek walls and handrails at the ends
          for (let k = 0; k < 6; k++) { const sy = py + k * (F / 6); bg.fillStyle = '#d6d0c6'; bg.fillRect(px, sy, T, F / 6); bg.fillStyle = '#9a9489'; bg.fillRect(px, sy + F / 6 - 1.4, T, 1.4); }
          const l = !stairs.has(x - 1), rgt = !stairs.has(x + 1);
          for (const [on, ex] of [[l, px], [rgt, px + T - 3]]) if (on) { bg.fillStyle = '#8c867b'; bg.fillRect(ex, py - 1, 3, F + 1); bg.fillStyle = '#ddd8ce'; bg.fillRect(ex, py - 1, 3, 1.2); bg.fillStyle = '#4a5058'; bg.fillRect(ex + 1, py - 7, 1, F + 3); bg.fillStyle = '#9aa2aa'; bg.fillRect(ex + 1, py - 7, 1, 1); }
          continue;
        }
        // the wall: coping, face with panel joints and tie holes, darker at its foot; its shadow on the pavement below
        bg.fillStyle = '#e2ddd3'; bg.fillRect(px, py - 1, T, 3); bg.fillStyle = 'rgba(0,0,0,.18)'; bg.fillRect(px, py + 2, T, 1);
        const g = bg.createLinearGradient(0, py + 2, 0, py + F); g.addColorStop(0, '#a39c90'); g.addColorStop(0.6, '#8a8378'); g.addColorStop(1, '#6c665d');
        bg.fillStyle = g; bg.fillRect(px, py + 3, T, F - 3);
        bg.fillStyle = 'rgba(0,0,0,.16)'; if (x % 3 === 0) bg.fillRect(px, py + 3, 0.8, F - 3);
        bg.fillRect(px, py + 3 + (F - 3) / 2, T, 0.7);
        bg.fillStyle = 'rgba(0,0,0,.22)'; for (const [hx, hy] of [[4, 7], [12, 7], [4, 17], [12, 17]]) bg.fillRect(px + hx, py + hy, 1, 1);
        const sg = bg.createLinearGradient(0, py + F, 0, py + F + 22); sg.addColorStop(0, 'rgba(0,0,0,.42)'); sg.addColorStop(0.4, 'rgba(0,0,0,.18)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
        bg.fillStyle = sg; bg.fillRect(px, py + F, T, 22);
        const lit = bg.createLinearGradient(0, py - 18, 0, py); lit.addColorStop(0, 'rgba(255,255,255,0)'); lit.addColorStop(1, 'rgba(255,250,240,.10)'); bg.fillStyle = lit; bg.fillRect(px, py - 18, T, 18);   // the upper level catches the light at its edge
        bg.fillStyle = 'rgba(0,0,0,.10)'; bg.fillRect(px, py + 3, T, 4);   // the coping's own shadow on the face
        // the railing on top: posts and two rails, brushed steel
        bg.fillStyle = '#3f464e'; bg.fillRect(px + 1, py - 8, 1.4, 8); bg.fillRect(px + 9, py - 8, 1.4, 8);
        bg.fillStyle = '#626a73'; bg.fillRect(px, py - 8.5, T, 1.6); bg.fillStyle = '#b4bcc4'; bg.fillRect(px, py - 8.5, T, 0.6);
        bg.fillStyle = '#545c64'; bg.fillRect(px, py - 4.3, T, 1);
        if (x % 13 === 6 && !stairs.has(x - 1) && !stairs.has(x + 1)) railScreen(px, py, x);   // now and then a small screen on the railing
      }
      // (the owner: "The road elevation for cars should have a protective side on each side"): each ramp walled on both
      // sides by a concrete barrier from the upper level down to the street, a steel guardrail along its top, its shadow
      for (const r of Q.ramps) {
        const rx = r * T - ox; if (rx < -40 || rx > view.bw + 40) continue;
        const top = py - 10, bot = (Y + 6) * T - oy;
        for (const [ex, dir] of [[rx, -1], [rx + 2 * T, 1]]) {
          const bw = 6, wx = dir < 0 ? ex - bw + 1 : ex - 1;
          const sh = bg.createLinearGradient(0, top, 0, bot); sh.addColorStop(0, 'rgba(0,0,0,.30)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
          bg.fillStyle = sh; bg.fillRect(dir < 0 ? wx - 7 : wx + bw, top + 8, 7, bot - top - 8);
          const fg = bg.createLinearGradient(wx, 0, wx + bw, 0); fg.addColorStop(0, dir < 0 ? '#8a8479' : '#d9d4ca'); fg.addColorStop(0.5, '#c4beb3'); fg.addColorStop(1, dir < 0 ? '#d9d4ca' : '#8a8479');
          bg.fillStyle = fg; bg.fillRect(wx, top, bw, bot - top);
          bg.fillStyle = '#ebe7df'; bg.fillRect(wx + 1.5, top, bw - 3, bot - top);   // its top
          bg.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = top + 12; yy < bot; yy += 12) bg.fillRect(wx, yy, bw, 0.8);
          bg.fillStyle = '#3f464e'; for (let yy = top + 4; yy < bot - 2; yy += 8) bg.fillRect(wx + bw / 2 - 0.6, yy - 5, 1.2, 5);   // the guardrail
          bg.fillStyle = '#8b939b'; bg.fillRect(wx + bw / 2 - 1.1, top - 5, 2.2, bot - top + 2); bg.fillStyle = '#d2d8dd'; bg.fillRect(wx + bw / 2 - 1.1, top - 5, 0.8, bot - top + 2);
        }
      }
    } });
  }
  // Release 45 (the owner: "On some parts of the railings add a modern screen or like small working billboards ... Add big
  // working billboards on some part of the city with different content"): city screens, each showing its own run of
  // adverts, news and sightings, changing every few seconds, brighter at night.
  const ADS = [
    { bg: ['#1e4a9a', '#3a7ad8'], t: 'VOLTARIS LRT', s: 'Across the city in minutes', icon: 'train' },
    { bg: ['#c0392b', '#f2a33a'], t: 'PIKABURGER', s: 'Lightning fries - now 2 for 1', icon: 'burger' },
    { bg: ['#4b2a7a', '#8a4ad0'], t: 'GRAND TOURNAMENT', s: 'Sign up at any Pokémon Center', icon: 'cup' },
    { bg: ['#0f6a5a', '#2fae8a'], t: 'CIRCUIT PARK', s: 'Picnics at the Great Lawn', icon: 'tree' },
    { bg: ['#1a2a3a', '#2f5a7a'], t: 'WEATHER', s: 'Sunny, 28° - light sea breeze', icon: 'sun' },
    { bg: ['#d8336a', '#f27aa0'], t: 'POKÉMART', s: 'Potions half price today', icon: 'ball' },
    { bg: ['#2a2a2a', '#5a5a5a'], t: 'SPOTTED TODAY', s: '', icon: 'mon' },
    { bg: ['#8a5a1a', '#d8a040'], t: 'VOLTARIS HEIGHTS', s: 'Modern homes for sale', icon: 'home' },
  ];
  const SPOT_MONS = [25, 125, 135, 181, 239, 310, 405, 466, 523, 587, 602, 642, 702, 777, 849, 894];
  function adIcon(kind, x, y, s, now) {
    bg.save(); bg.translate(x, y);
    if (kind === 'mon' && typeof monIcon === 'function') { const im = monIcon(SPOT_MONS[Math.floor(now / 6000) % SPOT_MONS.length], false); if (im && im.width) { bg.imageSmoothingEnabled = true; bg.drawImage(im, -s * 0.6, -s * 0.6, s * 1.2, s * 1.2); bg.restore(); return; } }
    bg.fillStyle = 'rgba(255,255,255,.92)';
    if (kind === 'train') { bg.fillRect(-s * 0.5, -s * 0.25, s, s * 0.45); bg.fillStyle = 'rgba(30,74,154,.9)'; bg.fillRect(-s * 0.42, -s * 0.18, s * 0.84, s * 0.16); }
    else if (kind === 'burger') { bg.beginPath(); bg.arc(0, 0, s * 0.42, Math.PI, 0); bg.fill(); bg.fillStyle = '#5a3a1a'; bg.fillRect(-s * 0.44, 0, s * 0.88, s * 0.12); bg.fillStyle = 'rgba(255,255,255,.92)'; bg.fillRect(-s * 0.42, s * 0.14, s * 0.84, s * 0.12); }
    else if (kind === 'cup') { bg.fillStyle = '#f2cf6a'; bg.fillRect(-s * 0.3, -s * 0.4, s * 0.6, s * 0.45); bg.fillRect(-s * 0.08, 0, s * 0.16, s * 0.25); bg.fillRect(-s * 0.25, s * 0.25, s * 0.5, s * 0.1); }
    else if (kind === 'tree') { bg.fillStyle = '#bfe8a0'; bg.beginPath(); bg.arc(0, -s * 0.12, s * 0.35, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#e8d8b8'; bg.fillRect(-s * 0.05, s * 0.15, s * 0.1, s * 0.3); }
    else if (kind === 'sun') { bg.fillStyle = '#ffd84a'; bg.beginPath(); bg.arc(0, 0, s * 0.28, 0, Math.PI * 2); bg.fill(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + now / 2000; bg.fillRect(Math.cos(a) * s * 0.38 - 0.5, Math.sin(a) * s * 0.38 - 0.5, 1.2, 1.2); } }
    else if (kind === 'ball') { bg.fillStyle = '#ffffff'; bg.beginPath(); bg.arc(0, 0, s * 0.38, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#e03a3a'; bg.beginPath(); bg.arc(0, 0, s * 0.38, Math.PI, 0); bg.fill(); bg.fillStyle = '#222'; bg.fillRect(-s * 0.38, -0.4, s * 0.76, 0.8); }
    else if (kind === 'home') { bg.beginPath(); bg.moveTo(-s * 0.4, 0); bg.lineTo(0, -s * 0.38); bg.lineTo(s * 0.4, 0); bg.fill(); bg.fillRect(-s * 0.3, 0, s * 0.6, s * 0.35); }
    bg.restore();
  }
  // Release 48 (the owner: "replace them with taller modern establishment with working japanese screens"): the same adverts
  // in Japanese, for Shibuya's new tower
  const ADS_JP = [
    { bg: ['#1e4a9a', '#3a7ad8'], t: 'ボルタリス LRT', s: '毎分運行中', icon: 'train' },
    { bg: ['#c0392b', '#f2a33a'], t: 'ピカバーガー', s: '本日限定 2個で1個の値段', icon: 'burger' },
    { bg: ['#4b2a7a', '#8a4ad0'], t: 'グランドトーナメント', s: '参加受付中', icon: 'cup' },
    { bg: ['#d8336a', '#f27aa0'], t: 'ポケモンマート', s: 'キズぐすり 半額セール', icon: 'ball' },
    { bg: ['#1a2a3a', '#2f5a7a'], t: '天気', s: '晴れ 28° 海風', icon: 'sun' },
    { bg: ['#2a2a2a', '#5a5a5a'], t: '本日の目撃情報', s: '', icon: 'mon' },
  ];
  // Release 48 (the owner: "This building shows the biggest screen showing pokemon anime characters (pikachu, charmander etc)"):
  // the big screen's show: a bright scene, two Pokémon of the cartoon at a time bounding about, the title, a subtitle line
  const ANIME = [[25, 4], [7, 1], [25, 133], [39, 52], [4, 7], [25, 1]];
  const ANIME_SUBS = ['ピカチュウ、きみにきめた！', 'Pikachu, I choose you!', 'ゲットだぜ！', 'Gotta catch them all!', 'つづく…', 'Next time: a new adventure!'];
  function animeShow(x, y, w, h, now) {
    const k = Math.floor(now / 5200) % ANIME.length, u = (now % 5200) / 5200;
    bg.save(); bg.beginPath(); bg.rect(x, y, w, h); bg.clip();
    const sky = bg.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, ['#5ec8ff', '#ffb26b', '#7fd88a', '#ff9ad0', '#8ab4ff', '#ffd75a'][k]); sky.addColorStop(1, '#ffffff');
    bg.fillStyle = sky; bg.fillRect(x, y, w, h);
    bg.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 3; i++) { const cx = x + ((now / 60 + i * w / 2.3) % (w + 30)) - 15, cy = y + h * (0.18 + i * 0.12); bg.beginPath(); bg.ellipse(cx, cy, 9, 3.5, 0, 0, Math.PI * 2); bg.fill(); }
    bg.fillStyle = '#7ccf5a'; bg.fillRect(x, y + h * 0.78, w, h * 0.22); bg.fillStyle = '#5fb048'; bg.fillRect(x, y + h * 0.78, w, 1.5);
    ANIME[k].forEach((id, i) => {
      const im = typeof monIcon === 'function' ? monIcon(id, false) : null; if (!im || !im.width) return;
      const sz = h * 0.52, px = x + w * (i ? 0.66 : 0.3) - sz / 2 + Math.sin(now / 700 + i * 2) * 3, hop = Math.abs(Math.sin(now / (260 + i * 70) + i)) * h * 0.1, py = y + h * 0.8 - sz - hop;
      bg.imageSmoothingEnabled = true; bg.save(); if (i) { bg.translate(px + sz, py); bg.scale(-1, 1); bg.drawImage(im, 0, 0, sz, sz); } else bg.drawImage(im, px, py, sz, sz); bg.restore();
    });
    bg.fillStyle = 'rgba(0,0,0,.55)'; bg.fillRect(x, y, w, h * 0.17); bg.fillStyle = '#ffde3a'; bg.font = `bold ${Math.max(4, h * 0.12)}px Arial, sans-serif`; bg.textAlign = 'center'; bg.textBaseline = 'middle';
    bg.fillText('ポケットモンスター', x + w / 2, y + h * 0.09);
    bg.fillStyle = 'rgba(0,0,0,.5)'; bg.fillRect(x, y + h * 0.84, w, h * 0.16); bg.fillStyle = '#ffffff'; bg.font = `${Math.max(3.5, h * 0.1)}px Arial, sans-serif`;
    bg.fillText(ANIME_SUBS[k], x + w / 2, y + h * 0.92);
    if (u > 0.94) { bg.fillStyle = `rgba(255,255,255,${(u - 0.94) * 10})`; bg.fillRect(x, y, w, h); }
    bg.restore(); bg.textAlign = 'left'; bg.textBaseline = 'alphabetic';
  }
  // one screen's picture: (x, y) its top left, w x h, the advert it is on and how far into the change it is
  function screenShow(x, y, w, h, seed, now, list) {
    const LIST = list || ADS, per = 5000 + (seed % 5) * 700, off = seed * 2311, k = Math.floor((now + off) / per), u = ((now + off) % per) / per, ad = LIST[(k * 3 + seed) % LIST.length];   // (each screen its own order and pace)
    bg.save(); bg.beginPath(); bg.rect(x, y, w, h); bg.clip();
    const g = bg.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, ad.bg[0]); g.addColorStop(1, ad.bg[1]); bg.fillStyle = g; bg.fillRect(x, y, w, h);
    bg.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 4; i++) { const sx = x + ((now / 40 + i * w / 3 + seed * 9) % (w + 20)) - 10; bg.fillRect(sx, y, 3, h); }   // a moving shine
    const ic = Math.min(h * 0.62, w * 0.28);
    adIcon(ad.icon, x + ic * 0.7, y + h / 2 + Math.sin(now / 500) * 0.4, ic, now);
    bg.fillStyle = '#ffffff'; bg.textBaseline = 'middle'; bg.textAlign = 'left';
    const tx = x + ic * 1.35, fs = Math.max(2.2, h * 0.3);
    const room = x + w - tx - 2, fit = (txt, size, bold) => { bg.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`; const mw = bg.measureText(txt).width; if (mw > room) { size *= room / mw; bg.font = `${bold ? 'bold ' : ''}${size}px Arial, sans-serif`; } return size; };   // (each line shrunk to fit its screen)
    fit(ad.t, fs, true); bg.fillText(ad.t, tx, y + h * (ad.s || ad.icon === 'mon' ? 0.36 : 0.5));
    const sub = ad.icon === 'mon' ? (list ? 'サーキットパークで発見' : 'Seen in Circuit Park') : ad.s;
    if (sub && h >= 6) { fit(sub, Math.max(1.8, fs * 0.62), false); bg.fillStyle = 'rgba(255,255,255,.88)'; bg.fillText(sub, tx, y + h * 0.7); }
    if (u > 0.9) { bg.fillStyle = `rgba(0,0,0,${(u - 0.9) * 8})`; bg.fillRect(x, y, w, h); }   // the change, a quick fade
    bg.restore(); bg.textBaseline = 'alphabetic';
  }
  // Release 46: Ironport Pier. Its brick edge stands above the water (a brick face with a stone coping, its shadow on the
  // water, black rubber fenders along it); stacks of containers, each a box in the light with its ribs and doors; and a
  // cargo ship that comes in from the open sea to the south, berths beside the jetty, and sails away again, on a loop.
  const SHIP_AWAY = 18000, SHIP_IN = 14000, SHIP_STAY = 16000, SHIP_OUT = 14000, SHIP_CYC = SHIP_AWAY + SHIP_IN + SHIP_STAY + SHIP_OUT;
  const CCOL = [['#c0392b', '#8a2a20'], ['#2f6fd1', '#1f4a8a'], ['#e0a020', '#a07010'], ['#2f9e5a', '#1f6a3a'], ['#d8d8dc', '#9a9aa0'], ['#7a5aa0', '#4f3a6a']];
  function container(x, y, w, ci, level) {   // one container (x, y: its top face's top-left), w long, seen from above and the south
    const [c0, c1] = CCOL[ci % CCOL.length], hh = 9;
    bg.fillStyle = c0; bg.fillRect(x, y, w, 12);                                          // its top
    bg.fillStyle = 'rgba(255,255,255,.18)'; bg.fillRect(x, y, w, 1.5);
    bg.fillStyle = c1; bg.fillRect(x, y + 12, w, hh);                                     // its south face
    bg.fillStyle = 'rgba(0,0,0,.18)'; for (let k = x + 3; k < x + w - 2; k += 3) bg.fillRect(k, y + 12, 0.8, hh);   // its ribs
    bg.fillStyle = 'rgba(0,0,0,.35)'; bg.fillRect(x, y + 12, w, 0.8); bg.fillRect(x + w - 0.8, y, 0.8, 12 + hh);
    void level;
  }
  function pierDraw(m, ox, oy, things, now, x0, y0, x1, y1) {
    const T = 16, isB = (x, y) => m.brick.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d) || (m.t[y] && m.t[y][x] === 'L' && m.z[y] && m.z[y][x] === 'ironport'), wet = (x, y) => m.t[y] && m.t[y][x] === 'W';
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!isB(x, y)) continue;
      const dx = x * T - ox, dy = y * T - oy;
      if (wet(x, y + 1)) things.push({ y: y * T + 15.7, draw: () => {   // the south edge: the brick wall down to the water
        bg.fillStyle = '#d8d0c0'; bg.fillRect(dx, dy + 14, T, 2.5);                                         // its coping
        const fg = bg.createLinearGradient(0, dy + 16, 0, dy + 28); fg.addColorStop(0, '#9a5a40'); fg.addColorStop(1, '#5e3626'); bg.fillStyle = fg; bg.fillRect(dx, dy + 16.5, T, 11);
        bg.fillStyle = 'rgba(0,0,0,.22)'; for (let r = 0; r < 3; r++) { bg.fillRect(dx, dy + 19.5 + r * 3.5, T, 0.6); for (let k = (r % 2) * 4; k < T; k += 8) bg.fillRect(dx + k, dy + 16.5 + r * 3.5, 0.6, 3.5); }
        bg.fillStyle = 'rgba(20,40,50,.35)'; bg.fillRect(dx, dy + 27.5, T, 5);                                // its shadow on the water
        if (x % 3 === 0) { bg.fillStyle = '#1e2124'; bg.beginPath(); bg.ellipse(dx + 8, dy + 23, 3, 4.5, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#3a3e42'; bg.fillRect(dx + 6, dy + 19, 4, 1); }   // a fender
      } });
      for (const [sx, side] of [[-1, 'w'], [1, 'e']]) if (wet(x + sx, y)) things.push({ y: y * T + 15.5, draw: () => {   // the jetty's sides
        const ex = side === 'w' ? dx - 3 : dx + T; bg.fillStyle = '#7a4a34'; bg.fillRect(ex, dy, 3, T); bg.fillStyle = '#d8d0c0'; bg.fillRect(side === 'w' ? dx - 1 : dx + T - 1, dy, 1.5, T);
        if (y % 3 === 0) { bg.fillStyle = '#1e2124'; bg.fillRect(side === 'w' ? ex - 2 : ex + 1, dy + 4, 3, 7); }
      } });
    }
    for (const [cx, cy, ci, hi] of m.containers || []) {   // the stacks
      const dx = cx * T - ox, dy = cy * T - oy; if (dx < -60 || dx > view.bw + 60 || dy < -80 || dy > view.bh + 40) continue;
      things.push({ y: cy * T + 15, draw: () => { bg.fillStyle = 'rgba(0,0,0,.22)'; bg.fillRect(dx + 2, dy + 16, 48, 5); for (let k = 0; k < hi; k++) container(dx, dy + 4 - k * 9, 46, ci + k * 2, k); } });
    }
    shipDraw(m, ox, oy, things, now);
  }
  function shipDraw(m, ox, oy, things, now) {
    const T = 16, t = Date.now() % SHIP_CYC; if (t < SHIP_AWAY) return;
    const [bx, by] = m.shipBerth, L = 15 * T, W = 4.6 * T, berthY = by * T, farY = (m.h + 4) * T;
    let y, moving = 0;
    if (t < SHIP_AWAY + SHIP_IN) { const u = (t - SHIP_AWAY) / SHIP_IN, e = 1 - Math.pow(1 - u, 3); y = farY + (berthY - farY) * e; moving = 1 - u; }
    else if (t < SHIP_AWAY + SHIP_IN + SHIP_STAY) y = berthY;
    else { const u = (t - SHIP_AWAY - SHIP_IN - SHIP_STAY) / SHIP_OUT; y = berthY + (farY - berthY) * u * u; moving = u; }
    const cx = bx * T + 8 - ox, top = y - oy;
    if (top > view.bh + 40 || top + L < -60) return;
    things.push({ y: by * T + 20, draw: () => {
      bg.save();
      bg.fillStyle = 'rgba(10,30,45,.35)'; bg.beginPath(); bg.moveTo(cx + 6, top + 10); bg.lineTo(cx + W / 2 + 6, top + 40); bg.lineTo(cx + W / 2 + 6, top + L + 6); bg.lineTo(cx - W / 2 + 6, top + L + 6); bg.lineTo(cx - W / 2 + 6, top + 40); bg.closePath(); bg.fill();   // its shadow
      if (moving > 0.05) { bg.fillStyle = `rgba(255,255,255,${0.45 * moving})`; for (let k = 0; k < 3; k++) { bg.beginPath(); bg.ellipse(cx, top + L + 10 + k * 12, W / 2 + k * 6, 4 + k * 2, 0, 0, Math.PI * 2); bg.fill(); } }   // its wake
      const hull = (inset, col) => { bg.fillStyle = col; bg.beginPath(); bg.moveTo(cx, top + inset); bg.quadraticCurveTo(cx + W / 2 - inset, top + 22, cx + W / 2 - inset, top + 52); bg.lineTo(cx + W / 2 - inset, top + L - inset); bg.lineTo(cx - W / 2 + inset, top + L - inset); bg.lineTo(cx - W / 2 + inset, top + 52); bg.quadraticCurveTo(cx - W / 2 + inset, top + 22, cx, top + inset); bg.closePath(); bg.fill(); };
      hull(0, '#1b2a3f'); hull(3, '#24395a');                                                         // the hull: navy, its sheer rim
      const dg = bg.createLinearGradient(cx - W / 2, 0, cx + W / 2, 0); dg.addColorStop(0, '#5e6e63'); dg.addColorStop(0.5, '#7d8c80'); dg.addColorStop(1, '#55645a');
      bg.fillStyle = dg; bg.fillRect(cx - W / 2 + 5, top + 34, W - 10, L - 48);                        // its deck
      bg.fillStyle = '#c0392b'; bg.fillRect(cx - W / 2 + 1, top + L - 6, W - 2, 6);                      // its stern, red below the waterline
      bg.fillStyle = '#f2f2f0'; bg.font = 'bold 7px Arial, sans-serif'; bg.textAlign = 'center'; bg.fillText('VOLTARIS STAR', cx, top + L - 8); bg.textAlign = 'left';
      for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) {                                        // its containers, in bays, two stacks wide
        const ci = (r * 3 + c + Math.floor(bx)) % CCOL.length, hi = 1 + ((r + c) % 3 === 0 ? 1 : 0);
        for (let k = 0; k < hi; k++) container(cx - W / 2 + 8 + c * (W / 2 - 8), top + 40 + r * 24 - k * 9, W / 2 - 9, ci + k, k);
      }
      const sy = top + L - 50;                                                                          // its bridge at the stern
      bg.fillStyle = '#d8dcde'; bg.fillRect(cx - W / 2 + 6, sy - 22, W - 12, 34); bg.fillStyle = '#f4f6f6'; bg.fillRect(cx - W / 2 + 6, sy - 30, W - 12, 9);
      bg.fillStyle = '#2b3a46'; for (let k = 0; k < 6; k++) bg.fillRect(cx - W / 2 + 10 + k * ((W - 20) / 6), sy - 17, (W - 20) / 6 - 2, 5);
      bg.fillStyle = '#2b3a46'; for (let k = 0; k < 6; k++) bg.fillRect(cx - W / 2 + 10 + k * ((W - 20) / 6), sy - 6, (W - 20) / 6 - 2, 4);
      bg.fillStyle = '#c0392b'; bg.fillRect(cx - 5, sy - 44, 10, 16); bg.fillStyle = '#1b1b1b'; bg.fillRect(cx - 5, sy - 46, 10, 3);   // its funnel
      bg.fillStyle = '#e8e8e8'; bg.fillRect(cx - 1, top + 12, 2, 22);                                   // the foremast
      bg.restore();
    } });
  }
  // Release 46: the scramble crossing's stripes: a band across each of its four sides and two across it diagonally
  function scrambleDraw(m, ox, oy, things, now) {
    const T = 16, [a, b, c, d] = m.scramble, x0 = a * T - ox, y0 = b * T - oy, x1 = (c + 1) * T - ox, y1 = (d + 1) * T - oy;
    if (x1 < -20 || x0 > view.bw + 20 || y1 < -20 || y0 > view.bh + 20) return;
    things.push({ y: b * T, draw: () => {
      bg.save(); bg.fillStyle = 'rgba(245,245,240,.92)';
      const bandH = (y) => { for (let x = x0 + 3; x < x1 - 3; x += 5) bg.fillRect(x, y, 2.6, 9); };
      const bandV = (x) => { for (let y = y0 + 3; y < y1 - 3; y += 5) bg.fillRect(x, y, 9, 2.6); };
      bandH(y0 + 2); bandH(y1 - 11); bandV(x0 + 2); bandV(x1 - 11);
      for (const [sx, sy, ex, ey] of [[x0 + 14, y0 + 14, x1 - 14, y1 - 14], [x1 - 14, y0 + 14, x0 + 14, y1 - 14]]) {   // the diagonals
        const len = Math.hypot(ex - sx, ey - sy), ang = Math.atan2(ey - sy, ex - sx);
        bg.save(); bg.translate(sx, sy); bg.rotate(ang);
        for (let k = 0; k < len; k += 5) bg.fillRect(k, -4.5, 2.6, 9);
        bg.restore();
      }
      bg.restore();
    } });
    // (release 46, the owner: "still doesnt look ... identifiable as shibuya"): when the walk signal comes on, everyone
    // crosses at once, in every direction, the diagonals too
    const CYC = 24000, WALK0 = 14000, t = Date.now() % CYC;
    const lit = t >= WALK0;
    things.push({ y: d * T + 15.9, draw: () => {   // the walk signals at the corners
      for (const [sx, sy] of [[x0 - 6, y0 - 6], [x1 + 2, y0 - 6], [x0 - 6, y1 + 2], [x1 + 2, y1 + 2]]) { bg.fillStyle = '#1b1f24'; bg.fillRect(sx, sy - 8, 5, 8); bg.fillStyle = lit ? '#3ee07a' : '#ff4a3a'; bg.fillRect(sx + 1, sy - 7, 3, 3); }
    } });
    if (!lit) return;
    const u = (t - WALK0) / (CYC - WALK0), looks = ['villager1', 'shopper2', 'officeworker', 'trainerf', 'skater', 'marina', 'jogger', 'hiker', 'villager2', 'elder', 'shopper1', 'trainerm'];
    const C = [[x0 - 4, y0 - 4], [x1 + 4, y0 - 4], [x1 + 4, y1 + 4], [x0 - 4, y1 + 4]];
    for (let i = 0; i < 24; i++) {
      const from = C[i % 4], to = i % 3 === 0 ? C[(i + 2) % 4] : C[(i + (i % 2 ? 1 : 3)) % 4];   // straight across, or the diagonal
      const delay = (i % 6) * 0.05, uu = Math.max(0, Math.min(1, (u - delay) / 0.75)); if (uu <= 0 || uu >= 1) continue;
      const jx = ((i * 37) % 13) - 6, jy = ((i * 23) % 11) - 5;
      const px = from[0] + (to[0] - from[0]) * uu + jx, py = from[1] + (to[1] - from[1]) * uu + jy;
      const dxv = to[0] - from[0], dyv = to[1] - from[1], row = Math.abs(dxv) > Math.abs(dyv) ? (dxv > 0 ? 3 : 2) : (dyv > 0 ? 0 : 1);
      things.push({ y: py + oy + 15, draw: () => person(bg, looks[i % looks.length], (Math.floor(now / 140 + i) % 4) * 16, row * 20, 16, 20, px - 8, py - 16, 16, 20, true) });
    }
  }
  function railScreen(px, py, x) {
    const now = performance.now(), sx = px - 6, sy = py - 26, w = 28, h = 13;
    bg.fillStyle = '#2b3036'; bg.fillRect(px + 7, sy + h, 1.6, py - sy - h - 8);                                // its post
    bg.fillStyle = '#1b1f24'; bg.fillRect(sx - 1, sy - 1, w + 2, h + 2);
    screenShow(sx, sy, w, h, x, now);
    bg.fillStyle = 'rgba(255,255,255,.18)'; bg.fillRect(sx, sy, w, 0.6);
  }
  function billboards(m, ox, oy, things, now) {
    const T = 16;
    for (const b of m.buildings) {
      if (!b.screen) continue;
      const bx = b.x * T - ox, base = (b.y + b.h) * T - oy, H = b.hT * T;
      if (bx > view.bw + 40 || bx + b.w * T < -40 || base < -10 || base - H > view.bh + 40) continue;
      const w = b.anime ? b.w * T + 10 : b.shib ? Math.min(b.w * T - 6, 92) : Math.min(b.w * T - 12, 70), h = Math.round(w * (b.anime ? 0.8 : b.shib ? 0.62 : 0.42)), x = bx + (b.w * T - w) / 2, y = base - H * (b.anime ? 0.92 : b.shib ? 0.86 : 0.78);
      things.push({ y: (b.y + b.h) * T - 0.4, draw: () => {
        bg.fillStyle = '#15181c'; bg.fillRect(x - 2, y - 2, w + 4, h + 4);
        bg.fillStyle = '#3a4048'; bg.fillRect(x - 2, y + h + 2, w + 4, 2);
        if (b.anime) { animeShow(x, y, w, h, now); bg.fillStyle = '#3a4048'; bg.fillRect(x + w * 0.2, y + h + 4, 3, 10); bg.fillRect(x + w * 0.8 - 3, y + h + 4, 3, 10); if (nightNow()) { bg.save(); bg.globalCompositeOperation = 'lighter'; bg.globalAlpha = 0.22; bg.fillStyle = '#bfe0ff'; bg.fillRect(x - 8, y - 8, w + 16, h + 16); bg.restore(); } return; }   // (release 48: the biggest screen in the city)
        screenShow(x, y, w, h, (b.x * 7 + b.y * 13 + b.screen * 5) % 97, now, b.jp ? ADS_JP : null);
        if (b.shib) {   // a news ticker running under the big screen
          const ty = y + h + 2; bg.fillStyle = '#0b0d10'; bg.fillRect(x, ty, w, 7);
          bg.save(); bg.beginPath(); bg.rect(x, ty, w, 7); bg.clip(); bg.fillStyle = '#ffd84a'; bg.font = 'bold 5.5px Arial, sans-serif';
          const msg = b.jp ? 'ボルタリス ニュース ・ グランドトーナメント チケット発売中 ・ LRT 毎分運行 ・ サーキットパークで色違いを目撃 ・ ' : 'VOLTARIS NEWS  -  GRAND TOURNAMENT TICKETS ON SALE  -  LRT EVERY MINUTE  -  SHINY SIGHTED IN CIRCUIT PARK  -  ', mw = bg.measureText(msg).width, off = (now / 30 + b.x * 17) % mw;
          bg.fillText(msg + msg, x - off, ty + 5.6); bg.restore();
          for (const [nx, word, col] of b.jp ? [[bx + 2, 'カラオケ', '#ff4aa8'], [bx + b.w * T - 9, 'ラーメン', '#4ae0ff']] : [[bx + 2, 'OPEN', '#ff4aa8'], [bx + b.w * T - 9, 'BAR', '#4ae0ff']]) {   // neon signs up its sides
            if (H < 80) break;
            bg.save(); bg.fillStyle = '#121418'; bg.fillRect(nx - 1, base - H * 0.6, 8, word.length * 8 + 4);
            bg.shadowColor = col; bg.shadowBlur = nightNow() ? 6 : 2; bg.fillStyle = col; bg.font = 'bold 7px Arial, sans-serif'; bg.textAlign = 'center';
            for (let i = 0; i < word.length; i++) bg.fillText(word[i], nx + 3, base - H * 0.6 + 8 + i * 8);
            bg.restore();
          }
        }
        if (b.shib && H > 90) {   // (release 46: a second, tall screen down its side)
          const sw = 14, sh = Math.min(70, H * 0.42), sx2 = bx + b.w * T - sw - 3, sy2 = y + h + 6;
          bg.fillStyle = '#15181c'; bg.fillRect(sx2 - 1.5, sy2 - 1.5, sw + 3, sh + 3);
          const k = Math.floor((now + b.x * 997) / 3000) % 4, cols = [['#ff3a8a', '#ffb13a'], ['#2ad0ff', '#6a4aff'], ['#30e07a', '#1a8aff'], ['#ffe14a', '#ff5a2a']][k];
          const gg = bg.createLinearGradient(0, sy2, 0, sy2 + sh); gg.addColorStop(0, cols[0]); gg.addColorStop(1, cols[1]); bg.fillStyle = gg; bg.fillRect(sx2, sy2, sw, sh);
          bg.fillStyle = 'rgba(255,255,255,.9)'; bg.font = 'bold 8px Arial, sans-serif'; bg.textAlign = 'center';
          const word = (b.jp ? ['新発売', 'セール', 'ライブ', '限定'] : ['NEW', 'SALE', 'LIVE', 'VOLT'])[k]; for (let i = 0; i < word.length; i++) bg.fillText(word[i], sx2 + sw / 2, sy2 + 12 + i * 10 + ((now / 60) % 10));
          bg.textAlign = 'left';
        }
        if (nightNow()) { bg.save(); bg.globalCompositeOperation = 'lighter'; bg.globalAlpha = 0.18; bg.fillStyle = '#9cc8ff'; bg.fillRect(x - 6, y - 6, w + 12, h + 12); bg.restore(); }
      } });
    }
  }
  // Release 46/48: C1, the terraced hillside (static/wild-map.js cityHill), drawn on the ground, under trees and people.
  // The lower a level, the darker it lies, and each terrace casts a shadow on the level behind it (release 48, the owner:
  // "The elevation also isnt clear on c1 - maybe darken the lower levels on the back of the hills"); a stone wall face along
  // each terrace's lower edge, a coping along its rim; the brook with rocky banks, rising from its spring, tumbling over
  // the walls, ending in a pool; the trails paved in the pier's brick; stone steps laid along each trail where it climbs;
  // one arched stone bridge; the east retaining wall with its way in; the lawn fading to the sand; the viewing deck.
  function hillDraw(m, ox, oy, now) {
    const T = 16, H = m.hill, [BX0, BY0, BX1, BY1] = H.box, P = (x, y) => [x * T - ox, y * T - oy];
    if (BX1 * T - ox < -40 || BX0 * T - ox > view.bw + 40 || BY0 * T - oy > view.bh + 60 || 129 * T - oy < -60) return;
    const poly = (pts, close) => { bg.beginPath(); pts.forEach(([x, y], i) => { const [px, py] = P(x, y); if (i) bg.lineTo(px, py); else bg.moveTo(px, py); }); if (close) bg.closePath(); };
    const [bx0, by0] = P(BX0, BY0), bw = (BX1 - BX0) * T, bh = (BY1 - BY0) * T;
    bg.save();
    bg.beginPath(); bg.rect(bx0, by0, bw, bh + 30); bg.clip();
    bg.fillStyle = 'rgba(12,32,10,.20)'; bg.fillRect(bx0, by0, bw, bh + 30);   // the foot of the hill, lowest, darkest
    for (const rg of H.rings) {
      // the shadow this terrace casts on the level behind it (its north side)
      bg.save(); bg.beginPath(); bg.rect(bx0, by0, bw, bh + 30); rg.pts.forEach(([x, y], i) => { const [px, py] = P(x, y); if (i) bg.lineTo(px, py); else bg.moveTo(px, py); }); bg.closePath(); bg.clip('evenodd');
      bg.translate(0, -5); poly([...rg.pts.slice(11), rg.pts[0], rg.pts[1]]); bg.strokeStyle = 'rgba(8,20,6,.22)'; bg.lineWidth = 14; bg.lineJoin = 'round'; bg.stroke(); bg.restore();
      poly(rg.pts, true); bg.fillStyle = 'rgba(240,255,200,.085)'; bg.fill();   // each level up a little brighter
      const F = rg.face * T;
      for (let i = 0; i < rg.lower.length - 1; i++) {
        const [ax, ay] = P(...rg.lower[i]), [bx, by] = P(...rg.lower[i + 1]);
        bg.fillStyle = 'rgba(0,0,0,.30)'; bg.beginPath(); bg.moveTo(ax, ay + F); bg.lineTo(bx, by + F); bg.lineTo(bx, by + F + 8); bg.lineTo(ax, ay + F + 8); bg.fill();
        bg.fillStyle = '#958b7d'; bg.beginPath(); bg.moveTo(ax, ay); bg.lineTo(bx, by); bg.lineTo(bx, by + F); bg.lineTo(ax, ay + F); bg.fill();
        bg.fillStyle = '#776f62'; bg.beginPath(); bg.moveTo(ax, ay + F * 0.55); bg.lineTo(bx, by + F * 0.55); bg.lineTo(bx, by + F); bg.lineTo(ax, ay + F); bg.fill();
        bg.strokeStyle = 'rgba(0,0,0,.2)'; bg.lineWidth = 0.7; bg.beginPath();
        for (const f of [0.3, 0.55, 0.8]) { bg.moveTo(ax, ay + F * f); bg.lineTo(bx, by + F * f); }
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 7));
        for (let k = 0; k < n; k++) { const t = (k + (i % 2) * 0.5) / n, jx = ax + (bx - ax) * t, jy = ay + (by - ay) * t; bg.moveTo(jx, jy + F * (k % 2 ? 0.3 : 0.55)); bg.lineTo(jx, jy + F * (k % 2 ? 0.55 : 0.8)); }
        bg.stroke();
        bg.fillStyle = 'rgba(0,0,0,.45)'; bg.beginPath(); bg.moveTo(ax, ay + F - 1); bg.lineTo(bx, by + F - 1); bg.lineTo(bx, by + F + 0.6); bg.lineTo(ax, ay + F + 0.6); bg.fill();
      }
      poly([...rg.pts, rg.pts[0]]); bg.strokeStyle = '#d6cfc2'; bg.lineWidth = 1.6; bg.stroke();   // the coping along its rim
    }
    // the brook: wet earth banks, the water, a light ripple along its middle, stones on its banks
    const side = (k) => H.brook.map(([x, y, w], i) => { const a = H.brook[Math.max(0, i - 1)], b = H.brook[Math.min(H.brook.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (b[1] - a[1]) / L * w * k, y + (b[0] - a[0]) / L * w * k]; });
    const band = (k, fill) => { const L = side(k), R = side(-k).reverse(); poly([...L, ...R], true); bg.fillStyle = fill; bg.fill(); };
    band(0.78, 'rgba(60,46,30,.55)'); band(0.62, '#4f3f2b'); band(0.5, '#2f6f86'); band(0.32, '#4b97ae'); band(0.14, '#6cb6c8');
    bg.save(); poly(H.brook.map(([x, y]) => [x - 0.05, y])); bg.setLineDash([3, 6]); bg.lineDashOffset = -now / 55; bg.strokeStyle = 'rgba(220,244,250,.75)'; bg.lineWidth = 1; bg.stroke(); bg.restore();
    { const [sx, sy] = P(H.brook[0][0], H.brook[0][1]);   // the spring: water welling up among rocks
      for (const [dx, dy, rr] of [[-5, -3, 4], [4, -4, 3.5], [-2, -6, 3], [6, 0, 2.6]]) { bg.fillStyle = '#6e675c'; bg.beginPath(); bg.ellipse(sx + dx, sy + dy + 1, rr, rr * 0.7, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#a8a092'; bg.beginPath(); bg.ellipse(sx + dx - 0.6, sy + dy - 0.4, rr * 0.75, rr * 0.5, 0, 0, Math.PI * 2); bg.fill(); }
      const u = (now / 900) % 1; bg.strokeStyle = `rgba(235,250,255,${0.6 * (1 - u)})`; bg.lineWidth = 0.8; bg.beginPath(); bg.ellipse(sx, sy + 1, 2 + u * 4, (2 + u * 4) * 0.5, 0, 0, Math.PI * 2); bg.stroke(); }
    for (const [x, y, rr] of H.stones) { const [px, py] = P(x, y), s = rr * T; bg.fillStyle = 'rgba(0,0,0,.25)'; bg.beginPath(); bg.ellipse(px + 1, py + 1.2, s, s * 0.6, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#7d766a'; bg.beginPath(); bg.ellipse(px, py, s, s * 0.65, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#b3ab9c'; bg.beginPath(); bg.ellipse(px - s * 0.25, py - s * 0.2, s * 0.6, s * 0.35, 0, 0, Math.PI * 2); bg.fill(); }
    for (const [fx, fy, face] of H.falls) {   // where it tumbles over a wall: over rocks, white water, foam at the foot
      const [x, y] = P(fx, fy), F = face * T;
      bg.fillStyle = '#4a4238'; bg.beginPath(); bg.ellipse(x - 6, y + F * 0.5, 3.5, F * 0.45, 0, 0, Math.PI * 2); bg.ellipse(x + 6, y + F * 0.55, 3.2, F * 0.42, 0, 0, Math.PI * 2); bg.fill();
      bg.fillStyle = '#7cc3d6'; bg.beginPath(); bg.moveTo(x - 4.5, y - 1); bg.quadraticCurveTo(x - 5.5, y + F * 0.5, x - 4, y + F); bg.lineTo(x + 4, y + F); bg.quadraticCurveTo(x + 5.5, y + F * 0.5, x + 4.5, y - 1); bg.fill();
      bg.fillStyle = 'rgba(255,255,255,.8)'; for (let k = 0; k < 5; k++) { const o = (now / 80 + k * 3.7) % (F + 2); bg.fillRect(x - 3.6 + k * 1.8, y - 1 + o * 0.4, 0.7, F * 0.6); }
      bg.fillStyle = 'rgba(255,255,255,.9)'; bg.beginPath(); bg.ellipse(x, y + F + 1, 7, 2.4, 0, 0, Math.PI * 2); bg.fill();
      bg.fillStyle = 'rgba(255,255,255,.6)'; bg.beginPath(); bg.ellipse(x + 2 + Math.sin(now / 300), y + F + 3, 3, 1.1, 0, 0, Math.PI * 2); bg.fill();
    }
    const [pcx, pcy] = P(H.pool[0], H.pool[1]), prx = H.pool[2] * T, pry = H.pool[3] * T;   // the pool, a natural one ringed with stones
    bg.fillStyle = 'rgba(60,46,30,.55)'; bg.beginPath(); bg.ellipse(pcx, pcy, prx + 5, pry + 4, 0, 0, Math.PI * 2); bg.fill();
    bg.fillStyle = '#2f6f86'; bg.beginPath(); bg.ellipse(pcx, pcy + 1, prx, pry, 0, 0, Math.PI * 2); bg.fill();
    bg.fillStyle = '#4b97ae'; bg.beginPath(); bg.ellipse(pcx - 3, pcy, prx * 0.8, pry * 0.7, 0, 0, Math.PI * 2); bg.fill();
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2 + 0.3, rx = pcx + Math.cos(a) * (prx + 2), ry = pcy + Math.sin(a) * (pry + 2), s = 2.6 + ((k * 7) % 4); bg.fillStyle = '#7d766a'; bg.beginPath(); bg.ellipse(rx, ry + 0.8, s, s * 0.62, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#b3ab9c'; bg.beginPath(); bg.ellipse(rx - 0.6, ry - 0.5, s * 0.62, s * 0.36, 0, 0, Math.PI * 2); bg.fill(); }
    for (let k = 0; k < 2; k++) { const u = ((now / 1600) + k / 2) % 1; bg.strokeStyle = `rgba(255,255,255,${0.4 * (1 - u)})`; bg.lineWidth = 0.8; bg.beginPath(); bg.ellipse(pcx - prx * 0.5, pcy - pry * 0.3, 3 + u * 14, (3 + u * 14) * 0.35, 0, 0, Math.PI * 2); bg.stroke(); }
    // the trails, paved in the pier's brick, a darker kerb along each side
    const pave = window.WAArt && window.WAArt.pic('f_flagstone');   // (release 48: the trails in pale stone, as designed; the pier's brick stays on the pier and the street pavements)
    let pat = '#cfc8bc'; if (pave) { pat = bg.createPattern(pave, 'repeat'); if (pat.setTransform) pat.setTransform(new DOMMatrix([0.25, 0, 0, 0.25, -ox, -oy])); }
    bg.lineJoin = 'round'; bg.lineCap = 'round';
    H.paths.forEach((pp, i) => { const w = i === 1 ? 1.15 : 1; poly(pp); bg.strokeStyle = '#a69e90'; bg.lineWidth = w * T + 3; bg.stroke(); poly(pp); bg.strokeStyle = pat; bg.lineWidth = w * T; bg.stroke(); });
    { const [ex, ey] = P(31, H.entry[1]); bg.fillStyle = '#a69e90'; bg.fillRect(ex - 2, ey - 1, 3 * T + 4, (H.entry[2] - H.entry[1] + 1) * T + 2); bg.fillStyle = pat; bg.fillRect(ex - 1, ey, 3 * T + 2, (H.entry[2] - H.entry[1] + 1) * T); }   // the way in, as wide as its gap
    // the steps: laid along the trail wherever it climbs a terrace, treads square to the way it runs, cheek walls, handrails
    for (const f of H.flights) {
      const [x, y] = P(f.x, f.y), ux = f.dx, uy = f.dy, len = f.face ? Math.min(2.6 * T, (f.face * T + 6) / Math.max(0.35, Math.abs(uy))) : 0.9 * T;
      const dir = f.face ? (uy >= 0 ? 1 : -1) : 1, s0 = f.face ? (dir > 0 ? -3 : len - 3) : -len / 2, wv = 0.62 * T, nx = -uy, ny = ux;
      const n = Math.max(3, Math.round(len / 3.2));
      for (let k = 0; k < n; k++) {
        const t = s0 * dir + (k / n) * len * (f.face ? dir : 1), cx = x + ux * t, cy = y + uy * t;
        bg.fillStyle = k % 2 ? '#d9d2c6' : '#c4bcaf'; bg.beginPath(); bg.moveTo(cx + nx * wv, cy + ny * wv); bg.lineTo(cx - nx * wv, cy - ny * wv); bg.lineTo(cx - nx * wv + ux * 3.2, cy - ny * wv + uy * 3.2); bg.lineTo(cx + nx * wv + ux * 3.2, cy + ny * wv + uy * 3.2); bg.fill();
        bg.strokeStyle = 'rgba(0,0,0,.32)'; bg.lineWidth = 0.8; bg.beginPath(); bg.moveTo(cx + nx * wv + ux * 3, cy + ny * wv + uy * 3); bg.lineTo(cx - nx * wv + ux * 3, cy - ny * wv + uy * 3); bg.stroke();
      }
      const a0 = s0 * dir, a1 = a0 + len * (f.face ? dir : 1);
      for (const sd of [1, -1]) {   // cheek walls and a steel handrail on each side
        const ex0 = x + ux * a0 + nx * wv * sd, ey0 = y + uy * a0 + ny * wv * sd, ex1 = x + ux * a1 + nx * wv * sd, ey1 = y + uy * a1 + ny * wv * sd;
        bg.strokeStyle = '#8c867b'; bg.lineWidth = 2.4; bg.beginPath(); bg.moveTo(ex0, ey0); bg.lineTo(ex1, ey1); bg.stroke();
        bg.strokeStyle = '#4a5058'; bg.lineWidth = 0.9; bg.beginPath(); bg.moveTo(ex0, ey0 - 4); bg.lineTo(ex1, ey1 - 4); bg.stroke();
        bg.fillStyle = '#4a5058'; bg.fillRect(ex0 - 0.5, ey0 - 4, 1, 4); bg.fillRect(ex1 - 0.5, ey1 - 4, 1, 4);
      }
    }
    // the bridge: one arched stone footbridge on the low walk, its abutments on the banks, parapets either side
    for (const [bx, by] of H.bridges) {
      const [x, y] = P(bx, by), L = 2.6 * T, x0 = x - L / 2, x1 = x + L / 2, top = y - 6, rise = 3.5;
      bg.fillStyle = 'rgba(0,0,0,.3)'; bg.beginPath(); bg.ellipse(x + 2, y + 8, L * 0.42, 3.5, 0, 0, Math.PI * 2); bg.fill();          // its shadow on the water
      bg.fillStyle = '#8f877a'; bg.beginPath(); bg.moveTo(x0, top + 12); bg.quadraticCurveTo(x, top + 12 - rise * 2, x1, top + 12); bg.lineTo(x1, top + 16); bg.lineTo(x0, top + 16); bg.fill();   // the arch's face
      bg.fillStyle = '#2c3a3a'; bg.beginPath(); bg.moveTo(x0 + 6, top + 16); bg.quadraticCurveTo(x, top + 4, x1 - 6, top + 16); bg.fill();   // under the arch
      bg.fillStyle = '#cfc7b8'; bg.beginPath(); bg.moveTo(x0, top + 2); bg.quadraticCurveTo(x, top + 2 - rise * 2, x1, top + 2); bg.lineTo(x1, top + 12); bg.quadraticCurveTo(x, top + 12 - rise * 2, x0, top + 12); bg.fill();   // its deck
      bg.strokeStyle = 'rgba(0,0,0,.14)'; bg.lineWidth = 0.6; for (let k = 1; k < 8; k++) { const t = k / 8, px = x0 + (x1 - x0) * t, dy = -rise * 2 * 2 * t * (1 - t) * 1; bg.beginPath(); bg.moveTo(px, top + 2 + dy); bg.lineTo(px, top + 12 + dy); bg.stroke(); }
      for (const [o, c] of [[0, '#e2dbcd'], [11, '#bdb4a5']]) {   // the parapets
        bg.fillStyle = c; bg.beginPath(); bg.moveTo(x0, top + o); bg.quadraticCurveTo(x, top + o - rise * 2, x1, top + o); bg.lineTo(x1, top + o - 3); bg.quadraticCurveTo(x, top + o - 3 - rise * 2, x0, top + o - 3); bg.fill();
      }
      for (const px of [x0, x1]) { bg.fillStyle = '#b7ae9f'; bg.fillRect(px - 2, top - 5, 4, 19); bg.fillStyle = '#e8e1d4'; bg.fillRect(px - 2.5, top - 6, 5, 2); }   // end posts
    }
    bg.restore();
    // the east retaining wall, its coping and shadow, open where the way in passes
    { const [x, y0] = P(BX1, BY0), [, y1] = P(BX1, BY1), [, g0] = P(0, H.entry[1]), [, g1] = P(0, H.entry[2] + 1);
      for (const [a, b] of [[y0, g0], [g1, y1]]) { bg.fillStyle = 'rgba(0,0,0,.22)'; bg.fillRect(x - 3, a, 3, b - a); bg.fillStyle = '#a59b8c'; bg.fillRect(x, a, 6, b - a); bg.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = a + 6; yy < b; yy += 6) bg.fillRect(x, yy, 6, 0.7); bg.fillStyle = '#d6cfc2'; bg.fillRect(x, a, 1.5, b - a); }
      for (const py of [g0, g1]) { bg.fillStyle = '#b8ae9e'; bg.fillRect(x - 1, py - 4, 8, 6); bg.fillStyle = '#e4ddd0'; bg.fillRect(x - 1, py - 5, 8, 1.5); } }
    // the lawn fading to the sand: dry grass, then sand, the edge wandering, tufts straying out onto the sand
    { const [x0, y0] = P(0, 119.6), [x1, y1] = P(32, 126.5), g = bg.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, 'rgba(127,154,76,0)'); g.addColorStop(0.3, 'rgba(127,154,76,.35)'); g.addColorStop(0.55, 'rgba(185,176,106,.45)'); g.addColorStop(0.8, 'rgba(220,200,142,.35)'); g.addColorStop(1, 'rgba(230,207,154,0)');
      bg.fillStyle = g; bg.fillRect(x0, y0, x1 - x0, y1 - y0);
      for (const [x, y, rx, ry, green] of H.patches) { const [px, py] = P(x, y); bg.fillStyle = green ? 'rgba(127,154,76,.5)' : 'rgba(226,204,148,.55)'; bg.beginPath(); bg.ellipse(px, py, rx * T, ry * T, 0, 0, Math.PI * 2); bg.fill(); }
      bg.strokeStyle = '#7a8f44'; bg.lineWidth = 0.8; bg.beginPath();
      for (const [x, y] of H.tufts) { const [px, py] = P(x, y); for (let i = 0; i < 3; i++) { bg.moveTo(px + i * 1.5, py); bg.quadraticCurveTo(px + i * 1.5 + (i - 1), py - 3, px + i * 1.5 + (i - 1) * 2, py - 4.5); } }
      bg.stroke(); }
    // (release 48, the owner: "remove the brown thing at the top of the hillside": the viewing deck is gone)
  }
  // Release 48 (the owner: "Compress the factory related buildings at the top and add tall walls around them as they are
  // not intended to be passable or entry"): the plant's compound walls: tall precast concrete panels, a coping, razor
  // wire along the top, high-voltage signs on the street side, a shadow at the foot; drawn row by row so what stands
  // inside or outside them overlaps them in the right order.
  function compoundDraw(m, ox, oy, things) {
    const T = 16, HH = 30;
    for (const [x0, y0, x1, y1] of m.compound) {
      if (x1 * T - ox < -40 || x0 * T - ox > view.bw + 40 || y1 * T - oy < -40 || y0 * T - oy - HH > view.bh + 40) continue;
      const wire = (ax, ay, bx) => { bg.strokeStyle = '#7e858d'; bg.lineWidth = 0.7; for (let x = ax; x < bx; x += 3.4) { bg.beginPath(); bg.arc(x, ay - 2.2, 2, 0, Math.PI * 2); bg.stroke(); } };
      const face = (lx, rx, base) => {   // a run of wall facing south: its face, panel joints, its coping, wire on top, shadow at its foot
        const top = base - HH, g = bg.createLinearGradient(0, top, 0, base); g.addColorStop(0, '#cbc7bf'); g.addColorStop(0.7, '#aeaaa2'); g.addColorStop(1, '#8e8a83');
        const sh = bg.createLinearGradient(0, base, 0, base + 12); sh.addColorStop(0, 'rgba(0,0,0,.34)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); bg.fillStyle = sh; bg.fillRect(lx, base, rx - lx, 12);
        bg.fillStyle = g; bg.fillRect(lx, top, rx - lx, HH);
        bg.fillStyle = 'rgba(0,0,0,.16)'; for (let x = lx + 24; x < rx; x += 24) bg.fillRect(x, top + 3, 1, HH - 3); bg.fillRect(lx, top + HH * 0.55, rx - lx, 0.8);
        bg.fillStyle = 'rgba(0,0,0,.28)'; bg.fillRect(lx, base - 2, rx - lx, 2);
        bg.fillStyle = '#e4e1da'; bg.fillRect(lx - 1, top - 3, rx - lx + 2, 4); bg.fillStyle = 'rgba(0,0,0,.18)'; bg.fillRect(lx, top + 1, rx - lx, 1.2);
        wire(lx + 1, top - 3, rx);
      };
      const [nx0] = [x0 * T - ox], nx1 = (x1 + 1) * T - ox;
      things.push({ y: y0 * T + 8, draw: () => face(nx0 + 3, nx1 - 3, y0 * T + 8 - oy) });                       // the north wall (its inner face)
      for (let y = y0; y <= y1; y++) for (const [x, side] of [[x0, -1], [x1, 1]]) {                               // the side walls, a row at a time
        const sx = side < 0 ? x * T - ox + 3 : (x + 1) * T - ox - 9, top = y * T + 8 - oy - HH;
        things.push({ y: y * T + 15, draw: () => { bg.fillStyle = '#9a968e'; bg.fillRect(sx, top, 6, T + (y === y1 ? 4 : 0)); bg.fillStyle = '#e4e1da'; bg.fillRect(sx - 0.5, top - 3, 7, T + 1); bg.fillStyle = 'rgba(0,0,0,.2)'; bg.fillRect(side < 0 ? sx - 2 : sx + 6, top, 2, T); bg.strokeStyle = '#7e858d'; bg.lineWidth = 0.7; for (let k = 0; k < T; k += 3.4) { bg.beginPath(); bg.arc(sx + 3, top - 5 + k, 2, 0, Math.PI * 2); bg.stroke(); } } });
      }
      things.push({ y: y1 * T + 15.5, draw: () => {                                                               // the south wall, on the street
        const base = y1 * T + 14 - oy; face(nx0 + 3, nx1 - 3, base);
        for (let x = nx0 + 40; x < nx1 - 30; x += 128) {   // a high-voltage sign now and then
          const sy = base - HH + 8; bg.fillStyle = '#f2c12e'; bg.fillRect(x, sy, 16, 11); bg.strokeStyle = '#1c1c1c'; bg.lineWidth = 0.8; bg.strokeRect(x + 0.5, sy + 0.5, 15, 10);
          bg.fillStyle = '#1c1c1c'; bg.beginPath(); bg.moveTo(x + 9, sy + 1.5); bg.lineTo(x + 5.5, sy + 6); bg.lineTo(x + 8, sy + 6); bg.lineTo(x + 6.5, sy + 9.5); bg.lineTo(x + 10.5, sy + 4.8); bg.lineTo(x + 8, sy + 4.8); bg.closePath(); bg.fill();
        }
      } });
    }
  }
  // Release 46 (the owner: "The bridge on the lake should have a visible support under for its depth and 3d look"): a
  // bridge running across the water shows its deck's thickness below its edge, piers down into the water with their
  // shadows and ripples, and a steel rail along each side.
  function cityBridges(m, ox, oy, things, x0, y0, x1, y1) {
    const T = 16, isQ = (x, y) => m.t[y] && m.t[y][x] === 'Q', wet = (x, y) => m.t[y] && (m.t[y][x] === 'W');
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!isQ(x, y) || isQ(x, y + 1)) continue;   // the bridge's south edge (east-west bridges)
      if (!(isQ(x - 1, y) || isQ(x + 1, y))) continue;
      const dx = x * T - ox, dy = y * T - oy;
      things.push({ y: y * T + 15.6, draw: () => {
        const fg = bg.createLinearGradient(0, dy + 16, 0, dy + 22); fg.addColorStop(0, '#b9b4aa'); fg.addColorStop(1, '#7c776d');
        bg.fillStyle = fg; bg.fillRect(dx, dy + 15, T, 6);                                     // the deck's edge: its thickness
        bg.fillStyle = 'rgba(0,0,0,.28)'; bg.fillRect(dx, dy + 21, T, 4);                        // its shadow on the water
        if (wet(x, y + 1) && x % 3 === 0) {                                                      // a pier into the water
          const pg = bg.createLinearGradient(dx + 5, 0, dx + 11, 0); pg.addColorStop(0, '#a9a49a'); pg.addColorStop(1, '#6e695f');
          bg.fillStyle = pg; bg.fillRect(dx + 5, dy + 21, 6, 9);
          bg.fillStyle = 'rgba(255,255,255,.35)'; bg.fillRect(dx + 3, dy + 30, 10, 1); bg.fillStyle = 'rgba(255,255,255,.18)'; bg.fillRect(dx + 1, dy + 32, 14, 0.8);   // ripples round it
        }
        bg.fillStyle = '#4b525a'; bg.fillRect(dx, dy + 12, T, 1.2); if (x % 2 === 0) bg.fillRect(dx + 1, dy + 9, 1.2, 4);   // the rail
        bg.fillStyle = '#aab2ba'; bg.fillRect(dx, dy + 11.6, T, 0.5);
      } });
      if (!isQ(x, y - 1)) continue;
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {   // the north rail
      if (!isQ(x, y) || isQ(x, y - 1) || !(isQ(x - 1, y) || isQ(x + 1, y))) continue;
      const dx = x * T - ox, dy = y * T - oy;
      things.push({ y: y * T + 2, draw: () => { bg.fillStyle = '#4b525a'; bg.fillRect(dx, dy + 1, T, 1.2); if (x % 2 === 0) bg.fillRect(dx + 1, dy - 2, 1.2, 4); bg.fillStyle = '#aab2ba'; bg.fillRect(dx, dy + 0.6, T, 0.5); } });
    }
  }
  // Release 46 (the owner: "The 2 fountains look like they are cheaply stacked together ... improve the design into way way
  // realistic"): one great tiered fountain: a wide stone basin with its rim and water, a carved pedestal, two bowls, jets
  // falling from each in arcs, spray and ripples; lit at night.
  function bigFountain(m, ox, oy, things, now) {
    const T = 16, [fx0, fy0] = m.bigFountain, cx = fx0 * T + 8 - ox, cy = fy0 * T + 10 - oy;
    if (cx < -80 || cx > view.bw + 80 || cy < -80 || cy > view.bh + 80) return;
    things.push({ y: fy0 * T + 15, draw: () => {
      bg.save();
      bg.fillStyle = 'rgba(0,0,0,.22)'; bg.beginPath(); bg.ellipse(cx, cy + 9, 40, 14, 0, 0, Math.PI * 2); bg.fill();
      const rim = bg.createLinearGradient(0, cy - 4, 0, cy + 10); rim.addColorStop(0, '#e4ded2'); rim.addColorStop(1, '#a49d90');
      bg.fillStyle = rim; bg.beginPath(); bg.ellipse(cx, cy + 4, 38, 13, 0, 0, Math.PI * 2); bg.fill();   // the basin's wall
      bg.fillStyle = '#cfc8bb'; bg.beginPath(); bg.ellipse(cx, cy, 38, 12.5, 0, 0, Math.PI * 2); bg.fill();
      const wg = bg.createRadialGradient(cx - 8, cy - 3, 2, cx, cy, 34); wg.addColorStop(0, '#9fd8ec'); wg.addColorStop(1, '#3f86a6');
      bg.fillStyle = wg; bg.beginPath(); bg.ellipse(cx, cy, 34, 10.5, 0, 0, Math.PI * 2); bg.fill();   // its water
      for (let k = 0; k < 3; k++) { const r = ((now / 900 + k / 3) % 1); bg.strokeStyle = `rgba(255,255,255,${0.45 * (1 - r)})`; bg.lineWidth = 0.8; bg.beginPath(); bg.ellipse(cx, cy, 8 + r * 24, (8 + r * 24) * 0.3, 0, 0, Math.PI * 2); bg.stroke(); }
      const ped = bg.createLinearGradient(cx - 5, 0, cx + 5, 0); ped.addColorStop(0, '#d8d1c4'); ped.addColorStop(1, '#948d80');
      bg.fillStyle = ped; bg.fillRect(cx - 4, cy - 24, 8, 24);                                          // the pedestal
      bg.fillStyle = '#b8b0a2'; bg.fillRect(cx - 6, cy - 3, 12, 3);
      for (const [by, rx] of [[cy - 14, 16], [cy - 27, 9]]) {                                          // the two bowls
        bg.fillStyle = '#9c9588'; bg.beginPath(); bg.ellipse(cx, by + 2, rx, rx * 0.32, 0, 0, Math.PI); bg.fill();
        bg.fillStyle = '#ddd6c9'; bg.beginPath(); bg.ellipse(cx, by, rx, rx * 0.32, 0, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = '#7fc0dc'; bg.beginPath(); bg.ellipse(cx, by, rx - 2, rx * 0.26, 0, 0, Math.PI * 2); bg.fill();
        bg.strokeStyle = 'rgba(205,236,248,.8)'; bg.lineWidth = 1; for (let k = -3; k <= 3; k++) { const ex = cx + k * rx / 3.2; bg.beginPath(); bg.moveTo(ex, by + 1); bg.quadraticCurveTo(ex + k * 2.5, by + 4, ex + k * 4, by + 12 + Math.abs(k)); bg.stroke(); }   // water falling over its lip
      }
      const jet = cy - 27, hgt = 14 + Math.sin(now / 300) * 1.5;                                        // the top jet
      bg.strokeStyle = 'rgba(225,245,252,.9)'; bg.lineWidth = 1.4; bg.beginPath(); bg.moveTo(cx, jet); bg.lineTo(cx, jet - hgt); bg.stroke();
      for (const s of [-1, 1]) { bg.beginPath(); bg.moveTo(cx, jet - hgt); bg.quadraticCurveTo(cx + s * 5, jet - hgt - 3, cx + s * 8, jet - 2); bg.stroke(); }
      bg.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 10; k++) { const a = k * 2.4 + now / 200, r = (now / 60 + k * 7) % 12; bg.fillRect(cx + Math.cos(a) * r, jet - hgt + Math.abs(Math.sin(a)) * 4 + r * 0.4, 0.8, 0.8); }   // spray
      if (nightNow()) { bg.globalCompositeOperation = 'lighter'; const lg = bg.createRadialGradient(cx, cy - 10, 2, cx, cy - 10, 40); lg.addColorStop(0, 'rgba(160,210,255,.35)'); lg.addColorStop(1, 'rgba(160,210,255,0)'); bg.fillStyle = lg; bg.fillRect(cx - 40, cy - 50, 80, 70); }
      bg.restore();
    } });
  }
  // The stations, drawn with the street things (sorted by their base): eleven squares wide on the pillars' line.
  function lrtStations(m, ox, oy, things) {
    const T = 16, sprite = window.WAArt && window.WAArt.sprite; if (!sprite) return;
    for (const q of m.lrtStations || []) {
      const cx = (q.x0 + 5.5) * T - ox, by = 79 * T - oy;
      if (cx < -120 || cx > view.bw + 120 || by < -10 || by - 210 > view.bh) continue;
      things.push({ y: 78 * T + 15.5, draw: () => sprite(`x_lrt_st_${q.which}`, bg, cx, by, 1) });
    }
  }
  // Inside a station (the owner's schedule): the track empty for ten seconds, the train coming in (slowing to a stop
  // beside the platform), its doors open for five seconds (the only time one can board), then away; north to south,
  // then south to north on the next. The same for everyone (by the clock).
  const LRT_WAIT = 10000, LRT_IN = 4000, LRT_STOP = 5000, LRT_OUT = 4000, LRT_CYC = LRT_WAIT + LRT_IN + LRT_STOP + LRT_OUT;
  function lrtRoomState(m) {
    const off = { west: 0, central: 7000, bay: 14000 }[m.lrtRoom] || 0, at = Date.now() + off, t = at % LRT_CYC, south = Math.floor(at / LRT_CYC) % 2 === 0;
    const stopY = 16, far = south ? -175 : 210, away = south ? 210 : -175;
    if (t < LRT_WAIT) return { here: false, wait: (LRT_WAIT - t) / 1000 };
    if (t < LRT_WAIT + LRT_IN) { const u = (t - LRT_WAIT) / LRT_IN, e = 1 - Math.pow(1 - u, 3); return { here: true, y: far + (stopY - far) * e, open: false }; }
    if (t < LRT_WAIT + LRT_IN + LRT_STOP) { const u = (t - LRT_WAIT - LRT_IN) / LRT_STOP; return { here: true, y: stopY, open: u > 0.06 && u < 0.94, u }; }
    const u = (t - LRT_WAIT - LRT_IN - LRT_STOP) / LRT_OUT, e = u * u * u;
    return { here: true, y: stopY + (away - stopY) * e, open: false };
  }
  const LRT_RIDERS = ['villager1', 'shopper2', 'officeworker', 'trainerf', 'jogger', 'skater', 'hiker', 'marina'];
  function lrtRoomDraw(m, ox, oy, now) {
    const s = lrtRoomState(m), sprite = window.WAArt && window.WAArt.sprite; if (!sprite || !s.here) return;
    bg.save(); bg.beginPath(); bg.rect(320 - ox, 30 - oy, 64, 162); bg.clip();                                // the train only over its track, below the wall
    sprite(s.open ? 'x_lrt_top_open' : 'x_lrt_top', bg, 352 - ox, s.y - oy, 1);
    bg.restore();
    void s;
  }
  // Release 46 (the owner: "NPCs entering the station/train are popping in out of nowhere, and exiting NPCs are suddenly
  // vanishing in mid-view"): passengers walk the station's own ways: those catching the train come in at the entrance,
  // through the gates and along the platform to a door, timed to reach it as the doors open, and step aboard; those
  // getting off step out of a door as it opens and walk the platform, the gates and the hall out through the exit.
  const lrtWays = new Map();
  function lrtWay(m, from, to) {
    const k = `${m.id}|${from}|${to}`; if (lrtWays.has(k)) return lrtWays.get(k);
    const [fx, fy] = from, [tx, ty] = to, prev = new Map([[fy * m.w + fx, -1]]), q = [[fx, fy]];
    while (q.length) { const [x, y] = q.shift(); if (x === tx && y === ty) break; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b, kk = ny * m.w + nx; if (prev.has(kk) || !(m.t[ny] && m.t[ny][nx] === 'w')) continue; prev.set(kk, y * m.w + x); q.push([nx, ny]); } }
    const path = []; for (let kk = ty * m.w + tx; kk !== -1 && kk !== undefined; kk = prev.get(kk)) path.unshift([kk % m.w, Math.floor(kk / m.w)]);
    lrtWays.set(k, path); return path;
  }
  function lrtWalker(m, path, u, look, now, ox, oy) {   // u: 0..1 along the path
    if (path.length < 2) return;
    const L = path.length - 1, f = Math.max(0, Math.min(L, u * L)), i = Math.min(L - 1, Math.floor(f)), r = f - i;
    const [ax, ay] = path[i], [bx, by] = path[i + 1], x = ax + (bx - ax) * r, y = ay + (by - ay) * r;
    const row = bx > ax ? 3 : bx < ax ? 2 : by < ay ? 1 : 0, fr = Math.floor(now / 140) % 4;
    person(bg, look, fr * 16, row * 20, 16, 20, x * 16 - ox, y * 16 - 6 - oy, 16, 20, true);
  }
  function lrtPassengers(m, ox, oy, now) {
    const DOORS = [3, 5, 7, 9], SPD = 2.6;   // squares a second
    const off = { west: 0, central: 7000, bay: 14000 }[m.lrtRoom] || 0, at = Date.now() + off, k = Math.floor(at / LRT_CYC), t = at % LRT_CYC;
    const openAt = LRT_WAIT + LRT_IN + 300;
    for (let i = 0; i < 4; i++) {
      const door = [19, DOORS[(i + k) % 4]], look = LRT_RIDERS[(k * 3 + i) % LRT_RIDERS.length];
      if (i % 2 === 0) {   // boarding: from the entrance, reaching the door as it opens (plus a moment each)
        const path = lrtWay(m, [2, 1], door), dur = path.length / SPD * 1000, start = openAt + i * 350 - dur;
        let tt = t - start; if (tt < 0) tt += LRT_CYC; if (tt > dur) continue;
        lrtWalker(m, path, tt / dur, look, now, ox, oy);
      } else {             // getting off: out of the door as it opens, out through the exit
        const path = lrtWay(m, door, [4, 1]), dur = path.length / SPD * 1000, start = openAt + i * 300;
        let tt = t - start; if (tt < 0) tt += LRT_CYC; if (tt > dur) continue;
        lrtWalker(m, path, tt / dur, look, now, ox, oy);
      }
    }
  }
  async function lrtAsk(m) {
    const V = window.WAMaps.voltaris, list = (V && V.lrt ? V.lrt.stations : []).filter((s) => s.id !== m.id);
    const n = await say(['The doors are open. Where would you like to ride to?'], { who: 'Voltaris LRT', choices: [...list.map((s) => `${s.name} Station`), 'Not now'] });
    if (n < 0 || n >= list.length) return;
    LRT_DEST = list[n];
    const tr = window.WAMaps.lrt_train; for (const w of tr.warps) if (w.lrt) { w.to = LRT_DEST.id; w.tx = 19; w.ty = 5; w.dir = 'left'; }   // (release 44: off the train onto the platform)
    await fadeTo(async () => { P.map = 'lrt_train'; P.x = 11; P.y = 6; P.px = P.x * 16; P.py = P.y * 16; P.dir = 'down'; placeBuddy(); savePos(true); });
    toast(`Next stop: ${LRT_DEST.name} Station. Step out through the doors when you are ready.`, 4200);
  }
  function drawGondola(cx, cy, C, now, moving) {
    const sway = moving ? Math.sin(now / 500) * 0.05 : 0;
    bg.save(); bg.translate(Math.round(cx), Math.round(cy - 4)); bg.rotate(sway);
    bg.fillStyle = '#3a404c'; bg.fillRect(-1, -14, 2, 12); bg.fillRect(-4, -16, 8, 3);
    bg.fillStyle = '#16131c'; bg.fillRect(-13, -3, 26, 21);
    bg.fillStyle = '#c0392b'; bg.fillRect(-12, -2, 24, 19); bg.fillStyle = '#e0573f'; bg.fillRect(-12, -2, 24, 2);
    bg.fillStyle = '#bfe9ff'; bg.fillRect(-10, 2, 20, 8);
    if (C) {
      const riders = [C.look, ...(C.with || []).map((w) => w.look)].slice(0, 2);
      riders.forEach((lk, i) => { const sx = riders.length === 2 ? (i ? 1 : -9) : -5; person(bg, lk, 0, 0, 16, 12, sx - 3, -1, 16, 12); });
      bg.fillStyle = 'rgba(191,233,255,.25)'; bg.fillRect(-10, 2, 20, 8);
    }
    bg.fillStyle = '#16131c'; bg.fillRect(-1, 2, 2, 8); bg.fillStyle = '#8a2a20'; bg.fillRect(-12, 13, 24, 4);
    bg.restore();
  }
  let buddyStill = 0; // how long the trainer and Buddy have stood still (release 20b)
  // Release 20a: the Frostveil Tundra draws the other regions' ground in snow and ice.
  // Release 21a: Duskmire Marsh draws them as marsh.
  // Release 22a: Voltaris City: pale paving, gravel in the yards; shipping containers and scrap where rocks would be.
  const CITYGROUND = { L: 'cL', S: 'cS' };
  const DESERT = { S: 'dS', G: 'dG', F: 'dG', g: 'dG', T: 'dT', M: 'dM', P: 'dP', L: 'dL' }; // release 26b: the Solstice Desert's own ground
  const CELESTIAL = { S: 'cS', G: 'cG', F: 'cG', g: 'cG', T: 'cT', R: 'cT', M: 'cM', P: 'cP', L: 'cL', Q: 'cQ' }; // release 26c: the Celestial Highlands'
  const MARSH = { G: 'mG', g: 'mG', F: 'mF', T: 'mT', S: 'mS', R: 'mR', P: 'mP', L: 'mL', M: 'mM', W: 'mW', X: 'mX', '1': 'mG' };
  const SNOWY = { G: 'fG', g: 'fG', F: 'fF', T: 'fT', S: 'fS', R: 'fR', P: 'fP', L: 'fL', M: 'fM', '1': 'fG', '9': 'fP', X: 'fX' };
  const rideTile = (c) => (c === 'W' || c === '5' ? 'surf' : c === '3' ? 'lava' : null);
  const rideAt = (m, x, y) => (m.t[y] && m.t[y][x] != null ? rideTile(m.t[y][x]) : null);
  // Release 20b: only the Buddy carries the trainer across water (and flies); a Fire-type from the team crosses lava.
  function riderFor(kind) { return kind === 'lava' ? (S.party || []).find((p) => (p.skills || []).includes(kind)) : (S.party || []).find((p) => p.id === S.buddy && (p.skills || []).includes(kind)); }
  async function offerRide(kind) {
    if (rideAsking || mode !== 'world') return;
    const what = kind === 'surf' ? 'water' : 'lava';
    const p = riderFor(kind);
    if ((S.level || 1) < (S.travel_level || 20) || !p) {
      if (performance.now() - rideHintAt > 15000) {
        rideHintAt = performance.now();
        toast((S.level || 1) < (S.travel_level || 20) ? `Riding a Pokémon across ${what} opens at Trainer Level ${S.travel_level || 20}.` : kind === 'surf' && (S.party || []).some((x) => (x.skills || []).includes('surf')) ? 'Only your Buddy can carry you across the water. Make a Pokémon that can swim your Buddy first.' : `A ${kind === 'surf' ? 'Water' : 'Fire'}-type Pokémon at Lv. ${S.travel_mon_level || 30}, big enough to carry you, could take you across the ${what}.`, 3400);
      }
      return;
    }
    rideAsking = true;
    try {
      const pick = await say([`${p.call || p.name} can carry you ${kind === 'surf' ? 'across the water' : 'over the lava'}. Ride it?`], { who: p.call || p.name, choices: ['Ride', 'Not Now'] });
      if (pick !== 0) return;
      const j = await api('ride', { mon: p.id, kind });
      RIDE = { kind, mon: p.id, dex: p.pic || p.dex, shiny: p.shiny, name: p.call || p.name, size: p.size, dna: p.dna };
      (j.events || []).forEach((e) => e.text && toast(e.text, 2200));
      tryStep(P.dir);
    } catch (e) { toast(e.message); } finally { rideAsking = false; }
  }
  function restoreRide() {
    RIDE = null;
    const [kind, id] = String(S.riding || '').split(':');
    const p = (S.party || []).find((x) => String(x.id) === id);
    if (p && (kind === 'fly' || rideAt(map(), P.x, P.y) === kind) && (p.skills || []).includes(kind)) RIDE = { kind, mon: p.id, dex: p.pic || p.dex, shiny: p.shiny, name: p.call || p.name, size: p.size, dna: p.dna };
  }
  // Release 20b (the owner: "The fly option on pokemon just teleports me to a location. I want an actual animation of me
  // riding the pokemon and me controling where to go"): Fly takes off on the Buddy's back. Flying, the trainer goes
  // anywhere on the map with the arrows (over trees, water and roofs; no wild Pokémon, no doors), faster than running;
  // A lands on open ground. To a town: up into the clouds and down again there.
  function sayEvents(j) { const t = (j && j.events || []).find((e) => e.text); if (t) toast(t.text, 3600); }
  async function flyFlow(p) {
    const name = p.call || p.name;
    const towns = (S.towns || []).filter((t) => t.open);
    const pick = await say([`Where to, with ${name}?`], { who: name, choices: ['Fly Around Here', ...(towns.length ? ['Fly To A Town'] : []), 'Not Now'] });
    if (pick === 0) {
      if (!map().indoor && !map().dark) return takeOff(p);
      toast('There’s no room to fly in here. Go outside first.', 2600); return;
    }
    if (pick === 1 && towns.length) return travelFlow(p, 'fly');
  }
  async function takeOff(p) {
    try { const j = await api('ride', { mon: p.id, kind: 'fly' }); RIDE = { kind: 'fly', mon: p.id, dex: p.pic || p.dex, shiny: p.shiny, name: p.call || p.name, size: p.size, dna: p.dna, at: performance.now() }; posDirty = true; snd.ui('door'); toast(`${RIDE.name} took off! Steer with the arrows. Press A over open ground to land.`, 3600); void j; }
    catch (e) { toast(e.message, 3200); }
  }
  function land() {
    const m = map();
    if (!canWalk(m, P.x, P.y) || m.warps.some((w) => w.x === P.x && w.y === P.y)) { toast('Find open ground to land on.', 1800); return; }
    const name = RIDE.name; RIDE = { ...RIDE, landing: performance.now() };
    setTimeout(() => { RIDE = null; posDirty = true; placeBuddy(); toast(`${name} landed.`, 1600); }, 650);
  }
  const flying = () => RIDE && RIDE.kind === 'fly' && !RIDE.landing;
  // The way out (release 18g; the owner: "a non-admin player is getting stuck"): to the region's Poké Center.
  async function rescueMe(auto) {
    let j;
    try { j = await api('rescue', {}); } catch (e) { toast(e.message); return; }
    await fadeTo(async () => { P.map = S.map; P.x = S.x; P.y = S.y; P.px = P.x * 16; P.py = P.y * 16; P.dir = 'down'; P.moving = false; RIDE = null; placeBuddy(); });
    toast(auto ? 'You were boxed in, so you were brought back to the Poké Center.' : ((j.events || [])[0] || {}).text || 'You’re at the Poké Center.', 3600);
  }
  // Boxed in where the game left you (a rebuilt map, a ride that ended): out at once.
  function stuckCheck() {
    const m = map();
    if (m.warps.some((w) => w.x === P.x && w.y === P.y)) return;
    if (RIDE && RIDE.kind === 'fly') return; // release 28e: flying, the trainer can always go on (or land)
    const free = Object.values(DIRS).some(([a, b]) => canWalk(m, P.x + a, P.y + b) || (RIDE && rideAt(m, P.x + a, P.y + b) === RIDE.kind));
    if (!free) rescueMe(true);
  }
  // Fly or Dig to a town (release 18g).
  async function travelFlow(p, skill) {
    const towns = (S.towns || []).filter((t) => t.open);
    const name = p.call || p.name;
    if (!towns.length) { await say(['You haven’t explored a town to go to yet.'], { who: name }); return; }
    const pick = await say([skill === 'fly' ? `Where should ${name} fly you?` : `Where should ${name} dig a tunnel to?`], { who: name, choices: [...towns.map((t) => `${t.name} · ${t.region}`), 'Not Now'] });
    const to = towns[pick];
    if (!to) return;
    let j;
    const flyer = skill === 'fly' ? { kind: 'fly', mon: p.id, dex: p.pic || p.dex, shiny: p.shiny, name } : null;
    if (flyer) { RIDE = { ...flyer, at: performance.now() }; await sleep(900); } // up into the sky (release 20b)
    try { j = await api('travel', { mon: p.id, town: to.id }); } catch (e) { RIDE = null; toast(e.message); return; }
    snd.ui('door');
    await fadeTo(async () => { P.map = S.map; P.x = S.x; P.y = S.y; P.px = P.x * 16; P.py = P.y * 16; P.dir = 'down'; P.moving = false; RIDE = null; placeBuddy(); });
    if (flyer) { RIDE = { ...flyer, at: performance.now() - 700, landing: performance.now() }; await sleep(650); RIDE = null; placeBuddy(); } // and down again there
    toast(((j.events || [])[0] || {}).text || `Welcome to ${to.name}!`, 3000);
  }
  // A watchdog: when something went wrong half-way (a failed request, an error), the game could be left thinking it
  // is busy with nothing on screen, and the trainer can't move. Then it hands control back.
  let idleBusy = 0;
  setInterval(() => {
    const shown = document.querySelector('.wa-dialog, .wa-screen, .wa-pick, .wa-ask, .wb, .we, .wm, .wa-fade, [role=dialog]');
    if ((mode === 'busy' || mode === 'dialog' || mode === 'battle') && !shown && S && S.starter) idleBusy++; else idleBusy = 0;
    if (idleBusy >= 3) { idleBusy = 0; mode = 'world'; held.clear(); pathQueue = []; updateHud(); }
  }, 1500);
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  const held = new Set();
  let heldSince = 0;
  function wantDir() { for (const d of ['up', 'down', 'left', 'right']) if (held.has(d)) return d; return pathQueue[0] || null; }

  function tryStep(dir) {
    const m = map();
    P.dir = dir;
    const [dx, dy] = DIRS[dir];
    const nx = P.x + dx, ny = P.y + dy;
    if (RIDE && RIDE.kind === 'fly') { // flying: anywhere inside the map's edge
      if (RIDE.landing || nx < 1 || ny < 1 || nx >= m.w - 1 || ny >= m.h - 1) { pathQueue = []; return; }
      P.moving = true; P.from = [P.x, P.y]; P.x = nx; P.y = ny; P.t = 0;
      B.x = P.x; B.y = P.y; B.px = P.x * 16; B.py = P.y * 16; B.moving = false;
      if (pathQueue.length) pathQueue.shift();
      return;
    }
    // Release 46 (the owner: "Players are currently unable to enter the train ... make sure the train can be entered from all
    // sides (every door)"): stepping into the train while its doors are open boards it, at any door along the platform
    if (m.lrtRoom && nx >= 20) { const st2 = lrtRoomState(m); pathQueue = []; held.clear(); if (st2.here && st2.open) lrtAsk(m); else toast(st2.here ? 'Wait for the doors to open.' : `The next train is due in ${Math.max(1, Math.ceil(st2.wait))} seconds. Stand behind the yellow line.`, 2200); return; }
    if (m.edgeBlock && m.edgeBlock.has(`${P.x},${P.y}|${nx},${ny}`)) { pathQueue = []; return; }   // release 48: a wall between two squares (the ramps' barriers)
    const gate = gateShut(m, nx, ny);
    if (gate) { pathQueue = []; held.clear(); talk(gate); return; }
    if (m.roadGrid && carAt(m, nx, ny)) { pathQueue = []; return; } // release 25c: cars are solid
    const rt = rideAt(m, nx, ny);
    if (rt && !solidNpc(m, nx, ny)) {
      if (!RIDE || RIDE.kind !== rt) { pathQueue = []; held.clear(); offerRide(rt); return; }
    } else if (!canWalk(m, nx, ny)) { pathQueue = []; return; }
    if (RIDE && !rt) { toast(`${RIDE.name} brought you ashore.`, 1800); RIDE = null; posDirty = true; }
    P.moving = true; P.from = [P.x, P.y]; P.x = nx; P.y = ny; P.t = 0;
    // The Buddy steps into the place the trainer left.
    if (B.map === P.map && (B.x !== P.from[0] || B.y !== P.from[1])) { B.from = [B.x, B.y]; B.x = P.from[0]; B.y = P.from[1]; B.moving = true; B.dir = faceTo(B.from, [B.x, B.y]); }
    if (pathQueue.length) pathQueue.shift();
  }

  async function arrived() {
    const m = map();
    posDirty = true;
    if (RIDE && RIDE.kind === 'fly') { // up in the air: no doors, no wild Pokémon; the place's name as it passes below
      const area = m.area(P.x, P.y);
      if (area && area !== lastArea) { lastArea = area; const a = areaOf(area); if (a) { $('#waWhere').textContent = a.name; banner(a.name); discover(area); } }
      return;
    }
    myTrail.push([P.x, P.y]); if (myTrail.length > 40) myTrail.shift();
    if (S) { walkSteps++; reportWalk(); }
    if (spot && (spot.map !== P.map || Math.abs(spot.x - P.x) + Math.abs(spot.y - P.y) > 3)) leaveSpot(true);
    const warp = m.warps.find((w) => w.x === P.x && w.y === P.y);
    if (warp) { await fadeTo(async () => { P.map = warp.to; P.x = warp.tx; P.y = warp.ty; P.px = P.x * 16; P.py = P.y * 16; P.dir = warp.dir; placeBuddy(); savePos(true); }); return; }
    const area = m.area(P.x, P.y);
    if (area && area !== lastArea) { lastArea = area; const a = areaOf(area); if (a) { $('#waWhere').textContent = a.name; banner(a.name); discover(area); } placeMusic(); }
    const wildArea = m.wild(P.x, P.y);
    if (await riftStep(m)) return; // release 23h
    for (const { r } of riftsHere(m)) { const key = `${r.kind}|${r.area}`; if (!riftSaid.has(key) && !r.used) { riftSaid.add(key); toast(r.kind === 'ultra' ? `An Ultra Wormhole has opened in ${r.area_name}!` : `A time rift has opened in ${r.area_name}!`, 4200); } }
    forageStep(m, wildArea);
    // Release 19l: near a gateway to another region for the first time this visit, the game says where it leads.
    for (const g of m.gates || []) {
      const key = `${m.id}:${g.x0}:${g.y}`;
      if (gateSaid.has(key) || Math.abs(P.x - (g.x0 + g.x1) / 2) > 4 || Math.abs(P.y - g.y) > 4) continue;
      gateSaid.add(key);
      toast(`${g.hint} ${(S && (S.level || 1) < g.level) ? `It opens at Trainer Level ${g.level}.` : 'Your Trainer Level lets you through!'}`, 4200);
    }
    const ob = S && S.outbreak;
    if (ob && wildArea === ob.area && outbreakSaid !== `${ob.area}|${ob.sp}`) { outbreakSaid = `${ob.area}|${ob.sp}`; toast(`Mass outbreak! Lots of ${ob.name} in ${ob.area_name} this hour.`, 3600); }
    if (wildArea && !spot) {
      stepsSince++;
      const a = areaOf(wildArea);
      // Caves (the owner, 21 Nov 2026: "packed"): wild Pokémon only on the gravel patches, and less often.
      // Pinewood's grass: half as often as out in the wild (the owner, 21 Nov 2026: 50%).
      // How often by ground (release 16a): tall grass, reeds and the reef 12%; plain ground by water or in a forest 8%,
      // by rock or fire 6%, elsewhere 4%; roads and walkways 1.5%; caves 5%; Pinewood 6%.
      const here = m.t[P.y][P.x], biome = m.biome ? m.biome(P.x, P.y) : '';
      const tall = 'TR2a'.includes(here), road = window.WAMap.ROAD.has(here);
      const chance = m.dark ? 0.05 : m.keep ? 0.09 : a && a.tied ? 0.06 : tall ? 0.12 : road ? 0.015 : biome === 'water' || biome === 'forest' ? 0.08 : biome === 'cave' ? 0.06 : 0.04; // the keep's cracked floor: 9% (release 19k)
      if (a && a.wild.length && stepsSince >= (m.dark ? 5 : 3) && Math.random() < chance && S && S.starter && secretOpen(wildArea)) {
        stepsSince = 0;
        // Every Pokémon fainted: no wild battles until the team is healed at the Poké Center.
        if (!S.party.some((p) => p.hp > 0)) { if (!restWarned) { restWarned = true; toast('Your Pokémon need rest. Walk back to the Poké Center in Pinewood Village.', 3600); } }
        else encounter(wildArea, biome);
      }
    }
  }

  function banner(name) {
    document.querySelectorAll('.wa-banner').forEach((b) => b.remove());
    const reg = (D.regions || []).find((r) => r.areas.some((a) => a.name === name));
    LAYER.append(h('div', { class: 'wa-banner' }, name, h('small', null, reg ? reg.name : 'Verdant Valley')));
    setTimeout(() => document.querySelectorAll('.wa-banner').forEach((b) => b.remove()), 3200);
  }

  async function fadeTo(fn) {
    mode = 'busy';
    const f = h('div', { class: 'wa-fade', style: 'position:absolute;inset:0;background:#000;z-index:24;opacity:0;transition:opacity .25s' });
    LAYER.append(f); await sleep(20); f.style.opacity = '1'; await sleep(260);
    await fn(); lastArea = ''; others.clear(); myTrail = []; await arrivedQuiet();
    f.style.opacity = '0'; await sleep(260); f.remove();
    mode = 'world';
  }
  // The Buddy finds things (the owner, 21 Nov 2026): where wild Pokémon live, half as often as they turn up; the
  // server decides every find (`wild::forage`), the game only says how many steps and where.
  let forageN = 0, forageKind = '', foraging = false, budEmoteUntil = 0, outbreakSaid = '';
  const riftSaid = new Set();
  let flareSaid = '';
  // The outbreak's marker: the place's tile nearest its middle, worked out once per outbreak.
  let obSpot = null, obKey = '';
  function outbreakSpot(m) {
    const ob = S && S.outbreak; if (!ob) return null;
    const key = `${P.map}|${ob.area}`; if (key === obKey) return obSpot;
    obKey = key; obSpot = null;
    const tiles = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.wild(x, y) === ob.area) tiles.push([x, y]);
    if (!tiles.length) return null;
    const cx = tiles.reduce((s, t) => s + t[0], 0) / tiles.length, cy = tiles.reduce((s, t) => s + t[1], 0) / tiles.length;
    obSpot = tiles.reduce((b, t) => (Math.hypot(t[0] - cx, t[1] - cy) < Math.hypot(b[0] - cx, b[1] - cy) ? t : b), tiles[0]);
    return obSpot;
  }
  // Rifts (release 23h): an Ultra Wormhole in the Frostveil Tundra and a time rift in the Duskmire Marsh, open for the
  // first twenty minutes of each hour. Where it stands in its place is worked out the same way on every screen.
  const riftAt = new Map();
  function riftSpot(m, r) {
    const key = `${m.id}|${r.kind}|${r.area}`;
    if (riftAt.has(key)) return riftAt.get(key);
    const tiles = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.wild(x, y) === r.area && m.walk(x, y) && !m.warps.some((w) => Math.abs(w.x - x) + Math.abs(w.y - y) < 3)) tiles.push([x, y]);
    let hsh = 7; for (const c of key) hsh = (hsh * 31 + c.charCodeAt(0)) >>> 0;
    const at = tiles.length ? tiles[hsh % tiles.length] : null;
    riftAt.set(key, at); return at;
  }
  function riftsHere(m) { return ((S && S.rifts) || []).map((r) => ({ r, at: riftSpot(m, r) })).filter((x) => x.at); }
  function drawRift(x, y, kind, now, used) {
    const k = used ? 0.35 : 1, t = now / 1000;
    const [c1, c2] = kind === 'ultra' ? ['rgba(190,90,255,', 'rgba(255,120,220,'] : ['rgba(80,230,210,', 'rgba(255,214,102,'];
    const g = bg.createRadialGradient(x + 8, y + 8, 1, x + 8, y + 8, 16);
    g.addColorStop(0, `${c2}${0.75 * k})`); g.addColorStop(0.5, `${c1}${0.45 * k})`); g.addColorStop(1, `${c1}0)`);
    bg.fillStyle = g; bg.fillRect(x - 10, y - 10, 36, 36);
    bg.strokeStyle = `${c1}${0.9 * k})`; bg.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) { bg.beginPath(); bg.ellipse(x + 8, y + 8, 9 - i * 2.5, 5 - i * 1.4, t * (i % 2 ? -1.6 : 1.2) + i, 0, Math.PI * 1.4); bg.stroke(); }
    bg.lineWidth = 1;
  }
  async function riftStep(m) {
    for (const { r, at } of riftsHere(m)) {
      if (r.used || at[0] !== P.x || at[1] !== P.y || spot || !S.party.some((p) => p.hp > 0)) continue;
      mode = 'busy'; held.clear(); pathQueue = []; padSet(null);
      try { await api('rift', { area: r.area }); } catch (e) { toast(e.message); mode = 'world'; return true; }
      mode = 'world'; showSpot(); return true;
    }
    return false;
  }
  function forageStep(m, wildArea) {
    if (!S || !S.buddy || !buddyMon() || !wildArea) { if (forageN) forageFlush(); return; }
    const a = areaOf(wildArea);
    const kind = m.dark ? 'cave' : a && a.tied ? 'town' : m.t[P.y][P.x] === 'R' ? 'reeds' : 'GF'.includes(m.t[P.y][P.x]) ? 'plain' : 'grass';
    if (forageKind && kind !== forageKind && forageN) forageFlush();
    forageKind = kind; forageN++;
    if (forageN >= 5) forageFlush();
  }
  async function forageFlush() {
    if (foraging || !forageN) return;
    const steps = forageN, kind = forageKind; forageN = 0; foraging = true;
    try {
      const j = await api('forage', { steps, kind });
      const found = (j.events || []).filter((e) => e.text);
      if (found.length) { budEmoteUntil = performance.now() + 1600; updateHud(); for (const e of found) { toast(e.text, 3000); await sleep(1500); } }
    } catch (_) { /* the steps are simply not counted */ } finally { foraging = false; }
  }
  async function arrivedQuiet() { if (map().indoor) { lastArea = map().id; $('#waWhere').textContent = map().name; banner(map().name); placeMusic(); return; } const a = map().area(P.x, P.y); if (a) { lastArea = a; const ar = areaOf(a); if (ar) { $('#waWhere').textContent = ar.name; banner(ar.name); discover(a); } } placeMusic(); }
  // The tune of where the player stands (each area its own; towns, routes, water, caves, fire, indoors; slower at night).
  function placeMusic() { const m = map(); snd.place({ map: P.map, area: m.indoor ? m.id : lastArea, indoor: !!m.indoor, dark: !!m.dark, night: nightNow() }); }
  // A place the trainer has not been to yet: Trainer XP and Exp. for the Buddy (or the lead), once.
  const visiting = new Set();
  async function discover(area) {
    if (!S || !S.starter || !S.intro || visiting.has(area) || (S.visited || []).includes(area)) return;
    visiting.add(area);
    try {
      const j = await api('visit', { area });
      updateHud();
      await sleep(1400);
      for (const e of j.events || []) {
        if (e.t === 'xp') { floatXp(`+${e.n} Exp.`); continue; }
        if (e.t === 'evolve') { laterEvo.push(e); continue; }
        if (e.text) { toast(e.text, e.t === 'reward' ? 4200 : 3000); await sleep(e.t === 'reward' ? 4300 : 3100); }
      }
      playLater();
    } catch (_) { /* tried again next time */ } finally { visiting.delete(area); }
  }

  let last = performance.now(), frameNo = 0;
  let fogLevel = 0.55, fogAt = 0;
  let drawnAt = 0;
  function frame(now) {
    // Release 43: at most about sixty frames a second; a phone with a fast screen (120 a second) drew every frame twice
    if (now - drawnAt < 1000 / 64) { requestAnimationFrame(frame); return; }
    drawnAt = now;
    const dt = Math.min(100, now - last); last = now; dtFrame = dt; // the city's cars move by it (release 22a)
    if (chatPills.size) { const away = mode !== 'world'; chatPills.forEach((p) => { if (p.hidden !== away) p.hidden = away; }); } // release 26d: a waiting message's pill only while walking about, never over a menu, a battle or a screen
    update(dt, now); moveOthers(dt); life.update(dt, now, { ox: camX, oy: camY, bw: view.bw, bh: view.bh });
    if (SKY && mode !== 'title') SKY.update(dt, now, map(), { ox: camX, oy: camY, bw: view.bw, bh: view.bh });
    if (DSRT && mode !== 'title') DSRT.update(dt, now, map(), { ox: camX, oy: camY, bw: view.bw, bh: view.bh });
    // Release 18k: nothing of the world shows under a battle, and little under the menu: drawing it there only spent
    // the phone's battery.
    frameNo++;
    if (!(mode === 'battle' || mode === 'pvp') && (mode !== 'menu' || frameNo % 4 === 0)) draw(now);
    if (mini) mini.frame({ show: mode === 'world' && !TOP.hidden, map: map(), x: P.x, y: P.y, px: P.px, py: P.py, dir: P.dir });
    clockTick(mode === 'world' && !TOP.hidden);
    if (mode === 'world') aRefresh(now);
    requestAnimationFrame(frame);
  }
  function update(dt, now) {
    if (mode !== 'world') { if (mode === 'title') { camX += dt * 0.012; } return; }
    if (CABLE) { cableTick(now); return; } // release 20e: in the cable car, the trainer goes where it goes
    const speed = (RIDE && RIDE.kind === 'fly' ? 7 : P.run ? 8 : 4.2) * 16 / 1000; // pixels per ms (flying: 7 tiles a second)
    // Release 20b: standing still a moment, the Buddy turns to face the way the trainer faces (north and south too).
    if (!P.moving && !B.moving) { buddyStill += dt; if (buddyStill > 900 && B.dir !== P.dir) B.dir = P.dir; } else buddyStill = 0;
    if (P.moving) {
      P.t += dt * speed;
      const [fx, fy] = P.from;
      const k = Math.min(1, P.t / 16);
      P.px = (fx + (P.x - fx) * k) * 16; P.py = (fy + (P.y - fy) * k) * 16;
      P.frame = walkFrame(((P.x + P.y) % 2 ? 0 : 0.5) + k * 0.5); // release 28c: the whole stride, every step
      if (B.moving) { B.px = (B.from[0] + (B.x - B.from[0]) * k) * 16; B.py = (B.from[1] + (B.y - B.from[1]) * k) * 16; }
      if (k >= 1) {
        P.moving = false; P.px = P.x * 16; P.py = P.y * 16; P.frame = 0;
        if (B.moving) { B.moving = false; B.px = B.x * 16; B.py = B.y * 16; }
        const over = Math.max(0, P.t - 16);
        arrived();
        const d = wantDir(); if (d && mode === 'world') { tryStep(d); if (P.moving) P.t = Math.min(over, 15); }
      }
    } else {
      const d = wantDir();
      if (d) {
        if (d !== P.dir && !pathQueue.length && now - heldSince < 90) P.dir = d;
        else tryStep(d);
      }
    }
  }

  // Release 29b: under a floating island, its rock hanging down into the sky (deeper under its middle, rough at the
  // bottom, in layers of stone, roots hanging from it).
  const hsh = (a, b) => { let h = Math.imul(a * 374761393 + b * 668265263, 1274126177); h ^= h >>> 15; return ((h >>> 0) % 1000) / 1000; };
  function isleUnder(m, x, y, dx, dy) {
    const land = (i) => { const c = m.t[y - 1] && m.t[y - 1][i]; return c && c !== '_' && c !== ';'; };
    let l = 0, r = 0; while (l < 6 && land(x - l - 1)) l++; while (r < 6 && land(x + r + 1)) r++;
    const e = Math.min(l, r), T = 16;
    const deep = (i) => { let a = 0, b = 0; while (a < 6 && land(i - a - 1)) a++; while (b < 6 && land(i + b + 1)) b++; return (8 + hsh(i, y) * 10) * (1 + Math.min(a, b) * 0.75); };
    const d0 = (deep(x - 1) + deep(x)) / 2, d1 = (deep(x) + deep(x + 1)) / 2, dm = deep(x) + hsh(x, y + 7) * 6;
    void e;
    bg.fillStyle = '#7a6656'; bg.beginPath(); bg.moveTo(dx, dy); bg.lineTo(dx + T, dy); bg.lineTo(dx + T, dy + d1); bg.lineTo(dx + T / 2, dy + dm); bg.lineTo(dx, dy + d0); bg.closePath(); bg.fill();
    bg.fillStyle = '#5c4b40'; bg.beginPath(); bg.moveTo(dx, dy + d0 * 0.55); bg.lineTo(dx + T, dy + d1 * 0.55); bg.lineTo(dx + T, dy + d1); bg.lineTo(dx + T / 2, dy + dm); bg.lineTo(dx, dy + d0); bg.closePath(); bg.fill();
    bg.fillStyle = '#9c8676'; bg.fillRect(dx, dy, T, 2); bg.fillStyle = '#8a7464'; bg.fillRect(dx, dy + 2 + Math.round(d0 * 0.25), T, 1);
    bg.fillStyle = '#47392f'; bg.fillRect(dx + 3 + Math.round(hsh(x, y) * 9), dy + Math.round(Math.min(d0, d1) * 0.7), 2, 3);
    if (hsh(x + 3, y) > 0.55) { bg.fillStyle = '#5f8a48'; const rx = dx + 2 + Math.round(hsh(x, y + 3) * 12), rl = 4 + Math.round(hsh(x + 5, y) * Math.max(4, dm * 0.6)); bg.fillRect(rx, dy + 1, 1, rl); bg.fillStyle = '#7aa85a'; bg.fillRect(rx, dy + rl, 1, 1); }
  }
  // Release 29c: a sky bridge's rails where it crosses open sky: posts every few steps and a rope slung between them.
  function skyBridge(m, x, y, dx, dy) {
    const open = (a, b) => { const c = m.t[y + b] && m.t[y + b][x + a]; return c === '_' || c === ';'; };
    const T = 16;
    const rail = (vertical, at) => {
      if (vertical) { const px = dx + at; if (y % 3 === 0) { bg.fillStyle = '#8a6a40'; bg.fillRect(px - 1, dy + 2, 3, 9); bg.fillStyle = '#e8c25a'; bg.fillRect(px - 1, dy + 1, 3, 2); } bg.strokeStyle = 'rgba(150,120,80,.9)'; bg.lineWidth = 1; bg.beginPath(); bg.moveTo(px + 0.5, dy + 3); bg.quadraticCurveTo(px + 0.5, dy + 8, px + 0.5, dy + T + 3); bg.stroke(); }
      else { const py = dy + at; if (x % 3 === 0) { bg.fillStyle = '#8a6a40'; bg.fillRect(dx + 7, py - 8, 3, 9); bg.fillStyle = '#e8c25a'; bg.fillRect(dx + 7, py - 9, 3, 2); } bg.strokeStyle = 'rgba(150,120,80,.9)'; bg.lineWidth = 1; bg.beginPath(); bg.moveTo(dx, py - 6); bg.quadraticCurveTo(dx + 8, py - 4, dx + T, py - 6); bg.stroke(); }
    };
    if (open(-1, 0)) rail(true, 1); if (open(1, 0)) rail(true, T - 2);
    if (open(0, -1)) rail(false, 2); if (open(0, 1)) rail(false, T - 1);
  }
  // A river pouring off an island's edge: a fall of water into the clouds, thinning to spray as it goes.
  function skyFall(m, x, y, dx, dy, now) {   // (release 40: soft-edged, smooth streaks, a mist at its foot)
    if (!m._fallTop) {   // each fall's top row: the whole fall fades as one sheet (no step from column to column)
      m._fallTop = new Map(); const seen = new Set();
      for (let yy = 0; yy < m.h; yy++) for (let xx = 0; xx < m.w; xx++) {
        if (m.t[yy][xx] !== ';' || seen.has(yy * m.w + xx)) continue;
        const q = [[xx, yy]], cells = []; seen.add(yy * m.w + xx); let top = yy;
        while (q.length) { const [a, b] = q.pop(); cells.push(b * m.w + a); top = Math.min(top, b); for (const [dx2, dy2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const i2 = a + dx2, j2 = b + dy2; if (m.t[j2] && m.t[j2][i2] === ';' && !seen.has(j2 * m.w + i2)) { seen.add(j2 * m.w + i2); q.push([i2, j2]); } } }
        for (const c2 of cells) m._fallTop.set(c2, top);
      }
    }
    const k = y - (m._fallTop.get(y * m.w + x) ?? y);
    const T = 16, a = Math.max(0, 1 - k / 6.5), w = T * (0.98 - k * 0.05), cx = dx + 8, last = !(m.t[y + 1] && m.t[y + 1][x] === ';');
    const side = (dd) => m.t[y] && m.t[y][x + dd] === ';';
    const l = side(-1) ? dx : cx - w / 2, r = side(1) ? dx + T : cx + w / 2;
    const hg = bg.createLinearGradient(l, 0, r, 0);
    hg.addColorStop(0, `rgba(190,226,255,${side(-1) ? (0.86 * a).toFixed(3) : 0})`); hg.addColorStop(0.25, `rgba(196,230,255,${(0.86 * a).toFixed(3)})`);
    hg.addColorStop(0.5, `rgba(232,246,255,${(0.94 * a).toFixed(3)})`); hg.addColorStop(0.75, `rgba(176,216,250,${(0.86 * a).toFixed(3)})`); hg.addColorStop(1, `rgba(176,216,250,${side(1) ? (0.86 * a).toFixed(3) : 0})`);
    const vg = bg.createLinearGradient(0, dy, 0, dy + T), a1 = Math.max(0, 1 - (k + 1) / 6.5);
    bg.save(); bg.fillStyle = hg; for (let s2 = 0; s2 < 8; s2++) { bg.globalAlpha = Math.min(1, (a > 0 ? (a + (a1 - a) * (s2 + 0.5) / 8) / a : 0)); bg.fillRect(l, dy + s2 * 2, r - l, 2); } bg.globalAlpha = 1;   // fading smoothly down the fall
    vg.addColorStop(0, 'rgba(255,255,255,0)'); vg.addColorStop(1, `rgba(255,255,255,${(0.18 * (1 - a)).toFixed(3)})`); bg.fillStyle = vg; bg.fillRect(l, dy, r - l, T);
    bg.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const sx = l + 1.5 + ((i * 37 + x * 11) % Math.max(3, Math.floor(r - l - 3))), sy = dy + ((now / 6 + i * 29 + x * 13 + y * 5) % (T + 8)) - 8;
      bg.strokeStyle = `rgba(255,255,255,${(0.6 * a).toFixed(3)})`; bg.lineWidth = 0.7; bg.beginPath(); bg.moveTo(sx, sy); bg.lineTo(sx, sy + 6); bg.stroke();
    }
    if (!(m.t[y - 1] && m.t[y - 1][x] === ';')) {   // the lip: white water curling over the edge, softly rounded
      const lg2 = bg.createLinearGradient(0, dy - 3, 0, dy + 6); lg2.addColorStop(0, 'rgba(255,255,255,0)'); lg2.addColorStop(0.45, 'rgba(255,255,255,.85)'); lg2.addColorStop(1, 'rgba(255,255,255,0)');
      bg.fillStyle = lg2; bg.beginPath(); bg.ellipse(dx + 8, dy + 1.5, 9.5, 4, 0, 0, Math.PI * 2); bg.fill();
    }
    if (last) for (let i = 0; i < 6; i++) {
      const q = ((now / 1500) + i / 6) % 1, px = cx + Math.sin(i * 2.1 + now / 900) * 6, py = dy + T * 0.6 + q * 10, rr = 4 + q * 9;
      const mg = bg.createRadialGradient(px, py, 0, px, py, rr); mg.addColorStop(0, `rgba(255,255,255,${(0.35 * (1 - q)).toFixed(3)})`); mg.addColorStop(1, 'rgba(255,255,255,0)');
      bg.fillStyle = mg; bg.beginPath(); bg.arc(px, py, rr, 0, Math.PI * 2); bg.fill();
    }
    bg.restore();
  }

  // Release 29e: the Solstice Desert's ground in more detail. Cliffs of banded rock stand up in 2.5D (a lit top, a face of
  // strata where the rock ends, a shadow on the ground below it); the Crimson Canyon's floor is red sand; the oasis water
  // ripples.
  function desertTile(m, c, ground, x, y, dx, dy, now) {
    const T = 16, t = m.t, z = m.z[y][x];
    if (c === 'M') {
      const below = t[y + 1] && t[y + 1][x], above = t[y - 1] && t[y - 1][x], red = z === 'sunscar_canyon';
      const top = red ? ['#c86a44', '#b45a38', '#d88456'] : ['#c89a60', '#b48a52', '#dcae70'];
      const face = red ? ['#a8462a', '#8c3a22', '#c05a36', '#7a301c'] : ['#a87a48', '#946a3e', '#bc8c56', '#7c5a34'];
      if (below !== undefined && below !== 'M') {
        // the face of the rock, in bands
        for (let i = 0; i < 4; i++) { bg.fillStyle = face[i]; bg.fillRect(dx, dy + 4 + i * 3, T, 3); }
        bg.fillStyle = 'rgba(0,0,0,.22)'; bg.fillRect(dx, dy + T - 2, T, 2);
        bg.fillStyle = top[2]; bg.fillRect(dx, dy + 2, T, 2);
        if ((x * 5 + y) % 4 === 0) { bg.fillStyle = 'rgba(40,16,8,.35)'; bg.fillRect(dx + 3 + (x % 7), dy + 6, 1, 8); }
      } else {
        // the rock's top: one tone, with speckles and cracks that differ from tile to tile (no chequer)
        bg.fillStyle = top[0]; bg.fillRect(dx, dy, T, T);
        const hs = (x * 374761 + y * 668265) >>> 0;
        for (let i = 0; i < 6; i++) { const q = (hs >> (i * 4)) & 15, r2 = (hs >> (i * 3 + 2)) & 15; bg.fillStyle = i % 2 ? top[1] : top[2]; bg.fillRect(dx + q, dy + r2, 2 + (i % 3), 1 + (i % 2)); }
        bg.fillStyle = 'rgba(255,240,210,.12)'; bg.fillRect(dx, dy, T, 1);
        if ((x * 7 + y * 3) % 9 === 0) { bg.fillStyle = 'rgba(60,24,10,.3)'; bg.fillRect(dx + (x % 9), dy + 5 + (y % 6), 5, 1); }
        if (above !== undefined && above !== 'M') { bg.fillStyle = 'rgba(255,240,210,.25)'; bg.fillRect(dx, dy, T, 2); }
      }
      return;
    }
    // a shadow cast on the ground under a cliff
    if (t[y - 1] && t[y - 1][x] === 'M') { const g = bg.createLinearGradient(0, dy, 0, dy + 7); g.addColorStop(0, 'rgba(60,24,10,.32)'); g.addColorStop(1, 'rgba(60,24,10,0)'); bg.fillStyle = g; bg.fillRect(dx, dy, T, 7); }
    if (z === 'sunscar_canyon' && (c === 'P' || c === 'S' || c === 'T')) { bg.fillStyle = 'rgba(190,70,36,.26)'; bg.fillRect(dx, dy, T, T); if ((x * 3 + y * 5) % 7 === 0) { bg.fillStyle = 'rgba(120,40,20,.35)'; bg.fillRect(dx + (x % 11), dy + (y % 12), 2, 1); } }
    if (c === 'W' && m.green && m.green.has(y * m.w + x)) { const q = ((now / 1800) + ((x * 37 + y * 17) % 100) / 100) % 1; if ((x * 3 + y * 7) % 5 === 0) { bg.strokeStyle = `rgba(255,255,255,${(0.45 * (1 - q)).toFixed(2)})`; bg.lineWidth = 0.8; bg.beginPath(); bg.ellipse(dx + 8, dy + 8, 2 + q * 6, (2 + q * 6) * 0.4, 0, 0, Math.PI * 2); bg.stroke(); } }
  }
  // Release 29c: the halls of Regions 7 and 8. In the sky: polished marble in two tones with gold inlay, a royal carpet
  // edged in gold, the glowing star mosaic where wild Pokémon are met, walls of marble with gold pilasters and arched
  // windows of light, great columns. In the desert: sandstone blocks, a red carpet, drifts of sand where wild Pokémon
  // hide, carved walls with torches. A wall that is only a curtain of light (`m`) shimmers.
  function hallTile(m, c, x, y, dx, dy, now, things) {
    const sky = m.hall === 'sky', T = 16, t = m.t;
    const solid = (ch) => ch === 'Z' || ch === 'm' || ch === undefined;
    if (c === 'Z' || c === 'm') {
      // A wall rises three tiles over the floor in front of it (high ceilings): its foot with the base band, its
      // middle with tall arched windows of light (carvings and torches in the desert), its top with a gold cornice.
      let d = 0; while (d < 3 && t[y + d + 1] && solid(t[y + d + 1][x])) d++;
      const below = t[y + d + 1] && t[y + d + 1][x];
      if (d <= 2 && below !== undefined && !solid(below)) {
        const g = bg.createLinearGradient(0, dy - (2 - d) * T, 0, dy + (d + 1) * T); g.addColorStop(0, sky ? '#cfc8e0' : '#9c7646'); g.addColorStop(1, sky ? '#f4f0ea' : '#c89e64');
        bg.fillStyle = g; bg.fillRect(dx, dy, T, T);
        const pil = x % 4 === 0, win = x % 4 === 2;
        if (pil) { bg.fillStyle = sky ? '#c8c0d4' : '#94703e'; bg.fillRect(dx, dy, 3, T); bg.fillStyle = sky ? '#ded8e8' : '#a8804c'; bg.fillRect(dx, dy, 1, T); }
        if (d === 0) { bg.fillStyle = sky ? '#e2b850' : '#8a6234'; bg.fillRect(dx, dy + T - 3, T, 3); bg.fillStyle = sky ? '#fff0b8' : '#a87a44'; bg.fillRect(dx, dy + T - 3, T, 1); }
        if (d === 2) { bg.fillStyle = sky ? '#b8b0c8' : '#76552e'; bg.fillRect(dx, dy, T, 3); bg.fillStyle = sky ? '#e8c25a' : '#a87a44'; bg.fillRect(dx, dy + 3, T, 2); bg.fillStyle = sky ? '#d8d2e2' : '#8a6234'; for (let i = 1; i < T; i += 3) bg.fillRect(dx + i, dy + 5, 2, 2); if (pil) { bg.fillStyle = sky ? '#e8c25a' : '#8a6234'; bg.fillRect(dx - 1, dy + 5, 5, 3); } }
        if (sky && win && d <= 1) {
          // the tall window: its arched top in the middle tile, its sill at the foot
          const lit = (0.55 + 0.2 * Math.sin(now / 1500 + x)).toFixed(2);
          bg.fillStyle = '#4a4a7a';
          if (d === 1) { bg.beginPath(); bg.moveTo(dx + 4, dy + T); bg.lineTo(dx + 4, dy + 8); bg.arc(dx + 8, dy + 8, 4, Math.PI, Math.PI * 2); bg.lineTo(dx + 12, dy + T); bg.closePath(); bg.fill(); bg.fillStyle = `rgba(255,236,180,${lit})`; bg.fillRect(dx + 5, dy + 6, 6, T - 6); }
          else { bg.fillRect(dx + 4, dy, 8, T - 5); bg.fillStyle = `rgba(255,236,180,${lit})`; bg.fillRect(dx + 5, dy, 6, T - 6); bg.fillStyle = '#e8c25a'; bg.fillRect(dx + 3, dy + T - 6, 10, 2); }
          bg.fillStyle = '#e8c25a'; bg.fillRect(dx + 7, dy + (d === 1 ? 5 : 0), 2, d === 1 ? T - 5 : T - 6);
        }
        if (!sky) {
          if (d === 1) { const k = 0.25 + 0.3 * Math.max(0, Math.sin(now / 1200 + x * 0.6)); bg.fillStyle = `rgba(120,230,255,${k.toFixed(2)})`; for (let i = 0; i < 3; i++) bg.fillRect(dx + 2 + i * 5, dy + 6, 3, 3); bg.fillStyle = 'rgba(70,48,24,.55)'; bg.fillRect(dx, dy + 4, T, 1); bg.fillRect(dx, dy + 10, T, 1); }
          if (d === 0) { bg.fillStyle = 'rgba(70,48,24,.45)'; for (let k = 0; k < 2; k++) bg.fillRect(dx + 2 + ((x * 5 + k * 6) % 11), dy + 3 + k * 4, 3, 2); }
          if (d === 1 && x % 6 === 3) { const f = Math.sin(now / 90 + x) > 0; bg.fillStyle = '#5a4028'; bg.fillRect(dx + 7, dy + 8, 2, 7); bg.fillStyle = f ? '#ffb347' : '#ff7a2a'; bg.fillRect(dx + 6, dy + 3, 4, 5); bg.fillStyle = '#fff2a8'; bg.fillRect(dx + 7, dy + 4, 2, 3); }
        }
        if (c === 'm') { const k = 0.35 + 0.25 * Math.sin(now / 400 + y); bg.fillStyle = sky ? `rgba(200,230,255,${k.toFixed(2)})` : `rgba(255,220,150,${k.toFixed(2)})`; for (let i = 0; i < 4; i++) bg.fillRect(dx + 2 + i * 4, dy + ((now / 30 + i * 5) % 12), 1, 4); }
      } else {
        bg.fillStyle = sky ? '#26243e' : '#2a1e14'; bg.fillRect(dx, dy, T, T);
        if (sky && (x * 7 + y * 3) % 11 === 0) { bg.fillStyle = 'rgba(255,230,160,.35)'; bg.fillRect(dx + 7, dy + 7, 2, 2); }
        if (c === 'm') { bg.fillStyle = sky ? 'rgba(200,230,255,.18)' : 'rgba(255,220,150,.18)'; bg.fillRect(dx, dy, T, T); }
      }
      return;
    }
    // the floor
    const even = (x + y) % 2 === 0;
    bg.fillStyle = sky ? (even ? '#f2eee6' : '#e4ddd2') : (even ? '#cfa872' : '#c29a62'); bg.fillRect(dx, dy, T, T);
    if (sky) { bg.fillStyle = 'rgba(255,255,255,.35)'; bg.fillRect(dx + 1, dy + 1, 6, 1); if (x % 4 === 0) { bg.fillStyle = '#e0bc5a'; bg.fillRect(dx, dy, 1, T); } if (y % 4 === 0) { bg.fillStyle = '#e0bc5a'; bg.fillRect(dx, dy, T, 1); } }
    else { bg.fillStyle = 'rgba(80,56,30,.35)'; bg.fillRect(dx, dy + T - 1, T, 1); bg.fillRect(dx + (y % 2 ? 8 : 0), dy, 1, T); if ((x * 3 + y * 5) % 7 === 0) { bg.fillStyle = 'rgba(236,214,160,.7)'; bg.beginPath(); bg.ellipse(dx + 8, dy + 12, 7, 3, 0, 0, Math.PI * 2); bg.fill(); } }
    if (c === 'r') {
      bg.fillStyle = sky ? '#34449c' : '#8a2a20'; bg.fillRect(dx, dy, T, T);
      bg.fillStyle = sky ? '#e8c25a' : '#e0b050';
      if (t[y][x - 1] !== 'r') bg.fillRect(dx, dy, 2, T); if (t[y][x + 1] !== 'r') bg.fillRect(dx + T - 2, dy, 2, T);
      if ((y % 3) === 0) bg.fillRect(dx + 6, dy + 7, 4, 2);
    } else if (c === 'D') {
      const k = 0.5 + 0.5 * Math.sin(now / 800 + x * 0.7 + y * 0.9);
      if (sky) {
        bg.fillStyle = '#26346a'; bg.fillRect(dx, dy, T, T);
        bg.strokeStyle = `rgba(255,220,120,${(0.55 + 0.35 * k).toFixed(2)})`; bg.lineWidth = 1;
        bg.beginPath(); bg.moveTo(dx + 8, dy + 1); bg.lineTo(dx + 10, dy + 6); bg.lineTo(dx + 15, dy + 8); bg.lineTo(dx + 10, dy + 10); bg.lineTo(dx + 8, dy + 15); bg.lineTo(dx + 6, dy + 10); bg.lineTo(dx + 1, dy + 8); bg.lineTo(dx + 6, dy + 6); bg.closePath(); bg.stroke();
        bg.fillStyle = `rgba(160,210,255,${(0.25 + 0.3 * k).toFixed(2)})`; bg.fillRect(dx + 7, dy + 7, 2, 2);
        if ((x + y) % 3 === 0) { bg.fillStyle = 'rgba(255,255,255,.7)'; bg.fillRect(dx + 3, dy + 3, 1, 1); }
      } else {
        bg.fillStyle = '#e6c890'; bg.fillRect(dx, dy, T, T); bg.fillStyle = 'rgba(160,120,70,.45)';
        for (let i = 0; i < 3; i++) bg.fillRect(dx + 1, dy + 3 + i * 5 + Math.round(Math.sin((x + i) * 1.7)), 14, 1);
        bg.fillStyle = '#9a7a5a'; bg.fillRect(dx + ((x * 7) % 12) + 1, dy + ((y * 5) % 12) + 2, 2, 2);
        bg.fillStyle = `rgba(120,230,255,${(0.12 + 0.2 * k).toFixed(2)})`; bg.fillRect(dx + 6, dy + 6, 4, 4);
      }
    } else if (c === 'e') {
      bg.fillStyle = sky ? '#c89a3a' : '#7a5530'; bg.fillRect(dx + 1, dy + 3, T - 2, T - 4); bg.fillStyle = 'rgba(255,240,190,.5)'; bg.fillRect(dx + 2, dy + 4, T - 4, 2);
    } else if (c === '#') {
      // a great column, rising high
      things.push({ y: y * T + 15, draw: () => {
        const H = 46, x0 = dx + 3, w = 10;
        bg.fillStyle = 'rgba(0,0,0,.18)'; bg.beginPath(); bg.ellipse(dx + 8, dy + 14, 8, 3, 0, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = sky ? '#d6cfc2' : '#a8804c'; bg.fillRect(x0 - 2, dy + 10, w + 4, 5);
        bg.fillStyle = sky ? '#ece6da' : '#c89e64'; bg.fillRect(x0, dy + 10 - H, w, H);
        bg.fillStyle = sky ? '#fbf8f2' : '#dcb878'; bg.fillRect(x0, dy + 10 - H, 3, H);
        bg.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 4; i < w - 1; i += 2) bg.fillRect(x0 + i, dy + 12 - H, 1, H - 4);
        bg.fillStyle = sky ? '#e8c25a' : '#8a6234'; bg.fillRect(x0 - 3, dy + 6 - H, w + 6, 5); bg.fillStyle = sky ? '#ffe9a0' : '#a87a44'; bg.fillRect(x0 - 3, dy + 6 - H, w + 6, 1);
        if (!sky) { bg.fillStyle = 'rgba(70,48,24,.5)'; for (let k = 0; k < 4; k++) bg.fillRect(x0 + 3, dy + 14 - H + k * 9, 4, 3); }
      } });
    }
  }
  // The air of a hall: shafts of light from the windows, motes drifting in them (the sky); dust and the dark beyond the
  // torches (the desert).
  function hallAir(m, ox, oy, now) {
    const sky = m.hall === 'sky';
    bg.save(); bg.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x = ((i * 157 + 40 - ox * 0.9) % (view.bw + 200) + view.bw + 200) % (view.bw + 200) - 100, k = (sky ? 0.06 : 0.035) * (0.7 + 0.3 * Math.sin(now / 2200 + i));
      const g = bg.createLinearGradient(0, 0, 0, view.bh); g.addColorStop(0, sky ? `rgba(255,240,200,${k.toFixed(3)})` : `rgba(255,200,120,${k.toFixed(3)})`); g.addColorStop(1, 'rgba(255,240,200,0)');
      bg.fillStyle = g; bg.beginPath(); bg.moveTo(x, 0); bg.lineTo(x + 26, 0); bg.lineTo(x + 26 + view.bh * 0.4, view.bh); bg.lineTo(x + view.bh * 0.4, view.bh); bg.closePath(); bg.fill();
    }
    bg.restore();
    for (let i = 0; i < 26; i++) {
      const x = ((i * 61.7 + Math.sin(now / 1800 + i) * 18 + now * 0.004 * ((i % 3) - 1)) % view.bw + view.bw) % view.bw, y = ((i * 43.3 - now * 0.006 * (1 + i % 2)) % view.bh + view.bh) % view.bh;
      bg.globalAlpha = 0.3 + 0.3 * Math.sin(now / 600 + i); bg.fillStyle = sky ? '#fff2c0' : '#f0d6a0'; bg.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    bg.globalAlpha = 1;
    if (!sky) { const lx = P.px + 8 - ox, ly = P.py + 4 - oy; const g = bg.createRadialGradient(lx, ly, 40, lx, ly, Math.hypot(view.bw, view.bh) * 0.6); g.addColorStop(0, 'rgba(20,10,0,0)'); g.addColorStop(1, 'rgba(20,10,0,.55)'); bg.fillStyle = g; bg.fillRect(0, 0, view.bw, view.bh); }
  }

  function draw(now) {
    const m = map();
    const T = 16, anim = Math.floor(now / 450) % 2, wanim = Math.floor(now / 300) % 4;
    if (mode === 'title') { P.map = 'valley'; }
    const cx = mode === 'title' ? 111 * 16 + Math.sin(camX / 200) * 120 : P.px + 8; // the meadow by the village gate (release 16e)
    const cy = mode === 'title' ? 100 * 16 : P.py + 8;
    camX = mode === 'title' ? camX : 0;
    let fx = cx - (view.bw - 2) / 2 - 1, fy = cy - (view.bh - 2) / 2 - 1;
    fx = Math.max(0, Math.min(m.w * T - view.bw, fx)); fy = Math.max(0, Math.min(m.h * T - view.bh, fy));
    if (m.w * T < view.bw) fx = Math.round((m.w * T - view.bw) / 2);
    if (m.h * T < view.bh) fy = Math.round((m.h * T - view.bh) / 2);
    const ox = Math.floor(fx), oy = Math.floor(fy);
    view.fx = fx - ox; view.fy = fy - oy;
    out.setTransform(view.k, 0, 0, view.k, -Math.round(view.fx * view.k), -Math.round(view.fy * view.k));
    out.imageSmoothingEnabled = false;
    camX = mode === 'title' ? camX : fx; camY = fy;
    bg.fillStyle = m.dark ? '#120d0a' : m.indoor ? '#2a201a' : '#1f5a2e'; bg.fillRect(0, 0, view.bw, view.bh);
    const skyOn = !!(m.celestial && SKY && mode !== 'title'); // release 29b: the open sky under and round the islands
    if (skyOn) SKY.back(bg, m, ox, oy, view.bw, view.bh, now);
    if (m.backdrop) { const im = window.WAArt && window.WAArt.pic(m.backdrop); if (im) { const sm = bg.imageSmoothingEnabled; bg.imageSmoothingEnabled = true; bg.drawImage(im, -ox, -oy, m.w * T, m.h * T); bg.imageSmoothingEnabled = sm; } }
    const isles = !!(skyOn && window.WAArt && window.WAArt.islands(bg, m, ox, oy, view.bw, view.bh)); // release 40: the rock under the islands, rounded
    const x0 = Math.max(0, Math.floor(ox / T) - 1), y0 = Math.max(0, Math.floor(oy / T) - 1);
    const x1 = Math.min(m.w - 1, Math.ceil((ox + view.bw) / T) + 1), y1 = Math.min(m.h - 1, Math.ceil((oy + view.bh) / T) + 2);
    const things = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const c = m.t[y][x], v = (x * 7 + y * 13) % 8;
      const dx = x * T - ox, dy = y * T - oy;
      if (m.backdrop) continue;   // release 40: a room drawn whole from its approved picture
      let ground = groundOf(m, x, y);
      if (m.hall) { hallTile(m, c, x, y, dx, dy, now, things); continue; } // release 29c
      const ember = m.id === 'emberfall', RG = window.WARegion;
      const ART = window.WAArt, art = !!(ART && !(skyOn && (c === '_' || c === ';')) && ART.ground(bg, m, x, y, c, ground, dx, dy, now, groundOf)); // release 38: the new map art
      const dec = !!(ART && ART.deco(things, m, c, x, y, dx, dy, v, now, bg)); // release 38c: the decorations from the approved designs
      if (!art && !(skyOn && (c === '_' || c === ';'))) bg.drawImage(tile(ground, v, ground === 'W' || (window.WARegion && window.WARegion.ANIMATED.has(ground)) ? wanim : ground === 'D' ? Math.floor(now / 500) % 3 : anim), dx, dy);
      if (c === 'W' && !art) waterLook(m, x, y, dx, dy, now);
      if (skyOn && !isles && (c === '_' || c === ';') && y > 0 && m.t[y - 1][x] !== '_' && m.t[y - 1][x] !== ';') isleUnder(m, x, y, dx, dy); // release 29b
      if (skyOn && c === ';') skyFall(m, x, y, dx, dy, now);
      if (skyOn && c === 'Q' && !art) skyBridge(m, x, y, dx, dy); // release 29c: rope rails and posts (40: the approved bridge when the new art is up)
      // (release 40: the old wind shimmer lit whole squares at a time; gone)
      if (m.desert && DSRT && ground === 'dS' && !art) DSRT.shade(bg, m, x, y, dx, dy); // release 29c: the dunes
      if (m.desert && !art) desertTile(m, c, ground, x, y, dx, dy, now); // release 29e (38: the new art draws its own cliffs and shade)
      if (!skyOn && m.celestial && (c === '_' || c === ';') && y > 0 && m.t[y - 1][x] !== '_' && m.t[y - 1][x] !== ';') { // release 26c: the floating island's underside
        bg.fillStyle = '#8a7a6a'; bg.fillRect(dx, dy, T, 6); bg.fillStyle = '#6a5a4c'; bg.fillRect(dx + 2, dy + 6, T - 4, 3); bg.fillStyle = '#4e4238'; bg.fillRect(dx + 5 + ((x * 3) % 4), dy + 9, 4, 3);
        bg.fillStyle = '#a89888'; bg.fillRect(dx, dy, T, 1); if ((x + y) % 3 === 0) { bg.fillStyle = '#5a8a4a'; bg.fillRect(dx + 3 + (x % 7), dy + 6, 1, 5); }
      }
      if (m.dark && !art) caveLook(m, x, y, c, dx, dy, now);
      if (m.dark && m.wild(x, y)) { // gravel: where wild Pokémon hide in a cave
        bg.fillStyle = m.z[y][x] === 'depths' ? 'rgba(255,150,90,.28)' : 'rgba(210,190,160,.3)';
        for (let k = 0; k < 6; k++) bg.fillRect(dx + ((x * 5 + y * 3 + k * 7) % 14) + 1, dy + ((x * 3 + y * 7 + k * 5) % 13) + 1, 2, 1);
      }

      if (!art && c === 'M' && y + 1 < m.h && m.t[y + 1][x] !== 'M' && m.t[y + 1][x] !== 'K' && m.t[y + 1][x] !== 'N') { bg.fillStyle = ember ? '#241d1b' : m.snowy ? '#4f86ad' : '#5a4634'; bg.fillRect(dx, dy + 12, T, 4); if (ember) { bg.fillStyle = '#4a3d38'; bg.fillRect(dx, dy + 12, T, 1); } }
      // Release 15b: the highlands' basalt walls stand up in 3D and cast a shadow; the forest is charred (four kinds,
      // by place); the coast has broadleaf and frangipani trees.
      if (ember && RG && !art) { if (c === '4') RG.wall(bg, m, x, y, dx, dy, v); RG.wallShadow(bg, m, x, y, dx, dy); }
      if (c === 'E' && ember && RG) {
        const z = m.z[y][x], kind = z === 'cinderpeak' ? 3 : z === 'emberfall' ? [2, 0, 2, 3][(x + y) % 4] : z === 'magma_pass' ? [1, 0][(x * 3 + y) % 2] : [0, 1, 0, 2, 1, 0, 3, 1][(x * 7 + y * 3) % 8];
        things.push({ y: y * T + 15, draw: () => { if (!(ART && ART.tree(bg, ['burnt_pine', 'scorched_oak', 'ash_birch', 'emberleaf'][kind], x, y, dx, dy))) bg.drawImage(RG.charredTree(v, kind), dx - 3, dy - 16); } });
        // In the deep forest (trees all round), a second, younger tree between them so the woods read as dense.
        const deep = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => m.t[y + b] && m.t[y + b][x + a] === 'E');
        if (deep && (x + y) % 2 === 0) things.push({ y: y * T + 9, draw: () => { if (!(ART && ART.tree(bg, ['burnt_pine', 'scorched_oak', 'ash_birch', 'emberleaf'][(kind + 1) % 4], x, y, dx, dy, { v: 1, fx: dx + 13, fy: dy + 2, scale: 0.85 }))) bg.drawImage(RG.charredTree((v + 3) % 8, (kind + 1) % 4), dx + 5, dy - 22, 16, 23); } });
      }
      else if (c === 'E' && (m.id === 'azure' || m.desert) && RG) things.push({ y: y * T + 15, draw: () => { if (!(ART && ART.tree(bg, m.desert && v % 3 === 0 ? 'date_palm' : v % 2 ? 'broadleaf' : 'frangipani', x, y, dx, dy))) bg.drawImage(RG.tropicalTree(v), dx - 4, dy - 16); } }); // (release 29e: the Emerald Oasis's forest too)
      else if (c === 'E' && m.marsh && RG) { const wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.t[y + b] && m.t[y + b][x + a] === 'W').length >= 2; things.push({ y: y * T + 15, draw: () => { if (!(ART && ART.tree(bg, wet ? 'drowned_grove_tree' : 'moss_hung_marsh_tree', x, y, dx, dy))) bg.drawImage(RG.deadTree(v), dx - 4, dy - 14); } }); }
      else if (c === 'E' && m.snowy && RG) things.push({ y: y * T + 15, draw: () => { if (m.z[y][x] === 'hoshiyuki' || !(ART && ART.tree(bg, 'snow_pine', x, y, dx, dy))) bg.drawImage(RG.snowPine(v), dx - 3, dy - 14); } });
      else if (c === 'E' && m.treeKind && m.treeKind.has(y * m.w + x)) { const tk = m.treeKind.get(y * m.w + x); things.push({ y: y * T + 15, draw: () => { if (!(ART && ART.tree(bg, tk.kind, x, y, dx, dy, { scale: tk.scale }))) bg.drawImage(prop('tree', v), dx - 2, dy - 12); } }); }   // release 45: the park's groves
      else if (c === 'E') { const kind = m.city && /^(cL|L)$/.test(ground) ? 'street_tree' : ['oak', 'oak', 'pine', 'birch', 'oak', 'pine', 'cypress', 'autumn_maple'][v % 8]; things.push({ y: y * T + 15, draw: () => { if (!(ART && ART.tree(bg, kind, x, y, dx, dy))) bg.drawImage(prop('tree', v), dx - 2, dy - 12); } }); }
      if (!dec && c === '%' && RG) things.push({ y: y * T + 14, draw: () => RG.vent(bg, v, dx, dy, now) });
      if (!dec && c === '^' && window.WARegion) things.push({ y: y * T + 15, draw: () => bg.drawImage(window.WARegion.spire(v), dx - 4, dy - 26) });
      if (!dec && c === '~' && m.city) things.push({ y: y * T + 14, draw: () => { // a fountain (release 22a)
        bg.fillStyle = '#a8b0ba'; bg.beginPath(); bg.ellipse(dx + 8, dy + 11, 8, 4, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#5fb6ff'; bg.beginPath(); bg.ellipse(dx + 8, dy + 10, 6, 2.6, 0, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = '#a8b0ba'; bg.fillRect(dx + 7, dy - 2, 2, 12); for (let i = 0; i < 6; i++) { const k = ((now / 600) + i / 6) % 1; bg.fillStyle = 'rgba(200,235,255,.8)'; bg.fillRect(dx + 8 + Math.cos(i) * k * 6, dy - 2 + k * k * 12, 1, 2); }
      } });
      if (!dec && c === '~' && m.marsh) things.push({ y: y * T + 14, draw: () => { // an old stone well (release 21a)
        bg.fillStyle = '#5a5e58'; bg.beginPath(); bg.ellipse(dx + 8, dy + 11, 7, 4, 0, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#1a2420'; bg.beginPath(); bg.ellipse(dx + 8, dy + 10, 5, 2.5, 0, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = '#3a2a1a'; bg.fillRect(dx + 1, dy - 6, 2, 16); bg.fillRect(dx + 13, dy - 6, 2, 16); bg.fillRect(dx, dy - 8, 16, 3); bg.fillStyle = '#4f6a3a'; bg.fillRect(dx + 2, dy + 12, 4, 2);
      } });
      if (!dec && c === ',' && m.marsh) things.push({ y: y * T + 14, draw: () => { // an old lantern on a pole (release 21a)
        bg.fillStyle = '#2a2018'; bg.fillRect(dx + 7, dy - 14, 2, 28); bg.fillRect(dx + 4, dy - 16, 8, 2);
        const on = Math.sin(now / 700 + x * 3) > -0.6; bg.fillStyle = on ? '#ffd27a' : '#8a6a3a'; bg.fillRect(dx + 5, dy - 13, 6, 5);
        if (on) { bg.globalAlpha = 0.18; bg.fillStyle = '#ffd27a'; bg.beginPath(); bg.arc(dx + 8, dy - 10, 10, 0, Math.PI * 2); bg.fill(); bg.globalAlpha = 1; }
      } });
      if (!dec && c === '~' && !m.marsh && !m.city && window.WARegion) things.push({ y: y * T + 15, draw: () => { const cr = window.WARegion.crystal(m.snowy || m.icy ? 2 + (v % 2) * 4 : v); /* ice-blue in the tundra (release 20a) */ bg.drawImage(cr, dx, dy - 4); bg.fillStyle = `rgba(255,255,255,${0.15 + 0.15 * Math.sin(now / 600 + v)})`; bg.fillRect(dx + 8, dy + 1, 1, 2); } });
      if (m.id === 'emberfall' && !art) lavaLook(m, x, y, c, dx, dy, now);
      if (c === '5' && !art) springLook(m, x, y, dx, dy, now);
      if (c === 'y') things.push({ y: y * T + 15, draw: () => { if (m.z[y][x] === 'hoshiyuki' || !(ART && ART.tree(bg, 'sakura', x, y, dx, dy))) bg.drawImage(window.WATown.prop('sakura', v), dx - 4, dy - 18); } });
      if (c === 'f' && window.WARegion) things.push({ y: y * T + 15, draw: () => { // release 29e: palms sway in the wind
        const sw = Math.sin(now / 1100 + x * 0.7 + y * 0.3) * 0.045 + Math.sin(now / 430 + x) * 0.012;
        bg.save(); bg.translate(dx + 8, dy + 15); bg.transform(1, 0, sw, 1, 0, 0); if (!(ART && ART.tree(bg, 'coconut_palm', x, y, 0, 0, { fx: 0, fy: 0 }))) bg.drawImage(window.WARegion.palm(v), -12, -31); bg.restore();
      } });
      if (c === 'B') things.push({ y: y * T + 14, draw: () => { if (!(ART && ART.sprite('p_shrub', bg, dx + 8, dy + 15, 1, 1.3))) bg.drawImage(prop('bush', v), dx, dy); } });
      if (dec && c === 'K') { /* drawn by the new art */ }
      else if (c === 'K' && m.id === 'emberfall' && window.WARegion) things.push({ y: y * T + 14, draw: () => window.WARegion.magmaRock(bg, v, dx, dy, now) });
      else if (c === 'K' && m.city && m.z[y][x] !== 'circuit_park') things.push({ y: y * T + 14, draw: () => { // a shipping container or a scrap heap (release 22a; release 45: never in the park, its rocks are boulders)
        if (m.z[y][x] === 'rustbelt') { bg.fillStyle = '#5a4a3a'; bg.beginPath(); bg.moveTo(dx, dy + 15); bg.lineTo(dx + 6, dy + 2); bg.lineTo(dx + 11, dy + 6); bg.lineTo(dx + 16, dy + 15); bg.fill(); bg.fillStyle = '#8a7a6a'; bg.fillRect(dx + 4, dy + 8, 5, 2); bg.fillStyle = '#a05a3a'; bg.fillRect(dx + 9, dy + 10, 4, 3); return; }
        const col = ['#c0392b', '#2f6fd1', '#2f9e5a', '#e0a020', '#7a5aa0'][v % 5]; bg.fillStyle = col; bg.fillRect(dx, dy - 2, 16, 17); bg.fillStyle = 'rgba(0,0,0,.25)'; for (let i = 1; i < 16; i += 3) bg.fillRect(dx + i, dy - 2, 1, 17); bg.fillStyle = 'rgba(255,255,255,.3)'; bg.fillRect(dx, dy - 2, 16, 1);
      } });
      else if (c === 'K' && ART && m.z[y][x] !== 'hoshiyuki') things.push({ y: y * T + 14, draw: () => { if (!ART.sprite(m.snowy || m.icy ? 'p_snow_capped_boulder' : m.marsh || v % 3 === 0 ? 'p_mossy_boulder' : m.desert ? 'p_sandstone_rock' : 'p_granite_boulder', bg, dx + 8, dy + 15, 1, 1.15)) bg.drawImage(prop('rock', v), dx, dy); } });
      else if (c === 'K') things.push({ y: y * T + 14, draw: () => { bg.drawImage(prop('rock', v), dx, dy); if (m.snowy || m.icy) { bg.fillStyle = '#f4f8ff'; bg.fillRect(dx + 3, dy + 3, 10, 2); bg.fillRect(dx + 5, dy + 2, 6, 1); } } });
      if (!dec && c === '<' && RG) things.push({ y: y * T + 15, draw: () => RG.festiveFir(bg, dx, dy, now) });
      if (!dec && c === '|') things.push({ y: y * T + 14, draw: () => { // a cable car pylon: a steel lattice tower, the cable's wheels on top (release 20e)
        bg.fillStyle = 'rgba(0,0,0,.2)'; bg.fillRect(dx + 2, dy + 13, 12, 3);
        bg.fillStyle = '#5a6270'; bg.fillRect(dx + 4, dy - 30, 2, 45); bg.fillRect(dx + 10, dy - 30, 2, 45);
        bg.strokeStyle = '#7a8494'; bg.lineWidth = 1; bg.beginPath(); for (let k = 0; k < 5; k++) { const yy = dy - 28 + k * 9; bg.moveTo(dx + 5, yy); bg.lineTo(dx + 11, yy + 9); bg.moveTo(dx + 11, yy); bg.lineTo(dx + 5, yy + 9); } bg.stroke();
        bg.fillStyle = '#3a404c'; bg.fillRect(dx - 2, dy - 33, 20, 3); bg.fillStyle = '#c0c6d0'; bg.fillRect(dx - 1, dy - 35, 3, 2); bg.fillRect(dx + 14, dy - 35, 3, 2);
        if (m.snowy) { bg.fillStyle = '#f4f8ff'; bg.fillRect(dx - 2, dy - 34, 20, 1); }
      } });
      if (!dec && c === ',' && m.snowy) things.push({ y: y * T + 14, draw: () => { // a stone lantern (toro), snow on its roof, lit (release 20f)
        bg.fillStyle = 'rgba(0,0,0,.2)'; bg.fillRect(dx + 3, dy + 13, 10, 3);
        bg.fillStyle = '#8b8494'; bg.fillRect(dx + 6, dy + 4, 4, 10); bg.fillRect(dx + 3, dy + 12, 10, 3); bg.fillRect(dx + 4, dy - 4, 8, 6);
        bg.fillStyle = Math.sin(now / 400 + x) > -0.3 ? '#ffd27a' : '#ffb347'; bg.fillRect(dx + 6, dy - 2, 4, 3);
        bg.fillStyle = '#6d6775'; bg.fillRect(dx + 1, dy - 7, 14, 3); bg.fillStyle = '#f4f8ff'; bg.fillRect(dx + 1, dy - 8, 14, 2); bg.fillRect(dx + 6, dy - 10, 4, 2);
      } });
      if (!dec && c === '&' && m.snowy) things.push({ y: y * T + 14, draw: () => { // an igloo (release 20f)
        bg.fillStyle = 'rgba(0,0,0,.18)'; bg.beginPath(); bg.ellipse(dx + 8, dy + 15, 10, 2.5, 0, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = '#f4f8ff'; bg.beginPath(); bg.arc(dx + 8, dy + 15, 11, Math.PI, 0); bg.fill();
        bg.strokeStyle = '#cfe0f0'; bg.lineWidth = 1; for (const r2 of [4, 8]) { bg.beginPath(); bg.arc(dx + 8, dy + 15, r2, Math.PI, 0); bg.stroke(); } bg.beginPath(); for (const a2 of [0.6, 1.2, 1.9, 2.5]) { bg.moveTo(dx + 8 + Math.cos(Math.PI + a2) * 4, dy + 15 + Math.sin(Math.PI + a2) * 4); bg.lineTo(dx + 8 + Math.cos(Math.PI + a2) * 11, dy + 15 + Math.sin(Math.PI + a2) * 11); } bg.stroke();
        bg.fillStyle = '#2a3a4a'; bg.beginPath(); bg.arc(dx + 8, dy + 15, 3.5, Math.PI, 0); bg.fill();
      } });
      if (!dec && c === '*' && m.snowy) things.push({ y: y * T + 14, draw: () => { // a snowman (release 20c)
        bg.fillStyle = 'rgba(0,0,0,.2)'; bg.beginPath(); bg.ellipse(dx + 8, dy + 15, 6, 2, 0, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = '#f4f8ff'; bg.beginPath(); bg.arc(dx + 8, dy + 10, 6, 0, Math.PI * 2); bg.fill(); bg.beginPath(); bg.arc(dx + 8, dy + 1, 4.5, 0, Math.PI * 2); bg.fill();
        bg.fillStyle = '#cfe0f0'; bg.fillRect(dx + 3, dy + 13, 10, 2);
        bg.fillStyle = '#16131c'; bg.fillRect(dx + 6, dy, 1, 1); bg.fillRect(dx + 9, dy, 1, 1); bg.fillRect(dx + 8, dy + 8, 1, 1); bg.fillRect(dx + 8, dy + 11, 1, 1);
        bg.fillStyle = '#ff8a3a'; bg.fillRect(dx + 8, dy + 2, 3, 1);
        bg.fillStyle = (v % 2) ? '#e0393b' : '#3a6fd1'; bg.fillRect(dx + 4, dy + 4, 8, 2); bg.fillRect(dx + 9, dy + 5, 2, 3);
        bg.fillStyle = '#2a2a33'; bg.fillRect(dx + 5, dy - 5, 6, 2); bg.fillRect(dx + 6, dy - 8, 4, 3);
        bg.fillStyle = '#6b4a2a'; bg.fillRect(dx + 1, dy + 6, 3, 1); bg.fillRect(dx + 12, dy + 6, 3, 1);
      } });
      if (!dec && c === 'N' && (x === 0 || m.t[y][x - 1] !== 'N')) { const two = x + 1 < m.w && m.t[y][x + 1] === 'N'; if (ember && RG && m.warps.some((w) => w.x === x && w.y === y && w.to === 'obsidian')) things.push({ y: y * T + 15, draw: () => bg.drawImage(RG.caveMouth(two), dx - (two ? 4 : 8), dy - 16) }); else things.push({ y: y * T + 15, draw: () => bg.drawImage(prop('cavemouth', 0), dx - (two ? 4 : 12), dy - 14) }); }
      if (c === 'Y') things.push({ y: y * T + 14, draw: () => { if (!(ART && ART.sprite('p_message_sign', bg, dx + 8, dy + 15, 1, 1.4))) bg.drawImage(prop('sign', 0), dx, dy - 2); } });
      if (((m.keep && '#&*'.includes(c)) || (m.lab && c === '*')) && window.WARegion) { const im = window.WARegion.keepProp(c, v); things.push({ y: y * T + 14, draw: () => bg.drawImage(im, dx + 8 - im.width / 2, dy + 16 - im.height) }); }
      if (m.keep && c === '$' && m.t[y][x - 1] !== '$' && window.WARegion) { const im = window.WARegion.keepProp('$', 0); things.push({ y: y * T + 14, draw: () => bg.drawImage(im, dx, dy + 16 - im.height) }); }
      if (c === 'p') things.push({ y: y * T + 14, draw: () => { if (!(ART && ART.sprite(m.indoor ? 'p_potted_fern' : 'p_terracotta_urn', bg, dx + 8, dy + 15, 1, 1))) bg.drawImage(prop('plant', 0), dx, dy - 4); } });
      if (!dec && c === 'q') things.push({ y: y * T + 12, draw: () => bg.drawImage(prop('chair', 0), dx, dy) });
      if (!dec && c === 'j') things.push({ y: y * T + 12, draw: () => bg.drawImage(prop('table', 0), dx, dy) });
      if (c === 'v') things.push({ y: y * T + 15, draw: () => { if (!(ART && ART.sprite('p_vending_machine', bg, dx + 8, dy + 15, 1, 1.1))) bg.drawImage(prop('vending', 0), dx, dy - 10); } });
      const tp = window.WATown.PROP_OF[c];
      if (tp) { const im = (ember && RG && RG.prop(tp, v)) || window.WATown.prop(tp, v); const nk = m.z[y][x] === 'hoshiyuki' ? null : ({ lantern: ember ? 'p_r2_ember_lamp' : 'p_classic_lamp_post', streetlight: 'p_street_lamp', bench: 'p_park_bench', bikes: 'p_bicycle_rack', planter: 'p_flower_planter', parasol: ember ? 'p_r2_ember_parasol' : 'p_parasol_table' })[tp]; things.push({ y: y * T + 13, draw: () => { if (!(nk && ART && ART.sprite(nk, bg, dx + 8, dy + 15, 1, 2))) bg.drawImage(im, dx + 8 - im.width / 2, dy + 16 - im.height); } }); }
    }
    if (window.WAArt) window.WAArt.mountains(bg, m, ox, oy, view.bw, view.bh);   // release 40: the mountains, over the ground, under everything standing
    for (const b of m.buildings) {
      if (window.WAArt && window.WAArt.building(things, m, b, ox, oy, view.bw, view.bh, now, bg, nightNow())) continue; // release 38b: the new buildings, standing still
      if (window.WACity && window.WACity.has(b.kind)) { window.WACity.push(things, b, ox, oy, view.bw, now, nightNow(), bg); continue; } // release 25b: 2.5D (26b: the desert's too)
      const art = building(b), dx = b.x * T - ox, dy = (b.y + b.h) * T - oy - art.height;
      if (dx > view.bw || dy > view.bh || dx + art.width < 0 || dy + art.height < 0) continue;
      // Release 25d: every region's buildings in 2.5D (static/wild-city.js `push3d`), but not the Japanese houses, the
      // traditional shops, the open market stalls or anything in Hoshiyuki Village (the owner: leave the Japanese
      // houses as they are).
      if (window.WACity && !KEEP_FLAT(b, m)) { window.WACity.push3d(things, b, art, dx, dy, view.bw, now, nightNow(), bg, m.snowy && window.WARegion ? window.WARegion.snowCap(art) : null); continue; }
      things.push({ y: (b.y + b.h) * T - 1, draw: () => { bg.drawImage(art, dx, dy); if (m.snowy && window.WARegion) bg.drawImage(window.WARegion.snowCap(art), dx, dy); } }); // snow on the roofs (release 20a)
    }
    // Release 25b: the city's street furniture (static/wild-city.js `prop`): trees, lamps, traffic lights, benches ...
    if (m.props && window.WACity) { const nt = nightNow(); for (const p of m.props) { const dx = p.x * T - ox, dy = p.y * T - oy; if (dx < -32 || dy < -40 || dx > view.bw + 32 || dy > view.bh + 40) continue; things.push({ y: p.k === 'towel' ? -1e8 : p.y * T + 14.5, draw: () => window.WACity.prop(bg, p, dx, dy, now, nt) }); } }
    for (const n of m.npcs) {
      if (n.hidden) continue; // the gondola at a station's platform (drawn with the dock)
      const dx = n.x * T - ox, dy = n.y * T - oy;
      if (dx < -T || dy < -2 * T || dx > view.bw || dy > view.bh) continue;
      if (n.mon) { const im = monIcon(n.mon); things.push({ y: n.y * T + 15, draw: () => life.idlePoke(n, im, dx, dy, now) }); continue; } // (with its clothes, `n.wear`: release 20c)
      // Standing people blink, breathe, look about and now and then gesture (the owner, 21 Nov 2026).
      const st = life.idle(n, now);
      const row = Math.max(0, ['down', 'up', 'left', 'right'].indexOf(st.dir));
      if (n.sit) { things.push({ y: n.y * T + 15, draw: () => person(bg, n.look, st.frame * 16, row * 20, 16, 15, dx, dy - 2 + st.dy, 16, 15) }); continue; }
      // Release 37b: someone standing inside a stall or kiosk (behind its counter, under its sign) is drawn a little lower,
      // so their face shows under the sign as before (the new looks' heads are smaller than the old ones').
      if (n._low == null) n._low = m.buildings.some((b) => n.x >= b.x && n.x < b.x + b.w && n.y >= b.y && n.y < b.y + b.h) ? 5 : 0;
      things.push({ y: n.y * T + 15, draw: () => person(bg, n.look, st.frame * 16, row * 20, 16, 20, dx, dy - 6 + n._low + st.dy, 16, 20) });
      if (n.hot) things.push({ y: n.y * T + 15.5, draw: () => storyMark(dx, dy - 6, now) }); // release 23e
    }
    for (const s of m.signs) { // release 23e: an Echo Stone's soft glow
      if (!s.echo) continue;
      const sx = s.x * T - ox, sy = s.y * T - oy;
      if (sx < -T || sy < -T || sx > view.bw || sy > view.bh) continue;
      things.push({ y: s.y * T + 15.6, draw: () => echoGlow(sx, sy, now, (S && S.story && (S.story.lore || []).includes(s.lore)) ? 0.45 : 1) });
    }
    const over = [];
    if (mode !== 'title') life.push(things, over, ox, oy, now);
    if (skyOn) { SKY.push(things, ox, oy, view.bw, view.bh, now); over.push(() => SKY.over(bg, m, ox, oy, view.bw, view.bh, now)); } // release 29b
    if (MONU && m.monuments && mode !== 'title') MONU.push(things, m, ox, oy, view.bw, view.bh, now); // release 29c
    if (m.hall) over.push(() => hallAir(m, ox, oy, now)); // release 29c
    if (m.desert && DSRT && mode !== 'title') { DSRT.push(things, m, ox, oy, view.bw, view.bh, now); over.push(() => DSRT.over(bg, m, ox, oy, view.bw, view.bh, now)); } // release 29c
    if (m.id === 'emberfall') over.push(() => embers(now, view.bw, view.bh));
    // Release 22a (the owner: "make sure that there are variety of moving cars showing up in random and appears from a
    // logical starting point and ends at a certain point"): Voltaris City's traffic. Each car comes in where a road
    // leaves the map, keeps to its lane, waits for the car ahead, at a junction where another car is crossing and for a
    // trainer in the road, and leaves at the far edge. Sedans, taxis, buses, vans, sports cars and police cars.
    if (m.lanes && m.roadGrid && window.WACity) { traffic(m, dtFrame, now); for (const car of CARS) { let gx = car.x, gy = car.y; const a = car.arc;
      if (a) { const u = Math.min(1, (now - a.t0) / a.dur); if (u >= 1) { car.arc = null; car.arcU = null; } else { const bz = (s0, q0, e0) => (1 - u) * (1 - u) * s0 + 2 * u * (1 - u) * q0 + u * u * e0; gx = bz(a.sx, a.qx, a.ex) + (car.x - a.ex); gy = bz(a.sy, a.qy, a.ey) + (car.y - a.ey); car.arcU = u; } }   // (release 48: round the curve of its turn)
      const cx = gx * T - ox, cy = gy * T - oy; if (cx < -60 || cy < -60 || cx > view.bw + 60 || cy > view.bh + 60) continue; things.push({ y: car.y * T + 14, draw: () => drawCar(car, cx, cy, now) }); } }
    // Release 21a: fog drifting over Duskmire Marsh, and will-o'-wisps at night.
    if (m.marsh) over.push(() => {
      for (let i = 0; i < 6; i++) {
        const w = view.bw * 0.9, x0 = ((now / (60 + i * 15) + i * 137) % (view.bw + w)) - w, y0 = (i * 53 + Math.sin(now / 4000 + i) * 20) % view.bh;
        const gr = bg.createLinearGradient(0, y0, 0, y0 + 40); gr.addColorStop(0, 'rgba(200,210,200,0)'); gr.addColorStop(0.5, 'rgba(200,210,200,.16)'); gr.addColorStop(1, 'rgba(200,210,200,0)');
        bg.fillStyle = gr; bg.fillRect(x0, y0, w, 40);
      }
      if (nightNow()) for (let i = 0; i < 9; i++) {
        const x = ((i * 97 + Math.sin(now / 1700 + i) * 30) % view.bw + view.bw) % view.bw, y = ((i * 61 + Math.cos(now / 1300 + i * 2) * 20) % view.bh + view.bh) % view.bh;
        bg.globalAlpha = 0.35 + 0.25 * Math.sin(now / 300 + i); bg.fillStyle = i % 3 ? '#7fffd4' : '#9fd0ff'; bg.beginPath(); bg.arc(x, y, 2.5, 0, Math.PI * 2); bg.fill();
        bg.globalAlpha = 0.12; bg.beginPath(); bg.arc(x, y, 7, 0, Math.PI * 2); bg.fill(); bg.globalAlpha = 1;
      }
    });
    // Release 23i: the seasons (the real ones). Spring a little pink with petals in the valley, summer bright, autumn
    // warm with falling leaves, winter cool; only over the open land of Regions 1-3 (the tundra has its snow, the
    // marsh its fog, the city its lights).
    if (!m.indoor && !m.dark && !m.snowy && !m.marsh && !m.city && window.WAScene) over.push(() => {
      const sea = window.WAScene.season();
      const tint = { spring: 'rgba(255,170,210,.07)', summer: 'rgba(255,240,150,.05)', autumn: 'rgba(255,140,40,.10)', winter: 'rgba(170,200,255,.10)' }[sea];
      bg.fillStyle = tint; bg.fillRect(0, 0, view.bw, view.bh);
      if (m.id === 'valley' && (sea === 'spring' || sea === 'autumn') && !nightNow()) for (let i = 0; i < 16; i++) {
        const x = ((i * 71.3 + now * 0.012 + Math.sin(now / 900 + i) * 14) % (view.bw + 20) + view.bw + 20) % (view.bw + 20) - 10;
        const y = ((i * 43.7 + now * 0.016) % (view.bh + 8)) - 4;
        bg.fillStyle = sea === 'spring' ? 'rgba(255,190,220,.9)' : i % 2 ? 'rgba(214,110,40,.9)' : 'rgba(190,150,40,.9)';
        bg.fillRect(Math.round(x), Math.round(y), 2, 1); bg.fillRect(Math.round(x) + (i % 2), Math.round(y) + 1, 1, 1);
      }
    });
    // Release 23j: the trainer's oath tints their world a little; a flaring Hearth glows at the edges of its region.
    if (!m.indoor && S && S.oath && S.oath.colour) over.push(() => { bg.globalAlpha = m.dark ? 0.04 : 0.07; bg.fillStyle = S.oath.colour; bg.fillRect(0, 0, view.bw, view.bh); bg.globalAlpha = 1; });
    const flare = S && S.world && (S.world.flares || []).find((f) => f.region === regionOfMap(m));
    if (flare && !m.indoor) over.push(() => {
      const k = 0.22 + 0.1 * Math.sin(now / 700), col = ['120,230,110', '255,140,50', '90,200,255', '190,230,255', '170,120,255', '255,230,90'][flare.region] || '255,214,102';
      const fg = bg.createRadialGradient(view.bw / 2, view.bh / 2, Math.min(view.bw, view.bh) * 0.35, view.bw / 2, view.bh / 2, Math.hypot(view.bw, view.bh) * 0.6);
      fg.addColorStop(0, `rgba(${col},0)`); fg.addColorStop(1, `rgba(${col},${k.toFixed(3)})`); bg.fillStyle = fg; bg.fillRect(0, 0, view.bw, view.bh);
    });
    if (flare && flareSaid !== `${flare.region}|${Math.round((now / 1000 + flare.ends) / 600)}`) { flareSaid = `${flare.region}|${Math.round((now / 1000 + flare.ends) / 600)}`; toast(`A Hearth Flare! ${flare.fire.replace(/^the /, 'The ')} burns over ${flare.name}: every ball half as good again.`, 4600); }
    // Release 20a: snow falling over the tundra, and the northern lights at night (brightest on Aurora Ridge).
    if (m.snowy) over.push(() => {
      if (nightNow()) {
        const strong = m.z[P.y] && m.z[P.y][P.x] === 'aurora_ridge' ? 1 : 0.55;
        for (let band = 0; band < 3; band++) {
          bg.globalAlpha = (0.1 + band * 0.04) * strong; bg.fillStyle = band === 1 ? '#a06bff' : '#4dffb0';
          bg.beginPath(); bg.moveTo(0, 0);
          for (let x = 0; x <= view.bw; x += 8) bg.lineTo(x, 26 + band * 14 + Math.sin(x / 40 + now / 1800 + band) * 10 + Math.sin(x / 17 + now / 900) * 4);
          bg.lineTo(view.bw, 0); bg.fill();
        }
        bg.globalAlpha = 1;
      }
      for (let i = 0; i < 70; i++) {
        const sp = 18 + (i % 5) * 6, x = ((i * 53.7 + Math.sin(now / 1400 + i) * 14 + now * 0.006 * (i % 3)) % (view.bw + 20) + view.bw + 20) % (view.bw + 20) - 10;
        const y = ((i * 37.3 + (now / 1000) * sp) % (view.bh + 10)) - 5;
        bg.fillStyle = i % 4 ? 'rgba(255,255,255,.85)' : 'rgba(220,235,255,.7)'; bg.fillRect(Math.round(x), Math.round(y), i % 6 ? 1 : 2, i % 6 ? 1 : 2);
      }
    });
    // The gateways to other regions (release 19l): the posts with the world, the arch and its name over everything.
    for (const g of m.gates || []) {
      const lx = g.x0 * T - ox, rx = (g.x1 + 1) * T - ox, py = g.y * T - oy;
      if (rx < -40 || lx > view.bw + 40 || py < -80 || py > view.bh + 80) continue;
      if (window.WAArt && window.WAArt.gate(things, over, g, lx, rx, py, bg)) continue; // release 38c
      const ember = g.theme === 'ember';
      for (const px0 of [lx, rx - T]) things.push({ y: g.y * T + 15, draw: () => {
        // A post: basalt with a brazier, or a driftwood pole bound with rope.
        if (g.theme === 'city') { bg.fillStyle = '#5a6270'; bg.fillRect(px0 + 5, py - 30, 5, 46); bg.fillStyle = '#8a94a4'; bg.fillRect(px0 + 5, py - 30, 1, 46); bg.fillStyle = '#3a404c'; bg.fillRect(px0 + 3, py + 12, 9, 4); }
        else if (g.theme === 'marsh') { bg.fillStyle = '#2a2018'; bg.fillRect(px0 + 5, py - 28, 5, 44); bg.fillStyle = '#4f6a3a'; bg.fillRect(px0 + 5, py - 10, 5, 3); bg.fillStyle = Math.sin(now / 500 + px0) > -0.5 ? '#9fffd4' : '#5fbfa0'; bg.fillRect(px0 + 4, py - 34, 7, 6); }
        else if (g.theme === 'torii') { bg.fillStyle = '#b0222e'; bg.fillRect(px0 + 5, py - 30, 6, 46); bg.fillStyle = '#d84a3a'; bg.fillRect(px0 + 5, py - 30, 2, 46); bg.fillStyle = '#1f1a24'; bg.fillRect(px0 + 4, py + 12, 8, 4); }
        else if (g.theme === 'frost') { bg.fillStyle = '#4f86ad'; bg.fillRect(px0 + 2, py - 26, 12, 42); bg.fillStyle = '#bfe3f5'; bg.fillRect(px0 + 2, py - 26, 3, 42); bg.fillStyle = '#f4f8ff'; bg.fillRect(px0, py - 30, 16, 5); bg.fillStyle = '#2f4f6a'; bg.fillRect(px0, py + 12, 16, 4); }
        else if (ember) { bg.fillStyle = '#2a2224'; bg.fillRect(px0 + 2, py - 26, 12, 42); bg.fillStyle = '#463a3c'; bg.fillRect(px0 + 2, py - 26, 3, 42); bg.fillStyle = '#1a1416'; bg.fillRect(px0, py + 12, 16, 4);
          bg.fillStyle = '#5a4a40'; bg.fillRect(px0 + 1, py - 30, 14, 4); const f = Math.sin(now / 90 + px0) > 0; bg.fillStyle = f ? '#ffb347' : '#ff7a2a'; bg.fillRect(px0 + 4, py - 37, 8, 7); bg.fillStyle = '#fff2a8'; bg.fillRect(px0 + 6, py - (f ? 36 : 35), 4, 4); }
        else { bg.fillStyle = '#8a6a48'; bg.fillRect(px0 + 4, py - 26, 8, 42); bg.fillStyle = '#a7845c'; bg.fillRect(px0 + 4, py - 26, 2, 42); bg.fillStyle = '#d9c79a'; for (const yy of [py - 18, py - 4, py + 8]) bg.fillRect(px0 + 3, yy, 10, 2);
          bg.fillStyle = '#f4ead0'; bg.beginPath(); bg.arc(px0 + 8, py - 28, 4, 0, Math.PI * 2); bg.fill(); bg.fillStyle = '#e89ab0'; bg.fillRect(px0 + 7, py - 29, 2, 2); }
      } });
      over.push(() => {
        // The arch over the way, the region's name on it, and light shimmering in the passage.
        const top = py - 40, w = rx - lx;
        if (g.theme === 'torii') { // a torii: the black kasagi curving up at its ends, the red nuki below, the name plate between
          bg.fillStyle = '#b0222e'; bg.fillRect(lx - 2, top + 12, w + 4, 4);
          bg.fillStyle = '#1f1a24'; bg.beginPath(); bg.moveTo(lx - 10, top - 4); bg.quadraticCurveTo(lx + w / 2, top + 4, rx + 10, top - 4); bg.lineTo(rx + 8, top + 3); bg.quadraticCurveTo(lx + w / 2, top + 9, lx - 8, top + 3); bg.fill();
          bg.fillStyle = '#b0222e'; bg.fillRect(lx - 6, top + 3, w + 12, 3); bg.fillStyle = '#f4f8ff'; bg.fillRect(lx - 9, top - 5, w + 18, 2);
          bg.fillStyle = '#1f1a24'; bg.fillRect(lx + w / 2 - 16, top + 4, 32, 9); window.WATown.text(bg, g.label, lx + w / 2, top + 8.5, '#d9a93a');
          bg.globalAlpha = 1; return;
        }
        if (g.theme === 'city') { bg.fillStyle = '#1a1a22'; bg.fillRect(lx - 4, top, w + 8, 16); bg.fillStyle = '#16304a'; bg.fillRect(lx - 2, top + 2, w + 4, 12); bg.fillStyle = Math.floor(now / 400) % 2 ? '#5fc8ff' : '#3fa0e0'; bg.fillRect(lx - 2, top + 13, w + 4, 1); }
        else if (g.theme === 'marsh') { bg.fillStyle = '#1f1a18'; bg.fillRect(lx - 4, top, w + 8, 16); bg.fillStyle = '#3a3028'; bg.fillRect(lx - 2, top + 2, w + 4, 12); bg.fillStyle = 'rgba(150,160,140,.8)'; for (let ix = lx; ix < rx; ix += 6) bg.fillRect(ix, top + 16, 1, 4 + (ix % 4)); }
        else if (g.theme === 'frost') { bg.fillStyle = '#2f4f6a'; bg.fillRect(lx - 4, top, w + 8, 16); bg.fillStyle = '#4f86ad'; bg.fillRect(lx - 2, top + 2, w + 4, 12); bg.fillStyle = '#f4f8ff'; bg.fillRect(lx - 4, top - 2, w + 8, 3); for (let ix = lx; ix < rx; ix += 7) { bg.fillStyle = 'rgba(220,240,255,.9)'; bg.fillRect(ix, top + 16, 1, 3 + (ix % 3)); } }
        else if (ember) { bg.fillStyle = '#1a1416'; bg.fillRect(lx - 4, top, w + 8, 16); bg.fillStyle = '#3a2e30'; bg.fillRect(lx - 2, top + 2, w + 4, 12); bg.fillStyle = '#ff7a2a'; bg.fillRect(lx - 2, top + 13, w + 4, 1); }
        else { bg.fillStyle = '#6b4f34'; bg.fillRect(lx - 4, top, w + 8, 15); bg.fillStyle = '#2f6fb0'; bg.fillRect(lx, top + 2, w, 11); bg.fillStyle = '#f4ead0'; bg.fillRect(lx, top + 12, w, 1);
          bg.strokeStyle = '#d9c79a'; bg.lineWidth = 1; bg.beginPath(); bg.moveTo(lx - 4, top + 15); bg.quadraticCurveTo(lx + w / 2, top + 24, rx + 4, top + 15); bg.stroke();
          for (let i = 0; i < 5; i++) { const fx = lx + (w * (i + 0.5)) / 5, fy = top + 16 + Math.sin((i + 0.5) / 5 * Math.PI) * 7; bg.fillStyle = ['#e0393b', '#ffd34d', '#2f9e5a', '#f4ead0', '#3a6fd1'][i]; bg.beginPath(); bg.moveTo(fx - 2, fy); bg.lineTo(fx + 2, fy); bg.lineTo(fx, fy + 4); bg.fill(); } }
        window.WATown.text(bg, g.label, lx + w / 2, top + 6, ember ? '#ffd27a' : '#ffffff');
        if (g.theme === 'frost') { /* the label above reads white on blue ice */ }
        if (g.sub) { const sw = g.sub.length * 4 + 6; bg.fillStyle = ember ? '#1a1416' : '#6b4f34'; bg.fillRect(lx + w / 2 - sw / 2, top - 8, sw, 9); window.WATown.text(bg, g.sub, lx + w / 2, top - 3.5, ember ? '#ffb347' : '#ffe9a8'); }
        for (const [gx, gy] of g.glow) for (let i = 0; i < 4; i++) {
          const k = ((now / 1400) + i / 4) % 1, sx = gx * T - ox + 2 + ((i * 5 + gx * 3) % 12), sy = gy * T - oy + 14 - k * 22;
          bg.globalAlpha = (1 - k) * 0.7; bg.fillStyle = ember ? '#ffb347' : g.theme === 'frost' ? '#ffffff' : '#bfe9ff'; bg.fillRect(Math.round(sx), Math.round(sy), 2, 3);
        }
        bg.globalAlpha = 1;
      });
    }
    // The cable car (release 20e): the cable from station to station over the pylons' tops; the gondola docked at a
    // station's platform; riding, the gondola with the trainer (and whoever rides along) in it.
    if (m.cable) over.push(() => {
      const pts = [m.cable.a, ...m.cable.pylons, m.cable.b].map(([cx, cy], i, all) => [cx * T + 8 - ox, cy * T + 16 - oy - (i === 0 || i === all.length - 1 ? 30 : 34)]);
      for (const off of [0, 3]) { bg.strokeStyle = off ? '#5a6270' : '#3a404c'; bg.lineWidth = 1; bg.beginPath(); pts.forEach(([px0, py0], i) => { if (!i) bg.moveTo(px0, py0 + off); else { const [qx, qy] = pts[i - 1]; bg.quadraticCurveTo((qx + px0) / 2, (qy + py0) / 2 + 6 + off, px0, py0 + off); } }); bg.stroke(); }
    });
    // Release 40 (the owner: "cable car in snow region should also be seen moving without players riding it"): two empty
    // gondolas always going to and fro along the cable, one each way, waiting a moment at each end.
    if (m.cable && !(CABLE && CABLE.phase === 'ride')) {
      const pts = [m.cable.a, ...m.cable.pylons, m.cable.b].map(([cx, cy], i, all) => [cx * T + 8, cy * T + 16 - (i === 0 || i === all.length - 1 ? 30 : 34)]);
      const len = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); len.push(d); tot += d; }
      const at = (u) => { let d = u * tot; for (let i = 0; i < len.length; i++) { if (d <= len[i]) { const f = d / len[i], [ax, ay] = pts[i], [bx, by] = pts[i + 1]; return [ax + (bx - ax) * f, ay + (by - ay) * f + Math.sin(f * Math.PI) * 6]; } d -= len[i]; } return pts[pts.length - 1]; };
      const period = Math.max(30000, tot * 90);
      for (const off of [0, 0.5]) {
        const ph = ((now / period) + off) % 1, u = ph < 0.45 ? ph / 0.45 : ph < 0.5 ? 1 : ph < 0.95 ? 1 - (ph - 0.5) / 0.45 : 0;
        if (u <= 0.02 || u >= 0.98) continue;   // waiting at a station: drawn there by its dock
        const [gx, gy] = at(u);
        things.push({ y: 1e7 + gy, draw: () => drawGondola(gx - ox, gy - oy + 14, null, now, true) });
      }
    }
    if (m.dock) things.push({ y: m.dock[1] * T + 14, draw: () => drawGondola(m.dock[0] * T + 8 - ox, m.dock[1] * T + 4 - oy, CABLE && CABLE.phase === 'wait' ? CABLE : null, now) });
    if (CABLE && CABLE.phase === 'ride' && m.cable) things.push({ y: 1e8, draw: () => drawGondola(P.px + 8 - ox, P.py + 16 - oy - CABLE.lift, CABLE, now, true) });
    if (m.lrt) over.push(() => lrtDraw(m, ox, oy, now));
    if (m.lrtStations) lrtStations(m, ox, oy, things);   // release 44: the stations on the pillars' line
    if (m.hill) hillDraw(m, ox, oy, now);              // release 46: C1's terraced hillside (on the ground, under all)
    if (m.compound) compoundDraw(m, ox, oy, things);    // release 48: the plant's walled compound
    if (m.terrace) terraceDraw(m, ox, oy, things);   // release 45: the raised north half
    if (m.city) cityBridges(m, ox, oy, things, x0, y0, x1, y1);   // release 46: the park bridges' depth
    if (m.bigFountain) bigFountain(m, ox, oy, things, now);         // release 46: the park's great fountain
    if (m.brick) pierDraw(m, ox, oy, things, now, x0, y0, x1, y1);  // release 46: the pier's edges, its containers, the ship
    if (m.decor && window.WAArt) for (const d of m.decor) {   // release 46: approved pictures placed on the map (cacti, rocks, lamps...)
      const dx = d.x * 16 - ox, dy = d.y * 16 - oy; if (dx < -80 || dx > view.bw + 80 || dy < -10 || dy > view.bh + 120) continue;
      things.push({ y: d.y * 16 + 15, draw: () => window.WAArt.sprite(d.key, bg, dx + 8, dy + 15, d.s || 1) });
    }
    if (m.city) billboards(m, ox, oy, things, now);   // release 45: the city's big screens
    if (m.strollers) for (const st of m.strollers) {   // release 48: people strolling to and fro on the promenade, the beachfront and the beach
      if (!st.path) { st.path = []; for (let i = 0; i < st.pts.length - 1; i++) { const [ax, ay] = st.pts[i], [bx2, by2] = st.pts[i + 1], n = Math.max(Math.abs(bx2 - ax), Math.abs(by2 - ay)); for (let k = 0; k < n; k++) st.path.push([ax + Math.sign(bx2 - ax) * k, ay + Math.sign(by2 - ay) * k]); } st.path.push(st.pts[st.pts.length - 1]); st.back = [...st.path].reverse(); }
      const L = st.path.length - 1; if (L < 1) continue;
      const t = (((now + st.off) / 1000) * st.speed) % (2 * L + 4), going = t < L + 2, u = Math.max(0, Math.min(1, ((going ? t : t - L - 2) - 1) / L)), path = going ? st.path : st.back;
      const f = u * L, i = Math.min(L - 1, Math.floor(f)), gy = path[i][1] + (path[i + 1][1] - path[i][1]) * (f - i), gx = path[i][0] + (path[i + 1][0] - path[i][0]) * (f - i);
      if (gx * T - ox < -30 || gx * T - ox > view.bw + 30 || gy * T - oy < -30 || gy * T - oy > view.bh + 30) continue;
      things.push({ y: gy * T + 12, draw: () => lrtWalker(m, path, u, st.look, now, ox, oy) });
    }
    if (m.scramble) scrambleDraw(m, ox, oy, things, now);   // release 46: the Shibuya-style crossing
    if (m.lrtRoom) { over.push(() => lrtRoomDraw(m, ox, oy, now)); things.push({ y: 1e6, draw: () => lrtPassengers(m, ox, oy, now) }); }   // release 44: the train inside a station (46: its passengers)
    if (m.id === 'lrt_train' && LRT_DEST) over.push(() => {   // the sign over the aisle: the stop the trainer chose
      const x = 140 - ox, y = 2.5 - oy; bg.fillStyle = '#16181c'; bg.fillRect(x, y, 90, 9.5);
      bg.fillStyle = '#f2c12e'; bg.font = 'bold 6px Arial, sans-serif'; bg.textAlign = 'center'; bg.textBaseline = 'middle'; bg.fillText(`NEXT: ${LRT_DEST.name.toUpperCase()} STATION`, x + 45, y + 5); bg.textAlign = 'left'; bg.textBaseline = 'alphabetic';
    });
    // The keep's chandeliers (release 19k): gold rings of candles hanging over the halls, a warm glow below.
    if (m.chandeliers) over.push(() => {
      for (const [cx0, cy0] of m.chandeliers) {
        const cx = cx0 * T + 8 - ox, cy = cy0 * T - 10 - oy;
        if (cx < -60 || cy < -60 || cx > view.bw + 60 || cy > view.bh + 60) continue;
        const gl = bg.createRadialGradient(cx, cy + 26, 4, cx, cy + 26, 46); gl.addColorStop(0, 'rgba(255,200,110,.16)'); gl.addColorStop(1, 'rgba(255,200,110,0)');
        bg.fillStyle = gl; bg.fillRect(cx - 46, cy - 20, 92, 92);
        bg.fillStyle = '#6b5a2a'; bg.fillRect(cx, cy - 14, 1, 10);
        bg.strokeStyle = '#d9a93a'; bg.lineWidth = 2; bg.beginPath(); bg.ellipse(cx, cy, 11, 3.5, 0, 0, Math.PI * 2); bg.stroke();
        for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * 11), y = Math.round(cy + Math.sin(a) * 3.5); bg.fillStyle = '#f2efe8'; bg.fillRect(x - 1, y - 4, 2, 4); bg.fillStyle = Math.sin(now / 120 + i * 1.7) > 0 ? '#ffd27a' : '#ffb347'; bg.fillRect(x - 1, y - 6, 2, 2); }
      }
    });
    // Release 23i: reflections. Someone standing at the water's edge shows upside down in it, rippling a little.
    if (mode !== 'title' && !m.dark) {
      const wet = (x, y) => m.t[y] && (m.t[y][x] === 'W' || m.t[y][x] === '5');
      const mirror = (img, sx, sy, dx, dy, ty) => things.push({ y: ty, draw: () => {
        bg.save(); bg.beginPath(); bg.rect(dx - 2, dy + 14, 20, 18); bg.clip();
        bg.globalAlpha = 0.32; bg.translate(Math.round(dx + Math.sin(now / 380 + dx) * 0.8), dy + 28); bg.scale(1, -1);
        bg.drawImage(img, sx, sy, 16, 14, 0, 0, 16, 14);
        bg.restore();
      } });
      if (S && S.look && !RIDE && !CABLE && wet(P.x, P.y + 1)) { const row = Math.max(0, ['down', 'up', 'left', 'right'].indexOf(P.dir)); mirror(sheet(P.look), P.frame * 16, row * 20, P.px - ox, P.py - oy, P.py + 15.4); }
      for (const n of m.npcs) {
        if (n.hidden || n.mon || n.sit || !n.look || !wet(n.x, n.y + 1)) continue;
        const dx = n.x * T - ox, dy = n.y * T - oy;
        if (dx < -T || dy < -2 * T || dx > view.bw || dy > view.bh) continue;
        const row = Math.max(0, ['down', 'up', 'left', 'right'].indexOf(n.dir || 'down'));
        mirror(sheet(n.look), 0, row * 20, dx, dy, n.y * T + 15.4);
      }
    }
    if (mode !== 'title' && S && S.look) {
      const row = ['down', 'up', 'left', 'right'].indexOf(P.dir);
      const dx = P.px - ox, dy = P.py - oy;
      if (CABLE) { /* in the gondola (release 20e) */ } else things.push({ y: RIDE && RIDE.kind === 'fly' ? 1e7 + P.py : P.py + 15.5, draw: () => {
        if (RIDE && MONS && RIDE.kind === 'fly') {
          // Release 20b: flying on the Buddy's back. It rises on take-off and settles on landing; it banks into turns.
          const up = Math.min(1, (now - (RIDE.at || 0)) / 700), down = RIDE.landing ? Math.max(0, 1 - (now - RIDE.landing) / 650) : 1;
          const alt = 30 * Math.min(up, down), bob = Math.sin((now + 7) / 240) * 2; // (its own bob: the same as the mount's)
          // Release 28e (the owner: "character riding it looks cut"): the whole trainer, sitting astride its back (hips on
          // its back, legs down its sides, holding on), wherever its back is for its size and the way it faces: coming
          // towards us, its head and shoulders are in front of the trainer; going sideways, the trainer sits behind its
          // neck; going away, on its back in front of us.
          const H = Math.max(36, Math.min(MONS.size(RIDE.dex), window.WAMons.MAX)) * indiv(RIDE);
          const side = P.dir === 'left' ? 1 : P.dir === 'right' ? -1 : 0;
          const hip = dy + 16 - alt - bob - H * (P.dir === 'down' ? 0.62 : P.dir === 'up' ? 0.52 : 0.56), sitF = window.WAPeople ? window.WAPeople.SIT : 0;
          const rider = () => person(bg, P.look, sitF * 16, row * 20, 16, 20, dx + side * H * 0.12, hip - 14.4, 16, 20);
          if (P.dir === 'down') rider();
          MONS.draw(bg, RIDE.dex, RIDE.shiny, dx, dy, { motion: 'soar', far: indiv(RIDE), moving: P.moving, dir: P.dir, flip: P.dir === 'right', back: P.dir === 'up', seed: 7, alt, body: P, minSize: 36, prio: 100 }, now);
          if (P.dir !== 'down') rider();
          return;
        }
        if (RIDE && MONS) {
          MONS.draw(bg, RIDE.dex, RIDE.shiny, dx, dy, { motion: RIDE.kind === 'surf' ? 'swim' : '', far: indiv(RIDE), ride: true, moving: P.moving, dir: P.dir, flip: P.dir === 'right', back: P.dir === 'up', seed: 7, alt: 12, body: P, prio: 100 }, now); // carrying the trainer: low
          person(bg, P.look, 0, row * 20, 16, 20, dx, dy - 15 + (Math.floor(now / 400) % 2), 16, 20);
          return;
        }
        person(bg, P.look, P.frame * 16, row * 20, 16, 20, dx, dy - 6, 16, 20, true);
        // Standing in tall grass: the grass covers the feet.
        const under = m.t[P.y][P.x];
        const look = m.desert && DESERT[under] && !(m.green && m.green.has(P.y * m.w + P.x)) ? DESERT[under] : m.celestial && CELESTIAL[under] ? CELESTIAL[under] : m.snowy && SNOWY[under] ? SNOWY[under] : m.marsh && MARSH[under] ? MARSH[under] : under; // in the region's own grass (release 26b)
        if (!P.moving && (under === 'T' || under === 'R')) bg.drawImage(tile(look, (P.x * 7 + P.y * 13) % 8, anim), 0, 10, 16, 6, dx, dy + 10, 16, 6);
      } });
    }
    // Pokémon training on the mats.
    if (m.spots && S && S.daycare) S.daycare.filter((tr) => (tr.site || '') === (m.trainSite || '')).forEach((tr, i) => { const at = m.spots[i]; if (!at) return; const im = monIcon(tr.mon.dex, tr.mon.shiny); const bob = Math.floor(now / 300 + i) % 2; things.push({ y: at[1] * T + 15, draw: () => { if (!(MONS && MONS.draw(bg, tr.mon.dex, tr.mon.shiny, at[0] * T - ox, at[1] * T - oy, { seed: i * 997, cap: ROOM_CAP, flip: i % 2 === 1 }, now))) drawIcon(im, at[0] * T - ox, at[1] * T - oy - bob, tr.mon.shiny, now); } }); });
    // The rifts (release 23h).
    if (mode !== 'title') for (const { r, at } of riftsHere(m)) { const x = at[0] * T - ox, y = at[1] * T - oy; if (x > -T * 2 && y > -T * 2 && x < view.bw + T && y < view.bh + T) things.push({ y: at[1] * T + 1, draw: () => drawRift(x, y, r.kind, now, r.used) }); }
    // The outbreak's marker: its Pokémon in a bubble over the place.
    const obAt = mode !== 'title' && outbreakSpot(m);
    if (obAt) {
      const im = monIcon(S.outbreak.dex, false), x = obAt[0] * T - ox, y = obAt[1] * T - oy - 14 + (Math.floor(now / 400) % 2);
      things.push({ y: 1e8, draw: () => {
        bg.globalAlpha = 0.9; bg.fillStyle = '#16131c'; bg.beginPath(); bg.arc(x + 8, y + 2, 11, 0, 7); bg.fill(); bg.fillStyle = '#ffd166'; bg.beginPath(); bg.arc(x + 8, y + 2, 9.5, 0, 7); bg.fill(); bg.globalAlpha = 1;
        if (im.complete && im.naturalWidth) bg.drawImage(im, x + 8 - 10, y + 2 - 9, 20, 15);
        bg.fillStyle = '#16131c'; bg.fillRect(x + 6, y + 12, 4, 3);
      } });
    }
    // The Buddy, one step behind.
    const bud = buddyMon();
    if (bud && mode !== 'title' && B.map === P.map && !RIDE && !CABLE) {
      const bx = B.px - ox, by = B.py - oy;
      things.push({ y: MONS && MONS.aloft(bud.dex, { cap: map().indoor ? ROOM_CAP : 0 }) ? 1e7 + B.py : B.py + 15, draw: () => drawBuddy(bud, bx, by, now) }); // high flyers pass over roofs
      if (now < budEmoteUntil) things.push({ y: 1e9, draw: () => {
        bg.fillStyle = '#16131c'; bg.fillRect(bx + 2, by - 21, 12, 10); bg.fillStyle = '#ffffff'; bg.fillRect(bx + 3, by - 20, 10, 8); bg.fillStyle = '#e33'; bg.fillRect(bx + 7, by - 19, 2, 4); bg.fillRect(bx + 7, by - 14, 2, 1);
        const s = Math.floor(now / 120) % 3; bg.fillStyle = '#fff6b0'; bg.fillRect(bx - 2 + s * 3, by + 4 - s, 2, 2); bg.fillRect(bx + 14 - s * 2, by + 1 + s, 2, 2); bg.fillRect(bx + 6, by + 14 - s, 1, 1);
      } });
    }
    // Other trainers in the game right now, with their Buddies.
    const tags = [], bubbles = [];
    if (mode !== 'title' && m.houses && HOUSES) for (const hs of m.houses) {
      const info = HOUSES.houses.find((x) => x.id === hs.id); if (!info) continue;
      const x = hs.mailbox[0] * T + 8 - ox, y = hs.mailbox[1] * T - 2 - oy;
      if (x < -60 || y < -30 || x > view.bw + 60 || y > view.bh + 30) continue;
      tags.push([x, y, info.owner ? `${info.owner.name}'s House` : `House ${hs.id} · For Sale`]);
    }
    if (mode !== 'title') for (const o of others.values()) {
      const dx = o.px - ox, dy = o.py - oy;
      if (dx < -32 || dy < -48 || dx > view.bw + 32 || dy > view.bh + 32) continue;
      const row = Math.max(0, ['down', 'up', 'left', 'right'].indexOf(o.dir));
      things.push({ y: o.py + 15.4, draw: () => { person(bg, o.look, o.frame * 16, row * 20, 16, 20, dx, dy - 6, 16, 20, true); if (o.busy) drawDots(dx, dy, now); } });
      if (o.buddy) { const st = o.bud; things.push({ y: st.py + 15, draw: () => drawBuddy(o.buddy, st.px - ox, st.py - oy, now, st) }); }
      tags.push([dx + 8, dy - (o.busy ? 15 : 7), o.name]);
      if (o.emote && performance.now() - o.emoteAt < EMOTE_MS) bubbles.push([dx + 8, dy - (o.busy ? 15 : 7) - 12, o.emote, o.emoteAt]);
    }
    if (mode !== 'title' && myEmote && performance.now() - myEmote.at < EMOTE_MS) bubbles.push([P.px + 8 - ox, P.py - 8 - oy, myEmote.key, myEmote.at]);
    // A wild Pokémon waiting to be battled.
    if (spot && spot.map === P.map) { const im = monIcon(spot.dex, spot.shiny); const bob = Math.floor(now / 220) % 2; const sx = spot.x * T - ox, sy = spot.y * T - oy; things.push({ y: spot.y * T + 15.6, draw: () => { drawRing(sx, sy, spot.color, now); if (spot.max) maxGlow(sx, sy, now); if (!(MONS && MONS.draw(bg, spot.dex, spot.shiny, sx, sy, spot.max ? { seed: spot.seed + spot.x * 31 + spot.y, far: 1.4 * spot.far, cap: 80, traits: spot.traits, max: true, prio: 90 } : { seed: spot.seed + spot.x * 31 + spot.y, far: spot.far, traits: spot.traits, prio: 90 }, now))) drawIcon(im, sx, sy - bob, spot.shiny, now); drawBang(sx, sy - (MONS ? Math.max(0, MONS.top(spot.dex) - 18) : 0), now); } }); }
    drawBreakables(m, ox, oy, things, now);
    // Release 43: the ground just beyond the screen (four squares round it) made ready in up to three milliseconds a
    // frame, nearest first, so walking on never waits for a new row of squares
    if (mode === 'world' && window.WAArt && window.WAArt.warm && !m.backdrop && !m.hall) {
      const until = performance.now() + 3, WARM = window.WAArt.warm;
      ring: for (let r = 0; r <= 4; r++) {   // (r 0: the screen itself, water's frames not yet made)
        const ax = x0 - r, bx = x1 + r, ay = y0 - r, by = y1 + r;
        for (let y = ay; y <= by; y++) {
          if (y < 0 || y >= m.h) continue;
          const step = r === 0 || y === ay || y === by ? 1 : bx - ax;
          for (let x = ax; x <= bx; x += step) {
            if (x < 0 || x >= m.w) continue;
            const c = m.t[y][x]; if (skyOn && (c === '_' || c === ';')) continue;
            if (!WARM(m, x, y, groundOf(m, x, y), groundOf, until)) break ring;
          }
        }
      }
    }
    things.sort((a, b) => a.y - b.y).forEach((t) => t.draw());
    over.forEach((f) => f());
    if (!m.indoor && !m.dark) window.WATown.overlay(bg, m, ox, oy, now, view.bw, view.bh, { monIcon: (d) => monIcon(d) });
    // Night, and the cave's darkness around the trainer.
    if (m.dark) {
      const lx = P.px + 8 - ox, ly = P.py + 4 - oy;
      const grd = bg.createRadialGradient(lx, ly, 26, lx, ly, 120);
      const deep = m.area(P.x, P.y) === 'depths';
      grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, deep ? 'rgba(40,6,0,.82)' : 'rgba(0,0,0,.8)');
      bg.fillStyle = grd; bg.fillRect(0, 0, view.bw, view.bh);
    } else if (!m.indoor && nightNow()) {
      // The owner (21 Nov 2026): no fog over everything; the dark and the fog only at the edges, clearing as the
      // trainer moves.
      fogLevel += ((P.moving ? 0.12 : 0.55) - fogLevel) * Math.min(1, 0.04 * (now - (fogAt || now)) / 16); fogAt = now;
      const cx = P.px + 8 - ox, cy = P.py + 4 - oy, R0 = Math.min(view.bw, view.bh) * 0.36, R1 = Math.hypot(view.bw, view.bh) * 0.62;
      const vg = bg.createRadialGradient(cx, cy, R0, cx, cy, R1);
      vg.addColorStop(0, 'rgba(10,14,46,0)'); vg.addColorStop(0.45, 'rgba(10,14,46,.5)'); vg.addColorStop(1, 'rgba(6,8,28,.9)');
      bg.fillStyle = vg; bg.fillRect(0, 0, view.bw, view.bh);
      for (let i = 0; i < 9; i++) {
        const side = i % 4, k = (now / 9000 + i * 0.37) % 1;
        const fx = side === 0 ? -20 + Math.sin(now / 3000 + i) * 14 : side === 1 ? view.bw + 20 - Math.sin(now / 3200 + i) * 14 : k * view.bw;
        const fy = side < 2 ? k * view.bh : side === 2 ? -16 + Math.sin(now / 2800 + i) * 10 : view.bh + 16 - Math.sin(now / 3100 + i) * 10;
        const fr = 60 + (i % 3) * 18;
        const fg = bg.createRadialGradient(fx, fy, 4, fx, fy, fr);
        fg.addColorStop(0, `rgba(190,205,235,${(0.22 * fogLevel).toFixed(3)})`); fg.addColorStop(1, 'rgba(190,205,235,0)');
        bg.fillStyle = fg; bg.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
      }
      for (const [lx, ly, col, rad] of window.WATown.lights(m)) { const x = lx - ox, y = ly - oy; if (x < -60 || y < -60 || x > view.bw + 60 || y > view.bh + 60) continue; const gl = bg.createRadialGradient(x, y, 1, x, y, rad); gl.addColorStop(0, `rgba(${col},.55)`); gl.addColorStop(1, `rgba(${col},0)`); bg.fillStyle = gl; bg.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
      for (const b of m.buildings) { const x = b.x * T - ox + b.w * 8, y = (b.y + b.h) * T - oy - 8; const gl = bg.createRadialGradient(x, y, 2, x, y, 40); gl.addColorStop(0, 'rgba(255,220,140,.35)'); gl.addColorStop(1, 'rgba(255,220,140,0)'); bg.fillStyle = gl; bg.fillRect(x - 40, y - 40, 80, 80); }
    }
    out.setTransform(1, 0, 0, 1, 0, 0);
    if (tags.length) nameTags(tags);
    if (bubbles.length) emoteBubbles(bubbles); // release 24b
  }
  // Names over other trainers, in a real font on top of the pixels.
  function nameTags(tags) {
    const k = view.k, d = view.dpr, fs = Math.round(11 * d), hh = Math.round(16 * d);
    out.font = `700 ${fs}px system-ui, -apple-system, 'Segoe UI', sans-serif`; out.textAlign = 'center'; out.textBaseline = 'middle';
    for (const [x, y, name] of tags) {
      const tx = (x - view.fx) * k, ty = (y - view.fy) * k - hh / 2 - 2 * d, w = out.measureText(name).width + 12 * d;
      out.fillStyle = 'rgba(12,14,24,.62)';
      out.beginPath(); if (out.roundRect) out.roundRect(tx - w / 2, ty - hh / 2, w, hh, hh / 2); else out.rect(tx - w / 2, ty - hh / 2, w, hh); out.fill();
      out.fillStyle = '#ffffff'; out.fillText(name, tx, ty + d / 2);
    }
  }
  // A trainer in a battle or a menu: three dots over their head.
  function drawDots(x, y, now) {
    bg.fillStyle = '#16131c'; bg.fillRect(x + 1, y - 15, 14, 7); bg.fillStyle = '#ffffff'; bg.fillRect(x + 2, y - 14, 12, 5);
    const k = Math.floor(now / 350) % 4;
    bg.fillStyle = '#3a3550'; for (let i = 0; i < 3; i++) if (i < k) bg.fillRect(x + 4 + i * 3, y - 12, 2, 2);
  }

  // ---------------------------------------------------------------- input
  const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => {
    if (e.target.closest && e.target.closest('input, select, textarea')) return;
    const d = KEYS[e.code];
    if (d) { e.preventDefault(); if (!held.has(d)) heldSince = performance.now(); held.add(d); pathQueue = []; return; }
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') P.run = true;
    if (e.code === 'Escape' && mode === 'dialog-ask') { const c = askBox && [...askBox.querySelectorAll('button')].pop(); if (c) c.click(); return; }
    if (e.code === 'Space' || e.code === 'Enter') { if (mode === 'world') { e.preventDefault(); interact(); } else if (advanceHook) { e.preventDefault(); advanceHook(); } }
    if (e.code === 'Escape' || e.code === 'KeyM') { if (mode === 'world') openMenu(); else if (mode === 'menu' && closeMenuHook) closeMenuHook(); }
  });
  addEventListener('keyup', (e) => { const d = KEYS[e.code]; if (d) held.delete(d); if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') P.run = false; });
  addEventListener('blur', () => { held.clear(); P.run = false; });
  let advanceHook = null, closeMenuHook = null;

  // The pad (the owner, 21 Nov 2026: "Even though i tap on up arrow the character goes down"). The whole pad is one
  // touch area: the direction is where the finger is from the pad's middle, it follows the finger as it slides, and a
  // touch between the arrows no longer falls through to the map (which walked the trainer to the tapped spot, often below).
  const PAD = $('#waPad'), DPAD = PAD.querySelector('.wa-dpad');
  let padDir = null, padId = null;
  const padSet = (d) => {
    if (d === padDir) return;
    if (padDir) held.delete(padDir);
    padDir = d;
    DPAD.querySelectorAll('[data-dir]').forEach((b) => b.classList.toggle('on', b.dataset.dir === d));
    if (d) { held.add(d); heldSince = performance.now(); }
  };
  const padAt = (e) => {
    const r = DPAD.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.12) return padDir; // the very middle: keep going the same way
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  };
  DPAD.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    PAD.classList.add('touch'); pathQueue = []; pendingTalk = null; held.clear(); padDir = null;
    padId = e.pointerId; try { DPAD.setPointerCapture(e.pointerId); } catch (_) { /* fine without */ }
    padSet(padAt(e));
  });
  DPAD.addEventListener('pointermove', (e) => { if (e.pointerId === padId) padSet(padAt(e)); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) DPAD.addEventListener(ev, (e) => { if (e.pointerId === padId) { padId = null; padSet(null); } });
  // Nothing on the pad's side of the screen reaches the map.
  PAD.querySelector('.wa-ab').addEventListener('pointerdown', (e) => e.stopPropagation());
  const A = $('#waA'), RUN = $('#waRun');
  A.addEventListener('pointerdown', (e) => { e.preventDefault(); A.classList.add('on'); if (mode === 'world') interact(); else if (advanceHook) advanceHook(); });
  A.addEventListener('pointerup', () => A.classList.remove('on'));
  RUN.addEventListener('pointerdown', (e) => { e.preventDefault(); P.run = true; RUN.classList.add('on'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) RUN.addEventListener(ev, () => { P.run = false; RUN.classList.remove('on'); });
  if (matchMedia('(pointer: coarse)').matches) PAD.classList.add('touch');

  // Tap the world: walk there, and talk to whoever (or whatever) is tapped.
  CAN.addEventListener('pointerdown', (e) => {
    if (mode !== 'world') return;
    const r = CAN.getBoundingClientRect();
    const gx = (e.clientX - r.left) / view.S + camX, gy = (e.clientY - r.top) / view.S + camY;
    const tx = Math.floor(gx / 16), ty = Math.floor((gy + 4) / 16);
    const m = map();
    // A tap on another trainer: ask them when close, else walk up to them first.
    const who = [...others.values()].find((o) => o.x === tx && (o.y === ty || o.y === ty + 1));
    if (who) {
      if (Math.abs(who.x - P.x) + Math.abs(who.y - P.y) <= 2) { askMenu(who); return; }
      const r = findPath(m, [P.x, P.y], [who.x, who.y], true);
      if (r) { pathQueue = r.dirs; pendingTalk = [who.x, who.y]; }
      return;
    }
    const target = m.npcs.find((n) => !n.bg && n.x === tx && (n.y === ty || n.y === ty + 1)) || m.signs.find((s) => s.x === tx && s.y === ty) || m.buildings.find((b) => b.door[0] === tx && b.door[1] === ty && { x: tx, y: ty });
    const goal = target ? [target.x ?? tx, target.y ?? ty] : [tx, ty];
    const route = findPath(m, [P.x, P.y], goal, !!target);
    if (!route) return;
    pathQueue = route.dirs;
    if (target) pendingTalk = goal;
    if (!pathQueue.length && target) { P.dir = route.face || P.dir; interact(); }
  });
  let pendingTalk = null;
  function findPath(m, from, to, adjacent) {
    const key = (x, y) => `${x},${y}`;
    const prev = new Map([[key(...from), null]]); const q = [from];
    const goalOk = (x, y) => (adjacent ? Math.abs(x - to[0]) + Math.abs(y - to[1]) === 1 : x === to[0] && y === to[1]);
    if (adjacent && goalOk(...from)) return { dirs: [], face: faceTo(from, to) };
    let end = null;
    while (q.length && prev.size < 2500) {
      const [x, y] = q.shift();
      if (goalOk(x, y)) { end = [x, y]; break; }
      for (const [d, [dx, dy]] of Object.entries(DIRS)) {
        const nx = x + dx, ny = y + dy, k = key(nx, ny);
        if (prev.has(k) || !canWalk(m, nx, ny) || (m.edgeBlock && m.edgeBlock.has(`${x},${y}|${nx},${ny}`))) continue;
        prev.set(k, [x, y, d]); q.push([nx, ny]);
      }
    }
    if (!end) return null;
    const dirs = []; let cur = end;
    while (true) { const p = prev.get(key(...cur)); if (!p) break; dirs.unshift(p[2]); cur = [p[0], p[1]]; }
    if (dirs.length > 60) return null;
    return { dirs, face: adjacent ? faceTo(end, to) : null };
  }
  const faceTo = (a, b) => (b[0] > a[0] ? 'right' : b[0] < a[0] ? 'left' : b[1] > a[1] ? 'down' : 'up');
  setInterval(() => {
    if (mode === 'world' && pendingTalk && !pathQueue.length && !P.moving) {
      const t = pendingTalk; pendingTalk = null;
      if (Math.abs(t[0] - P.x) + Math.abs(t[1] - P.y) === 1) { P.dir = faceTo([P.x, P.y], t); interact(); }
    }
  }, 60);

  function interactAt() {
    if (RIDE && RIDE.kind === 'fly') { if (!P.moving && !RIDE.landing) land(); return true; }
    if (P.moving) return true;
    if (spot) { engageFlow(); return true; }
    const m = map();
    const [dx, dy] = DIRS[P.dir];
    const fx = P.x + dx, fy = P.y + dy;
    // Another trainer in front: Battle or Trade.
    const facing = [...others.values()].find((o) => o.x === fx && o.y === fy);
    if (facing) { askMenu(facing); return true; }
    // Across a counter: the person behind it.
    const over = m.t[fy] && m.t[fy][fx] === 'n' ? m.npcs.find((n) => n.x === fx + dx && n.y === fy + dy && !n.bg) : null;
    if (over) { talk(over); return true; }
    const brk = breakAt(m, fx, fy);
    if (brk) { breakFlow(brk); return true; }
    if (m.npcs.some((n) => n.x === fx && n.y === fy && n.bg)) return false; // street people go about their day
    const house = (m.houses || []).find((hh) => hh.mailbox[0] === fx && hh.mailbox[1] === fy);
    if (house) { housePanel(house.id); return true; }
    const npc = m.npcs.find((n) => n.x === fx && n.y === fy);
    if (npc) { npc.face = { up: 'down', down: 'up', left: 'right', right: 'left' }[P.dir]; npc.faceAt = performance.now(); talk(npc); return true; }
    // A guard or a trainer holding the way in front (release 16h): they answer too.
    const holder = gateShut(m, fx, fy);
    if (holder) { talk(holder); return true; }
    // Release 44: at the platform's edge, facing the track: aboard while the doors are open, else wait for it
    if (m.lrtRoom && fx >= 20) { const st2 = lrtRoomState(m); if (st2.here && st2.open) lrtAsk(m); else toast(st2.here ? 'Wait for the doors to open.' : `The next train is due in ${Math.max(1, Math.ceil(st2.wait))} seconds. Stand behind the yellow line.`, 2600); return true; }
    const sign = m.signs.find((s) => s.x === fx && s.y === fy);
    if (sign && sign.lrt) { lrtAsk(m); return true; }   // release 40: up to the platform
    if (sign && sign.lore) { storyRead(sign); return true; } // release 23e
    if (sign && sign.secret) { secretStory(sign); return true; }
    if (sign && sign.mirror != null) { mirrorTouch(sign); return true; }
    if (sign) { say([sign.text], { who: 'Sign' }); return true; }
    const b = m.buildings.find((bb) => bb.door[0] === fx && bb.door[1] === fy) || m.buildings.find((bb) => bb.door[0] === P.x && bb.door[1] === P.y);
    if (b) {
      if (b.kind === 'center') talk(m.npcs.find((n) => n.id === 'joy'));
      else if (b.kind === 'mart') talk(m.npcs.find((n) => n.id === 'clerk'));
      else if (b.kind === 'lab') talk(m.npcs.find((n) => n.id === 'oak'));
      else if (b.kind === 'training' || b.kind === 'trainmodern') say([b.kind === 'trainmodern' ? 'The Voltaris Training Center. Faster training, for more coins. Walk in through the door!' : 'The Pokémon Training Center. Walk in through the door!'], { who: b.name });
      else if (b.house) houseDoor(b.house);
      else if (b.closed) say([`The ${b.name} opens soon. Come back later!`], { who: b.name });   // release 39: the new gyms and arenas of Regions 7 and 8
      else if (TOWN_LINES[b.kind]) say([TOWN_LINES[b.kind]], { who: b.name });
      else say(['Home sweet home. Your bed is made and the TV is on.'], { who: b.name });
      return true;
    }
    // Nothing in front, but a trainer close by (two steps or less): ask them.
    const close = [...others.values()].map((o) => [o, Math.abs(o.x - P.x) + Math.abs(o.y - P.y)]).filter(([, d]) => d <= 2).sort((a, b) => a[1] - b[1])[0];
    if (close) { askMenu(close[0]); return true; }
    return false;
  }

  // Release 36b (the owner: "A button replace A with a better icon. Also it now holds the emoji options. So when it's
  // not near an npc to talk to it will automatically be an emoji option"): A does what is in front; with nothing there it
  // opens the emotes. Its icon says which (a speech bubble or a smile), looked at a few times a second, never per frame.
  function interact() { if (interactAt() === false) openEmotes(); }
  function aHas() {
    if (RIDE && RIDE.kind === 'fly') return true;
    if (spot) return true;
    const m = map(); if (!m) return false;
    const [dx, dy] = DIRS[P.dir] || [0, 1], fx = P.x + dx, fy = P.y + dy;
    if ([...others.values()].some((o) => o.x === fx && o.y === fy)) return true;
    if (m.t[fy] && m.t[fy][fx] === 'n' && m.npcs.some((n) => n.x === fx + dx && n.y === fy + dy && !n.bg)) return true;
    if (breakAt(m, fx, fy)) return true;
    if (m.npcs.some((n) => n.x === fx && n.y === fy && n.bg)) return false;
    if ((m.houses || []).some((hh) => hh.mailbox[0] === fx && hh.mailbox[1] === fy)) return true;
    if (m.npcs.some((n) => n.x === fx && n.y === fy)) return true;
    if (gateShut(m, fx, fy)) return true;
    if (m.signs.some((sg) => sg.x === fx && sg.y === fy)) return true;
    if (m.buildings.some((bb) => (bb.door[0] === fx && bb.door[1] === fy) || (bb.door[0] === P.x && bb.door[1] === P.y))) return true;
    return [...others.values()].some((o) => Math.abs(o.x - P.x) + Math.abs(o.y - P.y) <= 2);
  }
  let aState = null, aAt = 0;
  function aRefresh(now) {
    if (now - aAt < 200) return;
    aAt = now;
    const k = mode === 'world' && !P.moving ? aHas() : aState;
    if (k === aState) return;
    aState = k;
    A.classList.toggle('emote', !k); A.setAttribute('aria-label', k ? 'Interact' : 'Emotes');
  }

  async function talk(npc) {
    if (!npc) return;
    if (npc.story === 'oathkeeper') { await oathTalk(npc); return; } // release 23j
    if (npc.story) { await storyTalk(npc); return; } // release 23e
    if (npc.trainer) { await trainerTalk(npc); return; }
    if (npc.song) { await songPuzzle(npc); return; }
    if (npc.gateKind) {
      const open = !npcBlocks(npc);
      const opened = npc.opened || { night: 'The stars are out. The path up the hill is open: go on up!', tide: 'Low tide! The sandbar is out. Hurry across before the sea comes back.', flag: 'The door of glass stands open now. Go on through.' }[npc.gateKind];
      await say([open ? opened : npc.lines[0]], { who: (LOOKS[npc.look] || {}).name, look: npc.look });
      return;
    }
    const L = npc.mon ? { name: npc.name } : LOOKS[npc.look];
    if (npc.gate) {
      const open = (S ? S.level : 1) >= npc.unlock || !!(S && S.pass);
      await say(open ? [S.pass && S.level < npc.unlock ? 'You have a pass for every region. Go on through!' : `You're Trainer Level ${S.level}? Then you're ready. Go on through!`] : [npc.lines[0], `You're Trainer Level ${S ? S.level : 1} now. Win battles and catch Pokémon to level up.`], { who: L.name, look: npc.look });
      return;
    }
    if (npc.cable) { await cableFlow(); return; } // release 20e
    npc.turn = ((npc.turn || 0) + 1);
    const line = npc.lines[(npc.turn - 1) % npc.lines.length];
    // Release 30b (the owner: "when healing from pokecenter remove the selection window its always for all pokemon no
    // need to pick. it just happens very quickly with some light aura animation color medicine green after healing"):
    // talking to her heals the whole team at once (healing is free, release 28a), with a soft green glow.
    if (npc.action === 'heal') { await joyHeal(L.name); return; }
    if (npc.id === 'oak') {
      const pick = await say([line], { who: L.name, look: npc.look, choices: ['Transfer Pokémon', 'Not Now'] });
      if (pick === 0) oakPanel();
      return;
    }
    if (npc.action === 'shop') { await say([line], { who: L.name, look: npc.look }); openMenu('shop'); return; }
    if (npc.action === 'training') { await say([line], { who: L.name, look: npc.look }); openTraining(npc.site || ''); return; }
    if (npc.action === 'tools') { await say([line], { who: L.name, look: npc.look }); openMenu('toolshop'); return; }
    // Release 19e: the arenas' people.
    if (npc.action === 'cup') { await cupFlow(npc); return; }
    if (npc.action === 'grand') { await grandFlow(npc); return; }
    if (npc.action === 'board') { await boardFlow(npc); return; }
    if (npc.action === 'apshop') { await say([line], { who: L.name, look: npc.look }); openMenu('apshop'); return; }
    // Release 19d: a gym's guide, who also hands out the tools its things to break need.
    if (npc.action === 'gymguide') {
      const pick = await say(npc.lines, { who: 'Gym Guide', look: npc.look, choices: ['Take Some Tools', 'Not Now'] });
      if (pick === 0) { try { const j = await api('gym_kit', { gym: npc.gym }); for (const e of j.events || []) if (e.text) await say([e.text], { who: 'Gym Guide', look: npc.look }); } catch (e) { toast(e.message); } }
      return;
    }
    // Release 19g: people notice the trainer (tired Pokémon, an outbreak, their region's Mark, today's cup...) and the
    // elders and keepers know the world's story (static/wild-lore.js).
    if (!npc.mon && window.WALore) {
      const said = window.WALore.speak(npc, S, { map: P.map, night: nightNow(), buddy: (S.party.concat(S.storage || []).find((p) => p.id === S.buddy) || {}).name, tools: S.party.some((p) => (p.gear || []).length) }, line);
      const age = S && S.oath && S.oath.age && (D.ages || []).find((a) => a.key === S.oath.age);
      if (age && npc.turn % 3 === 1) said.lines = [...said.lines, age.remarks[(npc.turn + (npc.x || 0)) % age.remarks.length]]; // release 23j
      if (said.topics.length) {
        const pick = await say(said.lines, { who: L.name, look: npc.look, choices: ['Ask About Something', 'Goodbye'] });
        if (pick === 0) {
          const tp = await say(['What would you like to know?'], { who: L.name, look: npc.look, choices: [...said.topics.map((t) => t.name), 'Never Mind'] });
          const t = said.topics[tp];
          if (t) await say(t.lines, { who: L.name, look: npc.look });
        }
        return;
      }
      await say(said.lines, { who: L.name, look: npc.look });
      return;
    }
    await say([line], { who: L.name, look: npc.mon ? null : npc.look });
  }
  function flashScreen() { const f = h('div', { class: 'wb-flash' }); LAYER.append(f); setTimeout(() => f.remove(), 400); }

  // ---------------------------------------------------------------- things to break (release 19c)
  // The owner, 23 Nov 2026: "destructibles, with tools that can be used like an attack of a pokemon, an actual tool that
  // can be bought from the market". Brambles, cracked boulders, ice blocks and driftwood crates (src/wild/field.rs says
  // where): a Pokémon on the team with a fitting attack breaks one, or a tool from the Pokémart does.
  const breakArt = new Map();
  function breakSprite(kind) {
    if (breakArt.has(kind)) return breakArt.get(kind);
    const c = document.createElement('canvas'); c.width = 16; c.height = 18;
    const g = c.getContext('2d'); const px = (x, y, col, w = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, w, hh); };
    px(2, 15, 'rgba(0,0,0,.28)', 12, 2);
    if (kind === 'bramble') {
      g.fillStyle = '#244a22'; g.beginPath(); g.ellipse(8, 10, 7, 6, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#346b2e'; g.beginPath(); g.ellipse(7, 8, 5, 4, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1a3317'; g.lineWidth = 1; for (const [a, b, c2, d] of [[2, 12, 13, 5], [3, 6, 14, 12], [5, 15, 11, 3]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(c2, d); g.stroke(); }
      for (const [x, y] of [[3, 8], [12, 7], [6, 13], [10, 12], [8, 4], [13, 11]]) px(x, y, '#d8e0a8');
      px(9, 9, '#c0392b'); px(5, 10, '#c0392b');
    } else if (kind === 'boulder') {
      g.fillStyle = '#5f646e'; g.beginPath(); g.ellipse(8, 10, 7, 6.5, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8a909b'; g.beginPath(); g.ellipse(7, 8, 5, 4, -0.3, 0, Math.PI * 2); g.fill();
      px(5, 5, '#b4bac4', 3, 1); px(4, 6, '#b4bac4', 1, 2);
      g.strokeStyle = '#2c3038'; g.lineWidth = 1; g.beginPath(); g.moveTo(8, 4); g.lineTo(9, 8); g.lineTo(7, 11); g.lineTo(9, 15); g.moveTo(9, 8); g.lineTo(12, 10); g.stroke();
    } else if (kind === 'ice') {
      px(2, 3, '#3f8fbf', 12, 13); px(3, 4, '#9fd8f0', 10, 11); px(4, 5, '#c8ecfa', 3, 6); px(9, 9, '#e8f8ff', 2, 2); px(3, 4, '#ffffff', 10, 1);
      px(11, 6, '#6fbfe0', 1, 7);
    } else {
      px(2, 4, '#5a3a22', 12, 12); px(3, 5, '#8a5d38', 10, 10); for (const y of [7, 10, 13]) px(3, y, '#6b4424', 10, 1);
      px(3, 5, '#b07c45', 10, 1); g.strokeStyle = '#5a3a22'; g.beginPath(); g.moveTo(3, 5); g.lineTo(13, 15); g.stroke(); px(12, 5, '#4a4f5e', 1, 1); px(4, 14, '#4a4f5e', 1, 1);
    }
    breakArt.set(kind, c); return c;
  }
  const breakKind = (k) => (((D && D.breakables) || {}).kinds || []).find((x) => x.key === k) || { name: 'It', tool: '', types: [] };
  function breakAt(m, x, y) {
    const list = ((D && D.breakables) || {}).list || []; const gone = new Set((S && S.broken) || []);
    return list.find((b) => b.map === m.id && b.x === x && b.y === y && !gone.has(b.id));
  }
  const breakFx = [];
  function drawBreakables(m, ox, oy, things, now) {
    const list = ((D && D.breakables) || {}).list || []; if (!list.length) return;
    const gone = new Set((S && S.broken) || []);
    for (const b of list) {
      if (b.map !== m.id || gone.has(b.id)) continue;
      const sx = b.x * 16 - ox, sy = b.y * 16 - oy;
      if (sx < -16 || sy < -18 || sx > view.bw + 16 || sy > view.bh + 16) continue;
      things.push({ y: b.y * 16 + 14, draw: () => bg.drawImage(breakSprite(b.kind), sx, sy - 2) });
    }
    for (let i = breakFx.length - 1; i >= 0; i--) {
      const f = breakFx[i], age = (now - f.t) / 650; if (age >= 1) { breakFx.splice(i, 1); continue; }
      const cx = f.x * 16 - ox + 8, cy = f.y * 16 - oy + 8;
      things.push({ y: f.y * 16 + 20, draw: () => {
        bg.save(); bg.globalAlpha = 1 - age;
        bg.strokeStyle = f.c; bg.lineWidth = 2; bg.beginPath(); bg.arc(cx, cy, 4 + age * 16, 0, Math.PI * 2); bg.stroke();
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + f.spin, r = 3 + age * 18; bg.fillStyle = k % 2 ? f.c : f.shard; bg.fillRect(Math.round(cx + Math.cos(a) * r) - 1, Math.round(cy + Math.sin(a) * r) - 1, 3, 3); }
        bg.restore();
      } });
    }
  }
  const listWords = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} or ${a[a.length - 1]}`);
  async function breakFlow(b) {
    const k = breakKind(b.kind);
    const fit = (p) => { if (p.hp <= 0) return null; const ms = (p.moves || []).filter((mm) => mm.power > 0 && k.types.includes(mm.type)).sort((x, y) => y.power - x.power); return ms[0] || null; };
    const opts = [];
    for (const p of S.party) { const mm = fit(p); if (mm) opts.push({ label: `${p.call || p.name}: ${mm.name}`, body: { mon: p.id }, type: mm.type }); }
    const uses = (S.items || {})[k.tool] || 0;
    // Release 31c (the owner: "breakables should be breakable with the proper tools for it and should be breakable by
    // pressing A. if the trainer doesnt have the tool, there should be a tip about it"): pressing A breaks it at once,
    // with its tool if you carry one, else with a Pokémon on your team that knows a fitting move; with neither, a tip
    // says which tool breaks it and where it is sold.
    if (uses) opts.unshift({ label: itemName(k.tool), body: { tool: k.tool }, type: k.types[0] });
    if (!opts.length) {
      toast(`Tip: a ${itemName(k.tool)} breaks this ${k.name}. The Pokémart sells them. A Pokémon that knows a ${listWords(k.types.map(title))} move can break it too.`, 5200);
      return;
    }
    const o = opts[0];
    await withBusy(async () => {
      await savePos();
      const j = await api('break', Object.assign({ id: b.id }, o.body));
      breakFx.push({ x: b.x, y: b.y, t: performance.now(), c: TYPE_C[o.type] || '#f2c94c', shard: b.kind === 'ice' ? '#e8f8ff' : b.kind === 'boulder' ? '#8a909b' : b.kind === 'crate' ? '#b07c45' : '#346b2e', spin: Math.random() });
      snd.ui('pop');
      mapPops((j.events || []).map((e) => ({ text: e.t === 'break' ? e.text.split('!')[0] + '!' : shortLine(e), t: e.t })));
    });
  }

  // ---------------------------------------------------------------- the Grand Tournament (release 19f)
  // For trainers with all three Hearth Marks: enter a team of three for the week, then four rounds against the other
  // entrants' teams (played by the game) and the Concord's champions, all at your own level. The server decides
  // everything (src/wild/grand.rs); the Concord Herald in every arena runs it here.
  function pickThree() {
    return new Promise((resolve) => {
      mode = 'dialog'; held.clear(); pathQueue = [];
      const chosen = [];
      const done = (v) => { box.remove(); mode = 'world'; resolve(v); };
      const enter = h('button', { type: 'button', class: 'wa-btn', disabled: true, onclick: () => done(chosen.slice()) }, 'Enter These Three');
      const list = h('div', { class: 'pv-grid' }, S.party.map((p) => {
        const b = h('button', { type: 'button', class: 'pv-mon', 'aria-pressed': 'false', onclick: () => {
          const i = chosen.indexOf(p.id); if (i >= 0) chosen.splice(i, 1); else if (chosen.length < 3) chosen.push(p.id);
          list.querySelectorAll('.pv-mon').forEach((x, k) => { const on = chosen.includes(S.party[k].id); x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
          enter.disabled = chosen.length !== 3;
        } }, h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '' }), h('b', null, p.call || p.name, gsym(p)), h('small', null, `Lv. ${p.level}`));
        return b;
      }));
      const box = h('div', { class: 'wa-ask wg-pick', role: 'dialog', 'aria-label': 'Choose Three' }, h('b', null, 'Choose Three For The Grand Tournament'), list, h('div', { class: 'wa-ask-row' }, enter, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => done(null) }, 'Cancel')));
      LAYER.append(box);
    });
  }
  async function grandFlow(npc) {
    const who = 'Concord Herald', G = S.grand || {};
    if ((G.marks || 0) < (G.need || 3)) {
      await say(['Long ago the champions of the three Hearths met once a year in the Concord Games. When one trainer carries all three Hearth Marks, the Concord calls them to the Grand Tournament.', `Root, Forge and Tide. You carry ${G.marks || 0} of them. Come back with all three!`], { who, look: npc.look });
      return;
    }
    let B = { entrants: 0, results: [], rounds: G.rounds || [] };
    try { B = await (await fetch(`${API}/grand`, { credentials: 'same-origin' })).json(); } catch (_) { /* shown as none */ }
    const R = G.rounds || B.rounds;
    const status = !G.entered ? 'Your team isn\u2019t entered this week.' : G.won >= 4 ? 'You\u2019re this week\u2019s Grand Champion!' : G.out ? `Your team got through ${G.won} round${G.won === 1 ? '' : 's'} this week. A new tournament starts next week.` : `Next for you: the ${R[G.won]}.`;
    const choices = [];
    if (!G.entered || (!G.won && !G.out)) choices.push(G.entered ? 'Change My Team' : 'Enter My Team');
    if (G.entered && !G.out && G.won < 4) choices.push(`Battle In The ${R[G.won]}`);
    choices.push('See The Standings', 'Not Now');
    const pick = await say([`The Grand Tournament: ${B.entrants} trainer${B.entrants === 1 ? '' : 's'} entered this week. You meet the other entrants\u2019 teams, and every Pokémon fights at your own level.`, status], { who, look: npc.look, choices });
    const c = choices[pick];
    if (!c || c === 'Not Now') return;
    if (c === 'See The Standings') {
      const rows = (B.results || []).slice(0, 10).map((r, i) => `${i + 1}. ${r.name}: ${r.won >= 4 ? 'Grand Champion' : r.done ? `out in the ${R[r.won]}` : `through ${r.won} round${r.won === 1 ? '' : 's'}`}.`);
      await say(rows.length ? ['This week\u2019s standings:', ...rows] : ['Nobody has battled yet this week. Be the first!'], { who, look: npc.look });
      return;
    }
    if (/Team$/.test(c)) {
      const ids = await pickThree(); if (!ids) return;
      try { const j = await api('grand_register', { mons: ids }); for (const e of j.events || []) if (e.text) await say([e.text], { who, look: npc.look }); } catch (e) { toast(e.message); }
      return;
    }
    const mon = await pickMon(`The ${R[G.won]}`, 'Choose who goes first.');
    if (!mon) return;
    mode = 'busy';
    let j;
    try { j = await api('grand_battle', { mon }); } catch (e) { toast(e.message); mode = 'world'; return; }
    await battle(j.events || []);
  }

  // ---------------------------------------------------------------- the battle arenas (release 19e)
  // The Daily Cup (three rounds against today's field, one run a day), the champions' board, the AP Exchange. The Ladder's
  // challengers are trainers like the gyms' (trainerTalk). The server decides everything (src/wild/arena.rs).
  const arenaOf = (id) => (((S && S.arena) || {}).arenas || []).find((a) => a.id === id);
  async function cupFlow(npc) {
    const A = arenaOf(npc.arena); if (!A) return;
    const c = A.cup, rounds = ['Quarterfinal', 'Semifinal', 'Final'];
    if (c.out) { await say(['You\u2019re out of today\u2019s cup. A new field comes in tomorrow. Train up!'], { who: 'Cup Steward', look: npc.look }); return; }
    if (c.won >= 3) { await say(['You\u2019re today\u2019s champion here! Your name is on the board. Come back tomorrow for a new cup.'], { who: 'Cup Steward', look: npc.look }); return; }
    const foe = c.field[c.won];
    const intro = c.won ? [`You\u2019re through to the ${rounds[c.won]}! Your Pokémon aren\u2019t healed between rounds, so use items if you need them.`] : npc.lines;
    const pick = await say([...intro, `${rounds[c.won]}: ${foe.name}, with ${foe.team.map((k) => sp(k).name).join(', ')}. Their team is as strong as yours.`], { who: 'Cup Steward', look: npc.look, choices: [`Battle In The ${rounds[c.won]}`, 'Not Now'] });
    if (pick !== 0) return;
    const mon = await pickMon(`Battle ${foe.name}`, 'Choose who goes first.');
    if (!mon) return;
    mode = 'busy';
    let j;
    try { j = await api('cup_battle', { arena: npc.arena, mon }); } catch (e) { toast(e.message); mode = 'world'; return; }
    await battle(j.events || []);
  }
  async function boardFlow(npc) {
    let list = [];
    try { const r = await fetch(`${API}/arena?arena=${encodeURIComponent(npc.arena)}`, { credentials: 'same-origin' }); const j = await r.json(); list = j.champions || []; } catch (_) { /* shown as none */ }
    const A = arenaOf(npc.arena);
    const lines = list.length ? [`Today\u2019s Daily Cup champions at the ${A ? A.name : 'arena'}:`, ...list.slice(0, 10).map((x, i) => `${i + 1}. ${x.name}, with ${x.team.map((k) => (sp(k) || { name: k }).name).join(', ')}.`)] : [`No champions yet today at the ${A ? A.name : 'arena'}. Be the first!`];
    await say(lines, { who: 'Champions\u2019 Board', look: npc.look });
  }
  let apTier = 3;
  function apShopTab(body, _, show) {
    const T = D.tools || { kinds: [], tiers: [] }, AR = (S && S.arena) || { ap: 0, prices: [300, 800, 2000] };
    body.append(h('p', { class: 'wd-count' }, `You have ${(AR.ap || 0).toLocaleString()} Arena Points. Win them on the Ladder and in the Daily Cup.`),
      h('div', { class: 'wa-chips', role: 'group', 'aria-label': 'Tier' }, [3, 4, 5].map((i) => h('button', { type: 'button', class: 'wa-chip', 'aria-pressed': String(apTier === i), onclick: () => { apTier = i; show('apshop'); } }, tierName(T.tiers[i])))));
    const price = AR.prices[apTier - 3];
    body.append(h('div', { class: 'wt-list' }, T.kinds.map((k) => {
      const key = `${k.key}@${T.tiers[apTier]}`, t = toolInfo(key); if (!t) return null;
      return h('div', { class: 'wt-row wt-shoprow' }, toolIcon(key), h('div', null, h('b', null, t.name), h('small', null, t.text), (S.tools || {})[key] ? h('small', { class: 'wt-own' }, `You Have ${S.tools[key]}`) : null),
        h('button', { type: 'button', class: 'wa-btn sm', disabled: (AR.ap || 0) < price, onclick: () => toolAct('ap_buy', { key }, () => show('apshop')) }, `${price.toLocaleString()} AP`));
    })));
  }

  // ---------------------------------------------------------------- Poké Tools (release 19b)
  // The owner, 23 Nov 2026: "poke tools that can uplift a pokemon it can have different tiers and such. max of 3 can be
  // equipped to a pokemon, this can be bought from a Poke Tool shop building". The server decides everything
  // (src/wild/tools.rs); here they are shown, bought, uplifted, worn and taken off.
  function toolInfo(key) {
    const T = D.tools || { kinds: [], tiers: [] };
    const [k, t] = String(key).split('@');
    const kind = T.kinds.find((x) => x.key === k), ti = T.tiers.indexOf(t);
    if (!kind || ti < 0) return null;
    return { key, kind, tier: t, ti, name: `${tierName(t)} ${kind.name}`, text: kind.texts[ti] };
  }
  // Release 31c (the owner: "poke tools should also have images"): a drawn picture for every tool, framed in its tier's
  // colour: the Vital Core a heart crystal, the Power Band a wristband, the Guard Plate a shield, the Focus Lens a lens,
  // the Calm Charm a pendant, the Swift Anklet a winged anklet, the Keen Scope a sight, the Mend Moss a tuft of moss,
  // the Ward Charm a talisman, the Lucky Bell a bell; each Emblem a badge in its type's colour with its type's sign.
  const TYPE_GLYPH = {
    normal: '<circle cx="24" cy="24" r="7" fill="#fff"/>',
    fire: '<path d="M24 12c4 6 9 9 9 16a9 9 0 0 1-18 0c0-4 2-6 4-8 0 4 2 5 3 5-1-5 0-9 2-13z" fill="#fff"/>',
    water: '<path d="M24 11c5 8 9 12 9 18a9 9 0 0 1-18 0c0-6 4-10 9-18z" fill="#fff"/>',
    grass: '<path d="M14 33c0-12 9-20 21-20 0 12-8 21-21 20zm2-2l14-14" fill="#fff" stroke="#fff" stroke-width="1"/><path d="M16 31l13-13" stroke="rgba(0,0,0,.35)" stroke-width="1.6"/>',
    electric: '<path d="M27 10l-12 16h8l-3 12 13-17h-8z" fill="#fff"/>',
    ice: '<g stroke="#fff" stroke-width="2.6" stroke-linecap="round"><path d="M24 12v24M13.6 18l20.8 12M13.6 30l20.8-12"/></g>',
    fighting: '<rect x="15" y="16" width="18" height="13" rx="5" fill="#fff"/><rect x="17" y="27" width="12" height="8" rx="3" fill="#fff"/>',
    poison: '<circle cx="24" cy="27" r="8" fill="#fff"/><circle cx="19" cy="16" r="3" fill="#fff"/><circle cx="29" cy="14" r="2.2" fill="#fff"/>',
    ground: '<path d="M10 33l9-14 6 8 4-5 9 11z" fill="#fff"/>',
    flying: '<path d="M10 28c6-8 14-12 28-14-4 6-10 12-18 14 4 0 8 0 10 1-8 4-15 3-20-1z" fill="#fff"/>',
    psychic: '<path d="M10 24c6-9 22-9 28 0-6 9-22 9-28 0z" fill="#fff"/><circle cx="24" cy="24" r="4.5" fill="rgba(0,0,0,.45)"/>',
    bug: '<ellipse cx="24" cy="26" rx="7" ry="9" fill="#fff"/><g stroke="#fff" stroke-width="2"><path d="M17 22l-5-3M17 27h-6M17 31l-5 3M31 22l5-3M31 27h6M31 31l5 3M21 17l-3-5M27 17l3-5"/></g>',
    rock: '<path d="M14 30l4-14 11-3 7 9-3 11-12 2z" fill="#fff"/>',
    ghost: '<path d="M15 35V23a9 9 0 0 1 18 0v12l-3-3-3 3-3-3-3 3-3-3z" fill="#fff"/><circle cx="21" cy="23" r="1.8" fill="rgba(0,0,0,.5)"/><circle cx="27" cy="23" r="1.8" fill="rgba(0,0,0,.5)"/>',
    dragon: '<path d="M12 34c4-10 10-18 22-22-3 5-4 9-3 13 2-2 4-3 7-3-4 7-12 12-26 12z" fill="#fff"/>',
    dark: '<path d="M28 12a12 12 0 1 0 8 20 10 10 0 1 1-8-20z" fill="#fff"/>',
    steel: '<path d="M24 12l10 6v12l-10 6-10-6V18z" fill="#fff"/><circle cx="24" cy="24" r="4" fill="rgba(0,0,0,.4)"/>',
    fairy: '<path d="M24 11l3.4 8.6 9.1.6-7 5.9 2.3 8.9L24 30l-7.8 5 2.3-8.9-7-5.9 9.1-.6z" fill="#fff"/>',
  };
  const TOOL_ART = {
    vital_core: '<path d="M24 38L11 24a7.5 7.5 0 0 1 13-8 7.5 7.5 0 0 1 13 8z" fill="#ff4f6a"/><path d="M24 34l-9-10a5 5 0 0 1 7-6" fill="none" stroke="#ffd0d8" stroke-width="2.2" stroke-linecap="round"/><path d="M24 16l4 8-4 10-4-10z" fill="rgba(255,255,255,.35)"/>',
    power_band: '<rect x="9" y="17" width="30" height="14" rx="5" fill="#e8463a"/><rect x="9" y="21" width="30" height="3" fill="#ffb347"/><rect x="9" y="26" width="30" height="2" fill="#8c1f17"/><circle cx="24" cy="24" r="4.5" fill="#ffd24a" stroke="#8c1f17" stroke-width="1.2"/>',
    guard_plate: '<path d="M24 9l13 5v9c0 8-6 14-13 17-7-3-13-9-13-17v-9z" fill="#4a8df0"/><path d="M24 13l9 3.5v6.5c0 6-4 10.5-9 13z" fill="#9cc6ff"/><path d="M24 9v31" stroke="#1f4f9e" stroke-width="1.4"/>',
    focus_lens: '<circle cx="21" cy="21" r="10" fill="#b58cff" stroke="#e8dcff" stroke-width="3"/><path d="M15 17a7 7 0 0 1 7-4" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M28.5 28.5l9 9" stroke="#6b4aa8" stroke-width="5" stroke-linecap="round"/>',
    calm_charm: '<path d="M12 12c6 7 18 7 24 0" fill="none" stroke="#d8c79a" stroke-width="2"/><path d="M24 18c6 7 8 11 8 15a8 8 0 0 1-16 0c0-4 2-8 8-15z" fill="#38c9b8"/><circle cx="21" cy="31" r="2.4" fill="#d9fff8"/>',
    swift_anklet: '<ellipse cx="21" cy="28" rx="11" ry="6" fill="none" stroke="#ffd24a" stroke-width="4"/><path d="M30 25c3-8 7-11 12-12-2 4-3 6-6 8 2 0 4 0 5 1-4 3-7 4-11 3z" fill="#fff6c8"/><circle cx="12" cy="28" r="2" fill="#fff"/>',
    keen_scope: '<circle cx="24" cy="24" r="12" fill="#2b3550" stroke="#9fb4d8" stroke-width="2.5"/><circle cx="24" cy="24" r="6" fill="none" stroke="#ff4f5e" stroke-width="2"/><path d="M24 10v8M24 30v8M10 24h8M30 24h8" stroke="#ff4f5e" stroke-width="2"/>',
    mend_moss: '<path d="M10 34c2-6 6-9 10-9 1-5 5-8 9-7 4 0 7 3 8 7 2 1 3 4 3 9z" fill="#4caf50"/><path d="M14 34c1-4 4-6 7-6M26 34c0-4 2-7 6-8" stroke="#a5e39a" stroke-width="2" fill="none"/><path d="M22 18c0-4 3-6 6-6 0 4-3 6-6 6z" fill="#7bd96e"/>',
    ward_charm: '<rect x="15" y="10" width="18" height="27" rx="3" fill="#fff4dc" stroke="#d1a94a" stroke-width="2"/><path d="M24 15l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L24 27.4 19 30.2l1.2-5.6-4.2-3.8 5.6-.6z" fill="#e2564a"/><path d="M19 34h10" stroke="#d1a94a" stroke-width="2"/>',
    lucky_bell: '<path d="M24 11c7 0 10 6 10 12v6l3 4H11l3-4v-6c0-6 3-12 10-12z" fill="#ffc83d" stroke="#b07d10" stroke-width="1.5"/><circle cx="24" cy="36" r="3" fill="#b07d10"/><path d="M18 18a7 7 0 0 1 5-4" stroke="#fff3c4" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M20 9h8l-4 3z" fill="#e2564a"/>',
  };
  function toolArt(t) {
    const k = t.kind.kind === 'emblem' ? null : TOOL_ART[t.kind.key];
    if (k) return `<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true">${k}</svg>`;
    const c = TYPE_C[t.kind.type] || '#888';
    return `<svg viewBox="0 0 48 48" width="100%" height="100%" aria-hidden="true"><path d="M24 5l16 9v20l-16 9-16-9V14z" fill="${c}" stroke="rgba(255,255,255,.75)" stroke-width="2"/><path d="M24 9l12.5 7v16L24 39l-12.5-7V16z" fill="rgba(0,0,0,.18)"/>${TYPE_GLYPH[t.kind.type] || ''}</svg>`;
  }
  function toolIcon(key, big) {
    const t = toolInfo(key); if (!t) return h('span');
    const ring = (RARITY[t.tier] || RARITY.common)[1];
    const el = h('span', { class: `wt-ico art ${big ? 'big' : ''}`, style: `--tf:#1a2033;--tr:${ring}`, 'aria-hidden': 'true' });
    el.innerHTML = toolArt(t);
    return el;
  }
  const ownedTools = () => Object.entries(S.tools || {}).filter(([, n]) => n > 0).sort((a, b) => (toolInfo(b[0]) || {}).ti - (toolInfo(a[0]) || {}).ti || a[0].localeCompare(b[0]));
  async function toolAct(op, body, back) { try { const j = await api(op, body); for (const e of j.events || []) if (e.text) toast(e.text, 2200); } catch (e) { toast(e.message, 3200); } back(); }
  // A Pokémon's tools: up to three, and the ones in the bag it could put on.
  function toolsCard(p, body, show) {
    const T = D.tools || { max: 3 };
    const worn = p.gear || [];
    const card = h('div', { class: 'wm-card wt-card' }, h('h3', null, `Poké Tools · ${worn.length} Of ${T.max}`));
    for (const k of worn) {
      const t = toolInfo(k); if (!t) continue;
      card.append(h('div', { class: 'wt-row' }, toolIcon(k), h('div', null, h('b', null, t.name), h('small', null, t.text)),
        p.away ? null : h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => toolAct('tool_unequip', { mon: p.id, key: k }, () => show('mon', p.id)) }, 'Take Off')));
    }
    if (!p.away && worn.length < T.max) {
      const kinds = new Set(worn.map((k) => k.split('@')[0]));
      const can = ownedTools().filter(([k]) => !kinds.has(k.split('@')[0]));
      if (!can.length) card.append(h('p', { class: 'ws-note' }, ownedTools().length ? 'The tools in your bag are kinds it already wears.' : 'No tools in your bag. The Poké Tool Shops sell them.'));
      else {
        const pick = h('div', { class: 'wt-pick', hidden: true }, can.map(([k, n]) => { const t = toolInfo(k); return h('button', { type: 'button', class: 'wt-row wt-choose', onclick: () => toolAct('tool_equip', { mon: p.id, key: k }, () => show('mon', p.id)) }, toolIcon(k), h('div', null, h('b', null, `${t.name} × ${n}`), h('small', null, t.text))); }));
        card.append(h('button', { type: 'button', class: 'wa-btn sm', onclick: (e) => { pick.hidden = !pick.hidden; e.currentTarget.textContent = pick.hidden ? 'Add A Tool' : 'Close'; } }, 'Add A Tool'), pick);
      }
    }
    return card;
  }
  // A tool in the bag: what it does, and who could wear it.
  function toolPage(body, key, show) {
    const t = toolInfo(key); if (!t) return show('bag');
    const n = (S.tools || {})[key] || 0, kind = key.split('@')[0];
    const mons = [...S.party, ...(S.storage || [])];
    const fits = (p) => (p.gear || []).length < ((D.tools || {}).max || 3) && !(p.gear || []).some((g) => g.split('@')[0] === kind);
    body.append(h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => show('bag') }, '‹ Bag')),
      h('div', { class: 'wm-card wi-page' }, toolIcon(key, true), h('h3', null, t.name), rarityChip(t.tier), h('p', { class: 'wi-have' }, `You Have ${n}`), h('p', null, t.text),
        h('p', { class: 'ws-note' }, 'A Pokémon wears up to three tools, never two of one kind.')));
    if (!n) return;
    const card = (p) => { const c = monCard(p, () => toolAct('tool_equip', { mon: p.id, key }, () => show('tool', key))); if (!fits(p)) { c.disabled = true; c.classList.add('no-use'); } return c; };
    body.append(h('h3', { class: 'wm-h3' }, 'Put It On'), h('div', { class: 'wm-list' }, S.party.map(card)),
      ...((S.storage || []).some(fits) ? [h('h3', { class: 'wm-h3' }, 'Storage'), h('div', { class: 'wm-list' }, S.storage.filter(fits).map(card))] : []));
  }
  // The shop counter: buy (Common to Rare) and uplift (three alike into one of the next tier).
  let toolShopView = 'buy', toolShopTier = 0;
  // Release 31c (the owner: "poke tools shop should be beside market place and poke tools shop buying needs to be better,
  // take inspo from marketplace for buying multiple items"): every Pokémart has a Poké Tools tab beside its Market, and
  // both there and in the tool shops a tool is bought several at a time, as at the Market.
  function martToolsTab(body, arg, show) { toolShopTab(body, arg, show, true); }
  function toolShopTab(body, _, show, atMart) {
    const T = D.tools || { shops: [], prices: [], uplift: [], tiers: [] };
    const shop = atMart ? { name: 'Poké Tools', kinds: (T.marts || {})[P.map] || T.every || [] } : T.shops.find((s) => s.map === P.map);
    if (atMart) toolShopView = 'buy';
    if (!shop) { body.append(h('p', { class: 'wm-empty' }, 'Poké Tools are sold at the Poké Tool Shops in Pinewood Village, Cinderpeak Town and Azureport City.')); return; }
    body.append(h('p', { class: 'wd-count' }, `You have ${(S.money || 0).toLocaleString()} coins.`),
      h('div', { class: 'wa-chips', role: 'group', 'aria-label': 'Show' }, (atMart ? [['buy', 'Buy']] : [['buy', 'Buy'], ['uplift', 'Uplift']]).map(([v, l]) => h('button', { type: 'button', class: 'wa-chip', 'aria-pressed': String(toolShopView === v), onclick: () => { toolShopView = v; show('toolshop'); } }, l))));
    if (atMart) toolShopView = 'buy'; // (uplifting is done at the tool shops)
    if (toolShopView === 'buy') {
      body.append(h('div', { class: 'wa-chips', role: 'group', 'aria-label': 'Tier' }, [0, 1, 2].map((i) => h('button', { type: 'button', class: 'wa-chip', 'aria-pressed': String(toolShopTier === i), onclick: () => { toolShopTier = i; show('toolshop'); } }, tierName(T.tiers[i])))));
      const locked = toolShopTier === 2 && (S.level || 1) < T.rare_level;
      if (locked) body.append(h('p', { class: 'ws-note' }, `Rare tools are sold from Trainer Level ${T.rare_level}.`));
      const price = T.prices[toolShopTier];
      body.append(h('div', { class: 'wt-list' }, shop.kinds.map((k) => {
        const key = `${k}@${T.tiers[toolShopTier]}`, t = toolInfo(key); if (!t) return null;
        let qty = 1;
        const n = h('span', null, '1');
        const buy = h('button', { type: 'button', class: 'wa-btn sm', disabled: locked || (S.money || 0) < price, onclick: () => toolAct('tool_buy', { key, qty, at: atMart ? 'mart' : '' }, () => show(atMart ? 'marttools' : 'toolshop')) }, `Buy · ${price.toLocaleString()}`);
        const setQ = (d) => { qty = Math.max(1, Math.min(20, qty + d)); n.textContent = qty; buy.textContent = `Buy · ${(price * qty).toLocaleString()}`; buy.disabled = locked || (S.money || 0) < price * qty; };
        return h('div', { class: 'wt-row wt-shoprow' }, toolIcon(key), h('div', null, h('b', null, t.name), h('small', null, t.text), h('small', { class: 'wt-own' }, `${price.toLocaleString()} coins each · You have ${(S.tools || {})[key] || 0}`)),
          h('div', { class: 'wt-buy' }, h('div', { class: 'wi-qty' }, h('button', { type: 'button', 'aria-label': 'One Fewer', onclick: () => setQ(-1) }, '−'), n, h('button', { type: 'button', 'aria-label': 'One More', onclick: () => setQ(1) }, '+')), buy));
      })));
    } else {
      const up = ownedTools().filter(([k, n]) => n >= 3 && (toolInfo(k) || {}).ti < 5);
      if (!up.length) { body.append(h('p', { class: 'wm-empty' }, 'Bring three tools of the same kind and tier (not being worn) and they become one of the next tier.')); return; }
      body.append(h('div', { class: 'wt-list' }, up.map(([k, n]) => {
        const t = toolInfo(k), next = `${k.split('@')[0]}@${T.tiers[t.ti + 1]}`, fee = T.uplift[t.ti];
        return h('div', { class: 'wt-row wt-shoprow' }, toolIcon(next), h('div', null, h('b', null, `3 × ${t.name} → ${toolInfo(next).name}`), h('small', null, toolInfo(next).text), h('small', { class: 'wt-own' }, `You Have ${n}`)),
          h('button', { type: 'button', class: 'wa-btn sm', disabled: (S.money || 0) < fee, onclick: () => toolAct('tool_uplift', { key: k }, () => show('toolshop')) }, `Uplift · ${fee.toLocaleString()}`));
      })));
    }
  }

  // ---------------------------------------------------------------- talking
  function say(lines, opts = {}) {
    return new Promise((resolve) => {
      const prevMode = mode; mode = 'dialog'; held.clear(); pathQueue = [];
      let i = 0, typing = null, full = '';
      const text = h('p', { class: 'wa-dialog-text' });
      const choices = h('div', { class: 'wa-dialog-choices' });
      const more = h('span', { class: 'wa-dialog-more', 'aria-hidden': 'true' }, '▼');
      const box = h('div', { class: 'wa-dialog', role: 'dialog', 'aria-live': 'polite' },
        opts.look ? portrait(opts.look, 3) : null,
        h('div', { class: 'wa-dialog-body' }, opts.who ? h('span', { class: 'wa-dialog-who' }, opts.who) : null, text, choices), more);
      LAYER.append(box);
      const done = (val) => { box.remove(); advanceHook = null; mode = prevMode === 'dialog' ? 'world' : prevMode; resolve(val); };
      const show = () => {
        full = lines[i]; text.textContent = ''; let k = 0;
        clearInterval(typing);
        typing = setInterval(() => { k += 2; text.textContent = full.slice(0, k); if (k >= full.length) { clearInterval(typing); typing = null; afterType(); } }, 22);
      };
      const afterType = () => {
        if (i === lines.length - 1 && opts.choices) {
          more.hidden = true;
          choices.replaceChildren(...opts.choices.map((c, n) => h('button', { type: 'button', class: n === 0 ? 'wa-btn sm' : 'wa-btn sm ghost', onclick: (e) => { e.stopPropagation(); done(n); } }, c)));
          choices.querySelector('button').focus();
        }
      };
      const advance = () => {
        if (typing) { clearInterval(typing); typing = null; text.textContent = full; afterType(); return; }
        if (i === lines.length - 1 && opts.choices) return;
        i++; if (i >= lines.length) done(-1); else show();
      };
      box.addEventListener('click', advance);
      advanceHook = advance;
      show();
    });
  }

  // ---------------------------------------------------------------- other trainers, live
  // The owner, 21 Nov 2026: "A trainer should be able to see all the trainers and their buddies currently in the
  // game." About once a second the game says where its trainer stands (and the tiles walked since) and hears who else
  // is on this map; each one then walks the same tiles here, a little faster when it has catching up to do.
  const others = new Map();
  let myTrail = [], hereBusy = false, online = 0;
  function placeOther(o, x, y, dir) {
    const m = map(); const [dx, dy] = DIRS[dir] || DIRS.down;
    const back = m.walk(x - dx, y - dy) ? [x - dx, y - dy] : [x, y];
    Object.assign(o, { x, y, px: x * 16, py: y * 16, from: [x, y], moving: false, frame: 0, t: 0, dir: dir || 'down' });
    o.bud = { x: back[0], y: back[1], px: back[0] * 16, py: back[1] * 16, from: back, moving: false, dir: dir || 'down' };
  }
  const dirTo = (fx, fy, tx, ty) => (tx > fx ? 'right' : tx < fx ? 'left' : ty > fy ? 'down' : 'up');
  function stepOther(o, x, y) {
    if (x === o.x && y === o.y) return;
    if (Math.abs(x - o.x) + Math.abs(y - o.y) > 1) { placeOther(o, x, y, o.dir); return; }
    const b = o.bud;
    b.from = [b.x, b.y]; b.moving = b.x !== o.x || b.y !== o.y; if (b.moving) b.dir = dirTo(b.x, b.y, o.x, o.y); b.x = o.x; b.y = o.y;
    o.dir = dirTo(o.x, o.y, x, y); o.from = [o.x, o.y]; o.x = x; o.y = y; o.t = 0; o.moving = true;
  }
  function moveOthers(dt) {
    for (const o of others.values()) {
      if (!o.moving && o.queue.length) { const [x, y] = o.queue.shift(); stepOther(o, x, y); }
      if (!o.moving) continue;
      o.t += dt * 4.2 * 16 / 1000 * Math.max(1, o.queue.length / 3);
      const k = Math.min(1, o.t / 16), b = o.bud;
      o.px = (o.from[0] + (o.x - o.from[0]) * k) * 16; o.py = (o.from[1] + (o.y - o.from[1]) * k) * 16;
      o.frame = walkFrame(((o.x + o.y) % 2 ? 0 : 0.5) + k * 0.5);
      if (b.moving) { b.px = (b.from[0] + (b.x - b.from[0]) * k) * 16; b.py = (b.from[1] + (b.y - b.from[1]) * k) * 16; }
      if (k >= 1) { o.moving = false; o.px = o.x * 16; o.py = o.y * 16; o.frame = 0; if (b.moving) { b.moving = false; b.px = b.x * 16; b.py = b.y * 16; } if (!o.queue.length && o.face) o.dir = o.face; }
    }
  }
  // ---------------------------------------------------------------- Pinewood's houses (release 10i)
  // The owner: each house has one owner; it starts Available and is bought with coins; up to 5 of the owner's Pokémon
  // stay there and roam the yard, where everyone can see them; only the owner manages them.
  let HOUSES = null, housesAt = -1e9;
  async function refreshHouses() {
    housesAt = performance.now();
    try {
      const r = await fetch(`${API}/houses`, { credentials: 'same-origin' }); if (!r.ok) return;
      HOUSES = await r.json(); yardsFromHouses();
    } catch (_) { /* next time */ }
  }
  function yardsFromHouses() {
    if (!HOUSES) return;
    // Pinewood's houses and Emberfall Village's (release 15b): each yard on its own map.
    const where = (id) => { for (const mp of Object.values(MAPS)) { const hs = (mp.houses || []).find((y) => y.id === id); if (hs) return [mp.id, hs.yard]; } return ['valley', []]; };
    life.setYards(HOUSES.houses.filter((x) => x.mons.length).map((x) => { const [map, yard] = where(x.id); return { house: x.id, map, yard, mons: x.mons }; }));
  }
  async function housePanel(id) {
    if (askBox || mode !== 'world') return;
    mode = 'dialog-ask'; held.clear(); pathQueue = [];
    await refreshHouses();
    const info = HOUSES && HOUSES.houses.find((x) => x.id === id);
    if (!info) { mode = 'world'; toast('No connection. Please try again.'); return; }
    const close = h('button', { type: 'button', class: 'wa-btn ghost', onclick: closeAsk }, 'Close');
    const box = h('div', { class: 'wa-ask house', role: 'dialog', 'aria-label': `House ${id}` });
    const act = async (body) => { try { const j = await api('house', body); HOUSES = j.list; yardsFromHouses(); updateHud(); toast(j.text, 3200); closeAsk(); housePanel(id); } catch (e) { toast(e.message, 3200); } };
    const mineIds = HOUSES.mine || [];
    if (!info.owner) {
      // One house in each region (release 17f).
      const ownedHere = mineIds.map((h) => HOUSES.houses.find((x) => x.id === h)).find((x) => x && x.region === info.region);
      const owns = ownedHere ? `the ${ownedHere.name} in ${ownedHere.region_name}. One house in each region` : '';
      // Release 20g: a house in this region needs so many Pokémon caught first.
      const need = info.catches || 0, caught = HOUSES.caught != null ? HOUSES.caught : (S.catches || 0), short = caught < need;
      box.append(h('b', null, `House ${id} · ${info.name}`), h('p', null, owns ? `You already own ${owns}.` : `For sale: ${info.price.toLocaleString()} coins. You have ${(S.money || 0).toLocaleString()}. ${short ? `To buy a house in ${info.region_name}, catch ${need} Pokémon first (you've caught ${caught}).` : `Your Pokémon can stay here (up to 5) and play in the yard.`}`),
        h('div', { class: 'wa-ask-row' }, owns ? null : h('button', { type: 'button', class: 'wa-btn', disabled: (S.money || 0) < info.price || short, onclick: () => act({ op: 'buy', house: id }) }, short ? `Catch ${need} First` : `Buy · ${info.price.toLocaleString()}`), close));
    } else if (info.mine) {
      // Only the Pokémon staying at this house (release 17f); one left before there were several stays at the first.
      const atHouse = (mon) => { const h = (S.home_house || {})[mon]; return mineIds.includes(h) ? h : Math.min(...mineIds); };
      const home = (S.home || []).filter((p) => atHouse(p.id) === id);
      const list = h('div', { class: 'hs-list' }, home.length ? home.map((p) => h('div', { class: 'hs-mon' }, h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '' }), h('div', null, h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark() : null), h('small', null, `Lv. ${p.level} · ${p.hp}/${p.max} HP${p.hp < p.max ? ' · Resting' : ''}`)), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => act({ op: 'take', mon: p.id }) }, 'Bring Back'))) : h('p', null, 'Nobody is staying here yet.'));
      const pickList = () => {
        const mine = [...S.party, ...(S.storage || [])].filter((p) => !p.away);
        box.replaceChildren(h('b', null, 'Who Stays At Your House?'), h('div', { class: 'hs-list' }, mine.map((p) => h('button', { type: 'button', class: 'hs-mon pick', onclick: () => act({ op: 'leave', mon: p.id, house: id }) }, h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '' }), h('div', null, h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark() : null), h('small', null, `Lv. ${p.level}${S.party.some((x) => x.id === p.id) ? ' · Team' : ' · Storage'}`))))), h('div', { class: 'wa-ask-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => { closeAsk(); housePanel(id); } }, 'Back')));
      };
      // Room for 5 more at Trainer Level 15 and 5 more at Level 30 (the owner, 22 Nov 2026), bought here.
      const room = HOUSES.room || { cap: 5, next: null }, cap = room.cap || 5, nx = room.next;
      const more = nx ? h('div', { class: 'hs-room' },
        h('button', { type: 'button', class: 'wa-btn ghost', disabled: (S.level || 0) < nx.level || (S.money || 0) < nx.price, onclick: () => act({ op: 'room' }) }, `Room For 5 More · ${nx.price.toLocaleString()}`),
        (S.level || 0) < nx.level ? h('small', null, `Opens At Trainer Level ${nx.level}`) : (S.money || 0) < nx.price ? h('small', null, `You Have ${(S.money || 0).toLocaleString()} Coins`) : null) : null;
      // Breeding (release 18h): the pair here, and their egg.
      const br = info.breed;
      const breedEl = br ? h('div', { class: 'hs-breed' }, h('span', { class: 'hs-egg', 'aria-hidden': 'true' }),
        h('div', null, h('b', null, br.ready_in > 0 ? 'An Egg Is On The Way' : 'There’s An Egg!'), h('small', null, `${br.mother} and ${br.father}${br.ready_in > 0 ? ` · Ready In ${Math.ceil(br.ready_in / 60)} Min` : ''}`)),
        br.ready_in > 0 ? null : h('button', { type: 'button', class: 'wa-btn sm', onclick: () => hatchAt(id) }, 'Hatch It')) : null;
      box.append(h('b', null, `Your House · ${info.name}`), h('small', { class: 'hs-count' }, `${home.length} Of ${cap} Staying`), list, breedEl, more,
        h('div', { class: 'wa-ask-row' }, h('button', { type: 'button', class: 'wa-btn', disabled: home.length >= cap, onclick: pickList }, 'Leave A Pokémon'),
          mineIds.length > 1 ? h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => { closeAsk(); houseTravel(id); } }, 'Travel') : null, close));
    } else {
      box.append(h('b', null, `${info.owner.name}'s House`), h('p', null, info.mons.length ? `${info.mons.map((p) => p.name).join(', ')} ${info.mons.length === 1 ? 'lives' : 'live'} here. Only ${info.owner.name} can look after them.` : `Only ${info.owner.name} can look after this house.`), h('div', { class: 'wa-ask-row' }, close));
    }
    askBox = box; LAYER.append(box); const f = box.querySelector('button'); if (f) f.focus();
  }

  // A house door (release 17f): your own house is a tunnel to your houses in the other regions. With more than one, the
  // door asks where to go; otherwise it opens the house.
  async function houseDoor(id) {
    if (askBox || mode !== 'world') return;
    await refreshHouses();
    const info = HOUSES && HOUSES.houses.find((x) => x.id === id);
    if (info && info.mine && (HOUSES.mine || []).length > 1) { houseTravel(id); return; }
    housePanel(id);
  }
  // Hatching (release 18h): the egg wobbles, cracks, and the baby comes out.
  async function hatchAt(id) {
    let j;
    const had = new Set([...(S.party || []), ...(S.storage || [])].map((x) => x.id));
    try { j = await api('house', { op: 'hatch', house: id }); } catch (e) { toast(e.message, 3200); return; }
    HOUSES = j.list; yardsFromHouses(); closeAsk();
    await withBusy(async () => {
    const kid = [...(S.party || []), ...(S.storage || [])].find((x) => !had.has(x.id));
    const egg = h('div', { class: 'we-egg' }), p = h('p', null, 'Oh? The egg is moving!');
    const box = h('div', { class: 'we' }, egg, p); LAYER.append(box);
    snd.jingle('evolve');
    await sleep(1800); egg.classList.add('crack'); await sleep(900);
    if (kid) { egg.replaceWith(heroPic(kid.pic || kid.dex, kid.shiny, '', kid)); snd.cry(kid, D.species[kid.sp]); }
    p.textContent = j.text || 'The egg hatched!';
    await sleep(2600); box.remove();
    });
    housePanel(id);
  }
  async function houseTravel(id) {
    const others = (HOUSES.mine || []).filter((h) => h !== id).map((h) => HOUSES.houses.find((x) => x.id === h)).filter(Boolean);
    const info = HOUSES.houses.find((x) => x.id === id);
    const pick = await say(['Which house would you like to go to?'], { who: info ? info.name : 'Your House', choices: [...others.map((x) => `${x.name} · ${x.region_name}`), 'This House', 'Not Now'] });
    if (pick == null || pick < 0) return;
    if (pick === others.length) { housePanel(id); return; }
    const to = others[pick];
    if (!to) return;
    let where = null;
    for (const mp of Object.values(MAPS)) { const hs = (mp.houses || []).find((x) => x.id === to.id); if (hs) { where = [mp.id, hs.door[0], hs.door[1] + 1]; break; } }
    if (!where) return;
    try { await api('house_go', { house: to.id }); } catch (e) { toast(e.message); return; }
    snd.ui('door');
    await fadeTo(async () => { P.map = where[0]; P.x = where[1]; P.y = where[2]; P.px = P.x * 16; P.py = P.y * 16; P.dir = 'down'; placeBuddy(); savePos(true); });
    toast(`Welcome to your ${to.name}!`, 2600);
  }

  async function hereTick() {
    if ((map().houses || []).length && S && S.intro && performance.now() - housesAt > 30000) refreshHouses();
    if (hereBusy || !S || !S.intro || !S.starter || mode === 'title' || document.hidden) return;
    hereBusy = true;
    const steps = myTrail.splice(0);
    try {
      const emote = emoteOut; emoteOut = '';
      const r = await fetch(`${API}/here`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: P.map, x: P.x, y: P.y, dir: P.dir, busy: mode !== 'world', steps, emote }) });
      if (!r.ok) return;
      const j = await r.json();
      online = j.online || 0;
      const seen = new Set();
      for (const t of j.others || []) {
        seen.add(t.id);
        let o = others.get(t.id);
        if (!o) { o = { id: t.id, queue: [], seq: t.seq }; others.set(t.id, o); placeOther(o, t.x, t.y, t.dir); }
        else if (t.seq > o.seq) {
          const trail = t.trail || [], fresh = t.seq - o.seq;
          let tail = trail.slice(-fresh);
          if (fresh > trail.length || o.queue.length > 30) { o.queue = []; const [x, y] = tail[0] || [t.x, t.y]; placeOther(o, x, y, t.dir); tail = tail.slice(1); }
          o.queue.push(...tail);
        }
        o.seq = t.seq; o.face = t.dir;
        if (!o.moving && !o.queue.length) o.dir = t.dir;
        Object.assign(o, { name: t.name, look: t.look, level: t.level, rank: t.rank, busy: t.busy, buddy: t.buddy });
        if (t.emote && t.emote_n !== o.emoteN) { o.emote = t.emote; o.emoteAt = performance.now(); } o.emoteN = t.emote_n; // release 24b
      }
      for (const id of [...others.keys()]) if (!seen.has(id)) others.delete(id);
      if (j.pvp && !pvpOpen && (mode === 'world' || mode === 'dialog-ask')) openPvp();
      if ((j.asks || []).length) incoming(j.asks[0]);
      else if (answering && askBox && mode === 'dialog-ask') { closeAsk(); answering = 0; toast('The request was called off.', 2600); }
      else answering = 0;
      asked(j.ask);
      chatWaiting(j.chat || []); // release 24b
    } catch (_) { /* next second */ } finally { hereBusy = false; }
  }
  setInterval(hereTick, 1000);

  // Battle or trade, asked in person (the owner's brief, 21 Nov 2026): only next to each other, one request at a time,
  // accepted or declined by the other trainer, called off if either walks away or nobody answers.
  let askBox = null, askingState = '', answering = 0;
  // Nurse Joy (release 11c, the owner): the team with its HP, which need healing, each fee and the total; pay, then
  // every chosen Pokémon is back to full HP with no condition. Not enough coins: no healing.
  async function joyHeal(who) {
    let q;
    try { q = (await api('heal_quote', {})).events[0]; } catch (e) { toast(e.message); return; }
    const ids = q.slots.filter((s) => s.needs).map((s) => s.id);
    try {
      const j = ids.length ? await api('heal', { mons: ids }) : null;
      restWarned = false; snd.jingle('heal'); updateHud(); healGlow();
      toast(`${who}: ${ids.length ? (j && j.events && j.events[0] && j.events[0].text) || 'Your Pokémon are fighting fit!' : 'Your Pokémon are already fighting fit!'} We hope to see you again!`, 2600);
    } catch (e) { toast(e.message, 3200); }
  }
  // A light medicine-green glow over the screen and crosses rising, then gone (about a second).
  function healGlow() {
    const g = h('div', { class: 'wa-heal-glow', 'aria-hidden': 'true' });
    for (let i = 0; i < 9; i++) g.append(h('i', { style: `left:${10 + ((i * 37) % 80)}%;animation-delay:${(i % 4) * 90}ms` }, '✚'));
    LAYER.append(g); setTimeout(() => g.remove(), 1300);
  }
  // Professor Oak (release 11c, the owner): send a Pokémon to the lab for good, for coins. A confirmation first, and
  // a box to tick for shiny and rare ones.
  async function oakPanel() {
    if (askBox || mode !== 'world') return;
    mode = 'dialog-ask'; held.clear(); pathQueue = [];
    let list;
    try { list = (await api('transfers', {})).events[0].mons; } catch (e) { mode = 'world'; toast(e.message); return; }
    const box = h('div', { class: 'wa-ask house oak', role: 'dialog', 'aria-label': 'Transfer Pokémon' });
    const show = () => {
      box.replaceChildren(h('b', null, 'Transfer To The Lab'), h('p', null, 'A Pokémon sent to the lab stays there for good. Pokémon on your team, your Buddy, your starter and those training, in a yard or in a trade can’t go.'));
      if (!list.length) box.append(h('p', null, 'You have no Pokémon in Storage.'));
      box.append(h('ul', { class: 'joy-list' }, ...list.map((m) => h('li', { class: 'joy-row' },
        h('img', { src: spr(m.pic || m.dex, { shiny: m.shiny }), alt: '' }),
        h('div', null, h('b', null, m.call || m.name, gsym(m), m.shiny ? shinyMark() : null, h('small', null, ` Lv. ${m.level}`)), rarityChip(m.tier)),
        m.blocked ? h('span', { class: 'joy-fee' }, m.blocked) : h('button', { type: 'button', class: 'wa-btn sm', onclick: () => confirmOne(m) }, `${m.reward.toLocaleString()} Coins`)))),
        h('div', { class: 'wa-ask-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: closeAsk }, 'Close')));
    };
    const confirmOne = (m) => {
      const go = h('button', { type: 'button', class: 'wa-btn' }, `Transfer For ${m.reward.toLocaleString()} Coins`);
      const tick = h('input', { type: 'checkbox', id: 'oakSure' });
      if (m.notice) { go.disabled = true; tick.addEventListener('change', () => { go.disabled = !tick.checked; }); }
      go.addEventListener('click', async () => {
        go.disabled = true;
        try {
          const j = await api('transfer', { mon: m.id, sure: true, notice_ok: tick.checked });
          updateHud(); toast(j.events[0].text, 3200);
          list = (await api('transfers', {})).events[0].mons; show();
        } catch (e) { toast(e.message, 3200); show(); }
      });
      box.replaceChildren(h('b', null, `Transfer ${m.name}?`),
        h('div', { class: 'wa-ask-pics' }, heroPic(m.pic || m.dex, m.shiny, '', m)),
        h('p', null, `${m.name} (Lv. ${m.level}) goes to Professor Hale's lab for good and you get ${m.reward.toLocaleString()} coins. You can't get it back.`),
        m.notice ? h('label', { class: 'oak-notice', for: 'oakSure' }, tick, ` I understand ${m.name} is ${m.shiny ? 'a Shiny' : `a ${tierName(m.tier)}`} Pokémon and can't come back.`) : null,
        h('div', { class: 'wa-ask-row' }, go, h('button', { type: 'button', class: 'wa-btn ghost', onclick: show }, 'Back')));
      go.focus();
    };
    show();
    askBox = box; LAYER.append(box);
  }
  const tierName = (t) => (RARITY[t] || RARITY.common)[0];
  function closeAsk() { if (askBox) { askBox.remove(); askBox = null; } if (mode === 'dialog-ask') mode = 'world'; }
  function askMenu(o) {
    if (askBox || mode !== 'world') return;
    mode = 'dialog-ask'; held.clear(); pathQueue = [];
    const send = async (kind) => {
      closeAsk();
      try { const j = await api('ask', { op: 'send', to: o.id, kind }); askingState = 'waiting'; waitBox(o, kind, j.text); } catch (e) { toast(e.message, 3200); }
    };
    askBox = h('div', { class: 'wa-ask', role: 'dialog', 'aria-label': `Ask ${o.name}` },
      h('div', { class: 'wa-ask-who' }, portrait(o.look, 3), h('div', null, h('b', null, o.call || o.name, gsym(o)), h('small', null, `Trainer Lv. ${o.level}${o.rank ? ` · ${o.rank}` : ''}`))),
      h('p', null, `What would you like to do with ${o.name}?`),
      h('div', { class: 'wa-ask-row' },
        h('button', { type: 'button', class: 'wa-btn', onclick: () => send('battle') }, 'Battle'),
        h('button', { type: 'button', class: 'wa-btn', onclick: () => send('trade') }, 'Trade'),
        h('button', { type: 'button', class: 'wa-btn ghost', onclick: closeAsk }, 'Cancel')));
    LAYER.append(askBox); askBox.querySelector('button').focus();
  }
  function waitBox(o, kind, text) {
    askBox = h('div', { class: 'wa-ask wait', role: 'status' }, h('b', null, kind === 'battle' ? 'Battle Request' : 'Trade Request'), h('p', null, text || `Waiting for ${o.name}…`),
      h('div', { class: 'wa-ask-row' }, h('button', { type: 'button', class: 'wa-btn', onclick: () => openChat(o.id, o.name) }, 'Chat'), h('button', { type: 'button', class: 'wa-btn ghost', onclick: async () => { closeAsk(); askingState = ''; try { await api('ask', { op: 'cancel' }); } catch (_) { /* it ends by itself */ } } }, 'Cancel Request')));
    LAYER.append(askBox);
  }
  function incoming(a) {
    if (askBox || mode !== 'world' || answering === a.from) return;
    answering = a.from; mode = 'dialog-ask'; held.clear(); pathQueue = [];
    const o = others.get(a.from) || { name: a.name, look: 'kaiarden', level: '' };
    const answer = async (yes) => {
      closeAsk();
      try {
        const j = await api('ask', { op: 'answer', from: a.from, yes });
        if (!yes) return;
        if (j.kind === 'trade') toast(`You said yes. ${a.name} is choosing a trade: it will show in your Trades.`, 4200);
        else openPvp();
      } catch (e) { toast(e.message, 3200); }
    };
    askBox = h('div', { class: 'wa-ask', role: 'dialog', 'aria-label': `${a.name} is asking` },
      h('div', { class: 'wa-ask-who' }, portrait(o.look, 3), h('div', null, h('b', null, a.name), o.level ? h('small', null, `Trainer Lv. ${o.level}${o.rank ? ` · ${o.rank}` : ''}`) : null)),
      h('p', null, a.kind === 'battle' ? `${a.name} wants to battle you!` : `${a.name} wants to trade with you!`),
      h('div', { class: 'wa-ask-row' },
        h('button', { type: 'button', class: 'wa-btn', onclick: () => answer(true) }, 'Accept'),
        h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => openChat(a.from, a.name) }, 'Chat'),
        h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => answer(false) }, 'Decline')));
    LAYER.append(askBox); askBox.querySelector('button').focus();
  }
  async function asked(mine) {
    if (!mine || askingState !== 'waiting' || mine.state === 'waiting') return;
    askingState = '';
    closeAsk();
    const n = mine.name || 'The trainer';
    if (mine.state === 'accepted' && mine.kind === 'trade') {
      toast(`${n} said yes! Choose what to trade.`, 3200);
      try { const j = await (await fetch(`${API}/trainers`, { credentials: 'same-origin' })).json(); const tr = (j.trainers || []).find((x) => x.id === mine.to); if (tr && mode === 'world') openMenu('offer', { to: tr, step: 1 }); } catch (_) { /* they can find them in Other Trainers */ }
    } else if (mine.state === 'accepted') { toast(`${n} said yes! Choose your team.`, 2400); openPvp(); }
    else if (mine.state === 'declined') toast(`${n} said no.`, 2800);
    else if (mine.state === 'moved') toast('You walked apart, so the request was called off.', 3200);
    else if (mine.state === 'expired') toast(`No answer from ${n}.`, 2800);
  }
  // ------------------------------------------------------------ chat and emotes (release 24b)
  // The owner: chat inside a battle or trade request, "same distance requirement. Chat history will be saved but the
  // trainer cannot reply if the other trainer moves out of the required distance." The server decides who may send
  // (src/wild_web.rs `chat`); the panel reads the whole chat back and greys the reply out with the reason.
  let chatEl = null, chatWith = 0, chatTimer = 0, chatLast = 0;
  const chatPills = new Map();
  function closeChat() { if (chatEl) chatEl.remove(); chatEl = null; chatWith = 0; clearInterval(chatTimer); }
  async function openChat(id, name) {
    if (!id) return;
    closeChat();
    const pill = chatPills.get(id); if (pill) { pill.remove(); chatPills.delete(id); }
    chatWith = id; chatLast = 0;
    const list = h('div', { class: 'wa-chat-list', role: 'log', 'aria-live': 'polite' });
    const note = h('p', { class: 'wa-chat-note', hidden: true });
    const input = h('input', { type: 'text', maxlength: '200', placeholder: 'Say something…', 'aria-label': 'Message', autocomplete: 'off' });
    const send = h('button', { type: 'submit', class: 'wa-btn sm' }, 'Send');
    const title = h('b', null, `Chat With ${name}`);
    const form = h('form', { class: 'wa-chat-form', onsubmit: async (e) => {
      e.preventDefault();
      const text = input.value.trim(); if (!text) return;
      send.disabled = true;
      try { const j = await api('chat', { op: 'send', with: id, text, after: chatLast }); input.value = ''; show(j); } catch (er) { note.hidden = false; note.textContent = er.message; } finally { send.disabled = !!input.disabled; input.focus(); }
    } }, input, send);
    chatEl = h('section', { class: 'wa-chat', role: 'dialog', 'aria-label': `Chat With ${name}` },
      h('div', { class: 'wa-chat-head' }, title, h('button', { type: 'button', class: 'wa-chat-x', 'aria-label': 'Close Chat', onclick: closeChat }, '×')),
      list, note, form);
    chatEl.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') closeChat(); });
    LAYER.append(chatEl);
    const show = (j) => {
      if (!chatEl || chatWith !== id) return;
      title.textContent = `Chat With ${j.name || name}`;
      for (const m of j.messages || []) {
        if (m.id <= chatLast) continue;
        chatLast = m.id;
        list.append(h('div', { class: `wa-chat-msg ${m.mine ? 'mine' : ''}` }, h('span', null, m.text), h('small', null, new Date(m.at * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))));
      }
      if (!list.childElementCount && !list.querySelector('.wa-chat-empty')) list.append(h('p', { class: 'wa-chat-empty' }, 'No messages yet. Say hello!'));
      else if (list.childElementCount > 1) { const e2 = list.querySelector('.wa-chat-empty'); if (e2) e2.remove(); }
      list.scrollTop = list.scrollHeight;
      input.disabled = send.disabled = !j.can;
      note.hidden = !!j.can; note.textContent = j.why || '';
    };
    const poll = async () => { try { show(await api('chat', { op: 'get', with: id, after: chatLast })); } catch (er) { note.hidden = false; note.textContent = er.message; } };
    await poll();
    chatTimer = setInterval(() => { if (!document.hidden) poll(); }, 2000);
    if (!input.disabled) input.focus();
  }
  // A message waiting from someone whose chat isn't open: a small pill to tap (nothing opens by itself).
  function chatWaiting(list) {
    for (const c of list) {
      if (c.id === chatWith || chatPills.has(c.id)) continue;
      const pill = h('button', { type: 'button', class: 'wa-chat-pill', onclick: () => openChat(c.id, c.name || 'Trainer') }, `💬 ${c.name || 'A Trainer'}`);
      chatPills.set(c.id, pill); LAYER.append(pill);
      chatPills.forEach((p, i) => { p.style.setProperty('--i', [...chatPills.keys()].indexOf(i)); });
    }
  }
  // Emotes: shown over the trainer's head for everyone on the map, for a few seconds. No one else needs to be near.
  const EMOTE = { happy: ['😊', 'Happy'], laugh: ['😂', 'Laughing'], excited: ['🤩', 'Excited'], love: ['😍', 'Love'], wow: ['😮', 'Surprised'], sad: ['😢', 'Sad'], angry: ['😠', 'Angry'], cool: ['😎', 'Cool'], thumbs: ['👍', 'Thumbs Up'], wave: ['👋', 'Hello'], think: ['🤔', 'Thinking'], sleepy: ['😴', 'Sleepy'] };
  const EMOTE_MS = 4500;
  let emoteOut = '', myEmote = null, emotePick = null, emoteLast = 0;
  function emote(key) {
    if (!EMOTE[key] || performance.now() - emoteLast < 1500) return;
    emoteLast = performance.now(); myEmote = { key, at: emoteLast }; emoteOut = key;
    closeEmotes();
  }
  function closeEmotes() { if (emotePick) { emotePick.remove(); emotePick = null; } A.setAttribute('aria-expanded', 'false'); }
  function openEmotes() {
    if (emotePick) { closeEmotes(); return; }
    emotePick = h('div', { class: 'wa-emotes', role: 'menu', 'aria-label': 'Emotes' }, Object.entries(EMOTE).map(([k, [e, label]]) => h('button', { type: 'button', role: 'menuitem', 'aria-label': label, title: label, onclick: () => emote(k) }, h('span', { 'aria-hidden': 'true' }, e), h('small', null, label))));
    emotePick.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') closeEmotes(); });
    LAYER.append(emotePick); A.setAttribute('aria-expanded', 'true');
    emotePick.querySelector('button').focus();
  }
  // (release 36b: the emotes open from A when nothing is in front)
  function emoteBubbles(list) {
    const k = view.k, d = view.dpr, now = performance.now();
    out.textAlign = 'center'; out.textBaseline = 'middle';
    for (const [x, y, key, at] of list) {
      const age = now - at, e = (EMOTE[key] || [])[0]; if (!e) continue;
      const pop = Math.min(1, age / 160), fade = Math.min(1, (EMOTE_MS - age) / 400);
      const s = (0.6 + 0.4 * pop) * d, w = 30 * s, hh = 26 * s;
      const tx = (x - view.fx) * k, ty = (y - view.fy) * k - hh / 2 - 6 * d - Math.sin(age / 300) * 1.5 * d;
      out.globalAlpha = Math.max(0, fade);
      out.fillStyle = 'rgba(255,255,255,.95)';
      out.beginPath(); if (out.roundRect) out.roundRect(tx - w / 2, ty - hh / 2, w, hh, 9 * s); else out.rect(tx - w / 2, ty - hh / 2, w, hh); out.fill();
      out.beginPath(); out.moveTo(tx - 4 * s, ty + hh / 2 - 1); out.lineTo(tx, ty + hh / 2 + 6 * s); out.lineTo(tx + 4 * s, ty + hh / 2 - 1); out.fill();
      out.font = `${Math.round(18 * s)}px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif`;
      out.fillStyle = '#000'; out.fillText(e, tx, ty + 1 * d);
      out.globalAlpha = 1;
    }
  }
  const hereGone = () => { if (!S || !S.intro) return; try { fetch(`${API}/here`, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ gone: true }) }); } catch (_) { /* it lapses by itself */ } };
  addEventListener('pagehide', hereGone);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { hereGone(); others.clear(); } });

  // ---------------------------------------------------------------- saving where the trainer is
  async function savePos(now = false) {
    if (!S || !S.look || mode === 'title') return;
    posDirty = false;
    const body = { map: P.map, x: P.x, y: P.y, dir: P.dir, ride: RIDE ? `${RIDE.kind}:${RIDE.mon}` : '' };
    try {
      if (now === 'beacon') fetch(`${API}/pos`, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      else {
        const j = await api('pos', body);
        const sn = (j.events || []).find((e) => e.t === 'snap');
        if (sn && MAPS[sn.map] && mode === 'world') { P.map = sn.map; P.x = sn.x; P.y = sn.y; P.px = P.x * 16; P.py = P.y * 16; P.moving = false; RIDE = null; pathQueue = []; placeBuddy(); }
      }
    } catch (_) { posDirty = true; }
  }
  setInterval(() => { if (posDirty && mode === 'world' && !P.moving) savePos(); }, 6000);
  addEventListener('pagehide', () => { if (posDirty) savePos('beacon'); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && posDirty) savePos('beacon'); });

  // ---------------------------------------------------------------- encounters and battles
  let restWarned = false;
  const buddyMon = () => (S && S.buddy ? [...(S.party || []), ...(S.storage || [])].find((p) => p.id === S.buddy) : null);
  // The Buddy stands one step behind the trainer (or beside them when there's no room).
  function placeBuddy() {
    const m = map(); const [dx, dy] = DIRS[P.dir];
    const spots = [[P.x - dx, P.y - dy], ...Object.values(DIRS).map(([a, b]) => [P.x + a, P.y + b])];
    const at = spots.find(([x, y]) => m.walk(x, y) && !solidNpc(m, x, y)) || [P.x, P.y];
    Object.assign(B, { map: P.map, x: at[0], y: at[1], px: at[0] * 16, py: at[1] * 16, from: at, moving: false, dir: P.dir });
  }
  // Steps walked with the Buddy go to the server now and then; every 25 earn it experience.
  let walkSteps = 0, walking = false;
  async function reportWalk(force) {
    if (walking || !S || !walkSteps) return;
    const sick = (S.party || []).some((p) => p.status) || !!(buddyMon() && buddyMon().status);
    // Every walk counts now (Trainer XP for walking, the owner, 21 Nov 2026).
    if (!force && walkSteps < (sick ? 10 : 25)) return;
    const n = walkSteps; walkSteps = 0; walking = true;
    try {
      const j = await api('walk', { steps: n });
      for (const e of j.events || []) {
        if (e.t === 'xp') floatXp(`+${e.n} Exp.`);
        else if (e.t === 'txp') floatXp(`+${e.n} Trainer Exp.`);
        else if (e.t === 'trainer_level' || e.t === 'reward' || e.t === 'unlock') toast(e.text, 3000);
        else if (e.t === 'cured') toast(e.text, 2400);
        else if (e.t === 'level' || e.t === 'learned') toast(e.text, 2600);
        else if (e.t === 'evolve') laterEvo.push(e);
      }
      updateHud();
      playLater();
    } catch (_) { walkSteps += n; } finally { walking = false; }
  }
  const laterEvo = [];
  // Release 18k: one safe way to be busy. The trainer can't move while it runs, and can again after, whatever happens
  // (a failed request or an error part-way used to leave the game frozen).
  async function withBusy(fn) {
    mode = 'busy'; held.clear(); pathQueue = [];
    try { return await fn(); } catch (e) { reportOops(e && e.message, e && e.stack); if (e && e.message) toast(e.message); return undefined; } finally {
      if (mode === 'busy' || mode === 'dialog') mode = 'world';
      updateHud();
    }
  }
  async function playLater() {
    if (mode !== 'world' || (!laterEvo.length && !(S.learn || []).length && !(S.evolutions || []).length)) return;
    await withBusy(async () => {
      while (laterEvo.length) await evolveScene(laterEvo.shift());
      await askEvolutions();
      for (const a of S.learn || []) await learnScene(a);
    });
  }
  function floatXp(text) {
    const card = document.querySelector('.wa-hud-bud'); if (!card) return;
    const f = h('span', { class: 'wa-xpfloat' }, text); card.append(f); setTimeout(() => f.remove(), 1400);
  }
  async function encounter(area, biome) {
    mode = 'busy'; held.clear(); pathQueue = []; padSet(null);
    let j;
    try { j = await api('encounter', { area, biome: biome || '', map: P.map, x: P.x, y: P.y }); } catch (e) { toast(e.message); mode = 'world'; return; }
    savePos();
    mode = 'world';
    showSpot();
    void j;
  }
  // Release 29f: a Pokémon's large picture in the menus: its sharp picture (Pokémon HOME), breathing gently; its animated
  // sprite if there is none.
  // Release 30a (the owner: "megas as with all pokemon must show with moving animations ... at all devices"; "each
  // pokemon to be unique ... this will show everwhere pokemons appear"): the large smooth moving picture (its sharp
  // still one only if there is none); given the Pokémon itself (`mon`), its own manner, size, build and tone.
  function heroPic(dex, shiny, alt, mon) {
    const n = parseInt(String(dex).replace('female/', ''), 10);
    if (!(n > 0 && n < 30000)) return h('img', { src: spr(dex, { anim: true, shiny }), alt, onerror: (e) => { e.target.onerror = null; e.target.src = spr(dex, { shiny }); } });
    const sfx = `${String(dex).startsWith('female/') ? '-f' : ''}${shiny ? '-shiny' : ''}`;
    // (the sharp still picture first, so there is never a gap; the moving one in its place as soon as it has come: the
    // first time a Pokémon is asked for, the server takes a moment to make it)
    const img = h('img', { class: 'hd', src: `${SPR}/other/home/${shiny ? 'shiny/' : ''}${dex}.png`, alt, onerror: (e) => { e.target.onerror = null; e.target.classList.remove('hd'); e.target.src = spr(dex, { anim: true, shiny }); } });
    // (release 31a: its 3D model over it, sharp and moving in its own posture and body; the moving picture only if the
    // model can't be had)
    const moving = () => { const mv = new Image(); mv.onload = () => { img.onerror = null; img.classList.add('hd'); img.src = mv.src; }; mv.src = `${API}/hd/front/${n}${sfx}.png`; };
    if (window.WA3D) {
      const T3 = mon && window.WAMons && window.WAMons.traits ? window.WAMons.traits(mon) : null;
      window.WA3D.battle(img, { url: `${API}/model/${n}${shiny ? '-shiny' : ''}.glb`, side: 'menu', traits: T3, gender: mon ? mon.gender : '', costume: mon ? mon.sp : '', shape: (byDex(dex) || {}).shape }).then((v) => { img.onerror = null; img.classList.add('hd'); img.src = v.placeholder; }, moving);
    } else moving();
    const T = mon && window.WAMons && window.WAMons.traits ? window.WAMons.traits(mon) : null;
    if (T) {
      const by = 1 + (0.02 + T.g[1] * 0.025) * T.depth;
      const v = { '--bd': `${((2.3 + T.g[0] * 1.5) * T.dur).toFixed(2)}s`, '--by': by.toFixed(4), '--bx': (1 + (by - 1) * 0.42).toFixed(4), '--fwd': '-1', '--lean': `${(-T.lean).toFixed(2)}deg`, '--hx': (T.hx * T.build).toFixed(3), '--hy': T.hy.toFixed(3), '--lift': `${T.lift}%`, '--tb': T.tone[0].toFixed(3), '--ts': T.tone[1].toFixed(3), '--th': `${T.tone[2]}deg`, '--aura': T.aura || '0, 0, 0', '--sz': (0.78 + 0.44 * T.size / 255).toFixed(3) };
      for (const [k, val] of Object.entries(v)) img.style.setProperty(k, val);
      img.classList.add('tr', `t-${T.temper}`);
      if (T.aura) img.classList.add('aura');
      // (release 30b: its habit acted out every few seconds here too, while the picture is on the screen)
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const MS = { charge: 900, flinch: 1000, hop: 900, nod: 1600, pose: 1300, float: 1800, shift: 1200 };
        let waits = 0; const tic = () => { if (!img.isConnected && (img.dataset.seen || ++waits > 20)) return; if (img.isConnected) { img.dataset.seen = '1'; img.classList.add(`tic-${T.tic}`); setTimeout(() => img.classList.remove(`tic-${T.tic}`), MS[T.tic] || 1000); } setTimeout(tic, T.every[0] + ((T.g[7] * (T.every[1] - T.every[0])) | 0)); };
        setTimeout(tic, 1200);
      }
    }
    return img;
  }
  // A wild Pokémon stands in front of the trainer (the owner, 21 Nov 2026): A (or Battle) to fight it, walk away to leave.
  function showSpot() {
    if (!S.pending || S.battle) return;
    const w = S.pending.wild, m = map();
    const free = (x, y) => m.walk(x, y) && !solidNpc(m, x, y) && !(x === P.x && y === P.y) && !(B.map === P.map && x === B.x && y === B.y && buddyMon());
    const [dx, dy] = DIRS[P.dir];
    let at = [P.x + dx, P.y + dy];
    if (!free(...at)) at = Object.values(DIRS).map(([a, b]) => [P.x + a, P.y + b]).find((q) => free(...q)) || [P.x + dx, P.y + dy];
    const [rn, rc] = RARITY[S.pending.tier] || RARITY.common;
    spot = { map: P.map, x: at[0], y: at[1], dex: w.dex, shiny: w.shiny, name: w.name, level: w.level, color: rc, max: isMax(w), far: indiv(w), seed: dnaSeed(w), traits: window.WAMons && window.WAMons.traits ? window.WAMons.traits(w) : null };
    if (spotEl) spotEl.remove();
    spotEl = h('div', { class: 'wa-spot', role: 'status' },
      h('img', { src: spr(w.pic || w.dex, { shiny: w.shiny }), alt: '' }),
      h('div', { class: 'wa-spot-t' }, h('b', null, `A wild ${w.name} appeared!`), h('small', null, `Lv. ${w.level} · `, h('span', { style: `color:${rc}` }, rn)), w.shiny ? shinyMark() : null),
      h('div', { class: 'wa-spot-act' }, h('button', { type: 'button', class: 'wa-btn sm', onclick: engageFlow }, 'Battle'), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => leaveSpot(false) }, 'Leave')));
    LAYER.append(spotEl);
    // Release 29f: its sharp picture and your lead's from behind, fetched now, so the battle opens with them ready.
    try {
      const n = parseInt(String(w.pic || w.dex).replace('female/', ''), 10);
      if (n > 0 && n < 30000) new Image().src = `${SPR}/other/home/${w.shiny ? 'shiny/' : ''}${w.pic || w.dex}.png`;
      if (n > 1025 && n < 30000) new Image().src = `${API}/hd/front/${n}${w.shiny ? '-shiny' : ''}.png`; // (release 29h)
      const lead = (S.party || []).find((p) => p.hp > 0), ln = lead ? parseInt(String(lead.pic || lead.dex).replace('female/', ''), 10) : 0;
      if (ln > 0 && ln < 30000) { new Image().src = `${API}/hd/back/${ln}${lead.shiny ? '-shiny' : ''}.png`; new Image().src = `${SPR}/other/home/${lead.shiny ? 'shiny/' : ''}${lead.pic || lead.dex}.png`; }
    } catch (_) { /* only a head start */ }
    // Release 29d (the owner: "Create special notifications when encountering epic pokemon and above").
    const key = `${w.sp || w.dex}|${w.level}|${S.pending.at || ''}`;
    if (RARE_ALERT[S.pending.tier] && rareSaid !== key) { rareSaid = key; rareAlert(w, S.pending.tier); }
  }
  // A rare one's arrival: Epic, Celestial, Divine or Special (a costume). A burst of light in its rarity's colour, rays
  // turning behind its picture, the rarity's name and its own, and its fanfare. Goes by itself after a few seconds (or
  // at a tap) and never stops the game; without the motion for those who'd rather.
  const RARE_ALERT = { legendary: 'epic', shiny_legendary: 'celestial', divine: 'divine' }; // (release 33a: the costume Pokémon are Epic)
  let rareSaid = '';
  function rareAlert(w, tier) {
    document.querySelectorAll('.wa-rare').forEach((x) => x.remove());
    const [rn, rc] = RARITY[tier] || RARITY.legendary;
    const n = parseInt(String(w.pic || w.dex).replace('female/', ''), 10);
    const pic = h('img', { class: 'wr-pic', alt: '', src: n > 0 && n < 30000 ? `${SPR}/other/home/${w.shiny ? 'shiny/' : ''}${w.pic || w.dex}.png` : spr(w.pic || w.dex, { shiny: w.shiny }) });
    pic.onerror = () => { pic.onerror = null; pic.src = spr(w.pic || w.dex, { shiny: w.shiny }); pic.classList.add('px'); };
    const box = h('div', { class: `wa-rare t-${RARE_ALERT[tier]}`, role: 'alert', style: `--rc:${rc}`, onclick: () => box.remove() },
      h('div', { class: 'wr-rays', 'aria-hidden': 'true' }), h('div', { class: 'wr-glow', 'aria-hidden': 'true' }),
      pic,
      h('div', { class: 'wr-text' }, h('small', null, `${rn} Encounter`), h('b', null, w.shiny ? `A Shiny ${w.name}!` : `A Wild ${w.name}!`), h('span', null, `Lv. ${w.level}`)));
    for (let i = 0; i < 14; i++) box.append(h('i', { class: 'wr-spark', 'aria-hidden': 'true', style: `--a:${(i * 360) / 14}deg;--d:${(i % 5) * 0.12}s` }));
    LAYER.append(box);
    snd.jingle(RARE_ALERT[tier]);
    if (navigator.vibrate) try { navigator.vibrate(tier === 'divine' ? [60, 40, 60, 40, 160] : [50, 40, 120]); } catch (_) { /* no buzz */ }
    setTimeout(() => box.classList.add('out'), tier === 'divine' ? 4200 : 3400);
    setTimeout(() => box.remove(), tier === 'divine' ? 4800 : 4000);
  }
  function leaveSpot(walkedAway) {
    if (!spot) return;
    const name = spot.name, how = MONS && MONS.kind(spot.dex) === 'fly' ? 'flew away' : MONS && map().t[spot.y] && map().t[spot.y][spot.x] === 'W' ? 'swam away' : 'ran away';
    spot = null; if (spotEl) { spotEl.remove(); spotEl = null; }
    api('leave', {}).catch(() => {});
    if (walkedAway) toast(`The wild ${name} ${how}.`, 2200); // release 20b (the owner: "use (pokemon) run/fly away")
  }
  // Battle the waiting Pokémon: choose who goes first (no question when only one can fight).
  function engageFlow() {
    if (!spot || mode !== 'world') return;
    const ready = S.party.filter((p) => p.hp > 0);
    if (ready.length === 1) { doEngage(ready[0].id); return; }
    mode = 'busy'; held.clear(); pathQueue = [];
    const pick = h('section', { class: 'wa-pick', role: 'dialog', 'aria-label': 'Choose Who Goes First' }, h('div', { class: 'wa-pick-in' },
      h('h2', null, `Battle The Wild ${spot.name}`), h('p', null, 'Choose who goes first.'),
      h('div', { class: 'wm-list' }, ready.map((p) => monCard(p, () => { pick.remove(); doEngage(p.id); }))),
      h('div', { class: 'wa-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => { pick.remove(); mode = 'world'; } }, 'Not Now'))));
    LAYER.append(pick);
  }
  // ---------------------------------------------------------------- the secret places (release 16h)
  // Choose one Pokémon (one-on-one battles, a featured Pokémon). Resolves to its id, or null.
  function pickMon(title, note) {
    const ready = S.party.filter((p) => p.hp > 0);
    if (!ready.length) { toast('Your Pokémon need rest first.'); return Promise.resolve(null); }
    if (ready.length === 1) return Promise.resolve(ready[0].id);
    return new Promise((res) => {
      mode = 'busy'; held.clear(); pathQueue = [];
      const done = (v) => { pick.remove(); mode = 'world'; res(v); };
      const pick = h('section', { class: 'wa-pick', role: 'dialog', 'aria-label': title }, h('div', { class: 'wa-pick-in' },
        h('h2', null, title), h('p', null, note),
        h('div', { class: 'wm-list' }, ready.map((p) => monCard(p, () => done(p.id)))),
        h('div', { class: 'wa-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => done(null) }, 'Not Now'))));
      LAYER.append(pick);
    });
  }
  // A secret place is open for wild Pokémon (release 18m): its trainers beaten, its puzzle solved, at night, at low tide.
  function secretOpen(id) {
    const p = (((S && S.secrets) || {}).places || []).find((x) => x.id === id);
    if (!p) return true;
    if (p.kind === 'night') return nightNow() && (S.pass || S.level >= p.unlock);
    if (p.kind === 'tide') return lowTideNow() && (S.pass || S.level >= p.unlock);
    return p.ready;
  }
  const secretName = (id) => (((S && S.secrets && S.secrets.places) || []).find((p) => p.id === id) || {}).name || '';
  // A blockade trainer: their challenge, a one-on-one battle; once beaten, they step aside.
  async function trainerTalk(npc) {
    const T = ((S.secrets || {}).trainers || []).find((t) => t.id === npc.trainer);
    if (!T) return;
    if (T.beaten && !T.rematch) { await say([T.after, 'I’ve battled you today already. Come back tomorrow for a rematch!'], { who: T.name, look: npc.look }); return; }
    const yes = await say(T.beaten ? [T.after, 'Back for a rematch? My team has trained to match yours.'] : [T.before], { who: T.name, look: npc.look, choices: [T.beaten ? 'Battle Again' : 'Battle', 'Not Now'] });
    if (yes !== 0) return;
    const mon = await pickMon(`Battle ${T.title || 'The ' + T.name}`, 'Choose who goes first.');
    if (!mon) return;
    mode = 'busy';
    let j;
    try { j = await api('challenge', { npc: npc.trainer, mon }); } catch (e) { toast(e.message); mode = 'world'; return; }
    await battle(j.events || []);
  }
  // ------------------------------------------------------------ the world's story (release 23e)
  // The owner: "a lore that grows like elden ring ... the players can explore the world without having to follow a very
  // strict and boring story or main questline". People with stories stand about the world (data/wild_story.json); the
  // server decides what each says to this trainer (src/wild/story.rs). Echo Stones and inscriptions are read where they
  // stand. Nothing points the way: the Chronicle (Menu) keeps the trainer's own notes and the history they've found.
  function syncStoryPeople() {
    const st = D && D.story;
    if (!st || !st.people || !S) return;
    const at = (S.story && S.story.at) || {}, hot = new Set((S.story && S.story.hot) || []);
    for (const [id, p] of Object.entries(st.people)) {
      const pl = p.places[Math.min(at[id] || 0, p.places.length - 1)];
      for (const m of Object.values(MAPS)) { const i = m.npcs.findIndex((n) => n.story === id); if (i >= 0 && m.id !== pl.map) m.npcs.splice(i, 1); }
      const m = MAPS[pl.map];
      if (!m) continue;
      let n = m.npcs.find((x) => x.story === id);
      if (!n) { n = { id: `story_${id}`, story: id, look: p.look || undefined, mon: p.mon || undefined, name: p.name, dir: 'down', lines: [] }; m.npcs.push(n); }
      n.x = pl.x; n.y = pl.y; n.hot = hot.has(id);
    }
  }
  function storyMark(x, y, now) {
    const bob = Math.round(Math.sin(now / 300) * 1.5);
    bg.fillStyle = 'rgba(0,0,0,.35)'; bg.fillRect(x + 4, y - 9 + bob, 9, 7);
    bg.fillStyle = '#fff8e0'; bg.fillRect(x + 3, y - 10 + bob, 9, 7); bg.fillRect(x + 5, y - 3 + bob, 2, 2);
    bg.fillStyle = '#d9a93a'; for (let i = 0; i < 3; i++) bg.fillRect(x + 4 + i * 3, y - 7 + bob, 1, 1);
  }
  function echoGlow(x, y, now, k) {
    const a = (0.25 + Math.sin(now / 700) * 0.12) * k;
    const g = bg.createRadialGradient(x + 8, y + 8, 1, x + 8, y + 8, 14);
    g.addColorStop(0, `rgba(170,235,255,${a})`); g.addColorStop(1, 'rgba(170,235,255,0)');
    bg.fillStyle = g; bg.fillRect(x - 8, y - 8, 32, 32);
    bg.fillStyle = `rgba(210,250,255,${0.55 * k})`;
    for (let i = 0; i < 3; i++) { const t = ((now / 900) + i / 3) % 1; bg.fillRect(Math.round(x + 4 + i * 4), Math.round(y + 6 - t * 14), 1, 1); }
  }
  // Play what the server said: lines (with choices or a battle), history read, and the rest as map phrases.
  async function storyEvents(evs) {
    const later = [];
    for (const e of evs) {
      if (e.t === 'lore') { await say(e.lines, { who: e.title }); continue; }
      if (e.t !== 'story') { const s = shortLine(e); if (s) later.push({ text: s, t: e.t }); continue; }
      const person = ((D.story || {}).people || {})[e.who] || {};
      const opts = { who: e.name || '', look: person.look };
      const lines = (e.lines || []).slice();
      if (e.choices && e.choices.length) {
        const last = lines.pop() || '…';
        if (lines.length) await say(lines, opts);
        const pick = await say([last], Object.assign({ choices: e.choices }, opts));
        if (typeof pick !== 'number' || pick < 0) break;
        let j; mode = 'busy';
        try { j = await api('story_choose', { line: e.line, choice: pick }); } catch (er) { mode = 'world'; toast(er.message); break; }
        mode = 'world';
        await storyEvents(j.events || []);
        continue;
      }
      if (lines.length) await say(lines, opts);
      if (e.fight) {
        const go = await say([`${e.name} wants to battle!`], Object.assign({ choices: ['Battle', 'Not Now'] }, opts));
        if (go !== 0) break;
        const mon = await pickMon(`Battle ${e.name}`, 'Choose your Pokémon.');
        if (!mon) break;
        mode = 'busy';
        let j; try { j = await api('challenge', { npc: e.fight, mon }); } catch (er) { toast(er.message); mode = 'world'; break; }
        if (later.length) mapPops(later.splice(0));
        await battle(j.events || []);
        return;
      }
    }
    if (later.length) mapPops(later);
    // (release 35a: a finished quest pays coins and gives the whole team Exp., so a level gained may bring an evolution
    // or a move)
    updateHud();
    if ((S.evolutions || []).length || (S.learn || []).length) setTimeout(playLater, 900);
  }
  async function storyTalk(npc) {
    mode = 'busy';
    let j; try { j = await api('story_talk', { who: npc.story }); } catch (e) { mode = 'world'; toast(e.message); return; }
    mode = 'world';
    await storyEvents(j.events || []);
  }
  async function storyRead(sign) {
    mode = 'busy';
    let j; try { j = await api('story_read', { id: sign.lore }); } catch (e) { mode = 'world'; await say([sign.text], { who: 'Stone' }); return; }
    mode = 'world';
    await storyEvents(j.events || []);
  }
  // ------------------------------------------------------------ the Ages and the world (release 23j)
  // The Oathkeeper at the Summit Hall: five Ages, each an answer to what should become of the Hearths. An oath gives a
  // title, a colour over the trainer's world and remarks from people; it can be sworn again after a week.
  async function oathTalk(npc) {
    const who = { who: npc.name, look: npc.look }, ages = D.ages || [], O = S.oath || {};
    const found = ((S.story && S.story.lore) || []).length;
    if (found < (O.need || 10)) { await say(['The six Wardens met here every winter, and swore what they believed should become of the Hearths.', `Find more of the world's history first, and come back. You have ${found} of ${O.need || 10} pieces.`], who); return; }
    if (O.age && O.wait > 0) { const d = Math.ceil(O.wait / 86400); await say([`You're sworn to ${O.name}. An oath holds for a week: come back in ${d} day${d === 1 ? '' : 's'} if your heart has changed.`], who); return; }
    for (;;) {
      const opts = [...ages.map((a) => a.name), ...(O.age ? ['Set My Oath Down'] : []), 'Not Now'];
      const pick = await say([O.age ? `You're sworn to ${O.name}. Has your heart changed?` : 'What should become of the Hearths? Every Age is an answer. None is wrong, and none shuts any door.'], Object.assign({ choices: opts }, who));
      if (typeof pick !== 'number' || pick < 0 || pick === opts.length - 1) return;
      const a = ages[pick];
      if (a) {
        const sure = await say([`${a.name}: ${a.holds}`, `Swear to it, and you'll be known as ${a.title}.`], Object.assign({ choices: ['Swear', 'Back'] }, who));
        if (sure !== 0) continue;
      }
      try { const j = await api('oath', { age: a ? a.key : '' }); for (const e of j.events || []) if (e.text) await say([e.text], who); } catch (e) { await say([e.message], who); }
      return;
    }
  }
  function regionOfMap(m) { return SCENE_REGION.indexOf(sceneFor(lastArea, m, false).region); }
  function worldCard() {
    const W = (S && S.world) || { flares: [], progress: [] }, O = (S && S.oath) || {};
    const lit = W.flares || [];
    return h('div', { class: 'wm-card' }, h('h3', null, 'The World'),
      O.age ? h('p', null, 'Your Oath: ', h('b', { style: `color:${O.colour}` }, O.title), ` (${O.name})`) : h('p', { class: 'ws-note' }, 'No oath sworn. The Oathkeeper waits at the Summit Hall in Hoshiyuki Village.'),
      lit.length ? lit.map((f) => h('p', null, h('b', null, `Hearth Flare: ${f.fire.replace(/^the /, 'The ')}`), ` over ${f.name}, ${Math.max(1, Math.ceil(f.ends / 60))} min left. Every ball half as good again.`)) : null,
      h('dl', { class: 'wm-facts' }, (W.progress || []).flatMap((p) => [h('dt', null, p.fire.replace(/^the /, 'The ')), h('dd', null, p.lit_today ? 'Flared Today' : `${p.n} Of ${p.need} Trainers Beat The Warden Today`)])));
  }
  // Release 24a: the trainer's own encounter chances in this region (they grow with the region and the Trainer Level).
  function ratesCard() {
    const R = S && S.rates; if (!R) return null;
    return h('div', { class: 'wm-card' }, h('h3', null, 'Encounter Chances'),
      h('dl', { class: 'wm-facts' }, R.tiers.flatMap((t) => [h('dt', null, rarityChip(t.key, true)), h('dd', null, `${t.pct < 1 ? t.pct.toFixed(2) : t.pct.toFixed(1)}%`)])));
  }
  // The Chronicle (Menu): the threads the trainer has picked up, in their own words, and the history they've found.
  const chronState = { kind: '', q: '', state: '', region: '' };
  function threadsTab(body) {
    const T0 = (S.story && S.story.threads) || [];
    if (!T0.length) { body.append(h('p', { class: 'ws-note' }, 'No threads yet. Talk to the people you meet. Some of them have stories.')); return; }
    const regionName = (i) => ((D.regions || [])[i] || {}).name || '';
    const card = (t) => h('article', { class: `wc-thread ${t.done ? 'done' : ''}` },
      h('div', { class: 'wc-head' }, h('b', null, t.title), h('span', { class: `wc-kind ${t.kind}` }, t.kind === 'main' ? 'Main' : 'Side')),
      h('small', { class: 'wc-where' }, `${regionName(t.region)} · ${t.done ? t.outcome : `Step ${t.step + 1} Of ${t.steps}`}`),
      h('p', null, t.note));
    const out = h('div');
    const regions = [...new Set(T0.map((t) => t.region))].sort((x, y) => x - y);
    const paint = () => {
      const w = chronState.q.trim().toLowerCase();
      const list = T0.filter((t) => (!chronState.kind || t.kind === chronState.kind) && (!w || `${t.title} ${t.note}`.toLowerCase().includes(w))
        && (!chronState.state || (chronState.state === 'done') === !!t.done) && (chronState.region === '' || String(t.region) === chronState.region));
      const open = list.filter((t) => !t.done), done = list.filter((t) => t.done);
      out.replaceChildren();
      if (!list.length) out.append(h('p', { class: 'wm-empty' }, 'No threads match.'));
      if (open.length) out.append(h('h3', { class: 'wc-h' }, `Open · ${open.length}`), ...open.map(card));
      if (done.length) out.append(h('h3', { class: 'wc-h' }, `Finished · ${done.length}`), ...done.map(card));
    };
    // (release 36a: a search and Main or Side; + Filter for how far along and the region)
    body.append(filterBar(chronState, { q: 'q', ph: 'Search Threads', label: 'Search Your Threads', main: { key: 'kind', label: 'Show', opts: [['', 'All Threads'], ['main', 'Main'], ['side', 'Side']] },
      cats: [{ key: 'state', label: 'Progress', opts: [['open', 'Open'], ['done', 'Finished']] }, { key: 'region', label: 'Region', opts: regions.map((r) => [String(r), regionName(r)]) }], change: paint }), out);
    paint();
  }
  function historyTab(body) {
    const st = D.story || {}, found = new Set((S.story && S.story.lore) || []);
    const pieces = Object.entries(st.fragments || {});
    body.append(h('p', { class: 'ws-note' }, `${found.size} Of ${pieces.length} Pieces Found`));
    if (!found.size) { body.append(h('p', { class: 'ws-note' }, 'Echo Stones, inscriptions and letters you find are kept here.')); return; }
    for (const era of st.eras || []) {
      const mine = pieces.filter(([id, f]) => f.era === era.id && found.has(id));
      if (!mine.length) continue;
      body.append(h('h3', { class: 'wc-h' }, era.name), ...mine.map(([, f]) => h('article', { class: `wc-piece ${f.kind}` }, h('b', null, f.title), ...f.text.map((t) => h('p', null, t)))));
    }
  }
  // A secret place's heart: its story, told with this trainer's featured Pokémon, then the battle.
  async function secretStory(sign) {
    mode = 'busy';
    let j;
    try { j = await api('story', { secret: sign.secret }); } catch (e) { toast(e.message); mode = 'world'; return; }
    mode = 'world';
    const st = (j.events || [])[0];
    if (!st) return;
    const who = secretName(sign.secret);
    if (!st.ready) { await say([sign.text, ...st.lines], { who }); return; }
    const lines = st.lines.slice();
    const last = lines.pop();
    if (lines.length) await say(lines, { who });
    const yes = await say([last], { who, choices: ['Battle', 'Not Now'] });
    if (yes !== 0) return;
    const mon = await pickMon(`Battle At ${who}`, 'Choose your Pokémon.');
    if (!mon) return;
    mode = 'busy';
    try { j = await api('featured', { secret: sign.secret, mon }); } catch (e) { toast(e.message); mode = 'world'; return; }
    await battle(j.events || []);
  }
  // The Mirror Halls: touch the mirrors in the order of the day (red, gold, white, blue). Release 23a: the same kind of
  // puzzle at Lantern Isle (light the lanterns as the night goes by) and the Genesis Vault (wake the terminals in the
  // order the warning lights went out); a sign says which (`puzzle`) and what it is (`what`).
  const PUZZLES = {
    mirror_halls: { who: 'Mirror', done: 'The mirrors are quiet. The door of glass stands open.', wrong: (c) => `The ${c} mirror flickers and every mirror goes dark. Start again.`, on: (c) => `The ${c} mirror begins to glow.`, solved: 'Every mirror lights up at once. Somewhere close by, a door of glass slides open!' },
    lantern_isle: { who: 'Lantern', done: 'All four lanterns burn blue. The fog has lifted off the isle.', wrong: (c) => `The ${c} lantern sputters, and every lantern goes out. Start again.`, on: (c) => `The ${c} lantern flickers into light.`, solved: 'All four lanterns flare blue at once, and the fog over the isle rolls away!' },
    genesis_vault: { who: 'Terminal', done: 'Every terminal is awake. The vault door stands open.', wrong: (c) => `The ${c} terminal buzzes, and every screen goes dark. Start again.`, on: (c) => `The ${c} terminal wakes up.`, solved: 'All four terminals light up at once. Behind the wall, the vault door unlocks with a heavy clunk!' },
  };
  let mirrorSeq = [], mirrorOf = '';
  async function mirrorTouch(sign) {
    const id = sign.puzzle || 'mirror_halls', Z = PUZZLES[id] || PUZZLES.mirror_halls;
    if (mirrorOf !== id) { mirrorSeq = []; mirrorOf = id; }
    if (((S.secrets || {}).flags || []).includes(id)) { await say([Z.done], { who: Z.who }); return; }
    if (sign.mirror !== mirrorSeq.length) { mirrorSeq = []; snd.ui('error'); await say([Z.wrong(sign.colour)], { who: Z.who }); return; }
    mirrorSeq.push(sign.mirror); snd.note([60, 64, 67, 72][sign.mirror]);
    if (mirrorSeq.length < 4) { await say([Z.on(sign.colour)], { who: Z.who }); return; }
    mirrorSeq = [];
    try { await api('solve', { secret: id }); } catch (e) { toast(e.message); return; }
    snd.jingle('item');
    await say([Z.solved], { who: Z.who });
  }
  // The Silent Lighthouse: play the keeper's song on five notes.
  const SONG = [64, 62, 60, 62, 64, 64, 64], NOTES = [['Do', 60], ['Re', 62], ['Mi', 64], ['Fa', 65], ['Sol', 67]];
  async function songPuzzle(npc) {
    const who = (LOOKS[npc.look] || {}).name || 'Keeper';
    if (((S.secrets || {}).flags || []).includes(npc.song)) { await say(['The lighthouse shines again, thanks to you. Something answered its light, out on the rocks.'], { who, look: npc.look }); return; }
    const yes = await say(npc.lines, { who, look: npc.look, choices: ['Play The Song', 'Not Now'] });
    if (yes !== 0) return;
    const played = [];
    const ok = await new Promise((res) => {
      mode = 'busy'; held.clear(); pathQueue = [];
      const shown = h('p', { class: 'wa-song', 'aria-live': 'polite' });
      const done = (v) => { pad.remove(); mode = 'world'; res(v); };
      const press = (midi, name) => {
        snd.note(midi); played.push(midi); shown.textContent = played.map((m) => (NOTES.find((n) => n[1] === m) || [''])[0]).join(' · ');
        if (played.length === SONG.length) setTimeout(() => done(played.every((m, i) => m === SONG[i])), 450);
      };
      const pad = h('section', { class: 'wa-pick', role: 'dialog', 'aria-label': 'The Lighthouse Song' }, h('div', { class: 'wa-pick-in' },
        h('h2', null, 'The Lighthouse Song'), shown,
        h('div', { class: 'wa-row wa-notes' }, NOTES.map(([n, midi]) => h('button', { type: 'button', class: 'wa-btn', onclick: () => press(midi, n) }, n))),
        h('div', { class: 'wa-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => { played.length = 0; shown.textContent = ''; } }, 'Start Again'), h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => done(null) }, 'Not Now'))));
      LAYER.append(pad);
    });
    if (ok === null) return;
    if (!ok) { snd.ui('error'); await say(['The lamp flickers... and goes dark again. That was not quite the song.'], { who, look: npc.look }); return; }
    try { await api('solve', { secret: npc.song }); } catch (e) { toast(e.message); return; }
    snd.jingle('heal');
    await say(['The lamp blazes into light and its beam sweeps the sea! Look: something is waiting on the rocks by the lighthouse door.'], { who, look: npc.look });
  }

  async function doEngage(id) {
    mode = 'busy';
    let j;
    try { j = await api('engage', { mon: id }); } catch (e) { toast(e.message); mode = 'world'; if (!S.pending) leaveSpot(false); return; }
    spot = null; if (spotEl) { spotEl.remove(); spotEl = null; }
    await battle(j.events || []);
  }

  function hpClass(hp, max) { const p = hp / Math.max(1, max); return p > 0.5 ? '' : p > 0.2 ? 'mid' : 'low'; }
  const STAGE_SHORT = ['Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed', 'Accuracy', 'Evasion'];
  function hud(side) {
    const name = h('b'), gen = h('span', { class: 'wa-g' }), lvl = h('small'), st = h('span', { class: 'wb-tag wb-status', hidden: true }), caught = h('span', { class: 'wb-caught', hidden: true, title: 'Caught Before' });
    const fill = h('div', { class: 'fill' }), nums = h('div', { class: 'wb-hpn' }), xp = h('i');
    // Clear labels (the owner, 21 Nov 2026): the condition in words, confusion, seeds and every raised or lowered stat.
    const tags = h('div', { class: 'wb-tags', 'aria-live': 'polite' });
    const conf = h('span', { class: 'wb-tag conf', hidden: true }, 'Confused'), seed = h('span', { class: 'wb-tag seed', hidden: true }, 'Seeded'), love = h('span', { class: 'wb-tag love', hidden: true }, 'In Love');
    const stagesEl = h('span', { class: 'wb-stages' }), sideEl = h('span', { class: 'wb-stages' });
    const shine = shinyMark(true); shine.hidden = true;
    const types = h('span', { class: 'wa-types' });
    const el = h('div', { class: `wb-hud ${side}` }, h('div', { class: 'wb-hud-top' }, caught, name, gen, shine, types, lvl), h('div', { class: 'wb-hp' }, h('em', null, 'HP'), h('div', { class: 'track' }, fill)), nums, tags, side === 'me' ? h('div', { class: 'wb-xp' }, xp) : null);
    tags.append(st, conf, seed, love, stagesEl, sideEl);
    const mark = () => { tags.hidden = st.hidden && conf.hidden && seed.hidden && love.hidden && !stagesEl.childElementCount && !sideEl.childElementCount; };
    mark();
    return {
      el,
      set(m) { types.replaceChildren(...typeIcons(m.types || (sp(m.sp) || {}).types).childNodes); name.textContent = m.call || m.name; gen.className = `wa-g ${m.gender || ''}`; gen.textContent = m.gender === 'm' ? '♂' : m.gender === 'f' ? '♀' : ''; love.hidden = true; shine.hidden = !m.shiny; lvl.textContent = `Lv. ${m.level}`; this.hp(m.hp, m.max, true); this.status(m.status); if (side === 'me') this.xp(m); caught.hidden = side !== 'foe' || !(S.caught || []).includes(m.sp); },
      hp(hp, max, instant) { this.ratio = hp / Math.max(1, max); if (instant) fill.style.transition = 'none'; fill.style.width = `${(100 * hp) / Math.max(1, max)}%`; fill.className = `fill ${hpClass(hp, max)}`; nums.textContent = `${hp} / ${max}`; if (instant) { void fill.offsetWidth; fill.style.transition = ''; } },
      status(s) { st.hidden = !s; st.className = `wb-tag wb-status ${s || ''}`; st.textContent = STATUS_NAME[s] || ''; mark(); const img = el.dataset.img && document.getElementById(el.dataset.img); if (img) { img.classList.remove('st-par', 'st-brn', 'st-psn', 'st-tox', 'st-slp', 'st-frz'); if (s) img.classList.add(`st-${s}`); } },
      confused(on) { conf.hidden = !on; mark(); },
      inLove(on) { love.hidden = !on; mark(); },
      seeded(on) { seed.hidden = !on; mark(); },
      // Screens and traps on this side (release 11b).
      side(f) {
        const t = [];
        if (f) {
          if (f.reflect) t.push(['Reflect', 'scr']); if (f.light) t.push(['Light Screen', 'scr']);
          if (f.spikes) t.push([`Spikes${f.spikes > 1 ? ` ×${f.spikes}` : ''}`, 'trap']); if (f.rocks) t.push(['Stealth Rock', 'trap']);
          if (f.tspikes) t.push([`Toxic Spikes${f.tspikes > 1 ? ' ×2' : ''}`, 'trap']); if (f.web) t.push(['Sticky Web', 'trap']);
        }
        sideEl.replaceChildren(...t.map(([n, c]) => h('span', { class: `wb-tag ${c}` }, n)));
        mark();
      },
      stages(a) {
        const list = (a || []).map((n, i) => [n, i]).filter(([n]) => n);
        stagesEl.replaceChildren(...list.map(([n, i]) => h('span', { class: `wb-tag ${n > 0 ? 'up' : 'down'}` }, `${STAGE_SHORT[i]} ${n > 0 ? '▲' : '▼'}${Math.abs(n)}`)));
        mark();
      },
      level(l) { lvl.textContent = `Lv. ${l}`; },
      xp(m) { const span = Math.max(1, m.xp_next - m.xp_from); xp.style.width = `${Math.min(100, (100 * (m.xp - m.xp_from)) / span)}%`; },
      // Release 28a (the owner: "exp bar should be seen filling up when i win a fight but it should happen very
      // quickly"): from where it was to where it is now, through each level gained (full, then empty again).
      async fill(level, from, to) {
        const width = (l, v) => `${Math.max(0, Math.min(100, (100 * (v - xpFor('', l))) / Math.max(1, xpFor('', l + 1) - xpFor('', l))))}%`;
        const go = (w, ms) => { xp.style.transition = `width ${ms}ms ease-out`; xp.style.width = w; return sleep(ms + 20); };
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) { let l = level; while (l < 100 && to >= xpFor('', l + 1)) l++; xp.style.transition = 'none'; xp.style.width = width(l, to); return; }
        let l = level;
        xp.style.transition = 'none'; xp.style.width = width(l, from); void xp.offsetWidth;
        while (l < 100 && to >= xpFor('', l + 1)) {
          await go('100%', 260);
          xp.classList.add('full'); await sleep(90); xp.classList.remove('full');
          l++; xp.style.transition = 'none'; xp.style.width = '0%'; void xp.offsetWidth;
        }
        await go(width(l, to), 380);
      },
    };
  }

  // Release 26c: each Dynamax Pokémon a Pokémon of its own (the server makes them the same way, src/wild.rs `DATA`):
  // every "<kind>-dynamax" a wild place lists, from its Pokémon, under its own name and rarity; it doesn't evolve.
  function dynamaxKinds(d) {
    for (const r of d.regions || []) for (const a of r.areas) for (const w of a.wild) {
      const base = w.p.endsWith('-dynamax') ? w.p.slice(0, -8) : '';
      if (!base || d.species[w.p] || !d.species[base]) continue;
      const b = d.species[base], great = b.legend || b.myth;
      d.species[w.p] = Object.assign({}, b, { name: `Dynamax ${b.name}`, dynamax: base, evolves: [], from: '', forms: [], female_form: '', baby: false, tier: 'divine', shiny_tier: 'divine' }); // (release 33a: Divine, with the Gigantamax)
    }
  }
  const isMax = (o) => !!o && (!!(D.species[o.sp] || {}).dynamax || /^Dynamax /.test(o.name || ''));
  // The red glow round a Dynamax Pokémon on the map.
  function maxGlow(x, y, now) {
    const p = 0.75 + 0.25 * Math.sin(now / 260), g = bg.createRadialGradient(x + 8, y + 6, 4, x + 8, y + 6, 30);
    g.addColorStop(0, `rgba(255,60,90,${0.42 * p})`); g.addColorStop(0.6, `rgba(230,30,80,${0.2 * p})`); g.addColorStop(1, 'rgba(200,20,60,0)');
    bg.fillStyle = g; bg.beginPath(); bg.ellipse(x + 8, y + 6, 30, 26, 0, 0, Math.PI * 2); bg.fill();
  }
  // Release 28d (the owner: "dont forget about pokemon size scalings and nuances in dna"): each Pokémon at its own size
  // (its size byte: 0.8 to 1.2 times its kind's height, as its own height says, src/wild/identity.rs `scaled`), and its
  // own rhythm from its DNA (where in its idle it is).
  // (release 30b: sizes shown wide, 0.7 to 1.3; release 34c: a female a little smaller, a male a little larger, as in battle)
  const indiv = (m) => (0.7 + 0.6 * ((m && m.size != null ? m.size : 128) / 255)) * (m && m.gender === 'f' ? 0.92 : m && m.gender === 'm' ? 1.03 : 1);
  const dnaSeed = (m) => (m && typeof m.dna === 'string' && m.dna.length >= 6 ? parseInt(m.dna.slice(0, 6), 16) % 9973 : 0);
  // Release 28b: the battle field's stage (static/wild-stage.js) and putting a Pokémon on it (HD, stood on its spot).
  function battleStage(field) {
    return window.WAStage ? window.WAStage.mount(field, { base: SPR, back: `${API}/back`, anim: `${API}/anim`, hd: `${API}/hd`, model: `${API}/model`, species: (dex) => byDex(dex), kind: (dex) => (MONS ? MONS.kind(dex) : 'walk'), body: (dex) => (MONS ? MONS.gait(dex).body : '') }) : null;
  }
  function setPic(stage, img, mon, side) {
    const back = side === 'me', dex = mon.pic || mon.dex;
    const old = () => spr(dex, { anim: true, back, shiny: mon.shiny }), still = () => spr(dex, { back, shiny: mon.shiny });
    if (stage) stage.set(img, { dex, shiny: mon.shiny, sp: mon.sp, max: isMax(mon), dna: mon.dna, size: mon.size, heft: mon.heft, nature: mon.nature, mint: mon.mint, pers: mon.pers, gender: mon.gender }, side, old, still); // (release 30a: its nature and personality too; 30b: its mint)
    else { img.onerror = () => { img.onerror = null; img.src = still(); }; img.src = old(); }
    paintSpinda(img, mon, back);
  }
  // Release 23i: which battle scene: the region (by the place, else the map), the kind of ground, the game's hour.
  const SCENE_REGION = ['verdant', 'ember', 'azure', 'frost', 'mire', 'volt', 'desert', 'celestial'];
  function sceneFor(areaId, m, legend) {
    let ri = (D.regions || []).findIndex((r) => r.areas.some((a) => a.id === areaId));
    const id = `${(m && m.id) || ''} ${areaId || ''}`;
    if (ri < 0) ri = /celestial|halo/.test(id) ? 7 : /solstice/.test(id) ? 6 : /volt|spark|underline|genesis/.test(id) ? 5 : /dusk|mire|gloam|barrow/.test(id) ? 4 : /frost|rime|snow|hoshi/.test(id) ? 3 : /azure|coast|tide|cove|lighthouse|grotto/.test(id) ? 2 : /ember|cinder|forge|sanctum/.test(id) ? 1 : 0;
    const biome = m && m.indoor ? 'indoor' : (m && m.dark) || /cave|depth|rimefang|barrow|underline|grotto|tunnel|mine/.test(areaId || '') ? 'cave'
      : /lake|shore|sea|bay|mirror|lagoon|reef|pool|port|fen|cove|tide/.test(areaId || '') ? 'water'
      : /forest|wood|grove|glade|taiga|pine/.test(areaId || '') ? 'forest' : 'open';
    return { region: SCENE_REGION[ri] || 'verdant', biome, hour: gameClock().h, place: areaId || (m && m.id) || '', legend: !!legend };
  }
  async function battle(events) {
    mode = 'battle';
    const B = S.battle;
    if (!B) { mode = 'world'; return; }
    let wild = B.wild;
    const m = map();
    snd.battle(B.npc ? 'trainer' : ['epic', 'celestial', 'divine'].includes(B.tier) || B.legend ? 'legend' : 'wild');
    const field = h('div', { class: `wb-field ${B.area} ${nightNow() && !m.dark ? 'night' : ''}` });
    const wx = h('span', { class: 'wb-wx', hidden: true });
    const setWeather = (w) => { field.dataset.wx = w || ''; wx.hidden = !w; wx.textContent = WEATHER[w] || ''; };
    const foeImg = h('img', { class: 'wb-sprite foe', alt: wild.name });
    const meImg = h('img', { class: 'wb-sprite me', alt: '' });
    foeImg.classList.toggle('dmax', isMax(wild));
    const foeHud = hud('foe'), meHud = hud('me');
    foeImg.id = 'wbFoeImg'; meImg.id = 'wbMeImg'; foeHud.el.dataset.img = 'wbFoeImg'; meHud.el.dataset.img = 'wbMeImg';
    const [rname, rcol] = RARITY[B.tier] || RARITY.common;
    const rarEl = h('span', { class: 'wb-rar', style: `--rc:${rcol}` }, wild.shiny ? `Shiny · ${rname}` : rname);
    field.append(h('div', { class: 'wb-wx-layer' }), h('div', { class: 'wb-plat foe' }), h('div', { class: 'wb-plat me' }), foeImg, meImg, foeHud.el, meHud.el, wx, rarEl);
    // A trainer's team (release 18b): a ball for each of their Pokémon, grey once it has fainted.
    const teamEl = h('div', { class: 'wb-team', 'aria-label': 'Their Team' });
    const showTeam = (left, down) => { if (!B.npc) return; teamEl.replaceChildren(...Array.from({ length: left }, () => h('i')), ...Array.from({ length: down }, () => h('i', { class: 'down' }))); teamEl.setAttribute('aria-label', `Their Team: ${left} Left`); };
    if (B.npc) { foeHud.el.append(teamEl); showTeam(B.foe_left || 1, B.foe_down || 0); }
    const text = h('p', { class: 'wb-text', 'aria-live': 'polite' });
    const menu = h('div', { class: 'wb-menu top' });
    const panel = h('div', { class: 'wb-panel' }, text, menu);
    const root = h('section', { class: 'wb', 'aria-label': 'Battle' }, field, panel);
    LAYER.append(root);
    const scene = window.WAScene ? window.WAScene.mount(field, sceneFor(B.area, m, B.legend || ['legendary', 'shiny_legendary', 'divine'].includes(B.tier))) : null; // release 23i
    const stage = battleStage(field); // release 28b
    foeHud.set(wild);
    setPic(stage, foeImg, wild, 'foe');
    setWeather(B.weather); foeHud.confused(B.foe_confused);
    let mineId = B.mine;
    const mine = () => S.party.find((p) => p.id === mineId) || (S.storage || []).find((p) => p.id === mineId);
    const xpShown = new Map(), levelShown = new Map(); // release 28a: where each Pokémon's EXP bar is in this battle
    const showMine = (mm) => { meImg.classList.remove('faint'); meImg.classList.toggle('dmax', isMax(mm)); setPic(stage, meImg, mm, 'me'); meHud.set(Object.assign({}, S.party.find((p) => p.id === mm.id) || (S.storage || []).find((p) => p.id === mm.id) || {}, mm)); }; // (release 28a: its EXP from the team's record; the battle's own has none)
    showMine(mine()); meHud.confused(B.me_confused);
    const syncTags = () => { const b = S.battle; if (!b) return; if (b.npc) showTeam(b.foe_left || 0, b.foe_down || 0); showField(field, b.field, meHud, foeHud); meHud.stages(b.me_stages); foeHud.stages(b.foe_stages); meHud.seeded(b.me_seeded); foeHud.seeded(b.foe_seeded); meHud.confused(b.me_confused); foeHud.confused(b.foe_confused); meHud.inLove(!!b.me_love); foeHud.inLove(!!b.foe_love); };
    syncTags();
    let lastType = 'normal';
    // Text: types out, waits a moment (a tap skips ahead).
    let skip = null;
    text.addEventListener('click', () => skip && skip());
    advanceHook = () => skip && skip();
    async function line(t, wait = 900) {
      if (!t) return;
      text.textContent = '';
      let k = 0, fast = false;
      await new Promise((res) => { skip = () => { fast = true; }; const iv = setInterval(() => { k = fast ? t.length : k + 2; text.textContent = t.slice(0, k); if (k >= t.length) { clearInterval(iv); res(); } }, 18); });
      await new Promise((res) => { const to = setTimeout(res, fast ? 250 : wait); skip = () => { clearTimeout(to); res(); }; });
      skip = null;
    }
    const sideImg = (s) => (s === 'me' ? meImg : foeImg), sideHud = (s) => (s === 'me' ? meHud : foeHud);
    const monOf = (side) => (side === 'me' ? mine() : wild);
    // Battle animations (release 13c): drawn on this device from the events, nothing more from the server.
    const FX = window.WAFX || null;
    const fxs = FX ? FX.stage(field, sideImg) : null;
    let lastMove = null;
    const lookOf = (mon) => { const s = mon && D.species[mon.sp]; if (!s) return null; return (mon.gender === 'f' && s.look_f) || s.look || null; };
    const fxo = (userSide, extra) => { const u = monOf(userSide), t = monOf(userSide === 'me' ? 'foe' : 'me'); return Object.assign({ user: userSide, target: userSide === 'me' ? 'foe' : 'me', userMon: u, targetMon: t, ulook: lookOf(u), tlook: lookOf(t), kind: u && D.species[u.sp], tkind: t && D.species[t.sp], uhp: sideHud(userSide).ratio ?? 1 }, extra); };
    const moveData = (slug, e) => (D.moves[slug] ? Object.assign({ slug }, D.moves[slug]) : { slug, type: e.type, cls: e.cls });
    const otherSide = (s) => (s === 'me' ? 'foe' : 'me');
    if (fxs) {
      // The speed button (normal, fast, skip; remembered on this device) and a tap on the field finishes an effect.
      const label = () => ({ normal: 'Speed: Normal', fast: 'Speed: Fast', skip: 'Speed: Skip' }[FX.settings.speed] || 'Speed: Normal');
      const spoken = () => `Animation speed: ${label().slice(7)}. Tap to change.`;
      const spd = h('button', { type: 'button', class: 'wb-speed', title: 'Animation Speed', 'aria-label': spoken(), onclick: (ev) => { ev.stopPropagation(); const order = ['normal', 'fast', 'skip']; FX.settings.speed = order[(order.indexOf(FX.settings.speed) + 1) % 3]; spd.textContent = label(); spd.setAttribute('aria-label', spoken()); } }, label());
      field.append(spd);
      field.addEventListener('click', () => FX.finish(fxs));
    }
    const asks = [], evos = [];
    let result = null;
    let ballEl = null;
    // An ability at work (release 18d): its name in a banner by the Pokémon, and its effect from its DNA.
    const abilityOf = (e) => {
      if (!e.text) return null;
      for (const side of ['me', 'foe']) { const m = monOf(side); if (m && m.ability && e.text.includes(`'s ${m.ability}`)) return side; }
      return null;
    };
    async function showAbility(side) {
      const m = monOf(side); if (!m) return;
      const tag = h('div', { class: `wb-abil ${side}` }, h('small', null, m.call || m.name), h('b', null, m.ability));
      field.append(tag); setTimeout(() => tag.remove(), 1500);
      if (FX) await FX.ability(fxs, fxo(side, {}));
    }
    // Release 19a (the owner: "dialogs after winning the battle is taking too long ... they must show outside (in the
    // map) instead as short phrases in quick succession like a hit counter"): once the battle is won or the Pokémon
    // caught, what follows (experience, levels, coins, Trainer Exp., badges...) isn't read out here. It pops up on the
    // map after the battle closes, a phrase at a time, and goes by itself.
    const later = [];
    // Release 23d (the owner: "there should be exp gain dialog after each pokemon fight in a trainer battle, all of
    // those must look like a hit counter that will occur only after the entire fight and that is the total count of all
    // exp gained by the pokemon and the trainer, we want every fight seemless"): no Exp. or level line stops a fight
    // any more, in any battle. The HUD's Exp. bar and level move by themselves; every Pokémon's Exp. and the Trainer
    // Exp. add up here, and once the fight is over the totals count up on the map, like a hit counter (`showTally`).
    const tally = { mons: new Map(), txp: 0, tlevel: 0 };
    function tallyAdd(e) {
      if (e.t === 'txp') { tally.txp += e.n || 0; return; }
      if (e.t === 'trainer_level') { tally.tlevel = Math.max(tally.tlevel, e.level || 0); return; }
      let m = tally.mons.get(e.mon);
      if (!m) { m = { id: e.mon, n: 0, from: 0, to: 0 }; tally.mons.set(e.mon, m); }
      if (e.t === 'xp') { m.n += e.n || 0; m.bonus = (m.bonus || 0) + (e.bonus || 0); } // (release 31c: a Lucky Bell's part, named)
      if (e.t === 'level') { if (!m.from) m.from = e.level - 1; m.to = e.level; }
    }
    const TALLIED = new Set(['xp', 'level', 'txp', 'trainer_level']);
    let winXp = null; // release 28a: where the battler's EXP ends after the win, for the bar to fill to
    function afterWin(e) {
      if (e.t === 'xp' && e.mon === mineId) winXp = e.xp;
      if (TALLIED.has(e.t)) { tallyAdd(e); return; }
      if (e.t === 'end') result = e.result;
      if (e.t === 'evolve') { evos.push(e); return; }
      if (e.t === 'learn_ask') asks.push(e);
      const s = shortLine(e); if (s) later.push({ text: s, t: e.t });
      if (e.t === 'end' && e.text) later.unshift(later.pop());
    }
    async function play(list) {
      const won = list.some((e) => e.t === 'end' && (e.result === 'won' || e.result === 'caught'));
      let cut = -1;
      if (won) list.forEach((e, i) => { if ((e.t === 'faint' && e.side === 'foe') || e.t === 'caught') cut = i; });
      for (const [i, e] of list.entries()) {
        if (won && i > cut) { afterWin(e); continue; }
        const abSide = abilityOf(e);
        if (abSide) await showAbility(abSide);
        switch (e.t) {
          case 'appear': snd.cry(wild, D.species[wild.sp]); await line(e.text, 1100); break;
          case 'foe_back': { if (FX) await FX.faint(fxs, foeImg); foeImg.style.opacity = '0'; await line(e.text, 800); break; }
          case 'foe_send': {
            wild = e.mon;
            const [rn, rc] = RARITY[wild.tier] || RARITY.common;
            rarEl.textContent = rn; rarEl.style.setProperty('--rc', rc);
            foeImg.classList.remove('faint'); foeImg.style.opacity = ''; foeImg.alt = wild.name;
            setPic(stage, foeImg, wild, 'foe'); foeImg.classList.toggle('dmax', isMax(wild));
            foeHud.set(wild); foeHud.stages([]); foeHud.confused(false); foeHud.seeded(false); foeHud.inLove(false);
            showTeam(e.left, e.down);
            snd.cry(wild, D.species[wild.sp]); if (FX) FX.sendIn(fxs, foeImg);
            await line(e.text, 900); break;
          }
          case 'send': { mineId = e.mon; const mm = mine(); if (mm) { showMine(mm); snd.cry(mm, D.species[mm.sp]); } meHud.confused(false); meHud.seeded(false); meHud.stages([]); if (FX) FX.sendIn(fxs, meImg); await line(e.text, 700); break; }
          case 'stat': { snd.stat(e.up); if (e.stages) sideHud(e.side).stages(e.stages); if (FX) FX.stat(fxs, fxo(otherSide(e.side), { up: e.up })); else fxStat(e.side, e.up); await line(e.text, 900); break; }
          case 'seeded': sideHud(e.side).seeded(true); fxRing(e.side, '#7fd858'); await line(e.text, 900); break;
          case 'cured': await line(e.text, 800); break;
          case 'mega': {
            // Release 23h: a burst of light, and the Mega in its place.
            const sp = D.species[e.sp] || {};
            const glow = h('div', { class: 'wb-mega', 'aria-hidden': 'true' }); field.append(glow);
            if (scene) scene.flash('mega');
            await sleep(matchMedia('(prefers-reduced-motion: reduce)').matches ? 50 : 650);
            setPic(stage, meImg, Object.assign({}, mine() || {}, { dex: sp.id, pic: sp.id, shiny: e.shiny, sp: e.sp }), 'me'); // (release 30a: still itself, Mega Evolved)
            if (FX && FX.sendIn) FX.sendIn(fxs, meImg);
            { const nm = meHud.el.querySelector('.wb-hud-top b'), mm = mine(); if (nm && !(mm && mm.nick)) nm.textContent = sp.name || nm.textContent; }
            setTimeout(() => glow.remove(), 900);
            await line(e.text, 1500); break;
          }
          case 'field': showField(field, e.field, meHud, foeHud); await line(e.text, 900); break;
          case 'protect': fxShield(e.side); await line(e.text, 900); break;
          case 'move': {
            lastType = e.type || 'normal';
            snd.move({ moveData: moveData(e.move, e), userMon: monOf(e.side), kind: monOf(e.side) && D.species[monOf(e.side).sp], side: e.side });
            if (FX) { const md = moveData(e.move, e); lastMove = { side: e.side, md }; await Promise.all([line(e.text, 600), FX.move(fxs, fxo(e.side, { type: e.type || md.type, move: e.move, moveData: md }))]); break; }
            const img = sideImg(e.side); img.classList.remove('lunge-me', 'lunge-foe'); void img.offsetWidth; img.classList.add(e.side === 'me' ? 'lunge-me' : 'lunge-foe'); await line(e.text, 700); break;
          }
          case 'hit': {
            const other = e.side;
            // A hit from a move lands with its impact; recoil, weather and the like just flash.
            let hs = 0;
            if (lastMove && e.eff != null && lastMove.side !== other) snd.hit({ moveData: lastMove.md, crit: e.crit, eff: e.eff, side: e.side });
            if (FX && lastMove && e.eff != null && lastMove.side !== other) { FX.impact(fxs, fxo(lastMove.side, { type: lastMove.md.type, move: lastMove.md.slug, moveData: lastMove.md, crit: e.crit, eff: e.eff })); hs = fxs.hitstopMs || 0; }
            else { const img = sideImg(other); img.classList.remove('hit'); void img.offsetWidth; img.classList.add('hit'); if (!FX && e.dmg) fxHit(other, lastType); if (!FX && e.crit) { field.classList.remove('shake'); void field.offsetWidth; field.classList.add('shake'); } }
            if (hs) await sleep(hs);
            if (e.dmg) popDamage(other, e.dmg, e.crit, e.eff);
            sideHud(other).hp(e.hp, e.max); await sleep(450); if (e.text) await line(e.text, 800); break;
          }
          case 'crit': await line(e.text, 800); break;
          case 'eff': { const tag = h('div', { class: `wb-eff ${e.eff > 1 ? 'up' : 'down'}`, style: e.side === 'me' ? 'left:22%;top:52%' : 'right:18%;top:18%' }, e.eff >= 4 ? 'Extremely Effective!' : e.eff > 1 ? 'Super Effective!' : 'Not Very Effective'); field.append(tag); setTimeout(() => tag.remove(), 1200); await line(e.text, 800); break; }
          case 'weather': setWeather(e.weather); await line(e.text, 1000); break;
          case 'confused': sideHud(e.side).confused(!e.off); await line(e.text, 900); break;
          case 'infatuated': sideHud(e.side).inLove(true); await line(e.text, 900); break;
          case 'immune': snd.ui('fizzle'); if (FX && lastMove) FX.fizzle(fxs, fxo(lastMove.side, { moveData: lastMove.md })); await line(e.text, 900); break;
          case 'heal': sideHud(e.side).hp(e.hp, e.max); if (e.status_cleared) sideHud(e.side).status(''); await sleep(350); if (e.text) await line(e.text, 800); break;
          case 'status': sideHud(e.side).status(e.status); if (e.status) { snd.status(e.status); if (FX) FX.status(fxs, fxo(otherSide(e.side), { ail: e.status })); else fxRing(e.side, STATUS_C[e.status] || '#fff'); } await line(e.text, 900); break;
          case 'faint': snd.ui('faint'); if (FX) await FX.faint(fxs, sideImg(e.side)); sideImg(e.side).classList.add('faint'); await sleep(FX ? 150 : 450); await line(e.text, 1000); break;
          case 'throw': {
            snd.ui('throw');
            ballEl = h('div', { class: 'wb-ball', style: `--bc:${BALL_C[e.ball] || '#e33'};left:18%;bottom:30%` });
            field.append(ballEl);
            const fr = foeImg.getBoundingClientRect(), fl = field.getBoundingClientRect();
            const tx = fr.left + fr.width / 2 - fl.left - 11, ty = fr.top + fr.height * 0.6 - fl.top - 11;
            const startX = fl.width * 0.18, startY = fl.height * 0.7 - 11;
            await ballEl.animate([{ transform: `translate(0,0)` }, { transform: `translate(${(tx - startX) / 2}px, ${ty - startY - 80}px) rotate(360deg)` }, { transform: `translate(${tx - startX}px, ${ty - startY}px) rotate(720deg)` }], { duration: 650, easing: 'ease-out', fill: 'forwards' }).finished;
            ballEl.style.left = `${tx}px`; ballEl.style.top = `${ty}px`; ballEl.style.bottom = 'auto'; ballEl.getAnimations().forEach((a) => a.cancel());
            foeImg.classList.add('into-ball');
            await line(e.text, 400);
            break;
          }
          case 'shake': {
            if (e.crit) await line('A critical capture!', 700);
            for (let i = 0; i < e.shakes; i++) { await sleep(350); snd.ui('shake'); ballEl.classList.remove('wobble'); void ballEl.offsetWidth; ballEl.classList.add('wobble'); await sleep(600); }
            await sleep(300);
            if (e.caught) { const st = h('div', { class: 'wb-stars', style: `left:${ballEl.style.left};top:${parseFloat(ballEl.style.top) - 20}px` }, '✦ ✦ ✦'); field.append(st); }
            else { snd.ui('pop'); ballEl.remove(); ballEl = null; foeImg.classList.remove('into-ball'); flash(field); }
            break;
          }
          case 'caught': await line(e.text, 1400); break;
          case 'xp': tallyAdd(e); if (e.mon === mineId) { const mm = mine(); if (mm) { const from = xpShown.get(mm.id) ?? mm.xp; xpShown.set(mm.id, e.xp); await meHud.fill(levelShown.get(mm.id) ?? mm.level, from, e.xp); let l = levelShown.get(mm.id) ?? mm.level; while (l < 100 && e.xp >= xpFor('', l + 1)) l++; levelShown.set(mm.id, l); } } break;
          case 'level': tallyAdd(e); if (e.mon === mineId) { meHud.level(e.level); meHud.hp(e.hp, e.max); } break;
          case 'txp': case 'trainer_level': tallyAdd(e); break;
          case 'learn_ask': asks.push(e); await line(e.text, 1000); break;
          case 'evolve': evos.push(e); break;
          case 'evolve_ask': await line(e.text, 1000); break;
          case 'switch_needed': break;
          case 'end': result = e.result; if (e.text) await line(e.text, 1200); break;
          default: if (e.text) await line(e.text, 900);
        }
      }
      // Release 28a (the owner: "exp bar should be seen filling up when i win a fight but it should happen very
      // quickly"): the win's EXP fills the bar before the battle closes.
      if (won && winXp != null) {
        const mm = mine();
        if (mm) {
          // (The save may already hold the new EXP: start from what this battle added, taken off again.)
          const gained = (tally.mons.get(mm.id) || { n: 0 }).n;
          const from = xpShown.has(mm.id) ? xpShown.get(mm.id) : Math.max(0, winXp - gained);
          let lv = levelShown.get(mm.id) ?? 1; if (!levelShown.has(mm.id)) while (lv < 100 && from >= xpFor('', lv + 1)) lv++;
          xpShown.set(mm.id, winXp); await meHud.fill(lv, from, winXp); await sleep(250);
        }
        winXp = null;
      }
    }
    function flash(where) { const f = h('div', { class: 'wb-flash' }); where.append(f); setTimeout(() => f.remove(), 400); }
    // Light battle drawing (the owner, 21 Nov 2026): a burst in the move's colour where it lands, a ring when a
    // condition takes hold, arrows when a stat moves. Small, short, and nothing at all with reduced motion.
    function at(side) { const img = sideImg(side), fr = field.getBoundingClientRect(), r = img.getBoundingClientRect(); return [r.left - fr.left + r.width / 2, r.top - fr.top + r.height * 0.55, r.width, r.height]; }
    function fxHit(side, type) {
      const [x, y, w] = at(side), c = TYPE_C[type] || '#ffffff', size = Math.max(60, Math.min(160, w * 0.8));
      const burst = h('div', { class: 'wb-fx burst', style: `left:${x}px;top:${y}px;--c:${c};--z:${size}px` });
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.random() * 0.6, d = size * (0.55 + Math.random() * 0.25); burst.append(h('i', { style: `--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px` })); }
      field.append(burst); setTimeout(() => burst.remove(), 600);
    }
    function fxShield(side) { const [x, y, w, hh] = at(side); const s = h('div', { class: 'wb-fx shield', style: `left:${x}px;top:${y}px;--w:${Math.max(80, w * 1.1)}px;--h:${Math.max(80, hh * 1.1)}px` }); field.append(s); setTimeout(() => s.remove(), 900); }
    function fxRing(side, c) { const [x, y, w] = at(side); const r = h('div', { class: 'wb-fx ring', style: `left:${x}px;top:${y}px;--c:${c};--z:${Math.max(70, Math.min(170, w * 0.9))}px` }); field.append(r); setTimeout(() => r.remove(), 700); }
    function fxStat(side, up) { const [x, y, w, hh] = at(side); const a = h('div', { class: `wb-fx arrows ${up ? 'up' : 'down'}`, style: `left:${x}px;top:${y}px;--w:${Math.max(60, w * 0.7)}px;--h:${Math.max(60, hh * 0.8)}px` }); field.append(a); setTimeout(() => a.remove(), 800); }
    // The damage, floating up from the Pokémon that took it.
    function popDamage(side, n, crit, eff) {
      const img = sideImg(side), fr = field.getBoundingClientRect(), r = img.getBoundingClientRect();
      const d = h('div', { class: `wb-dmg ${crit ? 'crit' : ''} ${eff > 1 ? 'up' : eff < 1 ? 'down' : ''}`, style: `left:${r.left - fr.left + r.width / 2}px;top:${r.top - fr.top + r.height * 0.25}px` }, `-${n}`);
      field.append(d); setTimeout(() => d.remove(), 1000);
    }
    async function act(body) {
      menu.replaceChildren();
      let j;
      try { j = await api('act', Object.assign({ turn: S.battle ? S.battle.turn : 0 }, body)); } catch (e) { await line(e.message, 1200); try { await api('save'); } catch (_) { /* keep what we have */ } if (!S.battle) return finish(); return S.battle.must_switch ? switchMenu(true) : choose(); }
      await play(j.events || []);
      if (result || !S.battle) return finish();
      syncTags();
      if (S.battle.must_switch) return switchMenu(true);
      return choose();
    }
    function opt(label, sub, cls, on, disabled) { return h('button', { type: 'button', class: `wb-opt ${cls || ''}`, onclick: on, disabled }, h('b', null, label), sub ? h('small', null, sub) : null); }
    function choose() {
      const mm = mine();
      text.textContent = `What will ${mm ? mm.call || mm.name : 'you'} do?`;
      const balls = BALLS.reduce((n, b) => n + ((S.items || {})[b] || 0), 0);
      menu.className = 'wb-menu top';
      menu.replaceChildren(
        opt('Fight', 'Choose A Move', 'fight', fightMenu),
        ...(S.battle && S.battle.npc ? [] : [opt('Catch', `${balls} Ball${balls === 1 ? '' : 's'}`, 'catch', catchMenu)]),
        opt('Items', 'Heal Your Pokémon', 'items', itemMenu),
        // Release 18b (the owner: "players and enemies must be able to switch pokemon at any given time").
        opt('Pokémon', 'Switch', 'swap', () => switchMenu(false), !S.party.some((p) => p.hp > 0 && p.id !== mineId)),
        ...(S.battle && S.battle.npc ? [] : [opt('Run', 'Get Away', 'run', () => act({ kind: 'run' }))]),
      );
      menu.querySelector('button').focus();
    }
    function backBtn() { return opt('Back', null, 'run wb-back', choose); }
    // Release 23h: with a Mega Stone, once a battle, Mega Evolve before the move (pick it, then the move).
    let megaPick = '';
    function fightMenu() {
      const mm = mine(); menu.className = 'wb-menu';
      const noPP = mm.moves.every((x) => x.pp === 0);
      const canMega = (S.items || {})['mega-stone'] > 0 && S.battle && !S.battle.mega_used && !mm.mega && (mm.megas || []).length;
      if (!canMega) megaPick = '';
      const go = (slot) => { const mega = megaPick; megaPick = ''; return act(Object.assign({ kind: 'fight', slot }, mega ? { mega } : {})); };
      const megaBtns = canMega ? mm.megas.map((f) => {
        const s = D.species[f] || {}, on = megaPick === f;
        const b = opt(on ? `✓ ${s.name || 'Mega Evolve'}` : (mm.megas.length > 1 ? s.name || 'Mega Evolve' : 'Mega Evolve'), on ? 'Now Pick A Move' : 'Once This Battle', 'mega', () => { megaPick = on ? '' : f; fightMenu(); });
        b.setAttribute('aria-pressed', String(on)); return b;
      }) : [];
      menu.replaceChildren(...megaBtns, ...(noPP ? [opt('Struggle', 'No PP Left In Any Move', 'fight', () => go(0))] : mm.moves.map((x, i) => {
        const b = opt(x.sig ? `★ ${x.name}` : x.name, `${title(x.type)} · ${CLS[x.cls] || ''} · PP ${x.pp}/${x.max}`, x.sig ? 'sig' : '', () => go(i), x.pp === 0);
        b.title = `${title(x.type)} · ${CLS[x.cls] || ''}${x.power ? ` · Power ${x.power}` : ''} · PP ${x.pp}/${x.max}`;
        b.style.setProperty('--oc', TYPE_C[x.type] || '#888'); return b;
      })), backBtn());
    }
    function catchMenu() {
      menu.className = 'wb-menu';
      const list = BALLS.filter((b) => (S.items || {})[b] > 0);
      if (!list.length) { text.textContent = 'You have no balls left. Buy more at the Pokémart in Pinewood Village.'; menu.replaceChildren(backBtn()); return; }
      menu.replaceChildren(...list.map((b) => { const it = META.items.find((i) => i.key === b); const o = opt(it ? it.name : b, `You Have ${S.items[b]}`, 'catch', () => act({ kind: 'catch', ball: b })); o.style.setProperty('--oc', BALL_C[b]); return o; }), backBtn());
    }
    function itemMenu() {
      // Release 18a: every healing item in the bag that would help someone on the team, the one out first; then who.
      menu.className = 'wb-menu';
      const team = [...S.party].sort((a, b) => (b.id === mineId) - (a.id === mineId));
      const helps = (k, p) => (p.uses || []).some((u) => u[0] === k);
      const list = BATTLE_ITEMS.filter((k) => (S.items || {})[k] > 0 && team.some((p) => helps(k, p)));
      if (!list.length) { text.textContent = Object.keys(S.items || {}).some((k) => BATTLE_ITEMS.includes(k)) ? 'None of your items would help right now.' : 'You have no healing items. The Pokémart sells Potions.'; menu.replaceChildren(backBtn()); return; }
      const who = (k) => {
        const fit = team.filter((p) => helps(k, p));
        if (fit.length === 1 && fit[0].id === mineId) return act({ kind: 'item', item: k, mon: mineId });
        text.textContent = `Use the ${itemName(k)} on…`;
        menu.replaceChildren(...team.map((p) => opt(p.call || p.name, `${p.id === mineId ? 'Out Now · ' : ''}HP ${p.hp}/${p.max}${p.status ? ` · ${STATUS[p.status]}` : ''}`, 'items', () => act({ kind: 'item', item: k, mon: p.id }), !helps(k, p))), opt('Back', null, 'run wb-back', itemMenu));
      };
      text.textContent = 'Which item?';
      menu.replaceChildren(...list.map((k) => { const o = opt(itemName(k), `You Have ${S.items[k]}`, 'items wb-itm', () => who(k)); o.prepend(itemIcon(k)); return o; }), backBtn());
    }
    function switchMenu(forced) {
      text.textContent = forced ? 'Choose a Pokémon to send out.' : 'Switch to which Pokémon? It takes your turn.';
      menu.className = 'wb-menu';
      menu.replaceChildren(...S.party.filter((p) => p.hp > 0 && p.id !== mineId).map((p) => { const o = opt(p.call || p.name, `Lv. ${p.level} · HP ${p.hp}/${p.max}${p.status ? ` · ${STATUS[p.status]}` : ''}`, 'swap wb-itm', () => act({ kind: 'switch', mon: p.id })); o.prepend(h('img', { class: 'wb-mini', src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '' })); return o; }), forced ? null : backBtn());
    }
    async function finish() {
      advanceHook = null;
      snd.endBattle(result);
      await sleep(300);
      root.style.transition = 'opacity .35s'; root.style.opacity = '0'; await sleep(360); root.remove();
      const counting = showTally(tally);
      if (later.length) { const rest = later.splice(0); setTimeout(() => mapPops(rest), counting); }
      for (const e of evos) await evolveScene(e);
      await askEvolutions();
      for (const a of S.learn || []) await learnScene(a);
      // Lost every battle: the trainer stays right here and walks back to the Poké Center (the owner, 21 Nov 2026).
      if (result === 'lost') restWarned = true;
      updateHud();
      mode = 'world';
    }
    await play(events);
    if (S.battle && S.battle.must_switch) switchMenu(true); else if (S.battle) choose(); else { result = result || 'won'; await finish(); }
  }

  // ---------------------------------------------------------------- trainer battles, 3 against 3 (release 10h)
  // The owner's brief: both choose three in private, then each turn a move, a switch (2 a battle) or surrender; the
  // server plays every turn (src/wild/pvp.rs) and this screen shows it. It polls once a second; reloading the page
  // brings the battle back.
  let pvpOpen = false;
  async function pvpFetch(since) {
    const r = await fetch(`${API}/pvp?since=${since || 0}`, { credentials: 'same-origin' });
    const j = await r.json(); if (!r.ok) throw new Error(j.error || 'No connection.'); return j;
  }
  async function openPvp() {
    if (pvpOpen) return;
    pvpOpen = true;
    let first; try { first = await pvpFetch(0); } catch (_) { pvpOpen = false; return; }
    if (first.none || mode === 'battle') { pvpOpen = false; return; }
    closeAsk(); held.clear(); pathQueue = [];
    const before = mode === 'pvp' ? 'world' : 'world'; mode = 'pvp';
    snd.battle('trainer');
    let V = first.pvp, lastTurn = -1, playing = false, picks = [], gone = false;
    const played = new Set();
    const root = h('section', { class: 'wb pvp', 'aria-label': 'Trainer Battle' });
    const top = h('div', { class: 'pv-top' }), field = h('div', { class: 'wb-field meadow' }), text = h('p', { class: 'wb-text', 'aria-live': 'polite' }), menu = h('div', { class: 'wb-menu top' });
    const foeImg = h('img', { class: 'wb-sprite foe', alt: '' }), meImg = h('img', { class: 'wb-sprite me', alt: '' });
    const foeHud = hud('foe'), meHud = hud('me');
    field.append(h('div', { class: 'wb-plat foe' }), h('div', { class: 'wb-plat me' }), foeImg, meImg, foeHud.el, meHud.el);
    const stage = battleStage(field); // release 28b
    root.append(top, field, h('div', { class: 'wb-panel' }, text, menu));
    LAYER.append(root);
    if (window.WAScene) window.WAScene.mount(field, sceneFor('', map(), false)); // release 23i
    const secs = () => Math.max(0, Math.round(V.deadline - V.now - (performance.now() - fetchedAt) / 1000));
    let fetchedAt = performance.now();
    const balls = (list, n, known) => h('span', { class: 'pv-balls' }, [0, 1, 2].map((i) => { const k = known[i]; return h('i', { class: k ? (k.fainted || k.hp === 0 ? 'out' : 'in') : 'unknown', title: k ? k.name : 'Not Seen Yet' }); }));
    function header() {
      const t = secs();
      top.replaceChildren(
        h('div', { class: 'pv-side' }, h('b', null, V.me.name), balls(null, 3, V.me.team)),
        h('div', { class: 'pv-mid' }, h('b', null, V.phase === 'team' ? 'Choose Your Team' : V.phase === 'done' ? 'Battle Over' : `Turn ${V.turn}`), V.phase !== 'done' ? h('small', { class: t <= 10 ? 'warn' : '' }, `${t}s`) : null,
          V.foe.id ? h('button', { type: 'button', class: 'pv-chat', onclick: () => openChat(V.foe.id, V.foe.name) }, 'Chat') : null),
        h('div', { class: 'pv-side foe' }, h('b', null, V.foe.name), balls(null, 3, (V.foe.team || V.foe.seen || []).slice().sort((a, b) => (a.idx ?? 0) - (b.idx ?? 0)))));
    }
    const monById = (side, idx) => (side === 'me' ? V.me.team[idx] : (V.foe.team ? V.foe.team[idx] : (V.foe.seen || []).find((x) => x.idx === idx)));
    function showSide(side, m) {
      if (!m) return;
      const img = side === 'me' ? meImg : foeImg;
      img.classList.remove('faint');
      setPic(stage, img, m, side);
      (side === 'me' ? meHud : foeHud).set(Object.assign({ xp: 0, xp_from: 0, xp_next: 1 }, m));
    }
    function sync() {
      if (V.phase === 'team') return;
      showSide('me', V.me.team[V.me.active]);
      if (V.foe.active) showSide('foe', V.foe.active);
    }
    let skip = null;
    text.addEventListener('click', () => skip && skip());
    async function line(t, wait = 850) {
      if (!t) return;
      text.textContent = '';
      let k = 0, fast = false;
      await new Promise((res) => { skip = () => { fast = true; }; const iv = setInterval(() => { k = fast ? t.length : k + 2; text.textContent = t.slice(0, k); if (k >= t.length) { clearInterval(iv); res(); } }, 16); });
      await new Promise((res) => { const to = setTimeout(res, fast ? 200 : wait); skip = () => { clearTimeout(to); res(); }; });
      skip = null;
    }
    const sideImg = (s) => (s === 'me' ? meImg : foeImg), sideHud = (s) => (s === 'me' ? meHud : foeHud);
    const monOf = (side) => (side === 'me' ? V.me.team[V.me.active] : V.foe.active);
    // Battle animations (release 13c): drawn on this device from the events, nothing more from the server.
    const FX = window.WAFX || null;
    const fxs = FX ? FX.stage(field, sideImg) : null;
    let lastMove = null;
    const lookOf = (mon) => { const s = mon && D.species[mon.sp]; if (!s) return null; return (mon.gender === 'f' && s.look_f) || s.look || null; };
    const fxo = (userSide, extra) => { const u = monOf(userSide), t = monOf(userSide === 'me' ? 'foe' : 'me'); return Object.assign({ user: userSide, target: userSide === 'me' ? 'foe' : 'me', userMon: u, targetMon: t, ulook: lookOf(u), tlook: lookOf(t), kind: u && D.species[u.sp], tkind: t && D.species[t.sp], uhp: sideHud(userSide).ratio ?? 1 }, extra); };
    const moveData = (slug, e) => (D.moves[slug] ? Object.assign({ slug }, D.moves[slug]) : { slug, type: e.type, cls: e.cls });
    const otherSide = (s) => (s === 'me' ? 'foe' : 'me');
    if (fxs) {
      // The speed button (normal, fast, skip; remembered on this device) and a tap on the field finishes an effect.
      const label = () => ({ normal: 'Speed: Normal', fast: 'Speed: Fast', skip: 'Speed: Skip' }[FX.settings.speed] || 'Speed: Normal');
      const spoken = () => `Animation speed: ${label().slice(7)}. Tap to change.`;
      const spd = h('button', { type: 'button', class: 'wb-speed', title: 'Animation Speed', 'aria-label': spoken(), onclick: (ev) => { ev.stopPropagation(); const order = ['normal', 'fast', 'skip']; FX.settings.speed = order[(order.indexOf(FX.settings.speed) + 1) % 3]; spd.textContent = label(); spd.setAttribute('aria-label', spoken()); } }, label());
      field.append(spd);
      field.addEventListener('click', () => FX.finish(fxs));
    }
    async function play(events) {
      for (const e of events) {
        switch (e.t) {
          case 'send': { const m = monById(e.side, e.index); if (m) showSide(e.side, Object.assign({}, m, e.side === 'me' ? { hp: m.max } : {})); await line(e.text, 800); break; }
          case 'move': {
            snd.move({ moveData: moveData(e.move, e), userMon: monOf(e.side), kind: monOf(e.side) && D.species[monOf(e.side).sp], side: e.side });
            if (FX) { const md = moveData(e.move, e); lastMove = { side: e.side, md }; await Promise.all([line(e.text, 550), FX.move(fxs, fxo(e.side, { type: e.type || md.type, move: e.move, moveData: md }))]); break; }
            const img = sideImg(e.side); img.classList.remove('lunge-me', 'lunge-foe'); void img.offsetWidth; img.classList.add(e.side === 'me' ? 'lunge-me' : 'lunge-foe'); await line(e.text, 650); break;
          }
          case 'hit': {
            let hs = 0;
            if (lastMove && e.eff != null && lastMove.side !== e.side) snd.hit({ moveData: lastMove.md, crit: e.crit, eff: e.eff, side: e.side });
            if (FX && lastMove && e.eff != null && lastMove.side !== e.side) { FX.impact(fxs, fxo(lastMove.side, { type: lastMove.md.type, move: lastMove.md.slug, moveData: lastMove.md, crit: e.crit, eff: e.eff })); hs = fxs.hitstopMs || 0; }
            else { const img = sideImg(e.side); img.classList.remove('hit'); void img.offsetWidth; img.classList.add('hit'); if (!FX && e.crit) { field.classList.remove('shake'); void field.offsetWidth; field.classList.add('shake'); } }
            if (hs) await sleep(hs);
            sideHud(e.side).hp(e.hp, e.max); await sleep(420); if (e.text) await line(e.text, 750); break;
          }
          case 'heal': sideHud(e.side).hp(e.hp, e.max); await sleep(300); if (e.text) await line(e.text, 750); break;
          case 'status': sideHud(e.side).status(e.status); await line(e.text, 850); break;
          case 'stat': if (e.stages) sideHud(e.side).stages(e.stages); await line(e.text, 850); break;
          case 'seeded': sideHud(e.side).seeded(true); await line(e.text, 850); break;
          case 'confused': sideHud(e.side).confused(!e.off); await line(e.text, 800); break;
          case 'infatuated': sideHud(e.side).inLove(true); await line(e.text, 800); break;
          case 'faint': snd.ui('faint'); if (FX) await FX.faint(fxs, sideImg(e.side)); sideImg(e.side).classList.add('faint'); await sleep(FX ? 120 : 400); await line(e.text, 900); break;
          case 'weather': field.dataset.wx = e.weather || ''; await line(e.text, 900); break;
          case 'field': showField(field, e.field, meHud, foeHud); await line(e.text, 850); break;
          case 'end': await line(e.text, 1200); break;
          default: if (e.text) await line(e.text, 800);
        }
      }
    }
    const opt = (label, sub, cls, on, disabled) => h('button', { type: 'button', class: `wb-opt ${cls || ''}`, onclick: on, disabled }, h('b', null, label), sub ? h('small', null, sub) : null);
    async function send(body) {
      menu.replaceChildren(); text.textContent = 'Sending…';
      try { const j = await api('pvp', body); V = j.pvp; fetchedAt = performance.now(); } catch (e) { await line(e.message, 1200); }
      render();
    }
    function teamPicker() {
      field.hidden = true;
      const list = S.party.filter((p) => !p.away);
      const ready = h('button', { type: 'button', class: 'wa-btn', disabled: picks.length !== 3, onclick: () => send({ op: 'team', ids: picks }) }, picks.length === 3 ? 'Ready' : `Choose ${3 - picks.length} More`);
      menu.className = 'pv-pick';
      text.textContent = V.me.chose ? `Waiting for ${V.foe.name} to choose…` : `Choose 3 Pokémon in the order they'll go out. ${V.foe.name} won't see them until they're sent out.`;
      if (V.me.chose) { menu.replaceChildren(); return; }
      menu.replaceChildren(h('div', { class: 'pv-grid' }, list.map((p) => {
        const n = picks.indexOf(p.id);
        return h('button', { type: 'button', class: `pv-mon ${n >= 0 ? 'on' : ''}`, 'aria-pressed': String(n >= 0), onclick: () => { if (n >= 0) picks.splice(n, 1); else if (picks.length < 3) picks.push(p.id); render(); } },
          n >= 0 ? h('em', null, String(n + 1)) : null, h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '' }), h('b', null, p.call || p.name, gsym(p)), h('small', null, `Lv. ${p.level}`));
      })), ready);
    }
    function choose() {
      const m = V.me.team[V.me.active];
      menu.className = 'wb-menu top';
      if (V.me.chose) { text.textContent = `Waiting for ${V.foe.name}…`; menu.replaceChildren(opt('Surrender', 'Give Up The Battle', 'run', surrender)); return; }
      text.textContent = `What will ${m.call || m.name} do?`;
      menu.replaceChildren(
        opt('Fight', 'Choose A Move', 'fight', fightMenu),
        opt('Switch', `${V.me.switches_left} Of 2 Left`, 'items', switchMenu, V.me.switches_left === 0 || V.me.team.filter((x, i) => i !== V.me.active && x.hp > 0).length === 0),
        opt('Surrender', 'Give Up The Battle', 'run', surrender));
    }
    function fightMenu() {
      const m = V.me.team[V.me.active];
      menu.className = 'wb-menu';
      const back = opt('Back', null, 'run wb-back', choose);
      const noPP = m.moves.every((x) => x.pp === 0);
      menu.replaceChildren(...(noPP ? [opt('Struggle', 'No PP Left In Any Move', 'fight', () => send({ op: 'act', turn: V.turn, choice: { kind: 'move', slot: 0 } }))] : m.moves.map((x, i) => {
        const b = opt(x.name, `${title(x.type)} · ${CLS[x.cls] || ''} · PP ${x.pp}/${x.max}`, '', () => send({ op: 'act', turn: V.turn, choice: { kind: 'move', slot: i } }), x.pp === 0);
        b.style.setProperty('--oc', TYPE_C[x.type] || '#888'); return b;
      })), back);
    }
    function switchMenu() {
      menu.className = 'wb-menu';
      text.textContent = `Choose a Pokémon to switch in. You have ${V.me.switches_left} of your 2 switches left.`;
      menu.replaceChildren(...V.me.team.map((x, i) => (i === V.me.active || x.hp === 0 ? null : opt(x.name, `Lv. ${x.level} · HP ${x.hp}/${x.max}`, 'items', () => send({ op: 'act', turn: V.turn, choice: { kind: 'switch', to: i } })))), opt('Back', null, 'run wb-back', choose));
    }
    function surrender() {
      menu.className = 'wb-menu';
      text.textContent = 'Give up this battle? It counts as a loss.';
      menu.replaceChildren(opt('Surrender', 'Yes, Give Up', 'run', () => send({ op: 'act', turn: V.turn, choice: { kind: 'surrender' } })), opt('Keep Fighting', null, 'fight', choose));
    }
    function results() {
      const won = V.winner === 'me', none = V.winner === 'none';
      snd.endBattle(won ? 'won' : none ? '' : 'lost');
      const dur = V.duration || 0;
      const card = (name, team) => h('div', { class: 'pv-team' }, h('b', null, name), h('div', null, (team || []).map((m) => h('span', { class: `pv-rmon ${m.hp === 0 ? 'out' : ''}` }, heroPic(m.pic || m.dex, m.shiny, m.name, m), h('small', null, `${m.name} · ${m.hp === 0 ? 'Fainted' : `${m.hp}/${m.max} HP`}`)))));
      const box = h('div', { class: 'pv-result' },
        h('h2', { class: won ? 'win' : none ? '' : 'lose' }, won ? 'You Won!' : none ? 'No Winner' : 'You Lost'),
        h('p', null, V.reason),
        h('dl', { class: 'wm-facts' }, h('dt', null, 'Turns'), h('dd', null, String(Math.max(0, V.turns - (V.reason.includes('surrender') || V.reason.includes('in time') ? 1 : 0)))), h('dt', null, 'Time'), h('dd', null, `${Math.floor(dur / 60)} min ${dur % 60} s`),
          h('dt', null, 'Pokémon Left'), h('dd', null, `${V.me.left} (you) · ${V.foe.left} (${V.foe.name})`), h('dt', null, 'Knock-Outs'), h('dd', null, `${V.kos[0]} (you) · ${V.kos[1]} (${V.foe.name})`)),
        card(`Your Team`, V.me.team), card(`${V.foe.name}'s Team`, V.foe.team),
        (V.rewards || []).length ? h('div', { class: 'pv-rewards' }, h('b', null, 'Rewards'), h('ul', null, V.rewards.map((r) => h('li', null, r)))) : null,
        h('button', { type: 'button', class: 'wa-btn', onclick: async () => { try { await api('pvp', { op: 'close' }); } catch (_) { /* closes anyway */ } finish(); } }, 'Back To The Map'));
      menu.replaceChildren(); text.textContent = '';
      root.append(box);
    }
    async function render() {
      header();
      if (V.phase === 'team') { teamPicker(); return; }
      field.hidden = false;
      if (playing) return;
      // New turns to show.
      const fresh = (V.log || []).filter((b) => !played.has(`${b.turn}|${b.events.length}|${(b.events[0] || {}).text}`));
      if (fresh.length) {
        playing = true; menu.replaceChildren();
        if (lastTurn < 0 && fresh.length > 1) { // reloaded mid-battle: no need to replay everything
          fresh.slice(0, -1).forEach((b) => played.add(`${b.turn}|${b.events.length}|${(b.events[0] || {}).text}`));
          sync();
        }
        for (const b of fresh.slice(lastTurn < 0 && fresh.length > 1 ? -1 : 0)) {
          played.add(`${b.turn}|${b.events.length}|${(b.events[0] || {}).text}`);
          await play(b.events); lastTurn = b.turn;
        }
        playing = false;
        if (gone) return;
        sync();
      } else if (lastTurn < 0) { sync(); lastTurn = 0; }
      if (V.phase === 'done') { if (!root.querySelector('.pv-result')) results(); return; }
      if (!menu.children.length || V.me.chose) choose();
    }
    function finish() {
      gone = true; clearInterval(poll); root.remove(); pvpOpen = false; mode = before; updateHud(); snd.endBattle('');
      api('save').then(() => { updateHud(); playLater(); }).catch(() => {});
    }
    let busy = false;
    const poll = setInterval(async () => {
      if (busy || gone) return; busy = true;
      try { const j = await pvpFetch(Math.max(0, lastTurn)); if (j.none) { finish(); return; } const before2 = `${V.turn}|${V.phase}|${V.me.chose}|${V.foe.chose}|${(V.log || []).length}`; V = j.pvp; fetchedAt = performance.now(); const after = `${V.turn}|${V.phase}|${V.me.chose}|${V.foe.chose}|${(V.log || []).length}`; if (after !== before2 || V.phase === 'team') render(); else header(); } catch (_) { /* next second */ } finally { busy = false; }
    }, 1000);
    render();
  }

  // The owner (21 Nov 2026): "There should be no force evolution. Trainer will decide whether they would like a
  // pokemon to go through evolution or decline."
  async function askEvolutions() {
    for (let guard = 0; guard < 12 && (S.evolutions || []).length; guard++) {
      const o = S.evolutions[0];
      const yes = await new Promise((resolve) => {
        const box = h('div', { class: 'wa-ask', role: 'dialog', 'aria-label': 'Evolution' },
          h('div', { class: 'wa-ask-pics' }, heroPic(o.pic || o.dex, o.shiny, o.name, o), h('span', null, '→'), h('img', { class: 'into hd', src: `${SPR}/other/home/${o.shiny ? 'shiny/' : ''}${o.into_dex}.png`, alt: o.into_name, onerror: (e) => { e.target.onerror = null; e.target.classList.remove('hd'); e.target.src = spr(o.into_dex, { shiny: o.shiny }); } })),
          h('b', null, `${o.name} is ready to evolve!`),
          h('p', null, `Evolve ${o.name} into ${o.into_name}? If you choose Not Now, you'll be asked again when it levels up.`),
          h('div', { class: 'wa-ask-row' },
            h('button', { type: 'button', class: 'wa-btn', onclick: () => { box.remove(); resolve(true); } }, 'Evolve'),
            h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => { box.remove(); resolve(false); } }, 'Not Now')));
        LAYER.append(box); box.querySelector('button').focus();
      });
      let j; try { j = await api('evolve_answer', { mon: o.mon, yes }); } catch (e) { toast(e.message); break; }
      const evo = (j.events || []).find((x) => x.t === 'evolve');
      if (evo) { await evolveScene(evo); for (const a of S.learn || []) await learnScene(a); } else (j.events || []).forEach((x) => x.text && toast(x.text));
      updateHud();
    }
  }

  async function evolveScene(e) {
    mode = 'busy';
    const from = Object.values(D.species).find((x) => x.name === e.from);
    // (release 29h: the large pictures here are the sharp ones; the small ones were blown up to 200 pixels)
    const img = heroPic(from ? from.id : e.id, false, '');
    const p = h('p', null, `What? ${e.from} is evolving!`);
    snd.jingle('evolve');
    const box = h('div', { class: 'we' }, img, p); LAYER.append(box);
    await sleep(900); img.classList.add('glow'); await sleep(3000);
    img.classList.remove('glow'); img.replaceWith(heroPic(e.id, false, ''));
    p.textContent = e.text; await sleep(2400); box.remove();
  }
  function learnScene(a) {
    return new Promise((resolve) => {
      const mm = [...S.party, ...(S.storage || [])].find((p) => p.id === a.mon);
      const mv = D.moves[a.move];
      if (!mm || !mv) return resolve();
      mode = 'busy';
      const pick = async (forget) => { try { const j = await api('learn', { mon: a.mon, move: a.move, forget }); box.remove(); for (const e of j.events || []) toast(e.text); } catch (er) { toast(er.message); } resolve(); };
      const box = h('div', { class: 'wa-screen', role: 'dialog' }, h('div', { class: 'wa-screen-in' },
        h('h2', { class: 'wa-h1' }, `${mm.name} Wants To Learn ${mv.name}`),
        h('p', { class: 'wa-lead' }, `${title(mv.type)} · ${mv.power ? `Power ${mv.power}` : 'Status'} · PP ${mv.pp}. It already knows four moves. Choose one to forget, or keep them all.`),
        h('div', { class: 'wm-moves' }, mm.moves.map((x, i) => h('button', { type: 'button', class: 'wm-move', style: `--tc:${TYPE_C[x.type]};border:0;cursor:pointer;text-align:left;color:inherit;font:inherit`, onclick: () => pick(i) }, h('b', null, `Forget ${x.name}`), h('small', null, `${title(x.type)} · PP ${x.pp}/${x.max}`)))),
        h('div', { class: 'wa-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => pick(null) }, "Don't Learn"))));
      LAYER.append(box);
    });
  }

  // ---------------------------------------------------------------- menus: team, Pokédex, bag, shop, trainer
  // On the game screen (the owner, 21 Nov 2026): the trainer's name, level and coins, and the Buddy with its level.
  const HUD = h('div', { class: 'wa-hud', hidden: true });
  // Release 17e (the owner: "all the way up on the edge of the upper screen, next to the map and menu, so they dont
  // block the game"): the cards live in the top bar, the trainer's by the minimap, the Buddy's by the Menu.
  $('#waTop').insertBefore(HUD, $('#waTop').firstChild);
  // The minimap in the top left (release 16d, static/wild-mini.js): shown only while walking about; a tap opens the whole
  // map, which pauses the game like a menu. Places are named on it once found.
  const TOP = $('#waTop');
  // Day or night, under the minimap (release 18i): a sun or a moon on a dial that turns with the hours, and the time.
  const CLOCK = h('div', { class: 'wa-clock', hidden: true, role: 'img' });
  LAYER.append(CLOCK);
  let clockKey = '';
  function clockTick(show) {
    CLOCK.hidden = !show;
    if (!show) return;
    const c = gameClock(), key = `${c.h}:${c.m}`;
    if (key === clockKey) return;
    clockKey = key;
    const time = `${String(c.h).padStart(2, '0')}:${String(c.m).padStart(2, '0')}`;
    const turn = ((c.h * 60 + c.m) / 1440) * 360;
    CLOCK.classList.toggle('night', c.night);
    CLOCK.setAttribute('aria-label', `${c.night ? 'Night' : 'Day'}, ${time}`);
    CLOCK.replaceChildren(h('span', { class: 'wa-clock-dial', style: `--turn:${turn}deg` }, h('i')), h('b', null, c.night ? 'Night' : 'Day'), h('small', null, time));
  }
  const mapName = (m) => {
    const ids = new Set(); for (const row of m.z) for (const z of row) if (z) ids.add(z);
    if (ids.size === 1) { const a = areaOf([...ids][0]); return a ? a.name : ''; }
    const r = D.regions.find((rg) => rg.areas.some((a) => ids.has(a.id)));
    return r ? r.name : '';
  };
  const mini = window.WAMini ? window.WAMini.create({
    layer: LAYER, h,
    who: () => (S && S.name) || 'me',
    canOpen: () => mode === 'world',
    areaName: (id) => { const a = areaOf(id); return a && S && (S.visited || []).includes(id) ? a.name : ''; },
    found: () => (S && S.visited) || [],
    mapName,
    opened: (close) => { mode = 'menu'; held.clear(); pathQueue = []; closeMenuHook = close; snd.ui('open'); },
    closed: () => { closeMenuHook = null; mode = 'world'; snd.ui('close'); },
  }) : null;
  if (mini) ROOT.insertBefore(mini.el, LAYER);
  let lastBuddy = 0;
  function meCard() {
    return [artPic(S.look, 'face', 2), h('span', { class: 'wa-hud-t' }, h('b', null, S.name), h('small', { title: S.rank || '' }, `Trainer Lv. ${S.level}`), h('span', { class: 'wa-hud-coins' }, `${(S.money || 0).toLocaleString()} Coins`))];
  }
  // Release 33f (the owner: "The card name level coins appearing at the top screen of the map - should be clickable.
  // Replace the whole body with just the face. Just like pokemon go ... Lv 30 ... Coins should appear on top of it ...
  // Combine the trainer face icon and pokemon face icon put them side by side"): the trainer's face and the Buddy's,
  // name and level; a tap opens My Trainer. The coins above it.
  function faceOf(look) { const c = artPic(look, 'face', 3); return h('span', { class: 'wa-face' }, c); }
  function hudCard() {
    const b = S.party.find((p) => p.id === S.buddy) || (S.storage || []).find((p) => p.id === S.buddy);
    return [
      h('span', { class: 'wa-hud-money', 'aria-label': `${(S.money || 0).toLocaleString()} Coins` }, (S.money || 0).toLocaleString()),
      h('button', { type: 'button', class: 'wa-hud-card', 'aria-label': `${S.name}, Lv ${S.level}: My Trainer`, onclick: () => { if (mode === 'world') openMenu('trainer'); } },
        h('span', { class: 'wa-faces' }, faceOf(S.look), h('span', { class: 'wa-hud-bud wa-face bud' }, b ? h('img', { src: spr(b.dex, { shiny: b.shiny }), alt: '' }) : h('span', { class: 'wa-hud-plus', 'aria-hidden': 'true' }, '+'))),
        h('span', { class: 'wa-hud-t' }, h('b', null, S.name), h('small', null, `Lv ${S.level}`)))];
  }
  function budCard() {
    const b = buddyMon();
    if (!b) return [h('span', { class: 'wa-hud-plus', 'aria-hidden': 'true' }, '+'), h('span', { class: 'wa-hud-t' }, h('b', null, 'Buddy'), h('small', null, 'Choose One'))];
    const pct = Math.max(0, Math.min(100, (100 * (b.xp - b.xp_from)) / Math.max(1, b.xp_next - b.xp_from)));
    return [h('img', { src: spr(b.dex, { shiny: b.shiny }), alt: '' }), h('span', { class: 'wa-hud-t' }, h('b', null, b.name, b.shiny ? shinyMark(true) : null), h('small', null, `Buddy · Lv. ${b.level}`), h('span', { class: 'wa-hud-xp', title: `${Math.round(pct)}% to Lv. ${b.level + 1}` }, h('i', { style: `width:${pct}%` })))];
  }
  function updateHud() {
    if (!S || !S.look) return;
    HUD.replaceChildren(h('div', { class: 'wa-hud-me' }, ...hudCard()));
    // The cards at the top of an open menu too, so coins change the moment something is bought.
    document.querySelectorAll('.wm-me').forEach((el) => el.replaceChildren(h('div', { class: 'wa-hud-me' }, ...meCard()), h('div', { class: 'wa-hud-bud' }, ...budCard())));
    if (S.buddy !== lastBuddy) { lastBuddy = S.buddy; placeBuddy(); }
  }
  // Release 18n (the owner's brief: a menu like Pokémon GO's; "compact", "no oversized tiles"): the menu opens on a short
  // list of its parts; a part with more than one screen has its own tabs, and every part has a way back to the list. The
  // old names (team, bag, trainers...) still open the same screens.
  const MENU_ICONS = {
    ball: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h6m6 0h6"/><circle cx="12" cy="12" r="3"/></svg>',
    dex: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="9.5" r="3"/><path d="M8.5 16.5h7"/></svg>',
    bag: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg>',
    people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3.5 20c0-3.3 2.5-5.8 5.5-5.8s5.5 2.5 5.5 5.8"/><circle cx="17" cy="9" r="2.4"/><path d="M15.8 14.3c2.7.3 4.7 2.5 4.7 5.7"/></svg>',
    gear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7h6M9 10.5h6"/></svg>',
  };
  const MENU_PARTS = [
    ['storage', 'Pokémon Storage', 'ball', [['team', 'Pokémon'], ['teams', 'Teams'], ['card', 'My Card'], ['other', 'Other Storages']]], // release 36a: Teams
    ['dex', 'Pokédex', 'dex', null],
    ['chronicle', 'Chronicle', 'book', [['threads', 'Threads'], ['history', 'History']]], // release 23e
    ['bag', 'Bag', 'bag', null],
    ['trainers', 'Trainers', 'people', [['trainer', 'My Trainer'], ['buddy', 'Buddy'], ['characters', 'Characters'], ['trainers', 'Other Trainers'], ['trades', 'Trades']]], // release 36a: Buddy
    ['settings', 'Settings', 'gear', null],
    ['kb', 'Knowledge Base', 'book', null], // the vault's admins only (release 18m)
  ];
  const PART_OF = { threads: 'chronicle', history: 'chronicle', home: 'home', team: 'storage', teams: 'storage', buddy: 'trainers', mon: 'storage', card: 'storage', other: 'storage', dex: 'dex', entry: 'dex', bag: 'bag', item: 'bag', tool: 'bag', marttools: 'shop', toolshop: 'shop', apshop: 'shop', trainer: 'trainers', characters: 'trainers', trainers: 'trainers', tcard: 'trainers', offer: 'trainers', trades: 'trainers', settings: 'settings', kb: 'kb', kbmon: 'kb', shop: 'shop' };
  function menuParts() { return MENU_PARTS.filter((x) => x[0] !== 'kb' || ROOT.dataset.lab === 'true'); }
  const CORNER = ['chronicle', 'settings', 'kb']; // (by the close button, as icons)
  const HOME_COLOURS = { storage: '#e53935', dex: '#fdd835', bag: '#43a047' }; // release 36a: red, yellow and green
  function openMenu(tab = 'home', detail) {
    if (!S || !S.starter) return;
    savePos();
    mode = 'menu'; held.clear(); pathQueue = [];
    const body = h('div', { class: 'wm-in' });
    const nav = h('div', { class: 'wm-nav' });
    const titleEl = h('h2');
    const summary = h('div', { class: 'wm-me' });
    const close = () => {
      // (release 33e: an emptied team must be chosen again first)
      if (teamDraft && !S.party.length) { toast('Choose at least one Pokémon for your team first.', 3200); show('teams'); return; }
      teamDraft = false;
      root.remove(); closeMenuHook = null; mode = 'world'; snd.ui('close'); updateHud(); playLater();
    };
    // (release 36b, the owner: "The font of the title header on each tab in menu make them [smaller] and relocate them
    // inside their windows. For example < Menu  Pokemon Storage (centered)": the bar keeps its icons; the title sits in
    // the window, between the way back and nothing)
    const head = h('div', { class: 'wm-head' });
    const root = h('section', { class: 'wm', role: 'dialog', 'aria-label': 'Menu' },
      h('div', { class: 'wm-bar' }, h('span', { class: 'wm-bar-sp' }),
        // (release 33f: "Separate the settings chronicles and knowledge based. Replace them with icons and put them at
        // the top right of the window just like pokemon go")
        h('div', { class: 'wm-corner' }, ...menuParts().filter((x) => CORNER.includes(x[0])).map(([k, name, ico, tabs]) => h('button', { type: 'button', class: `wm-cico ${k}`, 'aria-label': name, title: name, html: MENU_ICONS[ico], onclick: () => show(tabs ? tabs[0][0] : k) }))),
        // (release 34b, the owner: "The back to the arcade is gone": an icon here on every screen)
        h('a', { class: 'wm-cico arcade', href: '/arcade', 'aria-label': 'Back To Arcade', title: 'Back To Arcade', html: '<svg viewBox="0 0 24 24"><path d="M14 4h5v16h-5"/><path d="M10 8l-4 4 4 4M6 12h10"/></svg>' }), h('button', { type: 'button', class: 'wa-x', 'aria-label': 'Close', onclick: close }, '✕')),
      summary, head, nav, h('div', { class: 'wm-body' }, body));
    LAYER.append(root);
    closeMenuHook = close; snd.ui('open');
    const show = (t, arg) => {
      const part = PART_OF[t] || 'home';
      const P0 = menuParts().find((x) => x[0] === part);
      summary.hidden = true; // (release 33f: the menu is its circles; the trainer is on the game screen's card)
      if (part === 'home') summary.replaceChildren(h('div', { class: 'wa-hud-me' }, ...meCard()), h('div', { class: 'wa-hud-bud' }, ...budCard()));
      nav.replaceChildren();
      // (release 31c: at a Pokémart, its Market and its Poké Tools side by side)
      if (t === 'shop' || t === 'marttools') nav.append(h('div', { class: 'wm-tabs', role: 'tablist' }, [['shop', 'Market'], ['marttools', 'Poké Tools']].map(([k, label]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === t), onclick: () => show(k) }, label))));
      const back = part !== 'home' && part !== 'shop' && t !== 'toolshop' && t !== 'apshop' && t !== 'mon';
      head.replaceChildren(back ? h('button', { type: 'button', class: 'wm-back', onclick: () => show('home') }, '‹ Menu') : h('span'), titleEl, h('span'));
      if (back) {
        if (P0 && P0[3]) {
          nav.append(h('div', { class: 'wm-tabs', role: 'tablist' }, P0[3].map(([k, label]) => h('button', { type: 'button', role: 'tab',
            'aria-selected': String(k === t || (t === 'mon' && k === 'team') || ((t === 'tcard' || t === 'offer') && k === 'trainers')),
            onclick: () => show(k) }, k === 'trades' && tradeCount ? `Trades (${tradeCount})` : label))));
        }
      }
      nav.hidden = !nav.childNodes.length;
      const monName = t === 'mon' ? ([...S.party, ...(S.storage || []), ...(S.home || []), ...(S.daycare || []).map((x) => x.mon)].find((x) => x.id === arg) || {}).name : t === 'entry' ? ((S.seen || []).includes(arg) ? sp(arg).name : '???') : t === 'kbmon' ? ((KB && KB.mons.find((x) => x.key === arg)) || {}).name : t === 'item' ? itemName(arg) : t === 'tool' ? (toolInfo(arg) || {}).name : '';
      titleEl.textContent = monName || (t === 'shop' || t === 'marttools' ? 'Pokémart' : t === 'toolshop' ? (((D.tools || {}).shops || []).find((s) => s.map === P.map) || {}).name || 'Poké Tool Shop' : t === 'apshop' ? 'AP Exchange' : P0 ? P0[1] : 'Menu');
      body.replaceChildren();
      if (t === 'tcard' || t === 'offer') titleEl.textContent = t === 'offer' ? 'New Trade' : arg.name;
      const foot = () => body.append(h('p', { class: 'wm-flags' }, 'Unofficial Fan Project · Free to Play Only'));
      const done = ({ marttools: martToolsTab, threads: threadsTab, history: historyTab, home: menuHome, characters: charactersTab, team: teamTab, teams: teamsTab, buddy: buddyTab, card: cardTab, other: otherTab, dex: dexTab, bag: bagTab, item: itemPage, tool: toolPage, toolshop: toolShopTab, apshop: apShopTab, trainer: trainerTab, shop: shopTab, mon: monDetail, entry: dexEntry, trainers: trainersTab, tcard: trainerCard, trades: tradesTab, offer: offerFlow, settings: settingsTab, kb: kbTab, kbmon: kbMon })[t](body, arg, show);
      if (done && done.then) done.then(foot); else foot();
      root.querySelector('.wm-body').scrollTop = 0;
    };
    show(PART_OF[tab] ? tab : 'home', detail);
  }
  // The menu's list (release 18n): one row for each part, with how many things are in it.
  function menuHome(body, _, show) {
    const items = Object.values(S.items || {}).reduce((a, b) => a + (b > 0 ? b : 0), 0);
    const note = {
      storage: `${S.party.length + (S.storage || []).length} Pokémon`, dex: `${(S.caught || []).length} Caught`, bag: `${items} Item${items === 1 ? '' : 's'}`,
      trainers: tradeCount ? `${tradeCount} Trade${tradeCount === 1 ? '' : 's'} Waiting` : '', settings: '', kb: 'Admins Only', chronicle: (() => { const t = (S.story && S.story.threads) || []; const open = t.filter((x) => !x.done).length; return t.length ? `${open} Open · ${t.length - open} Finished` : ''; })(),
    };
    // Release 33f (the owner: "When pressing the menu, box options would appear with colorful icons ... Or circle just like
    // pokemon go ... for the menu options no need for the label just the icons are enough ... Remove trainers"): a
    // colourful circle for each (its name said aloud and shown on hover), what is in it beneath.
    body.append(h('nav', { class: 'wm-home wm-circles', 'aria-label': 'Menu' }, menuParts().filter(([k]) => !CORNER.includes(k) && k !== 'trainers').map(([k, name, ico, tabs]) =>
      h('button', { type: 'button', class: `wm-circle ${k}`, style: `--cc:${HOME_COLOURS[k] || '#29b9a0'}`, 'aria-label': `${name}${note[k] ? `: ${note[k]}` : ''}`, title: name, onclick: () => show(tabs ? tabs[0][0] : k) },
        h('span', { class: 'wm-ico', html: MENU_ICONS[ico] }), note[k] ? h('small', null, note[k]) : null))));
  }

  // The knowledge base (release 18m; the owner: "a knowledge base for each pokemons rarity, encounter, capture rates,
  // level of encounters, etc. only accesible from the menu of admins. having tables, ratity, etc."). The server works it
  // out from the game's own encounter roll (src/wild/kb.rs) and gives it to the vault's admins only.
  let KB = null;
  const kbState = { view: 'mons', q: '', region: '', rarity: '', met: '', shown: 60 };
  const kbPct = (v) => (v == null ? '' : v >= 10 ? `${Math.round(v)}%` : v >= 1 ? `${v.toFixed(1)}%` : v > 0 ? `${v < 0.01 ? '<0.01' : v.toFixed(2)}%` : '0%');
  const kbTable = (heads, rows, o = {}) => h('div', { class: 'wk-wrap' }, h('table', { class: 'wk-table' },
    o.caption ? h('caption', null, o.caption) : null,
    h('thead', null, h('tr', null, heads.map((x) => h('th', { scope: 'col' }, x)))),
    h('tbody', null, rows)));
  const kbLevels = (lv) => (lv[0] === lv[1] ? `${lv[0]}` : `${lv[0]}–${lv[1]}`);
  async function kbLoad(body) {
    if (KB) return true;
    const wait = h('p', { class: 'wd-count' }, 'Loading…'); body.append(wait);
    try { KB = await api('kb'); } catch (e) { wait.textContent = e.message; return false; }
    wait.remove(); return true;
  }
  async function kbTab(body, _, show) {
    if (!(await kbLoad(body))) return;
    const VIEWS = { key: 'view', label: 'Show', opts: [['mons', 'Pokémon'], ['tiers', 'Rarities'], ['levels', 'Levels']] };
    if (kbState.view !== 'mons') body.append(filterBar(kbState, { main: VIEWS, change: () => show('kb') }));
    if (kbState.view === 'tiers') {
      const regions = KB.regions.slice(0, 3);
      body.append(
        kbTable(['Rarity', 'In The Wild'], KB.tiers.map((t) => h('tr', null,
          h('th', { scope: 'row' }, rarityChip(t.key)), h('td', null, kbPct(t.chance)))), { caption: 'How Often Each Rarity Is Met' }),
        kbTable(['Rarity', ...regions], KB.tiers.map((t) => h('tr', null,
          h('th', { scope: 'row' }, rarityChip(t.key)), ...t.levels.slice(0, regions.length).map((l) => h('td', null, kbLevels(l))))), { caption: 'Wild Levels In Each Region' }),
        kbTable(['Rarity', 'Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball'], KB.tiers.map((t) => h('tr', null,
          h('th', { scope: 'row' }, rarityChip(t.key)), ...t.catch_full.map((v) => h('td', null, kbPct(v))))), { caption: 'Catch Chance At Full HP' }),
        kbTable(['Rarity', 'Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball'], KB.tiers.map((t) => h('tr', null,
          h('th', { scope: 'row' }, rarityChip(t.key)), ...t.catch_quarter.map((v) => h('td', null, kbPct(v))))), { caption: 'Catch Chance At A Quarter Of HP' }),
        kbTable(['Shiny Chance', 'Day', 'Night'], [h('tr', null, h('td', null, kbPct(KB.shiny_rate)), h('td', null, kbPct(100 - KB.night_share * 100)), h('td', null, kbPct(KB.night_share * 100)))], { caption: 'Shiny Chance And The Game Day' }));
      return;
    }
    if (kbState.view === 'levels') {
      body.append(kbTable(['Pokémon Level', 'Catch Chance Times'], KB.level_bands.map((b) => h('tr', null, h('td', null, `${b.from}–${b.to}`), h('td', null, `× ${b.mult.toFixed(2)}`))), { caption: 'Higher Levels Are Harder To Catch' }),
        kbTable(['Lowest Level', 'Pokémon'], (() => {
          const by = new Map(); for (const m of KB.mons) if (m.min_level > 1) { if (!by.has(m.min_level)) by.set(m.min_level, []); by.get(m.min_level).push(m.name); }
          return [...by].sort((a, b) => a[0] - b[0]).map(([lv, names]) => h('tr', null, h('td', null, String(lv)), h('td', { class: 'wk-names' }, names.join(', '))));
        })(), { caption: 'The Lowest Level Each Pokémon Is Met At' }));
      return;
    }
    const table = h('div'), count = h('p', { class: 'wd-count' });
    const paint = () => {
      const q = kbState.q.trim().toLowerCase().replace(/^#?0*/, '');
      const list = KB.mons.filter((m) => {
        if (q && !m.name.toLowerCase().includes(q) && String(m.num) !== q) return false;
        if (kbState.rarity && m.tier !== kbState.rarity) return false;
        if (kbState.region && !m.places.some((p) => String(p.region) === kbState.region)) return false;
        if (kbState.met === 'wild' && !m.places.length) return false;
        if (kbState.met === 'not' && m.places.length) return false;
        return true;
      });
      count.textContent = `Showing ${Math.min(list.length, kbState.shown)} Of ${list.length}`;
      const rows = list.slice(0, kbState.shown).map((m) => h('tr', { class: 'wk-row', tabindex: '0', onclick: () => show('kbmon', m.key), onkeydown: (e) => { if (e.key === 'Enter') show('kbmon', m.key); } },
        h('th', { scope: 'row' }, h('span', { class: 'wk-mon' }, h('img', { src: spr(m.id), alt: '', loading: 'lazy' }), h('span', null, h('small', null, `No. ${String(m.num).padStart(3, '0')}`), m.name))),
        h('td', null, rarityChip(m.tier)), h('td', null, String(m.catch_level)),
        h('td', null, m.places.length ? String(m.places.length) : '–')));
      table.replaceChildren(kbTable(['Pokémon', 'Rarity', 'Lowest Level', 'Places'], rows),
        list.length > kbState.shown ? h('button', { type: 'button', class: 'wa-btn ghost sm wk-more', onclick: () => { kbState.shown += 120; paint(); } }, 'Show More') : null);
    };
    body.append(filterBar(kbState, { q: 'q', ph: 'Name Or Number', label: 'Search Pokémon', main: VIEWS,
      cats: [{ key: 'region', label: 'Region', opts: KB.regions.map((r, i) => [String(i), r]) }, { key: 'rarity', label: 'Rarity', opts: KB.tiers.map((t) => [t.key, tierName(t.key)]) }, { key: 'met', label: 'Wild Or Not', opts: [['wild', 'Met In The Wild'], ['not', 'Not In The Wild']] }],
      change: () => { if (kbState.view !== 'mons') { show('kb'); return; } kbState.shown = 60; paint(); } }), count, table);
    paint();
  }
  async function kbMon(body, key, show) {
    if (!(await kbLoad(body))) return;
    const m = KB.mons.find((x) => x.key === key); if (!m) return;
    const from = m.from && KB.mons.find((x) => x.key === m.from);
    const facts = [['Rarity', rarityChip(m.tier)], ['Shiny Rarity', rarityChip(m.shiny_tier)], ['Lowest Level', String(m.min_level)], ['Types', m.types.map(title).join(' / ')], ['Generation', String(m.gen)],
      ...(from ? [['Evolves From', from.name]] : []), ...(m.legend ? [['Kind', 'Legendary']] : m.myth ? [['Kind', 'Mythical']] : m.baby ? [['Kind', 'Baby']] : [])];
    body.append(
      h('div', { class: 'wk-head' }, heroPic(m.id, false, ''), h('div', null, h('small', null, `No. ${String(m.num).padStart(3, '0')}`), h('b', null, m.name))),
      h('dl', { class: 'wk-facts' }, facts.flatMap(([k, v]) => [h('dt', null, k), h('dd', null, v)])),
      m.places.length
        ? kbTable(['Place', 'Chance', 'Shiny', 'Levels'], m.places.map((p) => h('tr', null,
          h('th', { scope: 'row' }, p.name, h('small', { class: 'wk-sub' }, [KB.regions[p.region] || '', p.secret ? 'Secret' : '', p.time === 'night' ? 'Night Only' : p.time === 'day' ? 'Day Only' : ''].filter(Boolean).join(' · '))),
          h('td', null, kbPct(p.chance)), h('td', null, kbPct(p.shiny)), h('td', null, kbLevels(p.lv)))), { caption: 'Where It Lives' })
        : h('p', { class: 'wd-count' }, 'Not met in the wild.'),
      ...[['catch', `Catch Chance At Level ${m.catch_level}`], ['shiny_catch', `Shiny Catch Chance At Level ${m.catch_level}`]].map(([k, cap]) => kbTable(['Ball', 'Full HP', 'Quarter HP'], ['Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball'].map((b, i) => h('tr', null,
        h('th', { scope: 'row' }, b), h('td', null, kbPct(m[k][i][0])), h('td', null, kbPct(m[k][i][1])))), { caption: cap })),
      h('button', { type: 'button', class: 'wa-btn ghost sm wk-more', onclick: () => show('kb') }, 'Back To The List'));
  }

  // Settings (release 14b): how battles look, kept on this device.
  function settingsTab(body) {
    const FX = window.WAFX;
    body.append(h('div', { class: 'ws-row' }, h('b', null, 'Stuck?'), h('button', { type: 'button', class: 'wa-btn sm', onclick: () => { body.closest('.wm').remove(); closeMenuHook = null; mode = 'world'; rescueMe(false); } }, 'Take Me To The Poké Center')));
    const group = (label, opts, get, set) => {
      const chips = h('div', { class: 'wa-chips', role: 'group', 'aria-label': label }, opts.map(([v, l]) => h('button', { type: 'button', class: 'wa-chip', 'aria-pressed': String(get() === v), onclick: (e) => { set(v); chips.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); } }, l)));
      return h('div', { class: 'ws-row' }, h('b', null, label), chips);
    };
    const A = snd.settings;
    const slider = (label, get, set) => {
      const out = h('span', { class: 'ws-val' }, `${get()}%`);
      const input = h('input', { type: 'range', min: '0', max: '100', step: '5', value: String(get()), 'aria-label': label, oninput: (e) => { set(Number(e.target.value)); out.textContent = `${get()}%`; }, onchange: () => snd.ui('tap') });
      return h('div', { class: 'ws-row' }, h('b', null, label), h('div', { class: 'ws-slide' }, input, out));
    };
    if (A) body.append(h('section', { class: 'ws' }, h('h3', null, 'Sound'),
      group('Play Sound', [['on', 'On'], ['off', 'Off']], () => (A.on ? 'on' : 'off'), (v) => { A.on = v === 'on'; if (A.on) snd.ui('select'); }),
      slider('Music', () => A.music, (v) => { A.music = v; }),
      slider('Sound Effects', () => A.sfx, (v) => { A.sfx = v; })));
    if (!FX) { body.append(h('p', { class: 'wm-empty' }, 'Battle animations aren’t available on this device.')); return; }
    body.append(h('section', { class: 'ws' }, h('h3', null, 'Battle Animations'),
      group('Animation Speed', [['normal', 'Normal'], ['fast', 'Fast'], ['skip', 'Skip']], () => FX.settings.speed, (v) => { FX.settings.speed = v; }),
      group('Camera', [['gentle', 'Gentle'], ['strong', 'Strong'], ['off', 'Off']], () => FX.settings.camera, (v) => { FX.settings.camera = v; }),
      group('Calm Motion', [['', 'Like My Device'], ['on', 'On'], ['off', 'Off']], () => FX.settings.calmChoice, (v) => { if (v) FX.settings.calm = v === 'on'; else FX.settings.clearCalm(); })));
  }

  function monCard(p, onClick) {
    const hp = h('div', { class: 'wb-hp' }, h('em', null, 'HP'), h('div', { class: 'track' }, h('div', { class: `fill ${hpClass(p.hp, p.max)}`, style: `width:${(100 * p.hp) / Math.max(1, p.max)}%;transition:none` })));
    return h('button', { type: 'button', class: `wm-mon ${p.hp === 0 ? 'fainted' : ''}`, onclick: onClick },
      h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '', loading: 'lazy' }),
      h('div', null, h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark(true) : null), h('small', null, `Lv. ${p.level} · ${p.hp}/${p.max} HP${p.status ? ` · ${STATUS[p.status]}` : ''}`), p.tier ? rarityChip(p.tier) : null, hp));
  }
  // Pokémon Storage (release 18n; the owner's brief): the team, then every Pokémon in a grid like Pokémon GO's (picture,
  // name, level), with search, filters and order. A tap opens the Pokémon's page.
  const storeState = { q: '', show: '', type: '', rarity: '', lv: '', sort: 'new', shown: 60 };
  const statTotal = (p) => (p.stats || []).reduce((a, b) => a + b, 0);
  // Release 33e (the owner: "Just like pokemon go, pokemon should be long press clickable so we add select more than
  // one"): a tap opens a Pokémon; held half a second it is chosen (then a tap chooses more); held and moved (on the team
  // and the card) it is carried to a new place.
  // (after a hold, the finger lifting is not a tap, even on the redrawn list: only a new touch is)
  let heldOn = false;
  function pressable(el, o) {
    let timer = 0, sx = 0, sy = 0, long = false, dragging = false, pid = null;
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      sx = e.clientX; sy = e.clientY; long = false; dragging = false; pid = e.pointerId; heldOn = false;
      clearTimeout(timer);
      timer = setTimeout(() => { long = true; heldOn = true; if (navigator.vibrate) navigator.vibrate(12); if (o.onLong) o.onLong(); }, 450);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== pid) return;
      const d = Math.hypot(e.clientX - sx, e.clientY - sy);
      if (!long) { if (d > 10) clearTimeout(timer); return; }
      if (o.onDrag && (dragging || d > 10)) { if (!dragging) { dragging = true; try { el.setPointerCapture(pid); } catch (_) { /* fine */ } if (o.onDragStart) o.onDragStart(e); } o.onDrag(e); }
    });
    // (held, it is carried rather than the page scrolled)
    el.addEventListener('touchmove', (e) => { if (long && o.onDrag) e.preventDefault(); }, { passive: false });
    el.addEventListener('pointerup', (e) => { clearTimeout(timer); if (e.pointerId !== pid) return; pid = null; if (dragging) { dragging = false; if (o.onDrop) o.onDrop(e); } });
    el.addEventListener('pointercancel', () => { clearTimeout(timer); pid = null; if (dragging) { dragging = false; if (o.onDrop) o.onDrop(null); } });
    el.addEventListener('click', (e) => { if (long || heldOn) { e.preventDefault(); long = false; heldOn = false; return; } if (o.onTap) o.onTap(e); });
  }
  function monCell(p, show, extra, how) {
    const marks = [p.evolve ? h('i', { class: 'ws-evo', title: 'Ready To Evolve' }, '↑') : null, (S.favorites || []).includes(p.id) ? h('i', { class: 'ws-fav', title: 'On My Card' }, '♥') : null].filter(Boolean);
    const b = h('button', { type: 'button', class: `ws-cell ${p.hp === 0 ? 'fainted' : ''} ${how && how.picked ? 'picked' : ''}`, 'data-id': String(p.id), 'data-where': how ? how.where : null, 'aria-pressed': how && how.picking ? String(!!how.picked) : null },
      h('span', { class: 'ws-pic' }, h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '', loading: 'lazy', draggable: 'false' }), marks.length ? h('span', { class: 'ws-marks' }, marks) : null, how && how.picked ? h('span', { class: 'ws-tick', 'aria-hidden': 'true' }, '✓') : null),
      h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark(true) : null), h('small', null, `Lv. ${p.level}`), typeIcons(p.types), extra || null);
    if (how) pressable(b, how); else b.addEventListener('click', () => { monFrom = 'team'; show('mon', p.id); });
    return b;
  }
  // Choosing several (release 33e): what is chosen, where (the team, the card or every Pokémon).
  let monFrom = 'team', teamDraft = false;
  // (an emptied team is kept only here, in the menu, until a new one is chosen: the menu can't be left without one)
  const applyDraft = () => { if (teamDraft && S.party.length) { S.storage = [...S.party, ...(S.storage || [])]; S.party = []; } };
  const allMine = () => [...S.party, ...(S.storage || []), ...(S.home || []), ...(S.daycare || []).map((x) => x.mon)];
  // Carrying one to a new place on the team or the card: its picture follows the finger; let go over another, it goes
  // there.
  function carrier(grid, ids, save) {
    let ghost = null, from = 0;
    return (id) => ({
      onDragStart: (e) => { from = id; const c = grid.querySelector(`[data-id="${id}"]`); if (!c) return; ghost = c.cloneNode(true); ghost.classList.add('ws-ghost'); document.body.append(ghost); c.classList.add('carried'); place(e); },
      onDrag: (e) => place(e),
      onDrop: (e) => {
        if (ghost) { ghost.remove(); ghost = null; }
        grid.querySelectorAll('.carried').forEach((x) => x.classList.remove('carried'));
        if (!e) return;
        const over = document.elementFromPoint(e.clientX, e.clientY), to = over && over.closest('[data-id]');
        const tid = to && grid.contains(to) ? Number(to.dataset.id) : 0;
        if (!tid || tid === from) return;
        const list = ids().filter((x) => x !== from), at = list.indexOf(tid);
        list.splice(at + (ids().indexOf(from) < ids().indexOf(tid) ? 1 : 0), 0, from);
        save(list);
      },
    });
    function place(e) { if (ghost) Object.assign(ghost.style, { left: `${e.clientX}px`, top: `${e.clientY}px` }); }
  }
  // (choosing marks the Pokémon where they are, so one being held or carried is never swapped out under the finger)
  function markPicked(root, pick) {
    root.querySelectorAll('.ws-cell[data-where]').forEach((c) => {
      const on = pick.where === c.dataset.where && pick.ids.has(Number(c.dataset.id));
      c.classList.toggle('picked', on); c.setAttribute('aria-pressed', String(on));
      const pic = c.querySelector('.ws-pic'), t = pic && pic.querySelector('.ws-tick');
      if (on && pic && !t) pic.append(h('span', { class: 'ws-tick', 'aria-hidden': 'true' }, '✓')); else if (!on && t) t.remove();
    });
  }
  // The bar of what can be done with the chosen ones.
  function pickBar(n, buttons, cancel) {
    return h('div', { class: 'ws-selbar', role: 'toolbar', 'aria-label': 'Chosen Pokémon' }, h('b', null, `${n} Chosen`), ...buttons.filter(Boolean), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: cancel }, 'Cancel'));
  }
  // Transfer (release 33e, the owner: "Add a transfer option ... transferring in menu would only cost half prof oak
  // pays"): to Professor Oak's lab for good, half his coins, with his rules; a tick for shiny and rare ones.
  async function transferChosen(ids, after) {
    let list;
    try { list = (await api('transfers', {})).events[0].mons; } catch (e) { toast(e.message); return; }
    const team = new Set(S.party.map((x) => x.id));
    const pick = ids.map((id) => list.find((m) => m.id === id) || { id, name: (allMine().find((x) => x.id === id) || {}).name || 'A Pokémon', blocked: team.has(id) ? 'On Your Team' : 'Can’t Go' });
    const go = pick.filter((m) => !m.blocked), stay = pick.filter((m) => m.blocked);
    const coins = go.reduce((a, m) => a + Math.floor(m.reward / 2), 0), notice = go.some((m) => m.notice);
    const layer = h('div', { class: 'ws-modal', role: 'dialog', 'aria-label': 'Transfer Pokémon' });
    const tick = h('input', { type: 'checkbox', id: 'wsSure' });
    const yes = h('button', { type: 'button', class: 'wa-btn', disabled: !go.length || notice }, `Transfer For ${coins.toLocaleString()} Coins`);
    tick.addEventListener('change', () => { yes.disabled = !tick.checked; });
    yes.addEventListener('click', async () => {
      yes.disabled = true;
      try { const j = await api('transfer_many', { ids: go.map((m) => m.id), notice_ok: tick.checked }); layer.remove(); updateHud(); toast(j.events[0].text, 3200); after(); }
      catch (e) { toast(e.message, 3200); yes.disabled = false; }
    });
    layer.append(h('div', { class: 'ws-modal-in' },
      h('h3', null, go.length ? `Transfer ${go.length} Pokémon?` : 'These Can’t Be Transferred'),
      h('div', { class: 'ws-modal-pics' }, ...go.slice(0, 12).map((m) => h('img', { src: spr(m.pic || m.dex, { shiny: m.shiny }), alt: m.name }))),
      go.length ? h('p', null, `They go to Professor Hale's lab for good and you get ${coins.toLocaleString()} coins (half what the lab pays). You can't get them back.`) : null,
      stay.length ? h('p', { class: 'ws-note' }, `Staying: ${stay.map((m) => `${m.name} (${String(m.blocked).toLowerCase()})`).join(', ')}.`) : null,
      notice ? h('label', { class: 'oak-notice', for: 'wsSure' }, tick, ' I understand some of these are shiny or rare and can’t come back.') : null,
      h('div', { class: 'wa-ask-row' }, go.length ? yes : null, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => layer.remove() }, go.length ? 'Cancel' : 'Close'))));
    (document.querySelector('.wm') || LAYER).append(layer);
  }
  const hpLine = (p) => h('div', { class: 'wb-hp' }, h('div', { class: 'track' }, h('div', { class: `fill ${hpClass(p.hp, p.max)}`, style: `width:${(100 * p.hp) / Math.max(1, p.max)}%;transition:none` })));
  // ------------------------------------------------------------ filters (release 36a)
  // The owner: "The filters scattering all over menu - organize them in to a single or fewer fields or options. Start
  // with 2 fields and then just select more categories to process. Apply to all tabs in mainmenu and trainer menu."
  // Every list starts with two fields, a search and its main choice; + Filter adds one category at a time, each shown as
  // a chip that a tap takes off. `st` keeps the choices; `o.change` repaints the list.
  function filterBar(st, o) {
    const box = h('div', { class: 'wf' });
    const none = (c) => (c.none != null ? c.none : '');
    const cats = () => (o.cats || []).filter((c) => c.opts && c.opts.length);
    const isOn = (c) => String(st[c.key]) !== String(none(c));
    const nameOf = (c) => { const x = c.opts.find(([k]) => String(k) === String(st[c.key])); return x ? x[1] : String(st[c.key]); };
    const input = o.q ? h('input', { type: 'search', placeholder: o.ph || 'Search', value: st[o.q] || '', 'aria-label': o.label || o.ph || 'Search', oninput: (e) => { st[o.q] = e.target.value; o.change(); } }) : null;
    const main = o.main ? h('select', { 'aria-label': o.main.label, title: o.main.label, onchange: (e) => { st[o.main.key] = e.target.value; o.change(); } }, o.main.opts.map(([v, l]) => h('option', { value: v, selected: String(st[o.main.key]) === String(v) }, l))) : null;
    const add = h('button', { type: 'button', class: 'wf-add', 'aria-haspopup': 'dialog', onclick: () => pick() }, h('span', { 'aria-hidden': 'true' }, '+'), ' Filter');
    const chips = h('div', { class: 'wf-chips' });
    const paintChips = () => {
      const on = cats().filter(isOn);
      chips.replaceChildren(...on.map((c) => h('button', { type: 'button', class: 'wf-chip', 'aria-label': `Remove ${c.label}: ${nameOf(c)}`, onclick: () => { st[c.key] = none(c); paintChips(); o.change(); } },
        h('span', null, `${c.label}: `, h('b', null, nameOf(c))), h('i', { 'aria-hidden': 'true' }, '✕'))));
      chips.hidden = !on.length;
      add.hidden = !cats().length || on.length >= cats().length;
    };
    function pick() {
      const layer = h('div', { class: 'ws-modal wf-sheet', role: 'dialog', 'aria-label': 'Add A Filter' }), inner = h('div', { class: 'ws-modal-in' });
      const close = () => layer.remove();
      const first = () => inner.replaceChildren(h('h3', null, 'Add A Filter'),
        h('div', { class: 'wf-list' }, cats().filter((c) => !isOn(c)).map((c) => h('button', { type: 'button', class: 'wf-opt', onclick: () => values(c) }, h('span', null, c.label), h('i', { 'aria-hidden': 'true' }, '›')))),
        h('div', { class: 'wa-ask-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: close }, 'Cancel')));
      const values = (c) => inner.replaceChildren(h('h3', null, c.label),
        h('div', { class: 'wf-list' }, c.opts.filter(([v]) => String(v) !== String(none(c))).map(([v, l]) => h('button', { type: 'button', class: 'wf-opt', onclick: () => { st[c.key] = v; close(); paintChips(); o.change(); } }, h('span', null, l)))),
        h('div', { class: 'wa-ask-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: first }, '‹ Back')));
      layer.addEventListener('click', (e) => { if (e.target === layer) close(); });
      first(); layer.append(inner); (box.closest('.wm') || document.querySelector('.wm') || LAYER).append(layer);
      const f = inner.querySelector('.wf-opt'); if (f) f.focus();
    }
    box.append(h('div', { class: `wf-row ${input && main ? 'two' : ''}` }, input, main, add), chips);
    paintChips();
    return box;
  }
  // The same choices for every list of your Pokémon.
  const MON_ORDER = [['new', 'Recent'], ['strong', 'Strongest'], ['high', 'Highest Level'], ['low', 'Lowest Level'], ['rarity', 'Rarest'], ['dex', 'Pokédex Number'], ['name', 'Name A–Z']];
  const LV_BANDS = Array.from({ length: 10 }, (_, i) => [String(i), `Lv. ${i * 10 + 1}–${i * 10 + 10}`]);
  const monCats = (where) => [
    { key: 'show', label: 'Show', opts: [...(where ? [['team', 'On My Team'], ['storage', 'In Storage'], ['fav', 'On My Card']] : []), ['shiny', 'Shiny'], ['legend', 'Legendary'], ['myth', 'Mythical'], ['dynamax', 'Dynamax'], ['evolve', 'Can Evolve']] },
    { key: 'type', label: 'Type', opts: Object.keys(TYPE_C).map((x) => [x, title(x)]) },
    { key: 'rarity', label: 'Rarity', opts: MON_RARITIES.map((k) => [k, RARITY[k][0]]) },
    { key: 'lv', label: 'Level', opts: LV_BANDS }];
  function monsFiltered(all, st) {
    const w = (st.q || '').trim().toLowerCase(), fav = S.favorites || [], team = new Set(S.party.map((x) => x.id)), RANK = Object.keys(RARITY);
    const list = all.filter((p) => {
      const s = sp(p.sp) || {};
      if (w && !(p.call || p.name).toLowerCase().includes(w) && !p.name.toLowerCase().includes(w)) return false;
      if (st.show === 'shiny' && !p.shiny) return false;
      if (st.show === 'legend' && !s.legend) return false;
      if (st.show === 'myth' && !s.myth) return false;
      if (st.show === 'dynamax' && !s.dynamax) return false;
      if (st.show === 'fav' && !fav.includes(p.id)) return false;
      if (st.show === 'evolve' && !p.evolve) return false;
      if (st.show === 'team' && !team.has(p.id)) return false;
      if (st.show === 'storage' && team.has(p.id)) return false;
      if (st.type && !(p.types || []).includes(st.type)) return false;
      if (st.rarity && p.tier !== st.rarity) return false;
      if (st.lv != null && st.lv !== '' && Math.min(9, Math.floor((p.level - 1) / 10)) !== Number(st.lv)) return false;
      return true;
    });
    const by = { new: (a, b) => b.id - a.id, strong: (a, b) => statTotal(b) - statTotal(a) || b.level - a.level, high: (a, b) => b.level - a.level || b.id - a.id, low: (a, b) => a.level - b.level || b.id - a.id,
      rarity: (a, b) => RANK.indexOf(b.tier) - RANK.indexOf(a.tier) || b.level - a.level,
      dex: (a, b) => (a.num || a.dex) - (b.num || b.dex) || b.level - a.level, name: (a, b) => (a.call || a.name).localeCompare(b.call || b.name) }[st.sort] || ((a, b) => b.id - a.id);
    return list.sort(by);
  }
  // Choosing Pokémon in a window (release 36a): several for a team, or one for a new Buddy (a tap chooses it).
  const pickState = { q: '', sort: 'high', show: '', type: '', rarity: '', lv: '' };
  function pickMons(heading, o) {
    const layer = h('div', { class: 'ws-modal wf-pick', role: 'dialog', 'aria-label': heading }), chosen = [];
    const grid = h('div', { class: 'ws-grid' }), more = h('div', { class: 'ws-more' });
    const go = o.one ? null : h('button', { type: 'button', class: 'wa-btn', disabled: true, onclick: () => { layer.remove(); o.onDone(chosen.slice()); } }, 'Add');
    let shown = 60;
    const cell = (p) => {
      const on = chosen.includes(p.id);
      return h('button', { type: 'button', class: `ws-cell ${on ? 'picked' : ''} ${p.hp === 0 ? 'fainted' : ''}`, 'aria-pressed': o.one ? null : String(on), onclick: () => {
        if (o.one) { layer.remove(); o.onDone([p.id]); return; }
        const i = chosen.indexOf(p.id);
        if (i >= 0) chosen.splice(i, 1); else if (chosen.length >= o.max) { toast(`This team has room for ${o.max} more.`); return; } else chosen.push(p.id);
        go.disabled = !chosen.length; go.textContent = chosen.length ? `Add ${chosen.length}` : 'Add'; paint();
      } }, h('span', { class: 'ws-pic' }, h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '', loading: 'lazy', draggable: 'false' }), on ? h('span', { class: 'ws-tick', 'aria-hidden': 'true' }, '✓') : null),
        h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark(true) : null), h('small', null, `Lv. ${p.level}`), typeIcons(p.types));
    };
    const paint = () => {
      const list = monsFiltered([...S.party, ...(S.storage || [])].filter((p) => !(o.exclude && o.exclude.has(p.id)) && !p.away), pickState);
      grid.replaceChildren(...list.slice(0, shown).map(cell));
      if (!list.length) grid.append(h('p', { class: 'wm-empty' }, 'No Pokémon match.'));
      more.replaceChildren(...(list.length > shown ? [h('button', { type: 'button', class: 'wa-btn ghost sm', onclick: () => { shown += 120; paint(); } }, 'Show More')] : []));
    };
    layer.append(h('div', { class: 'ws-modal-in' }, h('h3', null, heading),
      filterBar(pickState, { q: 'q', ph: 'Search By Name', label: 'Search Your Pokémon', main: { key: 'sort', label: 'Sort By', opts: MON_ORDER }, cats: monCats(true), change: () => { shown = 60; paint(); } }),
      h('div', { class: 'wf-pick-list' }, grid, more),
      h('div', { class: 'wa-ask-row' }, go, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => layer.remove() }, 'Cancel'))));
    layer.addEventListener('click', (e) => { if (e.target === layer) layer.remove(); });
    (document.querySelector('.wm') || LAYER).append(layer);
    paint();
  }
  // Which team (release 36a): the active one marked.
  const teamIdsOf = (k) => (k === (S.team_on || 0) ? S.party.map((x) => x.id) : ((S.teams || [])[k] || []).filter((id) => allMine().some((m) => m.id === id)));
  function chooseTeam(heading, then) {
    const layer = h('div', { class: 'ws-modal', role: 'dialog', 'aria-label': heading });
    layer.append(h('div', { class: 'ws-modal-in' }, h('h3', null, heading),
      h('div', { class: 'wf-list' }, [0, 1, 2].map((k) => h('button', { type: 'button', class: 'wf-opt', onclick: () => { layer.remove(); then(k); } },
        h('span', null, `Team ${k + 1}`, k === (S.team_on || 0) ? h('small', { class: 'wt-active' }, 'Active') : null), h('small', null, `${teamIdsOf(k).length} Of 6`)))),
      h('div', { class: 'wa-ask-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => layer.remove() }, 'Cancel'))));
    layer.addEventListener('click', (e) => { if (e.target === layer) layer.remove(); });
    (document.querySelector('.wm') || LAYER).append(layer);
  }
  // Adds Pokémon to a team (as many as it has room for).
  async function addToTeam(k, ids) {
    const team = teamIdsOf(k), add = ids.filter((x) => !team.includes(x) && !(allMine().find((m) => m.id === x) || {}).away);
    if (!add.length) { toast(`Those are on Team ${k + 1} already.`); return false; }
    const room = 6 - team.length;
    if (room <= 0) { toast(`Team ${k + 1} is full: 6 Pokémon. Remove some first.`, 3200); return false; }
    if (add.length > room) toast(`A team holds 6: only the first ${room} went.`, 3200);
    try { await api('team', { team: k, ids: [...team, ...add.slice(0, room)] }); if (k === (S.team_on || 0)) teamDraft = false; return true; } catch (e) { toast(e.message, 3200); return false; }
  }
  // Pokémon (release 36a: the team has its own tab now): every Pokémon you have with you, to open, choose or carry.
  function teamTab(body, _, show) {
    applyDraft();
    const st = storeState;
    const pick = { where: '', ids: new Set() };
    const grid = h('div', { class: 'ws-grid' }), count = h('p', { class: 'wd-count' }), more = h('div', { class: 'ws-more' }), barBox = h('div', { class: 'ws-barbox' });
    const refresh = () => { applyDraft(); paint(); paintBar(); };
    const choose = (where, id) => { if (pick.where && pick.where !== where) return; pick.where = where; if (pick.ids.has(id)) pick.ids.delete(id); else pick.ids.add(id); if (!pick.ids.size) pick.where = ''; markPicked(body, pick); paintBar(); };
    const clear = () => { pick.where = ''; pick.ids.clear(); refresh(); };
    const how = (where, p) => ({ where, picking: pick.where === where, picked: pick.where === where && pick.ids.has(p.id),
      onTap: () => { if (pick.where) choose(where, p.id); else { monFrom = 'team'; show('mon', p.id); } },
      onLong: () => { if (!pick.where || pick.where === where) { if (!pick.ids.has(p.id)) choose(where, p.id); } } });
    function paintBar() {
      const n = pick.ids.size, ids = [...pick.ids];
      if (!pick.where) { barBox.replaceChildren(); return; }
      const addCard = async () => {
        const fav = S.favorites || [], add = ids.filter((x) => !fav.includes(x)), room = 5 - fav.length;
        if (!add.length) { toast('Those are on your card already.'); return; }
        if (room <= 0) { toast('Your card is full: 5 Pokémon. Take some off first.', 3200); return; }
        if (add.length > room) toast(`Your card shows 5: only the first ${room} went.`, 3200);
        try { await api('favorites', { ids: [...fav, ...add.slice(0, room)] }); clear(); } catch (e) { toast(e.message, 3200); }
      };
      barBox.replaceChildren(pickBar(n, [
        h('button', { type: 'button', class: 'wa-btn sm danger', onclick: () => transferChosen(ids, clear) }, 'Transfer'),
        h('button', { type: 'button', class: 'wa-btn sm', onclick: () => chooseTeam('Add To Which Team?', async (k) => { if (await addToTeam(k, ids)) { toast(`Added to Team ${k + 1}.`); clear(); } }) }, 'Add To Team'),
        h('button', { type: 'button', class: 'wa-btn sm', onclick: addCard }, 'Add To Card')], clear));
    }
    const paint = () => {
      const list = monsFiltered([...S.party, ...(S.storage || [])], st);
      count.textContent = `Showing ${Math.min(list.length, st.shown)} Of ${list.length} · Storage ${(S.storage || []).length}${S.storage_cap ? ` Of ${S.storage_cap}` : ''}`;
      grid.replaceChildren(...list.slice(0, st.shown).map((p) => monCell(p, show, null, how('all', p))));
      if (!list.length) grid.append(h('p', { class: 'wm-empty' }, 'No Pokémon match.'));
      more.replaceChildren(...(list.length > st.shown ? [h('button', { type: 'button', class: 'wa-btn ghost sm', onclick: () => { st.shown += 120; paint(); } }, 'Show More')] : []));
    };
    body.append(filterBar(st, { q: 'q', ph: 'Search By Name', label: 'Search Your Pokémon', main: { key: 'sort', label: 'Sort By', opts: MON_ORDER }, cats: monCats(true), change: () => { st.shown = 60; paint(); } }),
      h('p', { class: 'ws-hint' }, 'Hold a Pokémon to choose it, then tap more: Transfer, Add To Team or Add To Card.'), count, grid, more, barBox);
    refresh();
  }
  // Teams (release 36a, the owner: "Relocate the team to a new tab - in between Pokemon and My Card. Add an option to
  // create 2 more 6-team. Each team card has Select as Active team. Once selective, other teams will automatically
  // unselected"): three teams of six; the active one is the team you walk and battle with.
  function teamsTab(body, _, show) {
    applyDraft();
    const on = S.team_on || 0, pick = { where: '', ids: new Set() };
    const box = h('div', { class: 'wt-teams' }), barBox = h('div', { class: 'ws-barbox' });
    const byId = (id) => allMine().find((p) => p.id === id);
    const clear = () => { pick.where = ''; pick.ids.clear(); applyDraft(); paint(); paintBar(); };
    const save = async (k, ids) => {
      if (k === on && !ids.length) { teamDraft = true; applyDraft(); clear(); toast('Your team is empty. Choose its new Pokémon before you leave the menu.', 3600); return; }
      try { await api('team', { team: k, ids }); if (k === on) teamDraft = false; clear(); } catch (e) { toast(e.message, 3200); }
    };
    const choose = (where, id) => { if (pick.where && pick.where !== where) return; pick.where = where; if (pick.ids.has(id)) pick.ids.delete(id); else pick.ids.add(id); if (!pick.ids.size) pick.where = ''; markPicked(body, pick); paintBar(); };
    const how = (where, p, extra) => ({ where, picking: pick.where === where, picked: pick.where === where && pick.ids.has(p.id),
      onTap: () => { if (pick.where) choose(where, p.id); else { monFrom = 'teams'; show('mon', p.id); } },
      onLong: () => { if (!pick.where || pick.where === where) { if (!pick.ids.has(p.id)) choose(where, p.id); } }, ...(extra || {}),
      ...(extra && extra.onDragStart ? { onDragStart: (e) => { pick.where = ''; pick.ids.clear(); markPicked(body, pick); paintBar(); extra.onDragStart(e); } } : {}) });
    function paintBar() {
      if (!pick.where) { barBox.replaceChildren(); return; }
      const k = Number(pick.where.slice(1));
      barBox.replaceChildren(pickBar(pick.ids.size, [h('button', { type: 'button', class: 'wa-btn sm', onclick: () => save(k, teamIdsOf(k).filter((x) => !pick.ids.has(x))) }, 'Remove From Team')], () => { pick.where = ''; pick.ids.clear(); markPicked(body, pick); paintBar(); }));
    }
    function paint() {
      box.replaceChildren(...[0, 1, 2].map((k) => {
        const ids = teamIdsOf(k), mons = ids.map(byId).filter(Boolean), active = k === on, where = `t${k}`;
        const grid = h('div', { class: `ws-grid ws-team ${active ? 'on' : ''}` });
        const carry = carrier(grid, () => teamIdsOf(k), (l) => save(k, l));
        grid.append(...mons.map((p, i) => {
          const need = active ? fitsOwned(p).find((u) => u[1] === 'cure' || u[1] === 'revive' || (u[1] === 'heal' && p.hp < p.max * 0.6)) : null;
          const fix = need && !pick.where ? h('button', { type: 'button', class: 'wm-quick fix ws-fix', 'aria-label': `${itemName(need[0])}: ${useWhy(need[0], need[1], p)}`, onclick: () => useOn(need[0], p.id, body, () => show('teams')) }, itemIcon(need[0]), h('span', null, h('b', null, itemName(need[0])), h('small', null, useWhy(need[0], need[1], p)))) : null;
          return h('div', { class: 'ws-slot' }, monCell(p, show, h('div', null, i === 0 && active ? h('small', { class: 'ws-lead' }, 'Leader') : null, hpLine(p)), how(where, p, carry(p.id))), fix);
        }));
        if (mons.length < 6 && !pick.where) grid.append(h('button', { type: 'button', class: 'ws-cell ws-addcell', 'aria-label': `Add Pokémon To Team ${k + 1}`, onclick: () => pickMons(`Add To Team ${k + 1}`, { max: 6 - mons.length, exclude: new Set(ids), onDone: (add) => save(k, [...ids, ...add]) }) },
          h('span', { class: 'ws-pic' }, h('i', { 'aria-hidden': 'true' }, '+')), h('b', null, 'Add')));
        const head = h('div', { class: 'wt-team-h' }, h('h3', null, `Team ${k + 1}`, h('small', null, ` · ${mons.length} Of 6`)),
          active ? h('span', { class: 'wt-active' }, 'Active Team')
            : h('button', { type: 'button', class: 'wa-btn sm', disabled: !mons.length, title: mons.length ? '' : 'Add Pokémon First', onclick: async (e) => {
              e.currentTarget.disabled = true;
              try { const j = await api('team_choose', { team: k }); teamDraft = false; updateHud(); toast(((j.events || [])[0] || {}).text || `Team ${k + 1} is your active team now.`); } catch (er) { toast(er.message, 3200); }
              show('teams');
            } }, 'Select As Active Team'));
        return h('section', { class: `wm-card wt-team tint-${'ryg'[k]} ${active ? 'on' : ''}`, 'aria-label': `Team ${k + 1}${active ? ', Active' : ''}` }, head, grid,
          mons.length > 1 && !pick.where ? h('p', { class: 'ws-hint' }, active ? 'Hold a Pokémon to choose it; hold and move it to change its place. The first one leads.' : 'Hold a Pokémon to choose it; hold and move it to change its place.') : null);
      }));
    }
    body.append(box, barBox);
    paint();
  }
  // My Card (release 18n): the Pokémon other trainers see on your card (up to 5). Until you choose, your rarest show.
  // Release 33e: held, chosen (Remove From Card), or carried to a new place; below, held and chosen to add.
  function cardTab(body, _, show) {
    applyDraft();
    const pick = { where: '', ids: new Set() };
    const top = h('div', { class: 'wm-card tint-y ws-oncard' }), grid = h('div', { class: 'ws-grid' }), more = h('div', { class: 'ws-more' }), barBox = h('div', { class: 'ws-barbox' });
    const cst = cardTab.st || (cardTab.st = { q: '', sort: 'rarity', show: '', type: '', rarity: '', lv: '' });
    let shown = 60;
    const refresh = () => { paintTop(); draw(); paintBar(); };
    const clear = () => { pick.where = ''; pick.ids.clear(); refresh(); };
    const choose = (where, id) => { if (pick.where && pick.where !== where) return; pick.where = where; if (pick.ids.has(id)) pick.ids.delete(id); else pick.ids.add(id); if (!pick.ids.size) pick.where = ''; markPicked(body, pick); paintBar(); };
    const how = (where, p, extra) => ({ where, picking: pick.where === where, picked: pick.where === where && pick.ids.has(p.id),
      onTap: () => { if (pick.where) choose(where, p.id); else { monFrom = 'card'; show('mon', p.id); } },
      onLong: () => { if (!pick.where || pick.where === where) { if (!pick.ids.has(p.id)) choose(where, p.id); } }, ...(extra || {}),
      ...(extra && extra.onDragStart ? { onDragStart: (e) => { pick.where = ''; pick.ids.clear(); markPicked(body, pick); paintBar(); extra.onDragStart(e); } } : {}) });
    const setFav = async (ids) => { try { await api('favorites', { ids }); clear(); } catch (e) { toast(e.message, 3200); } };
    const carry = carrier(top, () => (S.favorites || []).slice(), (ids) => setFav(ids));
    function paintTop() {
      const all = allMine(), fav = S.favorites || [];
      const onCard = (S.shown || []).map((id) => all.find((p) => p.id === id)).filter(Boolean);
      top.replaceChildren(...[h('h3', { class: 'wm-h3' }, `On My Card · ${onCard.length} Of 5`),
        onCard.length ? h('div', { class: 'ws-grid ws-team' }, onCard.map((p) => h('div', { class: 'ws-slot' }, fav.includes(p.id) ? monCell(p, show, null, how('card', p, carry(p.id))) : monCell(p, show)))) : null,
        fav.length ? h('p', { class: 'ws-hint' }, 'Hold a Pokémon to choose it; hold and move it to change its place.') : h('p', { class: 'wm-empty' }, 'Your rarest Pokémon show here until you choose your own.')].filter(Boolean));
    }
    function paintBar() {
      const n = pick.ids.size, ids = [...pick.ids], fav = S.favorites || [];
      if (!pick.where) { barBox.replaceChildren(); return; }
      if (pick.where === 'card') { barBox.replaceChildren(pickBar(n, [h('button', { type: 'button', class: 'wa-btn sm', onclick: () => setFav(fav.filter((x) => !pick.ids.has(x))) }, 'Remove From Card')], clear)); return; }
      const room = 5 - fav.length;
      barBox.replaceChildren(pickBar(n, [h('button', { type: 'button', class: 'wa-btn sm', onclick: () => {
        if (room <= 0) { toast('Your card is full: 5 Pokémon. Take some off first.', 3200); return; }
        if (ids.length > room) toast(`Your card shows 5: only the first ${room} went.`, 3200);
        setFav([...fav, ...ids.slice(0, room)]);
      } }, 'Add To Card')], clear));
    }
    const draw = () => {
      const fav = S.favorites || [];
      const list = monsFiltered(allMine().filter((p) => !fav.includes(p.id)), cst);
      grid.replaceChildren(...list.slice(0, shown).map((p) => monCell(p, show, null, how('add', p))));
      if (!list.length) grid.append(h('p', { class: 'wm-empty' }, 'No Pokémon match.'));
      more.replaceChildren(...(list.length > shown ? [h('button', { type: 'button', class: 'wa-btn ghost sm', onclick: () => { shown += 120; draw(); } }, 'Show More')] : []));
    };
    body.append(filterBar(cst, { q: 'q', ph: 'Search By Name', label: 'Search Your Pokémon', main: { key: 'sort', label: 'Sort By', opts: MON_ORDER }, cats: monCats(false), change: () => { shown = 60; draw(); } }), top, h('h3', { class: 'wm-h3' }, 'Add To My Card'), h('p', { class: 'ws-hint' }, 'Hold a Pokémon to choose it, then tap more and Add To Card.'), grid, more, barBox);
    refresh();
  }

  // Other Storages (release 18n; release 19h, the owner, 23 Nov 2026: each house on its own, by its name, with its
  // count, in the same cards as Pokémon Storage, and filters that work across every house). The Training Center keeps
  // its own section (collected there, as always).
  const otherState = { q: '', house: '', show: '', type: '', rarity: '', lv: '', sort: 'high', shown: {} };
  function otherTab(body, _, show) {
    if (!HOUSES) { body.append(h('p', { class: 'wd-count' }, 'Loading your houses…')); refreshHouses().then(() => { if (body.isConnected) show('other'); }); return; }
    const st = otherState, home = S.home || [], tc = S.daycare || [];
    const owned = (HOUSES.mine || []).map((id) => (HOUSES.houses || []).find((x) => x.id === id)).filter(Boolean).sort((a, b) => a.region - b.region || a.id - b.id);
    const cap = (HOUSES.room || {}).cap || 0;
    const houseOf = (p) => { const k = (S.home_house || {})[p.id]; return owned.some((x) => x.id === k) ? k : (owned[0] || {}).id; };
    const RANK = Object.keys(RARITY);
    const pass = (p) => {
      const w = st.q.trim().toLowerCase();
      if (w && !(p.call || p.name).toLowerCase().includes(w) && !p.name.toLowerCase().includes(w)) return false;
      if (st.show === 'shiny' && !p.shiny) return false;
      if (st.show === 'evolve' && !p.evolve) return false;
      if (st.type && !(p.types || []).includes(st.type)) return false;
      if (st.rarity && p.tier !== st.rarity) return false;
      if (st.lv !== '' && Math.min(9, Math.floor((p.level - 1) / 10)) !== Number(st.lv)) return false;
      return true;
    };
    const ORDER = { high: (a, b) => b.level - a.level || b.id - a.id, low: (a, b) => a.level - b.level || b.id - a.id, new: (a, b) => b.id - a.id, rarity: (a, b) => RANK.indexOf(b.tier) - RANK.indexOf(a.tier) || b.level - a.level, dex: (a, b) => (a.num || a.dex) - (b.num || b.dex), name: (a, b) => (a.call || a.name).localeCompare(b.call || b.name) };
    const filtered = () => st.q.trim() || st.show || st.type || st.rarity || st.lv !== '';
    const results = h('div', { class: 'ws-houses' });
    const bringBack = (p) => h('button', { type: 'button', class: 'wm-quick', onclick: async (e) => {
      e.currentTarget.disabled = true;
      try { const j = await api('house', { op: 'take', mon: p.id }); if (j.list) { HOUSES = j.list; yardsFromHouses(); } toast(j.text || 'Brought back.', 3000); } catch (er) { toast(er.message); }
      show('other');
    } }, 'Bring Back');
    const paint = () => {
      results.replaceChildren();
      const matches = home.filter((p) => pass(p) && (!st.house || String(houseOf(p)) === st.house)).length;
      results.append(h('p', { class: 'wd-count' }, !owned.length ? '' : filtered() || st.house ? `${matches} Pokémon match` : `${home.length} Pokémon at ${owned.length} house${owned.length === 1 ? '' : 's'}`));
      if (!owned.length) results.append(h('p', { class: 'wm-empty' }, 'You don\u2019t own a house yet. Houses are for sale in Pinewood Village, Cinderpeak Town and on the Azure Coast.'));
      for (const hs of owned) {
        if (st.house && String(hs.id) !== st.house) continue;
        const all = home.filter((p) => houseOf(p) === hs.id);
        const list = all.filter(pass).sort(ORDER[st.sort] || ORDER.high);
        if (filtered() && !list.length && !st.house) continue;
        const n = st.shown[hs.id] || 30;
        const grid = h('div', { class: 'ws-grid' }, list.slice(0, n).map((p) => h('div', { class: 'ws-slot' }, monCell(p, show), bringBack(p))));
        if (!list.length) grid.append(h('p', { class: 'wm-empty' }, all.length ? 'No Pokémon here match.' : 'Nobody is staying here yet.'));
        results.append(h('section', { class: `ws-house wm-card tint-${'ryg'[owned.indexOf(hs) % 3]}`, 'aria-label': hs.name },
          h('div', { class: 'ws-house-h' }, h('h3', { class: 'wm-h3' }, hs.name, h('small', null, ` · ${hs.region_name}`)), h('span', { class: 'ws-count' }, cap ? `${all.length} Of ${cap}` : String(all.length))),
          list.length !== all.length ? h('p', { class: 'wd-count' }, `Showing ${list.length} Of ${all.length}`) : null,
          grid,
          list.length > n ? h('div', { class: 'ws-more' }, h('button', { type: 'button', class: 'wa-btn ghost sm', onclick: () => { st.shown[hs.id] = n + 60; paint(); } }, 'Show More')) : null));
      }
      if (filtered() && owned.length && !matches) results.append(h('p', { class: 'wm-empty' }, 'No Pokémon at your houses match.'));
    };
    body.append(filterBar(st, { q: 'q', ph: 'Search By Name', label: 'Search Your Houses', main: { key: 'sort', label: 'Sort By', opts: [['high', 'Highest Level'], ['low', 'Lowest Level'], ['new', 'Recent'], ['rarity', 'Rarest'], ['dex', 'Pokédex Number'], ['name', 'Name A–Z']] },
      cats: [{ key: 'house', label: 'House', opts: owned.map((x) => [String(x.id), `${x.name} (${x.region_name})`]) }, { key: 'show', label: 'Show', opts: [['shiny', 'Shiny'], ['evolve', 'Can Evolve']] },
        { key: 'type', label: 'Type', opts: Object.keys(TYPE_C).map((x) => [x, title(x)]) }, { key: 'rarity', label: 'Rarity', opts: MON_RARITIES.map((k) => [k, RARITY[k][0]]) }, { key: 'lv', label: 'Level', opts: LV_BANDS }],
      change: () => { st.shown = {}; paint(); } }), results);
    paint();
    // The Training Center (unchanged: how far along, how long left; collected there).
    const pic = (p) => h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '', loading: 'lazy' });
    const tcBox = h('section', { class: `ws-house wm-card tint-${'ryg'[owned.length % 3]}`, 'aria-label': 'Training Center' }); body.append(tcBox);
    tcBox.append(h('div', { class: 'ws-house-h' }, h('h3', { class: 'wm-h3' }, 'Training Center'), h('span', { class: 'ws-count' }, String(tc.length))));
    if (!tc.length) tcBox.append(h('p', { class: 'wm-empty' }, 'No Pokémon are training.'));
    else tcBox.append(h('div', { class: 'wm-list' }, tc.map((tr) => {
      const p = tr.mon, now = nowSec(), done = !tr.open && now >= tr.ends;
      const pct = tr.open ? Math.min(100, (100 * (tr.level_now - tr.level)) / Math.max(1, S.train.cap - tr.level)) : Math.max(0, Math.min(100, (100 * (now - tr.start)) / Math.max(1, tr.ends - tr.start)));
      return h('div', { class: 'ws-away' }, pic(p), h('div', null,
        h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark(true) : null),
        h('small', null, `Lv. ${tr.level} Now Lv. ${tr.level_now} · ${trainLeft(tr)}`),
        h('div', { class: 'wb-xp', title: 'Training' }, h('i', { style: `width:${pct}%` })),
        h('small', null, done ? 'Ready: collect it at the Training Center in Pinewood Village.' : tr.open ? `${title(tr.focus || 'balanced')} training until you collect it at the Training Center.` : `${tr.hours} hours of ${title(tr.focus || 'balanced')} training. Collect it at the Training Center in Pinewood Village.`)));
    })));
  }
  function evoText(s) {
    if (!s.evolves || !s.evolves.length) return 'It does not evolve.';
    return s.evolves.map((e) => {
      const into = sp(e.into) ? sp(e.into).name : title(e.into);
      if (e.kind === 'level') return `Evolves into ${into} at Lv. ${e.level}${e.time ? ` (at ${e.time})` : ''}.`;
      if (e.kind === 'item') return `Evolves into ${into} with a ${title(e.item.replace(/-/g, ' '))}.`;
      if (e.kind === 'friend') return `Evolves into ${into} when it's very friendly with you${e.time ? ` (at ${e.time})` : ''}.`;
      if (e.kind === 'trade') return `Evolves into ${into} by trading (coming in a later update).`;
      return `Evolves into ${into} when it ${e.text || 'meets a special condition'} (coming in a later update).`;
    }).join(' ');
  }
  function monDetail(body, id, show) {
    const all = [...S.party, ...(S.storage || []), ...(S.home || []), ...(S.daycare || []).map((t) => t.mon)];
    const p = all.find((x) => x.id === id); if (!p) return show('team');
    const s = sp(p.sp); const inParty = S.party.some((x) => x.id === id);
    const statNames = ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'];
    const [rn, rc] = RARITY[p.shiny ? s.shiny_tier : s.tier] || RARITY.common;
    const area = areaOf(p.area);
    const act = async (fn) => { try { await fn(); show('mon', id); } catch (e) { toast(e.message); } };
    // (release 33e, the owner: "Remove the make a leader button ... That window should only show the current button for
    // that window like it should only show back | assign buddy | fly": the team and the card are changed in their lists)
    const actions = h('div', { class: 'wm-actions' },
      h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => show(monFrom || 'team') }, '‹ Back'),
      S.buddy === id ? h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => act(async () => { const j = await api('buddy', { mon: 0 }); sayEvents(j); }) }, 'Stop Buddy') : h('button', { type: 'button', class: 'wa-btn sm', onclick: () => act(async () => { const j = await api('buddy', { mon: id }); sayEvents(j); }) }, 'Assign Buddy'),
      null);
    // Release 18g: Fly or Dig from here (Trainer Level 20, the Pokémon Lv. 30, one big enough to carry you for Fly).
    if (inParty) for (const sk of (p.skills || []).filter((k) => k === 'fly' || k === 'dig')) {
      actions.append(h('button', { type: 'button', class: 'wa-btn sm', title: (S.level || 1) < (S.travel_level || 20) ? `Opens At Trainer Level ${S.travel_level || 20}` : '', onclick: () => {
        if ((S.level || 1) < (S.travel_level || 20)) { toast(`Travelling with Pokémon opens at Trainer Level ${S.travel_level || 20}.`); return; }
        // Release 20b (the owner: "you can only use the fly and swim with your pokemon if that pokemon is your buddy").
        if (sk === 'fly' && S.buddy !== p.id) { toast(`Only your Buddy can fly you. Make ${p.call || p.name} your Buddy first.`, 3200); return; }
        body.closest('.wm').remove(); closeMenuHook = null; mode = 'world'; sk === 'fly' ? flyFlow(p) : travelFlow(p, sk);
      } }, sk === 'fly' ? 'Fly' : 'Dig'));
    }
    body.append(actions, h('div', { class: 'wm-detail mon' },
      h('div', { class: 'wm-pic' }, p.sp === 'spinda' ? h('img', { src: spr(p.pic || p.dex, { anim: true, shiny: p.shiny }), alt: p.name, ref: (el) => paintSpinda(el, p, false), onerror: (e) => { e.target.onerror = null; e.target.src = spr(p.pic || p.dex, { shiny: p.shiny }); } }) : heroPic(p.pic || p.dex, p.shiny, p.name, p), h('b', null, p.call || p.name, gsym(p)), p.shiny ? shinyMark() : null, h('small', null, `Lv. ${p.level} · No. ${String(p.num || p.dex).padStart(3, '0')}`), types(p.types), h('span', { class: 'wb-rar', style: `position:static;--rc:${rc}` }, rn)),
      h('div', { style: 'display:flex;flex-direction:column;gap:12px;min-width:0' },
        evoCard(p, s, body, show),
        toolsCard(p, body, show),
        monItems(body, p, show, false),
        h('div', { class: 'wm-card' }, h('h3', null, 'Stats'), ...p.stats.map((v, i) => h('div', { class: 'wm-stat' }, h('span', null, statNames[i]), h('b', { class: i && i === p.nature_up ? 'up' : i && i === p.nature_down ? 'down' : '' }, i === 0 ? `${p.hp}/${v}` : v), h('i', { style: `--p:${Math.min(100, v / (p.level * 2.2 + 20) * 100)}%;--sc:${['#5fe07a', '#ef5a4b', '#f2c94c', '#6cb8ff', '#7ee2a8', '#ff7ab6'][i]}` }))),
          h('div', { class: 'wb-xp', title: 'Experience To The Next Level' }, h('i', { style: `width:${Math.min(100, (100 * (p.xp - p.xp_from)) / Math.max(1, p.xp_next - p.xp_from))}%` })), h('small', { style: 'color:var(--faint)' }, `${Math.max(0, p.xp_next - p.xp).toLocaleString()} Exp. to Lv. ${p.level + 1}`)),
        h('div', { class: 'wm-card' }, h('h3', null, 'Moves'), h('div', { class: 'wm-moves' }, p.moves.map((x) => h('div', { class: `wm-move ${x.sig ? 'sig' : ''}`, style: `--tc:${TYPE_C[x.type]}` }, h('b', null, x.name, x.sig ? h('span', { class: 'wm-sig', title: 'Only its own kind learns this move' }, 'Signature') : null), h('small', null, `${title(x.type)} · ${CLS[x.cls] || 'Status'}${x.power ? ` · Power ${x.power}` : ''} · PP ${x.pp}/${x.max}`))))),
        h('div', { class: 'wm-card' }, h('h3', null, 'Nature And Ability'), h('dl', { class: 'wm-facts' },
          h('dt', null, 'Travel'), h('dd', null, (p.skills || []).length ? (p.skills || []).map((k) => ({ fly: 'Fly To Towns', dig: 'Dig To Towns', surf: 'Carries You Across Water', lava: 'Carries You Over Lava' })[k]).join(' · ') : p.level < (S.travel_mon_level || 30) ? `From Lv. ${S.travel_mon_level || 30}, By Its Type` : p.carry ? 'None For Its Type' : 'Too Small To Carry You'),
          h('dt', null, 'Nature'), h('dd', null, p.nature, p.mint ? ` (${p.mint} Mint)` : '', p.nature_up ? ` · +${statNames[p.nature_up]}, −${statNames[p.nature_down]}` : ' · No Change'),
          h('dt', null, 'Training Points'), h('dd', null, (p.evs || []).some((x) => x) ? (p.evs || []).map((x, i) => (x ? `${statNames[i]} ${x}` : '')).filter(Boolean).join(' · ') + ` (${(p.evs || []).reduce((a, b) => a + b, 0)}/510)` : 'None Yet: Beating Pokémon Gives Some'),
          p.everstone ? h('dt', null, 'Holding') : null, p.everstone ? h('dd', null, 'Everstone (Won’t Evolve)') : null,
          h('dt', null, 'Ability'), h('dd', null, p.ability || '—', p.ha ? h('span', { class: 'wa-ha' }, ' ★ Hidden Ability') : null),
          p.knack ? h('dt', null, 'Ability Strength') : null, p.knack ? h('dd', null, `${p.knack}%`, h('small', { style: 'color:var(--faint)' }, p.ability_played === false ? ' · Its ability does nothing in battle yet' : ' · Its own, from its DNA')) : null), p.ability_text ? h('p', null, p.ability_text) : null),
        whoItIs(p, () => show('mon', id)),
        h('div', { class: 'wm-card' }, h('h3', null, 'About'), h('dl', { class: 'wm-facts' },
          h('dt', null, 'Caught'), h('dd', null, area ? area.name : 'Pinewood Village', p.caught ? ` · ${new Date(p.caught * 1000).toLocaleDateString()}` : ''),
          h('dt', null, 'Ball'), h('dd', null, title((p.ball || 'poke-ball').replace(/-/g, ' '))),
          h('dt', null, 'Items Found'), h('dd', null, String(p.found || 0)),
          h('dt', null, 'Evolution'), h('dd', null, evoText(s))), h('p', null, s.entry)))));
  }

  // Release 18n: how a Pokémon evolves, and an Evolve button when it can now (the server says so: its level or
  // friendship, the time of day, no Everstone). Evolving asks first.
  function evoCard(p, s, body, show) {
    const into = p.evolve && sp(p.evolve);
    const card = h('div', { class: 'wm-card' }, h('h3', null, 'Evolution'), h('p', null, evoText(s)));
    if (into && p.away) card.append(h('p', { class: 'ws-note' }, `It can evolve into ${into.name}. Bring it back first.`));
    else if (into) card.append(h('button', { type: 'button', class: 'wa-btn ws-evolve', onclick: () => evolveAsk(p, into, body, show) }, `Evolve Into ${into.name}`));
    else if (p.everstone && (s.evolves || []).length) card.append(h('p', { class: 'ws-note' }, 'It holds an Everstone, so it won’t evolve.'));
    else if (p.away && (s.evolves || []).length) card.append(h('p', { class: 'ws-note' }, 'Bring it back first to evolve it.'));
    else if ((s.evolves || []).some((e) => e.kind === 'level' || e.kind === 'friend')) card.append(h('p', { class: 'ws-note' }, 'Not ready to evolve yet.'));
    return card;
  }
  function evolveAsk(p, into, body, show) {
    const yes = h('button', { type: 'button', class: 'wa-btn', onclick: async () => {
      yes.disabled = true;
      let j; try { j = await api('evolve', { mon: p.id }); } catch (er) { toast(er.message); show('mon', p.id); return; }
      const evo = (j.events || []).find((x) => x.t === 'evolve');
      body.closest('.wm').remove(); closeMenuHook = null;
      if (evo) await evolveScene(evo);
      for (const a of S.learn || []) await learnScene(a);
      openMenu('mon', p.id);
    } }, 'Evolve');
    body.replaceChildren(h('div', { class: 'wm-card ws-confirm' },
      h('div', { class: 'ws-evo-pics' }, heroPic(p.pic || p.dex, p.shiny, p.name, p), h('span', { 'aria-hidden': 'true' }, '→'), heroPic(into.id, p.shiny, into.name)),
      h('h3', null, `Evolve ${p.call || p.name} Into ${into.name}?`),
      h('p', null, 'This can’t be undone.'),
      h('div', { class: 'wa-row' }, yes, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => show('mon', p.id) }, 'Not Now'))));
  }

  // Who a Pokémon is (release 13b; the owner, 22 Nov 2026: "add in more unique identifiers for a Pokémon").
  function whoItIs(p, again) {
    const statShort = ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'];
    const nameDd = h('dd', null, p.call || p.name, ' ', h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => {
      const input = h('input', { class: 'input', value: p.nick || '', maxlength: '12', placeholder: p.name, 'aria-label': 'Nickname' });
      const save = async () => { try { await api('nickname', { mon: p.id, name: input.value }); again(); } catch (e) { toast(e.message); } };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
      nameDd.replaceChildren(input, ' ', h('button', { type: 'button', class: 'wa-btn sm', onclick: save }, 'Save'), ' ', h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: again }, 'Cancel'));
      input.focus();
    } }, p.nick ? 'Change Nickname' : 'Give A Nickname'));
    const fact = (k, v) => (v ? [h('dt', null, k), h('dd', null, v)] : []);
    return h('div', { class: 'wm-card' }, h('h3', null, 'Who It Is'), h('dl', { class: 'wm-facts' },
      h('dt', null, 'Name'), nameDd,
      ...fact('Gender', p.gender === 'm' ? 'Male ♂' : p.gender === 'f' ? 'Female ♀' : 'Unknown'),
      ...fact('Personality', p.title ? `${p.call || p.name} ${p.title}` : ''),
      ...fact('Characteristic', p.characteristic ? `${p.characteristic}.` : ''),
      ...fact('Size', p.height ? `${p.size_class} · ${(p.height / 10).toFixed(2)} m · ${(p.weight / 10).toFixed(1)} kg` : ''),
      ...fact('Form', p.form_name),
      ...fact('ID No.', p.idno),
      ...fact('Original Trainer', p.ot || '—'),
      ...(p.parents ? fact('Parents', p.parents) : []),
      ...fact('Met At', p.met ? `Level ${p.met}` : 'Not Recorded'),
      ...fact('Hidden Strengths', (p.judge || []).map((j, i) => `${statShort[i]} ${j}`).join(' · ')),
      ...(p.dna ? [h('dt', null, 'DNA'), h('dd', null, dnaStrip(p.dna), h('code', { class: 'wa-dna-code' }, p.dna.toUpperCase().match(/.{4}/g).join(' ')))] : [])));
  }
  // A Pokémon's DNA as sixteen coloured genes (release 13d): its hue from the gene, its brightness from the next.
  function dnaStrip(dna) {
    const strip = h('span', { class: 'wa-dna', 'aria-hidden': 'true' });
    for (let i = 0; i < 32; i += 2) { const v = parseInt(dna.slice(i, i + 2), 16), w = parseInt(dna.slice((i + 2) % 32, (i + 4) % 32 || 32), 16); strip.append(h('i', { style: `background:hsl(${Math.round((v / 256) * 360)} 70% ${35 + Math.round((w / 255) * 30)}%)` })); }
    return strip;
  }
  // Spinda (release 13d): every one has its own spots, painted on its picture from its DNA, as in the games.
  const spindaCache = new Map();
  function paintSpinda(img, mon, back) {
    if (!img || !mon || mon.sp !== 'spinda' || !mon.dna) return;
    const key = `${mon.dna}|${back ? 'b' : 'f'}|${mon.shiny ? 's' : ''}`;
    if (spindaCache.has(key)) { img.src = spindaCache.get(key); return; }
    const base = new Image();
    base.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = base.naturalWidth; c.height = base.naturalHeight;
        const g = c.getContext('2d'); g.drawImage(base, 0, 0);
        const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
        const gs = window.WAFX ? window.WAFX.genes(mon.dna) : [];
        const spot = mon.shiny ? [120, 168, 40] : [200, 56, 56];
        // Four spots on the cream fur of the head and body, each placed and sized by two genes.
        const spots = [[0.32, 0.22], [0.62, 0.22], [0.38, 0.5], [0.6, 0.55]].map(([bx, by], i) => ({ x: (bx + ((gs[i * 2] || 128) / 255 - 0.5) * 0.22) * c.width, y: (by + ((gs[i * 2 + 1] || 128) / 255 - 0.5) * 0.2) * c.height, r: c.width * (0.035 + ((gs[8 + i] || 128) / 255) * 0.03) }));
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
          const o = (y * c.width + x) * 4; if (px[o + 3] < 200) continue;
          const r = px[o], gg = px[o + 1], b = px[o + 2]; if (!(r > 190 && gg > 160 && b > 110 && r - b > 30)) continue; // cream fur only
          if (spots.some((s) => (x - s.x) ** 2 + (y - s.y) ** 2 <= s.r * s.r)) { px[o] = spot[0]; px[o + 1] = spot[1]; px[o + 2] = spot[2]; }
        }
        g.putImageData(d, 0, 0);
        const url = c.toDataURL(); spindaCache.set(key, url); img.src = url;
      } catch (_) { /* the plain picture stays */ }
    };
    base.src = spr(mon.pic || 327, { back, shiny: mon.shiny });
  }

  const dexState = { q: '', status: 'all', region: '', type: '', rarity: '', family: '', gen: '', kind: '', shown: 90 };
  // The Pokédex (release 18o; the owner's brief, like Pokémon GO's): every Pokémon's number, picture and name in a grid;
  // the ones not yet discovered are silhouettes. A region's Pokédex holds the Pokémon living there and their evolutions.
  // Registered means caught; discovered means seen.
  function dexBase(regionId) {
    const all = Object.entries(D.species).sort((a, b) => (a[1].num || a[1].id) - (b[1].num || b[1].id) || a[1].id - b[1].id);
    const r = D.regions.find((x) => x.id === regionId);
    if (!r) return all;
    const fams = new Set(r.areas.flatMap((a) => a.wild.map((w) => (D.species[w.p] || {}).family)).filter((f) => f != null));
    return all.filter(([, s]) => fams.has(s.family));
  }
  function dexTab(body, _, show) {
    const seen = new Set(S.seen || []), caught = new Set(S.caught || []), shinies = new Set(S.shiny_caught || []);
    const grid = h('div', { class: 'wd-grid' }), count = h('p', { class: 'wd-count' }), more = h('div', { class: 'ws-more' }), progress = h('div', { class: 'wd-progress' });
    const st = dexState;
    const paint = () => {
      const base = dexBase(st.region);
      const reg = base.filter(([k]) => caught.has(k)).length, disc = base.filter(([k]) => seen.has(k)).length;
      const rname = (D.regions.find((x) => x.id === st.region) || {}).name;
      progress.replaceChildren(
        h('div', { class: 'wd-bar', role: 'img', 'aria-label': `${reg} registered, ${disc} discovered, of ${base.length}` }, h('i', { class: 'seen', style: `width:${(100 * disc) / Math.max(1, base.length)}%` }), h('i', { style: `width:${(100 * reg) / Math.max(1, base.length)}%` })),
        h('p', null, h('b', null, `Registered ${reg}`), ` · Discovered ${disc} · ${base.length} In ${rname ? `The ${rname} Pokédex` : 'The National Pokédex'}`));
      const q = st.q.trim().toLowerCase(), num = q.replace(/^#?0*/, '');
      const list = base.filter(([k, s]) => {
        const isSeen = seen.has(k), isCaught = caught.has(k);
        if (st.status === 'caught' && !isCaught) return false;
        if (st.status === 'uncaught' && isCaught) return false;
        if (st.status === 'seen' && !isSeen) return false;
        if (st.status === 'unseen' && isSeen) return false;
        if (st.type && !(isSeen && s.types.includes(st.type))) return false;
        if (st.rarity && s.tier !== st.rarity) return false;
        if (st.gen && String(s.gen) !== st.gen) return false;
        if (st.kind === 'legend' && !s.legend) return false;
        if (st.kind === 'myth' && !s.myth) return false;
        if (st.kind === 'dynamax' && !s.dynamax) return false;
        if (st.kind === 'shiny' && !shinies.has(k)) return false;
        if (st.family && String(s.family) !== st.family) return false;
        if (q && !(isSeen && s.name.toLowerCase().includes(q)) && !(num && String(s.num || s.id) === num)) return false;
        return true;
      });
      count.textContent = `Showing ${Math.min(list.length, st.shown)} Of ${list.length}`;
      grid.replaceChildren(...list.slice(0, st.shown).map(([k, s]) => {
        const isSeen = seen.has(k);
        return h('button', { type: 'button', class: `wd-e ${isSeen ? '' : 'unseen'} ${caught.has(k) ? 'caught' : ''}`, 'aria-label': isSeen ? s.name : `No. ${String(s.num || s.id).padStart(3, '0')}: Not Yet Discovered`, onclick: () => show('entry', k) },
          caught.has(k) ? h('span', { class: 'wb-caught', title: 'Registered' }) : null, shinies.has(k) ? shinyMark(true) : null,
          h('img', { src: spr(s.id), alt: '', loading: 'lazy' }), h('small', null, `No. ${String(s.num || s.id).padStart(3, '0')}`), h('b', null, isSeen ? s.name : '???'));
      }));
      if (!list.length) grid.append(h('p', { class: 'wm-empty' }, 'No Pokémon match.'));
      more.replaceChildren(...(list.length > st.shown ? [h('button', { type: 'button', class: 'wa-btn ghost sm', onclick: () => { st.shown += 180; paint(); } }, 'Show More')] : []));
    };
    const families = new Map(); for (const [, s] of Object.entries(D.species)) if ((!s.from || !D.species[s.from]) && !families.has(s.family)) families.set(s.family, s.name);
    const gens = [...new Set(Object.values(D.species).map((s) => s.gen))].filter(Boolean).sort((a, b) => a - b);
    body.append(progress,
      filterBar(st, { q: 'q', ph: 'Name Or Number', label: 'Search The Pokédex', main: { key: 'region', label: 'Pokédex', opts: [['', 'National Pokédex'], ...D.regions.map((r) => [r.id, `${r.name} Pokédex`])] },
        cats: [{ key: 'status', label: 'Show', none: 'all', opts: [['caught', 'Registered'], ['uncaught', 'Not Registered'], ['seen', 'Discovered'], ['unseen', 'Not Yet Discovered']] },
          { key: 'gen', label: 'Generation', opts: gens.map((g) => [String(g), `Generation ${g}`]) }, { key: 'type', label: 'Type', opts: Object.keys(TYPE_C).map((x) => [x, title(x)]) },
          { key: 'rarity', label: 'Rarity', opts: MON_RARITIES.map((k) => [k, RARITY[k][0]]) }, { key: 'kind', label: 'Kind', opts: [['legend', 'Legendary'], ['myth', 'Mythical'], ['dynamax', 'Dynamax'], ['shiny', 'Shiny Registered']] },
          { key: 'family', label: 'Family', opts: [...families].sort((x, y) => x[1].localeCompare(y[1])).map(([id, n]) => [String(id), `${n} Family`]) }],
        change: () => { st.shown = 90; paint(); } }),
      count, grid, more);
    paint();
  }
  function dexEntry(body, slug, show) {
    const s = sp(slug), seen = new Set(S.seen || []), caught = new Set(S.caught || []);
    const isSeen = seen.has(slug), isCaught = caught.has(slug), shiny = (S.shiny_caught || []).includes(slug);
    const [rn, rc] = RARITY[s.tier] || RARITY.common;
    const places = D.regions.flatMap((r) => r.areas).filter((a) => a.wild.some((w) => w.p === slug));
    const keyOf = (x) => Object.keys(D.species).find((k) => D.species[k] === x);
    const line = Object.values(D.species).filter((x) => x.family === s.family && !x.mega && !x.dynamax).sort((a, b) => (a.num || a.id) - (b.num || b.id) || a.id - b.id);
    const status = isCaught ? 'Registered' : isSeen ? 'Discovered' : 'Not Yet Discovered';
    body.append(h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => show('dex') }, '‹ Pokédex')),
      h('div', { class: 'wm-detail' },
        h('div', { class: 'wm-pic' },
          isSeen ? heroPic(s.id, false, s.name) : h('img', { src: spr(s.id), alt: 'Unknown', class: 'wd-shadow', onerror: (e) => { e.target.onerror = null; e.target.src = spr(s.id); } }),
          h('b', null, isSeen ? s.name : '???'), h('small', null, `No. ${String(s.num || s.id).padStart(3, '0')}${isSeen ? ` · ${s.genus}` : ''}`),
          isSeen ? types(s.types) : null, h('span', { class: 'wb-rar', style: `position:static;--rc:${rc}` }, rn),
          h('span', { class: `wd-status ${isCaught ? 'caught' : isSeen ? 'seen' : ''}` }, status, shiny ? shinyMark(true) : null),
          isSeen ? h('small', { class: 'wa-shiny-tier' }, 'Shiny: ', rarityChip(s.shiny_tier)) : null),
        h('div', { style: 'display:flex;flex-direction:column;gap:12px;min-width:0' },
          h('div', { class: 'wm-card' }, h('h3', null, 'Pokédex Entry'), h('p', null, isCaught ? s.entry : isSeen ? 'Catch it to register it and read its full entry.' : 'Explore to find this Pokémon.')),
          isSeen ? kinCard(slug, s, show) : null,
          h('div', { class: 'wm-card' }, h('h3', null, 'Evolution'),
            line.length > 1 ? h('div', { class: 'wd-line' }, line.flatMap((c, i) => {
              const k = keyOf(c), cs = seen.has(k);
              const b = h('button', { type: 'button', class: `wd-step ${c === s ? 'on' : ''}`, onclick: () => show('entry', k) }, h('img', { src: spr(c.id), alt: '', class: cs ? '' : 'wd-shadow', loading: 'lazy' }), h('b', null, cs ? c.name : '???'), caught.has(k) ? h('small', null, 'Registered') : null);
              return i ? [h('span', { class: 'wd-arrow', 'aria-hidden': 'true' }, '›'), b] : [b];
            })) : h('p', null, 'It has no evolutions.'),
            isSeen && line.length > 1 ? h('p', null, evoText(s)) : null),
          h('div', { class: 'wm-card' }, h('h3', null, 'Where To Find It'), places.length ? h('dl', { class: 'wm-facts' }, places.flatMap((a) => { const w = a.wild.find((x) => x.p === slug); return [h('dt', null, a.hidden && !isSeen ? 'A Hidden Place' : a.name), h('dd', null, w.time ? `At ${w.time}` : 'Day And Night')]; })) : h('p', null, s.costume ? 'Anywhere in every region, very rarely, once you’re strong enough.' : 'Not in the wild. Evolve a Pokémon to get it.')))));
  }
  // Release 23h: what the Pokédex knows of a Pokémon's relatives: a regional form's own Pokémon, look-alikes that aren't
  // family, and the Paradox Pokémon's ancient or future likeness.
  function kinCard(slug, s, show) {
    const notes = [];
    const link = (k) => { const o = D.species[k]; return o ? h('button', { type: 'button', class: 'wa-link', onclick: () => show('entry', k) }, o.name) : k; };
    if (s.regional && D.species[s.regional]) notes.push(h('p', null, `${s.name} is a regional form of `, link(s.regional), '. It grew different in another land.'));
    for (const [a, b, k] of D.kin || []) {
      if (a !== slug && b !== slug) continue;
      const other = a === slug ? b : a;
      if (k === 'look') notes.push(h('p', null, 'It looks like ', link(other), ', but they aren’t family. They grew alike in different places.'));
      else if (a === slug) notes.push(h('p', null, k === 'past' ? 'Some say it is what ' : 'Some say it is what ', link(other), k === 'past' ? ' was like long, long ago.' : ' will be like far in the future.'));
      else notes.push(h('p', null, 'Some say ', link(other), k === 'past' ? ' is what it was like long, long ago.' : ' is what it will be like far in the future.'));
    }
    return notes.length ? h('div', { class: 'wm-card' }, h('h3', null, 'Relatives And Look-Alikes'), ...notes) : null;
  }
  const ITEM_INFO = { 'beast-ball': 'Five times as good on Ultra Beasts. It hardly works on anything else.', 'mega-stone': 'Kept, not used up. Once a battle, one of your Pokémon that has a Mega can Mega Evolve until the battle ends.', 'ability-capsule': 'Switches a Pokémon to its other ability.', everstone: 'A Pokémon holding it won’t evolve by level or friendship. Use another on it to take it back.', 'adamant-mint': 'Stats follow Adamant: more Attack, less Sp. Atk.', 'jolly-mint': 'Stats follow Jolly: more Speed, less Sp. Atk.', 'modest-mint': 'Stats follow Modest: more Sp. Atk, less Attack.', 'timid-mint': 'Stats follow Timid: more Speed, less Attack.', 'bold-mint': 'Stats follow Bold: more Defense, less Attack.', 'calm-mint': 'Stats follow Calm: more Sp. Def, less Attack.', 'serious-mint': 'Stats follow Serious: no change.', 'quick-ball': 'Five times as good on the first turn of a battle.', 'timer-ball': 'Better the longer a battle goes on, up to four times.', 'dusk-ball': 'Three times as good at night and in caves.', 'net-ball': 'Three and a half times as good on Water and Bug Pokémon.', 'dive-ball': 'Three and a half times as good by the lake and the shore.', 'nest-ball': 'Better on low-level Pokémon, up to four times.', 'repeat-ball': 'Three and a half times as good on a kind you have caught before.', 'level-ball': 'Better when your Pokémon is a higher level, up to eight times.', 'heal-ball': 'A Pokémon caught with it is fully healed.', 'friend-ball': 'A Pokémon caught with it is friendly at once.', 'luxury-ball': 'A Pokémon caught with it grows friendly twice as fast.', 'poke-ball': 'Catches wild Pokémon.', 'great-ball': 'Better than a Poké Ball.', 'ultra-ball': 'Better than a Great Ball.', 'master-ball': 'The best ball there is. Even it can miss the rarest Pokémon, and high levels are harder.', potion: 'Heals 20 HP.', 'super-potion': 'Heals 50 HP.', 'full-heal': 'Cures any status problem.', revive: 'Brings back a fainted Pokémon with half its HP.', 'rare-candy': 'Raises a Pokémon by one level.', 'max-potion': 'Heals all HP.', 'max-revive': 'Brings back a fainted Pokémon with all its HP.' };
  Object.assign(ITEM_INFO, { 'hyper-potion': 'Heals 120 HP.', 'full-restore': 'Heals all HP and cures any status problem.', antidote: 'Cures poison.', 'paralyze-heal': 'Cures paralysis.', 'burn-heal': 'Cures a burn.', 'ice-heal': 'Thaws a frozen Pokémon.', awakening: 'Wakes a sleeping Pokémon.', elixir: 'Gives back 10 PP to each move.', 'max-elixir': 'Gives back all PP to each move.' });
  const itemInfo = (k) => ITEM_INFO[k] || (k.endsWith('-stone') ? 'Makes certain Pokémon evolve.' : '');
  const itemName = (k) => (META.items.find((i) => i.key === k) || {}).name || title(k.replace(/-/g, ' '));
  // Release 18a: the bag in groups, and what each item is for on one Pokémon (from the server's `uses`).
  const BATTLE_ITEMS = ['potion', 'super-potion', 'hyper-potion', 'max-potion', 'full-restore', 'antidote', 'paralyze-heal', 'burn-heal', 'ice-heal', 'awakening', 'full-heal', 'revive', 'max-revive', 'elixir', 'max-elixir'];
  const STATUS_WORD = { psn: 'Poison', tox: 'Bad Poison', par: 'Paralysis', brn: 'Burn', frz: 'Freezing', slp: 'Sleep' };
  function useWhy(k, why, p) {
    if (why === 'cure') return `Cures ${STATUS_WORD[p.status] || 'Status'}`;
    if (why === 'revive') return k === 'max-revive' ? 'Revives With Full HP' : 'Revives With Half HP';
    if (why === 'heal') { const n = { potion: 20, 'super-potion': 50, 'hyper-potion': 120 }[k]; return n ? `Heals ${Math.min(n, p.max - p.hp)} HP` : 'Heals All HP'; }
    if (why === 'pp') return 'Restores PP';
    if (why === 'evolve') return 'Evolves It';
    if (why === 'level') return `Up To Lv. ${p.level + 1}`;
    return title((itemInfo(k).split(':')[0] || '').replace(/\.$/, '')).slice(0, 40);
  }
  // The items in the bag that fit this Pokémon, best first.
  const fitsOwned = (p) => (p.uses || []).filter((u) => (S.items || {})[u[0]] > 0 || (u[0] === 'everstone' && p.everstone));
  async function useOn(k, id, body, back) {
    try {
      const j = await api('use', { item: k, mon: id }); const ev = j.events || [];
      const evo = ev.find((e) => e.t === 'evolve');
      if (evo) { body.closest('.wm').remove(); closeMenuHook = null; await evolveScene(evo); for (const a of S.learn || []) await learnScene(a); openMenu('team'); return; }
      ev.forEach((e) => e.text && toast(e.text)); back();
    } catch (e) { toast(e.message); }
  }
  function ballIcon(k) { return h('span', { class: 'wb-ball', style: `position:static;--bc:${BALL_C[k]}` }); }
  function itemIcon(k) {
    // Release 18a: the item's own picture (src/wild_web.rs `item_pic`); the drawn shape only if it can't load.
    const im = h('img', { class: 'wi-pic', src: `${API}/items/${k}.png`, alt: '', loading: 'lazy' });
    im.onerror = () => { im.replaceWith(itemShape(k)); };
    return im;
  }
  function itemShape(k) {
    if (BALL_C[k]) return ballIcon(k);
    const col = { potion: '#a35ad8', 'super-potion': '#e2575a', 'full-heal': '#f2c94c', revive: '#f2d35a', 'max-potion': '#3b8fe5', 'max-revive': '#ffd34d', 'rare-candy': '#6cb8ff' }[k] || { 'leaf-stone': '#4caf50', 'fire-stone': '#ef6c2a', 'water-stone': '#3b8fe5', 'thunder-stone': '#e5c400', 'moon-stone': '#8a8aa8', 'sun-stone': '#ffb63a', 'dusk-stone': '#4a3a6a', 'dawn-stone': '#c9a7f0', 'shiny-stone': '#f4f0d0', 'ice-stone': '#9fe0f0' }[k] || '#aaa';
    return h('span', { style: `width:26px;height:${k.endsWith('-stone') ? 22 : 30}px;border-radius:${k.endsWith('-stone') ? '50% 50% 45% 45%' : '6px 6px 9px 9px'};background:${col};box-shadow:inset 0 0 0 2px rgba(0,0,0,.35), inset 4px 4px 0 rgba(255,255,255,.3)` });
  }
  // The Bag (release 18o; the owner's brief): the items in five groups, each with its picture, name and how many; a tap
  // opens the item, with only what can really be done with it. (Using items is easiest from a Pokémon's page, which
  // offers just the ones that would help it.)
  const BAG_KINDS = [
    ['balls', 'Poké Balls', (k) => !!BALL_C[k]],
    ['heal', 'Potions And Healing', (k) => ['potion', 'super-potion', 'hyper-potion', 'max-potion', 'full-restore', 'revive', 'max-revive', 'elixir', 'max-elixir', 'antidote', 'paralyze-heal', 'burn-heal', 'ice-heal', 'awakening', 'full-heal'].includes(k)],
    ['evo', 'Evolution Items', (k) => k.endsWith('-stone')],
    ['battle', 'Battle Items', (k) => k === 'rare-candy' || k === 'ability-capsule' || k.endsWith('-mint')],
    ['other', 'Other', () => true],
  ];
  const bagKind = (k) => BAG_KINDS.find(([, , test]) => test(k))[0];
  const bagState = { q: '', kind: 'all' };
  function bagTab(body, arg, show) {
    const forMon = arg && arg.mon;
    if (forMon) { const p = [...S.party, ...(S.storage || [])].find((x) => x.id === forMon); if (p) { monItems(body, p, show, true); return; } }
    const at = (k) => { const i = META.items.findIndex((x) => x.key === k); return i < 0 ? 999 : i; };
    const items = Object.entries(S.items || {}).filter(([, n]) => n > 0).sort((a, b) => at(a[0]) - at(b[0]));
    const tools = ownedTools();
    if (!items.length && !tools.length) { body.append(h('p', { class: 'wm-empty' }, 'Your bag is empty. The Pokémart in Pinewood Village sells Poké Balls and Potions.')); return; }
    const kinds = BAG_KINDS.filter(([key]) => items.some(([k]) => bagKind(k) === key));
    if (tools.length) kinds.push(['tools', 'Poké Tools', () => false]);
    if (bagState.kind !== 'all' && !kinds.some(([key]) => key === bagState.kind)) bagState.kind = 'all';
    const total = items.reduce((a, [, n]) => a + n, 0) + tools.reduce((a, [, n]) => a + n, 0);
    const out = h('div');
    const paint = () => {
    out.replaceChildren();
    const w = bagState.q.trim().toLowerCase(), named = (name) => !w || String(name).toLowerCase().includes(w);
    for (const [key, label] of kinds) {
      if (bagState.kind !== 'all' && bagState.kind !== key) continue;
      if (key === 'tools') {
        const mine = tools.filter(([k]) => { const t = toolInfo(k); return t && named(t.name); });
        if (mine.length) out.append(h('h3', { class: 'wm-h3' }, label), h('div', { class: 'wi-grid' }, mine.map(([k, n]) => { const t = toolInfo(k); return t ? h('button', { type: 'button', class: 'wi-cell', onclick: () => show('tool', k) }, h('span', { class: 'wi-ico' }, toolIcon(k)), h('b', null, t.name), h('small', null, `× ${n}`)) : null; })));
        continue;
      }
      const here = items.filter(([k]) => bagKind(k) === key && named((META.items.find((i) => i.key === k) || { name: title(k) }).name));
      if (here.length) out.append(h('h3', { class: 'wm-h3' }, label), h('div', { class: 'wi-grid' }, here.map(([k, n]) => {
        const meta = META.items.find((i) => i.key === k) || { name: title(k) };
        return h('button', { type: 'button', class: `wi-cell ${meta.rare ? 'rare' : ''}`, onclick: () => show('item', k) }, h('span', { class: 'wi-ico' }, itemIcon(k)), h('b', null, meta.name), h('small', null, `× ${n}`));
      })));
    }
      if (!out.children.length) out.append(h('p', { class: 'wm-empty' }, 'No items match.'));
    };
    // (release 36a: a search and its category, as every list)
    body.append(filterBar(bagState, { q: 'q', ph: 'Search Items', label: 'Search Your Bag', main: { key: 'kind', label: 'Category', opts: [['all', 'All Items'], ...kinds.map(([key, label]) => [key, label])] }, change: () => paint() }),
      h('p', { class: 'wd-count' }, `${total} Item${total === 1 ? '' : 's'} In Your Bag`), out);
    paint();
  }
  // One item: its picture, how many, what it does, and only the actions it really has.
  function itemPage(body, k, show) {
    const meta = META.items.find((i) => i.key === k) || { name: title(k.replace(/-/g, ' ')) };
    const n = (S.items || {})[k] || 0;
    const mons = [...S.party, ...(S.storage || [])];
    const helps = mons.filter((p) => (p.uses || []).some((u) => u[0] === k));
    const kind = bagKind(k);
    const how = BALL_C[k] ? 'Thrown at a wild Pokémon in battle, from the battle’s Bag.'
      : kind === 'heal' ? (helps.length ? `It would help ${helps.length} of your Pokémon right now.` : 'None of your Pokémon need it right now.')
      : helps.length ? `${helps.length} of your Pokémon can use it.` : 'None of your Pokémon can use it right now.';
    body.append(h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => show('bag') }, '‹ Bag')),
      h('div', { class: 'wm-card wi-page' },
        h('div', { class: 'wi-big' }, itemIcon(k)),
        h('h3', null, meta.name), meta.tier ? rarityChip(meta.tier, true) : null,
        h('p', { class: 'wi-have' }, `You Have ${n}`),
        itemInfo(k) ? h('p', null, itemInfo(k)) : null,
        h('p', { class: 'ws-note' }, how),
        !BALL_C[k] && n > 0 && helps.length ? h('button', { type: 'button', class: 'wa-btn', onclick: () => bagUse(body, k, show) }, 'Use On A Pokémon') : null));
  }
  // Choosing who to use it on: only the Pokémon it would help can be picked; the others are greyed.
  function bagUse(body, item, show) {
    const helps = (p) => (p.uses || []).some((u) => u[0] === item);
    const card = (p) => { const c = monCard(p, () => useOn(item, p.id, body, () => show('item', item))); if (!helps(p)) { c.disabled = true; c.classList.add('no-use'); } return c; };
    const fit = [...S.party, ...(S.storage || [])].filter(helps);
    body.replaceChildren(h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => show('item', item) }, `‹ ${itemName(item)}`)),
      h('p', { class: 'wd-count' }, fit.length ? `Use the ${itemName(item)} on…` : `The ${itemName(item)} wouldn't help any of your Pokémon right now.`),
      h('h3', { class: 'wm-h3' }, 'Team'), h('div', { class: 'wm-list' }, S.party.map(card)),
      ...((S.storage || []).some(helps) ? [h('h3', { class: 'wm-h3' }, 'Storage'), h('div', { class: 'wm-list' }, S.storage.filter(helps).map(card))] : []));
  }
  // A Pokémon's items (release 18a): only those in the bag that would do something for it, the most fitting first:
  // a cure for its own problem, a Revive when it has fainted, the smallest Potion that heals it all, then the rest.
  function monItems(body, p, show, page) {
    const list = fitsOwned(p);
    const back = () => show('mon', p.id);
    const row = ([k, why]) => h('button', { type: 'button', class: `wi-use ${['cure', 'revive', 'heal'].includes(why) ? 'need' : ''}`, onclick: () => useOn(k, p.id, body, back) },
      h('span', { class: 'wi-ico' }, itemIcon(k)), h('span', null, h('b', null, itemName(k)), h('small', null, `${useWhy(k, why, p)} · You Have ${(S.items || {})[k] || 0}`)));
    const card = h('div', { class: 'wm-card wi-for' }, h('h3', null, page ? `Items For ${p.call || p.name}` : 'Use An Item'),
      list.length ? h('div', { class: 'wi-uses' }, ...list.slice(0, page ? 99 : 6).map(row)) : h('p', { class: 'wm-empty', style: 'margin:0' }, p.hp === 0 ? 'It has fainted. A Revive would bring it back.' : 'Nothing in your bag is needed right now.'),
      !page && list.length > 6 ? h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => show('bag', { mon: p.id }) }, `All ${list.length} Items`) : null);
    if (page) body.append(h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: back }, `‹ ${p.call || p.name}`)), card);
    return card;
  }
  function shopTab(body, _, show) {
    const coins = h('p', { class: 'wd-count' }, `You have ${(S.money || 0).toLocaleString()} coins. Coins are earned in the game. Nothing here costs real money.`);
    // The rare shelf (the owner, 21 Nov 2026): three rare items, new every 6 hours, a few each per trainer.
    const R = S.rare || { shelf: [] };
    body.append(coins, h('h3', { class: 'wm-h3' }, 'Rare Items ', h('small', { style: 'color:var(--faint);font-weight:600' }, `· New Items At ${new Date((R.ends - clockSkew) * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`)),
      ...R.shelf.map((it) => h('div', { class: 'wi-row rare' }, h('span', { class: 'wi-ico' }, itemIcon(it.key)), h('div', null, h('b', null, it.name), (META.items.find((x) => x.key === it.key) || {}).tier ? rarityChip(META.items.find((x) => x.key === it.key).tier, true) : null, h('small', null, `${itemInfo(it.key)} ${it.price.toLocaleString()} coins · ${it.left ? `${it.left} left for you` : 'Sold Out For You'}`)),
        h('button', { type: 'button', class: 'wa-btn sm', disabled: !it.left, onclick: async () => { try { const j = await api('buy', { item: it.key, qty: 1 }); (j.events || []).forEach((e) => toast(e.text)); updateHud(); show('shop'); } catch (e) { toast(e.message); } } }, `Buy · ${it.price.toLocaleString()}`))),
      h('h3', { class: 'wm-h3' }, 'Every Day'));
    body.append(...META.items.filter((it) => !it.rare).map((it) => {
      let qty = 1;
      const n = h('span', null, '1');
      const cost = h('small', null, `${it.price.toLocaleString()} coins each · You have ${(S.items || {})[it.key] || 0}`);
      const setQ = (d) => { qty = Math.max(1, Math.min(99, qty + d)); n.textContent = qty; buy.textContent = `Buy · ${(it.price * qty).toLocaleString()}`; };
      const buy = h('button', { type: 'button', class: 'wa-btn sm', onclick: async () => { try { const j = await api('buy', { item: it.key, qty }); (j.events || []).forEach((e) => toast(e.text)); coins.textContent = `You have ${S.money.toLocaleString()} coins. Coins are earned in the game. Nothing here costs real money.`; cost.textContent = `${it.price.toLocaleString()} coins each · You have ${S.items[it.key] || 0}`; updateHud(); } catch (e) { toast(e.message); } } }, `Buy · ${it.price.toLocaleString()}`);
      return h('div', { class: 'wi-row' }, h('span', { class: 'wi-ico' }, itemIcon(it.key)), h('div', null, h('b', null, it.name), it.tier ? rarityChip(it.tier, true) : null, cost),
        h('div', { class: 'wi-qty' }, h('button', { type: 'button', 'aria-label': 'One Fewer', onclick: () => setQ(-1) }, '−'), n, h('button', { type: 'button', 'aria-label': 'One More', onclick: () => setQ(1) }, '+')), buy);
    }));
  }
  // The Hearthwardens' Marks (release 19d).
  function marksCard() {
    const marks = S.marks || [];
    return h('div', { class: 'wm-card' }, h('h3', null, `Hearth Marks · ${marks.filter((x) => x.got).length} Of ${marks.length}`), h('small', { class: 'ws-note' }, `Arena Points: ${(((S && S.arena) || {}).ap || 0).toLocaleString()}`),
      h('div', { class: 'wk-marks' }, marks.map((x) => h('div', { class: `wk-mark ${x.got ? 'got' : ''} ${x.key}` }, h('span', { 'aria-hidden': 'true' }), h('b', null, x.name), h('small', null, x.got ? 'Earned' : x.gym)))));
  }
  // The Buddy (release 36a, the owner: "add a buddy tab in between My trainer and Characters. This tab shows the buddy
  // details, fly/dig/swim button, replace buddy"). Fly and Dig as from its window; Swim beside water (walking into water
  // asks too); Replace Buddy chooses another.
  function buddyTab(body, _, show) {
    const b = S.party.find((p) => p.id === S.buddy) || (S.storage || []).find((p) => p.id === S.buddy);
    const replace = () => pickMons(b ? 'Replace Buddy' : 'Choose A Buddy', { one: true, exclude: new Set(b ? [b.id] : []), onDone: async ([id]) => {
      try { const j = await api('buddy', { mon: id }); sayEvents(j); updateHud(); } catch (e) { toast(e.message, 3200); }
      show('buddy');
    } });
    if (!b) { body.append(h('div', { class: 'wm-card wt-nobud' }, h('h3', null, 'No Buddy Yet'), h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn', onclick: replace }, 'Choose A Buddy')))); return; }
    const inParty = S.party.some((x) => x.id === b.id), skills = b.skills || [];
    const away = () => { const m = body.closest('.wm'); if (m) m.remove(); closeMenuHook = null; mode = 'world'; };
    const ready = (what) => {
      if ((S.level || 1) < (S.travel_level || 20)) { toast(`Travelling with Pokémon opens at Trainer Level ${S.travel_level || 20}.`); return false; }
      if (!inParty) { toast(`Put ${b.call || b.name} on your active team first, then it can ${what} with you.`, 3200); return false; }
      return true;
    };
    const swim = () => {
      if (!ready('swim')) return;
      if (RIDE) { toast('You are riding already.'); return; }
      const m = map(), d = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]].find(([, dx, dy]) => rideAt(m, P.x + dx, P.y + dy) === 'surf');
      if (!d) { toast('Walk up to the water, then tap Swim.', 3000); return; }
      away(); P.dir = d[0]; offerRide('surf');
    };
    const pct = Math.min(100, (100 * ((b.xp || 0) - (b.xp_from || 0))) / Math.max(1, (b.xp_next || 1) - (b.xp_from || 0)));
    const travel = skills.length ? skills.map((k) => ({ fly: 'Fly To Towns', dig: 'Dig To Towns', surf: 'Carries You Across Water', lava: 'Carries You Over Lava' })[k]).filter(Boolean).join(' · ')
      : b.level < (S.travel_mon_level || 30) ? `From Lv. ${S.travel_mon_level || 30}, By Its Type` : b.carry ? 'None For Its Type' : 'Too Small To Carry You';
    const btn = (label, fn, cls = '') => h('button', { type: 'button', class: `wa-btn sm ${cls}`, onclick: fn }, label);
    body.append(h('div', { class: 'wm-detail wt-buddytab' },
      h('button', { type: 'button', class: 'wm-pic wt-bud-pic', 'aria-label': `Open ${b.call || b.name}`, onclick: () => { monFrom = 'buddy'; show('mon', b.id); } },
        h('span', { class: 'wa-face bud huge' }, h('img', { src: spr(b.pic || b.dex, { shiny: b.shiny }), alt: '' })),
        h('b', null, b.call || b.name, gsym(b), b.shiny ? shinyMark(true) : null), h('small', null, `Lv. ${b.level}`), typeIcons(b.types)),
      h('div', { style: 'display:flex;flex-direction:column;gap:12px;min-width:0' },
        h('div', { class: 'wm-actions wt-bud-acts' },
          skills.includes('fly') ? btn('Fly', () => { if (ready('fly')) { away(); flyFlow(b); } }) : null,
          skills.includes('dig') ? btn('Dig', () => { if (ready('dig')) { away(); travelFlow(b, 'dig'); } }) : null,
          skills.includes('surf') ? btn('Swim', swim) : null,
          btn('Replace Buddy', replace, 'ghost')),
        h('div', { class: 'wm-card' }, h('h3', null, 'Buddy'),
          hpLine(b), h('small', { class: 'ws-note' }, `${b.hp} / ${b.max} HP`),
          h('div', { class: 'wb-xp', title: `${Math.round(pct)}% to Lv. ${b.level + 1}` }, h('i', { style: `width:${pct}%` })), h('small', { class: 'ws-note' }, `${Math.round(pct)}% To Lv. ${b.level + 1}`),
          h('dl', { class: 'wm-facts' }, b.nature ? h('dt', null, 'Nature') : null, b.nature ? h('dd', null, b.nature) : null, h('dt', null, 'Travel'), h('dd', null, travel),
            inParty ? null : h('dt', null, 'Team'), inParty ? null : h('dd', null, 'Not On Your Active Team'))))));
  }
  function trainerTab(body) {
    const span = Math.max(1, S.xp_next - S.xp_from);
    queueMicrotask(() => { const d = body.querySelector('.wm-detail > div:last-child'); if (d) { d.prepend(marksCard()); d.insertBefore(worldCard(), d.children[1] || null); const rc = ratesCard(); if (rc) d.insertBefore(rc, d.children[2] || null); } });
    body.append(h('div', { class: 'wm-detail' },
      h('div', { class: 'wm-pic' }, artPic(S.look, 'full', 6), h('b', null, S.name), h('small', null, `Trainer Level ${S.level}`), h('span', { class: 'wt-rank' }, S.rank || 'Beginner'), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => { document.querySelector('.wm').remove(); closeMenuHook = null; characterScreen(true); } }, 'Edit Character')),
      h('div', { style: 'display:flex;flex-direction:column;gap:12px;min-width:0' },
        h('div', { class: 'wm-card' }, h('h3', null, 'Progress'), h('div', { class: 'wt-xp' }, h('i', { style: `width:${Math.min(100, (100 * (S.xp - S.xp_from)) / span)}%` })), h('small', { style: 'color:var(--faint)' }, `${Math.max(0, S.xp_next - S.xp).toLocaleString()} Exp. to Trainer Level ${S.level + 1}`),
          h('dl', { class: 'wm-facts' }, h('dt', null, 'Shiny Charm'), h('dd', null, S.shiny_charm ? 'Yes: Shiny Eggs Twice As Likely' : `At ${S.charm_kinds} Kinds Caught (${(S.caught || []).length} So Far)`),
            S.outbreak ? h('dt', null, 'Mass Outbreak') : null, S.outbreak ? h('dd', null, `${S.outbreak.name} In ${S.outbreak.area_name} (${Math.max(1, Math.ceil(S.outbreak.ends / 60))} Min Left)`) : null,
            h('dt', null, 'Coins'), h('dd', null, (S.money || 0).toLocaleString()), h('dt', null, 'Pokédex'), h('dd', null, `${(S.caught || []).length} caught · ${(S.seen || []).length} seen`), h('dt', null, 'Battles'), h('dd', null, `${S.battles} (${S.wins} won)`), h('dt', null, 'Catches'), h('dd', null, S.catches), h('dt', null, 'Places Found'), h('dd', null, (S.visited || []).length), h('dt', null, 'Storage'), h('dd', null, `${(S.storage || []).length + (S.party || []).length} Of ${S.storage_cap || 60}`))),
        h('div', { class: 'wm-card' }, h('h3', null, 'Trainer Level Rewards'), h('ul', { class: 'wt-rewards' }, (S.rewards || []).map((r) => h('li', { class: r.reached ? 'got' : '' }, h('i', null, r.reached ? '✓' : `${r.level}`), h('div', null, h('b', null, `Lv. ${r.level} · ${r.name}`), h('small', null, r.text, r.live ? '' : ' (Coming Later)')))))),
        h('div', { class: 'wm-card' }, h('h3', null, 'Badges'), h('div', { class: 'wt-badges' }, META.badges.map((b) => { const got = (S.badges || []).find((x) => x.key === b.key); return h('div', { class: `wt-badge ${got ? '' : 'off'}` }, h('i', null, got ? '★' : '☆'), h('div', null, h('b', null, b.name), h('small', null, got ? `Earned ${new Date(got.at * 1000).toLocaleDateString()}` : b.how))); }))),
        h('div', { class: 'wm-card' }, h('h3', null, 'Start Over'), h('p', null, 'Choose a new character and starter and begin again. Everything in this game is deleted.'), h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm danger', onclick: startOver }, 'Start Over'))))));
  }
  // Start over (the owner, 21 Nov 2026: "just in case they want to change their starter or start over").
  function startOver() {
    const box = h('section', { class: 'wa-screen', role: 'dialog', 'aria-label': 'Start Over' }, h('div', { class: 'wa-screen-in', style: 'max-width:520px' },
      h('h1', { class: 'wa-h1' }, 'Start Over?'),
      h('p', { class: 'wa-lead' }, 'This deletes your trainer, all your Pokémon, items, coins and badges. It can’t be undone.'),
      h('div', { class: 'wa-row' },
        h('button', { type: 'button', class: 'wa-btn danger', onclick: async (e) => {
          e.target.disabled = true;
          try { await api('reset', { confirm: true }); } catch (er) { toast(er.message); e.target.disabled = false; return; }
          box.remove(); document.querySelector('.wm')?.remove(); closeMenuHook = null;
          spot = null; if (spotEl) { spotEl.remove(); spotEl = null; }
          $('#waTop').hidden = true; PAD.hidden = true; HUD.hidden = true; mode = 'busy';
          route();
        } }, 'Start Over'),
        h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => box.remove() }, 'Keep Playing'))));
    LAYER.append(box);
  }

  // ---------------------------------------------------------------- Other Trainers and trading (the owner, 21 Nov 2026)
  let tradeCount = 0;
  async function pollTrades() {
    if (!S || !S.starter) return;
    try {
      const j = await (await fetch(`${API}/trades`, { credentials: 'same-origin' })).json();
      tradeCount = (j.trades || []).filter((x) => (!x.mine && x.status === 'offered') || (x.mine && x.status === 'accepted')).length;
      const b = $('#waMenuBtn'); b.dataset.n = tradeCount ? String(tradeCount) : ''; b.setAttribute('aria-label', tradeCount ? `Menu: ${tradeCount} Trade${tradeCount === 1 ? '' : 's'} Waiting` : 'Menu');
    } catch (_) { /* tried again soon */ }
  }
  setInterval(pollTrades, 60000);
  const loading = (body) => body.append(h('p', { class: 'wm-empty' }, 'Loading…'));
  // Adds what's there and skips the empty pieces (a plain append would print them as "null").
  const add = (el, ...kids) => el.append(...kids.flat().filter((k) => k != null && k !== false));
  function miniRow(list) { return h('div', { class: 'wt-shown' }, (list || []).map((p) => h('span', { class: 'wt-mini' }, h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '', loading: 'lazy' }), h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark(true) : null), h('small', null, `Lv. ${p.level}`)))); }
  async function trainersTab(body, _, show) {
    loading(body);
    let j; try { j = await (await fetch(`${API}/trainers`, { credentials: 'same-origin' })).json(); } catch (_) { body.replaceChildren(h('p', { class: 'wm-empty' }, 'No connection. Please try again.')); return; }
    const list = j.trainers || [];
    const board = h('div', { class: 'wm-card wl-board' }, h('h3', null, 'Leaderboard'));
    const count = h('p', { class: 'wd-count' }), cards = h('div', { class: 'wm-list' });
    const paint = () => {
      const w = trState.q.trim().toLowerCase(), mine = list.filter((tr) => !w || tr.name.toLowerCase().includes(w));
      count.textContent = w ? `${mine.length} Of ${list.length} Trainers` : `${list.length} trainer${list.length === 1 ? '' : 's'} in Verdant Valley`;
      cards.replaceChildren(...mine.map((tr) => h('button', { type: 'button', class: 'wt-card', onclick: () => show('tcard', tr) },
        h('div', { class: 'wt-card-top' }, artPic(tr.look, 'face', 2), h('span', { class: 'wa-hud-t' }, h('b', null, tr.name, tr.me ? ' (You)' : ''), h('small', null, `Trainer Lv. ${tr.level} · ${tr.rank || ''}`), h('small', null, `${tr.caught} Caught · ${tr.badges} Badges`))),
        miniRow(tr.shown))));
      if (!mine.length) cards.append(h('p', { class: 'wm-empty' }, 'No trainers match.'));
      if (board.paint) board.paint();
    };
    // (release 36a: a search and Rank By, as every list)
    body.replaceChildren(filterBar(trState, { q: 'q', ph: 'Search Trainers', label: 'Search Trainers', main: { key: 'by', label: 'Rank By', opts: [['level', 'Trainer Level'], ['dex', 'Pokédex'], ['wins', 'Battles Won']] }, change: paint }), board, count, cards);
    paint();
    leaderboard(board, list, show);
  }
  const trState = { q: '', by: 'level' };
  async function leaderboard(card, list, show) {
    let j; try { j = await (await fetch(`${API}/leaderboard`, { credentials: 'same-origin' })).json(); } catch (_) { card.append(h('p', { class: 'wm-empty' }, 'No connection. Please try again.')); return; }
    const rows = h('ol', { class: 'wl-rows' });
    const paint = () => rows.replaceChildren(...(j[trState.by] || []).filter((r) => !trState.q.trim() || r.name.toLowerCase().includes(trState.q.trim().toLowerCase())).map((r, i) => h('li', { class: r.me ? 'me' : '' },
      h('span', { class: `wl-pos p${i + 1}` }, String(i + 1)), artPic(r.look, 'face', 2),
      h('button', { type: 'button', class: 'wl-name', onclick: () => { const tr = list.find((x) => x.id === r.id); if (tr) show('tcard', tr); } }, h('b', null, r.name, r.me ? ' (You)' : ''), h('small', null, r.rank)),
      h('span', { class: 'wl-val' }, r.value))));
    card.paint = paint;
    paint();
    card.append(rows);
  }
  function trainerCard(body, tr, show) {
    const ready = S.level >= (S.trade_min || 5) && tr.can_trade;
    body.append(h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => show('trainers') }, '‹ Other Trainers')),
      h('div', { class: 'wm-detail' },
        h('div', { class: 'wm-pic' }, artPic(tr.look, 'full', 6), h('b', null, tr.name), h('small', null, `Trainer Lv. ${tr.level}`), tr.rank ? h('span', { class: 'wt-rank' }, tr.rank) : null, h('small', null, `${tr.caught} Caught · ${tr.badges} Badges`)),
        h('div', { style: 'display:flex;flex-direction:column;gap:12px;min-width:0' },
          h('div', { class: 'wm-card' }, h('h3', null, 'On Their Card'), miniRow(tr.shown)),
          tr.me ? null : h('div', { class: 'wm-card' }, h('h3', null, 'Trade'),
            h('p', null, ready ? 'Offer one of your Pokémon for one of theirs. Like for like: Legendary for Legendary, Mythical for Mythical, shiny for shiny.' : `Trading opens at Trainer Level ${S.trade_min || 5} for both trainers.`),
            h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm', disabled: !ready, onclick: () => show('offer', { to: tr, step: 1 }) }, 'Offer A Trade'))))));
  }
  const CLASS_TEXT = (c) => (c === 'Ordinary' ? 'ordinary' : c);
  async function offerFlow(body, o, show) {
    const back = (label, fn) => h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: fn }, label));
    if (o.step === 1) {
      const mine = [...S.party, ...(S.storage || [])];
      body.append(back(`‹ ${o.to.name}`, () => show('tcard', o.to)), h('h3', { class: 'wm-h3' }, 'Choose What You Give'), h('p', { class: 'wd-count' }, `Trading with ${o.to.name}. `, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => openChat(o.to.id, o.to.name) }, 'Chat')),
        h('div', { class: 'wm-list' }, mine.map((p) => { const c = monCard(p, () => show('offer', { ...o, step: 2, give: p })); c.querySelector('small').textContent = `Lv. ${p.level} · ${p.class}`; return c; })));
      return;
    }
    if (o.step === 2) {
      loading(body);
      let j; try { j = await (await fetch(`${API}/trainers/${o.to.id}`, { credentials: 'same-origin' })).json(); } catch (_) { body.replaceChildren(h('p', { class: 'wm-empty' }, 'No connection. Please try again.')); return; }
      const fits = (j.mons || []).filter((p) => p.class === o.give.class);
      body.replaceChildren(back('‹ Choose Again', () => show('offer', { ...o, step: 1 })), h('h3', { class: 'wm-h3' }, 'Choose What You Ask For'),
        h('p', { class: 'wd-count' }, `Your ${o.give.name} is ${CLASS_TEXT(o.give.class) === 'ordinary' ? 'an ordinary Pokémon' : `a ${o.give.class} Pokémon`}, so only ${CLASS_TEXT(o.give.class)} Pokémon of ${o.to.name}'s can be asked for.`),
        fits.length ? h('div', { class: 'wm-list' }, fits.map((p) => h('button', { type: 'button', class: 'wm-mon', onclick: () => show('offer', { ...o, step: 3, want: p }) }, h('img', { src: spr(p.pic || p.dex, { shiny: p.shiny }), alt: '' }), h('div', null, h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark(true) : null), h('small', null, `Lv. ${p.level} · ${p.class}`))))) : h('p', { class: 'wm-empty' }, `${o.to.name} has no ${CLASS_TEXT(o.give.class)} Pokémon to trade right now.`));
      return;
    }
    // Step 3: both Pokémon, both fees, and the trade's rules, before anything is sent.
    const rare = o.give.class !== 'Ordinary';
    const tick = h('input', { type: 'checkbox', id: 'waRareOk' });
    const err = h('p', { class: 'wa-err', role: 'alert' });
    const send = h('button', { type: 'button', class: 'wa-btn', onclick: async () => {
      send.disabled = true; err.textContent = '';
      try {
        const r = await fetch(`${API}/trade/offer`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: o.to.id, give: o.give.id, want: o.want.id, rare_ok: tick.checked }) });
        const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Your offer didn’t send. Try again in a moment.');
        toast(j.text, 3200); show('trades');
      } catch (e) { err.textContent = e.message; send.disabled = false; }
    } }, 'Send Offer');
    add(body, back('‹ Choose Again', () => show('offer', { ...o, step: 2 })), tradeView(o.give, o.want, 'You Give', 'You Get', o.want.fee, o.give.fee, o.to.name),
      rare ? h('label', { class: 'wt-tick', for: 'waRareOk' }, tick, h('span', null, `This is a ${o.give.class} trade. I understand it can't be undone once both of us confirm.`)) : null,
      h('p', { class: 'wd-count' }, `${o.to.name} has 24 hours to accept. Then you confirm once more to finish. If either Pokémon changes before that (levels up, evolves), the trade is called off. Both Pokémon are held for the trade until then.`),
      err, h('div', { class: 'wa-row' }, send));
  }
  function tradeView(a, b, la, lb, feeMine, feeTheirs, other) {
    const side = (p, label) => h('div', { class: 'wt-side' }, h('small', null, label), heroPic(p.pic || p.dex, p.shiny, '', p), h('b', null, p.call || p.name, gsym(p), p.shiny ? shinyMark(true) : null), h('small', null, `Lv. ${p.level ?? '?'}${p.class ? ` · ${p.class}` : ''}`));
    return h('div', { class: 'wm-card' }, h('div', { class: 'wt-swap' }, side(a, la), h('span', { class: 'wt-arrows', 'aria-hidden': 'true' }, '⇄'), side(b, lb)),
      feeMine != null ? h('dl', { class: 'wm-facts' }, h('dt', null, 'Your Fee'), h('dd', null, `${Number(feeMine).toLocaleString()} Coins (for the Pokémon you get)`), h('dt', null, `${other}'s Fee`), h('dd', null, `${Number(feeTheirs).toLocaleString()} Coins`)) : null);
  }
  // Release 26d (the owner: "3 characters they can switch easily. Main character stays and progress etc, the 2
  // characters starts new, with seemless switch character load mechanism, saving is handled automatically"): three
  // cards, the one playing marked; a tap plays another, a new one from the beginning. Every move is saved as it
  // happens, so a switch has nothing to save: the game fades, the other character comes in where they were.
  async function loadCharacters() {
    const r = await fetch(`${API}/characters`, { credentials: 'same-origin' });
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'No connection. Please try again.');
    openTrades = j.open_trades || 0;
    return j.characters || [];
  }
  let openTrades = 0;
  function characterCards(list) {
    return h('div', { class: 'wc-list' }, list.map((c) => {
      const pic = c.new ? h('span', { class: 'wc-new', 'aria-hidden': 'true' }, '+') : artPic(c.look, 'face', 2);
      const facts = c.new ? 'Starts A New Adventure' : `Trainer Lv. ${c.level} · ${c.caught} Caught · ${c.badges} Badge${c.badges === 1 ? '' : 's'}`;
      const go = c.playing ? h('span', { class: 'wc-on' }, 'Playing Now')
        : h('button', { type: 'button', class: 'wa-btn sm', onclick: () => switchCharacter(c) }, c.new ? 'Start New' : 'Play');
      return h('div', { class: `wc-card${c.playing ? ' on' : ''}` }, h('div', { class: 'wc-pic' }, pic),
        h('div', { class: 'wc-t' }, h('small', null, c.label), h('b', null, c.new ? 'New Character' : c.name), h('span', null, facts), c.place ? h('span', null, c.place) : null), go);
    }));
  }
  async function charactersTab(body) {
    loading(body);
    let list; try { list = await loadCharacters(); } catch (e) { body.replaceChildren(h('p', { class: 'wm-empty' }, e.message)); return; }
    body.replaceChildren(characterCards(list));
  }
  // From a new character's first screens: back to the others.
  async function charactersScreen() {
    let list; try { list = await loadCharacters(); } catch (e) { toast(e.message, 3600); return; }
    const s = screen(h('h1', { class: 'wa-h1' }, 'Your Characters'), characterCards(list),
      h('div', { class: 'wa-row' }, h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => s.remove() }, 'Close')));
    s.classList.add('wc-screen');
  }
  const backToCharacters = () => (S && S.slot ? h('button', { type: 'button', class: 'wa-btn ghost', onclick: charactersScreen }, 'My Characters') : null);
  let switching = false;
  async function switchCharacter(c) {
    if (switching) return;
    if (openTrades) {
      const pick = await say([`Switching calls off your ${openTrades} open trade${openTrades === 1 ? '' : 's'}. Switch anyway?`], { who: 'Characters', choices: ['Switch', 'Not Now'] });
      if (pick !== 0) return;
    }
    switching = true;
    const veil = h('div', { class: 'wc-veil', role: 'status', 'aria-live': 'polite' }, h('div', { class: 'wc-veil-in' },
      c.new ? h('span', { class: 'wc-new big', 'aria-hidden': 'true' }, '+') : artPic(c.look, 'full', 4), h('b', null, c.new ? 'New Character' : c.name), h('small', null, 'Loading…')));
    ROOT.append(veil);
    requestAnimationFrame(() => veil.classList.add('on'));
    const was = mode; mode = 'busy'; held.clear(); pathQueue = []; padSet(null);
    const [res] = await Promise.all([
      fetch(`${API}/characters`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ slot: c.slot }) })
        .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'That didn’t go through. Try again in a moment.'); return j; })
        .catch((e) => ({ error: e.message })),
      sleep(420)]);
    if (res.error) {
      veil.classList.remove('on'); setTimeout(() => veil.remove(), 300); mode = was; switching = false; toast(res.error, 4200); return;
    }
    // In: close whatever is open, forget the last character's world, and start this one where they were.
    if (closeMenuHook) closeMenuHook();
    document.querySelectorAll('.wa-screen, .wa-dialog, .wa-ask').forEach((x) => x.remove());
    S = res.save; META = { badges: res.badges || META.badges, items: res.items || META.items };
    if (S.train) clockSkew = S.train.now - Date.now() / 1000;
    syncStoryPeople();
    spot = null; if (spotEl) { spotEl.remove(); spotEl = null; }
    RIDE = null; lastBuddy = -1; tradeCount = 0;
    $('#waTop').hidden = true; PAD.hidden = true; HUD.hidden = true;
    mode = 'busy';
    route();
    if (S.look) updateHud();
    if (res.called_off) toast(`${res.called_off} open trade${res.called_off === 1 ? ' was' : 's were'} called off.`, 3600);
    setTimeout(() => { veil.classList.remove('on'); setTimeout(() => veil.remove(), 400); switching = false; }, 250);
  }
  const tradeState = { q: '', show: '' };
  async function tradesTab(body, _, show) {
    loading(body);
    let j; try { j = await (await fetch(`${API}/trades`, { credentials: 'same-origin' })).json(); } catch (_) { body.replaceChildren(h('p', { class: 'wm-empty' }, 'No connection. Please try again.')); return; }
    const list = j.trades || [];
    const act = async (op, x, extra = {}) => {
      try {
        const r = await fetch(`${API}/trade/${op}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: x.id, ...extra }) });
        const res = await r.json().catch(() => ({})); if (!r.ok) throw new Error(res.error || 'That didn’t go through. Try again in a moment.');
        if (res.save) { S = res.save; updateHud(); }
        if (op === 'confirm') { await say([res.text], { who: 'Trade Complete' }); mode = 'menu'; } else toast(res.text, 3000);
      } catch (e) { toast(e.message, 4200); }
      await pollTrades(); show('trades');
    };
    const STATUS_T = { done: 'Trade Complete', declined: 'Declined', cancelled: 'Cancelled', expired: 'Expired (No Answer In 24 Hours)', failed: 'Called Off (A Pokémon Changed)' };
    const row = (x) => {
      const other = x.mine ? x.to : x.from;
      const iGive = x.mine ? x.give : x.want, iGet = x.mine ? x.want : x.give;
      const rare = iGive.class && iGive.class !== 'Ordinary';
      const tick = h('input', { type: 'checkbox' });
      const btns = [];
      if (!x.mine && x.status === 'offered') btns.push(rare ? h('label', { class: 'wt-tick' }, tick, h('span', null, `This is a ${iGive.class} trade. I understand it can't be undone.`)) : null, h('button', { type: 'button', class: 'wa-btn sm', onclick: () => act('accept', x, { rare_ok: tick.checked }) }, 'Accept'), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => act('decline', x) }, 'Decline'));
      else if (x.mine && x.status === 'accepted') btns.push(h('button', { type: 'button', class: 'wa-btn sm', onclick: () => act('confirm', x) }, 'Confirm Trade'), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => act('cancel', x) }, 'Cancel'));
      else if (x.status === 'offered' || x.status === 'accepted') btns.push(h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => act('cancel', x) }, 'Cancel'));
      const waiting = { offered: x.mine ? `Waiting For ${other.name} To Accept` : `${other.name} offers this trade`, accepted: x.mine ? `${other.name} accepted. Confirm to finish.` : `Accepted. Waiting for ${other.name} to confirm.` }[x.status];
      const hoursLeft = Math.max(0, Math.ceil((x.expires - nowSec()) / 3600));
      return h('div', { class: 'wm-card' }, h('h3', null, `With ${other.name}`), h('p', null, waiting ? `${waiting} · ${hoursLeft} h left` : STATUS_T[x.status] || x.status),
        tradeView(iGive, iGet, 'You Give', 'You Get', x.status === 'done' ? null : iGet.fee, iGive.fee, other.name), btns.length ? h('div', { class: 'wm-actions' }, btns) : null);
    };
    const open = list.filter((x) => x.status === 'offered' || x.status === 'accepted');
    const yours = open.filter((x) => (!x.mine && x.status === 'offered') || (x.mine && x.status === 'accepted'));
    const theirs = open.filter((x) => !yours.includes(x));
    const old = list.filter((x) => !open.includes(x)).slice(0, 10);
    // (release 36a: a search and Show, as every list)
    const out = h('div');
    const paint = () => {
      const w = tradeState.q.trim().toLowerCase(), who = (x) => !w || (x.mine ? x.to : x.from).name.toLowerCase().includes(w), f = tradeState.show;
      const Y = yours.filter(who), T = theirs.filter(who), O = old.filter(who);
      out.replaceChildren(); add(out,
        !f || f === 'you' ? [h('h3', { class: 'wm-h3' }, `Waiting For You · ${Y.length}`), ...(Y.length ? Y.map(row) : [h('p', { class: 'wm-empty' }, 'Nothing to answer.')])] : null,
        !f || f === 'others' ? [h('h3', { class: 'wm-h3' }, `Waiting For Others · ${T.length}`), ...(T.length ? T.map(row) : [h('p', { class: 'wm-empty' }, 'No open offers.')])] : null,
        (!f || f === 'old') && O.length ? [h('h3', { class: 'wm-h3' }, 'Earlier'), ...O.map(row)] : null,
        f === 'old' && !O.length ? h('p', { class: 'wm-empty' }, 'No earlier trades.') : null);
    };
    body.replaceChildren(); add(body,
      filterBar(tradeState, { q: 'q', ph: 'Search By Trainer', label: 'Search Your Trades', main: { key: 'show', label: 'Show', opts: [['', 'All Trades'], ['you', 'Waiting For You'], ['others', 'Waiting For Others'], ['old', 'Earlier']] }, change: paint }),
      h('p', { class: 'wd-count' }, `Trade from Trainer Level ${S.trade_min || 5}: open Other Trainers and choose someone. Each trainer pays a fee for the Pokémon they get, by its rarity.`), out);
    paint();
  }

  // ---------------------------------------------------------------- the Pokémon Training Center
  // The owner (21 Nov 2026): leave a Pokémon with the attendant for 1, 3, 6, 12 or 24 hours (Attack, Defense, Speed or
  // Balanced), it trains even while the trainer is away, then collect it with a report and pay a small fee per level.
  let clockSkew = 0;
  const nowSec = () => Date.now() / 1000 + clockSkew;
  function trainLeft(tr) {
    if (tr.open) { // release 28a: training until it's collected
      const g = Math.max(0, nowSec() - tr.start), hh = Math.floor(g / 3600), mm = Math.floor((g % 3600) / 60);
      return hh ? `${hh} h ${mm} min so far` : `${mm} min so far`;
    }
    const s = Math.max(0, tr.ends - nowSec());
    if (s <= 0) return 'Training Complete';
    const hh = Math.floor(s / 3600), mm = Math.ceil((s % 3600) / 60);
    return hh ? `${hh} h ${mm} min left` : `${mm} min left`;
  }
  // The owner's level table (the same as src/wild.rs): Exp. from one level to the next.
  const MON_BANDS = [[1, 10, 150, 375], [11, 20, 450, 750], [21, 30, 900, 1350], [31, 40, 1500, 2100], [41, 50, 2250, 3000], [51, 60, 3150, 4200], [61, 70, 4500, 5700], [71, 80, 6000, 7500], [81, 90, 7800, 9750], [91, 99, 10500, 13500]];
  function monNeed(l) {
    const b = MON_BANDS.find((x) => l >= x[0] && l <= x[1]); if (!b) return 0;
    const v = b[1] === b[0] ? b[2] : b[2] + (b[3] - b[2]) * (l - b[0]) / (b[1] - b[0]);
    return Math.round(v / 10) * 10;
  }
  const MON_TOTAL = (() => { const t = [0, 0]; for (let l = 2; l <= 100; l++) t[l] = t[l - 1] + monNeed(l - 1); return t; })();
  function xpFor(_, l) { return MON_TOTAL[Math.max(1, Math.min(100, l))]; }
  function projected(p, hours, focus, site) {
    const cap = S.train.cap, need = Math.max(1, monNeed(p.level)), V = site === 'volt' ? (S.train.volt || {}) : null;
    const speed = V ? V.speed || 1.75 : 1;
    const rate = need * 0.30 * speed * (focus === 'balanced' ? (V ? V.balanced || 1.4 : 1.25) : 1);
    const dayCap = need * 3 * speed * Math.max(1, Math.ceil(hours / 24));
    const xp = Math.min(Math.floor(rate * hours), dayCap, Math.max(0, xpFor('', cap) - p.xp));
    let l = p.level; while (l < 100 && p.xp + xp >= xpFor('', l + 1)) l++;
    return { xp, level: l };
  }
  const FOCUS_TEXT = { attack: ['Attack', '+4 Attack an hour'], defense: ['Defense', '+4 Defense an hour'], speed: ['Speed', '+4 Speed an hour'], balanced: ['Balanced', 'A quarter more Exp.'] };
  function openTraining(site = '') {
    mode = 'menu'; held.clear(); pathQueue = [];
    const volt = site === 'volt', place = volt ? 'Voltaris Training Center' : 'Training Center';
    const body = h('div', { class: 'wm-in' });
    const close = () => { root.remove(); closeMenuHook = null; mode = 'world'; updateHud(); playLater(); };
    const root = h('section', { class: `wm ${volt ? 'volt' : ''}`, role: 'dialog', 'aria-label': place },
      h('div', { class: 'wm-bar' }, h('h2', null, place), h('button', { type: 'button', class: 'wa-x', 'aria-label': 'Close', onclick: close }, '✕')),
      h('div', { class: 'wm-body' }, body));
    LAYER.append(root); closeMenuHook = close;
    let timer = null;
    const view = (fn) => { clearInterval(timer); body.replaceChildren(); fn(); root.querySelector('.wm-body').scrollTop = 0; };
    const home = () => view(() => {
      const T = S.train, V = T.volt || {}, list = (S.daycare || []).filter((t) => (t.site || '') === site);
      body.append(h('div', { class: 'wm-card' }, h('dl', { class: 'wm-facts' },
        h('dt', null, 'Training Places'), h('dd', null, `${list.length} of ${T.slots}${T.slots < 3 ? ` (more at Trainer Lv. ${T.slots === 1 ? 5 : 10})` : ''}`),
        h('dt', null, 'Level Limit'), h('dd', null, `Lv. ${T.cap} (Rises With Your Trainer Level)`),
        volt ? h('dt', null, 'Training') : null, volt ? h('dd', null, `${V.speed}× Faster · ${V.points} Stat Points An Hour · Balanced ${Math.round((V.balanced - 1) * 100)}% More Exp.`) : null,
        h('dt', null, 'Cost'), h('dd', null, volt ? `${V.booking} Coins To Start, Then ${V.fee_per_level} Coins For Each Level Gained` : T.free_left > 0 ? `Free For Your Next ${T.free_left} Training${T.free_left === 1 ? '' : 's'}` : `${T.fee_per_level} Coins for each level gained`)),
        volt ? null : h('p', { class: 'ws-note' }, 'Voltaris City has a Training Center that trains faster and better, for more coins.')));
      const cards = list.map((tr) => {
        const done = !tr.open && tr.ends <= nowSec();
        const pct = tr.open ? Math.min(100, (100 * (tr.level_now - tr.level)) / Math.max(1, S.train.cap - tr.level)) : Math.min(100, (100 * (nowSec() - tr.start)) / (tr.hours * 3600));
        const left = h('small', null, trainLeft(tr));
        const bar = h('div', { class: 'wt-xp' }, h('i', { style: `width:${pct}%` }));
        const [fn] = FOCUS_TEXT[tr.focus] || ['Training'];
        const btn = h('button', { type: 'button', class: done || tr.open ? 'wa-btn sm' : 'wa-btn sm ghost', onclick: () => collect(tr, done || tr.open) }, done || tr.open ? 'Collect' : 'Collect Early');
        return h('div', { class: 'wt-train' }, h('img', { src: spr(tr.mon.pic || tr.mon.dex, { anim: true, shiny: tr.mon.shiny }), alt: '', onerror: (e) => { e.target.onerror = null; e.target.src = spr(tr.mon.pic || tr.mon.dex, { shiny: tr.mon.shiny }); } }),
          h('div', null, h('b', null, tr.mon.name, tr.mon.shiny ? shinyMark(true) : null), h('small', null, `${fn}${tr.open ? '' : ` · ${tr.hours} h`} · Lv. ${tr.level} → Lv. ${tr.level_now} so far`), bar, left), btn);
      });
      for (let i = list.length; i < T.slots; i++) cards.push(h('div', { class: 'wt-train empty' }, h('span', { class: 'wa-hud-plus', 'aria-hidden': 'true' }, '+'), h('div', null, h('b', null, 'Empty Training Place')), h('button', { type: 'button', class: 'wa-btn sm', onclick: choose }, 'Train A Pokémon')));
      body.append(h('div', { class: 'wm-list' }, cards));
      timer = setInterval(() => { if (!document.body.contains(root)) clearInterval(timer); else body.querySelectorAll('.wt-train').forEach((c, i) => { const tr = list[i]; if (tr) c.querySelector('div > small:last-child').textContent = trainLeft(tr); }); }, 20000);
    });
    const choose = () => view(() => {
      const cap = S.train.cap;
      const can = [...S.party, ...(S.storage || [])].filter((p) => p.level < cap);
      body.append(h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: home }, `‹ ${place}`)), h('h3', { class: 'wm-h3' }, 'Choose A Pokémon'));
      body.append(can.length ? h('div', { class: 'wm-list' }, can.map((p) => monCard(p, () => setup(p)))) : h('p', { class: 'wm-empty' }, `Every Pokémon is at the level limit (Lv. ${cap}). Raise your Trainer Level to train them further.`));
    });
    const setup = (p) => view(() => {
      // Release 28a (the owner: "training a pokemon can be forever until i come back"): it trains until it's collected.
      const hours = 0;
      let focus = 'balanced';
      const proj = h('p', { class: 'wd-count' });
      const paint = () => { const r = projected(p, 24, focus, site); proj.textContent = `It trains until you collect it. In a day: about +${r.xp.toLocaleString()} Exp., Lv. ${p.level} → Lv. ${r.level}.`; };
      const chipRow = (vals, cur, label, onPick) => { const row = h('div', { class: 'wa-chips', role: 'group', 'aria-label': label }, vals.map(([v, l]) => h('button', { type: 'button', class: 'wa-chip', 'aria-pressed': String(v === cur), onclick: (e) => { row.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); onPick(v); paint(); } }, l))); return row; };
      const T = S.train;
      const fee = volt ? `${(T.volt || {}).booking} coins now, and when you collect it ${(T.volt || {}).fee_per_level} coins for each level gained.` : T.free_left > 0 ? 'This training is free.' : `When you collect it: ${T.fee_per_level} Coins for each level gained.`;
      const err = h('p', { class: 'wa-err', role: 'alert' });
      const go = h('button', { type: 'button', class: 'wa-btn', onclick: async () => { go.disabled = true; err.textContent = ''; try { const j = await api('deposit', { mon: p.id, hours, focus, site }); (j.events || []).forEach((e) => e.text && toast(e.text)); updateHud(); home(); } catch (e) { err.textContent = e.message; go.disabled = false; } } }, 'Start Training');
      body.append(h('div', { class: 'wm-actions' }, h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: choose }, '‹ Choose Again')),
        h('div', { class: 'wt-train' }, h('img', { src: spr(p.pic || p.dex, { anim: true, shiny: p.shiny }), alt: '' }), h('div', null, h('b', null, p.call || p.name, gsym(p)), h('small', null, `Lv. ${p.level} · Limit Lv. ${T.cap}`))),

        h('h3', { class: 'wm-h3' }, 'What To Train'), chipRow(Object.entries(FOCUS_TEXT).map(([k, [l, d]]) => [k, `${l} · ${d}`]), focus, 'What To Train', (v) => { focus = v; }),
        proj, h('p', { class: 'wd-count' }, fee, ' It can’t battle or be your Buddy while it trains, and it keeps training when you log out.'), err, h('div', { class: 'wa-row' }, go));
      paint();
    });
    const collect = async (tr, done) => {
      if (!done) { const yes = await say([`Collect ${tr.mon.name} early? It keeps what it has learned so far.`], { who: 'Training Attendant', look: 'attendant', choices: ['Collect Early', 'Keep Training'] }); mode = 'menu'; if (yes !== 0) return; }
      let j;
      try { j = await api('claim', { mon: tr.mon.id }); } catch (e) { toast(e.message, 3600); return; }
      report(j.events || []);
    };
    const report = (ev) => view(() => {
      const r = ev.find((e) => e.t === 'report'); if (!r) return home();
      const ready = ev.find((e) => e.t === 'evolve_ready');
      const mon = [...S.party, ...(S.storage || [])].find((p) => p.id === r.mon);
      const [fn] = FOCUS_TEXT[r.focus] || ['Training'];
      body.append(h('div', { class: 'wm-detail' },
        h('div', { class: 'wm-pic' }, mon ? heroPic(mon.pic || mon.dex, mon.shiny, '', mon) : null, h('b', null, 'Training Report'), h('small', null, r.name)),
        h('div', { class: 'wm-card' }, h('dl', { class: 'wm-facts' },
          h('dt', null, 'Starting Level'), h('dd', null, `Lv. ${r.from_level}`),
          h('dt', null, 'Ending Level'), h('dd', null, `Lv. ${r.to_level}${r.to_level > r.from_level ? ` (+${r.to_level - r.from_level})` : ''}`),
          h('dt', null, 'Exp. Earned'), h('dd', null, r.xp.toLocaleString()),
          h('dt', null, 'Training Time'), h('dd', null, r.planned ? `${r.hours} h of ${r.planned} h${r.early ? ' (collected early)' : ''}` : `${r.hours} h`),
          h('dt', null, 'Training'), h('dd', null, r.points ? `${fn}: +${r.points}` : fn),
          h('dt', null, 'Fee'), h('dd', null, r.fee ? `${r.fee.toLocaleString()} Coins` : 'Free'),
          h('dt', null, 'Now'), h('dd', null, r.in_party ? 'Back On Your Team' : 'In Storage (Your Team Is Full)')))));
      if (ready) {
        const into = sp(ready.into);
        body.append(h('div', { class: 'wm-card' }, h('h3', null, 'Ready To Evolve'), h('p', null, ready.text), h('div', { class: 'wm-actions' },
          h('button', { type: 'button', class: 'wa-btn sm', onclick: async () => { try { const j = await api('evolve', { mon: r.mon }); const e = (j.events || []).find((x) => x.t === 'evolve'); root.hidden = true; if (e) await evolveScene(e); for (const a of S.learn || []) await learnScene(a); root.hidden = false; mode = 'menu'; home(); } catch (er) { toast(er.message); } } }, `Evolve Into ${into ? into.name : ''}`),
          h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: home }, 'Not Now'))));
      } else body.append(h('div', { class: 'wa-row' }, h('button', { type: 'button', class: 'wa-btn', onclick: home }, 'Done')));
      updateHud();
    });
    home();
  }

  // ---------------------------------------------------------------- first steps: character, starter, the professor
  function screen(...kids) { const s = h('section', { class: 'wa-screen' }, h('div', { class: 'wa-screen-in' }, ...kids)); LAYER.append(s); return s; }
  function characterScreen(editing) {
    mode = 'busy';
    let look = (S && S.look) || '';
    const err = h('p', { class: 'wa-err', role: 'alert' });
    const name = h('input', { id: 'waName', maxlength: '16', autocomplete: 'off', value: (S && S.name) || SITE_NAME.slice(0, 16), placeholder: 'Your Trainer Name' });
    const save = h('button', { type: 'button', class: 'wa-btn' }, 'Save Character');
    const looks = h('div', { class: 'wa-looks', role: 'group', 'aria-label': 'Characters' }, PLAYER_LOOKS.map((k) => {
      const b = h('button', { type: 'button', class: 'wa-look', 'aria-pressed': String(look === k), onclick: () => { look = k; looks.querySelectorAll('.wa-look').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); check(); } }, artPic(k, 'full', 4), h('b', null, LOOKS[k].name));
      return b;
    }));
    const check = () => { save.disabled = !look || name.value.trim().length < 2; };
    name.addEventListener('input', check); check();
    const s = screen(
      editing ? null : h('div', { class: 'wa-step' }, h('span', { class: 'on' }, '1 · Select Character'), h('span', null, '2 · Choose Starter'), h('span', null, '3 · Start Adventure')),
      h('h1', { class: 'wa-h1' }, 'Choose Your Character'),
      looks,
      h('div', { class: 'wa-field' }, h('label', { for: 'waName' }, 'Set Your Trainer Name'), name, h('small', null, 'Enter the name you want other players to see. 2 to 16 letters.')),
      err,
      h('div', { class: 'wa-row' }, save, editing ? h('button', { type: 'button', class: 'wa-btn ghost', onclick: () => { s.remove(); mode = 'world'; } }, 'Cancel') : backToCharacters()));
    save.addEventListener('click', async () => {
      save.disabled = true; err.textContent = '';
      try { await api('character', { look, name: name.value }); P.look = S.look; s.remove(); if (editing) { mode = 'world'; toast('Character saved.'); } else route(); }
      catch (e) { err.textContent = e.message; save.disabled = false; }
    });
  }
  function starterScreen() {
    mode = 'busy';
    let pick = '';
    const err = h('p', { class: 'wa-err', role: 'alert' });
    const confirm = h('button', { type: 'button', class: 'wa-btn', disabled: true }, 'Confirm Starter');
    const blurb = { bulbasaur: 'Calm and steady. Strong against Water and Rock.', charmander: 'Brave and fiery. Strong against Grass and Bug.', squirtle: 'Cool and tough. Strong against Fire and Rock.' };
    const cards = h('div', { class: 'wa-starters' }, D.starters.map((k) => {
      const s = sp(k);
      const b = h('button', { type: 'button', class: 'wa-starter', style: `--c:${TYPE_C[s.types[0]]}`, 'aria-pressed': 'false', onclick: () => { pick = k; cards.querySelectorAll('.wa-starter').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); confirm.disabled = false; } },
        h('span', { class: 'wa-mon' }, heroPic(s.id, false, '')), h('b', null, s.name), types(s.types), h('small', null, blurb[k] || ''));
      return b;
    }));
    const s = screen(
      h('div', { class: 'wa-step' }, h('span', null, '1 · Select Character'), h('span', { class: 'on' }, '2 · Choose Starter'), h('span', null, '3 · Start Adventure')),
      h('h1', { class: 'wa-h1' }, 'Choose Your Starter!'),
      h('p', { class: 'wa-lead' }, 'Every great adventure begins with a partner. Choose your first Pokémon. Your journey together starts here!'),
      cards,
      h('p', { class: 'wa-lead' }, 'Once you’ve made your choice, this Pokémon will join your team.'),
      err, h('div', { class: 'wa-row' }, confirm, backToCharacters()));
    confirm.addEventListener('click', async () => {
      confirm.disabled = true; err.textContent = '';
      try { await api('starter', { starter: pick }); s.remove(); route(); } catch (e) { err.textContent = e.message; confirm.disabled = false; }
    });
  }
  async function professor() {
    mode = 'busy';
    const st = S.party[0];
    const bgEl = h('section', { class: 'wa-screen', style: 'align-items:flex-start' }, h('div', { class: 'wa-screen-in', style: 'margin-top:8vh;align-items:center' }, portrait('hale', 8), st ? h('img', { src: spr(st.pic || st.dex, { anim: true }), alt: '', style: 'width:120px;height:120px;image-rendering:pixelated' }) : null));
    LAYER.append(bgEl);
    bgEl.addEventListener('click', () => advanceHook && advanceHook());
    mode = 'dialog';
    await say([
      `Welcome to Verdant Valley, ${S.name}! I'm Professor Hale.`,
      'This valley is full of Pokémon. Some are everywhere, and some are very, very rare.',
      `You and ${st ? st.name : 'your partner'} will explore it together. Walk into tall grass, reeds or caves to meet wild Pokémon.`,
      'Weaken a wild Pokémon in battle, then throw a Poké Ball to catch it. I put five in your bag!',
      'Heal at the Poké Center and buy supplies at the Pokémart. Both are right here in Pinewood Village.',
      'Win battles and catch Pokémon to raise your Trainer Level. Emberstone Cave, to the north, opens at Level 5.',
      `Now go, ${S.name}! A whole world of Pokémon is waiting for you!`,
    ], { who: 'Professor Hale', look: 'hale' });
    try { await api('intro', {}); } catch (_) { /* it only stops this showing again */ }
    bgEl.remove();
    route();
  }
  function enterWorld() {
    P.map = MAPS[S.map] ? S.map : 'valley'; P.x = S.x || 30; P.y = S.y || 47; P.dir = S.dir || 'down'; P.look = S.look;
    restoreRide();
    // A saved spot that is no longer open ground (a map was rebuilt, release 15b): the nearest open tile on the same map.
    if (!RIDE && !map().walk(P.x, P.y)) {
      const m0 = map(); let best = null;
      for (let r = 1; r < 24 && !best; r++) for (let dy = -r; dy <= r && !best; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = P.x + dx, y = P.y + dy; if (m0.walk(x, y) && !m0.warps.some((w) => w.x === x && w.y === y)) { best = [x, y]; break; } }
      if (best) [P.x, P.y] = best; else { P.map = 'valley'; P.x = 30; P.y = 47; }
    }
    P.px = P.x * 16; P.py = P.y * 16; P.moving = false;
    $('#waTop').hidden = false; PAD.hidden = false; HUD.hidden = false;
    mode = 'world'; lastArea = ''; arrivedQuiet(); lastBuddy = -1; updateHud(); placeBuddy();
    if (S.pending && !S.battle) showSpot();
    if (!S.battle) setTimeout(() => { if (mode === 'world') stuckCheck(); }, 1200);
    if (!S.battle) setTimeout(openPvp, 600);
    if ((S.evolutions || []).length && !S.battle) setTimeout(playLater, 900);
    pollTrades();
    if ((S.inbox || []).length && !S.battle) withBusy(async () => { await say(S.inbox, { who: 'While You Were Away' }); api('inbox_seen', {}).catch(() => {}); });
    if (S.battle) battle([{ t: 'text', text: `The wild ${S.battle.wild.name} is still here!` }]);
    else if ((S.learn || []).length) withBusy(async () => { for (const a of S.learn) await learnScene(a); });
  }
  function route() {
    if (!S.look) return characterScreen(false);
    if (!S.starter) return starterScreen();
    if (!S.intro) return professor();
    return enterWorld();
  }

  // ---------------------------------------------------------------- loading
  $('#waMenuBtn').addEventListener('click', () => { if (mode === 'world') openMenu(); });
  requestAnimationFrame(frame);
  // ---------------------------------------------------------------- the Effect Lab (release 13c; admins, ?lab=1)
  // Pick a move, an attacker and a target, and replay it at any speed, calm or not, with any seed; Sweep plays one move
  // on ten different Pokémon, which is the quickest way to see whether a rule looks wrong. Release 14e: Compare plays
  // the move with two DNAs side by side and says how different they are; every play draws its frame times.
  function effectLab() {
    const FX = window.WAFX;
    const moves = Object.entries(D.moves).sort((a, b) => a[1].name.localeCompare(b[1].name));
    const kinds = Object.entries(D.species).sort((a, b) => (a[1].num || a[1].id) - (b[1].num || b[1].id) || a[1].id - b[1].id);
    const pers = ['rowdy', 'absent-minded', 'jittery', 'excited', 'charismatic', 'calm', 'intense', 'zoned-out', 'joyful', 'angry', 'smiley', 'teary', 'upbeat', 'peeved', 'intellectual', 'ferocious', 'crafty', 'scowling', 'kindly', 'flustered', 'pumped-up', 'zero-energy', 'prideful', 'unsure', 'humble', 'thorny', 'vigor', 'slump'];
    const sel = (opts, val) => { const s = h('select', { class: 'input' }); for (const [v, t] of opts) { const o = h('option', { value: v }, t); if (v === val) o.selected = true; s.append(o); } return s; };
    const moveSel = sel(moves.map(([k, m]) => [k, `${m.name} (${title(m.type)}, ${title(m.cls)}${m.power ? ' ' + m.power : ''})`]), 'flamethrower');
    const kindOpts = kinds.map(([k, s]) => [k, `${String(s.num || s.id).padStart(3, '0')} ${s.name}`]);
    const atkSel = sel(kindOpts, 'charizard'), defSel = sel(kindOpts, 'blastoise');
    const genSel = sel([['m', 'Male'], ['f', 'Female'], ['', 'None']], 'm'), persSel = sel(pers.map((p) => [p, title(p.replace(/-/g, ' '))]), 'calm');
    const natSel = sel([['hardy', 'Hardy'], ['hasty', 'Hasty (Quick)'], ['brave', 'Brave (Slow)']], 'hardy');
    const size = h('input', { type: 'range', min: '0', max: '255', value: '128', 'aria-label': 'Size' });
    const shiny = h('input', { type: 'checkbox', 'aria-label': 'Shiny' }), calm = h('input', { type: 'checkbox', 'aria-label': 'Calm' });
    const seed = h('input', { class: 'input', type: 'number', value: '1', style: 'width:90px', 'aria-label': 'Seed' });
    const wxSel = sel([['', 'None'], ['rain', 'Rain'], ['sun', 'Harsh Sunlight'], ['sand', 'Sandstorm'], ['hail', 'Hail']], '');
    const terSel = sel([['', 'None'], ['electric', 'Electric'], ['grassy', 'Grassy'], ['misty', 'Misty'], ['psychic', 'Psychic']], '');
    const hitSel = sel([['1', 'Normal'], ['crit', 'Critical Hit'], ['2', 'Super Effective'], ['4', 'Extremely Effective'], ['0.5', 'Not Very Effective']], '1');
    const camSel = sel([['gentle', 'Gentle'], ['strong', 'Strong'], ['off', 'Off']], FX.settings.camera);
    const hpIn = h('input', { type: 'range', min: '1', max: '100', value: '100', 'aria-label': 'Health' });
    const lvIn = h('input', { type: 'range', min: '1', max: '100', value: '50', 'aria-label': 'Level' });
    const frIn = h('input', { type: 'range', min: '0', max: '255', value: '70', 'aria-label': 'Friendship' });
    const newDna = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    const dnaIn = h('input', { class: 'input', value: newDna(), style: 'width:min(78vw,300px);font-family:monospace', 'aria-label': 'DNA', maxlength: '32' });
    let rate = 1, lastFrames = [];
    const field = h('div', { class: 'wb-field meadow' });
    const foeImg = h('img', { class: 'wb-sprite foe', alt: '' }), meImg = h('img', { class: 'wb-sprite me', alt: '' });
    field.append(h('div', { class: 'wb-plat foe' }), h('div', { class: 'wb-plat me' }), foeImg, meImg);
    const sideImg = (s) => (s === 'me' ? meImg : foeImg);
    const fxs = FX.stage(field, sideImg);
    // The second field for Compare: the same move and Pokémon with another DNA.
    const field2 = h('div', { class: 'wb-field meadow', hidden: true });
    const foeImg2 = h('img', { class: 'wb-sprite foe', alt: '' }), meImg2 = h('img', { class: 'wb-sprite me', alt: '' });
    field2.append(h('div', { class: 'wb-plat foe' }), h('div', { class: 'wb-plat me' }), foeImg2, meImg2);
    const fxs2 = FX.stage(field2, (s) => (s === 'me' ? meImg2 : foeImg2));
    const fields = h('div', { class: 'lab-fields' }, field, field2);
    const dnaB = h('input', { class: 'input', value: '', style: 'width:min(78vw,300px);font-family:monospace', 'aria-label': 'Second DNA', maxlength: '32' });
    const cmp = h('input', { type: 'checkbox', 'aria-label': 'Compare' });
    const meter = h('p', { class: 'lab-meter', 'aria-live': 'polite' });
    const graph = h('canvas', { class: 'lab-graph', width: '600', height: '90', 'aria-label': 'Frame Times' });
    const graphNote = h('p', { class: 'lab-meter' });
    const info = h('pre', { class: 'lab-recipe' });
    const mon = (sp, side) => ({ sp, id: Number(seed.value) * 7 + (side === 'me' ? 1 : 2), gender: side === 'me' ? genSel.value : 'm', shiny: side === 'me' && shiny.checked, size: side === 'me' ? Number(size.value) : 128, pers: side === 'me' ? persSel.value : 'calm', nature: side === 'me' ? natSel.value : 'hardy', dna: side === 'me' ? dnaIn.value.trim().toLowerCase() : '', level: side === 'me' ? Number(lvIn.value) : 50, friend: side === 'me' ? Number(frIn.value) : 70 });
    const picOf = (m) => { const s = D.species[m.sp]; return m.gender === 'f' && s.gdiff && s.id < 10000 ? `female/${s.id}` : s.id; };
    const lookOf = (m) => { const s = D.species[m.sp]; return (m.gender === 'f' && s.look_f) || s.look || null; };
    const show = () => {
      const a = mon(atkSel.value, 'me'), d = mon(defSel.value, 'foe');
      meImg.src = spr(picOf(a), { anim: true, back: true, shiny: a.shiny }); foeImg.src = spr(picOf(d), { anim: true }); paintSpinda(meImg, Object.assign({ pic: picOf(a) }, a), true);
      field2.hidden = !cmp.checked; fields.classList.toggle('two', cmp.checked);
      if (cmp.checked) { if (!/^[0-9a-f]{32}$/.test(dnaB.value.trim())) dnaB.value = newDna(); meImg2.src = meImg.src; foeImg2.src = foeImg.src; paintSpinda(meImg2, Object.assign({ pic: picOf(a) }, a, { dna: dnaB.value.trim() }), true); }
    };
    // How different two DNAs make the same move: the share of its look that changes (timing, size, spread, curve,
    // wobble, particles, burst angle, beam, rings, colour turn, and the DNA's head, trail, landing, rhythm and motif).
    const difference = (oA, oB) => {
      const a = FX.contextFor(oA), b = FX.contextFor(oB);
      const num = [['tempo', 0.5], ['scale', 0.5], ['spread', 0.9], ['arcBias', 0.3], ['wobble', 3], ['density', 0.6], ['burstRot', 6.3], ['beamAdd', 2], ['ringExtra', 1]];
      const parts = num.map(([k, r]) => Math.min(1, Math.abs((a[k] || 0) - (b[k] || 0)) / r));
      for (const k of ['head', 'trail', 'hit', 'rhythm']) parts.push(a.dialect[k] === b.dialect[k] ? 0 : 1);
      for (const k of ['motif', 'impact', 'flair', 'trail']) parts.push(a[k] === b[k] ? 0 : 1);
      return Math.round((100 * parts.reduce((s, v) => s + v, 0)) / parts.length);
    };
    // Frame times of the last play: each bar is one frame; the lines are 60 and 30 frames a second.
    const drawGraph = (log) => {
      const g = graph.getContext('2d'), W = graph.width, H = graph.height; g.clearRect(0, 0, W, H);
      if (!log.length) { graphNote.textContent = ''; return; }
      const y = (ms) => H - Math.min(H, (ms / 50) * H), bw = Math.max(1, Math.floor(W / Math.max(60, log.length)));
      g.fillStyle = '#1a1f30'; g.fillRect(0, 0, W, H);
      log.slice(-Math.floor(W / bw)).forEach((ms, i) => { g.fillStyle = ms > 33.4 ? '#ff6a5a' : ms > 17.5 ? '#ffd166' : '#7fe8a0'; g.fillRect(i * bw, y(ms), Math.max(1, bw - 1), H - y(ms)); });
      g.strokeStyle = 'rgba(255,255,255,.45)'; g.setLineDash([4, 4]); for (const ms of [16.7, 33.3]) { g.beginPath(); g.moveTo(0, y(ms) + 0.5); g.lineTo(W, y(ms) + 0.5); g.stroke(); } g.setLineDash([]);
      const avg = log.reduce((s, v) => s + v, 0) / log.length, worst = Math.max(...log);
      graphNote.textContent = `${log.length} frames · Average ${avg.toFixed(1)} ms · Slowest ${worst.toFixed(1)} ms · Device level ${title(FX.tier)}`;
    };
    const play = async (hitOnly) => {
      FX.settings.calm = calm.checked; FX.settings.camera = camSel.value;
      field.dataset.wx = wxSel.value; field.dataset.terrain = terSel.value;
      const a = mon(atkSel.value, 'me'), d = mon(defSel.value, 'foe'), slug = moveSel.value, md = Object.assign({ slug }, D.moves[slug]);
      const o = { user: 'me', target: 'foe', userMon: a, targetMon: d, ulook: lookOf(a), tlook: lookOf(d), kind: D.species[a.sp], tkind: D.species[d.sp], uhp: Number(hpIn.value) / 100, type: md.type, move: slug, moveData: md, lab: rate };
      info.textContent = JSON.stringify(FX.recipeFor(md, FX.contextFor(o)), null, 1).slice(0, 1500);
      const hit = { crit: hitSel.value === 'crit', eff: hitSel.value === 'crit' ? 1 : Number(hitSel.value) };
      const once = async (st, oo, loud) => { if (!hitOnly) { if (loud) snd.move(oo); await FX.move(st, oo); } if (md.cls !== 'status') { if (loud) snd.hit(Object.assign({}, oo, hit)); await FX.impact(st, Object.assign({}, oo, hit)); } };
      fxs.frameLog = [];
      if (cmp.checked) {
        field2.dataset.wx = wxSel.value; field2.dataset.terrain = terSel.value;
        const o2 = Object.assign({}, o, { userMon: Object.assign({}, a, { dna: dnaB.value.trim().toLowerCase() }) });
        meter.textContent = `The two DNAs make this move ${difference(o, o2)}% different.`;
        await Promise.all([once(fxs, o, true), once(fxs2, o2)]);
      } else { meter.textContent = ''; await once(fxs, o, true); }
      lastFrames = fxs.frameLog; drawGraph(lastFrames); fxs.frameLog = null;
    };
    const sweep = async () => { const pool = kinds.filter(([, s]) => !s.mega); for (let i = 0; i < 10; i++) { atkSel.value = pool[(Number(seed.value) * 31 + i * 97) % pool.length][0]; dnaIn.value = newDna(); show(); await sleep(450); await play(); await sleep(300); } };
    const speedBtn = (r, t) => h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => { rate = r; play(); } }, t);
    for (const el of [atkSel, defSel, genSel, shiny, cmp]) el.addEventListener('change', show);
    const row = (...k) => h('div', { class: 'lab-row' }, ...k);
    const lbl = (t, el) => h('label', { class: 'lab-l' }, h('span', null, t), el);
    LAYER.append(h('section', { class: 'wb lab', 'aria-label': 'Effect Lab' }, fields, h('div', { class: 'wb-panel lab-panel' },
      h('h2', null, 'Effect Lab'),
      row(lbl('Move', moveSel), lbl('Attacker', atkSel), lbl('Target', defSel)),
      row(lbl('Gender', genSel), lbl('Personality', persSel), lbl('Nature', natSel), lbl('Size', size), lbl('Shiny', shiny), lbl('Calm', calm), lbl('Seed', seed)),
      row(lbl('Weather', wxSel), lbl('Terrain', terSel), lbl('Hit', hitSel), lbl('Camera', camSel), lbl('Health', hpIn), lbl('Level', lvIn), lbl('Friendship', frIn)),
      row(lbl('DNA', dnaIn), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => { dnaIn.value = newDna(); play(); } }, 'Make New DNA')),
      row(lbl('Compare', cmp), lbl('Second DNA', dnaB), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => { cmp.checked = true; dnaB.value = newDna(); show(); play(); } }, 'Compare With New DNA')),
      meter, graph, graphNote,
      row(h('button', { type: 'button', class: 'wa-btn sm', onclick: () => { rate = 1; play(); } }, 'Play'), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: () => play(true) }, 'Play Hit Only'), speedBtn(0.5, 'Play Half Speed'), speedBtn(0.25, 'Play Quarter Speed'), h('button', { type: 'button', class: 'wa-btn sm ghost', onclick: sweep }, 'Play On Ten Pokémon')),
      info)));
    show();
    window.__labSpecies = (sp) => D.species[sp]; window.__labMove = (slug) => Object.assign({ slug }, D.moves[slug]);
    window.__lab = { play, show, difference, get lastFrames() { return lastFrames; }, sel: { moveSel, atkSel, defSel, genSel, persSel, natSel, size, shiny, calm, seed, dnaIn, wxSel, terSel, hitSel, camSel, hpIn, lvIn, frIn, cmp, dnaB }, fxs, fxs2 };
  }

  // A soft tap on buttons and tabs (the walking pad and Run stay quiet; Close sounds like going back).
  ROOT.addEventListener('click', (ev) => {
    const b = ev.target.closest && ev.target.closest('button, [role="tab"], a.wa-btn');
    if (!b || b.disabled || b.closest('.wa-dpad') || b.id === 'waRun' || b.matches('[type="range"]')) return;
    snd.ui(b.matches('.wa-x') ? 'back' : 'tap');
  }, true);

  (async function boot() {
    const bar = $('#waBar'), status = $('#waStatus'), go = $('#waGo');
    const setP = (p, t) => { bar.style.width = `${p}%`; status.textContent = t; };
    if (!SIGNED) { setP(100, 'Log in to start your adventure. Your progress is saved to your account.'); return; }
    // Invite-only for now (the owner, 21 Nov 2026): the vault's admins, and trainers they let in.
    const access = ROOT.dataset.access;
    if (access !== 'ok') {
      setP(100, access === 'requested' ? 'Your request is with the vault team. You’ll get a notification when you’re in.' : access === 'denied' ? 'Wild Adventures is invite-only for now, and your last request wasn’t approved. You can ask again.' : 'Wild Adventures is invite-only for now. Ask for access and the vault team will let you in.');
      const ask = $('#waAsk');
      if (ask) ask.addEventListener('click', async () => {
        ask.disabled = true;
        try {
          const r = await fetch(`${API}/request`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
          const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Your request didn’t send. Try again in a moment.');
          ask.textContent = 'Request Sent'; status.textContent = j.text;
        } catch (e) { status.textContent = e.message; ask.disabled = false; }
      });
      return;
    }
    try {
      setP(20, 'Loading Pokémon…');
      D = await (await fetch(`${API}/data?v=${ROOT.dataset.v}`)).json();
      dynamaxKinds(D);
      window.WAMap.applyStory(MAPS, D.story); // release 23e
      if (ROOT.dataset.lab === 'true' && /[?&]lab=1/.test(location.search)) { $('#waLoad').remove(); effectLab(); return; }
      setP(60, 'Loading your adventure…');
      const j = await api('save');
      META = { badges: j.badges || [], items: j.items || [] };
      setP(85, 'Getting the valley ready…');
      for (const id of [1, 4, 7, 25]) { const im = new Image(); im.src = spr(id, { anim: true }); }
      await sleep(250);
      setP(100, S.starter ? `Welcome back, ${S.name}!` : 'Ready when you are.');
      go.textContent = S.starter ? 'Continue Adventure' : 'Start Adventure';
      go.disabled = false;
      go.addEventListener('click', () => { $('#waLoad').remove(); route(); });
    } catch (e) {
      setP(100, e.message || 'The game didn’t load. Reload the page to try again.');
    }
  })();
})();
