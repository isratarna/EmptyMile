// The 3D loading plan. It knows nothing about the page around it, so a React screen can use it the same way:
//   const view = await showPlan(canvas, trip, { onPick: step => ... });
//   view.step(3); view.only(2); view.look('door'); view.stop();
// `trip` is what hub/plans.py describes, with its `steps`. In 3D: x is forward, y is up, z is the driver's side.
import * as THREE from '../landing/vendor/three.module.min.js';
import { OrbitControls } from './OrbitControls.js';
import { drawPanels } from '../landing/art.js';
import { buildTruck } from '../landing/scene.js';
import { buildGoods } from './goods.js';

const { abs, min, max, PI } = Math;
const ease = t => 1 - (1 - t) ** 3, clamp = t => min(1, max(0, t));
const breathe = () => new Promise(done => setTimeout(done)); // between two pieces of work, so a slow phone can still answer a finger
const GOLD = new THREE.Color('#ffd34d'), WHITE = new THREE.Color('#fff');
// The landing page's truck, in its own numbers: inside width, front wall, back edge and floor of the bed
const BED = { width: 2.26, front: 1.96, back: -4.24, floor: 1.12 };

// ---------- white ink: lines with the same width on screen from every distance, like on the landing page ----------
const WIDE = 'float wide=vInk.b<.9?width*2.5:width;'; // gold lines are wider than white ones, so they stand out without colour too
const FRAGMENT = 'uniform float opacity; varying vec3 vInk; void main(){ gl_FragColor=vec4(vInk,opacity); }';
const inkMaterial = (width, opacity = 1) => new THREE.ShaderMaterial({
  transparent: opacity < 1, uniforms: { screen: { value: new THREE.Vector2(1, 1) }, width: { value: width }, opacity: { value: opacity } }, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 a, b, ink; uniform vec2 screen; uniform float width; varying vec3 vInk;
    void main(){ vInk=ink; vec4 A=projectionMatrix*modelViewMatrix*vec4(a,1.), B=projectionMatrix*modelViewMatrix*vec4(b,1.);
      vec2 d=(B.xy/B.w-A.xy/A.w)*screen; float l=length(d); d=l>1e-3?d/l:vec2(1.,0.); ${WIDE}
      gl_Position=position.y<.5?A:B; gl_Position.xy+=(vec2(-d.y,d.x)*position.x+d*(position.y*2.-1.)*.6)*wide/screen*gl_Position.w; gl_Position.z-=6e-4*gl_Position.w; }`,
  fragmentShader: FRAGMENT,
});
// the outline of a round thing: its back, drawn a little bigger behind it
const outlineMaterial = width => new THREE.ShaderMaterial({
  uniforms: { screen: { value: new THREE.Vector2(1, 1) }, width: { value: width }, opacity: { value: 1 } }, side: THREE.BackSide,
  vertexShader: `uniform vec2 screen; uniform float width; varying vec3 vInk;
    void main(){ vInk=instanceColor; mat4 m=projectionMatrix*modelViewMatrix*instanceMatrix; gl_Position=m*vec4(position,1.); vec4 q=m*vec4(position+normal*.05,1.);
      vec2 d=(q.xy/q.w-gl_Position.xy/gl_Position.w)*screen; float l=length(d); d=l>1e-4?d/l:vec2(0.); ${WIDE} gl_Position.xy+=d*wide*2./screen*gl_Position.w; }`,
  fragmentShader: FRAGMENT,
});
function inkLines(pairs, material) { // pairs: [ax, ay, az, bx, by, bz, ...]
  const g = new THREE.InstancedBufferGeometry(), n = pairs.length / 6, both = new THREE.InstancedInterleavedBuffer(new Float32Array(pairs), 6);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('a', new THREE.InterleavedBufferAttribute(both, 3, 0)); g.setAttribute('b', new THREE.InterleavedBufferAttribute(both, 3, 3));
  g.setAttribute('ink', new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.instanceCount = n;
  const m = new THREE.Mesh(g, material); m.frustumCulled = false; return m;
}

// Boards, scratches and stains. It darkens whatever colour the part has, so one picture serves the whole truck.
function oldPaint(boards) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const c = cv.getContext('2d'), any = Math.random; c.fillStyle = '#e4e0da'; c.fillRect(0, 0, 1024, 1024);
  if (boards) for (let i = 0; i < 6; i++) { const y = i * 1024 / 6, v = 175 + any() * 80 | 0; c.fillStyle = `rgb(${v},${v - 5},${v - 12})`; c.fillRect(0, y, 1024, 1024 / 6); }
  for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${any() < .5 ? '30,18,8' : '255,250,240'},${any() * .16})`; c.fillRect(any() * 1100 - 80, any() * 1024, boards ? 60 + any() * 260 : any() * 26, boards ? 1 + any() * 2 : any() * 12); }
  for (let i = 0; i < 34; i++) { const x = any() * 1024, y = any() * 1024, r = 20 + any() * 110, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(25,15,8,${any() * (boards ? .3 : .13)})`); g.addColorStop(1, 'rgba(25,15,8,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  if (boards) for (let i = 0; i < 6; i++) { const y = i * 1024 / 6; c.fillStyle = '#0b0704'; c.fillRect(0, y, 1024, 5); c.fillStyle = '#fff5'; c.fillRect(0, y + 6, 1024, 2); for (let x = 60; x < 1024; x += 256) { c.fillStyle = '#1a120c'; c.beginPath(); c.arc(x, y + 34, 5, 0, 7); c.arc(x, y + 138, 5, 0, 7); c.fill(); } }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(.72); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---------- the landing page's painted truck, in real light, stretched to this trip's bed ----------
async function paintedTruck([length, width]) {
  const tex = {};
  for (const [name, [, painted]] of Object.entries(await drawPanels())) { // half size is enough here, and kinder to a phone
    const cv = document.createElement('canvas'); cv.width = painted.width / 2; cv.height = painted.height / 2; cv.getContext('2d').drawImage(painted, 0, 0, cv.width, cv.height);
    tex[name] = [null, Object.assign(new THREE.CanvasTexture(cv), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 })];
  }
  await breathe();
  const model = buildTruck(tex), size = width / BED.width, stretch = length / size / (BED.front - BED.back);
  const fit = x => (x < BED.front ? BED.front - (BED.front - x) * stretch : x);
  const truck = new THREE.Group(), walls = [new THREE.Group(), new THREE.Group()], ink = [[], [], []]; truck.scale.setScalar(size);
  const painted = (map, bumpScale, roughness) => new THREE.MeshStandardMaterial({ vertexColors: true, map, bumpMap: map, bumpScale, roughness, side: THREE.DoubleSide });
  const wood = painted(oldPaint(true), 3, .55), metal = painted(oldPaint(false), .6, .36);
  const gate = new THREE.Group();
  const wallOf = (x, y, z) => (x < 2.05 && y > 1.11 && abs(z) > 1.1 ? +(z > 0) : -1); // 0: left side wall, 1: right side wall

  const solid = (mesh, moved, home) => {
    const { uArtCol, uArt } = mesh.material.uniforms, from = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const P = from.attributes.position, buckets = [[], [], [], []], keep = ['position', 'normal', 'uv', 'col'];
    for (let i = 0; i < P.count; i += 3) {
      const [x, y, z] = ['getX', 'getY', 'getZ'].map(k => (P[k](i) + P[k](i + 1) + P[k](i + 2)) / 3), k = moved ? wallOf(x, y, z) : -1;
      buckets[k >= 0 ? k : home === gate || (moved && x < BED.front + .15 && y > .94) || (moved && x < 3.95 && y > 2.861) ? 2 : 3].push(i, i + 1, i + 2);
    }
    const material = uArt.value ? new THREE.MeshPhysicalMaterial({ map: uArtCol.value, roughness: .38, clearcoat: .6, clearcoatRoughness: .25, side: THREE.DoubleSide }) : null;
    buckets.forEach((list, k) => {
      if (!list.length) return;
      const g = new THREE.BufferGeometry(), c = new THREE.Color();
      for (const name of keep) { const A = from.attributes[name]; if (A) g.setAttribute(name, new THREE.Float32BufferAttribute(list.flatMap(i => Array.from({ length: A.itemSize }, (_, j) => A.array[i * A.itemSize + j])), A.itemSize)); }
      if (moved) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, fit(p.getX(i))); }
      const col = g.attributes.col; for (let i = 0; i < col.count; i++) { c.setRGB(col.getX(i), col.getY(i), col.getZ(i), THREE.SRGBColorSpace); col.setXYZ(i, c.r, c.g, c.b); }
      g.setAttribute('color', col); g.deleteAttribute('col');
      if (!material) { // no picture of its own: lay the old paint over it, in metres
        const p = g.attributes.position, n = g.attributes.normal, uv = []; for (let i = 0; i < p.count; i++) { const ax = abs(n.getX(i)), ay = abs(n.getY(i)), az = abs(n.getZ(i)); uv.push(...(ax > ay && ax > az ? [p.getZ(i), p.getY(i)] : ay > az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)])); }
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      }
      const m = new THREE.Mesh(g, material || (k < 3 ? wood : metal)); m.castShadow = m.receiveShadow = true; (walls[k] || home).add(m);
    });
  };
  const parts = group => { const list = []; group.traverse(o => o.isMesh && o.material.side !== THREE.BackSide && o.material.uniforms.uClip.value < -50 && list.push(o)); return list; }; // no outlines, no tarpaulin
  model.body.remove(model.hemG, model.gate);
  for (const mesh of parts(model.body)) {
    await breathe();
    if (!mesh.geometry.isInstancedBufferGeometry) { solid(mesh, true, truck); continue; }
    const { a, b } = mesh.geometry.attributes;
    for (let i = 0; i < a.count; i++) {
      const A = [a.getX(i), a.getY(i), a.getZ(i)], B = [b.getX(i), b.getY(i), b.getZ(i)], k = wallOf(...A.map((v, j) => (v + B[j]) / 2));
      ink[k < 0 ? 2 : k].push(fit(A[0]), A[1], A[2], fit(B[0]), B[1], B[2]);
    }
  }
  gate.position.set(fit(BED.back), 1.02, 0); truck.add(gate);
  for (const mesh of parts(model.gate)) if (!mesh.geometry.isInstancedBufferGeometry) solid(mesh, false, gate);
  for (const w of model.wheels) { const wheel = new THREE.Group(); wheel.position.set(fit(w.position.x), w.position.y, w.position.z); for (const mesh of parts(w)) if (!mesh.geometry.isInstancedBufferGeometry) solid(mesh, false, wheel); truck.add(wheel); }
  const bulbs = new THREE.Points(new THREE.BufferGeometry().setFromPoints(model.crownLamps), new THREE.PointsMaterial({ color: '#ffd9a0', size: .34, map: spot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  const glows = new THREE.Group(); truck.add(bulbs, glows, ...walls);
  for (const s of [-1, 1]) for (const [x, y, z, colour, big] of [[4.72, 1.31, s * .8, '#ffe2b0', 1.1], [fit(-4.5), .92, s * .95, '#ff3a20', .6]]) { const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot(), color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.set(x, y, z); glow.scale.setScalar(big); glows.add(glow); }
  const beam = new THREE.SpotLight('#ffdca0', 0, 14, .6, .9, 1.6); beam.position.set(4.9, 1.3, 0); beam.target.position.set(10, 0, 0); truck.add(beam, beam.target);
  const headlights = on => { glows.visible = on; beam.intensity = on ? 60 : 0; }; // never hide the beam: another number of lights makes the phone prepare everything again
  return { headlights, truck, walls, ink, gate, size, front: BED.front * size, back: fit(BED.back) * size, floor: BED.floor * size };
}

const spot = (inner = '#fff', outer = '#fff0') => { // a soft round light
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner); g.addColorStop(1, outer); c.fillStyle = g; c.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(cv);
};

// What shines on the truck: a street lamp above, a pale sky, and strips that draw bright edges on the paint
function nightLight(renderer) {
  const room = new THREE.Scene(), panel = (colour, power, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.background = new THREE.Color('#0b0d12');
  panel('#ffd9a8', 9, 5, 5, -3, 8, 4); panel('#aebfe0', 2.2, 14, 6, 0, 5, -10); panel('#aebfe0', 1.6, 6, 8, 10, 4, 3); panel('#ffe6c4', 5, 1, 9, -9, 3, 7); panel('#ffffff', 3, 12, .7, 0, 3, 10);
  const maker = new THREE.PMREMGenerator(renderer), light = maker.fromScene(room, .02).texture; maker.dispose();
  return light;
}

function ground() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d'); c.fillStyle = '#6a655e'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) { const v = 60 + Math.random() * 110 | 0; c.fillStyle = `rgba(${v},${v - 3},${v - 8},.5)`; c.fillRect(Math.random() * 512, Math.random() * 512, 1.6, 1.6); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const fade = spot('#fff', '#000');
  const g = new THREE.Group(), road = new THREE.Mesh(new THREE.CircleGeometry(11, 64), new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.5, color: '#9a938a', roughness: .78, alphaMap: fade, transparent: true }));
  road.rotation.x = -PI / 2; road.receiveShadow = true; g.add(road);
  const paint = new THREE.Mesh(new THREE.PlaneGeometry(20, .13), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .7, alphaMap: fade, transparent: true })); paint.rotation.x = -PI / 2; paint.position.set(0, .006, 2.5); paint.receiveShadow = true; g.add(paint);
  return g;
}

// ---------- the view ----------
export async function showPlan(canvas, trip, { onPick } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(min(devicePixelRatio, 2)); // a third more pixels cost a phone a lot, and nobody sees them
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps the stop colours the same as in the list
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .5, 80);
  scene.background = new THREE.Color('#000'); scene.environment = nightLight(renderer); scene.environmentIntensity = .8;

  const [length, width, height] = trip.truck.inside, model = await paintedTruck([length, width]), { truck, walls, gate, headlights, front, back, floor } = model;
  scene.add(truck, ground());
  const thin = inkMaterial(1.1, .72), strong = inkMaterial(1.4), faint = inkMaterial(1, .3), soft = inkMaterial(.9, .28), around = outlineMaterial(1.3), inks = [thin, strong, faint, soft, around];
  const wallInk = model.ink.map((pairs, k) => { const m = inkLines(pairs, k < 2 ? thin : soft); truck.add(m); return m; });

  const lamp = new THREE.SpotLight('#ffdcae', 330, 0, .62, .7, 2), middle = new THREE.Vector3((front + back) / 2, floor + .5, 0);
  lamp.position.set(back - 2.2, 8.4, 4.4); lamp.target.position.copy(middle); lamp.castShadow = true; lamp.shadow.mapSize.setScalar(2048); lamp.shadow.camera.near = 4; lamp.shadow.camera.far = 20; lamp.shadow.bias = -.0004; lamp.shadow.normalBias = .02; lamp.shadow.radius = 4;
  const moon = new THREE.DirectionalLight('#b9cbff', 1); moon.position.set(6, 5, 7);
  scene.add(lamp, lamp.target, moon);

  // ---------- the goods: one batch for each kind, size and stop, so a full truck is only a few drawings for the phone ----------
  const batches = new Map(), items = trip.items.map((item, index) => {
    const key = [item.kind, item.stop, item.name, item.size].join();
    if (!batches.has(key)) batches.set(key, { ...item, list: [] });
    const batch = batches.get(key), [l, w, h] = item.size, [along, across, up] = item.at;
    const place = new THREE.Vector3(front - along - l / 2, floor + up + h / 2, -width / 2 + across + w / 2);
    const it = { index, batch, slot: batch.list.length, place, turn: (((index * 7919) % 13) / 13 - .5) * (item.kind === 'sack' ? .05 : .018) }; // nobody loads perfectly straight
    batch.list.push(it); return it;
  });
  const pose = new THREE.Matrix4(), spin = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), at = new THREE.Vector3();
  for (const batch of batches.values()) {
    await breathe();
    const { geometry, material } = buildGoods({ ...batch, number: trip.stops[batch.stop - 1].number, colour: trip.stops[batch.stop - 1].colour }), n = batch.list.length, [l, w, h] = batch.size.map(v => v / 2 - .004);
    batch.mesh = new THREE.InstancedMesh(geometry, material, n); batch.mesh.castShadow = batch.mesh.receiveShadow = true; batch.mesh.frustumCulled = false;
    const c = [[-l, -h, -w], [l, -h, -w], [l, -h, w], [-l, -h, w], [-l, h, -w], [l, h, -w], [l, h, w], [-l, h, w]];
    const round = batch.kind === 'sack' || batch.kind === 'bale';
    batch.edges = round ? [] : [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].map(([a, b]) => [c[a], c[b]]);
    batch.ink = inkLines(new Array(n * batch.edges.length * 6).fill(0), strong); batch.mesh.userData.batch = batch;
    if (round) { batch.round = new THREE.InstancedMesh(geometry, around, n); batch.round.instanceMatrix = batch.mesh.instanceMatrix; batch.round.setColorAt(0, WHITE); batch.round.frustumCulled = false; scene.add(batch.round); }
    scene.add(batch.mesh, batch.ink);
  }
  const put = ({ batch, slot, turn, index }, where, colour) => {
    pose.compose(where, spin.setFromAxisAngle(UP, turn), ONE); batch.mesh.setMatrixAt(slot, pose); batch.mesh.instanceMatrix.needsUpdate = true;
    const line = batch.ink.geometry.attributes, data = line.a.data.array;
    batch.edges.forEach((edge, e) => { const k = slot * batch.edges.length + e; edge.forEach((p, j) => { at.set(...p).applyMatrix4(pose); at.toArray(data, k * 6 + j * 3); }); colour.toArray(line.ink.array, k * 3); });
    line.a.data.needsUpdate = line.ink.needsUpdate = true;
    if (batch.round) { batch.round.setColorAt(slot, colour); batch.round.instanceColor.needsUpdate = true; }
  };

  // ---------- camera ----------
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = !calm; controls.dampingFactor = .09; controls.enablePan = false; controls.maxPolarAngle = PI * .49; controls.target.set(middle.x, floor + height * .3, 0);
  canvas.style.touchAction = 'pan-y'; // a finger that moves up or down scrolls the page; sideways turns the truck
  const corners = []; for (const x of [back - .9, front + 2.6 * model.size]) for (const y of [0, floor + height]) for (const z of [-width / 2 - .1, width / 2 + .1]) corners.push(new THREE.Vector3(x, y, z));
  const bed = corners.filter(p => p.x < front).concat([front].flatMap(x => [floor, floor + height].flatMap(y => [-width / 2, width / 2].map(z => new THREE.Vector3(x, y, z)))));
  // from where: [direction from the truck, what must fit in the picture]
  const VIEWS = { corner: [[-.9, .62, .62], corners], door: [[-1, .42, .001], bed], side: [[-.02, .16, 1], corners], top: [[-.001, 1, 0], bed], whole: [[.95, .3, 1], corners] };
  const home = name => { // the nearest place that still shows everything, whatever the shape of the screen
    const [direction, points] = VIEWS[name], d = new THREE.Vector3(...direction); if (camera.aspect > 1.3) { if (name === 'corner') d.set(-.72, .5, .86); if (name === 'top') d.set(0, 1, .001); } d.normalize(); // a wide screen shows the truck lying across it
    const c = camera.clone(), box = new THREE.Box3().setFromPoints(points), target = box.getCenter(new THREE.Vector3());
    let near = 2, far = 60;
    for (let i = 0; i < 24; i++) { const r = (near + far) / 2; c.position.copy(target).addScaledVector(d, r); c.lookAt(target); c.updateMatrixWorld(); c.updateProjectionMatrix(); points.every(p => { at.copy(p).project(c); return abs(at.x) < .94 && abs(at.y) < .92; }) ? far = r : near = r; }
    return { position: target.clone().addScaledVector(d, far), target };
  };

  // ---------- drawing, only when something changes: a phone's battery must last the night ----------
  let moves = [], waiting = 0, view = 'corner', gone = false, ready = false;
  const draw = () => { if (ready) waiting ||= requestAnimationFrame(frame); };
  const animate = (ms, step, delay = 0, goods = false) => { if (calm) { step(1); draw(); return; } moves.push({ from: performance.now() + delay, ms, step, goods }); draw(); };
  function frame(now) {
    waiting = 0; if (gone) return;
    const busy = moves.length; moves = moves.filter(m => { const t = clamp((now - m.from) / m.ms); if (now >= m.from) m.step(t); return t < 1; });
    if (busy) renderer.shadowMap.needsUpdate = true;
    const turning = controls.update();
    for (const k of [0, 1]) { // the side wall between you and the goods becomes a line drawing
      const open = !closed && (k ? camera.position.z > width / 2 + .3 : camera.position.z < -width / 2 - .3);
      if (walls[k].visible === open) { walls[k].visible = !open; renderer.shadowMap.needsUpdate = true; } wallInk[k].visible = open;
    }
    renderer.render(scene, camera);
    if (moves.length || turning) draw();
  }
  const go = (name, ms = 700) => {
    view = name; const { position, target } = home(name), p0 = camera.position.clone().sub(controls.target), t0 = controls.target.clone(), p1 = position.clone().sub(target);
    const a = new THREE.Spherical().setFromVector3(p0), b = new THREE.Spherical().setFromVector3(p1); if (abs(b.theta - a.theta) > PI) a.theta += PI * 2 * Math.sign(b.theta - a.theta);
    controls.minDistance = 2.5; controls.maxDistance = b.radius * 1.5;
    animate(ms, t => { const e = ease(t); controls.target.lerpVectors(t0, target, e); camera.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + (b.theta - a.theta) * e)).add(controls.target); });
  };
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); inks.forEach(m => m.uniforms.screen.value.set(w, h));
    const { position, target } = home(view); camera.position.copy(position); controls.target.copy(target); draw();
  };

  // ---------- what the page can ask for ----------
  let closed = false, current = 0, chosen = 0;
  const shut = yes => { const from = gate.rotation.z, to = yes ? 0 : 1.72; closed = yes; animate(800, t => { gate.rotation.z = from + (to - from) * ease(t); }); };
  const paint = () => { for (const b of batches.values()) { b.mesh.visible = !chosen || b.stop === chosen; b.ink.material = b.mesh.visible ? strong : faint; if (b.round) b.round.visible = b.mesh.visible; } renderer.shadowMap.needsUpdate = true; draw(); };
  const step = (n, drop = true) => { // 0: the full plan. 1 and up: loaded so far, with this step's goods in gold. After the last: closed and ready
    const steps = trip.steps, now = steps[n - 1], end = now ? now.first + now.count : items.length, before = current; current = n; moves = moves.filter(m => !m.goods); // the camera may finish its move
    for (const b of batches.values()) { const shown = b.list.filter(i => i.index < end).length; b.mesh.count = shown; if (b.round) b.round.count = shown; b.ink.geometry.instanceCount = shown * b.edges.length; }
    for (const it of items) if (it.index < end) {
      const mine = now && it.index >= now.first; put(it, it.place, mine ? GOLD : WHITE);
      if (!mine || !drop || n < before || calm) continue;
      const start = new THREE.Vector3(back - 1.9, floor + .55, it.place.z), over = it.place.clone(); over.y = max(over.y + .3, floor + .9);
      put(it, start.clone().setY(-9), GOLD);
      animate(620, t => { const a = clamp(t / .7), b = clamp((t - .7) / .3); put(it, b ? at2.lerpVectors(over, it.place, b * b) : at2.lerpVectors(start, over, ease(a)), GOLD); }, (it.index - now.first) * min(70, 900 / now.count), true);
    }
    headlights(n > steps.length);
    if (closed !== n > steps.length) { shut(n > steps.length); go(closed ? 'whole' : 'corner', 1100); }
    renderer.shadowMap.needsUpdate = true; draw();
  };
  const at2 = new THREE.Vector3();

  // a tap (not a drag) on a box tells the page which step it belongs to
  let down; const ray = new THREE.Raycaster();
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => {
    if (!down || abs(e.clientX - down[0]) + abs(e.clientY - down[1]) > 8) return;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    const shown = [...batches.values()].filter(b => b.mesh.visible).map(b => b.mesh); for (const m of shown) m.computeBoundingSphere(); // the goods have moved since the last tap
    const hit = ray.intersectObjects(shown)[0]; if (!hit) return;
    const { index } = hit.object.userData.batch.list[hit.instanceId]; onPick?.(1 + trip.steps.findLastIndex(s => s.first <= index));
  });
  controls.addEventListener('change', draw);
  const watch = new ResizeObserver(resize); watch.observe(canvas);

  gate.rotation.z = 1.72; resize(); step(0); paint();
  await renderer.compileAsync(scene, camera); // the phone prepares the drawing in the background. A picture before that would freeze the page
  ready = true; draw();
  return { step, only: stop => { chosen = stop; paint(); }, look: go, stop: () => { gone = true; watch.disconnect(); controls.dispose(); renderer.dispose(); } };
}
