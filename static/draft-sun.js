// Taurion's super power, Solar Incarnation (release 166, the owner, 11 Dec 2026: "his super attack is incarnating the sun using his other hand
// with high aoe, about 10x of usuke's super attack. the sun must be perfectly 3d"). His left hand goes up and a sun is born in it: a real
// ball, its face boiling, a corona round it; it grows over his head, he throws it at the mark, and where it comes down it bursts into a dome
// of light ten times the samurai's ring (AREA: Uzuke's burst is 2.05 squares across the middle, so this is 2.05 x the square root of 10).
// Also here: his jump attacks landing (the samurai's own are found in draft-swords.js), without anything drawn.
// The move is in his model (GeminiCode/Taurion and GPTcode/3d/out/taurion).
// (release 180) his heavy blow, let go: when he springs and when the axe is down (the move: GPTcode/3d/out/taurion/anim3/moves.py, with IAIS in draft-game.js)
const HEAVY = { go: 0.233, stop: 0.467 };
const WHO = 'taurion', MOVE = 'attack_power';
// seconds into the move: the sun is first seen, it is full, it leaves his hand
export const BORN = 0.22, FULL = 1.05, SEND = 1.3;
// how far it reaches when it bursts (map squares), how long the burst lasts, how long it flies by how far
export const AREA = 6.5;
const BURST = 1.5, GLOW = 2.6, flight = (far) => 0.38 + Math.min(0.8, Math.max(0, far) * 0.032);

const NOISE = `
vec3 m289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 m289(vec4 x){return x-floor(x*(1./289.))*289.;}vec4 pm(vec4 x){return m289(((x*34.)+1.)*x);}
vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}
float sn(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=m289(i);vec4 p=pm(pm(pm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);vec4 nr=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;
vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
float fbm(vec3 p){float f=0.,a=.5;for(int i=0;i<4;i++){f+=a*sn(p);p*=2.03;a*=.5;}return f;}
`;
// the ball: a boiling face (granules and darker cells drifting), white-hot in the middle of what faces the camera, deep gold at the rim
const FACE_V = `varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
const FACE_F = `uniform float uT;uniform float uK;varying vec3 vP;varying vec3 vN;varying vec3 vV;${NOISE}
void main(){vec3 p=normalize(vP);float g=fbm(p*3.2+vec3(0.,uT*.35,uT*.2));float c=fbm(p*9.+vec3(uT*.6,-uT*.4,uT*.5));float spots=smoothstep(.42,.7,fbm(p*1.6-vec3(uT*.08)));
float mu=clamp(dot(vN,vV),0.,1.);float heat=clamp(.55+.45*g+.25*c-.35*spots,0.,1.)*mix(.62,1.,pow(mu,.45));
vec3 deep=vec3(.9,.32,.03),gold=vec3(1.,.72,.2),hot=vec3(1.,.97,.86);vec3 col=mix(deep,gold,smoothstep(.15,.55,heat));col=mix(col,hot,clamp(smoothstep(.55,.95,heat)*.6+pow(mu,2.5)*.55,0.,1.));
col=mix(col,deep*.9,pow(1.-mu,4.)*.5);gl_FragColor=vec4(col*(.85+.3*uK),1.);}`;
// the corona: a larger shell around the ball; each point of it glows by how close the line of sight through it passes to the sun's
// middle, so it is a true glow round a ball from any side, licked by slow flames, added to what is behind it
const HALO_V = `varying vec3 vW;varying vec3 vC;varying float vR;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vC=(modelMatrix*vec4(0.,0.,0.,1.)).xyz;vR=length((modelMatrix*vec4(1.,0.,0.,0.)).xyz);gl_Position=projectionMatrix*viewMatrix*w;}`;
const HALO_F = `uniform float uT;uniform float uK;uniform float uF;varying vec3 vW;varying vec3 vC;varying float vR;${NOISE}
void main(){vec3 dir=normalize(vW-cameraPosition);float t=dot(vC-cameraPosition,dir);vec3 q=cameraPosition+dir*t;vec3 o=q-vC;float d=length(o)/(vR/uF);
float n=fbm(normalize(o)*3.+vec3(0.,0.,uT*.7));float flame=.75+.6*n;float g=d<1.?1.:exp(-(d-1.)*(5.5-2.2*flame));g*=smoothstep(uF,uF*.82,d);
float a=clamp(g*uK,0.,1.);vec3 col=mix(vec3(1.,.55,.1),vec3(1.,.9,.6),clamp(g*1.4,0.,1.));gl_FragColor=vec4(col*a*1.5,a);}`;
// the burst: a dome of light that widens to the edge of the area, brightest at its front, then thins away; under it the ground glows and scorches
const DOME_F = `uniform float uT;uniform float uK;varying vec3 vP;varying vec3 vN;varying vec3 vV;${NOISE}
void main(){float mu=abs(dot(vN,vV));float rim=pow(1.-mu,2.2);float n=.7+.45*fbm(normalize(vP)*5.+vec3(uT*1.3));float a=(.12+.88*rim)*n*uK;gl_FragColor=vec4(mix(vec3(1.,.62,.16),vec3(1.,.95,.8),rim)*a,a);}`;
const RING_V = `varying vec2 vU;void main(){vU=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const RING_F = `uniform float uT;uniform float uK;uniform float uF;varying vec2 vU;${NOISE}
void main(){float r=length(vU);if(r>1.)discard;float front=smoothstep(uF-.16,uF,r)*(1.-smoothstep(uF,uF+.03,r));float fill=(1.-smoothstep(0.,uF,r))*.55;float n=.75+.4*sn(vec3(vU*6.,uT*.8));
vec3 col=mix(vec3(1.,.55,.12),vec3(1.,.93,.75),front);float a=clamp((front*1.3+fill*n)*uK,0.,1.);gl_FragColor=vec4(col*a,a);}`;

export function createSun({ fx = null, THREE, scene, camera, aim, land, drop, hand, onBurst, onSlam = () => {}, onPass = () => {}, onCut = () => {}, warm = () => {} }) {
  const mid = (x) => Math.min(1, Math.max(0, x)), soft = (k) => k * k * (3 - 2 * k), out3 = (k) => 1 - (1 - k) ** 3;
  const ball = new THREE.SphereGeometry(1, 56, 40), half = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), disc = new THREE.CircleGeometry(1, 72); disc.rotateX(-Math.PI / 2);
  const mat = (f, o) => new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uK: { value: 1 }, uF: { value: o.f || 0 } }, vertexShader: o.v || FACE_V, fragmentShader: f, transparent: !!o.add, depthWrite: !o.add, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, side: o.side || THREE.FrontSide, ...(o.flat ? { polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 } : {}) });
  function sun() {
    const g = new THREE.Group(), face = new THREE.Mesh(ball, mat(FACE_F, {})), halo = new THREE.Mesh(ball, mat(HALO_F, { v: HALO_V, add: true, side: THREE.BackSide, f: 1.6 })), haze = new THREE.Mesh(ball, mat(HALO_F, { v: HALO_V, add: true, side: THREE.BackSide, f: 2.6 }));
    halo.scale.setScalar(1.6); haze.scale.setScalar(2.6); haze.material.uniforms.uK.value = 0.45; halo.renderOrder = 14; haze.renderOrder = 13; g.add(face, halo, haze); g.userData = { face, halo, haze }; g.visible = false; scene.add(g); return g;
  }
  function blast() {
    const dome = new THREE.Mesh(half, mat(DOME_F, { add: true, side: THREE.DoubleSide })), ring = new THREE.Mesh(disc, mat(RING_F, { v: RING_V, add: true, flat: true, side: THREE.DoubleSide }));
    dome.renderOrder = 15; ring.renderOrder = 8; dome.frustumCulled = ring.frustumCulled = false; scene.add(dome, ring); return { dome, ring };
  }
  const away = (...l) => { for (const o of l) if (o) { scene.remove(o); o.traverse((m) => { if (m.material) m.material.dispose(); }); } };
  const tint = (g, k, t) => { for (const m of Object.values(g.userData)) { m.material.uniforms.uT.value = t; } g.userData.face.material.uniforms.uK.value = k; g.userData.halo.material.uniforms.uK.value = k; g.userData.haze.material.uniforms.uK.value = 0.45 * k; };
  // one of each made ready at once, out of sight, so the first super has nothing to compile
  const kept = (() => { const s = sun(), b = blast(); s.visible = true; warm([s.userData.face, s.userData.halo, s.userData.haze, b.dome, b.ring]); scene.remove(s, b.dome, b.ring); return [s, b]; })();      // kept, not thrown away, so what was made ready stays ready
  const held = new Map(), thrown = [], bursts = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  const palm = (p, to) => { if (hand && hand(p, to)) return to; const e = p.e; return to.set(e.x, (e.other ? e.z || 0 : e.up || 0) + p.size * 1.2, e.y); };
  function grow(p, t, T) {
    let s = held.get(p); if (!s) { s = { g: sun(), t: 0 }; held.set(p, s); } s.t = t;
    const k = soft(mid((t - BORN) / (FULL - BORN))), size = p.size * (0.06 + 0.3 * k + 0.012 * Math.sin(T * 9));
    palm(p, v); s.g.position.set(v.x, v.y + size * 1.05, v.z); s.g.scale.setScalar(size); s.g.rotation.y = T * 0.4; s.g.visible = t >= BORN; tint(s.g, 0.6 + 0.4 * k, T); s.size = size; if (fx && t >= BORN * 0.5) fx.gather(p, s.g.position, k, dtNow);
  }
  function send(p, s, T) {
    held.delete(p); const e = p.e, to = aim(p).clone(), far = Math.hypot(to.x - e.x, to.z - e.y);
    thrown.push({ by: p, g: s.g, from: s.g.position.clone(), to, far, fly: flight(far), t: 0, size: s.size, peak: 0.5 + far * 0.09 });
  }
  function hit(s) {
    const x = s.to.x, z = s.to.z, g = land(x, z), b = blast(); b.t = 0; b.x = x; b.z = z; b.g = g; b.by = s.by; bursts.push(b); away(s.g);
    if (fx) fx.sunburst(x, z, AREA); if (onBurst) onBurst(x, z, s.by, x, z, AREA);
  }
  // his jump attacks: a blade that comes down out of the air hurts whoever is where it lands
  function slams(p) {
    const hit = p.hit; if (!hit) return;
    if (hit.mv === 'attack_leap2' && !hit.slam && hit.t > 0.3 && p.e.move !== 'jump') { hit.slam = true; const c = Math.cos(p.e.face), n = Math.sin(p.e.face); onSlam(p, p.e.x + c * 0.9, p.e.y + n * 0.9, hit.mv); }
    if (hit.mv === 'attack_leap1' && !hit.slam && hit.t > 0.2 && p.e.move !== 'jump') { hit.slam = true; onSlam(p, p.e.x + Math.cos(p.e.face) * 0.8, p.e.y + Math.sin(p.e.face) * 0.8, hit.mv); }
  }
  // his held heavy cut, let go: a short dash and one cut along it, hurting whoever is on that line (as the samurai's, in draft-swords.js), reaching further for his size
  const iai = new WeakMap();
  function heavy(p) {
    const hit = p.hit; if (!hit || hit.mv !== 'attack_heavy') return; const e = p.e, y = e.other ? e.z || 0 : e.up || 0, at = () => new THREE.Vector3(e.x, y + p.size * 0.5, e.y);
    let x = iai.get(p); if (!x || x.hit !== hit) { x = { hit, n: 0 }; iai.set(p, x); }
    if (!x.n && hit.t >= HEAVY.go) { x.n = 1; x.from = at(); }
    if (x.n === 1 && hit.t >= HEAVY.stop) { x.n = 2; const to = at(), u = new THREE.Vector3(Math.cos(e.face), 0, Math.sin(e.face)); if (to.distanceTo(x.from) > 5) x.from.copy(to); x.from.addScaledVector(u, -0.2); to.addScaledVector(u, 1.5); onPass(p, x.from, to); onCut(p, x.from, to); }
  }
  let T = 0, dtNow = 0;
  function update(people, dt) {
    T += dt; dtNow = dt;
    const mine = people.filter((p) => p.c.id === WHO && p.body);
    for (const p of mine) {
      slams(p); heavy(p);
      const t = p.hit && p.hit.mv === MOVE && p.acts && p.acts[MOVE] ? p.hit.t : -1, s = held.get(p);
      if (t >= 0 && t < SEND) grow(p, t, T); else if (s && t >= SEND) send(p, s, T);
    }
    for (const [p, s] of held) if (!(p.hit && p.hit.mv === MOVE && people.includes(p))) { away(s.g); held.delete(p); }
    for (let i = thrown.length - 1; i >= 0; i--) {
      const s = thrown[i]; s.t += dt; const k = mid(s.t / s.fly), e = out3(k) * 0.35 + k * 0.65, gy = land(s.to.x, s.to.z) - drop(s.to.x, s.to.z);
      v.lerpVectors(s.from, w.set(s.to.x, gy + s.size, s.to.z), e); v.y += s.peak * Math.sin(Math.PI * e);
      s.g.position.copy(v); s.g.scale.setScalar(s.size * (1 + 1.6 * e)); s.g.rotation.y = T * 0.6; tint(s.g, 1, T); if (fx) fx.fly(s, v, s.size * (1 + 1.6 * e), dt);
      if (k >= 1) { hit(s); thrown.splice(i, 1); }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i]; b.t += dt; const grow = out3(mid(b.t / 0.42)), fade = 1 - soft(mid((b.t - 0.5) / (BURST - 0.5))), glow = 1 - soft(mid((b.t - 0.2) / (GLOW - 0.2))), y = b.g - drop(b.x, b.z);
      b.dome.position.set(b.x, y, b.z); b.dome.scale.set(AREA * grow, AREA * grow * 0.62, AREA * grow); b.dome.material.uniforms.uT.value = T; b.dome.material.uniforms.uK.value = fade * (b.t < 0.06 ? b.t / 0.06 : 1);
      b.ring.position.set(b.x, y + 0.04, b.z); b.ring.scale.setScalar(AREA); b.ring.material.uniforms.uT.value = T; b.ring.material.uniforms.uF.value = Math.max(0.02, grow); b.ring.material.uniforms.uK.value = glow;
      if (b.t > GLOW) { away(b.dome, b.ring); bursts.splice(i, 1); }
    }
  }
  return { update, kept, count: () => ({ held: held.size, thrown: thrown.length, bursts: bursts.length }) };
}
