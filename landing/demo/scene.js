// Ink-style 3D night drive. Everything is white ink on black: heavy outer contours, thin inner lines,
// hatched tone for volume. Scenery only exists where light or the truck's surroundings reveal it.
import * as THREE from '../vendor/three.module.min.js';
import { drawPanels, drawLabel } from './art.js';

const { abs, sin, cos, tan, atan2, hypot, min, max, floor, exp, PI } = Math;
const TAU = PI * 2, DEG = PI / 180;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const S = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rng = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- the world: one road along +x, metres ----------
const FORK = 1440, B0 = 770, B1 = 1160, WATER = -5, LANE = -2.6, LAMP_STEP = 30;
const turn = (x, R, m) => { const t = max(x - FORK, 0), k = m * R; return t < k ? t * t / (2 * R) : m * t - m * k / 2; };
const roadZ = x => 22 * S(60, 220, x) * sin((x - 60) / 120) * (1 - S(560, 700, x)) - turn(x, 330, .36);
const branchZ = x => turn(x, 420, .34);
const elev = x => 5 * (S(640, 770, x) - S(1160, 1290, x));
const slope = x => (roadZ(x + .5) - roadZ(x - .5));
const bankWob = z => (10 * sin(z * .05) + 5 * sin(z * .13 + 1)) * S(10, 30, abs(z));

// the same world, plus the light it is seen by, for the shaders
const COMMON = /* glsl */`
uniform vec3 uTruck,uHub; uniform vec2 uFwd; uniform float uHead, uLamp, uBranch, uTime, uBase, uGlow;
float turnf(float x,float R,float m){ float t=max(x-${FORK}.,0.),k=m*R; return t<k ? t*t/(2.*R) : m*t-m*k*.5; }
float roadZ(float x){ return 22.*smoothstep(60.,220.,x)*sin((x-60.)/120.)*(1.-smoothstep(560.,700.,x))-turnf(x,330.,.36); }
float branchZ(float x){ return turnf(x,420.,.34); }
float beam(vec2 w,float spread){ // the headlights, as light on whatever stands at w
  vec2 r=w-uTruck.xz; float f=dot(r,uFwd)-4.3, s=dot(r,vec2(-uFwd.y,uFwd.x));
  if(f<0.) return 0.;
  float wd=.75+spread*f; float a=exp(-pow((s-.8)/wd,2.))+exp(-pow((s+.8)/wd,2.));
  return a*smoothstep(0.,5.,f)*exp(-f/24.)*.8*uHead; }
float stand(vec3 w){ vec2 r=w.xz-vec2(-9.,-5.); vec2 q=w.xz-uHub.xy; return uLamp*exp(-dot(r,r)/230.)+uHub.z*exp(-dot(q,q)/190.); }
float onAhead(float x){ return smoothstep(170.,120.,x-uTruck.x)*smoothstep(-190.,-90.,x-uTruck.x); }
float reveal(vec3 w,vec2 R){ vec2 r=w.xz-uTruck.xz; float f=dot(r,uFwd), s=dot(r,vec2(-uFwd.y,uFwd.x));
  return uBase*(1.-smoothstep(R.x,R.y,length(vec2(f>0.?f*.62:f*1.15,s)))); }
`;
const U = {
  uHub: { value: new THREE.Vector3() },
  uTruck: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector2(1, 0) }, uHead: { value: 0 }, uLamp: { value: 1 },
  uBranch: { value: 1 }, uTime: { value: 0 }, uPaint: { value: 0 }, uBase: { value: 1 }, uGlow: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
  uPx: { value: 1 }, uDraw: { value: 0 }, uRef: { value: 18 }, uFov: { value: 1 },
};
// mode: how a thing is lit. 0 truck (always lit), 1 scenery (revealed near the truck), 2 own fade (uOwn)
const LIT = /* glsl */`
uniform float uMode, uOwn, uClip, uSag; uniform vec2 uR;
vec3 sag(vec3 p){ if(uSag<-50.) return p; float low=min(p.y,2.74+(p.y-2.74)*.1); return vec3(p.x,mix(low,p.y,smoothstep(uSag-.35,uSag+.45,p.x)),p.z); }
float litAt(vec3 w){ if(uMode<.5) return 1.; if(uMode<1.5) return min(1.,(reveal(w,uR)+beam(w.xz,.2)*1.3+stand(w)*.9)*uOwn); return uOwn*smoothstep(1.,15.,w.y); }
`;
const mat = (o, u) => new THREE.ShaderMaterial({ ...o, uniforms: { ...U, uMode: { value: 1 }, uOwn: { value: 1 }, uClip: { value: -99 }, uSag: { value: -99 }, uR: { value: new THREE.Vector2(30, 80) }, ...u } });

// surfaces: black with a soft tone and engraved hatching, so every form reads as a volume
const fillMat = (u = {}, map) => mat({
  side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2,
  vertexShader: COMMON + LIT + `attribute vec3 col; varying vec3 vW,vO,vN,vC; varying vec2 vU; varying float vL,vS; uniform float uPaint;
    void main(){ vS=uMode<.5?smoothstep(0.,.3,uPaint*1.4-(4.6-position.x)/9.):0.; vO=position; vec4 w=modelMatrix*vec4(sag(position),1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vC=col; vU=uv; vL=litAt(vW); gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: COMMON + `uniform float uDraw; uniform sampler2D uInk,uArtCol; uniform float uArt,uHatch,uClip; varying vec3 vW,vO,vN,vC; varying vec2 vU; varying float vL,vS;
    void main(){ if(vO.x<uClip) discard;
      vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
      vec3 V=normalize(cameraPosition-vW);
      float key=max(dot(n,normalize(vec3(.35,.72,.6))),0.), rim=pow(1.-max(dot(n,V),0.),3.);
      float c=(vO.x+vO.y*1.15+vO.z*.9)*9., fw=fwidth(c);
      float th=mix(.04,.4,smoothstep(.1,.85,key));
      float h=smoothstep(th+fw,th-fw,abs(fract(c)-.5)*2.)*smoothstep(.9,.25,fw);
      float tone=.012+.085*key+.05*rim+h*uHatch*.17*smoothstep(.05,.5,key);
      float drawn=smoothstep(0.,.35,uDraw*1.5-(4.6-vO.x)/9.);
      vec3 ink=vec3(tone);
      vec3 paint=vC;
      if(uArt>0.){ vec3 t=texture2D(uInk,vU).rgb; ink=t*(.66+.5*key)+tone*.35*(1.-t); paint=texture2D(uArtCol,vU).rgb; }
      float lamp=beam(vW.xz,.2)*max(dot(n,vec3(-uFwd.x,.1,-uFwd.y)),.15);
      vec3 solid=paint*(vec3(.2,.21,.26)*(.6+key)+vec3(.82,.84,.92)*key*.85+vec3(1.,.72,.42)*(stand(vW)*.55+lamp))+rim*vec3(.1,.11,.14);
      gl_FragColor=vec4(mix(ink*drawn+vec3(1.,.82,.58)*lamp*.35,solid,vS)*vL,1.); }`,
}, { uHatch: { value: 1 }, uArt: { value: map ? 1 : 0 }, uInk: { value: map?.[0] || null }, uArtCol: { value: map?.[1] || null }, ...u });

// outer contour: the back faces pushed out along smooth normals by a constant pixel width
const hullMat = (u = {}) => mat({
  side: THREE.BackSide,
  vertexShader: COMMON + LIT + `uniform vec2 uRes; uniform float uPx,uRef,uDraw; attribute vec3 sn; attribute float hw; varying float vL,vD;
    void main(){ vec4 w=modelMatrix*vec4(sag(position),1.); vL=position.x<uClip?0.:litAt(w.xyz); vec4 p=projectionMatrix*viewMatrix*w;
      vec4 q=projectionMatrix*viewMatrix*vec4(w.xyz+mat3(modelMatrix)*sn*.05,1.);
      vec2 d=(q.xy/q.w-p.xy/p.w)*uRes; float l=length(d); d=l>1e-4?d/l:vec2(0.);
      p.xy+=d*hw*uPx*clamp(uRef/p.w,.5,1.15)*2./uRes*p.w; p.z+=2e-5*p.w; vD=smoothstep(0.,.3,uDraw*1.5-(4.6-position.x)/9.-.1); if(uMode>.5) vD=1.;
      gl_Position=hw>0.&&position.x>=uClip?p:vec4(2.,2.,2.,1.); }`,
  fragmentShader: `varying float vL,vD; void main(){ float l=vL*vD; if(l<.004) discard; gl_FragColor=vec4(vec3(l),1.); }`,
}, u);

// inner lines: screen-facing ribbons with real weight; they grow along their length while uDraw runs
const lineMat = (u = {}) => mat({
  side: THREE.DoubleSide,
  vertexShader: COMMON + LIT + `uniform vec2 uRes; uniform float uPx,uRef,uDraw,uPaint; attribute vec3 a,b,q; varying float vL,vS;
    void main(){ vS=uMode<.5?smoothstep(0.,.3,uPaint*1.4-(4.6-a.x)/9.):0.; float g=uMode<.5?clamp((uDraw*1.5-q.y)*4.,0.,1.):1.;
      if(a.x<uClip){ gl_Position=vec4(2.,2.,2.,1.); return; }
      vec4 wa=modelMatrix*vec4(sag(a),1.), wb=modelMatrix*vec4(sag(mix(a,b,g)),1.);
      vec4 va=viewMatrix*wa, vb=viewMatrix*wb; float nz=-.4;
      if(va.z>nz&&vb.z>nz){ gl_Position=vec4(2.,2.,2.,1.); return; }
      if(va.z>nz) va=mix(vb,va,(nz-vb.z)/(va.z-vb.z)); else if(vb.z>nz) vb=mix(va,vb,(nz-va.z)/(vb.z-va.z));
      vec4 A=projectionMatrix*va, B=projectionMatrix*vb; vec2 d=(B.xy/B.w-A.xy/A.w)*uRes; float l=length(d); d=l>1e-3?d/l:vec2(1.,0.);
      vec4 p=position.y<.5?A:B; float wpx=q.x*uPx*clamp(uRef/p.w,.42,1.2), thin=min(1.,wpx); wpx=max(wpx,1.);
      p.xy+=(vec2(-d.y,d.x)*position.x+d*(position.y*2.-1.)*.8)*wpx/uRes*p.w; p.z-=1.2e-4*p.w;
      vL=litAt((position.y<.5?wa:wb).xyz)*thin*(g>0.?1.:0.)*q.z; gl_Position=p; }`,
  fragmentShader: `varying float vL,vS; void main(){ if(vL<.004) discard; gl_FragColor=vec4(vL*mix(vec3(1.),vec3(1.,.93,.78)*.62,vS),1.); }`,
}, u);

// ---------- builder: gathers parts of one object into a fill, a contour and a line mesh ----------
const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
const v3 = new THREE.Vector3();
class Part {
  constructor() { this.pos = []; this.nor = []; this.sn = []; this.col = []; this.hw = []; this.a = []; this.b = []; this.q = []; this.r = rng(5); }
  add(g, { m, col = 0x888888, edge = 1.1, hull = 2.4, angle = 28 } = {}) {
    if (m) g.applyMatrix4(m);
    if (edge) { const e = new THREE.EdgesGeometry(g, angle).attributes.position; for (let i = 0; i < e.count; i += 2) this.line([e.getX(i), e.getY(i), e.getZ(i)], [e.getX(i + 1), e.getY(i + 1), e.getZ(i + 1)], edge); }
    const n = g.index ? g.toNonIndexed() : g; const P = n.attributes.position, N = n.attributes.normal, sum = new Map(), c = new THREE.Color().setHex(col, THREE.LinearSRGBColorSpace);
    const key = i => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
    for (let i = 0; i < P.count; i++) { const k = key(i); let s = sum.get(k); if (!s) sum.set(k, s = { v: new THREE.Vector3(), seen: new Set() }); v3.fromBufferAttribute(N, i); const nk = v3.toArray().map(t => t.toFixed(1)).join(); if (!s.seen.has(nk)) { s.seen.add(nk); s.v.add(v3); } }
    for (let i = 0; i < P.count; i++) { const s = v3.copy(sum.get(key(i)).v).normalize(); this.pos.push(P.getX(i), P.getY(i), P.getZ(i)); this.nor.push(N.getX(i), N.getY(i), N.getZ(i)); this.sn.push(s.x, s.y, s.z); this.col.push(c.r, c.g, c.b); this.hw.push(hull); }
    return this;
  }
  box(x0, x1, y0, y1, z0, z1, o) { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return this.add(g, o); }
  line(a, b, w = 1, l = 1) { const n = Math.ceil(abs(a[0] - b[0]) / 12); if (n > 1) { const at = t => a.map((v, i) => v + (b[i] - v) * t); for (let i = 0; i < n; i++) this.line(at(i / n), at((i + 1) / n), w, l); return this; } this.a.push(...a); this.b.push(...b); this.q.push(w, (4.6 - a[0]) / 9 * .8 + this.r() * .25, l); return this; }
  poly(pts, w = 1, closed = false, l = 1) { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) this.line(pts[i], pts[(i + 1) % pts.length], w, l); return this; }
  ring(cx, cy, z, r, w, n = 40) { return this.poly(Array.from({ length: n }, (_, i) => [cx + r * cos(i / n * TAU), cy + r * sin(i / n * TAU), z]), w, true); }
  build(u) {
    const g = new THREE.Group();
    if (this.pos.length) {
      const f = new THREE.BufferGeometry(), A = (n, a, s) => f.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      A('position', this.pos, 3); A('normal', this.nor, 3); A('sn', this.sn, 3); A('col', this.col, 3); A('hw', this.hw, 1); A('uv', new Float32Array(this.hw.length * 2), 2);
      g.add(new THREE.Mesh(f, fillMat(u)), new THREE.Mesh(f, hullMat(u)));
    }
    if (this.a.length) {
      const f = new THREE.InstancedBufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); f.setIndex([0, 1, 2, 0, 2, 3]);
      for (const n of 'abq') f.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(this[n]), 3));
      f.instanceCount = this.a.length / 3; g.add(new THREE.Mesh(f, lineMat(u)));
    }
    g.traverse(o => { o.frustumCulled = false; });
    return g;
  }
}

// ---------- the truck (faces +x; the driver sits on +z, traffic keeps left) ----------
export function buildTruck(tex) {
  const truck = new THREE.Group(), body = new THREE.Group(); truck.add(body);
  const T = { uMode: { value: 0 } }, p = new Part(), RED = 0x8c1a22, WOOD = 0x9a5a2a, TEAL = 0x12695e, STEEL = 0x39414a, GOLD = 0xe0a32c;
  const decal = (name, c, o = .012, grp = body, part = p) => { // c = corners seen from outside: bl, br, tr, tl
    const g = new THREE.BufferGeometry(), n = new THREE.Vector3().subVectors(new THREE.Vector3(...c[1]), new THREE.Vector3(...c[0])).cross(new THREE.Vector3().subVectors(new THREE.Vector3(...c[3]), new THREE.Vector3(...c[0]))).normalize();
    const P = c.map(q => [q[0] + n.x * o, q[1] + n.y * o, q[2] + n.z * o]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.flatMap(() => n.toArray()), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setAttribute('col', new THREE.Float32BufferAttribute(new Array(12).fill(1), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    grp.add(new THREE.Mesh(g, fillMat(T, tex[name]))); part.poly(P, 1.5, true);
  };
  // chassis and underbody
  for (const s of [-1, 1]) {
    p.box(-4.3, 4.2, .72, .95, s * .5 - .06, s * .5 + .06, { col: STEEL, hull: 1.4, edge: .8 });
    p.box(-.9, .9, .52, .98, s * 1.0 - .18, s * 1.0 + .18, { col: STEEL, hull: 1.8 }); // tanks
    for (const x of [-.45, .45]) p.box(x - .03, x + .03, .5, 1, s * 1.0 - .2, s * 1.0 + .2, { col: GOLD, hull: 0, edge: .8 });
    for (const y of [.55, .78]) p.box(-1.55, -1.0, y, y + .07, s * 1.14 - .02, s * 1.14 + .02, { col: GOLD, hull: 0, edge: .8 });
    p.box(-4.06, -4.02, .28, .98, s * .88 - .28, s * .88 + .28, { col: 0x15181b, hull: 1.6 }); // mud flaps
    p.box(-4.42, -4.34, .84, 1.0, s * .95 - .16, s * .95 + .16, { col: 0xb0281e, hull: 1.2 }); // tail lamps
  }
  for (const x of [3.05, -2.75]) p.add(new THREE.CylinderGeometry(.1, .1, 2, 12), { m: M(x, .54, 0, PI / 2), col: STEEL, hull: 1, edge: 0 });
  // load bed: floor, boards with posts, rails
  p.box(-4.25, 2.02, .95, 1.12, -1.22, 1.22, { col: WOOD });
  for (const s of [-1, 1]) {
    p.box(-4.2, 1.98, 1.12, 2.66, s * 1.17 - .04, s * 1.17 + .04, { col: RED });
    for (let i = 0; i <= 5; i++) { const x = -4.2 + 6.18 * i / 5; p.box(x - .06, x + .06, i % 5 ? 1.56 : .98, 2.78, s * 1.25 - .05, s * 1.25 + .05, { col: GOLD, hull: 1.8, edge: 1 }); }
    p.box(-4.28, 2.06, 2.64, 2.78, s * 1.24 - .08, s * 1.24 + .08, { col: GOLD, hull: 2.2 });
    for (let i = 0; i < 16; i++) { const x = -4.0 + i * .385; p.line([x, 1.0, s * 1.23], [x + .12, 1.0, s * 1.23], 2.2); }
  }
  const W = 1.215;
  decal('side', [[-4.14, 1.13, W], [1.92, 1.13, W], [1.92, 2.64, W], [-4.14, 2.64, W]]);
  decal('side', [[1.92, 1.13, -W], [-4.14, 1.13, -W], [-4.14, 2.64, -W], [1.92, 2.64, -W]]);
  const gate = new THREE.Group(), gp = new Part(); gate.position.set(-4.24, 1.02, 0); // hinged along its bottom edge
  gp.box(-.04, .04, 0, 1.7, -1.2, 1.2, { col: TEAL }); decal('gate', [[-.04, .04, -1.14], [-.04, .04, 1.14], [-.04, 1.64, 1.14], [-.04, 1.64, -1.14]], .012, gate, gp); gate.add(gp.build(T)); body.add(gate);
  p.box(1.96, 2.06, 1.0, 3.1, -1.2, 1.2, { col: WOOD });
  // tarpaulin over a lumpy load, tied down with a rope net
  const tarp = (u, v, o = 0) => { // u: 0 rear..1 front, v: -1..1 across
    const a = v * PI / 2, e = pow4(u), lump = .05 * sin(u * 31 + v * 4) * cos(v * 5) + .04 * sin(u * 17 - v * 7);
    const h = (.98 + lump) * (1 - .55 * e), y = 2.7 + (h + o) * Math.pow(max(cos(a), 0), .55), z = (1.2 + o) * Math.sign(sin(a)) * Math.pow(abs(sin(a)), .72);
    return [-4.2 + 6.15 * u, y, z];
  };
  const tarpU = { uMode: { value: 0 }, uClip: { value: 2 }, uSag: { value: -4.6 } }, tz = new Part();
  const NU = 56, NV = 30, tp = [], ti = [];
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) tp.push(...tarp(i / NU, j / NV * 2 - 1));
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1; ti.push(a, a + 1, b + 1, a, b + 1, b); }
  for (const i of [0, NU]) { const c = tp.length / 3; tp.push(i ? 1.95 : -4.2, 2.7, 0); for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j; i ? ti.push(c, a, a + 1) : ti.push(c, a + 1, a); } }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); tg.setIndex(ti); tg.computeVertexNormals();
  tz.add(tg, { col: 0xe07a24, edge: 0, hull: 2.8 });
  const run = (f, n, w, part = p) => part.poly(Array.from({ length: n + 1 }, (_, i) => f(i / n)), w);
  for (let k = -3; k < 9; k++) for (const s of [-1, 1]) { let pts = []; for (let i = 0; i <= 30; i++) { const v = i / 15 - 1, u = (k + 1.5 + s * v * 1.5) / 8; if (u > .015 && u < .985) pts.push(tarp(u, v, .025)); else if (pts.length) { tz.poly(pts, 1.5); pts = []; } } tz.poly(pts, 1.5); }
  for (const v of [-.9, .9]) run(t => tarp(.01 + t * .98, v, .02), 40, 1.1, tz);
  body.add(tz.build(tarpU)); const hem = new Part(); for (const o of [0, .14]) hem.poly(Array.from({ length: 31 }, (_, i) => { const q = tarp(.5, i / 15 - 1, .03); return [o, q[1], q[2]]; }), o ? 1.2 : 3); const hemG = hem.build(T); body.add(hemG);
  // cab shell with a real wheel arch
  const sh = new THREE.Shape(); sh.moveTo(2.12, .86); sh.lineTo(2.12, 2.86); sh.lineTo(3.86, 2.86); sh.quadraticCurveTo(4.04, 2.86, 4.09, 2.7); sh.lineTo(4.3, 1.92); sh.lineTo(4.36, 1.78); sh.lineTo(4.36, .86);
  sh.lineTo(3.05 + .64, .86); for (let i = 1; i <= 14; i++) { const a = .5 + (PI - 1) * i / 14; sh.lineTo(3.05 + .72 * cos(a), .52 + .72 * sin(a)); } sh.closePath();
  const cg = new THREE.ExtrudeGeometry(sh, { depth: 2.28, bevelEnabled: false, curveSegments: 8 }); cg.translate(0, 0, -1.14); p.add(cg, { col: RED, edge: 1.6, hull: 3 });
  const arch = (r, z, w) => run(t => [3.05 + r * cos(t * PI), .56 + r * sin(t * PI), z], 24, w);
  for (const s of [-1, 1]) { arch(.74, s * 1.17, 2.4); arch(.82, s * 1.17, 1); p.box(2.2, 2.46, .5, .58, s * 1.0 - .16, s * 1.0 + .16, { col: STEEL, hull: 1.4 }); }
  decal('glass', [[4.3, 1.95, 1.08], [4.3, 1.95, -1.08], [4.095, 2.7, -1.08], [4.095, 2.7, 1.08]], .014);
  decal('nose', [[4.36, .92, 1.12], [4.36, .92, -1.12], [4.36, 1.77, -1.12], [4.36, 1.77, 1.12]]);
  decal('door', [[2.2, 1.3, 1.14], [3.95, 1.3, 1.14], [3.95, 2.78, 1.14], [2.2, 2.78, 1.14]]); decal('door', [[3.95, 1.3, -1.14], [2.2, 1.3, -1.14], [2.2, 2.78, -1.14], [3.95, 2.78, -1.14]]);
  // bumper, lamps
  p.box(4.4, 4.62, .46, .86, -1.26, 1.26, { col: STEEL, hull: 3, edge: 1.6 });
  decal('bumper', [[4.62, .48, 1.24], [4.62, .48, -1.24], [4.62, .84, -1.24], [4.62, .84, 1.24]]);
  for (const s of [-1, 1]) {
    for (const [r, x, h] of [[.17, 4.42, .12], [.13, 4.46, .1]]) p.add(new THREE.CylinderGeometry(r, r, h, 36), { m: M(x, 1.31, s * .8, 0, 0, PI / 2), col: 0xffe2a8, edge: 1.5, hull: 1.6 });
    // mirrors on long arms, and the black rags that keep off bad luck
    p.poly([[4.05, 2.62, s * 1.14], [4.3, 2.55, s * 1.62], [4.1, 2.0, s * 1.16]], 2); p.box(4.24, 4.3, 1.98, 2.6, s * 1.62 - .13, s * 1.62 + .13, { col: GOLD, hull: 2.2 });
    for (let k = 0; k < 4; k++) p.line([4.28, 1.97, s * (1.54 + k * .05)], [4.22 - k * .02, 1.62 + (k % 2) * .07, s * (1.52 + k * .065)], 2);
    p.poly([[4.5, .46, s * 1.0], [4.46, .2, s * 1.04]], 2.4); p.poly([[4.5, .46, s * 1.08], [4.47, .24, s * 1.14]], 2.4);
  }
  // crown board: a lobed, leaning headboard, with a luggage box behind it
  p.box(2.1, 3.9, 2.86, 3.28, -1.1, 1.1, { col: TEAL, edge: 1.2 });
  for (let i = 0; i < 9; i++) p.line([2.2 + i * .2, 2.9, 1.105], [2.2 + i * .2, 3.25, 1.105], 1).line([2.2 + i * .2, 2.9, -1.105], [2.2 + i * .2, 3.25, -1.105], 1);
  const top = t => .8 + .3 * sin(clamp(t) * PI) + .055 * abs(sin(t * PI * 7)), CR = M(4.06, 2.84, 0, 0, 0, -.16), NC = 84, cs = new THREE.Shape(); // t across, 0..1
  cs.moveTo(-1.32, 0); for (let i = 0; i <= NC; i++) cs.lineTo(-1.32 + 2.64 * i / NC, top(i / NC)); cs.lineTo(1.32, 0); cs.closePath();
  const board = new THREE.ExtrudeGeometry(cs, { depth: .12, bevelEnabled: false }); board.rotateY(PI / 2); p.add(board, { m: CR, col: GOLD, edge: 1.4, hull: 3.2, angle: 40 });
  const face = new THREE.ShapeGeometry(cs), fp = face.attributes.position, uv = []; for (let i = 0; i < fp.count; i++) uv.push((fp.getX(i) + 1.32) / 2.64, fp.getY(i) / 1.1);
  face.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); face.setAttribute('col', new THREE.Float32BufferAttribute(new Float32Array(fp.count * 3), 3)); face.rotateY(PI / 2); face.translate(.135, 0, 0); face.applyMatrix4(CR);
  body.add(new THREE.Mesh(face, fillMat(T, tex.crown)));
  body.add(p.build(T));
  // wheels: tyre, rim, hub, nuts, tread
  const wp = new Part();
  const prof = [[.2, -.13], [.42, -.15], [.5, -.12], [.52, -.07], [.52, .07], [.5, .12], [.42, .15], [.2, .13]].map(([r, y]) => new THREE.Vector2(r, y));
  wp.add(new THREE.LatheGeometry(prof, 48), { m: M(0, 0, 0, PI / 2), col: 0x1a1d20, edge: 0, hull: 2.6 });
  wp.add(new THREE.CylinderGeometry(.3, .3, .2, 40), { m: M(0, 0, 0, PI / 2), col: 0xc7b48a, edge: 0, hull: 0 });
  for (const s of [-1, 1]) {
    wp.ring(0, 0, s * .152, .42, 1.6); wp.ring(0, 0, s * .152, .31, 2); wp.ring(0, 0, s * .112, .24, 1);
    wp.add(new THREE.CylinderGeometry(.09, .12, .12, 20), { m: M(0, 0, s * .14, s * PI / 2), col: 0xb0281e, edge: 1.2, hull: 1 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; wp.ring(.175 * cos(a), .175 * sin(a), s * .112, .022, 1.2, 8); wp.ring(.272 * cos(a + .39), .272 * sin(a + .39), s * .112, .025, .9, 8); }
  }
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, c = cos(a), d = sin(a); wp.line([.523 * c, .523 * d, -.1], [.523 * cos(a + .06), .523 * sin(a + .06), .1], 1); }
  const wheels = [];
  for (const [x, z] of [[3.05, 1.0], [3.05, -1.0], [-2.75, 1.02], [-2.75, .7], [-2.75, -.7], [-2.75, -1.02]]) { const w = wheels.length ? wheels[0].clone() : wp.build(T); w.position.set(x, .52, z); truck.add(w); wheels.push(w); }
  return { truck, body, wheels, gate, hemG, tarpU, crownLamps: Array.from({ length: 7 }, (_, i) => { const t = (i + .5) / 7; return new THREE.Vector3(.2, top(t) + .05, 1.32 - 2.64 * t).applyMatrix4(CR); }) };
}
const pow4 = u => Math.pow(abs(u * 2 - 1), 6);

// ---------- goods: one kind per shop, so each stop is easy to follow ----------
export const GOODS = ['sack', 'crate', 'carton']; // Rajshahi (by the cab), Natore, Tangail (by the gate)
export function buildItem(kind, u = { uMode: { value: 0 } }) {
  const p = new Part();
  if (kind === 'sack') {
    const g = new THREE.SphereGeometry(1, 24, 16), P = g.attributes.position, sq = (v, k) => Math.sign(v) * Math.pow(abs(v), k); for (let i = 0; i < P.count; i++) P.setXYZ(i, sq(P.getX(i), .55) * .46, sq(P.getY(i), .7) * .3, sq(P.getZ(i), .6) * .36); g.computeVertexNormals();
    p.add(g, { col: 0xf0dcb4, edge: 0, hull: 2.2 }); for (const x of [-.38, .38]) p.poly(Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return [x, sin(a) * .26, cos(a) * .32]; }), 1.2, true); for (const z of [-.1, 0, .1]) p.line([-.3, .305, z], [.3, .305, z], 1.1);
  } else if (kind === 'crate') {
    p.box(-.45, .45, -.29, .29, -.35, .35, { col: 0x1f9a78, edge: 1.5, hull: 2.2 }); for (const s of [-1, 1]) { for (const y of [-.12, .06]) { p.line([-.45, y, s * .355], [.45, y, s * .355], 1.2); p.line([s * .455, y, -.35], [s * .455, y, .35], 1.2); } for (const x of [-.32, .32]) p.line([x, -.29, s * .355], [x, .29, s * .355], 1.2); } for (const x of [-.22, 0, .22]) p.line([x, .295, -.35], [x, .295, .35], 1.2);
  } else {
    p.box(-.45, .45, -.29, .29, -.35, .35, { col: 0xd99a54, edge: 1.5, hull: 2.2 }); for (const z of [-.05, .05]) p.poly([[-.455, .06, z], [-.455, .295, z], [.455, .295, z], [.455, .06, z]], 1.2); for (const s of [-1, 1]) p.poly([[.12, -.18, s * .355], [.32, -.18, s * .355], [.32, -.02, s * .355], [.12, -.02, s * .355]], 1, true);
  }
  return p.build(u);
}
const slot = (i, gap = 1) => [(i % 2 - .5) * .96 * gap, .31 + floor(i / 6) * .6, (floor(i / 2) % 3 - 1) * .76 * gap]; // 18 to a shop: 2 x 3 x 3

// ---------- glow points: every light source ----------
const glowMat = u => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, uOwn: { value: 1 }, uLine: { value: 0 }, uNear: { value: 0 }, ...u },
  vertexShader: COMMON + `uniform vec2 uRes; uniform float uFov,uOwn,uLine,uNear; attribute float size; varying float vA; void main(){ vec4 w=modelMatrix*vec4(position,1.); vec4 v=viewMatrix*w; gl_Position=projectionMatrix*v; gl_PointSize=clamp(size*uRes.y/uFov/-v.z,5.,900.); vA=uOwn*(uLine>.5?onAhead(w.x):uNear>.5?reveal(w.xyz,vec2(50.,135.))*(uNear>1.5?pow(max(0.,sin(uTime*1.1+position.x*5.+position.z*3.)),5.):1.):1.); }`,
  fragmentShader: `varying float vA; void main(){ float r=length(gl_PointCoord-.5)*2.; float h=pow(max(0.,1.-r),3.), c=smoothstep(.16,.05,r); gl_FragColor=vec4((vec3(1.,.72,.38)*h*.75+vec3(1.,.95,.85)*c)*vA,1.); }`,
});
const glow = (pts, size, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(Array.isArray(size) ? size : new Array(pts.length / 3).fill(size), 1)); const m = new THREE.Points(g, glowMat(u)); m.frustumCulled = false; m.renderOrder = 5; return m; };

// ---------- smooth keyframes: monotone cubic, so nothing overshoots and no scene starts or stops abruptly ----------
function track(keys) {
  const X = keys.map(k => k[0]), Y = keys.map(k => k[1]), n = X.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 3 * (X[i + 1] - X[i - 1]) / ((2 * X[i + 1] - X[i] - X[i - 1]) / d[i - 1] + (X[i + 1] + X[i] - 2 * X[i - 1]) / d[i]));
  return x => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t; return Y[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + Y[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2); };
}
export const STOPS = [{ x: 300, k: 2, from: .345, go: .362, end: .425 }, { x: 1700, k: 1, from: .772, go: .786, end: .828 }, { x: 1960, k: 0, from: .9, go: .914, end: .95 }]; // k: which goods
export const LAST = 1960;
export const distance = track([[0, 0], [.182, 0], [.225, 36], [.335, 296], [.345, 300], [.442, 300], [.5, 590], [.54, 800], [.615, 1120], [.662, 1345], [.705, 1452], [.76, 1692], [.772, 1700], [.845, 1700], [.89, 1950], [.9, 1960], [1, 1960]]);
const LOAD = [.052, .15], loadAt = n => LOAD[0] + n / 54 * (LOAD[1] - LOAD[0] - .018);
const tarpEdge = track([[0, 2], [.156, 2], [.18, -4.3], [.346, -4.3], [.362, -2], [.427, -2], [.441, -4.3], [.773, -4.3], [.786, .05], [.83, .05], [.843, -4.3], [.901, -4.3], [.915, 2], [1, 2]]);
const loadEnd = track([[0, -4.6], [.36, -4.6], [.43, -2.1], [.78, -2.1], [.832, -.05], [1, -.05]]);
const gateOpen = track([[0, 1], [.154, 1], [.168, 0], [.347, 0], [.36, 1], [.427, 1], [.438, 0], [.773, 0], [.784, 1], [.83, 1], [.841, 0], [.901, 0], [.912, 1], [1, 1]]);
for (let i = 0; i < 200; i++) console.assert(distance((i + 1) / 200) >= distance(i / 200) - 1e-6, 'the truck must never roll backwards', i);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // no camera sway
const CAM = { // orbit around the truck: azimuth 0 = behind, 180 = in front
// p, azimuth, elevation, distance, lens, look-ahead, how far right the truck sits, how far above it we look
  az: track([[0, 143], [0.035, 140], [0.085, 70], [0.15, 58], [0.185, 66], [0.225, 44], [0.285, 17], [0.34, 62], [0.43, 54], [0.485, 17], [0.54, 38], [0.59, 52], [0.64, 30], [0.685, 6], [0.735, 7], [0.77, 64], [0.838, 56], [0.87, 24], [0.902, 68], [0.95, 58], [1, 26]]),
  el: track([[0, 6.5], [0.035, 7], [0.085, 23], [0.15, 25], [0.185, 17], [0.225, 26], [0.285, 47], [0.34, 24], [0.43, 28], [0.485, 46], [0.54, 38], [0.59, 31], [0.64, 42], [0.685, 52], [0.735, 52], [0.77, 24], [0.838, 28], [0.87, 45], [0.902, 22], [0.95, 27], [1, 56]]),
  dist: track([[0, 18.6], [0.035, 18.2], [0.085, 30], [0.15, 29], [0.185, 24], [0.225, 44], [0.285, 116], [0.34, 34], [0.43, 32], [0.485, 112], [0.54, 86], [0.59, 66], [0.64, 96], [0.685, 168], [0.735, 160], [0.77, 34], [0.838, 32], [0.87, 92], [0.902, 34], [0.95, 33], [1, 165]]),
  fov: track([[0, 30], [0.035, 30], [0.085, 31], [0.15, 31], [0.185, 30], [0.225, 32], [0.285, 43], [0.34, 31], [0.43, 31], [0.485, 43], [0.54, 41], [0.59, 37], [0.64, 42], [0.685, 43], [0.735, 43], [0.77, 31], [0.838, 31], [0.87, 41], [0.902, 31], [0.95, 31], [1, 40]]),
  ahead: track([[0, 0.4], [0.035, 0.2], [0.085, -3], [0.15, -3], [0.185, -0.6], [0.225, 5], [0.285, 22], [0.34, -2.5], [0.43, -2.5], [0.485, 24], [0.54, 20], [0.59, 15], [0.64, 22], [0.685, 33], [0.735, 31], [0.77, -2.5], [0.838, -2.5], [0.87, 14], [0.902, -2.5], [0.95, -2.5], [1, 4]]),
  shift: track([[0, 1], [0.035, 1], [0.085, 0.95], [0.15, 0.95], [0.185, 0.7], [0.225, 0.5], [0.285, 0.75], [0.34, 0.95], [0.43, 0.95], [0.485, 0.75], [0.54, 0.7], [0.59, 0.7], [0.64, 0.75], [0.685, 0.75], [0.735, 0.75], [0.77, 0.95], [0.838, 0.95], [0.87, 0.75], [0.902, 0.95], [0.95, 0.95], [1, 0.75]]),
  lift: track([[0, 0], [0.035, 0], [0.085, 1.9], [0.15, 1.9], [0.185, 0.6], [0.225, 0], [0.285, 0], [0.34, 1.9], [0.43, 1.9], [0.485, 0], [0.54, 0], [0.59, 0], [0.64, 0], [0.685, 0], [0.735, 0], [0.77, 1.9], [0.838, 1.9], [0.87, 0], [0.902, 1.9], [0.95, 1.9], [1, 0]]),
};

export async function createScene(canvas, { paint = true } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  const tex = {};
  const toTex = cv => { const t = new THREE.CanvasTexture(cv); t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t; };
  const panels = await drawPanels(); for (const [n, pair] of Object.entries(panels)) tex[n] = pair.map(toTex);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
  const { truck, body, wheels, gate, hemG, tarpU, crownLamps } = buildTruck(tex); scene.add(truck);

  // truck lights: lamps, crown bulbs, and soft shafts of light
  const headGlow = glow([4.56, 1.31, .8, 4.56, 1.31, -.8], 2.6, { uOwn: { value: 0 } });
  const bulbs = glow(crownLamps.flatMap(v => v.toArray()), .62, { uOwn: { value: 1 } });
  const tail = glow([-4.46, .92, .95, -4.46, .92, -.95], .8, { uOwn: { value: 0 } }); body.add(headGlow, bulbs, tail);
  const shaftG = new THREE.CylinderGeometry(.16, 3.1, 20, 40, 1, true); shaftG.translate(0, -10, 0); shaftG.rotateZ(PI / 2 - .05);
  const shaftM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U,
    vertexShader: `varying vec3 vN,vV; varying float vT; void main(){ vT=uv.y; vec4 v=modelViewMatrix*vec4(position,1.); vN=normalMatrix*normal; vV=-v.xyz; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `uniform float uHead; varying vec3 vN,vV; varying float vT; void main(){ float f=abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(vec3(1.,.8,.52)*pow(f,2.5)*pow(vT,2.6)*.2*uHead,1.); }` });
  for (const s of [-1, 1]) { const c = new THREE.Mesh(shaftG, shaftM); c.position.set(4.56, 1.31, s * .8); c.renderOrder = 4; truck.add(c); }

  // ---------- ground and road: one sheet, drawn by its shader ----------
  const SURF = deck => mat({
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4,
    vertexShader: `varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: COMMON + `uniform float uDeck,uAhead; varying vec3 vW;
      float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.35); return fract(p.x*p.y); }
      float ln(float d,float w){ float f=fwidth(d); return smoothstep(w+f,w,abs(d))*min(1.,w*2./max(f,1e-4)*1.6); }
      void main(){
        float x=vW.x,z=vW.z, zr=roadZ(x), zb=branchZ(x), sl=roadZ(x+.5)-roadZ(x-.5), sb=branchZ(x+.5)-branchZ(x-.5);
        float s1=(z-zr)/sqrt(1.+sl*sl), s2=(z-zb)/sqrt(1.+sb*sb); float hasB=step(${FORK}.,x);
        float d1=abs(s1)-6., d2=abs(s2)-6., dU=mix(d1,min(d1,d2),hasB);
        vec2 r=vW.xz-uTruck.xz; float f=dot(r,uFwd), s=dot(r,vec2(-uFwd.y,uFwd.x));
        vec2 fp=mat2(.94,.34,-.34,.94)*vW.xz; fp+=vec2(sin(fp.y*.07)*2.5,sin(fp.x*.05)*2.); float row=floor(fp.y/13.); fp.x+=hash(vec2(row,3.))*19.;
        vec2 cell=vec2(floor(fp.x/19.),row), fc=abs(fract(vec2(fp.x/19.,fp.y/13.))-.5)*vec2(19.,13.); float fh=hash(cell+7.);
        float bund=ln(min(9.5-fc.x,6.5-fc.y)-.25,.05), furrow=step(.52,fh)*ln(mod(fh>.76?fp.x:fp.y,1.5)-.75,.03)*step(.9,min(9.5-fc.x,6.5-fc.y));
        float open=smoothstep(7.,11.,min(d1,mix(99.,d2,hasB*uBranch)))*(1.-uLamp)*exp(-dot(r,r)/5200.)*(1.-smoothstep(690.,745.,x)*(1.-smoothstep(1180.,1230.,x)));
        float road1=smoothstep(.1,-.1,d1), roadB=hasB*smoothstep(.1,-.1,d2)*(1.-road1);
        // the road ahead stays readable; behind the truck it sinks back into the dark
        float L=smoothstep(-95.,-8.,f)*smoothstep(uAhead,uAhead*.3,f);
        float edge=mix(ln(d1+.45,.085),ln(dU+.45,.085),uBranch);
        float onlyB=smoothstep(-.5,.6,d1);
        edge*=mix(1.,uBranch,hasB*onlyB*(1.-ln(d1+.45,.085)));
        float gap1=mix(1.,smoothstep(-1.,3.,d2),hasB*uBranch), gap2=smoothstep(-1.,3.,d1);
        float dash=ln(s1,.09)*smoothstep(.46,.44,abs(fract(x/11.)-.5)*2.)*gap1+hasB*uBranch*ln(s2,.09)*smoothstep(.46,.44,abs(fract(x/11.)-.5)*2.)*gap2;
        float seam=uDeck*ln(mod(x+15.,30.)-15.,.05)*.35;
        float px=max(fwidth(x),fwidth(z)); float g=hash(floor(vW.xz*26.)), g2=hash(floor(vW.xz*11.+3.)); float grain=mix(mix(.6+.6*g+.5*step(.93,g2),1.,smoothstep(.012,.04,px)),1.,0.);
        vec2 tc=vec2(vW.x*1.7,vW.z*5.); float tuft=step(.72,hash(floor(tc)))*smoothstep(.2,.08,abs(fract(tc.y)-.5))*smoothstep(.5,.2,abs(fract(tc.x)-.5))*smoothstep(.12,.04,px);
        float pool=beam(vW.xz,.17), st=stand(vW);
        float k=mod(x-${B0}.,${LAMP_STEP}.)-${LAMP_STEP / 2}.; float lp=uDeck*onAhead(x)*(exp(-(k*k+pow(s1-4.5,2.))/34.)+exp(-(k*k+pow(s1+4.5,2.))/34.));
        float isRoad=clamp(road1+roadB*uBranch,0.,1.);
        float light=pool*1.05+st*.5+lp*.36+.05*L*exp(-dot(r,r)/900.);
        // the truck's own shadow under the street lamp
        light*=1.-.85*smoothstep(5.4,3.8,abs(f))*smoothstep(1.9,.9,abs(s));
        vec3 warm=vec3(1.,.8,.54);
        vec3 c=warm*light*(isRoad*.5*grain+(1.-isRoad)*(.09*grain+tuft*.5));
        c+=isRoad*vec3(.022)*L;
        float mark=edge*.95+dash*.9+seam;
        c+=mark*(L*vec3(.72)+warm*light*.9);
        c+=vec3(1.)*open*(bund*.2+furrow*.075);
        c*=uGlow;
        gl_FragColor=vec4(c,1.); }`,
  }, { uDeck: { value: deck }, uAhead });
  const uAhead = { value: 200 };
  const SL = [-110, -70, -45, -30, -20, -12, -6.4, 6.4, 12, 20, 30, 45, 70, 110];
  const sheet = (x0, x1, step, lat, deck) => {
    const pos = [], idx = [], n = Math.round((x1 - x0) / step), w = lat.length;
    for (let i = 0; i <= n; i++) for (const s of lat) {
      const x = x0 + (x1 - x0) * i / n, nearB = deck ? 0 : S(700, B0, x) * (1 - S(B1, 1230, x)), px = x + nearB * bankWob(s);
      pos.push(px, deck ? 5 : elev(x) * (1 - S(6.4, 26, abs(s))), roadZ(px) + s);
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, SURF(deck)); m.frustumCulled = false; scene.add(m);
  };
  sheet(-140, B0, 5, SL, 0); sheet(B1, 2160, 5, SL.concat([150, 200, 260]), 0); sheet(B0, B1, 10, [-6.6, 6.6], 1);

  // ---------- the Jamuna ----------
  const wg = new THREE.PlaneGeometry(B1 - B0 + 90, 700); wg.rotateX(-PI / 2); wg.translate((B0 + B1) / 2, WATER, 0);
  const water = new THREE.Mesh(wg, mat({
    polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 6,
    vertexShader: `varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: COMMON + `varying vec3 vW;
      float h2(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.35); return fract(p.x*p.y); }
      float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 q=vec2(vW.x*.17,vW.z*.026+uTime*.05); float n=ns(q)+.5*ns(q*2.1+vec2(uTime*.06,4.))+.22*ns(q*4.6-vec2(0.,uTime*.1));
        float c=n*6., fw=fwidth(c); float cur=smoothstep(.012+fw*1.1,.012,abs(fract(c)-.5))*smoothstep(.8,.2,fw);
        float brk=smoothstep(.42,.62,ns(vec2(vW.x*.06+9.,vW.z*.05+uTime*.03)));
        vec2 r=vW.xz-uTruck.xz; float near=exp(-dot(r,r)/7000.);
        float k=mod(vW.x-${B0}.,${LAMP_STEP}.)-${LAMP_STEP / 2}.; float refl=onAhead(vW.x)*exp(-k*k/(5.+abs(vW.z)*.25))*exp(-abs(abs(vW.z)-9.)/13.)*(.35+.65*ns(vec2(vW.x*.8,vW.z*1.4+uTime*.9)));
        vec3 col=vec3(cur*(.1+.9*brk)*.5*near)+vec3(1.,.75,.45)*refl*.3;
        gl_FragColor=vec4(col*uGlow*smoothstep(${B0 - 90}.,${B0 - 10}.,vW.x),1.); }`,
  }));
  water.frustumCulled = false; scene.add(water);
  const R = (a, b, own) => ({ uR: { value: new THREE.Vector2(a, b) }, ...(own ? { uOwn: own } : {}) });
  const bank = new Part();
  for (const [x0, dir] of [[B0, 1], [B1, -1]]) for (const [k, off] of [[0, 0], [1, 3.5], [2, 8], [3, 14]]) { const pts = []; for (let z = -170; z <= 170; z += 4) if (k === 0 || abs(z) > 8) pts.push([x0 + bankWob(z) + dir * off * (1 + .3 * sin(z * .09 + k)), k ? WATER + .05 : .05, z]); bank.poly(pts.filter(q => q[2] < 0), k ? 1.1 : 2.2, false, [1, .5, .3, .16][k]).poly(pts.filter(q => q[2] >= 0), k ? 1.1 : 2.2, false, [1, .5, .3, .16][k]); }
  for (const [cx, cz, rx, rz, sd] of [[900, 62, 13, 40, 1], [1042, -58, 12, 34, 4]]) for (let k = 0; k < 4; k++) bank.poly(Array.from({ length: 60 }, (_, i) => { const a = i / 60 * TAU, w = 1 + .16 * sin(a * 3 + sd) + .08 * sin(a * 5 + sd * 2); return [cx + cos(a) * (rx - k * 2.8) * w, WATER + .06, cz + sin(a) * (rz - k * 6) * w]; }), k ? 1 : 1.8, true, 1 - k * .22); // chars
  scene.add(bank.build(R(60, 150)));
  const br = new Part(), CON = 0x707880;
  for (const s of [-1, 1]) {
    br.box(B0 - 4, B1 + 4, 3.7, 5.25, s * 6.75 - .2, s * 6.75 + .2, { col: CON, edge: 1.6, hull: 0 });
    for (const y of [5.75, 6.2]) br.line([B0 - 4, y, s * 6.75], [B1 + 4, y, s * 6.75], y > 6 ? 1.8 : 1);
    for (let x = B0 - 4; x <= B1 + 4; x += 3) br.line([x, 5.2, s * 6.75], [x, 6.2, s * 6.75], 1, .75);
  }
  const lampPts = [];
  for (let x = B0; x <= B1; x += LAMP_STEP) {
    br.add(new THREE.BoxGeometry(2.4, 1.1, 14.2), { m: M(x, 3.2, 0), col: CON, hull: 2 });
    for (const s of [-1, 1]) br.add(new THREE.CylinderGeometry(1.25, 1.5, 8.4, 20), { m: M(x, -1.5, s * 4.2), col: CON, edge: 0, hull: 2.4 });
    for (let k = 1; k < 4; k++) for (const s of [-1, 1]) br.poly(Array.from({ length: 20 }, (_, i) => [x + (1.5 + k * .8) * cos(i / 20 * TAU), WATER + .08, s * 4.2 + (1.5 + k * 1.1) * sin(i / 20 * TAU)]), 1, true, .6 - k * .15);
    const lx = x + LAMP_STEP / 2; if (lx < B1) for (const s of [-1, 1]) { br.poly([[lx, 5.2, s * 6.75], [lx, 12.2, s * 6.75], [lx, 12.9, s * 6.1], [lx, 12.9, s * 4.8]], 1.7); lampPts.push(lx, 12.75, s * 4.8); }
  }
  for (let x = B0 + 8; x < B1; x += 8) br.line([x, 3.72, 6.97], [x, 5.2, 6.97], .8, .5).line([x, 3.72, -6.97], [x, 5.2, -6.97], .8, .5);
  scene.add(br.build(R(70, 165)), glow(lampPts, 4, { uLine: { value: 1 } }));
  // noukas with a lantern each
  const boats = [], lantern = [];
  const bp = new Part();
  { const N = 24, P = (t, e) => { const w = .95 * Math.pow(max(0, 1 - t * t), .6), y = .25 + 1.35 * Math.pow(abs(t), 3); return e === 0 ? [t * 5.2, y, -w] : e === 1 ? [t * 4.4, y - .75 * (1 - .7 * t * t), 0] : [t * 5.2, y, w]; }, pos = [], idx = [];
    for (let i = 0; i <= N; i++) for (let e = 0; e < 3; e++) pos.push(...P(i / N * 2 - 1, e)); for (let i = 0; i < N; i++) for (const e of [0, 1]) { const a = i * 3 + e; idx.push(a, a + 1, a + 4, a, a + 4, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); bp.add(g, { col: 0x5a3a20, edge: 0, hull: 2 });
    for (const e of [0, 1, 2]) bp.poly(Array.from({ length: N + 1 }, (_, i) => P(i / N * 2 - 1, e)), e === 1 ? 1 : 2);
    bp.add(new THREE.CylinderGeometry(.85, .85, 3, 24, 1, true, -PI / 2, PI), { m: M(-.3, .35, 0, 0, 0, PI / 2), col: 0x8a6a3a, edge: 1.2, hull: 2 });
    for (let k = 0; k < 7; k++) bp.poly(Array.from({ length: 13 }, (_, i) => [-1.7 + k * .46, .36 + .87 * sin(i / 12 * PI), .87 * cos(i / 12 * PI)]), 1); }
  const boat0 = bp.build(R(80, 150));
  for (const [x, z, ry] of [[836, 34, 1.3], [948, 27, 1.9], [985, -36, -1.2], [1080, 40, 1.5]]) { const g = new THREE.Group(); g.add(boat0.clone()); g.position.set(x, WATER, z); g.rotation.y = ry; g.scale.setScalar(1.25); g.add(glow([2.6, 1.5, 0], 3.4, {})); scene.add(g); boats.push(g); }

  // ---------- a few things beside the road, kept apart so each one is noticed ----------
  const sc = new Part(), rr = rng(11), windows = [];
  const scU = { ...R(26, 112), uHatch: { value: 0 }, uOwn: { value: .85 } }, props = [];
  const treeKinds = [0, 1, 2].map(() => { // leaf masses spread over a dome, on a thin trunk; three models, reused
    const tp = new Part(), h = 7, c = h * .72, G = 0x24483a;
    tp.add(new THREE.CylinderGeometry(.11, .23, h * .5, 8), { m: M(0, h * .25, 0), col: 0x5a3a20, edge: 0, hull: 1.6 });
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4 + rr() * .5, e = i / 14, r = h * .3 * Math.sqrt(1 - e * e * .9), q = h * (.13 + rr() * .05) + (i === 14 ? h * .05 : 0), o = [cos(a) * r, c - h * .1 + e * h * .3, sin(a) * r];
      tp.add(new THREE.SphereGeometry(q, 18, 12), { m: M(...o), col: G, edge: 0, hull: 1.8 });
      for (let k = 0; k < 5; k++) { const b = a + (rr() - .5) * 2.4, f = .25 + rr() * .95, n = t => [o[0] + q * 1.02 * cos(b + t) * cos(f + abs(t) * .5), o[1] + q * 1.02 * sin(f + abs(t) * .5), o[2] + q * 1.02 * sin(b + t) * cos(f + abs(t) * .5)]; tp.poly([-.3, -.15, 0, .15, .3].map(n), 1.1, false, .75); }
    }
    return tp.build(scU);
  });
  const tree = (x, z, h) => { const g = treeKinds[floor(rr() * 3)].clone(); g.position.set(x, 0, z); g.scale.setScalar(h / 7); g.rotation.y = rr() * TAU; scene.add(g); props.push(g); };
  const palm = (x, z, h, lean) => {
    const pt = t => [x + lean * t * t, h * t, z + lean * .4 * t * t]; for (const o of [-.09, .09]) sc.poly(Array.from({ length: 9 }, (_, i) => { const q = pt(i / 8); return [q[0] + o * (1.5 - i / 8), q[1], q[2]]; }), 1.4);
    const [tx, ty, tz] = pt(1);
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + x, L = 2.6 + rr() * .6, F = t => [tx + cos(a) * L * t, ty + 1.1 * t - 2.4 * t * t, tz + sin(a) * L * t]; sc.poly(Array.from({ length: 7 }, (_, i) => F(i / 6)), 1.7); for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { const q = F(i / 9), l = .62 * sin(i / 9 * PI) + .15; sc.line(q, [q[0] + cos(a + s * 1.1) * l, q[1] - .35 * l, q[2] + sin(a + s * 1.1) * l], 1); } }
  };
  const house = (x, z, ry, w = 6) => { // tin-roofed, one lit window
    const m = M(x, 0, z, 0, ry), put = (g, o) => sc.add(g, { m, ...o }); const b = new THREE.BoxGeometry(w, 2.6, 4); b.translate(0, 1.3, 0); put(b, { col: 0x6a5a48 });
    const r = new THREE.Shape(); r.moveTo(-2.7, 2.45); r.lineTo(0, 4.1); r.lineTo(2.7, 2.45); r.closePath(); const g = new THREE.ExtrudeGeometry(r, { depth: w + .8, bevelEnabled: false }); g.rotateY(PI / 2); g.translate(-(w + .8) / 2, 0, 0); put(g, { col: 0x7a4030 });
    const at = q => v3.set(...q).applyMatrix4(m).toArray(); for (let k = 1; k < 12; k++) { const xx = -(w + .8) / 2 + (w + .8) * k / 12; for (const s of [-1, 1]) sc.line(at([xx, 4.12, 0]), at([xx, 2.47, s * 2.72]), .9, .7); }
    for (const s of [-1, 1]) { sc.poly([[-.6, 1, s * 2.02], [.6, 1, s * 2.02], [.6, 1.9, s * 2.02], [-.6, 1.9, s * 2.02]].map(at), 1.2, true); windows.push(...at([0, 1.45, s * 2.1])); }
  };
  const clump = (x, side, off, kinds) => [...kinds].forEach((k, i) => { const xx = x + (i - kinds.length / 2) * 7 + rr() * 3, z = roadZ(xx) + side * (off + (i % 2) * 7 + rr() * 3); k === 't' ? tree(xx, z, 6.5 + rr() * 2.5) : k === 'p' ? palm(xx, z, 8 + rr() * 2, rr() * 2 - 1) : house(xx, z, rr() * .6 - .3); });
  // what a driver really passes on the N5: each is a small landmark, spaced so one at a time is in view
  const at = (x, side, off) => roadZ(x) + side * off;
  const flat = (pts, w, l) => sc.poly(pts.map(([x, z]) => [x, .06, z]), w, true, l);
  const cyl = (x, y, z, r0, r1, h, o) => sc.add(new THREE.CylinderGeometry(r0, r1, h, 20), { m: M(x, y + h / 2, z), edge: 1, hull: 1.8, ...o });
  const pond = (x, z, r) => { for (let k = 0; k < 4; k++) flat(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * TAU, w = (1 + .15 * sin(a * 2 + x) + .07 * sin(a * 5)) * (r - k * 1.5); return [x + cos(a) * w * 1.35, z + sin(a) * w]; }), k ? .9 : 1.7, 1 - k * .24); };
  const paddy = (x, z, w, d) => { // banked plots with rows of seedlings
    const nx = 3, nz = 2; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x0 = x + (i - nx / 2) * w / nx + .5, z0 = z + (j - nz / 2) * d / nz + .5, x1 = x0 + w / nx - 1, z1 = z0 + d / nz - 1; flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 1.3, .7);
      for (let u = x0 + 1.1; u < x1; u += 1.5) for (let v = z0 + 1; v < z1; v += 1.5) for (const t of [-.2, .2]) sc.line([u, .05, v], [u + t, .6, v + t * .4], .9, .5); } };
  const hay = (x, z) => { const g = new THREE.LatheGeometry([[0, 3.3], [.5, 3], [1.3, 1.9], [1.7, .9], [1.5, 0]].map(q => new THREE.Vector2(...q)), 24); sc.add(g, { m: M(x, 0, z), col: 0xb8923e, edge: 0, hull: 1.9 }).line([x, 3.2, z], [x, 4.1, z], 1.4); for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; sc.line([x + cos(a) * .62, 2.9, z + sin(a) * .62], [x + cos(a + .1) * 1.6, 1.25, z + sin(a + .1) * 1.6], .9, .7); } };
  const mosque = (x, z) => {
    sc.box(x - 5, x + 5, 0, 4.2, z - 3.5, z + 3.5, { col: 0xb9c4b4, edge: 1.4 }); sc.box(x - 5.3, x + 5.3, 4.2, 4.7, z - 3.8, z + 3.8, { col: 0x2f7a5a });
    for (const [dx, q] of [[0, 2.3], [-3.5, 1.2], [3.5, 1.2]]) { sc.add(new THREE.SphereGeometry(q, 28, 14, 0, TAU, 0, PI / 2), { m: M(x + dx, 4.7, z, 0, 0, 0, [1, 1.15, 1]), col: 0x2f7a5a, edge: 0, hull: 2 }).line([x + dx, 4.7 + q * 1.1, z], [x + dx, 5.6 + q * 1.2, z], 1.5); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; sc.poly(Array.from({ length: 9 }, (_, i) => { const e = i / 8 * PI / 2; return [x + dx + cos(a) * cos(e) * q * 1.01, 4.7 + sin(e) * q * 1.16, z + sin(a) * cos(e) * q * 1.01]; }), .9, false, .6); } }
    const mx = x + 7.4; cyl(mx, 0, z, .75, .95, 10, { col: 0xb9c4b4 }); cyl(mx, 10, z, 1.25, 1.1, .4); cyl(mx, 10.4, z, .6, .65, 2, { col: 0xb9c4b4 }); sc.add(new THREE.ConeGeometry(.85, 1.8, 20), { m: M(mx, 13.3, z), col: 0x2f7a5a, edge: 0, hull: 1.8 });
    for (const sd of [-1, 1]) for (const dx of [-3, 0, 3]) { sc.poly(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [x + dx + (t - .5) * 1.8, t === 0 || t === 1 ? .2 : 1.9 + 1.2 * Math.pow(sin(t * PI), .7), z + sd * 3.52]; }), 1.2); windows.push(x + dx, 1.8, z + sd * 3.8); } windows.push(mx, 10.8, z);
  };
  const kiln = (x, z) => { // brick kiln with its tall chimney
    cyl(x, 0, z, .9, 1.9, 25, { col: 0x9a4a30, edge: 1.2, hull: 2.2 }); for (let y = 3; y < 25; y += 3) sc.poly(Array.from({ length: 25 }, (_, i) => { const q = 1.92 - y * .04; return [x + cos(i / 24 * TAU) * q, y, z + sin(i / 24 * TAU) * q]; }), y > 20 ? 2 : .9, false, .8);
    sc.box(x - 11, x + 11, 0, 1.6, z - 4.5, z + 4.5, { col: 0x9a4a30, edge: 1.4 }); for (let k = 0; k < 4; k++) { const bx = x - 9 + k * 6, bz = z + 9; sc.box(bx, bx + 3.6, 0, 1.5, bz, bz + 1.6, { col: 0x9a4a30 }); for (let y = .3; y < 1.5; y += .3) sc.line([bx, y, bz + 1.61], [bx + 3.6, y, bz + 1.61], .8, .6).line([bx, y, bz - .01], [bx + 3.6, y, bz - .01], .8, .6); } windows.push(x - 5, 1.9, z + 2, x + 5, 1.9, z - 2);
  };
  const pump = (x, z) => { // filling station, the brightest thing on the road at night
    sc.box(x - 8, x + 8, 4.8, 5.5, z - 4, z + 4, { col: 0xc8d0d8, edge: 1.8, hull: 2.4 }); for (const dx of [-6, 6]) for (const dz of [-2.6, 2.6]) sc.box(x + dx - .2, x + dx + .2, 0, 4.8, z + dz - .2, z + dz + .2, { hull: 1.6 });
    for (const dx of [-3.4, 0, 3.4]) { sc.box(x + dx - .45, x + dx + .45, .2, 2, z - .35, z + .35, { col: 0xb0281e, hull: 1.8 }); windows.push(x + dx, 4.5, z); } flat([[x - 10, z - 6], [x + 10, z - 6], [x + 10, z + 6], [x - 10, z + 6]], 1.3, .8);
    const b = z + Math.sign(z - roadZ(x)) * 9; sc.box(x - 6, x + 6, 0, 3.4, b - 2.5, b + 2.5, { col: 0x8a94a0 }); windows.push(x - 3, 1.8, b - 2.8, x + 3, 1.8, b - 2.8, x - 3, 1.8, b + 2.8, x + 3, 1.8, b + 2.8);
  };
    const shops = (x, side) => { for (let k = 0; k < 4; k++) house(x + k * 6.4, at(x + k * 6.4, side, 15), 0, 4.6); };
  const poles = (x0, x1, side) => { // a steady beat beside the road, which makes the speed and the depth visible
    for (let x = x0; x <= x1; x += 36) { const z = at(x, side, 9.5); sc.add(new THREE.CylinderGeometry(.09, .15, 8.4, 8), { m: M(x, 4.2, z), edge: 0, hull: 1.5 }); sc.line([x, 7.9, z - 1], [x, 7.9, z + 1], 1.8);
      if (x + 36 <= x1) for (const o of [-.9, .9]) sc.poly(Array.from({ length: 10 }, (_, i) => { const t = i / 9, xx = x + 36 * t; return [xx, 8 - 1.1 * 4 * t * (1 - t), z + o + (at(x + 36, side, 9.5) - z) * t]; }), .9, false, .5); } };
  clump(112, 1, 18, 'tpt'); pond(150, at(150, -1, 30), 9); clump(158, -1, 44, 'tht'); clump(206, 1, 20, 'ht'); paddy(258, at(258, -1, 34), 36, 30); hay(236, at(236, -1, 15)); clump(352, 1, 24, 'ptht'); mosque(366, at(366, -1, 24)); clump(392, -1, 22, 'tt');
  paddy(408, at(408, 1, 34), 34, 28); hay(430, at(430, 1, 15)); clump(440, -1, 20, 'tp'); pump(486, at(486, 1, 19)); clump(530, -1, 19, 'tht'); pond(562, at(562, 1, 28), 8); clump(588, 1, 42, 'thp'); kiln(634, at(634, -1, 44)); clump(690, 1, 32, 'pt'); clump(716, -1, 34, 'tp');
  clump(1212, -1, 34, 'ptt'); paddy(1246, at(1246, 1, 42), 34, 28); clump(1290, 1, 22, 'tht'); mosque(1322, at(1322, -1, 26)); shops(1366, 1); clump(1396, -1, 20, 'tpt');
  clump(1600, -1, 22, 'tht'); paddy(1640, at(1640, 1, 34), 32, 26); pond(1640, at(1640, -1, 30), 9); clump(1754, 1, 24, 'ptht'); mosque(1782, at(1782, -1, 26)); clump(1812, 1, 20, 'tpt'); hay(1826, at(1826, -1, 16)); clump(1866, -1, 22, 'tht'); clump(1926, -1, 46, 'ttt'); clump(1958, -1, 40, 'tptt'); clump(1992, -1, 34, 'ttt'); clump(2010, 1, 22, 'tpt');
  poles(96, 260, -1); poles(330, 636, -1); poles(1296, 1404, -1); poles(1584, 1656, 1); poles(1740, 1900, 1);
  const van = (x, side) => { // pedal van on the verge, with a lantern
    const z = at(x, side, 7.9); sc.box(x - 1.3, x + .6, .62, .74, z - .55, z + .55, { col: 0x8a6a3a, hull: 1.8 }); for (const [dx, dz] of [[-.5, -.6], [-.5, .6], [1.35, 0]]) sc.ring(x + dx, .42, z + dz, .42, 1.4, 20); sc.poly([[x + .6, .7, z], [x + 1.35, .42, z], [x + 1.2, 1.15, z]], 1.5); sc.line([x + 1.2, 1.15, z - .35], [x + 1.2, 1.15, z + .35], 1.5);
    for (let k = 0; k < 3; k++) sc.add(new THREE.SphereGeometry(.34, 12, 8), { m: M(x - .95 + k * .55, 1.0, z + (k % 2 - .5) * .3, 0, 0, 0, [1, .75, 1]), edge: 0, hull: 1.4 }); windows.push(x + 1.4, .95, z); };
  const net = (x, z, ry) => { // bheshal, the big bamboo lift net
    const m = M(x, WATER, z, 0, ry), q = v => v3.set(...v).applyMatrix4(m).toArray(), c = [[2, 5.5, -4.5], [2, 5.5, 4.5], [10, 3, 3], [10, 3, -3]]; for (const t of c) sc.line(q([0, 2, 0]), q(t), 1.7); sc.poly(c.map(q), 1.3, true); for (const dz of [-1.5, 1.5]) sc.line(q([0, 2, 0]), q([-.5, -.5, dz]), 1.7);
    const P = (u, v) => { const a = c[0].map((k, i) => k + (c[1][i] - k) * u), b = c[3].map((k, i) => k + (c[2][i] - k) * u); return q(a.map((k, i) => k + (b[i] - k) * v - (i === 1 ? 7 * u * (1 - u) * v * (1 - v) * 4 : 0))); };
    for (let i = 1; i < 9; i++) sc.poly(Array.from({ length: 9 }, (_, j) => P(i / 9, j / 8)), .8, false, .55).poly(Array.from({ length: 9 }, (_, j) => P(j / 8, i / 9)), .8, false, .55); windows.push(...q([0, 2.6, 0])); };
  for (const [x, sd] of [[176, -1], [372, 1], [512, -1], [1268, -1], [1418, 1], [1622, -1], [1772, 1]]) van(x, sd);
  net(806, -30, -.5); net(1126, 34, 2.6); net(838, 52, -.2);
  const flies = []; for (const [x, sd] of [[116, 1], [212, 1], [352, 1], [380, -1], [440, -1], [590, 1], [1290, 1], [1396, -1], [1600, -1], [1754, 1], [1812, 1]]) for (let k = 0; k < 12; k++) flies.push(x + (rr() - .5) * 34, .8 + rr() * 3.5, at(x, sd, 12 + rr() * 26));
  scene.add(glow(flies, .9, { uNear: { value: 2 } }));
  for (let x = 100; x < 1900; x += 100) if ((x < 640 || x > 1290) && abs(x - 1500) > 60 && !STOPS.some(q => abs(x - q.x) < 30)) sc.box(x - .18, x + .18, 0, 1.1, at(x, 1, 7.4) - .3, at(x, 1, 7.4) + .3, { col: 0xd8d0b0, hull: 1.8 }); // km stones
  scene.add(sc.build(scU));
  const winGlow = glow(windows, 2.6, { uNear: { value: 1 } }); scene.add(winGlow);

  const smokes = [[634, 25, at(634, -1, 44), 15, 1], [-21.1, 1.5, -10.2, 2.6, 0]].map(([x, y, z, h, far]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h * .7, h).translate(0, h / 2, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uFar: { value: far } }, vertexShader: COMMON + `uniform float uFar; varying vec2 v; varying float vL; void main(){ v=uv; vec4 w=modelMatrix*vec4(position,1.); vL=uFar>.5?reveal(w.xyz,vec2(40.,130.)):uLamp; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uTime; varying vec2 v; varying float vL; void main(){ float l=0.; for(int i=0;i<4;i++){ float k=float(i); float x=.5+(k-1.5)*.035+v.y*(sin(v.y*(7.+k)-uTime*(1.1+k*.13)+k*1.7)*.16+(k-1.5)*.07); float d=abs(v.x-x), f=fwidth(v.x); l+=smoothstep(f*1.8,f*.4,d); } gl_FragColor=vec4(vec3(1.),l*.6*smoothstep(1.,.25,v.y)*smoothstep(0.,.04,v.y)*vL); }` })); m.position.set(x, y, z); m.frustumCulled = false; scene.add(m); return m; });
  // a string of egrets over the river
  const birds = Array.from({ length: 9 }, (_, i) => { const g = new THREE.Group(), wings = [-1, 1].map(sd => { const w = new Part(); w.poly([[.25, 0, 0], [.1, .12, sd * .75], [-.35, 0, sd * 1.6]], 1.7).poly([[-.25, 0, 0], [-.35, 0, sd * 1.6]], 1, false, .7); const m = w.build({ ...R(90, 170) }); g.add(m); return m; }); const b = new Part(); b.line([.75, 0, 0], [-.6, 0, 0], 2.2); g.add(b.build({ ...R(90, 170) })); scene.add(g); return { g, wings, i }; });

  // ---------- Gabtoli, where it starts: lamp, tea stall, the sleeping city and a big moon ----------
  const own0 = { value: 1 }, gb = new Part(), lx = -14.6, lz = -7.2;
  gb.add(new THREE.CylinderGeometry(.07, .12, 6.6, 12), { m: M(lx, 3.3, lz), edge: 0, hull: 1.8 }); gb.poly([[lx, 6.6, lz], [lx + .25, 6.95, lz + .4], [lx + .5, 7, lz + 1.2]], 2.4); gb.box(lx + .3, lx + .72, 6.84, 7, lz + 1, lz + 1.7, { hull: 2 });
  gb.box(-16, -11, 0, .95, -10.6, -10.1, { col: WOODC }); gb.box(-16.2, -10.8, .95, 1.05, -10.8, -9.7, { col: WOODC }); for (const x of [-16, -11]) for (const z of [-10.4, -13]) gb.box(x - .06, x + .06, 0, 3, z - .06, z + .06, { hull: 1.6 });
  { const g = new THREE.BoxGeometry(6.2, .1, 4.2); gb.add(g, { m: M(-13.5, 3.05, -11.4, .13), col: 0x7a4030 }); for (let k = 0; k < 20; k++) { const x = -16.5 + k * .315; gb.line([x, 2.86, -9.32], [x, 3.4, -13.45], .9, .7); } }
  gb.add(new THREE.SphereGeometry(.24, 20, 12), { m: M(-14.6, 1.28, -10.2, 0, 0, 0, [1, .85, 1]), edge: 0, hull: 1.6 }); for (let k = 0; k < 5; k++) gb.add(new THREE.CylinderGeometry(.07, .055, .15, 12), { m: M(-13.6 + k * .24, 1.13, -10.1), edge: .9, hull: 1 });
  gb.box(-15.6, -12, .4, .48, -9.1, -8.7, { hull: 1.6 }); for (const x of [-15.4, -12.2]) gb.box(x - .05, x + .05, 0, .4, -9.05, -8.75, { hull: 1 });
  { const g = gb.build({ ...R(30, 60), uOwn: own0 }); g.position.x = -6.5; scene.add(g); }
  const lampGlow = glow([lx - 6, 6.8, lz + 1.35], 9, { uOwn: own0 }), stallGlow = glow([-19.9, 2.6, -11], 3.2, { uOwn: own0 }); scene.add(lampGlow, stallGlow);
  const city = new Part(), cityOwn = { value: .3 }, cityWin = [], cr = rng(3);
  for (let i = 0; i < 30; i++) { const a = (200 + i * 2.5) * DEG, D = 210 + cr() * 90, x = cos(a) * D, z = sin(a) * D, h = 10 + cr() * 18, w = 12 + cr() * 12; city.box(x - w / 2, x + w / 2, 0, h, z - w / 2, z + w / 2, { edge: 1.6, hull: 0 }); if (cr() < .6) city.line([x, h, z], [x, h + 5, z], 1.2); for (let k = 0; k < 4; k++) if (cr() < .8) cityWin.push(x + w / 2 + .3, 4 + cr() * (h - 6), z + (cr() - .5) * w * .7); }
  scene.add(city.build({ uMode: { value: 2 }, uOwn: cityOwn })); const cityGlow = glow(cityWin, 2.6, { uOwn: cityOwn }); scene.add(cityGlow);
  const moonOwn = { value: 1 };
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uOwn: moonOwn }, vertexShader: `varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform float uOwn,uDraw; varying vec2 v; float b(vec2 p,vec2 c,float r){ return smoothstep(r,r*.55,length(p-c)); }
      void main(){ float r=length(v), f=fwidth(r); float sea=b(v,vec2(-.3,.3),.5)+b(v,vec2(.2,.42),.36)+b(v,vec2(.36,-.05),.38)+b(v,vec2(-.42,-.25),.42)+b(v,vec2(.1,-.52),.26);
        float t=.86-.34*clamp(sea,0.,1.)-.3*smoothstep(-.2,1.1,dot(v,vec2(.6,-.6)));
        float y=(v.y+v.x*.25)*24., fy=fwidth(y); float h=smoothstep(t+fy,t-fy,abs(fract(y)-.5)*2.); // engraved disc
        float rim=smoothstep(.018+f,.018,abs(r-.965)); float a=smoothstep(1.,1.-f,r);
        float d=smoothstep(0.,.8,uDraw); gl_FragColor=vec4(vec3(1.),a*max(h*.36*smoothstep(.965,.94,r),rim*.9)*uOwn*d); }` })); moon.renderOrder = -1; scene.add(moon);
  const sr = rng(21), sp = []; for (let i = 0; i < 500; i++) { const a = sr() * TAU, e = sr() * 1.1 + .02; sp.push(cos(a) * cos(e) * 2400, sin(e) * 2400, sin(a) * cos(e) * 2400); }
  const starsM = new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, depthWrite: false }), stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)), starsM); stars.frustumCulled = false; stars.renderOrder = -2; scene.add(stars);

  // ---------- words laid on the land, like a map seen from the sky ----------
  const label = (lines, x, z, w, rot, own, y = .3) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: toTex(drawLabel(lines)) }, uOwn: own }, vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `uniform sampler2D t; uniform float uOwn; varying vec2 v; void main(){ gl_FragColor=vec4(texture2D(t,v).rgb*uOwn,1.); }` })); m.rotation.set(-PI / 2, 0, -PI / 2 + rot); m.rotation.order = 'YXZ'; m.rotation.set(-PI / 2, -PI / 2 + rot, 0); m.position.set(x, y, z); m.renderOrder = 3; scene.add(m); return own; };
  const lRiver = label([['যমুনা নদী', 190, 250], ['JAMUNA RIVER', 400, 96, 34]], 884, -34, 60, 0, { value: 0 });
  const lWest = label([['নাটোর · রাজশাহী', 190, 200], ['NATORE · RAJSHAHI', 380, 92, 16]], FORK + 92, roadZ(FORK + 92) - 33, 46, 0, { value: 0 });
  const lNorth = label([['বগুড়া', 190, 230], ['BOGURA', 390, 92, 30]], FORK + 92, branchZ(FORK + 92) + 23, 42, 0, { value: 0 });

  // ---------- the hubs, and the goods that go to them ----------
  for (const q of STOPS) { const a = atan2(slope(q.x), 1), c = cos(a), n = sin(a), ox = q.x - n * LANE, oz = roadZ(q.x) + c * LANE; q.frame = { a, at: (lx, lz) => [ox + lx * c - lz * n, oz + lx * n + lz * c] }; } // the truck's own axes when parked there
  const hb = new Part(); // long shed with roller doors and a dock, its front to the road
  hb.box(-17, 7, 0, 3.9, -23, -14.5, { col: 0x8a8f96, edge: 1.6, hull: 2.6 }); hb.box(-17.6, 7.6, 3.9, 4.3, -23.6, -12.6, { col: 0x8a8f96, edge: 1.6, hull: 2.6 }); hb.box(-17, 7, 0, .8, -14.5, -12.9, { col: 0x8a8f96, edge: 1.4 });
  for (let d = 0; d < 4; d++) { const x0 = -15.6 + d * 5.7; hb.poly([[x0, .8, -14.48], [x0, 3.5, -14.48], [x0 + 4.2, 3.5, -14.48], [x0 + 4.2, .8, -14.48]], 1.8); for (let y = d === 1 ? 2.9 : 1.1; y < 3.5; y += .3) hb.line([x0, y, -14.48], [x0 + 4.2, y, -14.48], .9, .6); }
  for (let k = 0; k < 13; k++) hb.line([-17.2 + k * 2.05, 4.32, -23.4], [-17.2 + k * 2.05, 4.32, -12.8], .9, .35);
  for (const lx of [-19, 9]) { hb.add(new THREE.CylinderGeometry(.08, .13, 7.4, 10), { m: M(lx, 3.7, -10.5), edge: 0, hull: 1.7 }); hb.poly([[lx, 7.4, -10.5], [lx, 7.8, -9.9], [lx, 7.8, -9]], 2); }
  for (let k = 0; k < 7; k++) hb.line([-9.2 + k * 2.4, 4.3, -13.2], [-9.2 + k * 2.4, 4.7, -13], 1.6); // struts under the name board
  const hub0 = hb.build({ ...R(45, 120), uHatch: { value: .5 } });
  const signG = new THREE.PlaneGeometry(15.5, 3.875).translate(-2, 6.5, -12.9);
  let gabtoli;
  [['গাবতলী হাব', 'GABTOLI'], ['টাঙ্গাইল হাব', 'TANGAIL'], ['নাটোর হাব', 'NATORE'], ['রাজশাহী হাব', 'RAJSHAHI']].forEach(([bn, en], i) => {
    const q = i ? STOPS[i - 1] : { frame: { a: 0, at: (x, z) => [x, z + LANE] } }, g = new THREE.Group(), [x, z] = q.frame.at(0, 0), own = { value: 0 }; if (!i) gabtoli = own;
    const sign = new THREE.Mesh(signG, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: toTex(drawLabel([[bn, 196, 232], [en, 408, 104, 34]])) }, uOwn: own }, vertexShader: `varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D t; uniform float uOwn; varying vec2 v; void main(){ vec2 e=min(v,1.-v)*vec2(20.,5.), f=fwidth(e); float d=min(e.x,e.y), w=max(f.x,f.y); float b=1.-smoothstep(.1,.1+w,d)+smoothstep(.26-w,.26,d)*(1.-smoothstep(.31,.31+w,d)); gl_FragColor=vec4((texture2D(t,v).rgb+b)*uOwn,1.); }` }));
    g.add(hub0.clone(), sign, glow([-19, 7.6, -8.9, 9, 7.6, -8.9], 6, i ? { uNear: { value: 1 } } : { uOwn: own0 }), glow([-13.5, 2.9, -14.2, -7.8, 2.2, -14.6, -2.1, 2.9, -14.2, 3.6, 2.9, -14.2], 2.4, i ? { uNear: { value: 1 } } : { uOwn: own0 })); g.position.set(x, 0, z); g.rotation.y = -q.frame.a; scene.add(g); q.sign = own;
  });
  const kinds = GOODS.map(k => buildItem(k)), items = []; let landed = 0;
  for (let k = 0; k < 3; k++) for (let i = 0; i < 18; i++) {
    const g = kinds[k].clone(), stop = STOPS.findIndex(q => q.k === k), b = slot(i), w = slot(17 - i, 1.12), yard = [-6.9 - k * 2.5 + w[0], w[1], -7.5 + w[2]], [dx, dz] = STOPS[stop].frame.at(-8.6 + w[0], -6.2 + w[2]);
    scene.add(g); items.push({ g, i, n: k * 18 + i, stop, bed: [.93 - k * 2.06 + b[0], 1.12 + b[1], b[2]], yard, drop: [dx, w[1], dz], spin: ((i * 7) % 5 - 2) * .05 });
  }

  // ---------- other traffic, always moving, so the road is alive even when nobody scrolls ----------
  const others = [], op = new Part(), stationOwn = { value: 0 };
  op.box(-4, 1.8, .9, 3.2, -1.15, 1.15, { col: 0x2a4a6a }); op.box(1.9, 3.9, .7, 2.7, -1.1, 1.1, { col: 0x8a8a8a }); for (let k = 0; k < 5; k++) op.line([-3.4 + k * 1.1, 1, 1.16], [-3.4 + k * 1.1, 3.1, 1.16], 1); op.poly([[3.91, 1.7, -.95], [3.91, 1.7, .95], [3.91, 2.5, .95], [3.91, 2.5, -.95]], 1.2, true);
  for (const x of [-2.6, 2.8]) for (const s of [-1, 1]) op.add(new THREE.CylinderGeometry(.5, .5, .3, 24), { m: M(x, .5, s, PI / 2), edge: 1, hull: 1.6, col: 0x222222 });
  const trafficOwn = { value: 0 }, op0 = op.build({ ...R(60, 130), uOwn: trafficOwn });
  const busP = new Part(); busP.box(-5.4, 5.4, .7, 3.3, -1.2, 1.2, { hull: 2.4, edge: 1.5 }); for (const sd of [-1, 1]) { busP.line([-5.4, 1.6, sd * 1.21], [5.4, 1.6, sd * 1.21], 1.2); for (let k = 0; k < 8; k++) busP.poly([[-5 + k * 1.2, 1.9, sd * 1.21], [-4 + k * 1.2, 1.9, sd * 1.21], [-4 + k * 1.2, 2.8, sd * 1.21], [-5 + k * 1.2, 2.8, sd * 1.21]], 1.1, true); for (const x of [-3.4, 3.4]) busP.add(new THREE.CylinderGeometry(.52, .52, .3, 24), { m: M(x, .52, sd, PI / 2), edge: 1, hull: 1.6 }); } for (let k = 0; k < 6; k++) busP.box(-4.4 + k * 1.5, -3.4 + k * 1.5, 3.3, 3.75, -.8 + (k % 2) * .5, .4 + (k % 2) * .5, { hull: 1.4, edge: .9 }); busP.poly([[5.41, 1.7, -1], [5.41, 1.7, 1], [5.41, 2.9, 1], [5.41, 2.9, -1]], 1.3, true);
  const bus0 = busP.build({ ...R(60, 130), uOwn: trafficOwn }), busWin = [-1, 1].flatMap(sd => Array.from({ length: 8 }, (_, k) => [-4.5 + k * 1.2, 2.35, sd * 1.25]).flat());
  for (const [x, sd, o, ry] of [[474, 1, 12, .1], [1392, 1, 12, 3.1], [1404, 1, 12.3, 3.2]]) { const g = op.build(scU); g.position.set(x, 0, at(x, sd, o)); g.rotation.y = ry; scene.add(g); props.push(g); }
  label([['ফিলিং স্টেশন', 256, 240]], 486, at(486, 1, 19), 15, PI / 2, stationOwn, 5.6);
  { const g = new THREE.Group(); g.add(bus0, glow([5.5, 1.1, .85, 5.5, 1.1, -.85], 3, { uOwn: trafficOwn }), glow(busWin, 1.1, { uOwn: trafficOwn })); scene.add(g); others.push(g); }
  for (let i = 0; i < 2; i++) { const g = new THREE.Group(); g.add(op0.clone(), glow([4, 1.1, .8, 4, 1.1, -.8], 3, { uOwn: trafficOwn })); scene.add(g); others.push(g); }

  // ---------- frame ----------
  let p = 0, target = 0, last = performance.now(), heading = 0, prevX = 0, speed = 0, W = 1, H = 1, frozen = null, t0;
  function frame(now) {
    t0 ??= now; const dt = min(.05, (now - last) / 1000); last = now;
    p += (target - p) * (1 - exp(-dt * 4.2)); // one damped value drives everything, so wheel steps never show
    if (frozen !== null) p = frozen;
    const t = frozen !== null ? 9 : (now - t0) / 1000, x = distance(p); U.uTime.value = t;
    speed += ((dt ? (x - prevX) / dt : 0) - speed) * .12; prevX = x;
    const sl = slope(x), ang = atan2(sl, 1), c = cos(ang), s = sin(ang), y = elev(x) , tx = x - s * LANE, tz = roadZ(x) + c * LANE;
    const drive = clamp(abs(speed) / 40), curve = (slope(x + 6) - slope(x - 6)) * 1.2;
    truck.position.set(tx, y, tz); truck.rotation.set(0, -ang, 0); truck.rotation.order = 'YZX'; truck.rotation.z = atan2(elev(x + 3) - elev(x - 3), 6);
    body.position.y = .006 * sin(t * 48) * (1 - drive) + drive * (.022 * sin(t * 9.1) + .014 * sin(t * 15.7)); body.rotation.x = curve + drive * .006 * sin(t * 7.3); body.rotation.z = drive * .005 * sin(t * 5.1);
    tarpU.uClip.value = tarpEdge(p); tarpU.uSag.value = loadEnd(p); gate.rotation.z = gateOpen(p) * 1.72; hemG.position.x = tarpEdge(p); hemG.visible = tarpEdge(p) > -4.2 && tarpEdge(p) < 1.9;
    truck.updateMatrixWorld(); landed = 0;
    for (const it of items) {
      const st = STOPS[it.stop], up = clamp((p - loadAt(it.n)) / .018), span = st.end - st.go - .014, down = clamp((p - st.go - (17 - it.i) / 18 * span) / .014), e = v => v * v * (3 - 2 * v);
      landed += (up >= 1) + (down >= 1);
      v3.set(...it.bed).applyMatrix4(truck.matrixWorld); const hi = v3.y;
      if (up < 1) { const k = e(up); it.g.position.set(it.yard[0] + (v3.x - it.yard[0]) * k, it.yard[1] + (hi - it.yard[1]) * k + sin(up * PI) * 2.6, it.yard[2] + (v3.z - it.yard[2]) * k); it.g.rotation.set(sin(up * PI) * .25, it.spin * (1 - k), 0); }
      else { const k = e(down); it.g.position.set(v3.x + (it.drop[0] - v3.x) * k, hi + (it.drop[1] - hi) * k + sin(down * PI) * 2.4, v3.z + (it.drop[2] - v3.z) * k); it.g.rotation.set(sin(down * PI) * .25, truck.rotation.y + it.spin * k, 0); }
      it.g.visible = up < 1 || down > 0 ? it.g.position.distanceTo(truck.position) < 90 : tarpU.uClip.value > it.bed[0] - .6;
    }
    { let near = STOPS[0]; for (const q of STOPS) if (abs(x - q.x) < abs(x - near.x)) near = q; const f = near.frame; U.uHub.value.set(f.at(-5, -8)[0], f.at(-5, -8)[1], 1.15 * (1 - S(30, 110, abs(x - near.x)))); }
    for (const w of wheels) w.rotation.z = -x / .52;
    U.uTruck.value.set(tx, y, tz); U.uFwd.value.set(c, s);
    const intro = frozen !== null ? 1 : clamp(t / 3.4); U.uDraw.value = intro * (2 - intro) * 1.1; U.uPaint.value = !paint ? 0 : frozen !== null ? 1 : S(2.3, 4.6, t);
    const lightsOn = S(.168, .182, p);
    U.uHead.value = lightsOn; headGlow.material.uniforms.uOwn.value = lightsOn * .9; tail.material.uniforms.uOwn.value = .5 * lightsOn;
    bulbs.material.uniforms.uOwn.value = S(.5, 1, intro) * (.75 + .25 * sin(t * 2));
    const flick = .93 + .07 * sin(t * 23) * sin(t * 3.1); U.uLamp.value = flick * S(.45, 1, intro) * (1 - S(10, 70, x)); own0.value = S(.2, .9, intro) * (1 - S(20, 80, x)); gabtoli.value = S(.05, .08, p) * (1 - S(20, 80, x)); cityOwn.value = .34 * S(.3, 1, intro) * (1 - S(0, 40, x)); moonOwn.value = S(.5, 1, intro) * (1 - S(0, 30, x));
    starsM.opacity = .7 * S(.2, 1, intro); winGlow.material.uniforms.uOwn.value = S(20, 90, x) * .7;
    U.uBranch.value = 1 - S(1470, 1600, x); uAhead.value = 110 + 120 * S(20, 260, x) + 130 * S(1290, 1370, x) * (1 - S(1560, 1660, x)); U.uGlow.value = 1; U.uBase.value = 1;
    lRiver.value = .5 * S(760, 815, x) * (1 - S(930, 1010, x)); lWest.value = .85 * S(1345, 1400, x) * (1 - S(1475, 1515, x)); lNorth.value = .7 * S(1345, 1400, x) * (1 - S(1470, 1540, x));
    let atStop = 0; for (const q of STOPS) atStop = max(atStop, 1 - S(25, 85, abs(x - q.x))); // the road clears while we unload
    trafficOwn.value = S(70, 190, x) * (1 - atStop);
    others.forEach((g, i) => { const span = 420, q = ((i * 157 + 40 - t * 17 - x) % span + span) % span - span / 2, ox = x + q, os = slope(ox), oa = atan2(os, 1); g.position.set(ox + sin(oa) * LANE, elev(ox), roadZ(ox) - cos(oa) * LANE); g.rotation.y = PI - oa; g.visible = abs(q) < 190 && trafficOwn.value > .01; });
    for (const q of STOPS) q.sign.value = .85 * (1 - S(30, 95, abs(x - q.x)));
    stationOwn.value = .8 * S(486 - 120, 486 - 50, x) * (1 - S(486 + 20, 486 + 70, x));
    for (const m of smokes) m.rotation.y = atan2(camera.position.x - m.position.x, camera.position.z - m.position.z);
    for (const { g, wings, i } of birds) { const k = i - 4, f = sin(t * 7 + i * .9) * .55; g.visible = x > 720 && x < 1200; g.position.set(985 - abs(k) * 3.4 - (t * 2.2) % 70, 19 + sin(t * .8 + i) * .5, -34 + k * 3.1 + t * .6 % 12); g.rotation.y = PI; wings[0].rotation.x = f; wings[1].rotation.x = -f; }
    for (const g of props) g.visible = abs(g.position.x - x) < 260;
    boats.forEach((b, i) => { b.position.y = WATER + .12 * sin(t * 1.1 + i); b.rotation.x = .05 * sin(t * .9 + i * 2); });

    // camera: one continuous orbit that never holds still
    heading += (atan2(slope(x + 12), 1) - heading) * (frozen !== null ? 1 : 1 - exp(-dt * 2.2));
    const portrait = W / H < .85, idle = frozen !== null || calm ? 0 : 1, az = (CAM.az(p) + idle * 1.6 * sin(t * .23)) * DEG, el = (CAM.el(p) + idle * .5 * sin(t * .31 + 1)) * DEG, fov = portrait ? 52 : CAM.fov(p), dist = CAM.dist(p) * (portrait ? 1.15 : tan(15 * DEG) / tan(fov * DEG / 2)), ahead = CAM.ahead(p);
    const ca = -cos(az), sa = sin(az), ch = cos(heading), sh = sin(heading), lxp = x + ahead, look = v3.set(lxp, elev(lxp) + 1.85 + CAM.lift(p), (roadZ(lxp) * .5 + (tz + sl * ahead) * .5));
    if (ahead < 2) look.z = tz + sl * ahead; else look.z += (tz - look.z) * (1 - S(2, 12, ahead));
    camera.position.set(look.x + (ca * ch - sa * sh) * cos(el) * dist, look.y + sin(el) * dist, look.z + (ca * sh + sa * ch) * cos(el) * dist);
    camera.up.set(0, 1, 0); camera.lookAt(look);
    camera.near = max(.4, dist * .05); camera.far = 2600 + dist; camera.fov = fov; U.uFov.value = 2 * tan(fov * DEG / 2); U.uRef.value = 15 * (30 / fov);
    const sx = portrait ? 0 : .175 * CAM.shift(p), sy = portrait ? .06 * CAM.shift(p) : 0; camera.setViewOffset(W, H, -sx * W, -sy * H, W, H);
    camera.updateProjectionMatrix();
    if (moonOwn.value > 0) { const d = 1500, f = new THREE.Vector3(-.775, 0, -.632).normalize(), m = 108; moon.position.copy(camera.position).addScaledVector(f, d); moon.position.y += 128; moon.scale.setScalar(m * 2); moon.lookAt(camera.position); moon.position.x += 0; }
    stars.position.copy(camera.position);
    renderer.render(scene, camera);
  }
  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; const dpr = min(devicePixelRatio, 2);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); camera.aspect = W / H; U.uRes.value.set(W * dpr, H * dpr); U.uPx.value = dpr * clamp(H / 860, .7, 1.5);
  }
  addEventListener('resize', resize); resize();
  renderer.compile(scene, camera); for (const m of scene.children) m.traverse(o => { for (const k of ['t', 'uInk', 'uArtCol']) { const v = o.material?.uniforms?.[k]?.value; if (v?.isTexture) renderer.initTexture(v); } });
  new IntersectionObserver(([e]) => { last = performance.now(); renderer.setAnimationLoop(e.isIntersecting ? frame : null); }).observe(canvas);
  return { panels: Object.fromEntries(Object.entries(panels).map(([n, pair]) => [n, pair[+paint]])), set: v => { target = v; }, get p() { return p; }, freeze: v => { frozen = v; },
    // for the sound: how fast, how far away, over water, something passing
    get feel() { return { run: p > .165, landed, s: clamp(abs(speed) / 45), far: S(15, 85, camera.position.distanceTo(truck.position)), water: S(B0 - 60, B0 + 20, prevX) * (1 - S(B1 - 20, B1 + 60, prevX)), passing: trafficOwn.value * max(0, ...others.map(g => 1 - abs(g.position.x - prevX) / 45)), end: S(.97, 1, p) }; },
  };
}
const WOODC = 0x7a5230;
