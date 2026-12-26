// Cartons, crates, sacks and bales. Each has a real shape and a painted skin in the colour of its stop,
// with the stop's number on every side for people who cannot tell the colours apart.
import * as THREE from '../landing/vendor/three.module.min.js';

const FONT = '"Anek Bangla", "Nirmala UI", "Noto Sans Bengali", sans-serif';
const { abs, sign, cos, sin, PI, random } = Math;
const TAU = PI * 2;

// ---------- shapes ----------
// A skin is one picture with three parts: the top, the long side and the end. [x, y, width, height] from the top left.
const PARTS = { top: [0, 0, .5, 1], side: [.5, 0, .5, .5], end: [.5, .5, .5, .5] };
const skinUV = (part, u, v) => [PARTS[part][0] + u * PARTS[part][2], 1 - PARTS[part][1] - (1 - v) * PARTS[part][3]];

// Gives every triangle its part of the skin, and makes the lower half darker, as if other goods stand around it.
function finish(geometry, [l, w, h]) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, P = g.attributes.position, N = g.attributes.normal, uv = [], shade = [], n = new THREE.Vector3();
  for (let i = 0; i < P.count; i += 3) {
    n.set(0, 0, 0); for (let k = 0; k < 3; k++) n.x += N.getX(i + k), n.y += N.getY(i + k), n.z += N.getZ(i + k);
    const ax = abs(n.x), ay = abs(n.y), az = abs(n.z);
    for (let k = i; k < i + 3; k++) {
      const x = P.getX(k) / l + .5, y = P.getY(k) / h + .5, z = P.getZ(k) / w + .5;
      uv.push(...(ay > ax && ay > az ? skinUV('top', z, x) : az > ax ? skinUV('side', n.z > 0 ? x : 1 - x, y) : skinUV('end', n.x > 0 ? 1 - z : z, y)));
      const dark = .62 + .38 * Math.min(1, y * 1.6); shade.push(dark, dark, dark);
    }
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  return g;
}

function carton(size) { // a box with slightly rounded edges, so that they catch the light
  const [l, w, h] = size, r = .012, g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5).toNonIndexed(), P = g.attributes.position, N = g.attributes.normal, p = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); const s = p.toArray().map(sign); p.normalize();
    P.setXYZ(i, s[0] * (l / 2 - r) + p.x * r, s[1] * (h / 2 - r) + p.y * r, s[2] * (w / 2 - r) + p.z * r); N.setXYZ(i, p.x, p.y, p.z);
  }
  return finish(g, size);
}

function stuffed(size, round, segments, wave) { // a filled bag: the higher `round`, the closer to a box
  const [l, w, h] = size, g = new THREE.BoxGeometry(2, 2, 2, ...segments), P = g.attributes.position, N = g.attributes.normal, p = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i);
    // the grid gets finer towards the edges, where the bag bends
    p.set(sin(p.x * PI / 2), sin(p.y * PI / 2), sin(p.z * PI / 2));
    p.multiplyScalar((abs(p.x) ** round + abs(p.y) ** round + abs(p.z) ** round) ** (-1 / round));
    const n = new THREE.Vector3(...p.toArray().map((v, k) => sign(v) * abs(v) ** (round - 1) / [l, h, w][k])).normalize();
    const lump = 1 + wave * (sin(p.x * 7 + p.z * 5) * cos(p.z * 6 - p.x * 3)) * abs(p.y);
    P.setXYZ(i, p.x * l / 2, p.y * h / 2 * lump, p.z * w / 2); N.setXYZ(i, n.x, n.y, n.z);
  }
  return finish(g, size);
}

function crate(size) { // painted planks on four posts, with a dark inside
  const [l, w, h] = size, t = .018, parts = [];
  const plank = (x, y, z, a, b, c) => { const g = new THREE.BoxGeometry(a, b, c).toNonIndexed(); g.translate(x, y, z); parts.push(g); };
  for (const x of [-1, 1]) for (const z of [-1, 1]) plank(x * (l / 2 - t * 1.9), 0, z * (w / 2 - t * 1.9), t * 1.8, h, t * 1.8);
  const rows = 4, tall = h / rows * .8;
  for (let i = 0; i < rows; i++) {
    const y = -h / 2 + tall / 2 + i * (h - tall) / (rows - 1);
    for (const s of [-1, 1]) { plank(0, y, s * (w / 2 - t / 2), l, tall, t); plank(s * (l / 2 - t / 2), y, 0, t, tall, w - 2 * t); }
  }
  const wide = w / 5 * .84;
  for (let i = 0; i < 5; i++) plank(0, h / 2 - t / 2, -w / 2 + wide / 2 + i * (w - wide) / 4, l - 2 * t, t, wide);
  const plate = Math.min(w, h, l) * .66; // a flat board carries the number, so the gaps do not cut it
  for (const s of [-1, 1]) { plank(0, 0, s * (w / 2 + .002), plate, plate, .012); plank(s * (l / 2 + .002), 0, 0, .012, plate, plate); }
  plank(0, h / 2 + .002, 0, plate, .012, plate);
  const planks = join(parts.map(g => finish(g, size)));
  const inside = finish(new THREE.BoxGeometry(l - 5 * t, h - 3 * t, w - 5 * t), size), c = inside.attributes.color;
  for (let i = 0; i < c.count; i++) c.setXYZ(i, .1, .1, .1);
  return join([planks, inside]);
}

function join(list) {
  const g = new THREE.BufferGeometry();
  for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list.flatMap(p => [...p.attributes[name].array]), n));
  return g;
}

const SHAPES = {
  carton, crate,
  sack: size => stuffed(size, 4.2, [10, 4, 10], .05),
  bale: size => stuffed(size, 9, [10, 8, 10], .02),
};

// ---------- skins, drawn in metres ----------
const speckle = (c, w, h, n, colours, long = .02) => {
  for (let i = 0; i < n; i++) { c.strokeStyle = colours[i % colours.length]; const x = random() * w, y = random() * h, a = random() * TAU; c.beginPath(); c.moveTo(x, y); c.lineTo(x + cos(a) * long * random(), y + sin(a) * long * random()); c.stroke(); }
};
const dirt = (c, w, h, strength) => { // rubbed and dark towards the edges
  for (const [x0, y0, x1, y1] of [[0, 0, .07, 0], [w, 0, w - .07, 0], [0, 0, 0, .07], [0, h, 0, h - .1]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(20,10,5,${strength})`); g.addColorStop(1, 'rgba(20,10,5,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
};
const badge = (c, x, y, r, number) => { // the stop's number, on a round white sticker
  c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  c.lineWidth = r * .09; c.strokeStyle = '#000'; c.beginPath(); c.arc(x, y, r * .86, 0, TAU); c.stroke();
  c.fillStyle = '#000'; text(c, number, x, y + r * .1, r * 1.45, 800);
};
const text = (c, words, x, y, size, weight = 700, max) => { // fonts smaller than 1px are not drawn, so write big and shrink
  c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.font = `${weight} 100px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(words, 0, 0, max && max / size * 100); c.restore();
};
const line = (c, width, colour, ...points) => { c.lineWidth = width; c.strokeStyle = colour; c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };

const SKINS = {
  carton(c, part, w, h, goods) {
    c.fillStyle = '#c49a66'; for (const [x, y, a, b] of [[0, 0, w, .012], [0, h - .012, w, .012], [0, 0, .01, h], [w - .01, 0, .01, h]]) c.fillRect(x, y, a, b); // the brown paper under the print
    for (let i = 0; i < 46; i++) { const side = random() < .5; c.fillStyle = `rgba(196,154,102,${.25 + random() * .5})`; c.fillRect(side ? (random() < .5 ? .008 : w - .03) : random() * w, side ? random() * h : (random() < .5 ? .01 : h - .024), side ? random() * .022 : random() * .05, side ? random() * .05 : random() * .014); }
    c.lineWidth = .0014; speckle(c, w, h, 1500, ['#ffe2b838', '#00000026', '#6a401c40']);
    for (let x = 0; x < w; x += .009) line(c, .002, '#0000000f', [x, 0], [x, h]); // the waves inside the cardboard show through
    dirt(c, w, h, .3);
    if (part === 'top') {
      line(c, .004, '#0009', [w / 2, 0], [w / 2, h]);
      c.fillStyle = '#e9cfa08c'; c.fillRect(w / 2 - .032, 0, .064, h); c.fillStyle = '#ffffff30'; c.fillRect(w / 2 - .026, 0, .01, h);
      badge(c, w * .5, h * .5, Math.min(w, h) * .24, goods.number);
    } else {
      if (part === 'end') { c.fillStyle = '#e9cfa08c'; c.fillRect(w / 2 - .032, 0, .064, .085); }
      badge(c, w * .5, h * .42, h * .27, goods.number);
      c.fillStyle = '#000000b0'; text(c, goods.name, w * .5, h * .84, .055, 700, w * .88);
      for (const x of [.05, .1]) { line(c, .007, '#000000a0', [w - x, .13], [w - x, .055]); line(c, .007, '#000000a0', [w - x - .015, .075], [w - x, .055], [w - x + .015, .075]); } // this way up
      line(c, .005, '#000000a0', [w - .12, .145], [w - .03, .145]);
    }
  },
  sack(c, part, w, h, goods) {
    c.lineWidth = .002; speckle(c, w, h, 700, ['#ffffff26', '#00000020'], .03);
    for (let i = 0; i < 26; i++) { // soft folds
      const x = random() * w, y = random() * h, a = (random() - .5) * 1.4, d = .06 + random() * .12;
      line(c, .012, i % 2 ? '#0000001c' : '#ffffff1a', [x, y], [x + cos(a) * d, y + sin(a) * d]);
    }
    if (part === 'top') {
      for (const y of [.075, h - .075]) line(c, .02, '#ffffff8c', [.05, y], [w - .05, y]);
      badge(c, w / 2, h / 2, Math.min(w, h) * .26, goods.number);
      c.fillStyle = '#ffffffd9'; for (const x of [.2, .8]) text(c, goods.name.split(' ')[0], w * x, h / 2, .075, 800, w * .28);
    } else {
      dirt(c, w, h, .32);
      badge(c, w / 2, h * .5, h * .33, goods.number);
      if (part === 'side') for (const x of [.06, w - .06]) { line(c, .012, '#ffffff90', [x, 0], [x, h]); for (let y = 0; y < h; y += .02) line(c, .004, '#fff', [x - .012, y], [x + .012, y + .01]); }
    }
  },
  bale(c, part, w, h, goods) {
    c.lineWidth = .0035; speckle(c, w, h, 2600, ['#ffe9bd2b', '#0000002e', '#3a200a30'], .035);
    dirt(c, w, h, .35);
    const rope = (...ends) => { line(c, .03, '#0006', ...ends.map(([x, y]) => [x + .006, y + .008])); line(c, .02, '#c9a366', ...ends); c.setLineDash([.008, .008]); line(c, .02, '#8a6430', ...ends); c.setLineDash([]); };
    for (const x of [.24, .76]) rope([w * x, 0], [w * x, h]);
    rope([0, h * .5], [w, h * .5]);
    badge(c, w / 2, h / 2, Math.min(w, h) * .25, goods.number);
    if (part !== 'top') { c.fillStyle = '#fff'; text(c, goods.name, w * .5, h * .9, .06, 800, w * .8); }
  },
  crate(c, part, w, h, goods) {
    for (let i = 0; i < 260; i++) { const y = random() * h, x = random() * w; line(c, .001 + random() * .002, i % 3 ? '#00000026' : '#ffffff24', [x, y], [x + .1 + random() * .3, y + (random() - .5) * .006]); }
    c.fillStyle = '#d9b98a55'; for (let i = 0; i < 26; i++) c.fillRect(random() * w, random() * h, .01 + random() * .05, .003 + random() * .004); // paint worn down to the wood
    dirt(c, w, h, .25);
    if (part !== 'top') for (const x of [.03, w - .03]) for (let y = h / 8; y < h; y += h / 4) { c.fillStyle = '#000a'; c.beginPath(); c.arc(x, y, .006, 0, TAU); c.fill(); c.fillStyle = '#fff8'; c.beginPath(); c.arc(x - .002, y - .002, .002, 0, TAU); c.fill(); }
    badge(c, w / 2, h / 2, Math.min(w, h) * .29, goods.number);
  },
};

function skin(goods) {
  const [l, w, h] = goods.size, cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const c = cv.getContext('2d');
  c.lineCap = 'round';
  for (const [part, wide, tall] of [['top', w, l], ['side', l, h], ['end', w, h]]) {
    const [x, y, pw, ph] = PARTS[part]; c.save(); c.beginPath(); c.rect(x * 1024, y * 512, pw * 1024, ph * 512); c.clip();
    c.translate(x * 1024, y * 512); c.scale(pw * 1024 / wide, ph * 512 / tall);
    c.fillStyle = goods.colour; c.fillRect(0, 0, wide, tall); SKINS[goods.kind](c, part, wide, tall, goods); c.restore();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// The touch of the surface: threads, paper or wood, as heights
const bumps = {};
function bump(kind) {
  return bumps[kind] ??= (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'); c.fillStyle = '#808080'; c.fillRect(0, 0, 128, 128);
    if (kind === 'sack' || kind === 'bale') {
      const n = kind === 'sack' ? 8 : 6, s = 128 / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const across = (i + j) % 2, g = across ? c.createLinearGradient(0, j * s, 0, j * s + s) : c.createLinearGradient(i * s, 0, i * s + s, 0); g.addColorStop(0, '#222'); g.addColorStop(.5, across ? '#fff' : '#bbb'); g.addColorStop(1, '#222'); c.fillStyle = g; c.fillRect(i * s, j * s, s, s); }
    } else for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${random() < .5 ? '0,0,0' : '255,255,255'},.1)`; c.fillRect(random() * 128, random() * 128, kind === 'crate' ? 60 : 3, 1.5); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...{ sack: [18, 9], bale: [16, 8], crate: [4, 2], carton: [8, 4] }[kind]); t.anisotropy = 4;
    return t;
  })();
}

export function buildGoods(goods) {
  const kind = SHAPES[goods.kind] ? goods.kind : 'carton', known = { ...goods, kind };
  // a finger's width of air between the goods, as in a real load
  const geometry = SHAPES[kind](goods.size.map(v => v - .012));
  const material = new THREE.MeshStandardMaterial({ map: skin(known), bumpMap: bump(kind), bumpScale: { sack: 1.6, bale: 3, crate: 1.2, carton: .5 }[kind], roughness: { sack: .62, bale: .95, crate: .7, carton: .82 }[kind], vertexColors: true });
  return { geometry, material };
}
