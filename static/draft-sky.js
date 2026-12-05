// The Draft Game's sky (release 73), from the Sky Library (Draft Game Assets/Sky Library, made in the Sky Tutorials
// S01-S14). The owner: "a realistic 3D sky system ... daytime and nighttime skies with realistic lighting, clouds,
// atmospheric depth, sunlight, moonlight, stars, and natural transitions ... a complete day-night cycle ... adjustable
// cycle speed". Everything is drawn round the camera (it never gets nearer):
//   sky dome      the Blender sky (Multiple Scattering) baked into tables: 40 sun heights x 48 directions from the sun x
//                 32 view heights (sky_lut_clear / _hazy), so sunrise, noon, sunset and twilight are the real sky's colours;
//                 the sun disc; the night (navy gradient, airglow, the Milky Way turning with the stars)
//   stars         4,000 stars (catalogue: magnitude, colour), turning about the pole through the night
//   moon          lit by the sun's real direction, so its phase is always right
//   cloud layer   cirrus / stratus / small scattered / overcast (one seamless texture, drifting with the wind)
//   cumulus       volumetric clouds rendered in Blender three ways (front-lit, back-lit, sky-lit), lit here by the
//                 sun's and sky's colours of the moment: white at noon, gold and pink at sunset, grey under overcast
//   the world's light   the sun (or the moon at night), the sky light, the fog colour = the sky at the horizon
// About 6 draw calls, ~2,500 triangles, no reflections, no shadow maps. The see-through parts (stars, moon, clouds) are
// drawn after the world, so they test its depth: a tree in front always hides them.
import * as THREE from 'three';

const BASE = '/static/draft-sky/', V = '?v=1';
const DEG = Math.PI / 180;
export const WEATHERS = {
  // cloud cover per layer (0..1), cumulus count, haze (0 clear sky table .. 1 hazy), sun dimming, fog (near, far)
  clear: { cirrus: 0.12, stratus: 0, scattered: 0, overcast: 0, cumulus: 0, haze: 0.05, sun: 1.0, fog: [45, 230] },
  fair: { cirrus: 0.35, stratus: 0, scattered: 0.22, overcast: 0, cumulus: 16, haze: 0.2, sun: 1.0, fog: [45, 220] },
  cloudy: { cirrus: 0.2, stratus: 0.5, scattered: 0.55, overcast: 0, cumulus: 26, haze: 0.45, sun: 0.75, fog: [40, 200] },
  overcast: { cirrus: 0, stratus: 0.6, scattered: 0, overcast: 0.92, cumulus: 0, haze: 0.75, sun: 0.22, fog: [32, 170] },
  hazy: { cirrus: 0.25, stratus: 0, scattered: 0, overcast: 0, cumulus: 6, haze: 1.0, sun: 0.7, fog: [30, 160] },
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// (5 Dec 2026) the world's even light (no sun or moon direction, no sky tint): its strength by day and by night,
// and how much of it the water takes as its sky light. Set so the town is about as bright as it was at midday.
export const FLAT = true, FLAT_DAY = 1.75, FLAT_NIGHT = 0.32, FLAT_WATER = 0.5;

export async function startSky({ scene, camera, renderer, hemi, sun, lat = 35, quality = 'high' }) {
  const [tables, cloudInfo, starBuf] = await Promise.all([
    fetch(BASE + 'sky_tables.json' + V).then((r) => r.json()), fetch(BASE + 'cloud_sprites.json' + V).then((r) => r.json()),
    fetch(BASE + 'stars.bin' + V).then((r) => r.arrayBuffer())]);
  const tl = new THREE.TextureLoader(), waits = [];
  const tex = (f, srgb, rep) => { let t; waits.push(new Promise((ok) => { t = tl.load(BASE + f + V, ok, undefined, ok); })); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const lutClear = tex('sky_lut_clear.png'), lutHazy = tex('sky_lut_hazy.png');
  for (const t of [lutClear, lutHazy]) { t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; }
  const tCloud = tex('cloud_layers.webp', false, true), tSprites = tex('cloud_sprites.webp'), tMoon = tex('moon_albedo.webp', true), tMilky = tex('milkyway.webp', true);
  tMilky.wrapS = THREE.RepeatWrapping;
  const Ly = tables.layout, NS = Ly.n_sun, el2k = (e) => (NS - 1) * Math.pow(Math.min(1, Math.max(0, (e - Ly.sun_lo) / Ly.sun_span)), 1 / Ly.sun_pow);
  const R = camera.far * 0.9;                                                // everything sits just inside the far plane

  // ------------------------------------------------------------------ uniforms shared by the sky's parts
  const U = {
    uLutA: { value: lutClear }, uLutB: { value: lutHazy }, uHaze: { value: 0 }, uRows: { value: new THREE.Vector4() }, uScale: { value: new THREE.Vector4() },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, -1, 0) }, uExpo: { value: 0.12 }, uNight: { value: 0 },
    uSunCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uMoonI: { value: 0 },
    uStarRot: { value: new THREE.Matrix3() }, uMilky: { value: tMilky }, uTime: { value: 0 }, uCloudTex: { value: tCloud }, uWind: { value: new THREE.Vector2() },
    uCov: { value: new THREE.Vector4() }, uSprites: { value: tSprites }, uCloudDim: { value: 1 }, uGlow: { value: new THREE.Color() },
  };
  const LUT_GLSL = `
uniform sampler2D uLutA, uLutB; uniform float uHaze; uniform vec4 uRows, uScale;   // rows: k0, k1, fraction; scale: A k0, A k1, B k0, B k1
vec3 lutAt(sampler2D t, float k, float u, float j) { return pow(texture2D(t, vec2(u, (k * ${Ly.n_view.toFixed(1)} + j + 0.5) / ${(NS * Ly.n_view).toFixed(1)})).rgb, vec3(${Ly.gamma.toFixed(3)})); }
vec3 skyRadiance(vec3 d, vec3 s) {
  float ve = degrees(asin(clamp(d.y, -1.0, 1.0)));
  float j = clamp(${(Ly.n_view - 1).toFixed(1)} * sqrt(max(ve - (${Ly.view_lo.toFixed(3)}), 0.0) / ${Ly.view_span.toFixed(3)}), 0.0, ${(Ly.n_view - 1).toFixed(1)});
  vec2 dh = d.xz, sh = s.xz; float az = (length(dh) > 1e-4 && length(sh) > 1e-4) ? acos(clamp(dot(normalize(dh), normalize(sh)), -1.0, 1.0)) : 1.5708;
  float u = (az / 3.14159265 * ${(Ly.n_az - 1).toFixed(1)} + 0.5) / ${Ly.n_az.toFixed(1)};
  vec3 a = mix(lutAt(uLutA, uRows.x, u, j) * uScale.x, lutAt(uLutA, uRows.y, u, j) * uScale.y, uRows.z);
  vec3 b = mix(lutAt(uLutB, uRows.x, u, j) * uScale.z, lutAt(uLutB, uRows.y, u, j) * uScale.w, uRows.z);
  return mix(a, b, uHaze);
}
vec3 expose(vec3 r, float e) { return vec3(1.0) - exp(-r * e); }`;

  // ------------------------------------------------------------------ 1. the sky dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `${LUT_GLSL}
uniform vec3 uSun, uMoon, uSunCol; uniform float uExpo, uNight, uMoonI, uTime, uCloudDim; uniform mat3 uStarRot; uniform sampler2D uMilky;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir); float up = max(d.y, 0.0);
  vec3 col = expose(skyRadiance(d, uSun), uExpo);
  // the sun's disc (0.53 degrees, shown a little larger), its edge darker than its middle
  float cs = dot(d, uSun), a = acos(clamp(cs, -1.0, 1.0)) / (0.6 * 0.0174533);
  if (a < 1.0) col += uSunCol * (1.0 - 0.45 * (1.0 - sqrt(1.0 - a * a))) * 6.0 * uCloudDim * smoothstep(-0.02, 0.01, uSun.y);
  // the night: navy overhead, paler low down, a faint airglow at the horizon, the Milky Way, the moon's glow
  vec3 nz = vec3(0.006, 0.011, 0.032), nh = vec3(0.034, 0.042, 0.066);
  vec3 night = mix(nh, nz, smoothstep(0.0, 0.55, up)) + vec3(0.02, 0.026, 0.018) * exp(-up * 14.0);
  vec3 sd = uStarRot * d; vec3 bd = vec3(sd.x, -sd.z, sd.y);                         // game frame -> the Milky Way picture's frame
  vec2 mu = vec2(atan(bd.y, bd.x) / 6.2831853 + 0.5, asin(clamp(bd.z, -1.0, 1.0)) / 3.14159265 + 0.5);
  night += texture2D(uMilky, mu).rgb * 0.11 * smoothstep(0.0, 0.25, up);
  float cm = dot(d, uMoon); night += vec3(0.05, 0.06, 0.08) * uMoonI * (exp((cm - 1.0) * 60.0) * 2.0 + exp((cm - 1.0) * 6.0) * 0.6);
  night *= 0.75 + 0.6 * uMoonI;                                                        // a moonlit night is a lighter blue
  col += night * uNight;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  }));
  dome.renderOrder = -1000; dome.frustumCulled = false; scene.add(dome);

  // ------------------------------------------------------------------ 2. the stars (turning about the celestial pole)
  const st = new Float32Array(starBuf), NST = st.length / 7, sp = new Float32Array(NST * 3), sm = new Float32Array(NST), sc = new Float32Array(NST * 3);
  for (let i = 0; i < NST; i++) { const o = i * 7; sp[i * 3] = st[o] * R * 0.97; sp[i * 3 + 1] = st[o + 2] * R * 0.97; sp[i * 3 + 2] = -st[o + 1] * R * 0.97; sm[i] = st[o + 3]; sc.set([st[o + 4], st[o + 5], st[o + 6]], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('mag', new THREE.BufferAttribute(sm, 1)); sg.setAttribute('scol', new THREE.BufferAttribute(sc, 3));
  const pxr = Math.min(devicePixelRatio || 1, 2);
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute float mag; attribute vec3 scol; uniform float uNight, uTime, uCloudDim; varying vec3 vC; varying float vA;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0); vec3 d = normalize(wp.xyz - cameraPosition);
  float b = pow(2.512, -mag);                                                    // each magnitude 2.512 times fainter
  float tw = 0.85 + 0.15 * sin(uTime * (2.0 + fract(position.x * 0.013) * 3.0) + position.z);   // a gentle twinkle
  vA = clamp(b * 2.2, 0.0, 1.0) * uNight * tw * smoothstep(0.0, 0.18, d.y) * uCloudDim;           // stars dim near the horizon
  vC = mix(vec3(1.0), scol, 0.55);
  gl_PointSize = clamp(${(2.2 * pxr).toFixed(2)} - mag * ${(0.28 * pxr).toFixed(2)}, ${(1.0 * pxr).toFixed(2)}, ${(3.6 * pxr).toFixed(2)});
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
    fragmentShader: `varying vec3 vC; varying float vA;
void main() { vec2 p = gl_PointCoord - 0.5; float f = smoothstep(0.5, 0.15, length(p)); if (vA * f < 0.003) discard; gl_FragColor = vec4(vC * vA * f, 1.0);
  #include <colorspace_fragment>
}`,
  }));
  stars.renderOrder = -990; stars.frustumCulled = false; scene.add(stars);

  // ------------------------------------------------------------------ 3. the moon (lit by the sun: the phase is never wrong)
  const moonR = R * Math.tan(0.26 * DEG) * 2.4;                              // its real size x 2.4 (a common game choice: it reads)
  const moon = new THREE.Mesh(new THREE.SphereGeometry(moonR, 24, 16), new THREE.ShaderMaterial({
    uniforms: Object.assign({ uMap: { value: tMoon } }, U), transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `varying vec3 vN; varying vec2 vUv; void main() { vN = normalize(mat3(modelMatrix) * normal); vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uSun; uniform float uNight, uCloudDim; varying vec3 vN; varying vec2 vUv;
void main() {
  vec3 alb = texture2D(uMap, vUv).rgb;
  float l = max(dot(normalize(vN), uSun), 0.0); l = l + 0.015;                     // + a faint earthshine on the dark part
  float vis = mix(0.22, 1.0, uNight) * uCloudDim;                                  // pale in a blue sky, bright at night
  gl_FragColor = vec4(alb * l * vec3(0.95, 0.96, 1.0) * 1.35 * vis, 1.0);
  #include <colorspace_fragment>
}`,
  }));
  moon.renderOrder = -980; moon.frustumCulled = false; scene.add(moon);

  // ------------------------------------------------------------------ 4. the cloud layer (cirrus, stratus, scattered, overcast)
  const layer = new THREE.Mesh(new THREE.SphereGeometry(R * 0.95, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: true, fog: false,
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D uCloudTex; uniform vec2 uWind; uniform vec4 uCov; uniform vec3 uSun, uSunCol, uAmb, uHor, uGlow; uniform float uNight, uMoonI;
varying vec3 vDir;
float hg(float c, float g) { return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) / 12.566; }
void main() {
  vec3 d = normalize(vDir); if (d.y < 0.005) discard;
  vec2 p = d.xz / (d.y + 0.08);                                                  // the layer is a flat sheet overhead
  vec4 hi = texture2D(uCloudTex, p * 0.16 + uWind * 0.6), lo = texture2D(uCloudTex, p * 0.26 + uWind);
  float dc = clamp(hi.r * uCov.x * 2.6, 0.0, 1.0);                                // cirrus: high, thin
  float ds = smoothstep(1.0 - uCov.y - 0.25, 1.0 - uCov.y + 0.25, lo.g) * min(1.0, uCov.y * 1.6);
  float dsc = clamp(lo.b * uCov.z * 2.4, 0.0, 1.0);
  float dov = smoothstep(0.15, 0.7, lo.a + uCov.w - 0.45) * uCov.w;
  float D = 1.0 - (1.0 - dc) * (1.0 - ds) * (1.0 - dsc) * (1.0 - dov);
  D *= smoothstep(0.0, 0.16, d.y);
  if (D < 0.004) discard;
  float c = dot(d, uSun), thick = max(ds, dov);
  vec3 lit = uAmb * (0.95 - 0.45 * thick) + uSunCol * (0.45 + 9.0 * hg(c, 0.55)) * (1.0 - 0.6 * thick) * smoothstep(-0.08, 0.05, uSun.y);
  lit += uGlow * (0.55 + 4.0 * hg(c, 0.4)) * (1.0 - 0.4 * thick);                   // sunrise and sunset: gold and pink undersides
  lit += vec3(0.035, 0.04, 0.055) * uNight * (0.4 + uMoonI);                     // moonlit at night
  lit = mix(uHor, lit, smoothstep(0.0, 0.45, d.y) * 0.75 + 0.25);                // far away the clouds take the horizon's colour
  gl_FragColor = vec4(lit, D);
  #include <colorspace_fragment>
}`,
  }));
  layer.renderOrder = -970; layer.frustumCulled = false; scene.add(layer);

  // ------------------------------------------------------------------ 5. cumulus (Blender volumes, lit three ways)
  const MAXC = 30, cg = new THREE.PlaneGeometry(1, 1);
  const aDir = new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 4), 4), aCell = new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 2), 2);
  cg.setAttribute('aDir', aDir); cg.setAttribute('aCell', aCell);
  const cum = new THREE.InstancedMesh(cg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aDir; attribute vec2 aCell; varying vec2 vUv; varying vec3 vD;
void main() {
  vec3 c = cameraPosition + aDir.xyz * ${(R * 0.9).toFixed(1)};                   // the cloud's middle, on a sphere round the camera
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), aDir.xyz)), up = vec3(0.0, 1.0, 0.0);
  float s = aDir.w * ${(R * 0.9).toFixed(1)};
  vec3 wp = c + (right * position.x * s + up * (position.y + 0.42) * s);            // upright (square, as rendered), facing the camera across
  vD = normalize(wp - cameraPosition);
  vUv = (aCell + vec2(position.x + 0.5, position.y + 0.5)) / vec2(4.0, 2.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`,
    fragmentShader: `uniform sampler2D uSprites; uniform vec3 uSun, uSunCol, uAmb, uHor, uGlow; uniform float uNight, uMoonI; varying vec2 vUv; varying vec3 vD;
void main() {
  vec4 t = texture2D(uSprites, vUv); if (t.a < 0.01) discard;
  float c = dot(vD, uSun);                                                         // sun behind the cloud: its edges glow
  float back = smoothstep(-0.1, 0.9, c), front = 1.0 - back;
  float sunUp = smoothstep(-0.06, 0.06, uSun.y);
  vec3 lit = uSunCol * (t.r * front * 1.25 + t.g * back * 1.1) * sunUp + uAmb * t.b * 0.95 + vec3(0.03, 0.035, 0.05) * uNight * (0.3 + uMoonI);
  lit += uGlow * (t.r * front * 0.9 + t.g * back * 1.6 + t.b * 0.35);              // a low sun: the clouds glow gold, pink, then rose-grey
  lit = mix(uHor, lit, smoothstep(0.0, 0.3, vD.y) * 0.7 + 0.3);                  // low clouds fade into the horizon
  gl_FragColor = vec4(lit, t.a * smoothstep(0.0, 0.06, vD.y));
  #include <colorspace_fragment>
}`,
  }), MAXC);
  cum.renderOrder = -960; cum.frustumCulled = false; cum.count = 0; scene.add(cum);
  const cRng = (() => { let s = 1234567; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296; })();
  const clouds = Array.from({ length: MAXC }, () => ({ az: cRng() * Math.PI * 2, el: 3 + Math.pow(cRng(), 1.6) * 28, cell: Math.floor(cRng() * 8), s: 0.85 + cRng() * 0.4 }));
  const tmpM = new THREE.Matrix4();

  // ------------------------------------------------------------------ the clock and the weather
  const S = { time: 10, speed: 24, weather: 'fair', day: 0, moonAge: 10.5, wind: new THREE.Vector2() };
  const W = Object.assign({}, WEATHERS.fair), WT = WEATHERS;
  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(), tmp = new THREE.Vector3(), cSun = new THREE.Color(), cAmb = new THREE.Color(), cHor = new THREE.Color();
  const ENVO = { dir: new THREE.Vector3(0, 1, 0), sunCol: new THREE.Color(), amb: new THREE.Color(), hor: new THREE.Color(), zen: new THREE.Color() };   // (release 76) for the water
  const pole = new THREE.Vector3(0, Math.sin(lat * DEG), -Math.cos(lat * DEG)), qStar = new THREE.Quaternion();
  const dirOf = (el, az, out) => out.set(-Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));     // az 0 = south (+z), + = west (-x)
  function solar(hourAngle, dec, out) {
    const la = lat * DEG, el = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(hourAngle));
    const az = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(la) - Math.tan(dec) * Math.cos(la));
    return dirOf(el, az, out);
  }
  const tab = (name, w, e) => {                                              // a table value at a sun height (deg), as [r, g, b]
    const k = el2k(e), k0 = Math.floor(Math.min(k, NS - 2)), f = k - k0, a = tables.weathers[w][name][k0], b = tables.weathers[w][name][k0 + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };
  const blendT = (name, e, h) => { const a = tab(name, 'clear', e), b = tab(name, 'hazy', e); return [a[0] + (b[0] - a[0]) * h, a[1] + (b[1] - a[1]) * h, a[2] + (b[2] - a[2]) * h]; };
  let first = true;
  function update(dt) {
    U.uTime.value += dt;
    if (S.speed > 0) { S.time += (dt * 24) / (S.speed * 60); if (S.time >= 24) { S.time -= 24; S.day++; S.moonAge = (S.moonAge + 1) % 29.53; } }
    // the weather eases from one to the next (a minute of game time), never jumps
    const target = WT[S.weather] || WT.fair, k = first ? 1 : Math.min(1, dt * 0.6);
    for (const key of ['cirrus', 'stratus', 'scattered', 'overcast', 'cumulus', 'haze', 'sun']) W[key] += (target[key] - W[key]) * k;
    W.fog = target.fog; first = false;
    S.wind.x += dt * 0.0016; S.wind.y += dt * 0.0006;
    // the sun and the moon (lessons S03.1, S10.3)
    const dec = 23.44 * DEG * Math.sin(0.9856 * DEG * (172 - 81)), H = 15 * DEG * (S.time - 12);
    solar(H, dec, sunDir); solar(H - 12.19 * DEG * S.moonAge, dec * Math.cos((2 * Math.PI * S.moonAge) / 29.53), moonDir);   // with the sun at new moon, opposite at full
    const se = Math.asin(sunDir.y) / DEG, me = Math.asin(moonDir.y) / DEG;
    // the sky table rows for this sun height, both weathers
    const kk = el2k(se), k0 = Math.floor(Math.min(kk, NS - 2));
    U.uRows.value.set(k0, k0 + 1, kk - k0, 0);
    const sA = tables.weathers.clear.scale, sB = tables.weathers.hazy.scale; U.uScale.value.set(sA[k0], sA[k0 + 1], sB[k0], sB[k0 + 1]);
    const haze = Math.min(1, W.haze); U.uHaze.value = haze;
    // exposure: the eye adapts (bright noon and dim dusk look alike), up to a limit, then night falls
    const amb = blendT('ambient', se, haze), ya = lum(amb), expo = Math.min(4.0, 0.58 / Math.max(ya, 1e-4));
    U.uExpo.value = expo;
    const night = 1 - smooth(-14, -4, se); U.uNight.value = night;
    const illum = 0.5 - 0.5 * Math.cos((2 * Math.PI * S.moonAge) / 29.53), moonUp = smooth(-2, 6, me);
    U.uMoonI.value = illum * moonUp; U.uSun.value.copy(sunDir); U.uMoon.value.copy(moonDir);
    // colours of the moment (in the sky's exposure)
    const T = blendT('sun', se, haze), tm = Math.max(T[0], T[1], T[2], 1e-4);
    cSun.setRGB(T[0] / tm, T[1] / tm, T[2] / tm).multiplyScalar(Math.min(1, lum(T) * 1.25) * W.sun);
    const ex = (c) => 1 - Math.exp(-c * expo);
    cAmb.setRGB(ex(amb[0]), ex(amb[1]), ex(amb[2])).lerp(new THREE.Color(0.42, 0.43, 0.46), Math.min(1, W.overcast));
    const hz = blendT('horizon', se, haze); cHor.setRGB(ex(hz[0]), ex(hz[1]), ex(hz[2]));
    cHor.lerp(new THREE.Color(0.034, 0.042, 0.066).multiplyScalar(0.75 + 0.6 * illum * moonUp), night);
    cHor.lerp(new THREE.Color(0.5, 0.51, 0.53).multiplyScalar(cAmb.r * 1.3 + 0.05), W.overcast * 0.85);
    U.uSunCol.value.copy(cSun); U.uAmb.value.copy(cAmb); U.uHor.value.copy(cHor);
    // (release 76) the sky overhead, for the water's reflection: the table's zenith in the sky's exposure, dark at night, grey under overcast
    const zt = blendT('zenith', se, haze); ENVO.zen.setRGB(ex(zt[0]), ex(zt[1]), ex(zt[2]));
    ENVO.zen.lerp(new THREE.Color(0.012, 0.016, 0.034).multiplyScalar(0.75 + 0.6 * illum * moonUp), night).lerp(cHor, Math.min(1, W.overcast) * 0.85);
    // the glow of a low sun on clouds (up to 6 degrees below the horizon: clouds high up still catch it)
    const glow = smooth(-6, -0.5, se) * (1 - smooth(4, 14, se)) * W.sun;
    const Tg = blendT('sun', Math.max(se, 0.5), haze), tg = Math.max(Tg[0], Tg[1], Tg[2], 1e-4);       // the sun's colour as it last was, once it has set
    U.uGlow.value.setRGB(Tg[0] / tg, Math.pow(Tg[1] / tg, 1.3) * 0.85, Math.pow(Tg[2] / tg, 1.6) * 0.75).multiplyScalar(0.55 * glow * (1 - 0.7 * Math.min(1, W.overcast)));
    U.uCov.value.set(W.cirrus, W.stratus, W.scattered, W.overcast); U.uWind.value.copy(S.wind);
    U.uCloudDim.value = 1 - 0.9 * Math.min(1, W.overcast);                    // the sun, moon and stars hidden behind overcast
    // the stars turn about the pole (a full turn a day)
    qStar.setFromAxisAngle(pole, -((S.time / 24) + S.day * 0.00274) * Math.PI * 2); stars.quaternion.copy(qStar);
    U.uStarRot.value.setFromMatrix4(tmpM.makeRotationFromQuaternion(qStar.clone().invert()));
    // ---------------------------------------------------------------- the world's light (lesson S14.5)
    const sunI = 2.0 * smooth(-2, 6, se) * Math.min(1, lum(T) * 1.3) * W.sun;
    const moonI = 0.32 * illum * moonUp * smooth(-2, -8, se) * (1 - 0.8 * W.overcast);
    const useMoon = se < -3 && moonI > 0.001;
    const L = useMoon ? moonDir : sunDir;
    sun.position.copy(L).multiplyScalar(100); sun.target.position.set(0, 0, 0);
    const day = smooth(-6, 4, se);
    if (FLAT) {
      // (5 Dec 2026, the owner: "remove the environment lighting adapting to the sunlight, moon light and atmosphere ...
      // just retain the lamp and lighting fixtures ... night still dim ... sun shadows removed, except the fixed shadow
      // of each item") the world is lit by one even, neutral light: no sun or moon direction (so no shaded side and
      // no sun shadow), no sky tint, no weather. Its strength follows the day: full by day, FLAT_NIGHT at night,
      // a smooth dusk between. The sky above still changes as before; lamps and lit windows add their own light.
      sun.intensity = 0;
      const lvl = FLAT_NIGHT + (FLAT_DAY - FLAT_NIGHT) * day;
      hemi.color.setRGB(1, 1, 1); hemi.groundColor.setRGB(1, 1, 1); hemi.intensity = lvl;
    } else {
      sun.intensity = useMoon ? moonI : sunI;
      if (useMoon) sun.color.setRGB(0.62, 0.72, 1.0); else sun.color.setRGB(T[0] / tm, T[1] / tm, T[2] / tm);      // white at noon, gold low down
      hemi.color.copy(cAmb).lerp(new THREE.Color(0.45, 0.55, 0.85), night * 0.7);
      hemi.groundColor.setRGB(0.3, 0.28, 0.2).multiplyScalar(0.4 + 0.6 * day);
      hemi.intensity = 0.24 + 0.08 * illum * moonUp + (0.95 - 0.24) * day * (1 - 0.15 * W.overcast);
    }
    scene.environmentIntensity = 0.08 + 0.42 * day;
    // (release 76) the light the water sees: the sun's (or the moon's) direction and colour, the sky's light, horizon and zenith
    ENVO.dir.copy(L); ENVO.sunCol.copy(sun.color).multiplyScalar(sun.intensity / 2); ENVO.amb.copy(hemi.color).multiplyScalar(FLAT ? hemi.intensity * FLAT_WATER : hemi.intensity); ENVO.hor.copy(cHor);
    if (scene.fog) { scene.fog.color.copy(cHor); scene.fog.near = W.fog[0]; scene.fog.far = W.fog[1]; }
    // cumulus: as many as the weather has, each lit by the light of the moment
    const n = Math.round(Math.min(MAXC, W.cumulus));
    for (let i = 0; i < n; i++) {
      const c = clouds[i], az = c.az + S.wind.x * 0.5, el = c.el * DEG;
      aDir.setXYZW(i, Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az), (0.16 + 0.22 * (c.el / 31)) * c.s);
      aCell.setXY(i, c.cell % 4, Math.floor(c.cell / 4)); cum.setMatrixAt(i, tmpM.identity());
    }
    cum.count = n; cum.visible = n > 0; aDir.needsUpdate = aCell.needsUpdate = true;
  }
  function follow(cam) { for (const o of [dome, stars, layer]) o.position.copy(cam.position); moon.position.copy(cam.position).addScaledVector(moonDir, R * 0.93); moon.lookAt(cam.position); }
  await Promise.all(waits);
  update(0);
  return {
    update(dt, cam) { update(dt); follow(cam); },
    state: S,
    env: () => ENVO,
    set(o) { Object.assign(S, o); },
    period() { const se = Math.asin(sunDir.y) / DEG; return se > 12 ? 'day' : se > -4 ? (S.time < 12 ? 'dawn' : 'sunset') : 'night'; },
    info: () => ({ time: +S.time.toFixed(2), weather: S.weather, sunElev: +(Math.asin(sunDir.y) / DEG).toFixed(1), moonElev: +(Math.asin(moonDir.y) / DEG).toFixed(1), moonAge: +S.moonAge.toFixed(1), expo: +U.uExpo.value.toFixed(3), night: +U.uNight.value.toFixed(2) }),
  };
}
