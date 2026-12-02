// Water Library: the game's water (three.js r179), lessons W03-W10. Three modular water systems sharing one shader core:
//   pondMaterial()   calm, wind ripples and gusts, occasional rings, reflections of the banks (High: a real mirror)
//   riverMaterial()  flow along the river ribbon (UV.x = metres along), two-phase flow (never stretches), faster in narrows,
//                    foam and rings round rocks, turbulence in fast water
//   beachMaterial()  wave trains moving the mesh towards the shore (they turn with the shore map), steepening, breaking,
//                    foam crests and lace left behind, swash running up the sand and back
//   groundMaterial() the shore's ground: sand / mud / grass / rock by the Splat colour; wet sand that follows the swash;
//                    caustics under shallow water
// Every water mesh carries COLOR_0 (made in Blender, build_water_scenes.py): R depth (m / 4), G shore distance or speed,
// B across the river, and (beach) R = (floor + 8) / 12, G = shore distance / 128 + 0.5.
// Environment (sun, sky) comes from setEnvironment() each frame: in the Draft Game, the Sky Library's colours.
// (lesson W11) A game whose world isn't in metres sets the frame once: setFrame(origin, unitsPerMetre). The shaders then
// work in metres (wave lengths, texture sizes, depths), whatever the world's units; the default is a world in metres.
import * as THREE from 'three';

export const QUALITY = {
  // normal layers, foam lace, caustics, planar mirror (pond), mirror size, sun glitter sharpness
  low: { layers: 1, lace: false, caustics: false, mirror: false, mirrorScale: 0, glitter: 200, pixelRatio: 1 },
  medium: { layers: 2, lace: true, caustics: true, mirror: false, mirrorScale: 0, glitter: 600, pixelRatio: 1.5 },
  high: { layers: 2, lace: true, caustics: true, mirror: true, mirrorScale: 0.5, glitter: 1400, pixelRatio: 2 },
};

// ------------------------------------------------------------------ the environment, shared by every water and ground material
export const ENV = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.6, -0.5).normalize() }, uSunCol: { value: new THREE.Color(1, 0.96, 0.88) },
  uSkyZen: { value: new THREE.Color(0.18, 0.36, 0.7) }, uSkyHor: { value: new THREE.Color(0.7, 0.78, 0.86) }, uAmb: { value: new THREE.Color(0.55, 0.62, 0.72) },
  uFrame: { value: new THREE.Vector4(0, 0, 0, 1) },               // xyz: the world position of the metres' origin; w: world units per metre
};
export function setFrame(origin, unitsPerMetre) { ENV.uFrame.value.set(origin.x, origin.y, origin.z, unitsPerMetre); }
export function setEnvironment({ time, sunDir, sunColor, zenith, horizon, ambient }) {
  if (time != null) ENV.uTime.value = time;
  if (sunDir) ENV.uSunDir.value.copy(sunDir).normalize();
  if (sunColor) ENV.uSunCol.value.copy(sunColor);
  if (zenith) ENV.uSkyZen.value.copy(zenith);
  if (horizon) ENV.uSkyHor.value.copy(horizon);
  if (ambient) ENV.uAmb.value.copy(ambient);
}

export async function loadWaterTextures(base) {
  const tl = new THREE.TextureLoader(), get = (f) => tl.loadAsync(base + f).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
  const [ripples, waves, foam, caustics] = await Promise.all(['water_ripples_n.webp', 'water_waves_n.webp', 'foam.webp', 'caustics.webp'].map(get));
  return { ripples, waves, foam, caustics };
}

// ------------------------------------------------------------------ the shared shader core (lesson W03)
const FRAME = /* glsl */`uniform vec4 uFrame; vec3 toM(vec3 w) { return (w - uFrame.xyz) / uFrame.w; }`;
const CORE = /* glsl */`${FRAME}
uniform float uTime; uniform vec3 uSunDir, uSunCol, uSkyZen, uSkyHor, uAmb;
uniform sampler2D tRipples, tWaves, tFoam; uniform vec3 uDeep, uShallow, uSurround; uniform float uClarity, uGlitter, uNormalStrength, uEnclosed;
vec3 unpackN(vec4 t) { return t.xyz * 2.0 - 1.0; }
// whiteout blend of two tangent-space normals (both kept, neither washes out the other)
vec3 blendN(vec3 a, vec3 b) { return normalize(vec3(a.xy + b.xy, a.z * b.z)); }
// what the surface reflects: the sky; on enclosed water (ponds, rivers) the low part of the view is the banks and trees
// around it, not the horizon (a darker, greener band), which keeps such water from looking pale
vec3 skyAt(vec3 r) { float h = max(r.y, 0.0); vec3 s = mix(uSkyHor, uSkyZen, pow(h, 0.45)); return mix(s, uSurround * (uAmb + uSunCol * 0.35), uEnclosed * (1.0 - smoothstep(0.06, 0.6, h))); }
float fresnel(vec3 n, vec3 v) { return 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0); }
// the water's colour: a body coloured by depth (light absorbed on its way down and back), lit by sun and sky; the
// surface reflecting the sky and the sun (Fresnel: more reflection at a low angle); clarity: shallow water shows the bed
vec4 shadeWater(vec3 N, vec3 V, float depth, vec3 reflection) {
  float F = fresnel(N, V);
  float absorb = 1.0 - exp(-depth * 1.25);
  vec3 body = mix(uShallow, uDeep, absorb) * (uAmb * 0.85 + uSunCol * max(uSunDir.y, 0.0) * 0.6);
  vec3 R = reflect(-V, N);
  vec3 refl = reflection + uSunCol * pow(max(dot(R, uSunDir), 0.0), uGlitter) * 6.0 * smoothstep(-0.02, 0.05, uSunDir.y);
  vec3 col = mix(body, refl, F);
  float alpha = mix(1.0 - exp(-depth * uClarity), 1.0, F);
  return vec4(col, clamp(alpha, 0.0, 1.0));
}`;
const TBN_VERT = /* glsl */`${FRAME} varying vec3 vWorld; varying vec4 vCol;`;

function baseUniforms(tex, opts) {
  // (the fog uniforms are merged (copied); the textures are added after, so they are shared, never copied)
  return Object.assign(THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), {
    tRipples: { value: tex.ripples }, tWaves: { value: tex.waves }, tFoam: { value: tex.foam },
    uDeep: { value: new THREE.Color(...(opts.deep || [0.03, 0.12, 0.12])) }, uShallow: { value: new THREE.Color(...(opts.shallow || [0.2, 0.36, 0.3])) },
    uClarity: { value: opts.clarity ?? 1.2 }, uGlitter: { value: opts.glitter ?? 600 }, uNormalStrength: { value: opts.normalStrength ?? 1.0 },
    uSurround: { value: new THREE.Color(...(opts.surround || [0.07, 0.1, 0.06])) }, uEnclosed: { value: opts.enclosed ?? 0 },
  });
}
function material(uniforms, vertexShader, fragmentShader, defines) {
  const m = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, fog: true, vertexColors: true, defines });   // vertexColors: COLOR_0 (RGBA) as 'color'
  m.uniforms = Object.assign(m.uniforms, ENV);           // the shared environment (same objects: one update moves all)
  return m;
}

// ------------------------------------------------------------------ POND (lesson W04)
export function pondMaterial(tex, q = QUALITY.medium, opts = {}) {
  const u = baseUniforms(tex, { glitter: q.glitter, clarity: 1.9, enclosed: 1, ...opts });          // a pond is murky: the bed shows only in the shallows
  u.tMirror = { value: null }; u.uMirrorMatrix = { value: new THREE.Matrix4() }; u.uMirror = { value: 0 }; u.uWind = { value: new THREE.Vector2(0.6, 0.25) };
  return material(u, /* glsl */`${TBN_VERT}
uniform mat4 uMirrorMatrix; varying vec4 vMirror;
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = toM(wp.xyz); vCol = color;
  vMirror = uMirrorMatrix * wp;
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`, /* glsl */`${CORE}
uniform sampler2D tMirror; uniform float uMirror; uniform vec2 uWind;
varying vec3 vWorld; varying vec4 vCol; varying vec4 vMirror;
#include <fog_pars_fragment>
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float depth = vCol.r * 4.0, shore = vCol.g;
  vec2 p = vWorld.xz;
  // calm: fine ripples drifting with the wind; gusts (cat's paws) pass over as darker, rougher patches
  float gust = smoothstep(0.45, 0.85, texture2D(tWaves, p * 0.012 + uWind * uTime * 0.004).r * 0.5 + texture2D(tRipples, p * 0.02 - uWind * uTime * 0.003).g * 0.5);
  vec3 n = unpackN(texture2D(tRipples, p * 0.22 + uWind * uTime * 0.02));
#if LAYERS > 1
  n = blendN(n, unpackN(texture2D(tRipples, p * 0.09 - uWind.yx * uTime * 0.012)));
#endif
  n.xy *= (0.35 + 0.9 * gust) * uNormalStrength;
  // an occasional small disturbance (a fish, a drop): a ring every few seconds somewhere on the pond, fading out
  float cell = floor(uTime / 3.5); vec2 c = (vec2(hash(vec2(cell, 1.0)), hash(vec2(cell, 7.0))) - 0.5) * 12.0;
  float age = fract(uTime / 3.5) * 3.5, d = length(p - c);
  n.xy += normalize(p - c + 1e-4) * sin(d * 9.0 - age * 7.0) * exp(-d * 0.6) * smoothstep(age * 1.6 + 0.4, age * 1.6 - 0.6, d) * exp(-age * 0.9) * 0.6;
  vec3 N = normalize(vec3(n.x, n.z * 3.0, -n.y));            // tangent -> world (y up; the texture's v along -z); x3 keeps a pond calm
  vec3 V = normalize(toM(cameraPosition) - vWorld);
  // reflection: the sky, darkened near the shore where the banks and trees would be seen (Low / Medium), or the mirror (High)
  vec3 refl = skyAt(reflect(-V, N)) * mix(0.42, 1.0, smoothstep(0.0, 0.5, shore));
  if (uMirror > 0.5) { vec4 m = texture2DProj(tMirror, vMirror + vec4(N.x, 0.0, N.z, 0.0) * 1.2); refl = mix(refl, m.rgb, 0.9); }
  vec4 w = shadeWater(N, V, depth, refl);
  w.a *= smoothstep(0.0, 0.12, depth + shore * 0.2);                 // the edge melts into the bank
  gl_FragColor = w;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`, { LAYERS: q.layers });
}

// ------------------------------------------------------------------ RIVER (lesson W06)
export function riverMaterial(tex, q = QUALITY.medium, opts = {}) {
  const u = baseUniforms(tex, { glitter: q.glitter, clarity: 1.5, enclosed: 0.85, ...opts });
  const rocks = opts.rocks || [];
  u.uRocks = { value: Array.from({ length: 8 }, (_, i) => new THREE.Vector4(...(rocks[i] || [1e6, 1e6, 0, 0]))) };   // x, z, radius, flow angle
  u.uFlowSpeed = { value: opts.flowSpeed ?? 1.4 };
  return material(u, /* glsl */`${TBN_VERT}
varying vec2 vRiver;
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = toM(wp.xyz); vCol = color; vRiver = uv;
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`, /* glsl */`${CORE}
uniform vec4 uRocks[8]; uniform float uFlowSpeed;
varying vec3 vWorld; varying vec4 vCol; varying vec2 vRiver;
#include <fog_pars_fragment>
// flow without stretching (two phases): the texture slides downstream for a moment, then fades into a second copy half
// a cycle behind; each copy resets while invisible. The slide is along the river (UV.x = metres along), so it bends with it.
vec3 flowN(sampler2D t, vec2 uvRiver, float speed, float scale, float rate) {
  float ph0 = fract(uTime * rate), ph1 = fract(uTime * rate + 0.5);
  vec2 f = vec2(speed * uFlowSpeed / rate, 0.0);
  vec3 a = unpackN(texture2D(t, (uvRiver - f * ph0) * scale));
  vec3 b = unpackN(texture2D(t, (uvRiver - f * ph1) * scale + 0.5));
  float w = abs(2.0 * ph0 - 1.0);
  return normalize(mix(a, b, w));
}
void main() {
  float depth = vCol.r * 4.0, speed = vCol.g, across = vCol.b;
  vec3 n = flowN(tWaves, vRiver * vec2(1.0, 1.6), 0.6 + 2.4 * speed, 0.11, 0.25);
#if LAYERS > 1
  n = blendN(n, flowN(tRipples, vRiver, 0.6 + 2.4 * speed, 0.3, 0.33));
#endif
  n.xy *= (0.5 + 0.9 * speed) * uNormalStrength;
  // rocks: rings of ripples round each, foam at its upstream face and in a wake trailing downstream
  float foam = 0.0;
  for (int i = 0; i < 8; i++) {
    vec4 r = uRocks[i]; vec2 d = vWorld.xz - vec2(r.x, -r.y);
    float dist = length(d); if (dist > r.z * 8.0) continue;
    vec2 fd = vec2(cos(r.w), -sin(r.w));                                // the flow's direction at the rock
    float along = dot(d, fd), side = abs(dot(d, vec2(-fd.y, fd.x)));
    n.xy += normalize(d + 1e-4) * sin(dist * 7.0 - uTime * 5.0) * exp(-(dist - r.z) * 0.9) * 0.35 * step(r.z * 0.8, dist);
    foam = max(foam, smoothstep(r.z * 1.5, r.z * 0.95, dist));                                         // the collar
    foam = max(foam, smoothstep(r.z * 0.9, 0.0, side - along * 0.08) * smoothstep(-0.2, r.z, along) * exp(-max(along, 0.0) / (r.z * 3.5)));   // the wake
  }
  // fast water: torn streaks of foam running with the flow
  float ph = fract(uTime * 0.3); vec2 suv = (vRiver - vec2((0.6 + 2.4 * speed) * uFlowSpeed / 0.3 * ph, 0.0)) * vec2(0.08, 0.35);
  vec4 ft = texture2D(tFoam, suv);
  foam = max(foam * (0.55 + 0.6 * ft.r), smoothstep(0.62, 0.95, speed) * ft.b * 0.8 * (1.0 - abs(2.0 * ph - 1.0)));
  vec3 N = normalize(vec3(n.x, n.z * 2.0, -n.y));
  vec3 V = normalize(toM(cameraPosition) - vWorld);
  vec3 refl = skyAt(reflect(-V, N)) * mix(0.55, 1.0, smoothstep(0.0, 0.35, across));
  vec4 w = shadeWater(N, V, depth, refl);
  vec3 foamCol = uAmb * 0.6 + uSunCol * max(uSunDir.y, 0.0) * 0.8;
  w.rgb = mix(w.rgb, foamCol, foam); w.a = max(w.a, foam);
  w.a *= smoothstep(0.0, 0.15, depth + across * 0.1);
  gl_FragColor = w;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`, { LAYERS: q.layers });
}

// ------------------------------------------------------------------ BEACH (lesson W05)
const WAVES = /* glsl */`
// three wave trains moving towards the shore (d = metres from the waterline, + out to sea), never in step: their periods
// differ, their crests wander along the shore, and they come in sets (amplitude groups). In shallow water they grow
// (shoaling), steepen, break (when the wave is about half the depth) and leave foam behind.
float seaSurface(vec2 p, float d, float floorH, float t, out float crestFoam, out float laceFoam) {
  float depth = max(-floorH, 0.05), h = 0.0; crestFoam = 0.0; laceFoam = 0.0;
  vec4 W[3]; W[0] = vec4(16.0, 8.0, 0.42, 0.0); W[1] = vec4(11.0, 6.0, 0.24, 1.7); W[2] = vec4(23.0, 11.0, 0.3, 4.1);
  for (int k = 0; k < 3; k++) {
    float fk = float(k);
    float phase = 6.2831853 * (d / W[k].x + t / W[k].y) + W[k].w + 0.6 * sin(p.x / 23.0 + fk) + 0.35 * sin(p.x / 9.0 + t * 0.1 + fk);
    float a = W[k].z * min(1.8, pow(3.0 / max(depth, 0.4), 0.25)) * (0.65 + 0.35 * sin(phase / 6.0 + p.x / 40.0 + fk));
    float brk = clamp((a / depth - 0.45) / 0.4, 0.0, 1.0);
    a *= 1.0 - 0.6 * brk;
    float cr = pow(0.5 + 0.5 * cos(phase), 2.5);
    h += a * (cr * 2.0 - 0.6);
    crestFoam = max(crestFoam, brk * pow(cr, 3.0));
    laceFoam = max(laceFoam, brk * exp(-fract(phase / 6.2831853) * 5.0));
  }
  return h * min(1.0, depth / 0.6 + 0.35);
}`;
export function beachMaterial(tex, shoreMap, area, q = QUALITY.medium, opts = {}) {
  const u = baseUniforms(tex, { glitter: q.glitter, clarity: 0.55, deep: [0.02, 0.15, 0.28], shallow: [0.08, 0.55, 0.52], ...opts });
  u.tShore = { value: shoreMap }; u.uArea = { value: new THREE.Vector4(area.x[0], area.x[1], area.y[0], area.y[1]) };     // the shore map's extent (Blender x, y)
  return material(u, /* glsl */`${TBN_VERT}
${'uniform float uTime;'}
varying float vD, vFloor, vH;
#include <fog_pars_vertex>
${WAVES}
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0); vCol = color;
  float floorH = color.r * 12.0 - 8.0, d = (color.g - 0.5) * 128.0;
  // (W11) colour B: 1 where the mesh meets the far sea at the landscape's edge: the waves fade out there, so no step shows
  float cf, lf; float h = seaSurface(toM(wp.xyz).xz, d, floorH, uTime, cf, lf) * (1.0 - color.b);
  wp.y += h * uFrame.w; vWorld = toM(wp.xyz); vD = d; vFloor = floorH; vH = h;
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`, /* glsl */`${CORE}
uniform sampler2D tShore; uniform vec4 uArea;
varying vec3 vWorld; varying vec4 vCol; varying float vD, vFloor, vH;
#include <fog_pars_fragment>
${WAVES}
void main() {
  float cf, lf, fade = 1.0 - vCol.b;
  float h = seaSurface(vWorld.xz, vD, vFloor, uTime, cf, lf) * fade; cf *= fade; lf *= fade;
  float water = h - vFloor;                                             // how deep the water is here, now
  if (water < 0.004) discard;                                          // dry sand: the wave has run back
  // the surface's slope from the waves (by small steps), plus the normal maps for the fine detail
  float e = 0.3, c1, c2;
  float hd = (seaSurface(vWorld.xz, vD + e, vFloor, uTime, c1, c2) - seaSurface(vWorld.xz, vD - e, vFloor, uTime, c1, c2)) / (2.0 * e);   // slope across the crests
  float hx = (seaSurface(vWorld.xz + vec2(e, 0.0), vD, vFloor, uTime, c1, c2) - seaSurface(vWorld.xz - vec2(e, 0.0), vD, vFloor, uTime, c1, c2)) / (2.0 * e);
  vec2 suv = vec2((vWorld.x - uArea.x) / (uArea.y - uArea.x), (-vWorld.z - uArea.z) / (uArea.w - uArea.z));
  vec3 sm = texture2D(tShore, suv).rgb; vec2 dirD = normalize(vec2(sm.g * 2.0 - 1.0, -(sm.b * 2.0 - 1.0)) + 1e-4);     // where 'out to sea' points (world x, z)
  vec2 grad = (dirD * hd + vec2(hx, 0.0)) * fade;
  vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));
  vec2 p = vWorld.xz;
  vec3 n = unpackN(texture2D(tWaves, p * 0.06 + vec2(0.01, 0.025) * uTime));
#if LAYERS > 1
  n = blendN(n, unpackN(texture2D(tRipples, p * 0.21 - vec2(0.02, 0.01) * uTime)));
#endif
  N = normalize(N + vec3(n.x, 0.0, n.y) * 0.35 * uNormalStrength);
  vec3 V = normalize(toM(cameraPosition) - vWorld);
  vec4 w = shadeWater(N, V, max(water, 0.0), skyAt(reflect(-V, N)));
  // foam: the breaking crest (dense), the lace it leaves (broken up as it spreads and dissolves), a thin fringe at the swash edge
  vec4 ft = texture2D(tFoam, p * 0.18 + vec2(0.0, 0.03) * uTime);
#if LACE
  float lace = lf * smoothstep(1.0 - lf, 1.0 - lf + 0.35, max(ft.r, ft.a * 0.8));
#else
  float lace = lf * 0.5;
#endif
  float fringe = smoothstep(0.09, 0.0, water) * (0.5 + 0.5 * ft.a);
  float foam = clamp(max(max(cf * (0.7 + 0.5 * ft.a), lace * 0.9), fringe) + ft.g * cf * 0.5, 0.0, 1.0);
  vec3 foamCol = uAmb * 0.65 + uSunCol * max(uSunDir.y, 0.0) * 0.85;
  w.rgb = mix(w.rgb, foamCol, foam); w.a = max(w.a, foam);
  w.a *= smoothstep(0.0, 0.03, water);                                 // a thin film at the edge, nearly clear
  gl_FragColor = w;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`, { LAYERS: q.layers, LACE: q.lace ? 1 : 0 });
}

// ------------------------------------------------------------------ the shore's ground (lessons W04.6, W05.6, W06.6)
// opts: maps { grass, sand, mud, rock } (colour textures), water: { level, tilt } (flat or falling water, for caustics),
// beach: { shoreMap, area } (wet sand follows the swash)
export function groundMaterial(tex, maps, q = QUALITY.medium, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ map: maps.grass, roughness: 0.92, metalness: 0, vertexColors: false });
  const u = { tSand: { value: maps.sand }, tMud: { value: maps.mud }, tRock: { value: maps.rock }, tCaustics: { value: tex.caustics },
    uLevel: { value: opts.water?.level ?? 0 }, uTilt: { value: opts.water?.tilt ?? 0 }, uBeach: { value: opts.beach ? 1 : 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, ENV);
    sh.vertexShader = 'uniform vec4 uFrame; attribute vec4 color;\nvarying vec4 vSplat; varying vec3 vW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSplat = color; vW = ((modelMatrix * vec4(position, 1.0)).xyz - uFrame.xyz) / uFrame.w;');
    sh.fragmentShader = `uniform sampler2D tSand, tMud, tRock, tCaustics; uniform float uLevel, uTilt, uBeach, uTime; uniform vec3 uSunDir, uSunCol;
varying vec4 vSplat; varying vec3 vW;
${WAVES}
` + sh.fragmentShader.replace('#include <map_fragment>', `
  vec2 guv = vW.xz / 4.0;
  vec4 g = texture2D(map, guv);
  g = mix(g, texture2D(tSand, guv), vSplat.r); g = mix(g, texture2D(tMud, guv), vSplat.g); g = mix(g, texture2D(tRock, guv * 0.7), vSplat.a);
  float wet = vSplat.b;
  if (uBeach > 0.5) {                  // the swash: sand is wet where the waves have just been, drying behind them
    float d = (-vW.z) - (6.0 * sin(vW.x / 18.0) + 3.0 * sin(vW.x / 7.0 + 1.0));
    float cf, lf, mx = -9.0;
    for (int i = 0; i < 3; i++) mx = max(mx, seaSurface(vW.xz, -d, vW.y, uTime - float(i) * 1.6, cf, lf));
    wet = max(wet * 0.6, smoothstep(vW.y - 0.02, vW.y + 0.12, mx));
  }
  g.rgb *= mix(1.0, 0.55, wet);
  float under = uLevel - uTilt * vW.x - vW.y;                         // how deep under the (flat or falling) water
#if CAUSTICS
  if (under > 0.0) {
    float c = min(texture2D(tCaustics, vW.xz * 0.21 + vec2(0.03, 0.02) * uTime).r, texture2D(tCaustics, vW.xz * 0.27 - vec2(0.02, 0.035) * uTime).r);
    g.rgb += uSunCol * c * 0.55 * exp(-under * 0.7) * smoothstep(0.0, 0.08, under) * max(uSunDir.y, 0.0);
  }
#endif
  diffuseColor *= g;`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.35, wet);');
  };
  m.defines = { CAUSTICS: q.caustics ? 1 : 0 };
  return m;
}

// ------------------------------------------------------------------ open water far away (the sea to the horizon, a lake beyond the scene)
export function farWaterMaterial(tex, q = QUALITY.medium, opts = {}) {
  const u = baseUniforms(tex, { glitter: q.glitter, deep: [0.02, 0.12, 0.22], shallow: [0.02, 0.12, 0.22], ...opts });
  const m = new THREE.ShaderMaterial({ uniforms: u, fog: true, transparent: false,
    vertexShader: /* glsl */`varying vec3 vWorld;
#include <fog_pars_vertex>
${FRAME}
void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = toM(wp.xyz); vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */`${CORE}
varying vec3 vWorld;
#include <fog_pars_fragment>
void main() {
  vec2 p = vWorld.xz; vec3 n = blendN(unpackN(texture2D(tWaves, p * 0.02 + vec2(0.004, 0.01) * uTime)), unpackN(texture2D(tRipples, p * 0.07 - vec2(0.01, 0.004) * uTime)));
  vec3 N = normalize(vec3(n.x, n.z * 4.0, -n.y)), V = normalize(toM(cameraPosition) - vWorld);
  vec4 w = shadeWater(N, V, 30.0, skyAt(reflect(-V, N)));
  gl_FragColor = vec4(w.rgb, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
  m.uniforms = Object.assign(m.uniforms, ENV); return m;
}

// ------------------------------------------------------------------ High: a real mirror for still water (lesson W08.4)
// Renders the scene once more, from below the water, at a fraction of the screen's size, clipped at the water: the pond
// samples it with its ripples. Only for calm water and only on High: it doubles the scene's cost.
export function makeMirror(renderer, scale = 0.5) {
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const cam = new THREE.PerspectiveCamera(), plane = new THREE.Plane(), mat = new THREE.Matrix4(), tmp = new THREE.Vector3(), tgt = new THREE.Vector3();
  return {
    texture: rt.texture,
    render(scene, camera, level, waterMesh, material) {
      const w = Math.max(64, Math.floor(renderer.domElement.width * scale)), h = Math.max(64, Math.floor(renderer.domElement.height * scale));
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      cam.copy(camera); cam.position.y = 2 * level - camera.position.y;
      camera.getWorldDirection(tmp); tgt.copy(camera.position).add(tmp); tgt.y = 2 * level - tgt.y; cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      mat.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); mat.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      material.uniforms.uMirrorMatrix.value.copy(mat); material.uniforms.tMirror.value = rt.texture; material.uniforms.uMirror.value = 1;
      plane.set(new THREE.Vector3(0, 1, 0), -level);
      const vis = waterMesh.visible, cp = renderer.clippingPlanes; waterMesh.visible = false; renderer.clippingPlanes = [plane];
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
      renderer.clippingPlanes = cp; waterMesh.visible = vis;
    },
  };
}
