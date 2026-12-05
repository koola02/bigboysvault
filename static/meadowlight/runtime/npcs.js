// MEADOWLIGHT — villagers in the world (Tutorial Part 11.6). Each villager from the game's NPC list becomes a 3D
// character that lives by its schedule: it works in its shop (standing at the counter during opening hours), walks
// to the café, the plaza, the lake, the meadow or the beach for its hobbies, goes home at night. Routes come from the
// navigation grid (runtime/nav.js) and keep to roads and paths. Villagers greet the player with a wave when they come
// near, turn to face them, and stop to talk. Far away villagers are hidden and only their schedule is kept.
import * as THREE from 'three';
import { AREAS, PLOTS, FISHING, GARDEN_BEDS, PLAZA } from '../world/layout.js';

export function createVillagers({ scene, game, nav, physics, createCharacter, appearanceFor, buildings, Q, audio, whereIs, VILLAGERS, clockInfo }) {
  const list = [];
  const byPlot = new Map(buildings.map((b) => [b.plot?.id ?? b.id, b]));
  const defs = VILLAGERS || [];
  // where a place id from a schedule is in the world: a building (its entrance, or a spot inside), an area, a fishing
  // spot, a garden, the plaza, or a point
  function placeOf(place, npc) {
    if (!place) return null;
    if (typeof place === 'object' && place.x != null) return { x: place.x, z: place.z };
    const id = String(place);
    const b = byPlot.get(id) || (id === 'home' && npc?.home ? byPlot.get(npc.home) : null) || (id === 'work' && npc?.job ? byPlot.get(npc.job) : null);
    if (b) return { building: b, x: b.entrance?.x ?? b.plot.x, z: b.entrance?.z ?? b.plot.z };
    const f = FISHING.find((q) => q.id === id || q.water === id); if (f) return { x: f.x, z: f.z, fishing: true };
    const g = GARDEN_BEDS.find((q) => q.id === id); if (g) return { x: g.x, z: g.z + g.d / 2 + 1.5 };
    if (id === 'plaza') return { x: PLAZA.x + 8, z: PLAZA.z + 8 };
    const a = AREAS.find((q) => q.id === id || id.startsWith(q.id)); if (a) return { x: a.x, z: a.z };
    const p = PLOTS.find((q) => q.id === id); if (p) return { x: p.x, z: p.z + 8 };
    return null;
  }
  // a spot to stand at inside a building: the counter for its keeper, else a seat or the middle of the ground floor
  function insideSpot(b, npc, activity) {
    const ia = b.interactables || [];
    const pick = (kinds) => ia.find((q) => kinds.includes(q.kind) && !list.some((v) => v.inside === q));
    let s = null;
    if (npc?.job && (npc.job === b.plot?.id || npc.job === b.id) && /work|shop/.test(activity || 'work')) s = pick(['shop', 'counter']);
    if (!s && /sleep/.test(activity || '')) s = pick(['sleep']);
    if (!s && /eat|cafe|coffee|read/.test(activity || '')) s = pick(['eat', 'sit', 'read']);
    if (!s) s = pick(['sit', 'counter', 'inspect']);
    return s;
  }
  let made = 0;
  for (const def of defs) {
    let app = null;
    try { app = appearanceFor(def, made); } catch (e) { console.warn('villager look', def.id, e); app = null; }
    if (!app) continue;
    let ch = null; try { ch = createCharacter(app); } catch (e) { console.warn('villager', def.id, e); continue; }
    ch.root.visible = false; scene.add(ch.root);
    const v = { def, id: def.id, lastBuilding: null, name: def.name, ch, x: 0, z: 0, y: 0, yaw: 0, speed: 0, path: null, pi: 0, goal: null, task: null, inside: null, building: null,
      greetT: 0, talking: false, wait: 0, circle: physics.addCircle({ x: 0, z: 0, r: 0.3, y0: -100, y1: 1000 }) };
    const home = placeOf(def.home, def) || { x: 0, z: 0 };
    v.x = home.x + (made % 5) * 1.2; v.z = home.z + 2; v.y = physics.floorAt(v.x, v.z).y;
    list.push(v); made++;
  }
  // what the villager should be doing now: the game's own schedule (game/npc.js whereIs), so the world and the
  // Friends screen always agree
  function plan(v, hour) {
    const c = clockInfo(); const w = whereIs(v.def, hour, c.weekday, c.weather);
    return { key: w.at + ':' + w.act, place: w.plot ? w.plot : { x: w.x, z: w.z }, activity: w.act, indoor: w.indoor, run: false };
  }
  const tmp = new THREE.Vector3();
  function goTo(v, task) {
    v.task = task; const p = placeOf(task.place || task.location || task.at, v.def); v.goal = p;
    if (!p) return;
    if (v.inside) { v.inside = null; v.building = null; const b = v.lastBuilding; if (b?.entrance) { v.x = b.entrance.x; v.z = b.entrance.z; } }
    const jitter = (k) => ((Math.sin(v.id.length * 13.1 + k) + 1) * 0.5 - 0.5) * 3;
    v.path = nav.path(v.x, v.z, p.x + (p.building ? 0 : jitter(1)), p.z + (p.building ? 0 : jitter(2))) || [[p.x, p.z]]; v.pi = 0;
  }
  let lastHour = -1;
  return {
    list,
    // villagers near a point (for the interaction prompt)
    near(x, z, r = 2.2) { let best = null, bd = r; for (const v of list) { if (!v.ch.root.visible) continue; const d = Math.hypot(v.x - x, v.z - z); if (d < bd) { bd = d; best = v; } } return best; },
    where(id) { const v = list.find((q) => q.id === id); return v ? { x: v.x, z: v.z, inside: v.building?.name || null } : null; },
    talk(v, on, playerPos) { v.talking = on; if (on) { v.speed = 0; v.ch.face?.setExpression?.('smile'); v.ch.anim?.play?.('talk', { loop: true }); } else { v.ch.anim?.stop?.('talk'); v.ch.face?.setExpression?.('neutral'); } },
    update(dt, hour, player, camPos) {
      const hourInt = Math.floor(hour * 4);
      for (const v of list) {
        // re-plan on the quarter hour, or when the current task ends
        if (hourInt !== lastHour || !v.task) { const t = plan(v, hour); if (!v.task || t.key !== v.task.key) goTo(v, t); }
        const dPlayer = Math.hypot(v.x - player.x, v.z - player.z), far = Q.npcFar;
        v.ch.root.visible = dPlayer < far && (!v.inside || player.building === v.building);
        if (v.talking) { v.speed = 0; const yaw = Math.atan2(player.x - v.x, player.z - v.z); v.yaw += Math.atan2(Math.sin(yaw - v.yaw), Math.cos(yaw - v.yaw)) * Math.min(1, dt * 6); }
        else if (v.path && v.pi < v.path.length) {
          const [tx, tz] = v.path[v.pi], dx = tx - v.x, dz = tz - v.z, d = Math.hypot(dx, dz);
          if (d < 0.5) v.pi++;
          else {
            const want = Math.atan2(dx, dz); v.yaw += Math.atan2(Math.sin(want - v.yaw), Math.cos(want - v.yaw)) * Math.min(1, dt * 5);
            v.speed += ((v.task?.run ? 3.4 : 1.5) - v.speed) * Math.min(1, dt * 3);
            const step = v.speed * dt; v.x += Math.sin(v.yaw) * step; v.z += Math.cos(v.yaw) * step;
            if (v.ch.root.visible) { const e = { x: v.x, z: v.z, y: v.y, h: 1.6, r: 0.3, self: v.circle }; physics.resolve(e); v.x = e.x; v.z = e.z; }
          }
          if (v.pi >= v.path.length) {
            v.path = null; v.speed = 0;
            const g = v.goal;
            if (g?.building) { const s = insideSpot(g.building, v.def, v.task?.activity); if (s) { v.inside = s; v.building = g.building; v.lastBuilding = g.building; v.x = s.pos.x; v.z = s.pos.z; v.y = s.pos.y; v.yaw = s.facing ?? 0; } }
            const act = v.task?.activity || '';
            if (/sit|read|eat|rest/.test(act) && v.inside?.kind === 'sit') v.ch.anim?.play?.('sit', { loop: true });
            else if (/fish/.test(act)) v.ch.anim?.play?.('fishing', { loop: true });
            else if (/garden/.test(act)) v.ch.anim?.play?.('garden', { loop: true });
            else if (/read/.test(act)) v.ch.anim?.play?.('read', { loop: true });
            else if (/chat|greet/.test(act)) v.ch.anim?.play?.('talk', { loop: true });
          }
        } else v.speed += (0 - v.speed) * Math.min(1, dt * 6);
        if (!v.inside) { const f = physics.floorAt(v.x, v.z, v.y); v.y += (f.y - v.y) * Math.min(1, dt * 12); }
        v.circle.x = v.x; v.circle.z = v.z;
        // greet the player once when they come close
        v.greetT -= dt;
        if (v.ch.root.visible && dPlayer < 5 && v.greetT <= 0 && !v.talking) { v.greetT = 40; v.ch.anim?.play?.('wave'); v.ch.face?.setExpression?.('smile'); v.ch.lookAt?.(tmp.set(player.x, player.y + 1.5, player.z)); audio?.play('greet', { pos: { x: v.x, y: v.y, z: v.z }, pitch: 0.9 + (v.id.charCodeAt(0) % 7) * 0.05 }); }
        else if (dPlayer > 7 && !v.talking) v.ch.lookAt?.(null);
        if (v.ch.root.visible) {
          v.ch.root.position.set(v.x, v.y, v.z); v.ch.root.rotation.y = v.yaw;
          v.ch.anim?.setMove?.({ speed: v.speed, grounded: true, swimming: false, stairs: false });
          v.ch.update?.(dt);
        }
      }
      lastHour = hourInt;
    },
  };
}
