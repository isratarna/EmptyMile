 import * as THREE from './vendor/three.module.min.js';

// Scroll-driven 3D line-art scene: black hidden-line meshes with white edges, amber lights only.
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const AMBER = 0xffb347;
const KEYS = ['rajshahi', 'natore', 'sirajganj', 'tangail']; // cab wall -> gate
const HUB = { tangail: 80, sirajganj: 220, natore: 260, rajshahi: 320 }; // world x of each hub

const ID = new THREE.Matrix4();
const _v = new THREE.Vector3();
const BLACK = new THREE.MeshBasicMaterial({
  color: 0x000000, side: THREE.DoubleSide,
  polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
});

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const circ = (cx, cy, r, n = 16) => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a), 0]); } return p; };

// Matrix from translation, Euler angles (radians), scale
function M(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
const MUL = (a, b) => a.clone().multiply(b);

// Road height: ramp up to the Jamuna deck (x 116..120), deck to x 204, ramp down to 208
function elev(x) {
  if (x <= 116) return 0;
  if (x < 120) return 1.6 * sstep(116, 120, x);
  if (x <= 204) return 1.6;
  if (x < 208) return 1.6 * (1 - sstep(204, 208, x));
  return 0;
}
// Side road from +Z that merges into the main road near x 112
const onJoin = (x, z) => z > 4 && Math.abs(x - (112 - (z - 4.5) * 0.889)) < 6.5;
const HUBS = [80, 220, 260, 320];

// Builder: accumulates black faces (f) and white edge segments (l) in flat arrays
function pushV(arr, attr, m) {
  for (let i = 0; i < attr.count; i++) { _v.fromBufferAttribute(attr, i).applyMatrix4(m); arr.push(_v.x, _v.y, _v.z); }
}
class Bld {
  constructor(lm) { this.f = []; this.l = []; this.lm = lm; }
  g(geom, m = ID, faces = true) {
    if (faces) {
      const s = geom.index ? geom.toNonIndexed() : geom;
      pushV(this.f, s.attributes.position, m);
      if (s !== geom) s.dispose();
    }
    const e = new THREE.EdgesGeometry(geom, 20);
    pushV(this.l, e.attributes.position, m);
    e.dispose(); geom.dispose();
    return this;
  }
  tri(a, b, c, m = ID) { for (const p of [a, b, c]) { _v.set(p[0], p[1], p[2]).applyMatrix4(m); this.f.push(_v.x, _v.y, _v.z); } return this; }
  quad(a, b, c, d, m = ID) { return this.tri(a, b, c, m).tri(a, c, d, m); }
  seg(a, b, m = ID) {
    _v.set(a[0], a[1], a[2]).applyMatrix4(m); this.l.push(_v.x, _v.y, _v.z);
    _v.set(b[0], b[1], b[2]).applyMatrix4(m); this.l.push(_v.x, _v.y, _v.z);
    return this;
  }
  poly(pts, m = ID, closed = false) {
    const n = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < n; i++) this.seg(pts[i], pts[(i + 1) % pts.length], m);
    return this;
  }
  box(cx, cy, cz, sx, sy, sz, T = ID) { return this.g(new THREE.BoxGeometry(sx, sy, sz), MUL(T, M(cx, cy, cz))); }
  cyl(r, h, seg, m = ID) { return this.g(new THREE.CylinderGeometry(r, r, h, seg), m); }
}
const geo = (a) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); return g; };
function toObj(b, lm) {
  const g = new THREE.Group();
  if (b.f.length) g.add(new THREE.Mesh(geo(b.f), BLACK));
  if (b.l.length) g.add(new THREE.LineSegments(geo(b.l), lm || b.lm));
  return g;
}
// Ribbon (road strip) along [x,z] points; adds black faces, returns left/right edge points
function ribbon(b, pts, w, faces = true) {
  const L = [], R = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)];
    const tx = c[0] - a[0], tz = c[1] - a[1], len = Math.hypot(tx, tz) || 1;
    const nx = (-tz / len) * w / 2, nz = (tx / len) * w / 2;
    const x = pts[i][0], z = pts[i][1], y = elev(x);
    L.push([x + nx, y, z + nz]); R.push([x - nx, y, z - nz]);
  }
  if (faces) for (let i = 0; i < pts.length - 1; i++) b.quad(L[i], R[i], R[i + 1], L[i + 1]);
  return { L, R };
}
const lift = (P, dy) => P.map((p) => [p[0], p[1] + dy, p[2]]);

// Shared scene pieces that depend on per-scene state are built inside createScene
export function createScene(canvas) {
  const S = {
    d: 0, cam: 0, intro: 0, lines: 1, lamp: 1, stars: 0, moon: 0, headlights: 0, glow: 0, sun: 0,
    tarp: 0, tarpFold: 0, ropes: 1, side: 0, gate: 0,
    goods: { tangail: 1, sirajganj: 1, natore: 1, rajshahi: 1 },
    ghost: { tangail: 0, sirajganj: 0, natore: 0, rajshahi: 0 },
    people: { loader: 0, operator: 0, receiver: 0 },
    pose: { loader: 0, operator: 0, receiver: 0 },
    phone: 0, train: 0, fade: 0,
  };

  // Opacity registry: every material whose opacity follows S
  const FADE = [];
  const own = (m, fn) => { FADE.push([m, fn]); return m; };
  const mkLine = (c = 0xffffff) => new THREE.LineBasicMaterial({ color: c, transparent: true });
  const LS = own(mkLine(), () => S.lines * S.intro); // scenery
  const LT = own(mkLine(), () => S.lines * S.intro); // truck
  const LE = own(mkLine(), () => Math.min(1, S.lines * 1.8) * S.intro); // road edges and lanes, brighter so the merge reads
  let flick = 1;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.3, 2000);
  scene.add(camera);

  // Fullscreen black quad for the outro fade
  const fadeQuad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthTest: false }));
  fadeQuad.position.z = -0.5; fadeQuad.renderOrder = 999; camera.add(fadeQuad);

  // Glow textures (sprites only, no surface textures)
  const texFrom = (w, h, fn) => { const d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = fn(x, y); d[i] = 255; d[i + 1] = 179; d[i + 2] = 71; d[i + 3] = Math.round(255 * a); } const t = new THREE.DataTexture(d, w, h); t.needsUpdate = true; return t; };
  const glowTex = texFrom(64, 64, (x, y) => { const r = Math.hypot(x - 31.5, y - 31.5) / 31.5; return Math.max(0, 1 - r) ** 2; });
  const dawnTex = () => texFrom(4, 256, (x, y) => Math.min(1, (y / 255) * 1.4) * (y > 60 ? 1 : 0));

  // ---------------- Road, bridge, water ----------------
  const road = new Bld(LE);
  const mainPts = []; for (let x = -30; x <= 340; x += 2) mainPts.push([x, 0]);
  const main = ribbon(road, mainPts, 9);
  road.poly(lift(main.L, 0.02)); road.poly(lift(main.R, 0.02));
  const mainIn = ribbon(road, mainPts, 8.5, false); road.poly(lift(mainIn.L, 0.02)); road.poly(lift(mainIn.R, 0.02));
  for (let x = -30; x < 340; x += 6) road.seg([x, elev(x) + 0.02, 0], [x + 3, elev(x + 3) + 0.02, 0]);
  // merge: side road from (84,36) to (112,4.5), gore hatch and centre dashes
  const joinPts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; joinPts.push([84 + 28 * t, 36 - 31.5 * t]); }
  const join = ribbon(road, joinPts, 7);
  road.poly(lift(join.L, 0.02)); road.poly(lift(join.R, 0.02));
  const joinIn = ribbon(road, joinPts, 6.4, false); road.poly(lift(joinIn.L, 0.02)); road.poly(lift(joinIn.R, 0.02));
  for (let i = 0; i < 10; i += 2) road.seg([joinPts[i][0], 0.02, joinPts[i][1]], [joinPts[i + 1][0], 0.02, joinPts[i + 1][1]]);
  for (let i = 0; i < 6; i++) road.seg([98 + i * 2, 0.03, 4.5], [101 + i * 2, 0.03, 8.2]);
  road.seg([99, 0.03, 4.5], [112, 0.03, 4.5]);
  // fork: branch bends north (-Z) after Hatikumrul
  const brPts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; brPts.push([226 + 70 * t, -60 * t * t]); }
  const branch = ribbon(road, brPts, 7);
  road.poly(lift(branch.L, 0.02)); road.poly(lift(branch.R, 0.02));
  for (let i = 0; i < 20; i += 4) road.seg([brPts[i][0], 0.02, brPts[i][1]], [brPts[i + 1][0], 0.02, brPts[i + 1][1]]);

  const br = new Bld(LS); // Jamuna bridge
  br.box(162, 1.25, 0, 84, 0.7, 9.2);
  for (let i = 0; i <= 21; i++) for (const s of [-3.6, 3.6]) br.box(120 + 4 * i, -1.05, s, 0.9, 3.9, 0.9);
  for (const s of [-1, 1]) {
    br.poly([[120, 2.1, s * 4.6], [204, 2.1, s * 4.6]]); br.poly([[120, 2.6, s * 4.6], [204, 2.6, s * 4.6]]);
    for (let x = 120; x <= 204; x += 2) br.seg([x, 1.6, s * 4.6], [x, 2.6, s * 4.6]);
    for (let x = 120; x <= 200; x += 8) {
      br.seg([x, 1.6, s * 4.8], [x, 7.0, s * 4.8]); br.seg([x, 7.0, s * 4.8], [x, 7.0, s * 4.0]);
      br.box(x, 6.85, s * 4.0, 0.5, 0.2, 0.4);
    }
  }
  const bridgeLamps = []; for (let x = 120; x <= 200; x += 8) for (const s of [-1, 1]) bridgeLamps.push(x, 6.75, s * 4.0);
  // railway bridge on the far (-Z) side
  const rw = new Bld(LS);
  rw.box(162, 0.9, -25, 88, 0.6, 4);
  for (let i = 0; i <= 21; i++) rw.box(118 + 4 * i, -1.2, -25, 1.2, 3.6, 1.2);
  rw.poly([[118, 1.25, -24.2], [206, 1.25, -24.2]]); rw.poly([[118, 1.25, -25.8], [206, 1.25, -25.8]]);
  // water with ripples and moon column
  const wb = new Bld(LS);
  wb.quad([112, -3, -140], [240, -3, -140], [240, -3, 140], [112, -3, 140]);
  const rr = rng(7);
  for (let i = 0; i < 260; i++) { const x = 116 + rr() * 124, z = -60 + rr() * 120, w = 1.5 + rr() * 3; wb.seg([x - w, -2.96, z], [x + w, -2.96, z]); }
  for (let z = 10; z <= 60; z += 2.2) { const w = 2 + rr() * 3; wb.seg([160 - w, -2.96, z], [160 + w, -2.96, z]); }
  // sandbar with kash grass
  wb.box(162, -2.8, 28, 14, 0.6, 9);
  for (let i = 0; i < 12; i++) {
    const gx = 155 + rr() * 14, gz = 23 + rr() * 10;
    for (let k = 0; k < 5; k++) { const lean = (rr() - 0.5) * 0.4, h = 1.1 + rr() * 0.6; wb.seg([gx + k * 0.12, -2.5, gz], [gx + k * 0.12 + lean, -2.5 + h, gz]); }
  }
  // fishing boats with lanterns
  const boatPts = [], lanternPts = [];
  for (const [bx, bz, ry] of [[140, 20, 0.3], [172, -45, -0.4], [186, 48, 1.1]]) {
    const T = M(bx, 0, bz, 0, ry, 0);
    wb.box(0, -2.7, 0, 3.2, 0.7, 1.2, T);
    wb.box(-0.4, -1.8, 0, 1.2, 0.9, 0.9, T);
    wb.seg([-0.4, -1.4, 0], [-0.4, 0.6, 0], T);
    lanternPts.push(bx + 1.2 * Math.cos(ry), -1.2, bz - 1.2 * Math.sin(ry));
    boatPts.push(bx, bz);
  }

  // Train on the railway bridge: S.train 0..1 across the bridge
  const train = new THREE.Group();
  {
    const tb = new Bld(LS);
    tb.box(44, 3.0, 0, 12, 3.6, 3.0);
    for (let k = 0; k < 4; k++) { const cx = 4.75 + 9.5 * k; tb.box(cx, 2.7, 0, 9.3, 3.0, 2.6); tb.poly([[cx - 4.4, 3.4, 1.32], [cx + 4.4, 3.4, 1.32]]); }
    train.add(toObj(tb)); train.position.set(68, 0, -25);
  }

  // ---------------- Props: road furniture, trees, buildings ----------------
  const pr = new Bld(LS);
  for (let k = 1; k <= 7; k++) {
    const x = 40 * k; if (x > 116 && x < 208) continue;
    const e = elev(x); pr.seg([x, e, 5.9], [x, e + 1.3, 5.9]); pr.box(x, e + 1.4, 5.9, 0.05, 0.4, 0.35);
  }
  const pxs = []; for (let x = -10; x <= 330; x += 30) if (x < 110 || x > 210) pxs.push(x);
  const poleOk = (x, s) => !onJoin(x, s * 6.4) && x > 60 && !HUBS.some((h) => Math.abs(x - h) < 11);
  for (const s of [-1, 1]) {
    const z = s * 6.4;
    pxs.forEach((x) => { if (!poleOk(x, s)) return; pr.seg([x, 0, z], [x, 7.2, z]); pr.seg([x, 6.9, z - 0.6], [x, 6.9, z + 0.6]); });
    for (let i = 0; i < pxs.length - 1; i++) {
      if (!poleOk(pxs[i], s) || !poleOk(pxs[i + 1], s)) continue;
      for (const dz of [-0.5, 0, 0.5]) {
        const pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8; pts.push([lerp3([pxs[i], 0, 0], [pxs[i + 1], 0, 0], t)[0], 6.9 - 0.9 * 4 * t * (1 - t), z + dz]); }
        pr.poly(pts);
      }
    }
  }
  // paddy rows (lines only) on -Z side
  const pd = new Bld(LS);
  for (let z = -60; z <= -32; z += 2.2) {
    for (let x = -20; x < 330; x += 2.6) { if (x > 108 && x < 214) continue; pd.seg([x, 0.01, z], [x + 1.4, 0.01, z]); }
  }
  // trees (not on the bridge or the merge)
  const rt = rng(31);
  const trees = [];
  for (let i = 0; i < 46; i++) {
    const x = rt() < 0.5 ? 15 + rt() * 95 : 212 + rt() * 110;
    const z = (rt() < 0.5 ? -1 : 1) * (9 + rt() * 16);
    if (onJoin(x, z) || HUBS.some((h) => Math.abs(x - h) < 11) || Math.abs(x - 45) < 9 && z > 0 && z < 16) continue;
    trees.push([x, z, 1.8 + rt() * 0.4]);
  }
  for (let i = 0; i < 6; i++) trees.push([300 + i * 6.5, (i % 2 ? 27 : 31) + rt() * 2, 2.6]);
  for (const [x, z, r] of trees) {
    pr.cyl(0.2, 2.4, 6, M(x, 1.2, z));
    pr.g(new THREE.IcosahedronGeometry(r, 0), M(x, 3.7, z));
  }
  // restaurant at d 900 with lit windows
  pr.box(45, 2, 11, 10, 4, 6); pr.box(45, 4.2, 11, 10.6, 0.4, 6.6);
  for (let i = -3; i <= 3; i += 3) pr.poly([[45 + i - 1, 1, 8], [45 + i + 1, 1, 8], [45 + i + 1, 3, 8], [45 + i - 1, 3, 8]], ID, true);
  // Tangail hub at d 1600 and the other hubs
  const hub = (x, z) => {
    pr.box(x, 2, z, 12, 4, 6); pr.box(x, 4.2, z, 12.6, 0.4, 6.6);
    pr.box(x - 4.5, 1.6, z - 3.6, 0.2, 3.2, 0.2); pr.box(x + 4.5, 1.6, z - 3.6, 0.2, 3.2, 0.2);
    pr.box(x, 3.4, z - 3.7, 6, 1.2, 0.2);
    pr.box(x + 4.5, 0.6, z - 4, 1.2, 1.2, 1.2); pr.box(x + 4.5, 1.8, z - 4, 1.2, 1.2, 1.2);
  };
  hub(80, -14); hub(220, 22); hub(260, 22); hub(320, 22);
  // rickshaw vans beside the Tangail hub
  const rick = (x, z, ry) => {
    const T = M(x, 0, z, 0, ry, 0);
    pr.box(0, 0.9, 0, 2.2, 0.9, 1.3, T); pr.box(-0.2, 1.7, 0, 1.2, 0.8, 1.2, T);
    pr.box(1.2, 1.0, 0, 0.2, 0.6, 1.1, T);
    pr.cyl(0.35, 0.15, 10, MUL(T, M(-0.6, 0.35, 0.65, Math.PI / 2)));
    pr.cyl(0.35, 0.15, 10, MUL(T, M(-0.6, 0.35, -0.65, Math.PI / 2)));
    pr.cyl(0.35, 0.15, 10, MUL(T, M(0.9, 0.35, 0, Math.PI / 2)));
  };
  rick(74, -6.5, 0.1); rick(88, -7.2, -0.2);
  // Gabtoli: tea stall, kettle, street lamp, parked trucks, cartons
  pr.box(-14, 1.3, 9, 4, 2.6, 3); pr.box(-14, 2.75, 9, 4.4, 0.2, 3.4);
  pr.box(-14, 0.45, 6.4, 2.2, 0.7, 0.7); pr.box(-14, 0.85, 7.4, 3.0, 0.1, 0.8);
  pr.cyl(0.25, 0.4, 8, M(-14, 1.1, 7.0));
  pr.box(-24, 1.3, -9, 6, 2.6, 2.4); pr.box(-19.8, 1.1, -9, 2.2, 2.2, 2.4);
  for (let i = 0; i < 3; i++) pr.box(-31, 0.6 + i * 1.2, 11, 1.2, 1.2, 1.2);
  // street lamp at d 0 (lamp glow sprite is separate)
  pr.seg([-10, 0, 6], [-10, 4.8, 6]); pr.seg([-10, 4.8, 6], [-9.3, 4.8, 6]); pr.box(-9.15, 4.6, 6, 0.5, 0.25, 0.4);
  // km posts / tower on the bridge end, then the Hatikumrul signpost
  const signB = (x0, y0, z0, ry) => {
    const T = M(x0, y0, z0, 0, ry, 0);
    pr.poly([[0, 0, 0], [3.4, 0, 0], [4.0, 0.5, 0], [3.4, 1.0, 0], [0, 1.0, 0]], T, true);
    pr.box(1.8, 0.5, 0, 3.8, 1.0, 0.1, T);
  };
  pr.seg([218, 0, -6.5], [218, 4.4, -6.5]);
  signB(218.3, 3.2, -6.5, 0); signB(218, 2.2, -6.5, Math.PI / 2);
  // signs for the Jamuna road (see fork): also a long box for the bus stop on the merge road

  // Joining road vehicles (bus + truck)
  const jdir = [28, -31.5]; const jlen = Math.hypot(...jdir); const jry = Math.atan2(-jdir[1] / jlen, jdir[0] / jlen);
  for (const [t, sz] of [[0.45, [9, 3.2, 2.5]], [0.75, [7, 2.8, 2.4]]]) {
    const px = 84 + 28 * t, pz = 36 - 31.5 * t;
    pr.box(0, 1.6, 0, sz[0], sz[1], sz[2], M(px, 0, pz, 0, jry, 0));
  }

  // Vehicle wheels etc. are in truck; restaurant/hub/tree/pole layers below
  // ---------------- Sky (follows truck x) ----------------
  const sky = new THREE.Group(); scene.add(sky);
  {
    const rs = rng(99), n = 420, pos = [];
    for (let i = 0; i < n; i++) {
      const th = rs() * TAU, y = 0.05 + rs() * 0.9, rr2 = Math.sqrt(1 - y * y) * 330;
      pos.push(Math.cos(th) * rr2, y * 330, Math.sin(th) * rr2);
    }
    const stars = new THREE.Points(geo(pos), own(new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true }), () => S.stars * S.intro));
    sky.add(stars);
  }
  const moonG = new THREE.Group(); moonG.position.set(0, 70, 300); sky.add(moonG);
  {
    const mb = new Bld(own(mkLine(), () => S.moon * S.intro));
    mb.g(new THREE.CircleGeometry(14, 40), ID);
    mb.poly(circ(5, 0, 12, 40), ID, true);
    moonG.add(toObj(mb));
  }
  const sunG = new THREE.Group(); sunG.position.set(0, -6, 320); sky.add(sunG);
  {
    const sb = new Bld(own(new THREE.LineBasicMaterial({ color: AMBER, transparent: true }), () => S.sun * S.intro));
    sb.g(new THREE.CircleGeometry(14, 32), ID);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; sb.seg([Math.cos(a) * 18, Math.sin(a) * 18, 0], [Math.cos(a) * 26, Math.sin(a) * 26, 0]); }
    sunG.add(toObj(sb));
  }
  const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 60), own(new THREE.MeshBasicMaterial({ color: AMBER, map: dawnTex(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), () => S.glow * S.intro));
  glowMesh.position.set(0, 12, 330); sky.add(glowMesh);

  // Lamps (amber sprites)
  const lampSprite = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: glowTex, color: AMBER, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), () => S.lamp * S.intro * flick));
  lampSprite.position.set(-9.15, 4.6, 6); lampSprite.scale.setScalar(4); scene.add(lampSprite);
  const lampPts = new THREE.Points(geo(bridgeLamps), own(new THREE.PointsMaterial({ color: AMBER, size: 9, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), () => S.intro * (1 - 0.8 * S.sun)));
  const lanternObj = new THREE.Points(geo(lanternPts), own(new THREE.PointsMaterial({ color: AMBER, size: 7, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), () => S.intro));
  const restPts = new THREE.Points(geo([45, 2, 7.2]), own(new THREE.PointsMaterial({ color: AMBER, size: 8, sizeAttenuation: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), () => S.intro * (1 - 0.8 * S.sun)));

  // Steam from the tea-stall kettle
  const STEAM_N = 24, steamPos = new Float32Array(3 * 2 * STEAM_N * 3);
  const steamGeo = new THREE.BufferGeometry(); steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steam = new THREE.LineSegments(steamGeo, LS);
  steam.position.set(-14, 1.45, 6.9);

  // Exhaust puffs (pool of rings)
  const puffs = [];
  for (let i = 0; i < 6; i++) {
    const pg = geo(circ(0, 0, 1, 16).flatMap((p) => p));
    const pl = new THREE.LineLoop(pg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true }));
    scene.add(pl); puffs.push({ line: pl, age: i / 6 });
  }

  // Camera shots (relative to truck x,y): position and target
  const SHOTS = [
    { p: [6, 1.6, -7.5], t: [1, 2.0, 0] },    // 0 hero
    { p: [-26, 12, 14], t: [10, 1, 0] },        // 1 chase
    { p: [-2, 4, 14], t: [-1.5, 1.5, 0.5] },  // 2 explode
    { p: [-20, 40, 22], t: [10, 0, 0] },      // 3 aerial
    { p: [0, 110, 0.6], t: [0, 0, 0] },       // 4 top
  ];

  // ---------------- Scenery group adds ----------------
  for (const b of [road, br, rw, wb, pr, pd]) scene.add(toObj(b));
  scene.add(lampPts, lanternObj, restPts, steam, train);
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---------------- Truck ----------------
  const truck = new THREE.Group(); truck.name = 'truck'; scene.add(truck);
  const tb = new Bld(LT);
  tb.box(0, 0.78, 0, 6.9, 0.36, 1.9);                               // chassis x -3.45..3.45
  tb.box(3.6, 0.72, 0, 0.2, 0.36, 2.1); tb.box(-3.62, 0.72, 0, 0.2, 0.36, 2.1); // bumpers
  tb.box(-0.85, 0.95, 0, 5.1, 0.1, 2.0);                            // bed floor
  tb.box(1.73, 1.5, 0, 0.14, 1.0, 2.0);                             // cab-wall board
  tb.box(-0.85, 1.5, -1.05, 5.1, 1.0, 0.1);                         // far side board
  for (const y of [1.33, 1.66]) tb.poly([[-3.4, y, -1.11], [1.7, y, -1.11]]);
  const cs = new THREE.Shape();                                     // flat-front cab, raked windscreen
  cs.moveTo(1.8, 1.0); cs.lineTo(3.5, 1.0); cs.lineTo(3.5, 1.9); cs.lineTo(3.1, 2.45); cs.lineTo(2.5, 2.6); cs.lineTo(1.8, 2.6); cs.closePath();
  const cg = new THREE.ExtrudeGeometry(cs, { depth: 1.9, bevelEnabled: false }); cg.translate(0, 0, -0.95);
  tb.g(cg);
  for (const s of [-1, 1]) tb.poly([[1.95, 1.95, s * 0.96], [2.45, 2.45, s * 0.96], [3.0, 2.4, s * 0.96], [3.35, 1.95, s * 0.96]], ID, true);
  const PANEL = M(2.5, 2.8, 0, 0, 0, -0.1);                         // wooden panel above the roof
  tb.box(0, 0, 0, 1.4, 0.4, 1.9, PANEL);
  tb.poly([[-0.6, -0.12, 0.97], [0.6, -0.12, 0.97]], PANEL); tb.poly([[-0.6, 0.12, 0.97], [0.6, 0.12, 0.97]], PANEL);
  tb.cyl(0.07, 1.2, 8, M(1.85, 2.4, -1.15));                        // exhaust
  for (const s of [-1, 1]) {
    tb.seg([2.9, 2.0, s * 1.0], [2.9, 2.0, s * 1.5]);               // long mirrors
    tb.box(2.9, 2.2, s * 1.55, 0.3, 0.5, 0.06);
    tb.box(-3.12, 0.55, s * 1.2, 0.05, 0.5, 0.45);                  // mud flaps
    tb.box(3.55, 1.3, s * 0.65, 0.08, 0.25, 0.35);                  // headlights
  }
  truck.add(toObj(tb));

  const fb = new Bld(LT);                                           // fringe across the top of the windscreen
  for (let i = 0; i <= 12; i++) { const z = -0.9 + 1.8 * i / 12; fb.seg([0, 0, z], [0.12, -0.3, z]); }
  const fringe = toObj(fb); fringe.name = 'fringe'; fringe.position.set(3.0, 2.5, 0); truck.add(fringe);

  const coneGeo = new THREE.ConeGeometry(2.6, 16, 16, 1, true); coneGeo.rotateZ(Math.PI / 2); coneGeo.translate(8, 0, 0);
  const beamMat = own(new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), () => S.headlights * S.intro * 0.12);
  for (const s of [-1, 1]) { const c = new THREE.Mesh(coneGeo, beamMat); c.position.set(3.6, 1.3, s * 0.65); truck.add(c); }

  const wbld = new Bld(LT);                                         // wheel: rim + spokes (axis along Z)
  wbld.g(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 12).rotateX(Math.PI / 2));
  for (let a = 0; a < 6; a++) { const ang = (a / 6) * TAU; wbld.seg([0, 0, 0.16], [Math.cos(ang) * 0.44, Math.sin(ang) * 0.44, 0.16]); }
  const WHEELS = [[2.6, 0.5, -1.02], [2.6, 0.5, 1.02], [-2.4, 0.5, -1.05], [-2.4, 0.5, -0.72], [-2.4, 0.5, 0.72], [-2.4, 0.5, 1.05]];
  const wheels = WHEELS.map(([x, y, z]) => { const w = toObj(wbld); w.position.set(x, y, z); truck.add(w); return w; });
  wheels[0].name = 'wheel-f'; wheels[2].name = 'wheel-r';

  const sbB = new Bld(LT);                                          // near side board, hinged at its bottom edge
  sbB.box(0, 0.5, 0, 5.1, 1.0, 0.1);
  sbB.poly([[-2.55, 0.33, 0.06], [2.55, 0.33, 0.06]]); sbB.poly([[-2.55, 0.66, 0.06], [2.55, 0.66, 0.06]]);
  const sideMat = own(mkLine(), () => S.lines * S.intro * (1 - sstep(0.4, 1, S.side)));
  const sideG = new THREE.Group(); sideG.name = 'sideNear'; sideG.position.set(-0.85, 1.0, 1.05);
  sideG.add(toObj(sbB, sideMat)); truck.add(sideG);

  const gB = new Bld(LT);                                           // rear gate, hinged at its bottom edge
  gB.box(0, 0.5, 0, 0.12, 1.0, 2.1);
  gB.poly([[0.07, 0.33, -1.05], [0.07, 0.33, 1.05]]); gB.poly([[0.07, 0.66, -1.05], [0.07, 0.66, 1.05]]);
  const gateG = new THREE.Group(); gateG.name = 'gate'; gateG.position.set(-3.4, 1.0, 0); gateG.add(toObj(gB)); truck.add(gateG);

  const tarpB = new Bld(LT);                                        // arched cover, pivot at the cab end
  const TP = (i, j) => { const z = -1.05 + 2.1 * j / 6; return [-5.1 + 5.1 * i / 6, 0.32 * (1 - (z / 1.05) ** 2), z]; };
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) tarpB.quad(TP(i, j), TP(i + 1, j), TP(i + 1, j + 1), TP(i, j + 1));
  for (let i = 0; i <= 6; i++) tarpB.poly(Array.from({ length: 7 }, (_, j) => TP(i, j)));
  for (let j = 0; j <= 6; j++) tarpB.poly(Array.from({ length: 7 }, (_, i) => TP(i, j)));
  const rb = new Bld(LT); let ropeSegs = 0;                          // zigzag ropes over the tarp
  for (let k = 0; k < 7; k++) {
    const xk = -5.1 + 5.1 * (k + 0.5) / 7; let prev = null;
    for (let i = 0; i <= 12; i++) {
      const z = -1.05 + 2.1 * i / 12;
      const p = [xk + (i % 2 ? 0.12 : -0.12), 0.32 * (1 - (z / 1.05) ** 2) + 0.03, z];
      if (prev) { rb.seg(prev, p); ropeSegs++; }
      prev = p;
    }
  }
  const ropes = new THREE.LineSegments(geo(rb.l), LT); ropes.name = 'ropes';
  const tarpG = new THREE.Group(); tarpG.name = 'tarp'; tarpG.position.set(1.7, 2.0, 0);
  tarpG.add(toObj(tarpB)); tarpG.add(ropes); truck.add(tarpG);

  // Cargo layers (world-placed while moving out) and dashed ghost slots (truck children)
  const layerG = {}, ghostG = {};
  KEYS.forEach((key, i) => {
    const r = rng(40 + i * 17), cb = new Bld(LT);
    for (let row = 0; row < 3; row++) {
      const y0 = row * 0.3;
      for (const z of [-0.42, 0.42]) {
        if ((row + i) % 2 === 0) cb.box(0, y0 + 0.14, z, 0.98 - r() * 0.08, 0.26, 0.74);
        else cb.g(new THREE.CylinderGeometry(0.13, 0.13, 0.98, 8).rotateZ(Math.PI / 2), M(0, y0 + 0.14, z));
      }
    }
    const g = toObj(cb); g.name = 'layer-' + key; scene.add(g); layerG[key] = g;
    const sx = 1.7 - 1.275 * (i + 0.5);
    const gb = new Bld(null); gb.g(new THREE.BoxGeometry(1.2, 0.9, 1.8), M(sx, 1.45, 0), false);
    const gl = new THREE.LineSegments(geo(gb.l), own(new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.22, gapSize: 0.14, transparent: true }), () => S.ghost[key] * S.intro));
    gl.computeLineDistances(); gl.name = 'ghost-' + key; truck.add(gl); ghostG[key] = gl;
  });

  // Line-figure people (poses: index visibility)
  const legs = (b, a, c) => { b.seg([0, 0.85, 0], [a, 0, 0]); b.seg([0, 0.85, 0], [c, 0, 0]); };
  const body = (b) => { b.poly(circ(0, 1.6, 0.13, 14), ID, true); b.seg([0, 1.45, 0], [0, 0.85, 0]); };
  const FIG = {
    loader: [
      (b) => { legs(b, -0.15, 0.15); b.seg([0, 1.38, 0], [-0.22, 0.92, 0]); b.seg([0, 1.38, 0], [0.22, 0.92, 0]); },
      (b) => { legs(b, -0.15, 0.15); b.seg([0, 1.38, 0], [0.12, 1.6, 0]); b.seg([0, 1.38, 0], [-0.1, 1.6, 0]); b.poly([[-0.12, 1.6, 0], [0.4, 1.6, 0], [0.4, 1.92, 0], [-0.12, 1.92, 0]], ID, true); },
      (b) => { legs(b, -0.25, 0.28); b.seg([0, 1.38, 0], [0.2, 1.0, 0]); b.seg([0, 1.38, 0], [-0.2, 1.05, 0]); },
    ],
    operator: [
      (b) => { legs(b, -0.15, 0.15); b.seg([0, 1.38, 0], [-0.22, 0.92, 0]); b.seg([0, 1.38, 0], [0.25, 1.1, 0]); b.poly([[0.2, 1.02, 0], [0.36, 1.02, 0], [0.36, 1.22, 0], [0.2, 1.22, 0]], ID, true); },
      (b) => { legs(b, -0.15, 0.15); b.seg([0, 1.38, 0], [-0.22, 0.92, 0]); b.seg([0, 1.38, 0], [0.2, 1.55, 0]); b.poly([[0.14, 1.5, 0], [0.3, 1.5, 0], [0.3, 1.72, 0], [0.14, 1.72, 0]], ID, true); },
    ],
    receiver: [
      (b) => { legs(b, -0.15, 0.15); b.seg([0, 1.38, 0], [-0.22, 0.92, 0]); b.seg([0, 1.38, 0], [0.2, 1.5, 0]); b.poly([[0.16, 1.5, 0], [0.24, 1.5, 0], [0.24, 1.68, 0], [0.16, 1.68, 0]], ID, true); },
      (b) => { legs(b, -0.15, 0.15); b.seg([0, 1.38, 0], [-0.22, 0.92, 0]); b.seg([0, 1.38, 0], [0.25, 1.12, 0]); b.poly([[0.2, 1.1, 0], [0.32, 1.1, 0], [0.32, 1.3, 0], [0.2, 1.3, 0]], ID, true); },
    ],
  };
  const PEOPLE_POS = { loader: [-5.2, 0, 2.4], operator: [-6.4, 0, 3.2], receiver: [-5.4, 0, 4.2] };
  const people = {};
  for (const k of Object.keys(FIG)) {
    const mat = own(mkLine(), () => S.lines * S.intro * S.people[k]);
    const grp = new THREE.Group(); grp.name = k; grp.position.set(...PEOPLE_POS[k]);
    for (const fn of FIG[k]) { const b = new Bld(mat); body(b); fn(b); grp.add(toObj(b)); }
    truck.add(grp); people[k] = grp;
  }

  // Phone paid (floating above the cab)
  const phoneG = new THREE.Group(); phoneG.name = 'phonePaid'; phoneG.position.set(2.5, 3.7, 0);
  const phB = new Bld(own(mkLine(), () => S.phone * S.intro));
  phB.poly([[-0.25, -0.45, 0], [0.25, -0.45, 0], [0.25, 0.45, 0], [-0.25, 0.45, 0]], ID, true);
  phB.poly([[-0.12, -0.02, 0], [-0.03, -0.12, 0], [0.16, 0.12, 0]]);
  phoneG.add(toObj(phB)); truck.add(phoneG);

  Object.assign(truck.userData, { wheels, layers: layerG, ghosts: ghostG });
  Object.assign(truck.userData, { tarp: tarpG, ropes, sideNear: sideG, gate: gateG });

  // ---------------- Frame ----------------
  const SHOT_DEF = SHOTS;
  let lastD = S.d, last = performance.now(), manual = false;
  function frame(now) {
    const t = now / 1000, dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    const x = S.d * 0.05, ty = elev(x);
    const moving = Math.abs(S.d - lastD) > 1e-6; lastD = S.d;
    flick = 0.9 + 0.1 * Math.sin(t * 23) * Math.sin(t * 2.1);
    const jig = moving ? 0.02 * Math.sin(t * 6) : 0.005 * Math.sin(t * TAU * 8);
    truck.position.set(x, ty + jig, 0);
    for (const w of wheels) w.rotation.z = -(S.d * 0.05) / 0.5;
    tarpG.position.set(1.7, 2.0 + 1.5 * S.tarp, 0);
    tarpG.rotation.z = -0.12 * S.tarp;
    tarpG.scale.set(Math.max(0.001, 1 - 0.999 * S.tarpFold), 1, 1);
    sideG.rotation.x = S.side * (Math.PI / 2) * 0.95;
    gateG.rotation.z = S.gate * 95 * DEG;
    ropes.geometry.setDrawRange(0, 2 * Math.round(S.ropes * ropeSegs));
    fringe.rotation.z = 0.05 * Math.sin(t * 1.6);
    phoneG.visible = S.phone > 0.001; phoneG.position.y = 3.7 + 0.08 * Math.sin(t * 1.5);
    for (const k of Object.keys(people)) {
      people[k].visible = S.people[k] > 0.001;
      people[k].children.forEach((c, i) => { c.visible = i === S.pose[k]; });
    }
    // cargo layers
    for (let i = 0; i < 4; i++) {
      const key = KEYS[i], g = layerG[key], sx = 1.7 - 1.275 * (i + 0.5), v = clamp(S.goods[key]);
      const start = [x + sx, ty + 1.0, 0];
      if (v >= 0.999) { g.visible = true; g.position.set(...start); g.scale.setScalar(1); }
      else if (v <= 0.001) g.visible = false;
      else {
        const tt = clamp((1 - v) / 0.8), G = [HUB[key] - 3.6, 1.8, 0], E = [HUB[key] - 5.6, 0.3, 0];
        const p = tt < 0.5 ? lerp3(start, G, tt * 2) : lerp3(G, E, (tt - 0.5) * 2);
        g.visible = true; g.position.set(...p); g.scale.setScalar(v < 0.2 ? Math.max(0.05, v / 0.2) : 1);
      }
    }
    // train across the railway bridge (front runs from x 118 to 256)
    train.position.x = lerp(118, 256, clamp(S.train)) - 50;
    // camera: integer = named shot, fractions blend smoothly
    const c = clamp(S.cam, 0, 4), ci = Math.min(3, Math.floor(c)), cf = c - ci, cs2 = cf * cf * (3 - 2 * cf);
    const A = SHOT_DEF[ci], B = SHOT_DEF[ci + 1];
    camera.position.set(x + lerp(A.p[0], B.p[0], cs2), ty + lerp(A.p[1], B.p[1], cs2), lerp(A.p[2], B.p[2], cs2));
    camera.lookAt(x + lerp(A.t[0], B.t[0], cs2), ty + lerp(A.t[1], B.t[1], cs2), lerp(A.t[2], B.t[2], cs2));
    // sky follows the truck along x
    sky.position.set(x, 0, 0);
    sunG.visible = S.sun > 0.001; sunG.position.y = -6 + 40 * sstep(0, 1, S.sun);
    moonG.visible = S.moon > 0.001;
    lampSprite.visible = S.lamp > 0.001;
    // steam from the kettle
    let q = 0;
    for (let k = 0; k < 3; k++) for (let s = 0; s < STEAM_N; s++) for (let e = 0; e < 2; e++) {
      const p = s + e;
      steamPos[q++] = Math.sin(p * 0.5 + t * 2 + k * 2) * 0.12 + (k - 1) * 0.1;
      steamPos[q++] = p * 0.07;
      steamPos[q++] = Math.cos(p * 0.45 + t * 1.7 + k) * 0.08;
    }
    steamGeo.attributes.position.needsUpdate = true;
    // exhaust puffs rise from the stack (world space)
    for (const p of puffs) {
      p.age += dt * 0.45 * (moving ? 1.3 : 1);
      if (p.age >= 1 || p.ox === undefined) { p.age = p.age % 1; p.ox = x + 1.85; p.oy = ty + 3.05; p.oz = -1.15; }
      const a = p.age;
      p.line.position.set(p.ox + a * 0.8, p.oy + a * 1.0, p.oz);
      p.line.scale.setScalar(0.05 + a * 0.17);
      p.line.material.opacity = (1 - a) * 0.5 * S.intro * S.lines;
    }
    for (const [m, fn] of FADE) m.opacity = fn();
    fadeQuad.visible = S.fade > 0.001;
    fadeQuad.material.opacity = S.fade;
    const hh = 2 * 0.5 * Math.tan(camera.fov * DEG / 2) * 1.2;
    fadeQuad.scale.set(hh * camera.aspect, hh, 1);
  }
  const loop = (now) => { frame(now); renderer.render(scene, camera); };

  function resize() {
    const w = canvas.clientWidth || canvas.width || 1, h = canvas.clientHeight || canvas.height || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 0.8 ? Math.min(110, 2 * Math.atan(Math.tan(20 * DEG) * 0.8 / camera.aspect) / DEG) : 40;
    camera.updateProjectionMatrix();
  }
  let onScreen = true;
  const sync = () => renderer.setAnimationLoop(manual || !onScreen ? null : loop);
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; sync(); }) : null;
  if (io) io.observe(canvas);
  window.addEventListener('resize', resize);
  resize();
  sync();
  return {
    S, resize,
    stop() { manual = true; sync(); },
    start() { manual = false; sync(); },
    renderer,
  };
}

window.Scene3D = { createScene };
window.dispatchEvent(new Event('scene3d-ready'));
