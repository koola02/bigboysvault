// Game Access - Animations (release 61; templates/admin_wild_anim.html, src/wild_anim.rs).
// The trainers' movement on plain dials, shown on a moving trainer. With no picture the trainer is a simple stand-in
// figure; with an uploaded base picture (front, back, side) the picture itself is cut into a puppet and moved:
//   1. the background is cut away (when the picture has one), from the edges inward, by colour;
//   2. the joints are found from the picture's outline (head, neck, shoulders, elbows, hands, hips, knees, feet), and an
//      admin can drag any of them into place;
//   3. the picture becomes a fine mesh, each point tied to the bones near it (legs below the hips, arms beside the body,
//      the head above the neck), and every frame the bones are posed by the same dials as the stand-in and the mesh is
//      drawn with WebGL, so the picture bends at its joints.
// Everything is saved as it changes (POST /admin/wild-access/animations) and the page writes an instruction for Claude.
(() => {
  'use strict';
  const root = document.getElementById('wa');
  if (!root) return;
  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------------------------------------- the cast
  // The named trainers, with their colours from data/wild_characters.json (for the stand-in figure).
  const CAST = {
    ash: { name: 'Ash', build: 'kid', skin: '#f3c9a2', hair: '#1b1d27', hs: 'spiky', hat: { t: 'cap', c: '#e0302f', a: '#f7f7f7' }, top: '#2f6fd6', legs: '#3d4f73', shoes: '#e0302f', gloves: '#1f2230', eyes: '#6e3b1b' },
    serena: { name: 'Serena', build: 'kid', skin: '#f6d2b4', hair: '#e0b25e', hs: 'bob', hat: { t: 'fedora', c: '#f29bb8', a: '#c9668a' }, top: '#d6262e', skirt: '#f7c9d6', legs: '#4a4a52', shoes: '#7a4a2a', eyes: '#3a78d8' },
    misty: { name: 'Misty', build: 'kid', skin: '#f6d2b4', hair: '#f38a2b', hs: 'pony', top: '#ffd23d', legs: '#4fb3a0', shorts: 1, shoes: '#e23b3b', eyes: '#2f7ed8' },
    brock: { name: 'Brock', build: 'teen', skin: '#b5794d', hair: '#6b3f22', hs: 'spiky', top: '#5d8a2e', legs: '#8a5a34', shoes: '#3a2a1e', eyes: '#2a1e14', squint: 1 },
    gary: { name: 'Gary', build: 'kid', skin: '#f3c9a2', hair: '#a35a2c', hs: 'spiky', top: '#6b3fa0', legs: '#2a2a3a', shoes: '#6b4a2e', eyes: '#3a2a1e' },
    may: { name: 'May', build: 'kid', skin: '#f6d2b4', hair: '#8a4b25', hs: 'bob', hat: { t: 'bandana', c: '#e0302f', a: '#f4f4f4' }, top: '#e0302f', skirt: '#f4f4f4', legs: '#2a2a2e', shoes: '#f2c12e', eyes: '#3a78d8' },
    dawn: { name: 'Dawn', build: 'kid', skin: '#f6d2b4', hair: '#25306e', hs: 'long', hat: { t: 'beanie', c: '#f7f7f7', a: '#f27fb0' }, top: '#1f1f27', skirt: '#f27fb0', legs: '#f6d2b4', boots: '#1f1f27', shoes: '#f27fb0', eyes: '#25306e' },
    jessie: { name: 'Jessie', build: 'adult', skin: '#f6d2b4', hair: '#d6336c', hs: 'curl', top: '#f7f7f7', skirt: '#f7f7f7', legs: '#1f1f27', shoes: '#1f1f27', gloves: '#1f1f27', eyes: '#2f6fd6' },
    james: { name: 'James', build: 'adult', skin: '#f3c9a2', hair: '#7b86d8', hs: 'bob', top: '#f7f7f7', legs: '#f7f7f7', shoes: '#1f1f27', gloves: '#1f1f27', eyes: '#3a9a5a' },
    oak: { name: 'Professor Oak', build: 'old', skin: '#f0c39a', hair: '#c9c9cf', hs: 'short', top: '#f4f5f8', inner: '#a8384a', legs: '#8a7050', shoes: '#5a3a22', eyes: '#3a2a1e' },
    joy: { name: 'Nurse Joy', build: 'adult', skin: '#f6d2b4', hair: '#f28ab8', hs: 'loops', hat: { t: 'nurse', c: '#f4f5f8', a: '#e0302f' }, top: '#f6a8c8', skirt: '#f6a8c8', legs: '#f6d2b4', shoes: '#f4f5f8', eyes: '#3a78d8' },
    jenny: { name: 'Officer Jenny', build: 'adult', skin: '#f6d2b4', hair: '#3a9aa8', hs: 'long', hat: { t: 'cap', c: '#2f5ab8', a: '#f2c12e' }, top: '#2f5ab8', skirt: '#2f5ab8', legs: '#25252d', shoes: '#25252d', gloves: '#f4f5f8', eyes: '#8a5a2a' },
    tracey: { name: 'Tracey', build: 'kid', skin: '#f3c9a2', hair: '#3a3040', hs: 'short', hat: { t: 'headband', c: '#d6262e' }, top: '#4a9a5a', legs: '#d8b25a', shorts: 1, shoes: '#3a3040', eyes: '#2a1e14', squint: 1 },
    flannery: { name: 'Flannery', build: 'adult', skin: '#f6d2b4', hair: '#d6342a', hs: 'pony', top: '#25252d', legs: '#7aa0d0', shoes: '#d6262e', eyes: '#d6342a' },
    blaine: { name: 'Blaine', build: 'old', skin: '#f0c39a', hair: '#f0f0f2', hs: 'bald', top: '#f4f5f8', legs: '#6a5a4a', shoes: '#6a5a4a', eyes: '#1b1b1b', shades: 1 },
    butch: { name: 'Butch', build: 'adult', skin: '#f3c9a2', hair: '#3aa890', hs: 'short', top: '#f4f5f8', legs: '#25252d', shoes: '#25252d', gloves: '#25252d', eyes: '#2a1e14' },
    cassidy: { name: 'Cassidy', build: 'adult', skin: '#f6d2b4', hair: '#f2d36a', hs: 'pigtails', top: '#f4f5f8', skirt: '#f4f5f8', legs: '#25252d', shoes: '#25252d', gloves: '#25252d', eyes: '#8a4ad6' },
  };
  // The five original trainers (release 62; designed for the game, sheets made in Blender).
  Object.assign(CAST, {
    kaiarden: { name: 'Kai Arden', build: 'kid', skin: '#f6d0b0', hair: '#d8a85a', hs: 'spiky', hat: { t: 'headband', c: '#1fa39a' }, top: '#f2782a', legs: '#6f7c4a', shorts: 1, shoes: '#22a3a0', eyes: '#1e9a88' },
    coral: { name: 'Coral Vey', build: 'kid', skin: '#f0c49c', hair: '#2b3f9e', hs: 'bob', top: '#1d2f5a', skirt: '#f07860', legs: '#f0c49c', shoes: '#e2d2b0', eyes: '#c88a2a' },
    tobin: { name: 'Tobin Marsh', build: 'teen', skin: '#f3c9a2', hair: '#a8482a', hs: 'short', hat: { t: 'beanie', c: '#c99a3a', a: '#f4e6c8' }, top: '#a8482e', legs: '#5a78a8', shoes: '#6a4428', eyes: '#3a7a3a' },
    wren: { name: 'Sister Wren', build: 'adult', skin: '#f8dcc8', hair: '#d8dde6', hs: 'long', top: '#9ad8c0', legs: '#f4f5f8', shoes: '#8a6a52', eyes: '#7a5ab8' },
    hale: { name: 'Professor Hale Oduya', build: 'old', skin: '#7a4a2e', hair: '#eceef2', hs: 'short', top: '#c99a2e', legs: '#5a6a3a', shoes: '#5a3a22', eyes: '#2a1a10' },
  });
  // The game's townspeople (static/wild-people/<key>.png): key, name, body.
  const TOWN = [
    ['aiko', 'Aiko', 'adult'], ['attendant', 'Attendant', 'adult'], ['boarder', 'Snowboarder', 'teen'], ['bugcatcher', 'Bug Catcher', 'kid'],
    ['captain', 'Captain', 'adult'], ['caroler', 'Caroler', 'adult'], ['clerk', 'Clerk', 'adult'], ['clerkwinter', 'Clerk In Winter', 'adult'],
    ['daisuke', 'Daisuke', 'adult'], ['elder', 'Elder', 'old'], ['engineer', 'Engineer', 'adult'], ['fisher', 'Fisher', 'adult'],
    ['grunt', 'Team Rocket Grunt', 'adult'], ['gruntf', 'Team Rocket Grunt (Woman)', 'adult'], ['hana', 'Hana', 'adult'], ['hexmaniac', 'Hex Maniac', 'adult'],
    ['hiker', 'Hiker', 'adult'], ['hiro', 'Hiro', 'adult'], ['jogger', 'Jogger', 'adult'], ['joywinter', 'Nurse Joy In Winter', 'adult'],
    ['kai', 'Kai', 'adult'], ['kento', 'Kento', 'adult'], ['marina', 'Marina', 'adult'], ['marshranger', 'Marsh Ranger', 'adult'],
    ['miko', 'Miko', 'adult'], ['morrow', 'Morrow', 'adult'], ['officeworker', 'Office Worker', 'adult'], ['pirate', 'Pirate', 'adult'],
    ['pirate2', 'Pirate 2', 'adult'], ['poacher', 'Poacher', 'adult'], ['poacher2', 'Poacher 2', 'adult'], ['poacherboss', 'Poacher Boss', 'adult'],
    ['riku', 'Riku', 'adult'], ['rocketadmin', 'Rocket Admin', 'adult'], ['scientist', 'Scientist', 'adult'], ['shopper1', 'Shopper 1', 'adult'],
    ['shopper2', 'Shopper 2', 'adult'], ['sigrun', 'Sigrun', 'adult'], ['skater', 'Skater', 'teen'], ['skier', 'Skier', 'adult'],
    ['skierf', 'Skier (Woman)', 'adult'], ['snowkid', 'Snow Kid', 'kid'], ['trainerf', 'Trainer (Girl)', 'teen'], ['trainerm', 'Trainer (Boy)', 'teen'],
    ['vendor1', 'Vendor 1', 'adult'], ['vendor2', 'Vendor 2', 'adult'], ['vendor3', 'Vendor 3', 'adult'], ['vesna', 'Vesna', 'adult'],
    ['villager1', 'Villager 1', 'adult'], ['villager2', 'Villager 2', 'old'], ['woodsman', 'Woodsman', 'adult'], ['wraith', 'Wraith', 'adult'],
    ['wraith2', 'Wraith 2', 'adult'], ['wraithboss', 'Wraith Boss', 'adult'],
  ];
  const RUN_SHEETS = new Set(['ash', 'brock', 'dawn', 'misty', 'serena', 'may', 'gary']);
  const BUILD = {
    kid: { H: 0.8, heads: 4.6, leg: 0.4, torso: 0.27, shW: 0.24, hipW: 0.17, arm: 0.31, head: 0.235 },
    teen: { H: 0.93, heads: 5.6, leg: 0.44, torso: 0.29, shW: 0.27, hipW: 0.17, arm: 0.33, head: 0.19 },
    adult: { H: 1, heads: 6.8, leg: 0.47, torso: 0.29, shW: 0.25, hipW: 0.16, arm: 0.35, head: 0.155 },
    old: { H: 0.95, heads: 6.4, leg: 0.44, torso: 0.31, shW: 0.26, hipW: 0.17, arm: 0.34, head: 0.165 },
  };
  const DIALS = [
    { k: 'bounce', label: 'Bounce', min: 0, max: 100, def: 40, lo: 'Flat', hi: 'Springy', up: 'bouncier steps', down: 'flatter steps', g: 'A' },
    { k: 'stride', label: 'Stride', min: 0, max: 100, def: 50, lo: 'Short', hi: 'Long', up: 'longer strides', down: 'shorter steps', g: 'A' },
    { k: 'speed', label: 'Speed', min: 0, max: 100, def: 50, lo: 'Slow', hi: 'Brisk', up: 'a brisker pace', down: 'a slower pace', g: 'A' },
    { k: 'knee', label: 'Knee Lift', min: 0, max: 100, def: 40, lo: 'Shuffle', hi: 'High', up: 'higher knee lift', down: 'lower knee lift, nearer a shuffle', g: 'A' },
    { k: 'arms', label: 'Arm Swing', min: 0, max: 100, def: 50, lo: 'Still', hi: 'Big', up: 'a bigger arm swing', down: 'arms held closer and stiller', g: 'B' },
    { k: 'lean', label: 'Lean', min: -20, max: 30, def: 0, lo: 'Back', hi: 'Forward', up: 'leaning forward', down: 'leaning back', g: 'B' },
    { k: 'sway', label: 'Hip Sway', min: 0, max: 100, def: 10, lo: 'None', hi: 'Strong', up: 'more hip sway', down: 'less hip sway', g: 'B' },
    { k: 'head', label: 'Head', min: -30, max: 30, def: 0, lo: 'Down', hi: 'Chin Up', up: 'a raised head', down: 'a lowered head', g: 'B' },
  ];
  const DEF = Object.fromEntries(DIALS.map((d) => [d.k, d.def]));
  const STYLES = {
    natural: { label: 'Natural', hint: 'The Normal Walk', v: { ...DEF } },
    confident: { label: 'Confident', hint: 'Long Steps, Chin Up', v: { bounce: 50, stride: 65, speed: 55, knee: 50, arms: 65, lean: 5, sway: 10, head: 10 } },
    energetic: { label: 'Energetic', hint: 'Bouncy And Quick', v: { bounce: 80, stride: 70, speed: 75, knee: 70, arms: 80, lean: 10, sway: 10, head: 5 } },
    sassy: { label: 'Sassy', hint: 'Hips Sway, Head High', v: { bounce: 35, stride: 55, speed: 50, knee: 40, arms: 55, lean: -5, sway: 70, head: 15 } },
    proud: { label: 'Proud', hint: 'Upright, Measured', v: { bounce: 25, stride: 60, speed: 40, knee: 45, arms: 35, lean: -10, sway: 15, head: 25 } },
    relaxed: { label: 'Relaxed', hint: 'Easy, Loose Arms', v: { bounce: 30, stride: 50, speed: 40, knee: 35, arms: 45, lean: 0, sway: 20, head: 0 } },
    shy: { label: 'Shy', hint: 'Small Steps, Head Down', v: { bounce: 15, stride: 30, speed: 40, knee: 25, arms: 20, lean: 10, sway: 5, head: -20 } },
    lazy: { label: 'Lazy', hint: 'Slow, Shuffling', v: { bounce: 15, stride: 40, speed: 25, knee: 15, arms: 25, lean: 15, sway: 20, head: -10 } },
  };
  // The body's proportions (release 61b; the owner: "we should be able to customize body proportions at all size like
  // chest width, torso, upper arms, lower arms, upper leg, lower leg, feet, neck, head, hands, hair, musculature").
  // Percent of the trainer's own size (musculature 0-100); they reshape the stand-in and the uploaded pictures alike.
  const SHAPES = [
    { k: 'height', label: 'Height', min: 70, max: 130, def: 100, lo: 'Shorter', hi: 'Taller', up: 'taller', down: 'shorter', g: 'Overall' },
    { k: 'musc', label: 'Musculature', min: 0, max: 100, def: 50, lo: 'Slender', hi: 'Muscular', up: 'more muscular', down: 'more slender', g: 'Overall', plain: 1 },
    { k: 'head', label: 'Head', min: 60, max: 160, def: 100, lo: 'Smaller', hi: 'Bigger', up: 'a bigger head', down: 'a smaller head', g: 'Head And Neck' },
    { k: 'hair', label: 'Hair', min: 50, max: 180, def: 100, lo: 'Less', hi: 'More', up: 'fuller hair', down: 'flatter hair', g: 'Head And Neck' },
    { k: 'neckLen', label: 'Neck Length', min: 40, max: 200, def: 100, lo: 'Shorter', hi: 'Longer', up: 'a longer neck', down: 'a shorter neck', g: 'Head And Neck' },
    { k: 'neckW', label: 'Neck Width', min: 60, max: 160, def: 100, lo: 'Thinner', hi: 'Thicker', up: 'a thicker neck', down: 'a thinner neck', g: 'Head And Neck' },
    { k: 'chest', label: 'Chest Width', min: 70, max: 150, def: 100, lo: 'Narrower', hi: 'Wider', up: 'a wider chest', down: 'a narrower chest', g: 'Body' },
    { k: 'torso', label: 'Torso Length', min: 70, max: 140, def: 100, lo: 'Shorter', hi: 'Longer', up: 'a longer torso', down: 'a shorter torso', g: 'Body' },
    { k: 'waist', label: 'Waist', min: 60, max: 150, def: 100, lo: 'Narrower', hi: 'Wider', up: 'a wider waist', down: 'a narrower waist', g: 'Body' },
    { k: 'hips', label: 'Hips', min: 70, max: 150, def: 100, lo: 'Narrower', hi: 'Wider', up: 'wider hips', down: 'narrower hips', g: 'Body' },
    { k: 'upperArm', label: 'Upper Arms', min: 70, max: 140, def: 100, lo: 'Shorter', hi: 'Longer', up: 'longer upper arms', down: 'shorter upper arms', g: 'Arms' },
    { k: 'lowerArm', label: 'Lower Arms', min: 70, max: 140, def: 100, lo: 'Shorter', hi: 'Longer', up: 'longer lower arms', down: 'shorter lower arms', g: 'Arms' },
    { k: 'hands', label: 'Hands', min: 60, max: 170, def: 100, lo: 'Smaller', hi: 'Bigger', up: 'bigger hands', down: 'smaller hands', g: 'Arms' },
    { k: 'upperLeg', label: 'Upper Legs', min: 70, max: 140, def: 100, lo: 'Shorter', hi: 'Longer', up: 'longer upper legs', down: 'shorter upper legs', g: 'Legs' },
    { k: 'lowerLeg', label: 'Lower Legs', min: 70, max: 140, def: 100, lo: 'Shorter', hi: 'Longer', up: 'longer lower legs', down: 'shorter lower legs', g: 'Legs' },
    { k: 'feet', label: 'Feet', min: 60, max: 170, def: 100, lo: 'Smaller', hi: 'Bigger', up: 'bigger feet', down: 'smaller feet', g: 'Legs' },
  ];
  const SHAPE_DEF = Object.fromEntries(SHAPES.map((d) => [d.k, d.def]));
  const BODIES = {
    natural: { label: 'Natural', hint: 'As Drawn', v: { ...SHAPE_DEF } },
    slim: { label: 'Slim', hint: 'Narrow, Light Build', v: { ...SHAPE_DEF, musc: 25, chest: 90, waist: 85, hips: 92, neckW: 90, hands: 95 } },
    athletic: { label: 'Athletic', hint: 'Fit, Broad Chest', v: { ...SHAPE_DEF, musc: 70, chest: 112, waist: 92, neckW: 108 } },
    strong: { label: 'Strong', hint: 'Big And Muscular', v: { ...SHAPE_DEF, musc: 95, chest: 125, waist: 105, hips: 105, neckW: 125, hands: 112, head: 95, height: 105 } },
    chibi: { label: 'Chibi', hint: 'Big Head, Short Limbs', v: { ...SHAPE_DEF, head: 145, hair: 115, neckLen: 60, torso: 85, upperArm: 80, lowerArm: 80, upperLeg: 75, lowerLeg: 75, hands: 115, feet: 115, height: 90 } },
    long: { label: 'Long Legs', hint: 'Tall And Leggy', v: { ...SHAPE_DEF, upperLeg: 115, lowerLeg: 118, torso: 95, height: 108 } },
  };
  const EXTRAS = [['throw', 'Throw A Poké Ball'], ['cheer', 'Cheer After A Win'], ['battle', 'Battle Stance'], ['sit', 'Sit On A Bench']];
  const VIEWS = [['front', 'Front'], ['quarter', 'Three-Quarter'], ['side', 'Side'], ['back', 'Back']];
  const VIEW_OF = { down: 'front', up: 'back', left: 'side', right: 'side', corner: 'quarter' };
  const FACING_OF = { front: 'down', back: 'up', side: 'right', quarter: 'corner' };
  // a side or three-quarter picture facing left is turned to face right before it is moved
  const turnsLeft = (view, pic) => (view === 'side' || view === 'quarter') && pic.faces === 'left';
  const SHEET = [1, 5, 6, 7, 2, 8, 9, 10];
  const JOINT_NAMES = {
    head: 'Head', neck: 'Neck', shL: 'Left Shoulder', shR: 'Right Shoulder', elL: 'Left Elbow', elR: 'Right Elbow', haL: 'Left Hand', haR: 'Right Hand',
    pelvis: 'Hips', hipL: 'Left Hip', hipR: 'Right Hip', knL: 'Left Knee', knR: 'Right Knee', ftL: 'Left Foot', ftR: 'Right Foot',
    sh: 'Shoulder', el: 'Elbow', ha: 'Hand', hip: 'Hip', kn: 'Knee', ft: 'Foot',
  };
  const FRONT_J = ['head', 'neck', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'pelvis', 'hipL', 'hipR', 'knL', 'knR', 'ftL', 'ftR'];
  const SIDE_J = ['head', 'neck', 'sh', 'el', 'ha', 'hip', 'kn', 'ft'];

  // ---------------------------------------------------------------------------------------------- what is saved
  let S = {};
  try { S = JSON.parse(root.dataset.set || '{}') || {}; } catch (e) { S = {}; }
  S.chars = S.chars || {}; S.added = S.added || []; S.extras = S.extras || []; S.dirs = S.dirs === 8 ? 8 : 4; S.start = S.start === 'all' ? 'all' : 'ash';
  const ui = { who: 'ash', move: 'walk', facing: 'right', ground: 'map', editing: false, playing: true, adding: false };
  try { const w = localStorage.getItem('wa-who'); if (w) ui.who = w; } catch (e) { /* private browsing */ }

  function info(id) {
    if (CAST[id]) return CAST[id];
    const t = TOWN.find((x) => x[0] === id);
    const own = S.added.find((a) => a.id === id);
    const name = t ? t[1] : own ? own.name : id;
    const build = t ? t[2] : own ? own.build : 'adult';
    // a plain stand-in in colours of its own, so each one looks a little different
    let hsh = 0; for (const ch of id) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
    const tops = ['#4a7bd0', '#c2513f', '#4f9a63', '#8a5cc2', '#d08a3a', '#3a9aa8', '#b8466e', '#6b7280'];
    const hairs = ['#2a211c', '#5a3a22', '#8a5a2a', '#1b1d27', '#c9a050', '#7a2a22'];
    return { name, build, skin: '#f0c7a0', hair: hairs[hsh % hairs.length], hs: 'short', top: tops[(hsh >>> 3) % tops.length], legs: '#34394a', shoes: '#2a2a30', eyes: '#2a1e14' };
  }
  const allIds = () => [...Object.keys(CAST), ...TOWN.map((t) => t[0]), ...S.added.map((a) => a.id)];
  if (!allIds().includes(ui.who)) ui.who = 'ash';
  const entry = (id) => (S.chars[id] = S.chars[id] || { dials: { ...DEF }, shape: { ...SHAPE_DEF }, note: '', pics: {} });
  const shapeVals = (id) => ({ ...SHAPE_DEF, ...((S.chars[id] && S.chars[id].shape) || {}) });
  // the body's proportions as fractions (1 = as drawn; musculature 0.5 = as drawn)
  const shapeOf = (id) => { const v = shapeVals(id), o = {}; for (const d of SHAPES) o[d.k] = v[d.k] / 100; return o; };
  const bodyOf = (sv) => { for (const [k, b] of Object.entries(BODIES)) if (SHAPES.every((d) => b.v[d.k] === sv[d.k])) return k; return null; };
  const dialsOf = (id) => ({ ...DEF, ...((S.chars[id] && S.chars[id].dials) || {}) });
  const picsOf = (id) => (S.chars[id] && S.chars[id].pics) || {};
  const changed = (id) => { const c = S.chars[id]; return !!c && (DIALS.some((d) => (c.dials || {})[d.k] != null && c.dials[d.k] !== d.def) || SHAPES.some((d) => (c.shape || {})[d.k] != null && c.shape[d.k] !== d.def) || !!(c.note || '').trim() || Object.keys(c.pics || {}).length > 0); };
  const styleOf = (dl) => { for (const [k, s] of Object.entries(STYLES)) if (DIALS.every((d) => s.v[d.k] === dl[d.k])) return k; return null; };

  // ---------------------------------------------------------------------------------------------- saving
  let saveTimer = 0;
  const saved = $('waSaved');
  function tidy() {
    for (const [id, c] of Object.entries(S.chars)) {
      if (!allIds().includes(id)) { delete S.chars[id]; continue; }
      c.dials = { ...DEF, ...(c.dials || {}) };
      c.shape = { ...SHAPE_DEF, ...(c.shape || {}) };
      if (!changed(id)) delete S.chars[id];
    }
  }
  function save() {
    clearTimeout(saveTimer);
    saved.textContent = 'Saving…';
    saveTimer = setTimeout(async () => {
      tidy();
      try {
        const r = await fetch('/admin/wild-access/animations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(S), credentials: 'same-origin' });
        saved.textContent = r.ok ? 'Saved' : 'Not Saved, Try Again';
      } catch (e) { saved.textContent = 'Not Saved, Try Again'; }
    }, 700);
  }

  // ---------------------------------------------------------------------------------------------- the pose
  // Every move becomes numbers for the legs, the arms and the body (the same for the stand-in and a picture).
  function pose(dl, move, p, t) {
    const B = dl.bounce / 100, St = dl.stride / 100, A = dl.arms / 100, K = dl.knee / 100, SW = dl.sway / 100;
    const P = { legs: [], arms: [], lift: 0, lean: (dl.lean * Math.PI / 180) * 0.7, head: (dl.head * Math.PI / 180) * 0.6, swayX: 0, breath: 0, wave: null, sit: false, blink: false };
    const q = Math.PI * 2 * p;
    if (move === 'walk' || move === 'run') {
      const run = move === 'run';
      const amp = run ? 0.38 + 0.5 * St : 0.12 + 0.42 * St;
      const kb = run ? 0.9 + 1.2 * K : 0.15 + 1.25 * K;
      const base = run ? 0.35 : 0.04;
      const armAmp = run ? 0.45 + 0.8 * A : 0.04 + 0.75 * A;
      for (let i = 0; i < 2; i++) {
        const qi = q + i * Math.PI;
        P.legs.push({ th: amp * Math.sin(qi), bend: base + kb * Math.max(0, Math.cos(qi)) });
        P.arms.push({ sw: -armAmp * Math.sin(qi), bend: run ? 1.55 : 0.15 + 0.3 * A });
      }
      P.lift = run ? B * 0.09 * Math.max(0, Math.cos(2 * q)) + 0.015 : (B - 0.3) * 0.1 * (Math.cos(2 * q) + 1) / 2;
      if (run) P.lean += 0.22;
      P.swayX = SW * 0.05 * Math.sin(q);
    } else {
      P.legs = [{ th: 0.02, bend: 0.04 }, { th: -0.02, bend: 0.04 }];
      P.arms = [{ sw: 0.04 * Math.sin(t * 0.9), bend: 0.18 }, { sw: -0.04 * Math.sin(t * 0.9), bend: 0.18 }];
      P.breath = 0.012 * Math.sin(t * 2.2);
      P.swayX = (0.006 + SW * 0.02) * Math.sin(t * 0.8);
      P.blink = t % 3.1 < 0.14;
      if (move === 'wave') P.wave = Math.sin(t * 9) * 0.35;
      if (move === 'ride') { P.sit = true; P.lift = 0.02 * Math.abs(Math.sin(q)); P.legs = [{ th: 1.25, bend: 1.6 }, { th: 1.25, bend: 1.6 }]; P.blink = false; }
    }
    return P;
  }

  // ---------------------------------------------------------------------------------------------- colour helpers
  function rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map((x) => x + x).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  function mix(a, b, t) { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  const shade = (c, t) => mix(c, '#000000', t), tint = (c, t) => mix(c, '#ffffff', t);

  // ---------------------------------------------------------------------------------------------- the ground and the mount
  function ground(g, W, H, gy, big) {
    if (ui.ground === 'plain') { g.fillStyle = '#20283f'; g.fillRect(0, 0, W, H); if (big) { g.fillStyle = '#2a3452'; g.fillRect(0, gy, W, H - gy); } return; }
    g.fillStyle = '#6aa752'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#d9c38c'; g.fillRect(0, gy - H * (big ? 0.06 : 0.08), W, H * (big ? 0.13 : 0.16));
    if (big) { g.fillStyle = 'rgba(0,0,0,.06)'; for (let i = 0; i < 40; i++) { const x = (i * 97) % W, y = (i * 53) % H; if (Math.abs(y - gy) > H * 0.08) g.fillRect(x, y, 3 * (W / 400), 6 * (W / 400)); } }
  }
  function shadow(g, cx, gy, Ht) { g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(cx, gy, Ht * 0.16, Ht * 0.035, 0, 0, Math.PI * 2); g.fill(); }
  // a friendly ridable Pokémon-shaped stand-in (side or front), its top at mountTop above the ground
  function mount(g, cx, gy, H, side, up, lift, dirLeft) {
    const mt = H * 0.3, my = mt * 0.55 + lift * H, col = '#e7a94a';
    const e = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(cx + (dirLeft ? -x : x), gy - y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2); g.fill(); };
    const l = (x0, y0, x1, y1, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + (dirLeft ? -x0 : x0), gy - y0); g.lineTo(cx + (dirLeft ? -x1 : x1), gy - y1); g.stroke(); };
    if (side) { l(-H * 0.2, my - mt * 0.3, -H * 0.2, 0, H * 0.06, shade(col, 0.15)); l(H * 0.18, my - mt * 0.3, H * 0.18, 0, H * 0.06, shade(col, 0.15)); e(0, my, H * 0.32, mt * 0.48, col); e(H * 0.3, my + mt * 0.5, H * 0.12, H * 0.11, col); e(H * 0.35, my + mt * 0.55, H * 0.02, H * 0.025, '#1b1b1b'); e(0, my - mt * 0.2, H * 0.22, mt * 0.16, tint(col, 0.35)); }
    else { e(0, my, H * 0.26, mt * 0.55, col); if (!up) { e(0, my + mt * 0.4, H * 0.17, H * 0.14, col); e(-H * 0.06, my + mt * 0.45, H * 0.02, H * 0.03, '#1b1b1b'); e(H * 0.06, my + mt * 0.45, H * 0.02, H * 0.03, '#1b1b1b'); } }
  }

  // ---------------------------------------------------------------------------------------------- the stand-in figure
  function figure(g, c, P, dir, Ht, ox, gy, sh) {
    sh = sh || shapeOf('');
    const b = BUILD[c.build] || BUILD.adult, H = Ht * b.H, r = (H / (b.heads * 2)) * sh.head;
    const thL = H * b.leg * 0.5 * sh.upperLeg, shL = H * b.leg * 0.5 * sh.lowerLeg, torso = H * b.torso * sh.torso, neck = r * 0.22 + (H / (b.heads * 2)) * 0.25 * (sh.neckLen - 1);
    const hipW0 = H * b.hipW, shW = H * b.shW * sh.chest * (1 + (sh.musc - 0.5) * 0.2), hipW = hipW0 * sh.hips, upL = H * b.torso * 0.5 * sh.upperArm, foL = H * b.torso * 0.5 * sh.lowerArm;
    const lw = Math.max(1.2, H * (c.build === 'kid' ? 0.082 : 0.066)) * (0.8 + 0.4 * sh.musc);
    const hdK = sh.hands, ftK = sh.feet, hk = sh.hair;
    const side = dir === 'left' || dir === 'right', up = dir === 'up';
    const S2 = (x, y) => [ox + x, gy - y];
    const line = (a, z, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...S2(...a)); g.lineTo(...S2(...z)); g.stroke(); };
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...S2(...q)) : g.moveTo(...S2(...q)))); g.closePath(); g.fill(); };
    const ell = (x, y, rx, ry, col, rot = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(...S2(x, y), Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); g.fill(); };
    const lowCol = c.boots || (c.shorts || c.skirt ? c.skin : c.legs);
    const legLen = (L) => thL * Math.cos(L.th) + shL * Math.cos(L.th - L.bend);
    const hipY = (P.sit ? H * 0.33 : Math.max(...P.legs.map(legLen))) + P.lift * H;
    if (dir === 'left') { g.save(); g.translate(ox, 0); g.scale(-1, 1); g.translate(-ox, 0); }
    const hx = P.swayX * H;
    const tor = torso * (1 + P.breath) * (side ? 1 : Math.cos(P.lean * 0.6));
    const shY = hipY + Math.cos(side ? P.lean : 0) * tor, shX = side ? Math.sin(P.lean) * torso : -P.swayX * H * 0.4;
    const headY = shY + neck + r * 0.95, headX = shX + (side ? Math.sin(P.lean) * r * 0.9 : 0);

    const hairOn = () => { g.save(); const [a, z] = S2(headX, headY); g.translate(a, z); g.scale(hk, hk); g.translate(-a, -z); };
    function hairBack(sv) {
      hairOn();
      const hc = c.hair, x = headX, y = headY;
      if (c.hs === 'long' || c.hs === 'curl') {
        const len = c.hs === 'curl' ? r * 3.4 : r * 2.3;
        if (sv) poly([[x - r * 1.0, y + r * 0.2], [x - r * 0.1, y + r * 0.4], [x - r * 0.2, y - len], [x - r * 1.25, y - len * 0.9]], hc);
        else poly([[x - r * 1.05, y + r * 0.1], [x + r * 1.05, y + r * 0.1], [x + r * 1.2, y - len], [x - r * 1.2, y - len]], hc);
        if (c.hs === 'curl') ell(sv ? x - r * 1.0 : x, y - len, r * (sv ? 0.55 : 1.1), r * 0.6, shade(hc, 0.1));
      }
      if (c.hs === 'pony') ell(sv ? x - r * 1.1 : up ? x : x - r * 1.1, y + r * 0.35, r * 0.42, r * 0.75, hc, sv ? -0.5 : 0.4);
      if (c.hs === 'pigtails') { ell(x - r * 1.15, y - r * 0.6, r * 0.38, r * 0.9, hc); if (!sv) ell(x + r * 1.15, y - r * 0.6, r * 0.38, r * 0.9, hc); }
      if (c.hs === 'loops') { ell(x - r * 0.95, y - r * 0.75, r * 0.42, r * 0.55, hc); if (!sv) ell(x + r * 0.95, y - r * 0.75, r * 0.42, r * 0.55, hc); }
      g.restore();
    }
    function head() {
      const x = headX, y = headY, hc = c.hair, tilt = P.head;
      line([shX, shY - r * 0.1], [x, y - r * 0.6], lw * 0.9 * sh.neckW, c.skin);
      g.save();
      const [sx, sy] = S2(x, y);
      g.translate(sx, sy); g.rotate(side ? P.lean * 0.4 - tilt : 0); g.translate(-sx, -sy);
      ell(x, y, r * 0.98, r * 1.02, c.skin);
      const fy = y + (side ? 0 : -tilt * r * 0.5);
      if (side) {
        hairOn();
        g.fillStyle = hc; g.beginPath(); const [cx, cy] = S2(x, y);
        if (c.hs !== 'bald') { g.arc(cx, cy, r * 1.06, Math.PI * 0.62, Math.PI * 1.86); g.lineTo(cx + r * 0.6, cy - r * 0.15); g.lineTo(cx + r * 0.15, cy - r * 0.35); g.lineTo(cx - r * 0.25, cy + r * 0.05); g.closePath(); g.fill(); } else ell(x - r * 0.75, y, r * 0.3, r * 0.35, hc);
        if (c.hs === 'spiky') { poly([[x - r * 0.9, y + r * 0.3], [x - r * 1.6, y + r * 0.1], [x - r * 1.0, y - r * 0.1]], hc); poly([[x - r * 0.5, y + r * 0.85], [x - r * 1.2, y + r * 1.05], [x - r * 0.9, y + r * 0.5]], hc); }
        if (c.hs === 'bob' || c.hs === 'long') poly([[x - r * 1.05, y + r * 0.1], [x - r * 0.2, y + r * 0.2], [x - r * 0.25, y - r * 0.8], [x - r * 1.0, y - r * 0.7]], hc);
        g.restore();
        if (P.blink || c.squint) line([x + r * 0.45, fy + r * 0.03], [x + r * 0.7, fy + r * 0.03], r * 0.07, '#2a2020');
        else if (c.shades) ell(x + r * 0.6, fy + r * 0.05, r * 0.24, r * 0.12, '#141414');
        else { ell(x + r * 0.58, fy + r * 0.03, r * 0.11, r * (c.build === 'kid' ? 0.22 : 0.17), c.eyes); ell(x + r * 0.6, fy + r * 0.1, r * 0.04, r * 0.05, '#ffffff'); }
        line([x + r * 0.62, fy - r * 0.5], [x + r * 0.78, fy - r * 0.48], r * 0.06, shade(c.skin, 0.45));
      } else if (up) {
        hairOn();
        if (c.hs !== 'bald') ell(x, y + r * 0.05, r * 1.06, r * 1.07, hc); else { ell(x - r * 0.8, y - r * 0.05, r * 0.3, r * 0.35, hc); ell(x + r * 0.8, y - r * 0.05, r * 0.3, r * 0.35, hc); }
        if (c.hs === 'pony') ell(x, y - r * 0.55, r * 0.4, r * 0.75, shade(hc, 0.08));
        if (c.hs === 'pigtails' || c.hs === 'loops') { ell(x - r * 1.0, y - r * 0.7, r * 0.36, r * 0.7, hc); ell(x + r * 1.0, y - r * 0.7, r * 0.36, r * 0.7, hc); }
        if (c.hs === 'spiky') for (let k = -2; k <= 2; k++) poly([[x + k * r * 0.4 - r * 0.25, y - r * 0.5], [x + k * r * 0.45, y - r * (1.25 - Math.abs(k) * 0.05)], [x + k * r * 0.4 + r * 0.25, y - r * 0.5]], hc);
        g.restore();
      } else {
        const ex = r * 0.38, ey = fy - r * 0.08, big = c.build === 'kid' ? 1.15 : 1;
        if (P.blink || c.squint) { line([x - ex - r * 0.12, ey], [x - ex + r * 0.12, ey], r * 0.07, '#2a2020'); line([x + ex - r * 0.12, ey], [x + ex + r * 0.12, ey], r * 0.07, '#2a2020'); }
        else if (c.shades) { ell(x - ex, ey, r * 0.24, r * 0.13, '#141414'); ell(x + ex, ey, r * 0.24, r * 0.13, '#141414'); line([x - ex, ey], [x + ex, ey], r * 0.05, '#141414'); }
        else for (const s of [-1, 1]) { ell(x + s * ex, ey, r * 0.13 * big, r * 0.21 * big, c.eyes); ell(x + s * ex + r * 0.04, ey + r * 0.08, r * 0.05, r * 0.06, '#ffffff'); }
        line([x - r * 0.12, fy - r * 0.5], [x + r * 0.12, fy - r * 0.5], r * 0.06, shade(c.skin, 0.45));
        hairOn();
        if (c.hs !== 'bald') {
          g.fillStyle = hc; g.beginPath(); const [cx, cy] = S2(x, y);
          g.arc(cx, cy, r * 1.06, Math.PI, Math.PI * 2);
          const by = cy - r * 0.28 + tilt * r * 0.3;
          for (let k = 0; k <= 6; k++) { const xx = cx + r * 1.06 - k * (r * 2.12 / 6); g.lineTo(xx, k % 2 ? by + r * 0.18 : by - r * 0.02); }
          g.closePath(); g.fill();
        } else { ell(x - r * 0.85, y - r * 0.05, r * 0.25, r * 0.32, hc); ell(x + r * 0.85, y - r * 0.05, r * 0.25, r * 0.32, hc); }
        if (c.hs === 'spiky') { poly([[x - r * 0.9, y + r * 0.2], [x - r * 1.55, y - r * 0.1], [x - r * 1.0, y - r * 0.3]], hc); poly([[x + r * 0.9, y + r * 0.2], [x + r * 1.55, y - r * 0.1], [x + r * 1.0, y - r * 0.3]], hc); poly([[x - r * 0.3, y + r * 0.95], [x, y + r * 1.35], [x + r * 0.3, y + r * 0.95]], hc); }
        if (['bob', 'long', 'curl', 'pigtails', 'loops', 'pony'].includes(c.hs)) { const lo = c.hs === 'bob' ? 0.75 : 0.95; poly([[x - r * 1.08, y + r * 0.2], [x - r * 0.78, y + r * 0.2], [x - r * 0.82, y - r * lo], [x - r * 1.12, y - r * (lo - 0.05)]], hc); poly([[x + r * 1.08, y + r * 0.2], [x + r * 0.78, y + r * 0.2], [x + r * 0.82, y - r * lo], [x + r * 1.12, y - r * (lo - 0.05)]], hc); }
        g.restore();
      }
      const h = c.hat;
      if (h) {
        const hy = y + r * 0.35;
        if (h.t === 'cap') { ell(x, hy + r * 0.1, r * 1.02, r * 0.6, h.c); if (side) ell(x + r * 0.85, hy - r * 0.2, r * 0.65, r * 0.14, shade(h.c, 0.15)); else if (!up) { ell(x, hy - r * 0.2, r * 0.85, r * 0.17, shade(h.c, 0.15)); ell(x, hy + r * 0.2, r * 0.3, r * 0.25, h.a); } }
        if (h.t === 'beanie') { ell(x, hy + r * 0.2, r * 1.1, r * 0.72, h.c); ell(x, hy - r * 0.3, r * 1.08, r * 0.18, h.a); }
        if (h.t === 'fedora') { ell(x, hy - r * 0.15, r * 1.6, r * 0.22, h.c); ell(x, hy + r * 0.25, r * 0.82, r * 0.5, h.c); ell(x, hy, r * 0.84, r * 0.12, h.a); }
        if (h.t === 'nurse') { ell(x, hy + r * 0.5, r * 0.5, r * 0.25, h.c); if (!up) { line([x - r * 0.15, hy + r * 0.5], [x + r * 0.15, hy + r * 0.5], r * 0.08, h.a); line([x, hy + r * 0.36], [x, hy + r * 0.64], r * 0.08, h.a); } }
        if (h.t === 'bandana') { ell(x, hy + r * 0.2, r * 1.06, r * 0.55, h.c); ell(x, hy - r * 0.2, r * 1.05, r * 0.14, shade(h.c, 0.2)); }
        if (h.t === 'headband') line([x - r * 1.0, y + r * 0.3], [x + r * 1.0, y + r * 0.3], r * 0.2, h.c);
      }
      g.restore();
    }

    if (side) {
      const leg = (L, far) => {
        const k = far ? 0.25 : 0;
        const knee = [thL * Math.sin(L.th), hipY - thL * Math.cos(L.th)];
        const foot = [knee[0] + shL * Math.sin(L.th - L.bend), knee[1] - shL * Math.cos(L.th - L.bend)];
        line([0, hipY], knee, lw * 1.15, shade(c.skirt ? c.skin : c.legs, k));
        line(knee, foot, lw, shade(lowCol, k));
        if (c.shorts) line([0, hipY], [thL * 0.55 * Math.sin(L.th), hipY - thL * 0.55 * Math.cos(L.th)], lw * 1.3, shade(c.legs, k));
        ell(foot[0] + lw * 0.55 * ftK, foot[1] - lw * 0.1, lw * 1.05 * ftK, lw * 0.5 * ftK, shade(c.shoes, k), -(L.th - L.bend) * 0.3);
      };
      const arm = (A, far) => {
        const k = far ? 0.25 : 0, sh = [shX, shY - r * 0.15];
        let a1 = A.sw + P.lean, a2 = a1 + A.bend;
        if (P.wave != null && !far) { a1 = Math.PI * 0.85; a2 = Math.PI * 0.95 + P.wave; }
        if (P.sit) { a1 = 0.5; a2 = 1.1; }
        const el = [sh[0] + upL * Math.sin(a1), sh[1] - upL * Math.cos(a1)];
        const ha = [el[0] + foL * Math.sin(a2), el[1] - foL * Math.cos(a2)];
        line(sh, el, lw * 1.05, shade(c.top, k)); line(el, ha, lw * 0.95, shade(c.skin, k));
        ell(ha[0], ha[1], lw * 0.42 * hdK, lw * 0.42 * hdK, shade(c.gloves || c.skin, k));
      };
      hairBack(true);
      arm(P.arms[1], true); leg(P.legs[1], true); leg(P.legs[0], false);
      const bw = shW * 0.42;
      poly([[-bw * 0.9 * sh.waist, hipY - r * 0.1], [bw * 0.9 * sh.waist, hipY - r * 0.1], [shX + bw, shY], [shX - bw, shY]], c.top);
      line([0, hipY + r * 0.05], [shX, shY - r * 0.1], bw * 1.5, c.top);
      if (c.inner) poly([[shX + bw * 0.6, shY - r * 0.1], [bw * 0.6, hipY + r * 0.3], [bw * 0.85, hipY + r * 0.3], [shX + bw * 0.95, shY - r * 0.1]], c.inner);
      if (c.skirt) poly([[-bw * 1.1 * sh.hips, hipY + r * 0.25], [bw * 1.1 * sh.hips, hipY + r * 0.25], [bw * 1.5 * sh.hips, hipY - thL * 0.75], [-bw * 1.5 * sh.hips, hipY - thL * 0.75]], c.skirt);
      else ell(0, hipY, bw * sh.hips, r * 0.35, c.legs);
      head(); arm(P.arms[0], false);
    } else {
      const legs = P.legs.map((L, i) => ({ L, s: i ? 1 : -1 }));
      legs.sort((a, z) => (up ? -1 : 1) * (a.L.th - z.L.th));
      const legF = ({ L, s }) => {
        if (P.sit) {
          const hp = [hx + s * hipW * 0.45, hipY], kn = [hx + s * H * 0.2, hipY - H * 0.05], ft = [hx + s * H * 0.24, hipY - H * 0.25];
          line(hp, kn, lw * 1.15, c.skirt ? c.skin : c.legs); line(kn, ft, lw, lowCol); ell(ft[0], ft[1], lw * 0.7 * ftK, lw * 0.5 * ftK, c.shoes); return;
        }
        const hp = [hx + s * hipW * 0.42, hipY];
        const kn = [hp[0] + s * r * 0.04, hipY - thL * Math.cos(L.th)], ft = [hp[0] + s * r * 0.08, hipY - legLen(L)];
        const near = L.th > 0 !== up;
        line(hp, kn, lw * 1.2, c.skirt ? c.skin : c.legs);
        if (c.shorts) line(hp, [hp[0], hipY - thL * 0.5], lw * 1.4, c.legs);
        line(kn, ft, lw * 1.05, lowCol);
        ell(ft[0], ft[1] + lw * 0.1, lw * 0.7 * ftK, lw * (near ? 0.55 : 0.45) * ftK, up ? shade(c.shoes, 0.2) : c.shoes);
      };
      const armF = (A, i, behind) => {
        const s = i ? 1 : -1, sh = [shX + s * shW * 0.46, shY - r * 0.15];
        const hnd = (ha) => ell(ha[0], ha[1], lw * 0.42 * hdK, lw * 0.42 * hdK, shade(c.gloves || c.skin, behind ? 0.18 : 0));
        if (P.wave != null && i === 0) { const el = [sh[0] + s * r * 0.55, sh[1] + r * 0.35], ha = [el[0] + Math.sin(P.wave) * r * 0.6 * s, el[1] + r * 0.75]; line(sh, el, lw * 1.05, c.top); line(el, ha, lw * 0.95, c.skin); hnd(ha); return; }
        if (P.sit) { const el = [sh[0] + s * r * 0.25, sh[1] - upL * 0.85], ha = [hx + s * r * 0.35, hipY + r * 0.2]; line(sh, el, lw * 1.05, c.top); line(el, ha, lw * 0.95, c.skin); hnd(ha); return; }
        const fs = Math.cos(A.sw * 0.85);
        const el = [sh[0] + s * r * 0.12, sh[1] - upL * fs];
        const ha = [el[0] + s * r * 0.05 - s * Math.sin(Math.abs(A.bend)) * r * 0.25, el[1] - foL * fs * Math.cos(A.bend * 0.8)];
        const k = behind ? 0.18 : 0;
        line(sh, el, lw * 1.05, shade(c.top, k)); line(el, ha, lw * 0.95, shade(c.skin, k)); hnd(ha);
      };
      const behind = (i) => (P.arms[i].sw > 0) === up;
      hairBack(false);
      [0, 1].forEach((i) => behind(i) && armF(P.arms[i], i, true));
      legs.forEach(legF);
      const sw = shW * 0.5, ww = hipW0 * 0.62 * sh.waist, hw = hipW * 0.66;
      poly([[shX - sw, shY], [shX + sw, shY], [hx + ww, hipY + tor * 0.35], [hx + hw, hipY - r * 0.05], [hx - hw, hipY - r * 0.05], [hx - ww, hipY + tor * 0.35]], c.top);
      ell(shX - sw + r * 0.08, shY - r * 0.12, r * 0.24, r * 0.22, c.top); ell(shX + sw - r * 0.08, shY - r * 0.12, r * 0.24, r * 0.22, c.top);
      if (c.inner && !up) poly([[shX - sw * 0.3, shY], [shX + sw * 0.3, shY], [hx + ww * 0.3, hipY], [hx - ww * 0.3, hipY]], c.inner);
      if (c.skirt) poly([[hx - hw * 1.05, hipY + r * 0.25], [hx + hw * 1.05, hipY + r * 0.25], [hx + hw * 1.6, hipY - thL * 0.75], [hx - hw * 1.6, hipY - thL * 0.75]], c.skirt);
      else poly([[hx - hw, hipY + r * 0.15], [hx + hw, hipY + r * 0.15], [hx + hw * 1.02, hipY - r * 0.35], [hx - hw * 1.02, hipY - r * 0.35]], c.legs);
      head();
      [0, 1].forEach((i) => !behind(i) && armF(P.arms[i], i, false));
    }
    if (dir === 'left') g.restore();
  }
  // the stand-in with a dark edge round it, like the game's people
  const offs = new Map();
  function standIn(g, W, H, c, P, dir, opts, sh) {
    let pair = offs.get(W + 'x' + H);
    if (!pair) { pair = [document.createElement('canvas'), document.createElement('canvas')]; pair.forEach((o) => { o.width = W; o.height = H; }); if (offs.size > 8) offs.clear(); offs.set(W + 'x' + H, pair); }
    const [off, off2] = pair;
    const o = off.getContext('2d'); o.clearRect(0, 0, W, H);
    figure(o, c, P, dir, H * opts.scale * sh.height, W / 2, H * opts.ground, sh);
    const o2 = off2.getContext('2d'); o2.clearRect(0, 0, W, H);
    o2.globalCompositeOperation = 'source-over'; o2.drawImage(off, 0, 0);
    o2.globalCompositeOperation = 'source-in'; o2.fillStyle = '#1a1420'; o2.fillRect(0, 0, W, H); o2.globalCompositeOperation = 'source-over';
    const ol = opts.outline;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) g.drawImage(off2, dx * ol, dy * ol);
    g.drawImage(off, 0, 0);
  }

  // ---------------------------------------------------------------------------------------------- 2D sums
  // An affine matrix [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f (y down, angles clockwise).
  const I = [1, 0, 0, 1, 0, 0];
  const mul = (A, B) => [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]];
  const Tm = (x, y) => [1, 0, 0, 1, x, y];
  const Rm = (a) => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
  const along = (ux, uy, s) => [1 + (s - 1) * ux * ux, (s - 1) * ux * uy, (s - 1) * ux * uy, 1 + (s - 1) * uy * uy, 0, 0];
  const about = (M, p) => mul(Tm(p[0], p[1]), mul(M, Tm(-p[0], -p[1])));
  const ap = (M, p) => [M[0] * p[0] + M[2] * p[1] + M[4], M[1] * p[0] + M[3] * p[1] + M[5]];
  const unit = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1e-6))); return t * t * (3 - 2 * t); };
  function segDist(p, a, b) { const vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1; const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2)); return [Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy), t]; }

  // ---------------------------------------------------------------------------------------------- a picture becomes a puppet
  const imgs = new Map(); // url -> {img, ok, err}
  function image(url) {
    let e = imgs.get(url);
    if (!e) {
      e = { img: new Image(), ok: false, err: false };
      e.img.decoding = 'async';
      e.img.onload = () => { e.ok = true; rigs.clear(); drawStrip(); renderPics(); };
      e.img.onerror = () => { e.err = true; renderPics(); };
      e.img.src = url;
      imgs.set(url, e);
    }
    return e;
  }
  // the picture's pixels, its background cut away if asked, turned to face right when it is a side picture facing left
  const cuts = new Map();
  function processed(pic, view) {
    const e = image(pic.url);
    if (!e.ok) return null;
    const flip = turnsLeft(view, pic);
    const key = `${pic.url}|${pic.cut ? 1 : 0}|${pic.tol}|${flip ? 1 : 0}`;
    let pr = cuts.get(key);
    if (pr) return pr;
    const W = e.img.naturalWidth, H = e.img.naturalHeight;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true });
    if (flip) { g.translate(W, 0); g.scale(-1, 1); }
    g.drawImage(e.img, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const id = g.getImageData(0, 0, W, H), d = id.data;
    if (pic.cut) cutBackground(d, W, H, pic.tol == null ? 40 : pic.tol);
    g.putImageData(id, 0, 0);
    const mask = new Uint8Array(W * H);
    let T = H, B = -1, L = W, R = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 40) { mask[y * W + x] = 1; if (y < T) T = y; if (y > B) B = y; if (x < L) L = x; if (x > R) R = x; }
    if (B < 0) { T = 0; B = H - 1; L = 0; R = W - 1; }
    pr = { cv, W, H, mask, box: { T, B, L, R }, small: null };
    cuts.set(key, pr);
    return pr;
  }
  // Cuts a plain background away: from every edge pixel inward, through pixels close to the background's colour.
  function cutBackground(d, W, H, tol) {
    const at = (x, y) => (y * W + x) * 4;
    const corners = [at(0, 0), at(W - 1, 0), at(0, H - 1), at(W - 1, H - 1)];
    const bg = [0, 1, 2].map((k) => { const v = corners.map((i) => d[i + k]).sort((a, b) => a - b); return (v[1] + v[2]) / 2; });
    const dist = (i) => Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2]);
    const gone = new Uint8Array(W * H), q = new Int32Array(W * H);
    let qh = 0, qt = 0;
    const push = (x, y) => { const k = y * W + x; if (gone[k]) return; const i = k * 4; if (d[i + 3] < 20 || dist(i) <= tol) { gone[k] = 1; q[qt++] = k; } };
    for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
    for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
    while (qh < qt) { const k = q[qh++], x = k % W, y = (k / W) | 0; if (x > 0) push(x - 1, y); if (x < W - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < H - 1) push(x, y + 1); }
    for (let k = 0; k < W * H; k++) {
      const i = k * 4;
      if (gone[k]) { d[i + 3] = 0; continue; }
      const x = k % W, y = (k / W) | 0;
      const edge = (x > 0 && gone[k - 1]) || (x < W - 1 && gone[k + 1]) || (y > 0 && gone[k - W]) || (y < H - 1 && gone[k + W]);
      if (edge) { const s = Math.min(1, Math.max(0.15, (dist(i) - tol) / Math.max(8, tol * 0.6))); d[i + 3] = Math.round(d[i + 3] * s); }
    }
  }
  // Does a picture already stand on transparency? (Then nothing needs cutting.)
  function seeThrough(img) {
    const cv = document.createElement('canvas'), W = img.naturalWidth, H = img.naturalHeight;
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const pts = [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1], [W >> 1, 0], [0, H >> 1], [W - 1, H >> 1]];
    return pts.filter(([x, y]) => g.getImageData(x, y, 1, 1).data[3] < 200).length >= 4;
  }

  // ---- the joints, found from the outline (fractions of the picture)
  function findJoints(pr, view, build) {
    const { W, H, mask } = pr, { T, B, L, R } = pr.box, Hb = Math.max(1, B - T), bd = BUILD[build] || BUILD.adult;
    const gapMax = Math.max(2, Math.round(W * 0.004));
    const segs = (y) => {
      y = Math.max(0, Math.min(H - 1, Math.round(y)));
      const out = []; let s = -1, lastOn = -100;
      for (let x = L; x <= R + 1; x++) {
        const on = x <= R && mask[y * W + x];
        if (on) { if (s < 0) s = x; else if (x - lastOn > gapMax) { out.push([s, lastOn]); s = x; } lastOn = x; }
      }
      if (s >= 0) out.push([s, lastOn]);
      return out;
    };
    const extent = (y) => { const sg = segs(y); return sg.length ? [sg[0][0], sg[sg.length - 1][1]] : null; };
    const centre = (y) => { const sg = segs(y); if (!sg.length) return (L + R) / 2; const big = sg.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a)); return (big[0] + big[1]) / 2; };
    // the neck: the narrowest row under the head (or by the body's proportions)
    let neck = T + Hb * bd.head;
    { let headW = 0, best = Infinity, by = -1;
      for (let y = T; y < T + Hb * 0.14; y += 1) { const e = extent(y); if (e) headW = Math.max(headW, e[1] - e[0]); }
      for (let y = T + Hb * 0.1; y < T + Hb * 0.36; y += 1) { const e = extent(y); if (!e) continue; const w = e[1] - e[0]; if (w < best) { best = w; by = y; } }
      if (by > 0 && headW > best * 1.15) neck = by; }
    const J = {};
    if (view === 'side') {
      const hipY = B - Hb * bd.leg * 0.96, shY = neck + Hb * 0.05;
      J.head = [centre((T + neck) / 2), (T + neck) / 2];
      J.neck = [centre(neck), neck];
      J.sh = [centre(shY), shY];
      J.el = [J.sh[0] + Hb * 0.01, shY + Hb * bd.arm * 0.5];
      J.ha = [J.sh[0] + Hb * 0.02, Math.min(hipY + Hb * 0.06, shY + Hb * bd.arm)];
      J.hip = [centre(hipY), hipY];
      J.kn = [centre((hipY + B) / 2), (hipY + B) / 2];
      J.ft = [centre(B - Hb * 0.03), B - Hb * 0.03];
    } else {
      // the legs: follow the two lowest parts up until they meet (the crotch)
      let crotch = B - Hb * bd.leg * 0.92, legL = null, legR = null;
      const yb = B - Hb * 0.03;
      const pick = (sg) => sg.filter((s) => s[1] - s[0] > Hb * 0.02).sort((a, b) => b[1] - b[0] - (a[1] - a[0])).slice(0, 2).sort((a, b) => a[0] - b[0]);
      const two = pick(segs(yb));
      const track = { L: [], R: [] };
      if (two.length === 2) {
        let a = two[0], b = two[1];
        for (let y = yb; y > T + Hb * 0.35; y -= 1) {
          const sg = segs(y), ca = (a[0] + a[1]) / 2, cb = (b[0] + b[1]) / 2;
          const fa = sg.find((s) => s[0] <= ca && s[1] >= ca), fb = sg.find((s) => s[0] <= cb && s[1] >= cb);
          if (!fa || !fb) continue;
          if (fa === fb) { crotch = y; break; }
          a = fa; b = fb; track.L.push([y, (fa[0] + fa[1]) / 2]); track.R.push([y, (fb[0] + fb[1]) / 2]);
        }
        legL = (y) => { let best = null; for (const [ty, x] of track.L) if (!best || Math.abs(ty - y) < Math.abs(best[0] - y)) best = [ty, x]; return best ? best[1] : (L + R) / 2 - Hb * 0.05; };
        legR = (y) => { let best = null; for (const [ty, x] of track.R) if (!best || Math.abs(ty - y) < Math.abs(best[0] - y)) best = [ty, x]; return best ? best[1] : (L + R) / 2 + Hb * 0.05; };
      } else {
        const mid = centre(yb), half = Hb * bd.hipW * 0.32;
        legL = () => mid - half; legR = () => mid + half;
      }
      const shY = neck + Hb * 0.045;
      const cx = centre(shY + Hb * 0.03);
      const e = extent(shY + Hb * 0.03) || [cx - Hb * 0.1, cx + Hb * 0.1];
      const half = Math.min(((e[1] - e[0]) / 2) * 0.78, Hb * 0.15);
      J.head = [centre((T + neck) / 2), (T + neck) / 2];
      J.neck = [cx, neck];
      J.shL = [cx - half, shY]; J.shR = [cx + half, shY];
      const handY = Math.min(crotch + Hb * 0.1, shY + Hb * bd.arm);
      const he = extent(handY) || [J.shL[0], J.shR[0]];
      const hw = Hb * 0.025;
      J.haL = [Math.min(J.shL[0], he[0] + hw), handY]; J.haR = [Math.max(J.shR[0], he[1] - hw), handY];
      J.elL = [(J.shL[0] + J.haL[0]) / 2 - Hb * 0.01, (shY + handY) / 2]; J.elR = [(J.shR[0] + J.haR[0]) / 2 + Hb * 0.01, (shY + handY) / 2];
      const hipY = crotch - Hb * 0.01;
      J.hipL = [legL(crotch + Hb * 0.02), hipY]; J.hipR = [legR(crotch + Hb * 0.02), hipY];
      J.pelvis = [(J.hipL[0] + J.hipR[0]) / 2, crotch - Hb * 0.04];
      const knY = (crotch + B) / 2, ftY = B - Hb * 0.035;
      J.knL = [legL(knY), knY]; J.knR = [legR(knY), knY];
      J.ftL = [legL(ftY), ftY]; J.ftR = [legR(ftY), ftY];
    }
    const out = {};
    for (const [k, v] of Object.entries(J)) out[k] = [+(v[0] / W).toFixed(4), +(v[1] / H).toFixed(4)];
    return out;
  }

  // ---- the mesh and the bones
  const rigs = new Map();
  const FRONT_BONES = ['root', 'torso', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'snL', 'thR', 'snR', 'hdL', 'hdR', 'fL', 'fR'];
  const SIDE_BONES = ['root', 'torso', 'head', 'ua', 'fa', 'th', 'sn', 'hd', 'f'];
  function rigFor(id, view) {
    const pic = picsOf(id)[view];
    if (!pic) return null;
    const pr = processed(pic, view);
    if (!pr) return null;
    const build = info(id).build;
    const names = view === 'side' ? SIDE_J : FRONT_J;
    let jn = pic.joints || {};
    if (!names.every((n) => jn[n])) { jn = { ...findJoints(pr, view, build), ...jn }; pic.joints = jn; }
    const flip = turnsLeft(view, pic);
    const key = `${id}|${view}|${pic.url}|${pic.cut ? 1 : 0}|${pic.tol}|${flip ? 1 : 0}|${JSON.stringify(jn)}`;
    let rg = rigs.get(key);
    if (rg) return rg;
    // joints in pixels of the (possibly turned) picture
    const J = {};
    for (const n of names) J[n] = [(flip ? 1 - jn[n][0] : jn[n][0]) * pr.W, jn[n][1] * pr.H];
    rg = buildRig(pr, J, view, build);
    rg.key = key;
    if (rigs.size > 24) rigs.clear();
    rigs.set(key, rg);
    return rg;
  }
  function buildRig(pr, J, view, build) {
    const { W, H, mask } = pr, { T, B, L, R } = pr.box, Hb = Math.max(1, B - T);
    const cs = Math.max(3, Math.round(Hb / 46));
    const x0 = Math.max(0, L - cs), y0 = Math.max(0, T - cs);
    const nx = Math.ceil((Math.min(W, R + cs + 1) - x0) / cs), ny = Math.ceil((Math.min(H, B + cs + 1) - y0) / cs);
    const has = new Uint8Array(nx * ny);
    for (let y = T; y <= B; y++) for (let x = L; x <= R; x++) if (mask[y * W + x]) has[(((y - y0) / cs) | 0) * nx + (((x - x0) / cs) | 0)] = 1;
    const vid = new Int32Array((nx + 1) * (ny + 1)).fill(-1);
    const pos = [], uv = [], tri = [];
    const v = (gx, gy) => { const k = gy * (nx + 1) + gx; if (vid[k] < 0) { vid[k] = pos.length / 2; const px = Math.min(W, x0 + gx * cs), py = Math.min(H, y0 + gy * cs); pos.push(px, py); uv.push(px / W, py / H); } return vid[k]; };
    for (let gy = 0; gy < ny; gy++) for (let gx = 0; gx < nx; gx++) if (has[gy * nx + gx]) { const a = v(gx, gy), b = v(gx + 1, gy), c = v(gx + 1, gy + 1), d = v(gx, gy + 1); tri.push(a, b, c, a, c, d); }
    const nV = pos.length / 2;
    const bones = view === 'side' ? SIDE_BONES : FRONT_BONES;
    const bi = Object.fromEntries(bones.map((b, i) => [b, i]));
    const wIdx = new Uint8Array(nV * 3), wVal = new Float32Array(nV * 3);
    const armR = Hb * (build === 'kid' ? 0.06 : 0.05), handR = Hb * (build === 'kid' ? 0.055 : 0.045);
    for (let i = 0; i < nV; i++) {
      const p = [pos[i * 2], pos[i * 2 + 1]], w = {};
      const add = (b, x) => { if (x > 0.001) w[b] = (w[b] || 0) + x; };
      if (view === 'side') {
        const legR = Hb * (build === 'kid' ? 0.075 : 0.065), [dL1] = segDist(p, J.hip, J.kn), [dL2] = segDist(p, J.kn, J.ft);
        const legNear = 1 - sstep(legR * 0.9, legR * 1.5, Math.min(dL1, dL2 * (p[1] > J.ft[1] - Hb * 0.06 ? 0.6 : 1)));
        const legT = sstep(J.hip[1] - Hb * 0.03, J.hip[1] + Hb * 0.03, p[1]) * legNear;
        const hipT = sstep(J.hip[1] - Hb * 0.12, J.hip[1] - Hb * 0.04, p[1]);
        const [dA, tA] = segDist(p, J.sh, J.el), [dB] = segDist(p, J.el, J.ha);
        let arm = (1 - sstep(armR * 0.55, armR * 0.85, Math.min(dA, dB))) * sstep(J.sh[1] - Hb * 0.01, J.sh[1] + Hb * 0.06, p[1]) * (1 - legT);
        const lowerArm = dB < dA || (dA === dB && tA > 0.95) ? 1 : sstep(0.75, 1, tA) * 0.5;
        const kneeT = sstep(J.kn[1] - Hb * 0.03, J.kn[1] + Hb * 0.03, p[1]);
        const headT = 1 - sstep(J.neck[1] - Hb * 0.03, J.neck[1] + Hb * 0.01, p[1]);
        const restW = 1 - arm;
        const handT = 1 - sstep(handR * 0.45, handR * 0.75, Math.hypot(p[0] - J.ha[0], p[1] - J.ha[1]));
        const footT = sstep(J.ft[1] - Hb * 0.05, J.ft[1] - Hb * 0.015, p[1]);
        add(bi.ua, arm * (1 - handT) * (1 - lowerArm)); add(bi.fa, arm * (1 - handT) * lowerArm); add(bi.hd, arm * handT);
        add(bi.th, restW * legT * (1 - kneeT)); add(bi.sn, restW * legT * kneeT * (1 - footT)); add(bi.f, restW * legT * kneeT * footT);
        const body = restW * (1 - legT);
        add(bi.head, body * headT); add(bi.torso, body * (1 - headT) * (1 - hipT)); add(bi.root, body * (1 - headT) * hipT);
      } else {
        const crotchY = (J.hipL[1] + J.hipR[1]) / 2 + Hb * 0.01;
        const midTop = J.pelvis[0], midBot = (J.ftL[0] + J.ftR[0]) / 2;
        const mid = midTop + (midBot - midTop) * Math.min(1, Math.max(0, (p[1] - crotchY) / Math.max(1, B - crotchY)));
        const s = p[0] < mid ? 'L' : 'R';
        const legR = Hb * (build === 'kid' ? 0.075 : 0.065), [dL1] = segDist(p, J['hip' + s], J['kn' + s]), [dL2] = segDist(p, J['kn' + s], J['ft' + s]);
        const legNear = 1 - sstep(legR * 0.9, legR * 1.5, Math.min(dL1, dL2 * (p[1] > J['ft' + s][1] - Hb * 0.06 ? 0.6 : 1)));
        const legT = sstep(crotchY - Hb * 0.03, crotchY + Hb * 0.03, p[1]) * legNear;
        const hipT = sstep(J.pelvis[1] - Hb * 0.1, J.pelvis[1] - Hb * 0.03, p[1]);
        const kn = J['kn' + s], kneeT = sstep(kn[1] - Hb * 0.03, kn[1] + Hb * 0.03, p[1]);
        // the arm on this side of the body
        const as = p[0] < J.neck[0] ? 'L' : 'R';
        const sh = J['sh' + as], el = J['el' + as], ha = J['ha' + as];
        const [dA, tA] = segDist(p, sh, el), [dB] = segDist(p, el, ha);
        const torsoHalf = Math.abs(J.shR[0] - J.shL[0]) / 2;
        const outside = sstep(torsoHalf * 0.55, torsoHalf * 0.85, Math.abs(p[0] - J.neck[0]));
        let arm = (1 - sstep(armR * 0.9, armR * 1.5, Math.min(dA, dB))) * outside * sstep(sh[1] - Hb * 0.02, sh[1] + Hb * 0.05, p[1]) * (1 - legT);
        const lowerArm = dB < dA ? 1 : sstep(0.8, 1, tA) * 0.5;
        const headT = 1 - sstep(J.neck[1] - Hb * 0.03, J.neck[1] + Hb * 0.01, p[1]);
        const restW = 1 - arm;
        const handT = 1 - sstep(handR * 0.8, handR * 1.4, Math.hypot(p[0] - ha[0], p[1] - ha[1]));
        const ftJ = J['ft' + s], footT = sstep(ftJ[1] - Hb * 0.05, ftJ[1] - Hb * 0.015, p[1]);
        add(bi['ua' + as], arm * (1 - handT) * (1 - lowerArm)); add(bi['fa' + as], arm * (1 - handT) * lowerArm); add(bi['hd' + as], arm * handT);
        add(bi['th' + s], restW * legT * (1 - kneeT)); add(bi['sn' + s], restW * legT * kneeT * (1 - footT)); add(bi['f' + s], restW * legT * kneeT * footT);
        const body = restW * (1 - legT);
        add(bi.head, body * headT); add(bi.torso, body * (1 - headT) * (1 - hipT)); add(bi.root, body * (1 - headT) * hipT);
      }
      const top = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 3);
      const sum = top.reduce((a, b) => a + b[1], 0) || 1;
      top.forEach(([b, x], k) => { wIdx[i * 3 + k] = +b; wVal[i * 3 + k] = x / sum; });
      if (!top.length) { wIdx[i * 3] = bi.torso; wVal[i * 3] = 1; }
    }
    // which triangles are arm or leg (drawn again for the far side, in a side view)
    const limb = (i, set) => { let s = 0; for (let k = 0; k < 3; k++) if (set.has(wIdx[i * 3 + k])) s += wVal[i * 3 + k]; return s; };
    const armSet = new Set(view === 'side' ? [bi.ua, bi.fa, bi.hd] : [bi.uaL, bi.faL, bi.hdL, bi.uaR, bi.faR, bi.hdR]), legSet = new Set(view === 'side' ? [bi.th, bi.sn, bi.f] : []);
    const body = [], arms = [], legs = [];
    for (let t = 0; t < tri.length; t += 3) {
      const vs = [tri[t], tri[t + 1], tri[t + 2]];
      const am = vs.every((i) => limb(i, armSet) > 0.5), lg = vs.every((i) => limb(i, legSet) > 0.5);
      (am ? arms : body).push(...vs);
      if (lg) legs.push(...vs);
    }
    return { pr, J, view, build, Hb, bones, bi, nV, pos: new Float32Array(pos), uv: new Float32Array(uv), tri: new Uint16Array(tri), body: new Uint16Array(body), arms: new Uint16Array(arms), legs: new Uint16Array(legs), wIdx, wVal, gl: null };
  }

  // ---- posing the bones (matrices in the picture's pixels)
  function bonesFor(rg, P, dir, far, J) {
    const { Hb, bi, view } = rg;
    J = J || rg.J;
    const M = new Array(rg.bones.length).fill(I);
    const B = rg.pr.box.B;
    if (view === 'side') {
      const legPose = (L) => { const th = about(Rm(-L.th), J.hip); const kn = ap(th, J.kn); const sn = mul(Tm(kn[0] - J.kn[0], kn[1] - J.kn[1]), about(Rm(-L.th + L.bend), J.kn)); return { th, sn, ft: ap(sn, J.ft) }; };
      const near = legPose(P.legs[0]), farL = legPose(P.legs[1]);
      let dy;
      if (P.sit) dy = (B - J.hip[1]) - 0.33 * Hb;
      else dy = J.ft[1] - Math.max(near.ft[1], farL.ft[1]);
      const root = Tm(0, dy - P.lift * Hb);
      const leg = far ? farL : near;
      M[bi.root] = root;
      M[bi.th] = mul(root, leg.th); M[bi.sn] = mul(root, leg.sn);
      const torso = mul(root, about(mul(Rm(P.lean), along(0, 1, 1 + P.breath)), J.hip));
      M[bi.torso] = torso;
      const nk = ap(torso, J.neck);
      M[bi.head] = mul(Tm(nk[0] - J.neck[0], nk[1] - J.neck[1]), about(Rm(P.lean * 0.7 - P.head), J.neck));
      const A = P.arms[far ? 1 : 0];
      let a1 = A.sw + P.lean, a2 = a1 + A.bend;
      if (P.wave != null && !far) { a1 = 2.67; a2 = 2.98 + P.wave; }
      if (P.sit) { a1 = 0.5; a2 = 1.1; }
      const sh = ap(torso, J.sh);
      const ua = mul(Tm(sh[0] - J.sh[0], sh[1] - J.sh[1]), about(Rm(-a1), J.sh));
      const el = ap(ua, J.el);
      M[bi.ua] = ua; M[bi.fa] = mul(Tm(el[0] - J.el[0], el[1] - J.el[1]), about(Rm(-a2), J.el));
      M[bi.hd] = M[bi.fa]; M[bi.f] = M[bi.sn];
      return M;
    }
    // front and back
    const up = dir === 'up';
    const legPose = (L, s) => {
      const hip = J['hip' + s], kn = J['kn' + s], ft = J['ft' + s];
      if (P.sit) {
        const sg = s === 'L' ? 1 : -1;
        const th = about(mul(Rm(sg * 0.55), along(...unit(hip, kn), 0.8)), hip);
        const k2 = ap(th, kn);
        const sn = mul(Tm(k2[0] - kn[0], k2[1] - kn[1]), about(Rm(sg * -0.25), kn));
        return { th, sn, len: 0, rest: 0 };
      }
      const uT = unit(hip, kn), uS = unit(kn, ft);
      const sT = Math.max(0.2, Math.cos(L.th)), sS = Math.max(0.2, Math.cos(L.th - L.bend));
      const th = about(along(uT[0], uT[1], sT), hip);
      const k2 = ap(th, kn);
      const sn = mul(Tm(k2[0] - kn[0], k2[1] - kn[1]), about(along(uS[0], uS[1], sS), kn));
      return { th, sn, len: (kn[1] - hip[1]) * sT + (ft[1] - kn[1]) * sS, rest: ft[1] - hip[1] };
    };
    const lL = legPose(P.legs[0], 'L'), lR = legPose(P.legs[1], 'R');
    let dy;
    if (P.sit) dy = (B - J.pelvis[1]) - 0.33 * Hb;
    else dy = Math.max(lL.rest, lR.rest) - Math.max(lL.len, lR.len);
    const root = Tm(P.swayX * Hb, dy - P.lift * Hb);
    M[bi.root] = root;
    M[bi.thL] = mul(root, lL.th); M[bi.snL] = mul(root, lL.sn);
    M[bi.thR] = mul(root, lR.th); M[bi.snR] = mul(root, lR.sn);
    const tLen = Math.max(1, J.pelvis[1] - J.neck[1]);
    const tilt = Math.atan2(-1.4 * P.swayX * Hb, tLen);
    const torso = mul(root, about(mul(Rm(tilt), along(0, 1, Math.cos(P.lean * 0.6) * (1 + P.breath))), J.pelvis));
    M[bi.torso] = torso;
    const nk = ap(torso, J.neck);
    M[bi.head] = mul(Tm(nk[0] - J.neck[0], nk[1] - J.neck[1] - P.head * Hb * 0.012), about(mul(Rm(-tilt * 0.5), along(0, 1, 1 - Math.abs(P.head) * 0.12)), J.neck));
    const arm = (A, s) => {
      const sh = J['sh' + s], el = J['el' + s], ha = J['ha' + s], sg = s === 'L' ? 1 : -1;
      const sw = ap(torso, sh), base = Tm(sw[0] - sh[0], sw[1] - sh[1]);
      const waveSide = up ? 'R' : 'L';
      let ua, fa;
      if (P.wave != null && s === waveSide) {
        ua = mul(base, about(Rm(sg * 2.3), sh));
        const e2 = ap(ua, el);
        fa = mul(Tm(e2[0] - el[0], e2[1] - el[1]), about(Rm(sg * (2.8 + P.wave)), el));
      } else if (P.sit) {
        ua = mul(base, about(Rm(sg * 0.35), sh));
        const e2 = ap(ua, el);
        fa = mul(Tm(e2[0] - el[0], e2[1] - el[1]), about(Rm(sg * 0.9), el));
      } else {
        const fs = Math.max(0.3, Math.cos(A.sw * 0.85)), out = sg * 0.06 * Math.abs(Math.sin(A.sw));
        const uU = unit(sh, el), uF = unit(el, ha);
        // a picture drawn in an A-pose (arms held out) walks with its arms brought down to its sides
        const restOut = Math.atan2(Math.abs(el[0] - sh[0]), Math.max(1, el[1] - sh[1]));
        const drop = restOut > 0.25 ? -sg * (restOut - 0.1) : 0;
        ua = mul(base, about(mul(Rm(out + drop), along(uU[0], uU[1], fs)), sh));
        const e2 = ap(ua, el);
        fa = mul(Tm(e2[0] - el[0], e2[1] - el[1]), about(mul(Rm(out * 1.5 + drop), along(uF[0], uF[1], fs * Math.max(0.4, Math.cos(A.bend * 0.8)))), el));
      }
      M[bi['ua' + s]] = ua; M[bi['fa' + s]] = fa;
    };
    arm(P.arms[0], 'L'); arm(P.arms[1], 'R');
    M[bi.hdL] = M[bi.faL]; M[bi.hdR] = M[bi.faR]; M[bi.fL] = M[bi.snL]; M[bi.fR] = M[bi.snR];
    return M;
  }

  // ---- reshaping: every bone's part of the picture is stretched along and across its bone, the body is widened or
  // narrowed by height (chest, waist, hips, neck), the head grows from the neck and its hair from the head's middle;
  // then everything is moved so the feet stay on the ground. Kept per rig until the proportions change.
  const lerp = (a, b, t) => a + (b - a) * Math.min(1, Math.max(0, t));
  const Sc = (k) => [k, 0, 0, k, 0, 0];
  const scaleAx = (u, al, ac) => { const vx = -u[1], vy = u[0]; return [al * u[0] * u[0] + ac * vx * vx, al * u[0] * u[1] + ac * vx * vy, al * u[0] * u[1] + ac * vx * vy, al * u[1] * u[1] + ac * vy * vy, 0, 0]; };
  function shapeRig(rg, sh) {
    const key = JSON.stringify(sh);
    if (rg.shapeKey === key) return rg.shaped;
    const { J, view, bi, nV, pos, wIdx } = rg, B = rg.pr.box.B, side = view === 'side';
    const thick = 0.8 + 0.4 * sh.musc, chestK = sh.chest * (1 + (sh.musc - 0.5) * 0.2);
    const P = side ? J.hip : J.pelvis;
    const yN = J.neck[1], yP = P[1], yS = side ? J.sh[1] : (J.shL[1] + J.shR[1]) / 2, yW = (yS + yP) / 2;
    const cxAt = (y) => lerp(J.neck[0], P[0], (y - yN) / Math.max(1, yP - yN));
    const yS2 = yP + (yS - yP) * sh.torso;
    const vy = (y) => (y >= yP ? y : y >= yS ? yP + (y - yP) * sh.torso : yS2 + (y - yS) * sh.neckLen);
    const wAt = (y) => (y >= yP ? sh.hips : y >= yW ? lerp(sh.waist, sh.hips, (y - yW) / Math.max(1, yP - yW)) : y >= yS ? lerp(chestK, sh.waist, (y - yS) / Math.max(1, yW - yS)) : lerp(sh.neckW, chestK, (y - yN) / Math.max(1, yS - yN)));
    const body = (p) => { const c = cxAt(p[1]); return [c + (p[0] - c) * wAt(p[1]), vy(p[1])]; };
    const neck2 = body(J.neck), hc = J.head, R = Math.max(1, Math.hypot(hc[0] - J.neck[0], hc[1] - J.neck[1]));
    const headFn = (p) => {
      const dx = p[0] - hc[0], dy = p[1] - hc[1], d = Math.hypot(dx, dy);
      const top = p[1] <= hc[1] ? 1 : 1 - sstep(hc[1], J.neck[1], p[1]);
      const f = 1 + (sh.hair - 1) * sstep(R * 0.55, R * 1.05, d) * top;
      return [neck2[0] + (hc[0] + dx * f - J.neck[0]) * sh.head, neck2[1] + (hc[1] + dy * f - J.neck[1]) * sh.head];
    };
    const fn = new Array(rg.bones.length).fill(body);
    fn[bi.head] = headFn;
    const J2 = { neck: neck2, head: headFn(J.head) };
    const affine = (M) => (p) => ap(M, p);
    const armChain = (s, ua, fa, hd) => {
      const s0 = J['sh' + s], e0 = J['el' + s], h0 = J['ha' + s], s1 = body(s0);
      const e1 = [s1[0] + (e0[0] - s0[0]) * sh.upperArm, s1[1] + (e0[1] - s0[1]) * sh.upperArm];
      const h1 = [e1[0] + (h0[0] - e0[0]) * sh.lowerArm, e1[1] + (h0[1] - e0[1]) * sh.lowerArm];
      fn[ua] = affine(mul(Tm(s1[0] - s0[0], s1[1] - s0[1]), about(scaleAx(unit(s0, e0), sh.upperArm, thick), s0)));
      fn[fa] = affine(mul(Tm(e1[0] - e0[0], e1[1] - e0[1]), about(scaleAx(unit(e0, h0), sh.lowerArm, thick), e0)));
      fn[hd] = affine(mul(Tm(h1[0] - h0[0], h1[1] - h0[1]), about(Sc(sh.hands), h0)));
      J2['sh' + s] = s1; J2['el' + s] = e1; J2['ha' + s] = h1;
    };
    const legChain = (hipN, knN, ftN, th, sn, f) => {
      const h0 = J[hipN], k0 = J[knN], f0 = J[ftN];
      const h1 = side ? h0.slice() : [P[0] + (h0[0] - P[0]) * sh.hips, h0[1]];
      const k1 = [h1[0] + (k0[0] - h0[0]) * sh.upperLeg, h1[1] + (k0[1] - h0[1]) * sh.upperLeg];
      const f1 = [k1[0] + (f0[0] - k0[0]) * sh.lowerLeg, k1[1] + (f0[1] - k0[1]) * sh.lowerLeg];
      fn[th] = affine(mul(Tm(h1[0] - h0[0], h1[1] - h0[1]), about(scaleAx(unit(h0, k0), sh.upperLeg, thick), h0)));
      fn[sn] = affine(mul(Tm(k1[0] - k0[0], k1[1] - k0[1]), about(scaleAx(unit(k0, f0), sh.lowerLeg, thick), k0)));
      fn[f] = affine(mul(Tm(f1[0] - f0[0], f1[1] - f0[1]), about(Sc(sh.feet), [f0[0], B])));
      J2[hipN] = h1; J2[knN] = k1; J2[ftN] = f1;
      return f1[1] - f0[1];
    };
    let drop;
    if (side) {
      armChain('', bi.ua, bi.fa, bi.hd);
      drop = legChain('hip', 'kn', 'ft', bi.th, bi.sn, bi.f);
    } else {
      armChain('L', bi.uaL, bi.faL, bi.hdL); armChain('R', bi.uaR, bi.faR, bi.hdR);
      J2.pelvis = P.slice();
      drop = Math.max(legChain('hipL', 'knL', 'ftL', bi.thL, bi.snL, bi.fL), legChain('hipR', 'knR', 'ftR', bi.thR, bi.snR, bi.fR));
    }
    const out = new Float32Array(nV * 6);
    for (let i = 0; i < nV; i++) {
      const p = [pos[i * 2], pos[i * 2 + 1]];
      for (let k = 0; k < 3; k++) { const q = fn[wIdx[i * 3 + k]](p); out[(i * 3 + k) * 2] = q[0]; out[(i * 3 + k) * 2 + 1] = q[1] - drop; }
    }
    for (const n of Object.keys(J2)) J2[n] = [J2[n][0], J2[n][1] - drop];
    rg.shapeKey = key; rg.shaped = { pos: out, J: J2 };
    return rg.shaped;
  }

  // ---- drawing with WebGL
  const glc = document.createElement('canvas');
  const gl = glc.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true }) || null;
  let prog = null, aPos, aUV, uRes, uShade, posBuf, uvBuf, idxBuf;
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec2 aPos; attribute vec2 aUV; uniform vec2 uRes; varying vec2 vUV; void main(){ vUV = aUV; gl_Position = vec4(aPos.x / uRes.x * 2.0 - 1.0, 1.0 - aPos.y / uRes.y * 2.0, 0.0, 1.0); }'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 vUV; uniform sampler2D uTex; uniform float uShade; void main(){ vec4 c = texture2D(uTex, vUV); gl_FragColor = vec4(c.rgb * uShade, c.a); }'));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) prog = null;
    if (prog) {
      gl.useProgram(prog);
      aPos = gl.getAttribLocation(prog, 'aPos'); aUV = gl.getAttribLocation(prog, 'aUV');
      uRes = gl.getUniformLocation(prog, 'uRes'); uShade = gl.getUniformLocation(prog, 'uShade');
      posBuf = gl.createBuffer(); uvBuf = gl.createBuffer(); idxBuf = gl.createBuffer();
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    }
  }
  const texs = new Map(); // processed canvas -> {big, small}
  function texture(pr, small) {
    let t = texs.get(pr);
    if (!t) {
      const mk = (src) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
      // a small copy for the game-size pictures, so they come out smooth
      const k = Math.min(1, 300 / Math.max(1, pr.box.B - pr.box.T));
      const sc = document.createElement('canvas'); sc.width = Math.max(1, Math.round(pr.W * k)); sc.height = Math.max(1, Math.round(pr.H * k));
      const sg = sc.getContext('2d'); sg.imageSmoothingQuality = 'high'; sg.drawImage(pr.cv, 0, 0, sc.width, sc.height);
      t = { big: mk(pr.cv), small: mk(sc) };
      if (texs.size > 30) { for (const v of texs.values()) { gl.deleteTexture(v.big); gl.deleteTexture(v.small); } texs.clear(); }
      texs.set(pr, t);
    }
    return small ? t.small : t.big;
  }
  const skinned = (rg, M, place, SP) => {
    const out = new Float32Array(rg.nV * 2);
    for (let i = 0; i < rg.nV; i++) {
      let sx = 0, sy = 0;
      for (let k = 0; k < 3; k++) { const w = rg.wVal[i * 3 + k]; if (!w) continue; const m = M[rg.wIdx[i * 3 + k]], x = SP[(i * 3 + k) * 2], y = SP[(i * 3 + k) * 2 + 1]; sx += w * (m[0] * x + m[2] * y + m[4]); sy += w * (m[1] * x + m[3] * y + m[5]); }
      out[i * 2] = place.cx + (sx - place.mx) * place.k * place.mir; out[i * 2 + 1] = place.gy + (sy - place.by) * place.k;
    }
    return out;
  };
  // Draws a rig into a 2D canvas (already holding the ground), w x h, with the figure's height Ht and feet at gy.
  function drawRig(g, w, h, rg, P, dir, Ht, gy, still, sh) {
    if (!gl || !prog) return false;
    if (glc.width < w || glc.height < h) { glc.width = Math.max(glc.width, w); glc.height = Math.max(glc.height, h); }
    const sd = shapeRig(rg, sh || shapeOf('')), J = sd.J, box = rg.pr.box;
    const mx = rg.view === 'side' ? J.hip[0] : (J.ftL[0] + J.ftR[0]) / 2;
    const k = Ht / rg.Hb;
    const mir = dir === 'left' ? -1 : 1;
    const place = { cx: w / 2, gy, k, mir, mx, by: box.B };
    gl.viewport(0, 0, w, h);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog); gl.uniform2f(uRes, w, h);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture(rg.pr, Ht < 160));
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf); gl.bufferData(gl.ARRAY_BUFFER, rg.uv, gl.STATIC_DRAW); gl.enableVertexAttribArray(aUV); gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 0, 0);
    const pass = (M, idx, shadeK) => {
      if (!idx.length) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf); gl.bufferData(gl.ARRAY_BUFFER, skinned(rg, M, place, sd.pos), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.DYNAMIC_DRAW);
      gl.uniform1f(uShade, shadeK); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    };
    if (still) pass(new Array(rg.bones.length).fill(I), rg.tri, 1);
    else if (rg.view === 'side') {
      const far = bonesFor(rg, P, dir, true, J);
      pass(far, rg.arms, 0.72); pass(far, rg.legs, 0.72);
      const near = bonesFor(rg, P, dir, false, J);
      pass(near, rg.body, 1); pass(near, rg.arms, 1);
    } else { const M = bonesFor(rg, P, dir, false, J); pass(M, rg.body, 1); pass(M, rg.arms, 1); }
    gl.disable(gl.SCISSOR_TEST);
    g.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
    return true;
  }

  // ---------------------------------------------------------------------------------------------- one picture of the trainer
  const dirAt = (t) => (ui.facing !== 'spin' ? ui.facing : ['down', 'right', 'up', 'left'][Math.floor(t / 2.2) % 4]);
  const moveKey = () => (ui.move === 'stand' ? 'idle' : ui.move);
  // Draws the trainer into canvas cv (its pixel size) at phase p and time t; answers what was drawn.
  function drawTrainer(cv, p, t, opts) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height;
    const dir = opts.dir || dirAt(t), id = ui.who, c = info(id), dl = dialsOf(id);
    const gy = H * opts.ground;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
    ground(g, W, H, gy, opts.big);
    const P = pose(dl, moveKey(), p, t);
    const b = BUILD[c.build] || BUILD.adult;
    const sh = shapeOf(id);
    const Ht = H * opts.scale * b.H * sh.height;
    shadow(g, W / 2, gy, H * opts.scale);
    if (P.sit) mount(g, W / 2, gy, Ht, dir === 'left' || dir === 'right', dir === 'up', P.lift, dir === 'left');
    const view = VIEW_OF[dir];
    const rg = gl && prog ? rigFor(id, view) : null;
    if (rg && drawRig(g, W, H, rg, P, dir, Ht, gy, false, sh)) return { kind: 'pic', view };
    const o = g;
    standIn(o, W, H, c, P, dir, { scale: opts.scale, ground: opts.ground, outline: opts.outline }, sh);
    return { kind: picsOf(id)[view] ? 'wait' : 'stand', view };
  }

  // ---------------------------------------------------------------------------------------------- the big picture, and fixing joints
  const big = $('waBig'), stage = $('waStage');
  let dpr = 1;
  function sizeBig() {
    const r = stage.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(100, Math.round(r.width * dpr)), h = Math.max(100, Math.round(r.height * dpr));
    if (big.width !== w || big.height !== h) { big.width = w; big.height = h; }
  }
  // where the moving trainer sticks: right under whatever stays at the top (the header, and the title bar or the row
  // of tools when those stay put), measured, since their heights change with the screen
  function setTop() {
    const hd = document.querySelector('.hd'), bar = document.querySelector('.mgr-bar'), rail = document.querySelector('.mgr-rail');
    let top = hd ? Math.max(0, hd.getBoundingClientRect().bottom + (getComputedStyle(hd).position === 'fixed' || getComputedStyle(hd).position === 'sticky' ? 0 : -hd.getBoundingClientRect().bottom)) : 0;
    if (bar && getComputedStyle(bar).position === 'sticky') top += bar.getBoundingClientRect().height;
    else if (rail && getComputedStyle(rail).flexDirection === 'row' && getComputedStyle(rail).position === 'fixed') top += rail.getBoundingClientRect().height;
    root.style.setProperty('--wa-top', Math.round(top + 6) + 'px');
  }
  window.addEventListener('resize', setTop);
  window.addEventListener('orientationchange', () => setTimeout(setTop, 300));
  setTop();
  new ResizeObserver(() => { sizeBig(); if (!ui.playing || ui.editing) frame(performance.now()); }).observe(stage);
  sizeBig();

  // where the still picture sits while joints are fixed: the whole figure, fitted to the stage
  function editPlace(rg) {
    const box = rg.pr.box, W = big.width, H = big.height;
    const bar = $('waEdit'), barH = bar.hidden ? 0 : (bar.getBoundingClientRect().height + 16) * dpr, room = Math.max(H * 0.4, H - barH - 24 * dpr);
    const k = Math.min((room * 0.92) / Math.max(1, box.B - box.T), (W * 0.9) / Math.max(1, box.R - box.L));
    return { k, cx: W / 2, cy: 12 * dpr + room / 2, mx: (box.L + box.R) / 2, my: (box.T + box.B) / 2 };
  }
  const editView = () => VIEW_OF[ui.facing === 'spin' ? 'down' : ui.facing];
  function drawEditing() {
    const g = big.getContext('2d'), W = big.width, H = big.height;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#22304f'; g.fillRect(0, 0, W, H);
    const view = editView(), rg = rigFor(ui.who, view);
    if (!rg) { g.fillStyle = '#c9d2e8'; g.font = `600 ${14 * dpr}px system-ui`; g.textAlign = 'center'; g.fillText('Loading The Picture…', W / 2, H / 2); return; }
    const pl = editPlace(rg), pic = picsOf(ui.who)[view], flip = turnsLeft(view, pic);
    // the picture as uploaded (turned back if it faces left)
    g.save(); g.translate(pl.cx, pl.cy); g.scale(pl.k * (flip ? -1 : 1), pl.k); g.translate(-pl.mx, -pl.my); g.drawImage(rg.pr.cv, 0, 0); g.restore();
    const pts = jointScreen(rg, pl, pic, view);
    // the bones as lines, then the dots
    const chains = view === 'side' ? [['head', 'neck', 'sh', 'el', 'ha'], ['neck', 'hip', 'kn', 'ft']] : [['head', 'neck', 'pelvis'], ['shL', 'neck', 'shR'], ['shL', 'elL', 'haL'], ['shR', 'elR', 'haR'], ['hipL', 'pelvis', 'hipR'], ['hipL', 'knL', 'ftL'], ['hipR', 'knR', 'ftR']];
    g.lineWidth = 3 * dpr; g.strokeStyle = 'rgba(255,209,102,.85)'; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const ch of chains) { g.beginPath(); ch.forEach((n, i) => (i ? g.lineTo(...pts[n]) : g.moveTo(...pts[n]))); g.stroke(); }
    for (const [n, p] of Object.entries(pts)) {
      const on = n === drag.name;
      g.fillStyle = on ? '#ffd166' : '#2a4f96'; g.strokeStyle = '#ffffff'; g.lineWidth = 2.5 * dpr;
      g.beginPath(); g.arc(p[0], p[1], (on ? 11 : 8) * dpr, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
  function jointScreen(rg, pl, pic, view) {
    const flip = turnsLeft(view, pic), out = {};
    for (const n of view === 'side' ? SIDE_J : FRONT_J) {
      const j = pic.joints[n];
      const px = j[0] * rg.pr.W, py = j[1] * rg.pr.H; // in the uploaded picture
      const proc = flip ? rg.pr.W - px : px;       // in the turned picture
      out[n] = [pl.cx + (proc - pl.mx) * pl.k * (flip ? -1 : 1), pl.cy + (py - pl.my) * pl.k];
    }
    return out;
  }
  const drag = { name: null, id: null };
  function pointerAt(e) { const r = big.getBoundingClientRect(); return [(e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr]; }
  big.addEventListener('pointerdown', (e) => {
    if (!ui.editing) return;
    const view = editView(), rg = rigFor(ui.who, view); if (!rg) return;
    const pic = picsOf(ui.who)[view], pts = jointScreen(rg, editPlace(rg), pic, view), at = pointerAt(e);
    let best = null, bd = 34 * dpr;
    for (const [n, p] of Object.entries(pts)) { const d = Math.hypot(p[0] - at[0], p[1] - at[1]); if (d < bd) { bd = d; best = n; } }
    if (!best) return;
    drag.name = best; drag.id = e.pointerId; big.setPointerCapture(e.pointerId);
    $('waEditWho').textContent = 'Moving: ' + JOINT_NAMES[best];
    e.preventDefault(); drawEditing();
  });
  big.addEventListener('pointermove', (e) => {
    if (!ui.editing || drag.id !== e.pointerId || !drag.name) return;
    const view = editView(), rg = rigFor(ui.who, view); if (!rg) return;
    const pic = picsOf(ui.who)[view], pl = editPlace(rg), at = pointerAt(e), flip = turnsLeft(view, pic);
    let proc = (at[0] - pl.cx) / (pl.k * (flip ? -1 : 1)) + pl.mx; const py = (at[1] - pl.cy) / pl.k + pl.my;
    const px = flip ? rg.pr.W - proc : proc;
    pic.joints[drag.name] = [+Math.min(1.2, Math.max(-0.2, px / rg.pr.W)).toFixed(4), +Math.min(1.2, Math.max(-0.2, py / rg.pr.H)).toFixed(4)];
    e.preventDefault(); drawEditing();
  });
  const endDrag = (e) => { if (drag.id !== e.pointerId) return; drag.id = null; if (drag.name) { save(); drawStrip(); } drag.name = null; drawEditing(); };
  big.addEventListener('pointerup', endDrag); big.addEventListener('pointercancel', endDrag);

  function setEditing(on) {
    ui.editing = on;
    stage.classList.toggle('editing', on);
    $('waEdit').hidden = !on;
    $('waEditWho').textContent = 'Drag A Dot To Its Joint';
    if (on) { const v = editView(); if (v === 'side' && ui.facing !== 'left') ui.facing = 'right'; }
    renderPicTools(); syncSegs(); frame(performance.now());
  }
  $('waDone').addEventListener('click', () => setEditing(false));
  $('waAuto').addEventListener('click', () => {
    const view = editView(), pic = picsOf(ui.who)[view]; if (!pic) return;
    const pr = processed(pic, view); if (!pr) return;
    const j = findJoints(pr, view, info(ui.who).build);
    if (turnsLeft(view, pic)) for (const k of Object.keys(j)) j[k][0] = +(1 - j[k][0]).toFixed(4);
    pic.joints = j; save(); drawEditing(); drawStrip();
  });

  // ---------------------------------------------------------------------------------------------- the game's own sheet, beside
  const nowFig = $('waNowFig'), nowCv = $('waNow');
  const sheets = new Map();
  function sheet(key) {
    let s = sheets.get(key);
    if (!s) { s = { img: new Image(), ok: false }; s.img.onload = () => { s.ok = true; }; s.img.onerror = () => { s.bad = true; }; s.img.src = `/admin/wild-access/animations/sheet/${key}.png`; sheets.set(key, s); }
    return s;
  }
  function drawNow(p, t, dir) {
    const known = CAST[ui.who] || TOWN.some((x) => x[0] === ui.who);
    if (!known) { nowFig.hidden = true; return; }
    const run = ui.move === 'run' && RUN_SHEETS.has(ui.who);
    const s = sheet(run ? ui.who + '_run' : ui.who);
    const s0 = run && s.bad ? sheet(ui.who) : s;
    nowFig.hidden = !s0.ok;
    if (!s0.ok) return;
    const row = { down: 0, up: 1, left: 2, right: 3 }[dir] || 0;
    let f = 0;
    if (ui.move === 'walk' || ui.move === 'run') f = SHEET[Math.floor(p * 8) % 8];
    else if (ui.move === 'wave') f = 4;
    else if (ui.move === 'ride') f = 11;
    else f = t % 3.1 < 0.14 ? 3 : 0;
    const g = nowCv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 64, 80);
    ground(g, 64, 80, 80 * 0.93, false);
    g.drawImage(s0.img, f * 64, row * 80, 64, 80, 0, 0, 64, 80);
  }

  // ---------------------------------------------------------------------------------------------- the strip of frames
  const strip = $('waStrip'), stripCv = [];
  for (let i = 0; i < 8; i++) {
    const f = document.createElement('figure'), cv = document.createElement('canvas'), cap = document.createElement('figcaption');
    cv.width = 96; cv.height = 120; f.append(cv, cap); strip.appendChild(f); stripCv.push({ cv, cap });
  }
  let stripDir = null;
  function drawStrip() {
    const dir = dirAt(performance.now() / 1000); stripDir = dir;
    const walking = ui.move === 'walk' || ui.move === 'run';
    stripCv.forEach((s, i) => { drawTrainer(s.cv, i / 8, i * 0.4, { scale: 0.72, ground: 0.93, outline: 1.4, big: false, dir }); s.cap.textContent = walking ? `Frame ${SHEET[i]}` : `${i + 1}`; });
    $('waStripH').textContent = walking ? (ui.move === 'run' ? 'The 8 Running Frames' : 'The 8 Stride Frames') : 'Eight Moments Of This Move';
  }

  // ---------------------------------------------------------------------------------------------- the loop
  const g1 = $('waG1'), g2 = $('waG2'), tag = $('waTag');
  let t0 = performance.now();
  function frame(now) {
    if (ui.editing) { drawEditing(); tag.textContent = 'Fixing The Joints'; return; }
    const t = (now - t0) / 1000, dl = dialsOf(ui.who);
    const cyc = (1.6 - (dl.speed / 100) * 1.0) * (ui.move === 'run' ? 0.6 : ui.move === 'ride' ? 0.7 : 1);
    const p = (t / cyc) % 1, dir = dirAt(t);
    const what = drawTrainer(big, p, t, { scale: 0.7, ground: 0.9, outline: 3 * dpr, big: true, dir });
    drawTrainer(g1, p, t, { scale: 0.72, ground: 0.93, outline: 1, big: false, dir });
    drawTrainer(g2, p, t, { scale: 0.72, ground: 0.93, outline: 1, big: false, dir });
    drawNow(p, t, dir);
    const vName = { front: 'Front', back: 'Back', side: 'Side', quarter: 'Three-Quarter' }[what.view];
    tag.textContent = what.kind === 'pic' ? `${vName} Picture` : what.kind === 'wait' ? 'Loading The Picture…' : `Stand-In · No ${vName} Picture`;
    if (dir !== stripDir) drawStrip();
  }
  function loop(now) { if (ui.playing && !ui.editing) frame(now); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);

  // ---------------------------------------------------------------------------------------------- controls
  function seg(boxId, items, get, set) {
    const box = $(boxId); box.innerHTML = '';
    for (const [v, label] of items) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.v = String(v);
      b.addEventListener('click', () => { set(v); syncSegs(); });
      box.appendChild(b);
    }
    box._get = get;
  }
  function syncSegs() {
    for (const id of ['waMove', 'waFacing', 'waGround', 'waDirs', 'waStart']) {
      const box = $(id); if (!box._get) continue;
      const cur = String(box._get());
      box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === cur ? 'true' : 'false'));
    }
  }
  seg('waMove', [['walk', 'Walk'], ['run', 'Run'], ['stand', 'Stand'], ['wave', 'Wave'], ['ride', 'Ride']], () => ui.move, (v) => { ui.move = v; drawStrip(); if (!ui.playing) frame(performance.now()); });
  seg('waFacing', [['down', 'Down'], ['up', 'Up'], ['left', 'Left'], ['right', 'Right'], ['corner', 'Three-Quarter'], ['spin', 'Turn Round']], () => ui.facing, (v) => { ui.facing = v; drawStrip(); renderPics(); if (ui.editing) setEditing(!!picsOf(ui.who)[editView()]); else frame(performance.now()); });
  seg('waGround', [['map', 'Map'], ['plain', 'Plain']], () => ui.ground, (v) => { ui.ground = v; drawStrip(); });
  seg('waDirs', [[4, '4 Directions'], [8, '8 Directions']], () => S.dirs, (v) => { S.dirs = v; save(); prompt(); });
  seg('waStart', [['ash', 'Ash Trial First'], ['all', 'Whole Cast At Once']], () => S.start, (v) => { S.start = v; save(); prompt(); });

  // the trainer list
  function fillWho() {
    const sel = $('waWho'); sel.innerHTML = '';
    const group = (label, list) => { const og = document.createElement('optgroup'); og.label = label; for (const [id, name] of list) { const o = document.createElement('option'); o.value = id; o.textContent = name; og.appendChild(o); } sel.appendChild(og); };
    group('The Story\'s Trainers', Object.entries(CAST).map(([id, c]) => [id, c.name]));
    group('Townspeople', TOWN.map((t) => [t[0], t[1]]));
    if (S.added.length) group('Added Here', S.added.map((a) => [a.id, a.name]));
    sel.value = ui.who;
  }
  $('waWho').addEventListener('change', (e) => pickWho(e.target.value));
  function pickWho(id) {
    ui.who = id; try { localStorage.setItem('wa-who', id); } catch (e) { /* private */ }
    if (ui.editing) setEditing(false);
    if (!sheetState.busy) { sheetState.items = null; $('waSheet').hidden = true; $('waSheet').innerHTML = ''; }
    refresh();
  }
  $('waAdd').addEventListener('click', () => { $('waAddBox').hidden = false; $('waAdd').hidden = true; $('waAddName').focus(); });
  $('waAddNo').addEventListener('click', () => { $('waAddBox').hidden = true; $('waAdd').hidden = false; });
  $('waAddGo').addEventListener('click', () => {
    const name = $('waAddName').value.trim().slice(0, 40);
    if (!name) { $('waAddName').focus(); return; }
    const id = 'own-' + Date.now().toString(36);
    S.added.push({ id, name, build: $('waAddBuild').value });
    $('waAddName').value = ''; $('waAddBox').hidden = true; $('waAdd').hidden = false;
    fillWho(); pickWho(id); save();
  });
  $('waDel').addEventListener('click', () => {
    const own = S.added.find((a) => a.id === ui.who); if (!own) return;
    S.added = S.added.filter((a) => a.id !== ui.who); delete S.chars[ui.who];
    fillWho(); pickWho('ash'); save();
  });

  // walk styles and dials
  for (const [k, s] of Object.entries(STYLES)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wa-style'; b.dataset.k = k;
    b.innerHTML = `<b>${s.label}</b><span>${s.hint}</span>`;
    b.addEventListener('click', () => { entry(ui.who).dials = { ...s.v }; changedDials(); });
    $('waStyles').appendChild(b);
  }
  for (const d of DIALS) {
    const el = document.createElement('div'); el.className = 'wa-dial';
    el.innerHTML = `<div class="wa-dial-top"><label for="waD_${d.k}">${d.label}</label><em id="waV_${d.k}"></em></div><input type="range" id="waD_${d.k}" min="${d.min}" max="${d.max}" step="1"><div class="wa-dial-ends"><span>${d.lo}</span><span>${d.hi}</span></div>`;
    el.querySelector('input').addEventListener('input', (e) => { entry(ui.who).dials = { ...dialsOf(ui.who), [d.k]: +e.target.value }; changedDials(true); });
    $(d.g === 'A' ? 'waDialsA' : 'waDialsB').appendChild(el);
  }
  function changedDials(fromSlider) { syncDials(fromSlider); renderChips(); prompt(); drawStrip(); save(); }
  function syncDials(fromSlider) {
    const dl = dialsOf(ui.who);
    for (const d of DIALS) {
      if (!fromSlider) $('waD_' + d.k).value = dl[d.k];
      const em = $('waV_' + d.k); em.textContent = dl[d.k] === d.def ? String(dl[d.k]) : `${dl[d.k]} (Normal ${d.def})`; em.className = dl[d.k] === d.def ? 'def' : '';
    }
    const st = styleOf(dl);
    document.querySelectorAll('#waStyles .wa-style').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === st ? 'true' : 'false'));
  }
  // the body's proportions
  for (const [k, s] of Object.entries(BODIES)) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wa-style'; b.dataset.k = k;
    b.innerHTML = `<b>${s.label}</b><span>${s.hint}</span>`;
    b.addEventListener('click', () => { entry(ui.who).shape = { ...s.v }; changedShape(); });
    $('waBodies').appendChild(b);
  }
  { let grp = '';
    for (const d of SHAPES) {
      if (d.g !== grp) { grp = d.g; const h = document.createElement('h3'); h.className = 'wa-h3'; h.textContent = grp; $('waShape').appendChild(h); }
      const el = document.createElement('div'); el.className = 'wa-dial';
      el.innerHTML = `<div class="wa-dial-top"><label for="waS_${d.k}">${d.label}</label><em id="waSV_${d.k}"></em></div><input type="range" id="waS_${d.k}" min="${d.min}" max="${d.max}" step="1"><div class="wa-dial-ends"><span>${d.lo}</span><span>${d.hi}</span></div>`;
      el.querySelector('input').addEventListener('input', (e) => { entry(ui.who).shape = { ...shapeVals(ui.who), [d.k]: +e.target.value }; changedShape(true); });
      $('waShape').appendChild(el);
    } }
  const pct = (d, v) => (d.plain ? String(v) : `${v}%`);
  function syncShape(fromSlider) {
    const sv = shapeVals(ui.who);
    for (const d of SHAPES) {
      if (!fromSlider) $('waS_' + d.k).value = sv[d.k];
      const em = $('waSV_' + d.k); em.textContent = sv[d.k] === d.def ? pct(d, sv[d.k]) : `${pct(d, sv[d.k])} (Normal ${pct(d, d.def)})`; em.className = sv[d.k] === d.def ? 'def' : '';
    }
    const bd = bodyOf(sv);
    document.querySelectorAll('#waBodies .wa-style').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === bd ? 'true' : 'false'));
  }
  function changedShape(fromSlider) { syncShape(fromSlider); renderChips(); prompt(); drawStrip(); save(); }
  $('waShapeReset').addEventListener('click', () => { entry(ui.who).shape = { ...SHAPE_DEF }; changedShape(); });
  $('waAll').addEventListener('click', () => { const v = dialsOf(ui.who); for (const id of allIds()) entry(id).dials = { ...v }; changedDials(); });
  $('waReset').addEventListener('click', () => { const c = entry(ui.who); c.dials = { ...DEF }; c.note = ''; $('waNote').value = ''; changedDials(); });
  $('waNote').addEventListener('input', (e) => { entry(ui.who).note = e.target.value.slice(0, 600); renderChips(); prompt(); save(); });

  // the new moves
  for (const [k, label] of EXTRAS) {
    const l = document.createElement('label'); l.className = 'wa-check';
    l.innerHTML = `<input type="checkbox" data-k="${k}"><span>${label}</span>`;
    l.querySelector('input').addEventListener('change', (e) => { S.extras = S.extras.filter((x) => x !== k); if (e.target.checked) S.extras.push(k); save(); prompt(); });
    $('waExtras').appendChild(l);
  }

  // the trainers changed so far, to hop between
  function renderChips() {
    const box = $('waChips'); box.innerHTML = '';
    let ids = allIds().filter((id) => changed(id) || id === ui.who);
    if (ids.length < 2) return;
    if (ids.length > 24) ids = [ui.who, ...ids.filter((id) => id !== ui.who).slice(0, 23)];
    for (const id of ids) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wa-chip'; b.textContent = info(id).name;
      b.setAttribute('aria-current', id === ui.who ? 'true' : 'false');
      b.addEventListener('click', () => { fillWho(); pickWho(id); });
      box.appendChild(b);
    }
  }

  // ---------------------------------------------------------------------------------------------- pictures
  let uploading = null;
  const curView = () => VIEW_OF[ui.facing === 'spin' ? 'down' : ui.facing];
  function renderPics() {
    const box = $('waPics'); box.innerHTML = '';
    const pics = picsOf(ui.who), cv = curView();
    for (const [v, label] of VIEWS) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'wa-pic';
      b.setAttribute('aria-pressed', v === cv ? 'true' : 'false');
      const pic = pics[v];
      const art = document.createElement('span'); art.className = 'wa-pic-img';
      if (uploading === v) art.innerHTML = '<small>Uploading…</small>';
      else if (pic) { const im = document.createElement('img'); im.alt = ''; im.src = pic.url; if (turnsLeft(v, pic)) im.style.transform = 'scaleX(-1)'; art.appendChild(im); }
      else art.innerHTML = '<span aria-hidden="true">+</span>';
      const cap = document.createElement('span'); cap.textContent = pic ? label : `Upload ${label}`;
      b.append(art, cap);
      b.addEventListener('click', () => {
        if (!pic) { pickFile(v); return; }
        ui.facing = FACING_OF[v];
        if (ui.editing) setEditing(true);
        syncSegs(); renderPics(); renderPicTools(); drawStrip();
      });
      box.appendChild(b);
    }
    renderPicTools();
  }
  function renderPicTools() {
    const box = $('waPicTools'); box.innerHTML = '';
    const v = curView(), pic = picsOf(ui.who)[v], label = VIEWS.find((x) => x[0] === v)[1];
    const btn = (text, fn, ghost = true) => { const b = document.createElement('button'); b.type = 'button'; b.className = ghost ? 'btn ghost' : 'btn'; b.textContent = text; b.addEventListener('click', fn); return b; };
    const row = document.createElement('span'); row.className = 'wa-btns';
    if (!pic) { row.append(btn(`Upload ${label} Picture`, () => pickFile(v), false)); box.append(row); return; }
    row.append(btn(ui.editing ? 'Done Fixing Joints' : 'Fix The Joints', () => setEditing(!ui.editing), false), btn(`Change ${label} Picture`, () => pickFile(v)), btn('Remove Picture', () => { delete entry(ui.who).pics[v]; if (ui.editing) setEditing(false); save(); renderPics(); renderChips(); prompt(); drawStrip(); }));
    box.append(row);
    const cut = document.createElement('label'); cut.className = 'wa-check';
    cut.innerHTML = '<input type="checkbox"><span>Remove The Background</span>';
    const cb = cut.querySelector('input'); cb.checked = !!pic.cut;
    cb.addEventListener('change', () => { pic.cut = cb.checked; save(); renderPicTools(); drawStrip(); if (ui.editing) drawEditing(); });
    box.append(cut);
    if (pic.cut) {
      const d = document.createElement('div'); d.className = 'wa-dial';
      d.innerHTML = `<div class="wa-dial-top"><label for="waTol">How Much To Remove</label><em>${pic.tol}</em></div><input type="range" id="waTol" min="5" max="120" step="1" value="${pic.tol}"><div class="wa-dial-ends"><span>Less</span><span>More</span></div>`;
      const r = d.querySelector('input'), em = d.querySelector('em');
      r.addEventListener('input', () => { em.textContent = r.value; });
      r.addEventListener('change', () => { pic.tol = +r.value; save(); drawStrip(); if (ui.editing) drawEditing(); });
      box.append(d);
    }
    if (v === 'side' || v === 'quarter') {
      const f = document.createElement('div'); f.className = 'wa-row';
      f.innerHTML = '<span class="wa-lab">Picture Faces</span>';
      const s2 = document.createElement('div'); s2.className = 'wa-seg'; s2.style.flex = '1';
      for (const [fv, fl] of [['left', 'Left'], ['right', 'Right']]) {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = fl; b.setAttribute('aria-pressed', (pic.faces || 'right') === fv ? 'true' : 'false');
        b.addEventListener('click', () => { pic.faces = fv; save(); renderPics(); drawStrip(); if (ui.editing) drawEditing(); });
        s2.appendChild(b);
      }
      f.appendChild(s2); box.append(f);
    }
  }
  let fileView = 'front';
  function pickFile(v) { fileView = v; const f = $('waFile'); f.value = ''; f.click(); }
  $('waFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const err = $('waErr'); err.hidden = true;
    const v = fileView, who = ui.who;
    uploading = v; renderPics();
    try {
      const fd = new FormData(); fd.append('who', info(who).name); fd.append('view', v); fd.append('photo', file);
      const r = await fetch('/admin/wild-access/animations/picture', { method: 'POST', body: fd, credentials: 'same-origin' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.url) throw new Error(j.error || j.message || 'That picture didn\'t upload. Please try again.');
      const pic = { url: j.url, w: j.w, h: j.h, joints: {}, cut: false, tol: 40, faces: 'right' };
      // a picture on a plain background gets it cut away; one already on transparency doesn't need it
      await new Promise((res) => { const im = image(j.url).img; if (im.complete && im.naturalWidth) res(); else { im.addEventListener('load', res, { once: true }); im.addEventListener('error', res, { once: true }); } });
      const im = image(j.url);
      if (im.ok) pic.cut = !seeThrough(im.img);
      entry(who).pics[v] = pic;
      if (ui.who === who) ui.facing = FACING_OF[v];
      save();
    } catch (ex) { err.textContent = ex.message || 'That picture didn\'t upload. Please try again.'; err.hidden = false; }
    uploading = null;
    syncSegs(); renderPics(); renderChips(); prompt(); drawStrip();
  });


  // ---------------------------------------------------------------------------------------------- one sheet, all views
  // A sheet with the trainer drawn from the front, the side and the back next to each other (a turnaround). The page
  // finds each figure (the parts that differ from the background, row by row, big enough to be a figure: titles,
  // labels and ground lines are left out), cuts each one out with what it encloses, guesses which view it is (the
  // narrowest is the side; of the others, the one showing more face is the front) and which way the side faces, and
  // lets the admin change any of that before the pictures are uploaded.
  const sheetState = { items: null, busy: false };
  $('waSheetBtn').addEventListener('click', () => { const f = $('waSheetFile'); f.value = ''; f.click(); });
  function loadFile(file) {
    return new Promise((res, rej) => { const u = window.URL.createObjectURL(file), im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('That picture couldn\'t be read. Try a PNG, JPEG or WebP.')); im.src = u; });
  }
  $('waSheetFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const err = $('waErr'), box = $('waSheet'); err.hidden = true;
    box.hidden = false; box.innerHTML = '<p class="wa-lab">Finding The Views…</p>';
    try {
      const img = await loadFile(file);
      await new Promise((r) => setTimeout(r, 30));
      const items = splitSheet(img);
      if (!items.length) throw new Error('No trainer was found in that picture. A sheet on a plain background works best.');
      sheetState.items = items; renderSheet();
    } catch (ex) { box.hidden = true; box.innerHTML = ''; err.textContent = ex.message; err.hidden = false; }
  });
  // skin: warm, light and not too strongly coloured (so orange, red or brown hair doesn't count)
  const isSkin = (r, g, b) => r > g && g > b && r - b > 20 && r - g > 8 && b > r * 0.35 && g > r * 0.55 && g < r * 0.92 && r + g + b > 240;
  // plain grey (no colour to speak of), darker than the backdrop but not dark like an outline: a shadow or a guide line
  const greyish = (r, g, b, bgL) => { const L = (r + g + b) / 3; return Math.max(r, g, b) - Math.min(r, g, b) < 18 && L < bgL * 0.97 && L > bgL * 0.4; };
  function splitSheet(img) {
    const W = img.naturalWidth, H = img.naturalHeight;
    const k = Math.min(1, 560 / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    // The background: a sheet's backdrop is often shaded (lighter in the middle, darker at the edges), so it is taken
    // from the ends of every row and of every column, added together: row + column - the whole sheet's.
    const m = Math.max(2, Math.round(w * 0.015)), mv = Math.max(2, Math.round(h * 0.015)), on = new Uint8Array(w * h), flat = new Uint8Array(w * h);
    const med = (list) => { const v = list.slice().sort((a, b) => a - b); return v[v.length >> 1]; };
    const rowBg = [], colBg = [], all3 = [[], [], [], []];
    for (let y = 0; y < h; y++) { const ends = []; for (let x = 0; x < m; x++) ends.push(y * w + x, y * w + w - 1 - x); rowBg.push([0, 1, 2, 3].map((c) => { const v = med(ends.map((i) => d[i * 4 + c])); all3[c].push(v); return v; })); }
    for (let x = 0; x < w; x++) { const ends = []; for (let y = 0; y < mv; y++) ends.push(y * w + x, (h - 1 - y) * w + x); colBg.push([0, 1, 2, 3].map((c) => { const v = med(ends.map((i) => d[i * 4 + c])); all3[c].push(v); return v; })); }
    const glob = all3.map(med);
    const clear = glob[3] < 40;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] < 40) continue;
        if (clear) { on[y * w + x] = 1; continue; }
        const b0 = rowBg[y][0] + colBg[x][0] - glob[0], b1 = rowBg[y][1] + colBg[x][1] - glob[1], b2 = rowBg[y][2] + colBg[x][2] - glob[2];
        if (Math.hypot(d[i] - b0, d[i + 1] - b1, d[i + 2] - b2) <= 20) continue;
        // a shadow on the floor: plain grey, darker than the backdrop, low on the sheet
        if (y > h * 0.55 && greyish(d[i], d[i + 1], d[i + 2], (b0 + b1 + b2) / 3)) { flat[y * w + x] = 1; continue; }
        on[y * w + x] = 1;
      }
    }
    // guide lines: thin lines drawn right across (or down) the sheet, touching every figure; their pixels have nothing
    // above and below them (or left and right), and a row (column) with many such pixels is a line
    { const hc = new Uint8Array(w * h), vc = new Uint8Array(w * h), rowN = new Int32Array(h), colN = new Int32Array(w);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const n = y * w + x; if (!on[n]) continue;
        if (!(y >= 3 && on[n - 3 * w]) && !(y < h - 3 && on[n + 3 * w])) { hc[n] = 1; rowN[y]++; }
        if (!(x >= 3 && on[n - 3]) && !(x < w - 3 && on[n + 3])) { vc[n] = 1; colN[x]++; }
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const n = y * w + x;
        if ((hc[n] && rowN[y] >= w * 0.22) || (vc[n] && colN[x] >= h * 0.18)) { on[n] = 0; flat[n] = 1; }
      } }
    // the parts that hang together
    const lab = new Int32Array(w * h).fill(-1), q = new Int32Array(w * h), comps = [];
    for (let s = 0; s < w * h; s++) {
      if (!on[s] || lab[s] >= 0) continue;
      const c = { id: comps.length, x0: w, y0: h, x1: 0, y1: 0, n: 0 };
      let qh = 0, qt = 0; q[qt++] = s; lab[s] = c.id;
      while (qh < qt) {
        const p = q[qh++], x = p % w, y = (p / w) | 0; c.n++;
        if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue; const n = ny * w + nx; if (on[n] && lab[n] < 0) { lab[n] = c.id; q[qt++] = n; } }
      }
      comps.push(c);
    }
    const tallest = comps.reduce((a, c) => Math.max(a, c.y1 - c.y0), 0);
    const tall = comps.filter((c) => c.y1 - c.y0 >= Math.max(h * 0.2, tallest * 0.55) && c.x1 - c.x0 >= w * 0.02 && c.n > w * h * 0.002).sort((a, b) => a.x0 - b.x0);
    const groups = [];
    for (const c of tall) {
      const gp = groups.find((g2) => Math.min(g2.x1, c.x1) - Math.max(g2.x0, c.x0) > 0.4 * Math.min(g2.x1 - g2.x0, c.x1 - c.x0));
      if (gp) { gp.ids.add(c.id); gp.x0 = Math.min(gp.x0, c.x0); gp.x1 = Math.max(gp.x1, c.x1); gp.y0 = Math.min(gp.y0, c.y0); gp.y1 = Math.max(gp.y1, c.y1); }
      else groups.push({ ids: new Set([c.id]), x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1 });
    }
    // small pieces inside a figure's box belong to it (a loose lock of hair, a Poké Ball), but not flat slivers such as a
    // ground line drawn under the feet
    // big parts straight above or below a figure belong to it too (trousers under a white coat that matches the
    // backdrop, say); titles and labels are too short to count
    for (let again = true; again;) {
      again = false;
      for (const c of comps) {
        if (groups.some((g2) => g2.ids.has(c.id)) || c.y1 - c.y0 < h * 0.1 || c.x1 - c.x0 < w * 0.01) continue;
        const cx = (c.x0 + c.x1) / 2, gp = groups.find((g2) => cx >= g2.x0 && cx <= g2.x1 && c.y0 <= g2.y1 + h * 0.04 && c.y1 >= g2.y0 - h * 0.04);
        if (gp) { gp.ids.add(c.id); gp.x0 = Math.min(gp.x0, c.x0); gp.x1 = Math.max(gp.x1, c.x1); gp.y0 = Math.min(gp.y0, c.y0); gp.y1 = Math.max(gp.y1, c.y1); again = true; }
      }
    }
    const near = (gp, c) => { for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) { if (lab[y * w + x] !== c.id) continue; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h && gp.ids.has(lab[ny * w + nx])) return true; } } return false; };
    for (const c of comps) { if (c.y1 - c.y0 + 1 < Math.max(3, (c.x1 - c.x0 + 1) * 0.5)) continue; const gp = groups.find((g2) => !g2.ids.has(c.id) && c.x0 >= g2.x0 && c.x1 <= g2.x1 && c.y0 >= g2.y0 && c.y1 <= g2.y1); if (gp && near(gp, c)) gp.ids.add(c.id); }
    const items = groups.map((gp) => {
      // its own outline, a little wider, with every hole inside it kept
      const mk = new Uint8Array(w * h);
      for (let y = gp.y0; y <= gp.y1; y++) for (let x = gp.x0; x <= gp.x1; x++) if (gp.ids.has(lab[y * w + x])) mk[y * w + x] = 1;
      const grow = new Uint8Array(w * h);
      // (closed over gaps of a few pixels, so a pale outline with breaks in it still holds the figure's inside)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mk[y * w + x]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { if (dx * dx + dy * dy > 18) continue; const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < w && ny < h) grow[ny * w + nx] = 1; }
      const out = new Uint8Array(w * h); let qh = 0, qt = 0;
      const seed = (x, y) => { const n = y * w + x; if (!grow[n] && !out[n]) { out[n] = 1; q[qt++] = n; } };
      for (let x = 0; x < w; x++) { seed(x, 0); seed(x, h - 1); } for (let y = 0; y < h; y++) { seed(0, y); seed(w - 1, y); }
      while (qh < qt) { const p = q[qh++], x = p % w, y = (p / w) | 0; if (x > 0) seed(x - 1, y); if (x < w - 1) seed(x + 1, y); if (y > 0) seed(x, y - 1); if (y < h - 1) seed(x, y + 1); }
      // how much face shows at the top, and on which side of the head
      let skin = 0, all = 0, sx = 0;
      const top = gp.y0 + (gp.y1 - gp.y0) * 0.2;
      for (let y = gp.y0; y <= top; y++) for (let x = gp.x0; x <= gp.x1; x++) { const n = y * w + x; if (!mk[n]) continue; all++; const i = n * 4; if (isSkin(d[i], d[i + 1], d[i + 2])) { skin++; sx += x; } }
      const headMid = (() => { let a = 0, b2 = 0; for (let y = gp.y0; y <= top; y++) for (let x = gp.x0; x <= gp.x1; x++) if (mk[y * w + x]) { a += x; b2++; } return b2 ? a / b2 : (gp.x0 + gp.x1) / 2; })();
      // which way it faces: the face shows on the side it looks to, and the toes point that way (each has a say)
      const cxRows = (f0, f1) => { let a = 0, n = 0; for (let y = Math.round(gp.y0 + (gp.y1 - gp.y0) * f0); y <= gp.y0 + (gp.y1 - gp.y0) * f1; y++) for (let x = gp.x0; x <= gp.x1; x++) if (mk[y * w + x]) { a += x; n++; } return n ? a / n : (gp.x0 + gp.x1) / 2; };
      const headW = Math.max(1, (() => { let l = w, r2 = 0; for (let y = gp.y0; y <= top; y++) for (let x = gp.x0; x <= gp.x1; x++) if (mk[y * w + x]) { if (x < l) l = x; if (x > r2) r2 = x; } return r2 - l; })());
      const lean = (v, unit2) => Math.max(-1, Math.min(1, v / Math.max(1e-6, unit2)));
      const vote = (skin ? lean(sx / skin - headMid, headW * 0.1) : 0) + lean(cxRows(0.95, 1) - cxRows(0.72, 0.88), (gp.x1 - gp.x0) * 0.04);
      let both = 0, either = 0; const mid2 = gp.x0 + gp.x1;
      for (let y = gp.y0; y <= gp.y1; y++) for (let x = gp.x0; x <= gp.x1; x++) { const a = mk[y * w + x], b2 = mk[y * w + Math.min(w - 1, Math.max(0, mid2 - x))]; if (a && b2) both++; if (a || b2) either++; }
      // the cut-out, at full size
      const padX = (gp.x1 - gp.x0) * 0.06 + 3, padT = (gp.y1 - gp.y0) * 0.03 + 3, padB = 3;
      const X0 = Math.max(0, Math.floor((gp.x0 - padX) / k)), Y0 = Math.max(0, Math.floor((gp.y0 - padT) / k));
      const X1 = Math.min(W, Math.ceil((gp.x1 + padX) / k)), Y1 = Math.min(H, Math.ceil((gp.y1 + padB) / k));
      const c2 = document.createElement('canvas'); c2.width = Math.max(1, X1 - X0); c2.height = Math.max(1, Y1 - Y0);
      const g2 = c2.getContext('2d', { willReadFrequently: true }); g2.drawImage(img, -X0, -Y0);
      const id = g2.getImageData(0, 0, c2.width, c2.height), dd = id.data, cw = c2.width, chh = c2.height;
      // everything outside this figure goes; then, at full size, the backdrop round it (by the same shaded
      // background) is cut away from the outside in, so what the figure encloses stays and no grey edge is left
      const gone = new Uint8Array(cw * chh), dist = new Float32Array(cw * chh), qq = new Int32Array(cw * chh);
      let qa = 0, qb = 0;
      for (let y = 0; y < chh; y++) {
        const sy2 = Math.min(h - 1, Math.floor((y + Y0) * k));
        for (let x = 0; x < cw; x++) {
          const sx2 = Math.min(w - 1, Math.floor((x + X0) * k)), n = y * cw + x, i = n * 4;
          dist[n] = clear ? (dd[i + 3] < 40 ? 0 : 999) : Math.hypot(dd[i] - (rowBg[sy2][0] + colBg[sx2][0] - glob[0]), dd[i + 1] - (rowBg[sy2][1] + colBg[sx2][1] - glob[1]), dd[i + 2] - (rowBg[sy2][2] + colBg[sx2][2] - glob[2]));
        }
      }
      // floor shadows lie round the feet: only there is plain grey taken for shadow (a coat's thin grey lines higher up
      // are part of the figure)
      const lowY = gp.y0 + (gp.y1 - gp.y0) * 0.84;
      const loose = (n) => {
        const x = n % cw, y = (n / cw) | 0, sy2 = Math.min(h - 1, Math.floor((y + Y0) * k)), sx2 = Math.min(w - 1, Math.floor((x + X0) * k)), i = n * 4;
        if (!flat[sy2 * w + sx2] && sy2 < lowY) return false;
        const bL = (rowBg[sy2][0] + colBg[sx2][0] + rowBg[sy2][1] + colBg[sx2][1] + rowBg[sy2][2] + colBg[sx2][2]) / 3 - (glob[0] + glob[1] + glob[2]) / 3;
        return greyish(dd[i], dd[i + 1], dd[i + 2], bL);
      };
      // guide lines at full size: a row (or column) of the cut-out with a long run of plain grey is a line
      const lineRow = new Uint8Array(chh), lineCol = new Uint8Array(cw);
      if (!clear) {
        const rn = new Int32Array(chh), cn = new Int32Array(cw);
        for (let n = 0; n < cw * chh; n++) { if (dist[n] <= 30) continue; const i = n * 4, x = n % cw, y = (n / cw) | 0; const sy2 = Math.min(h - 1, Math.floor((y + Y0) * k)), sx2 = Math.min(w - 1, Math.floor((x + X0) * k)); const bL = (rowBg[sy2][0] + colBg[sx2][0] + rowBg[sy2][1] + colBg[sx2][1] + rowBg[sy2][2] + colBg[sx2][2]) / 3 - (glob[0] + glob[1] + glob[2]) / 3; if (greyish(dd[i], dd[i + 1], dd[i + 2], bL)) { rn[y]++; cn[x]++; } }
        for (let y = 0; y < chh; y++) if (rn[y] >= cw * 0.3) for (let t = -1; t <= 1; t++) if (y + t >= 0 && y + t < chh) lineRow[y + t] = 1;
        for (let x = 0; x < cw; x++) if (cn[x] >= chh * 0.3) for (let t = -1; t <= 1; t++) if (x + t >= 0 && x + t < cw) lineCol[x + t] = 1;
      }
      // deep inside the figure (well within its outline on the small map) nothing is ever cut: a white coat or white
      // socks the colour of the backdrop stay whole; only the edge is worked out at full size
      const deep = new Uint8Array(w * h);
      for (let y = gp.y0; y <= gp.y1; y++) for (let x = gp.x0; x <= gp.x1; x++) { let ok = true; for (let dy = -5; dy <= 5 && ok; dy++) for (let dx = -5; dx <= 5; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h || out[ny * w + nx]) { ok = false; break; } } if (ok) deep[y * w + x] = 1; }
      const reach = (n) => {
        if (gone[n]) return;
        const x = n % cw, y = (n / cw) | 0, cell = Math.min(h - 1, Math.floor((y + Y0) * k)) * w + Math.min(w - 1, Math.floor((x + X0) * k));
        if (deep[cell]) return;
        const i = n * 4;
        // backdrop: close to the backdrop's colour and never clearly brighter than it (a lit white coat is)
        const bright = !clear && (dd[i] + dd[i + 1] + dd[i + 2]) / 3 > (rowBg[Math.min(h - 1, Math.floor((y + Y0) * k))][0] + colBg[Math.min(w - 1, Math.floor((x + X0) * k))][0] - glob[0]) + 10;
        if ((dist[n] <= 30 && !bright) || (!clear && (loose(n) || ((lineRow[y] || lineCol[x]) && Math.max(dd[i], dd[i + 1], dd[i + 2]) - Math.min(dd[i], dd[i + 1], dd[i + 2]) < 18 && (dd[i] + dd[i + 1] + dd[i + 2]) / 3 > 90)))) { gone[n] = 1; qq[qb++] = n; }
      };
      // another figure's parts, or something lying outside this figure's box (a label, a mark); specks inside the box
      // are the figure's own (pale bits of a white coat, say)
      const elsewhere = (id) => { if (groups.some((g2) => g2 !== gp && g2.ids.has(id))) return true; const c = comps[id], mx = (c.x0 + c.x1) / 2, my = (c.y0 + c.y1) / 2; return mx < gp.x0 || mx > gp.x1 || my < gp.y0 || my > gp.y1; };
      // what belongs to another figure, a label or a mark goes at once; the backdrop is cut from the edges of the cut-out
      // inward and stops at the figure's outline, so pale parts the colour of the backdrop (a white coat) stay whole
      for (let n = 0; n < cw * chh; n++) {
        const x = n % cw, y = (n / cw) | 0, cell = Math.min(h - 1, Math.floor((y + Y0) * k)) * w + Math.min(w - 1, Math.floor((x + X0) * k));
        if (!out[cell]) continue;
        if (on[cell] && !gp.ids.has(lab[cell]) && elsewhere(lab[cell])) { gone[n] = 1; qq[qb++] = n; }
      }
      for (let x = 0; x < cw; x++) { reach(x); reach((chh - 1) * cw + x); }
      for (let y = 0; y < chh; y++) { reach(y * cw); reach(y * cw + cw - 1); }
      while (qa < qb) { const n = qq[qa++], x = n % cw, y = (n / cw) | 0; if (x > 0) reach(n - 1); if (x < cw - 1) reach(n + 1); if (y > 0) reach(n - cw); if (y < chh - 1) reach(n + cw); }
      // holes the figure encloses that show the backdrop itself (the middle of a hair loop): patches of exactly the
      // backdrop's colour, not tiny ones
      if (!clear) {
        const seen = new Uint8Array(cw * chh);
        for (let st = 0; st < cw * chh; st++) {
          if (gone[st] || seen[st] || dist[st] > 7) continue;
          let qa3 = 0, qb3 = 0; const list = []; qq[qb3++] = st; seen[st] = 1;
          while (qa3 < qb3) { const n = qq[qa3++], x = n % cw, y = (n / cw) | 0; list.push(n); for (const m2 of [x > 0 ? n - 1 : -1, x < cw - 1 ? n + 1 : -1, y > 0 ? n - cw : -1, y < chh - 1 ? n + cw : -1]) if (m2 >= 0 && !seen[m2] && !gone[m2] && dist[m2] <= 7) { seen[m2] = 1; qq[qb3++] = m2; } }
          if (list.length >= cw * chh * 0.003) for (const n of list) gone[n] = 1;
        }
      }
      for (let n = 0; n < cw * chh; n++) {
        if (gone[n]) { dd[n * 4 + 3] = 0; continue; }
        const x = n % cw, y = (n / cw) | 0;
        const edge = (x > 0 && gone[n - 1]) || (x < cw - 1 && gone[n + 1]) || (y > 0 && gone[n - cw]) || (y < chh - 1 && gone[n + cw]);
        if (edge) dd[n * 4 + 3] = Math.round(dd[n * 4 + 3] * Math.min(1, Math.max(0.2, (dist[n] - 30) / 30)));
      }
      // bits left floating apart from the figure and tiny beside it (a mark or an arrow from the sheet) go too
      { const pid = new Int32Array(cw * chh).fill(-1), sizes = []; let qa2 = 0, qb2 = 0;
        for (let st = 0; st < cw * chh; st++) {
          if (pid[st] >= 0 || dd[st * 4 + 3] < 40) continue;
          const id2 = sizes.length; let size = 0; qa2 = 0; qb2 = 0; qq[qb2++] = st; pid[st] = id2;
          while (qa2 < qb2) { const n = qq[qa2++], x = n % cw, y = (n / cw) | 0; size++; for (const m2 of [x > 0 ? n - 1 : -1, x < cw - 1 ? n + 1 : -1, y > 0 ? n - cw : -1, y < chh - 1 ? n + cw : -1]) if (m2 >= 0 && pid[m2] < 0 && dd[m2 * 4 + 3] >= 40) { pid[m2] = id2; qq[qb2++] = m2; } }
          sizes.push(size);
        }
        const biggest = Math.max(0, ...sizes);
        for (let n = 0; n < cw * chh; n++) if (pid[n] >= 0 && sizes[pid[n]] < biggest * 0.03) dd[n * 4 + 3] = 0; }
      g2.putImageData(id, 0, 0);
      return { canvas: c2, width: gp.x1 - gp.x0, x: gp.x0, face: all ? skin / all : 0, sym: either ? both / either : 0, facesRight: vote >= 0, view: 'skip', faces: 'right' };
    }).filter((it) => it.canvas.width > 8 && it.canvas.height > 8);
    // which view is which. Four or more (a turnaround: front, three-quarter, side, back): the one showing least face is
    // the back, the narrowest of the rest the side, the most even of the others the front, the next the three-quarter.
    // Fewer: the narrowest (clearly narrower) is the side, the one showing more face the front.
    if (items.length === 1) items[0].view = 'front';
    else if (items.length === 4) {
      // a turnaround of four reads front, three-quarter, side, back from left to right (every sheet so far does)
      items.slice().sort((a, b) => a.x - b.x).forEach((it, k) => { it.view = ['front', 'quarter', 'side', 'back'][k]; });
    } else if (items.length > 1) {
      const byW = items.slice().sort((a, b) => a.width - b.width);
      const others = byW.slice(1).map((x) => x.width).sort((a, b) => a - b);
      let rest = items;
      if (byW[0].width < 0.85 * others[others.length >> 1]) { byW[0].view = 'side'; byW[0].faces = byW[0].facesRight ? 'right' : 'left'; rest = items.filter((x) => x !== byW[0]); }
      rest = rest.slice().sort((a, b) => b.face - a.face);
      if (rest[0]) rest[0].view = 'front';
      if (rest[1]) rest[1].view = items.some((x) => x.view === 'side') ? 'back' : 'side';
      if (rest[2] && !items.some((x) => x.view === 'back')) rest[2].view = 'back';
    }
    for (const it of items) if (it.view === 'side' || it.view === 'quarter') it.faces = it.facesRight ? 'right' : 'left';
    // a three-quarter view turns the same way as the side view beside it
    { const sv = items.find((x) => x.view === 'side'), qv = items.find((x) => x.view === 'quarter'); if (sv && qv) qv.faces = sv.faces; }
    for (const it of items) {
      const t = document.createElement('canvas'), s = Math.min(1, 240 / it.canvas.height);
      t.width = Math.max(1, Math.round(it.canvas.width * s)); t.height = Math.max(1, Math.round(it.canvas.height * s));
      t.getContext('2d').drawImage(it.canvas, 0, 0, t.width, t.height);
      it.thumb = t.toDataURL('image/png');
    }
    return items.sort((a, b) => a.x - b.x);
  }
  function renderSheet() {
    const box = $('waSheet'), items = sheetState.items || [];
    box.innerHTML = '';
    const hd = document.createElement('h3'); hd.className = 'wa-h3'; hd.textContent = `Views Found In The Sheet: ${items.length}`; box.appendChild(hd);
    const grid = document.createElement('div'); grid.className = 'wa-sheet-grid';
    items.forEach((it) => {
      const card = document.createElement('div'); card.className = 'wa-sheet-card';
      const art = document.createElement('span'); art.className = 'wa-pic-img'; const im = document.createElement('img'); im.alt = ''; im.src = it.thumb; art.appendChild(im);
      const seg2 = document.createElement('select'); seg2.className = 'input'; seg2.setAttribute('aria-label', 'Use As');
      for (const [v, label] of [...VIEWS, ['skip', 'Skip This One']]) { const o = document.createElement('option'); o.value = v; o.textContent = label; seg2.appendChild(o); }
      seg2.value = it.view;
      seg2.addEventListener('change', () => { const v = seg2.value; if (v !== 'skip') items.forEach((o) => { if (o !== it && o.view === v) o.view = 'skip'; }); it.view = v; renderSheet(); });
      card.append(art, seg2);
      if (it.view === 'side' || it.view === 'quarter') {
        const f = document.createElement('div'); f.className = 'wa-row';
        f.innerHTML = '<span class="wa-lab">Faces</span>';
        const s3 = document.createElement('div'); s3.className = 'wa-seg'; s3.style.flex = '1';
        for (const [fv, fl] of [['left', 'Left'], ['right', 'Right']]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = fl; b.setAttribute('aria-pressed', it.faces === fv ? 'true' : 'false'); b.addEventListener('click', () => { it.faces = fv; renderSheet(); }); s3.appendChild(b); }
        f.appendChild(s3); card.appendChild(f);
      }
      grid.appendChild(card);
    });
    box.appendChild(grid);
    const row = document.createElement('span'); row.className = 'wa-btns';
    const use = document.createElement('button'); use.type = 'button'; use.className = 'btn'; use.id = 'waSheetUse'; use.textContent = 'Use These Pictures';
    use.disabled = !items.some((x) => x.view !== 'skip') || sheetState.busy;
    const no = document.createElement('button'); no.type = 'button'; no.className = 'btn ghost'; no.textContent = 'Cancel'; no.disabled = sheetState.busy;
    no.addEventListener('click', () => { sheetState.items = null; box.hidden = true; box.innerHTML = ''; });
    use.addEventListener('click', useSheet);
    row.append(use, no); box.appendChild(row);
  }
  async function useSheet() {
    const items = (sheetState.items || []).filter((x) => x.view !== 'skip'), who = ui.who, err = $('waErr');
    if (!items.length || sheetState.busy) return;
    sheetState.busy = true; err.hidden = true;
    const use = $('waSheetUse');
    try {
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (use) use.textContent = `Uploading ${i + 1} Of ${items.length}…`;
        const blob = await new Promise((res) => it.canvas.toBlob(res, 'image/png'));
        const fd = new FormData(); fd.append('who', info(who).name); fd.append('view', it.view); fd.append('photo', blob, `${it.view}.png`);
        const r = await fetch('/admin/wild-access/animations/picture', { method: 'POST', body: fd, credentials: 'same-origin' });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.url) throw new Error(j.error || 'That picture didn\'t upload. Please try again.');
        entry(who).pics[it.view] = { url: j.url, w: j.w, h: j.h, joints: {}, cut: false, tol: 30, faces: it.view === 'side' || it.view === 'quarter' ? it.faces : 'right' };
      }
      save();
      sheetState.items = null; $('waSheet').hidden = true; $('waSheet').innerHTML = '';
      if (ui.who === who) ui.facing = 'down';
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    sheetState.busy = false;
    if (sheetState.items) renderSheet();
    syncSegs(); renderPics(); renderChips(); prompt(); drawStrip();
  }

  // ---------------------------------------------------------------------------------------------- the instruction
  function describe(dl) {
    const parts = [];
    for (const d of DIALS) {
      const v = dl[d.k], diff = v - d.def; if (!diff) continue;
      const r = Math.abs(diff) / (d.max - d.min), amt = r >= 0.3 ? 'much' : r < 0.12 ? 'slightly' : '';
      let w = diff > 0 ? d.up : d.down;
      if (amt && w.startsWith('a ')) w = `a ${amt} ${w.slice(2)}`; else if (amt) w = `${amt} ${w}`;
      parts.push(`${w} (${d.label.toLowerCase()} ${v}, normal ${d.def})`);
    }
    return parts;
  }
  function walkLine(id) { const dl = dialsOf(id), st = styleOf(dl), parts = describe(dl); if (!parts.length) return ''; const nm = st && st !== 'natural' ? STYLES[st].label.toLowerCase() : ''; return (nm ? `${/^[aeiou]/.test(nm) ? 'an' : 'a'} ${nm} walk: ` : '') + parts.join(', '); }
  function prompt() {
    const out = ['Trainer animation in Blender, using the settings on Game Access - Animations.', ''];
    const ids = allIds();
    const lines = ids.map((id) => ({ id, s: walkLine(id), n: ((S.chars[id] && S.chars[id].note) || '').trim(), pics: picsOf(id) }));
    const allSame = lines[0].s && lines.every((l) => l.s === lines[0].s);
    if (allSame) out.push(`Everyone: ${lines[0].s}.`);
    for (const l of lines) {
      const bits = [];
      if (!allSame && l.s) bits.push(l.s);
      const sv = shapeVals(l.id), bd = bodyOf(sv);
      const sp = SHAPES.filter((d) => sv[d.k] !== d.def).map((d) => { const v = sv[d.k], r = Math.abs(v - d.def) / (d.max - d.min); return `${r >= 0.3 ? 'much ' : r < 0.1 ? 'slightly ' : ''}${v > d.def ? d.up : d.down} (${d.label.toLowerCase()} ${pct(d, v)}, normal ${pct(d, d.def)})`.replace(/^(much|slightly) a /, 'a $1 '); });
      if (sp.length) bits.push(`Proportions${bd && bd !== 'natural' ? ` (${BODIES[bd].label.toLowerCase()} build)` : ''}: ${sp.join(', ')}`);
      if (l.n) bits.push('Also: ' + l.n.replace(/[.\s]+$/, ''));
      const pv = VIEWS.filter(([v]) => l.pics[v]).map(([v, label]) => `${label.toLowerCase()} ${location.origin}${l.pics[v].url}${v === 'side' || v === 'quarter' ? ` (facing ${l.pics[v].faces || 'right'})` : ''}`);
      if (pv.length) bits.push(`Base pictures, with their joints placed on this page: ${pv.join('; ')}`);
      if (bits.length) out.push(`${info(l.id).name}: ${bits.join('. ')}.`);
    }
    if (out.length === 2) out.push('Keep the natural walk for every trainer.');
    const rest = [];
    if (S.dirs === 8) rest.push('Make the map sheets 8 directions instead of 4. This needs a small game change.');
    const ex = EXTRAS.filter(([k]) => S.extras.includes(k)).map(([, label]) => label.toLowerCase());
    if (ex.length) rest.push(`Add these new moves for every trainer: ${ex.join(', ')}.`);
    if (rest.length) out.push('', ...rest);
    out.push('', S.start === 'ash'
      ? 'Start with the Ash trial only. Keep his approved look and the current sheet layout (4 rows × 12 frames, 64 × 80 each). Run your checks, then send me the clip of him walking on the map beside the old version.'
      : 'Do the whole cast. Keep everyone\'s approved look and the current sheet layout (4 rows × 12 frames, 64 × 80 each). Run your checks, then send me a contact sheet and clips beside the old versions.');
    out.push('Nothing goes in the game until I say ship it.');
    $('waPrompt').textContent = out.join('\n');
  }
  $('waCopy').addEventListener('click', async () => {
    const txt = $('waPrompt').textContent;
    try { await navigator.clipboard.writeText(txt); } catch (e) { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
    const b = $('waCopy'); b.textContent = 'Copied!'; b.classList.add('ok'); setTimeout(() => { b.textContent = 'Copy'; b.classList.remove('ok'); }, 1400);
  });

  // ---------------------------------------------------------------------------------------------- everything for the trainer shown
  function refresh() {
    fillWho();
    $('waNoteH').textContent = `Anything Else For ${info(ui.who).name}`;
    $('waNote').value = (S.chars[ui.who] && S.chars[ui.who].note) || '';
    $('waDel').hidden = !S.added.some((a) => a.id === ui.who);
    document.querySelectorAll('#waExtras input').forEach((i) => { i.checked = S.extras.includes(i.dataset.k); });
    syncDials(); syncShape(); syncSegs(); renderChips(); renderPics(); prompt(); drawStrip();
    if (!ui.playing) frame(performance.now());
  }
  if (!gl || !prog) { const e = $('waErr'); e.textContent = 'This browser can\'t move pictures (WebGL is off). The stand-in figure still shows the dials.'; e.hidden = false; }
  refresh();
})();
