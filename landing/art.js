// Bangladeshi truck-art panels, drawn on canvas. Each panel is drawn twice: white ink on black, and painted colour.
const TAU = Math.PI * 2;
const FONT = '"Anek Bangla", "Nirmala UI", "Noto Sans Bengali", sans-serif';
// palette index -> [ink fill, painted fill]. Index 1 is solid white ink, for contrast.
const PAL = [['#000', '#7c1420'], ['#fff', '#ffd34d'], ['#000', '#0f6b5c'], ['#000', '#e2542c'], ['#000', '#f3e3c0'], ['#000', '#1d4e9e'], ['#000', '#d83a6a'], ['#4a4a4a', '#f08a2a']];

class Ink {
  constructor(w, h, color) {
    this.cv = document.createElement('canvas'); this.cv.width = w; this.cv.height = h;
    this.c = this.cv.getContext('2d'); this.m = color ? 1 : 0; this.w = w; this.h = h;
    this.c.lineCap = this.c.lineJoin = 'round';
    this.stroke = color ? '#fff3d6' : '#fff';
  }
  col(i) { return PAL[i][this.m]; }
  // fill then outline the path drawn by fn
  p(i, lw, fn) {
    const c = this.c; c.beginPath(); fn(c);
    if (i !== null) { c.fillStyle = this.col(i); c.fill(); }
    if (lw) { c.lineWidth = lw; c.strokeStyle = this.stroke; c.stroke(); }
  }
  at(x, y, rot, fn, s = 1) { const c = this.c; c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); fn(); c.restore(); }
  bg(i) { this.c.fillStyle = this.col(i); this.c.fillRect(0, 0, this.w, this.h); }
  circle(i, lw, x, y, r) { this.p(i, lw, c => c.arc(x, y, r, 0, TAU)); }
  rect(i, lw, x, y, w, h, r = 0) { this.p(i, lw, c => c.roundRect(x, y, w, h, r)); }
  text(s, x, y, size, { i = 1, outline = 0, max } = {}) {
    const c = this.c; c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    if (outline) { c.lineWidth = outline; c.strokeStyle = this.m ? '#2a0508' : '#000'; c.strokeText(s, x, y, max); }
    c.fillStyle = this.col(i); c.fillText(s, x, y, max);
  }

  petal(i, lw, len, wid) {
    this.p(i, lw, c => { c.moveTo(0, 0); c.bezierCurveTo(wid, -len * .3, wid * .7, -len * .8, 0, -len); c.bezierCurveTo(-wid * .7, -len * .8, -wid, -len * .3, 0, 0); });
  }
  flower(x, y, r, n = 8, i = 6, lw = 4) {
    for (let k = 0; k < n; k++) this.at(x, y, k / n * TAU, () => { this.petal(i, lw, r, r * .42); this.p(null, lw * .6, c => { c.moveTo(0, -r * .35); c.lineTo(0, -r * .72); }); });
    this.circle(1, 0, x, y, r * .24); this.circle(0, lw * .6, x, y, r * .12);
  }
  // shapla, the water lily
  lotus(x, y, r, lw = 5) {
    for (const s of [-1, 1]) this.p(2, lw, c => { c.ellipse(x + s * r * .78, y + r * .12, r * .55, r * .16, s * .08, 0, TAU); });
    for (const a of [-84, 84, -62, 62, -40, 40, -18, 18]) this.at(x, y, a * Math.PI / 180, () => { this.petal(6, lw, r, r * .25); this.p(null, lw * .5, c => { c.moveTo(0, -r * .3); c.lineTo(0, -r * .8); }); });
    for (const a of [-50, 50, -26, 26, 0]) this.at(x, y, a * Math.PI / 180, () => this.petal(a ? 4 : 1, lw, r * .68, r * .2));
  }
  peacock(x, y, r, dir = 1) {
    const N = 17;
    for (const [rr, off] of [[r, 0], [r * .74, .5]]) for (let k = 0; k < N - off * 2; k++) {
      this.at(x, y, (-100 + 200 * (k + off) / (N - 1)) * Math.PI / 180, () => {
        this.p(null, 3, c => { c.moveTo(0, 0); c.lineTo(0, -rr * .78); });
        for (let b = 3; b < 8; b++) this.p(null, 2, c => { const yy = -rr * b * .1; c.moveTo(-rr * .045, yy - rr * .05); c.lineTo(0, yy); c.lineTo(rr * .045, yy - rr * .05); });
        this.p(5, 3.5, c => c.ellipse(0, -rr * .88, rr * .075, rr * .12, 0, 0, TAU));
        this.circle(1, 0, 0, -rr * .86, rr * .035);
      });
    }
    this.at(x, y, 0, () => {
      this.c.scale(dir, 1);
      this.p(2, 5, c => { c.moveTo(-r * .2, r * .3); c.bezierCurveTo(-r * .3, 0, -r * .1, -r * .1, 0, -r * .3); c.bezierCurveTo(r * .03, -r * .5, r * .22, -r * .52, r * .22, -r * .38); c.lineTo(r * .34, -r * .33); c.lineTo(r * .2, -r * .3); c.bezierCurveTo(r * .12, -r * .15, r * .34, 0, r * .2, r * .3); c.closePath(); });
      this.circle(1, 0, r * .14, -r * .4, r * .026);
      for (const a of [-.5, -.2, .1]) this.p(null, 3, c => { c.moveTo(r * .1, -r * .48); c.lineTo(r * .1 + Math.sin(a) * r * .18, -r * .48 - Math.cos(a) * r * .16); });
      for (let k = 0; k < 3; k++) this.p(null, 3, c => c.arc(0, r * (.02 + k * .09), r * .13, .3, Math.PI - .3));
    });
  }
  // nouka on the river at sunset
  river(x, y, w, h) {
    const c = this.c; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    const hy = y + h * .62, cx = x + w * .5;
    this.p(3, 0, q => q.rect(x, y, w, h));
    for (let k = 0; k < 25; k++) { const a = Math.PI + (k + .5) / 25 * Math.PI; this.p(null, k % 2 ? 3 : 6, q => { q.moveTo(cx + Math.cos(a) * h * .34, hy + Math.sin(a) * h * .34); q.lineTo(cx + Math.cos(a) * w, hy + Math.sin(a) * w); }); }
    this.circle(1, 0, cx, hy, h * .28);
    this.p(5, 5, q => q.rect(x - 9, hy, w + 18, h));
    for (let r = 0; r < 6; r++) for (let k = 0; k < 9; k++) this.p(null, 3, q => { const xx = x + (k + (r % 2) * .5) * w / 8.5, yy = hy + 22 + r * h * .065; q.moveTo(xx - 22, yy); q.quadraticCurveTo(xx, yy - 13, xx + 22, yy); });
    const b = w * .36, by = hy + h * .12;
    this.p(7, 5, q => { q.moveTo(cx - b, by - h * .16); q.quadraticCurveTo(cx, by + h * .22, cx + b, by - h * .16); q.quadraticCurveTo(cx, by + h * .05, cx - b, by - h * .16); });
    this.p(0, 5, q => { q.moveTo(cx - b * .45, by - h * .0); q.quadraticCurveTo(cx - b * .05, by - h * .34, cx + b * .35, by); q.closePath(); });
    for (let k = 1; k < 5; k++) this.p(null, 2.5, q => { const t = cx - b * .45 + b * .8 * k / 5; q.moveTo(t, by - h * .02); q.lineTo(t, by - h * .13 * Math.sin(k / 5 * Math.PI) - h * .02); });
    for (const s of [-1, 1]) { // palms frame the scene
      const px = cx + s * w * .42;
      this.p(null, 9, q => { q.moveTo(px, hy + 6); q.quadraticCurveTo(px - s * 14, hy - h * .2, px - s * 26, hy - h * .38); });
      for (let k = 0; k < 7; k++) this.at(px - s * 26, hy - h * .38, (-120 + 40 * k) * Math.PI / 180, () => this.p(2, 3.5, q => { q.moveTo(0, 0); q.quadraticCurveTo(h * .07, -h * .1, h * .02, -h * .19); q.quadraticCurveTo(-h * .02, -h * .1, 0, 0); }));
    }
    c.restore();
  }
  frame(x, y, w, h, i = 0) {
    this.rect(i, 7, x, y, w, h, 6); this.rect(null, 3, x + 14, y + 14, w - 28, h - 28, 4);
  }
  corners(x, y, w, h, r) {
    for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
      this.c.save(); this.c.beginPath(); this.c.rect(x, y, w, h); this.c.clip();
      this.circle(1, 0, cx, cy, r); this.circle(0, 4, cx, cy, r * .72); this.flower(cx, cy, r * .66, 8, 3, 3); this.c.restore();
    }
  }
  scallops(x, y, w, n, dir = 1, i = 1) {
    const s = w / n;
    for (let k = 0; k < n; k++) { this.p(i, 3, c => c.arc(x + (k + .5) * s, y, s * .48, dir > 0 ? 0 : Math.PI, dir > 0 ? Math.PI : TAU)); this.circle(0, 0, x + (k + .5) * s, y + dir * s * .2, s * .12); }
  }
  diamonds(x, y, w, h, n) {
    const s = w / n;
    for (let k = 0; k < n; k++) this.p(k % 2 ? 3 : 1, 3, c => { const a = x + k * s; c.moveTo(a, y + h / 2); c.lineTo(a + s / 2, y); c.lineTo(a + s, y + h / 2); c.lineTo(a + s / 2, y + h); c.closePath(); });
  }
  vine(x, y, w, amp, n) {
    this.p(null, 4, c => { for (let k = 0; k <= 60; k++) { const t = k / 60; c.lineTo(x + w * t, y + Math.sin(t * n * Math.PI) * amp); } });
    for (let k = 0; k < n; k++) { const s = k % 2 ? -1 : 1, fx = x + w * (k + .5) / n; this.flower(fx, y - s * amp * .35, amp * .75, 6, 6, 3); for (const d of [-1, 1]) this.at(fx + d * w / n * .33, y + s * amp * .2, d * 1.2, () => this.petal(2, 3, amp * .8, amp * .25)); }
  }
}

const PANELS = {
  // the long wooden side: five painted bays between the posts, with a lettered band below
  side: [3200, 832, k => {
    k.bg(0);
    const bay = 3200 / 5;
    for (let b = 0; b < 5; b++) {
      const x = b * bay + 34, w = bay - 68, cx = x + w / 2, y = 24, h = 560;
      k.frame(x, y, w, h, [2, 5, 3, 5, 2][b]);
      if (b === 2) k.river(x + 20, y + 20, w - 40, h - 40);
      else if (b % 2) { k.peacock(cx, y + 385, 300, b === 1 ? 1 : -1); k.corners(x + 14, y + 14, w - 28, h - 28, 62); }
      else { k.scallops(x + 18, y + 18, w - 36, 12); k.lotus(cx, y + 400, 250, 6); for (const s of [-1, 1]) k.flower(cx + s * 190, y + 135, 62, 8, 3); k.flower(cx, y + 108, 50, 8, 6, 3); for (let r = 0; r < 3; r++) k.p(null, 4, c => { for (let t = 0; t <= 30; t++) c.lineTo(x + 40 + (w - 80) * t / 30, y + 462 + r * 24 + Math.sin(t * 1.25) * 7); }); }
    }
    k.rect(0, 6, 34, 612, 3132, 190, 8); k.diamonds(60, 626, 3080, 34, 88);
    k.text('সমগ্র বাংলাদেশ', 1600, 742, 118); k.text('৫ টন', 320, 742, 108); k.text('৫ টন', 2880, 742, 108);
    k.vine(640, 730, 480, 36, 4); k.vine(2080, 730, 480, 36, 4);
  }],
  // crown board over the cab, carrying the name
  crown: [2048, 832, k => {
    k.bg(0);
    for (let a = 0; a < 61; a++) { const t = Math.PI + a / 60 * Math.PI; k.p(null, a % 2 ? 3 : 8, c => { c.moveTo(1024 + Math.cos(t) * 380, 800 + Math.sin(t) * 380); c.lineTo(1024 + Math.cos(t) * 1500, 800 + Math.sin(t) * 1500); }); }
    k.p(5, 9, c => { c.moveTo(250, 700); c.quadraticCurveTo(190, 450, 400, 372); c.quadraticCurveTo(1024, 230, 1648, 372); c.quadraticCurveTo(1858, 450, 1798, 700); c.closePath(); });
    k.p(null, 3, c => { c.moveTo(276, 682); c.quadraticCurveTo(222, 466, 412, 394); c.quadraticCurveTo(1024, 254, 1636, 394); c.quadraticCurveTo(1826, 466, 1772, 682); c.closePath(); });
    k.text('মায়ের দোয়া', 1024, 534, 300, { outline: 26 });
    k.lotus(1024, 262, 176, 6);
    for (const s of [-1, 1]) { k.flower(1024 + s * 330, 258, 96, 10, 6); k.flower(1024 + s * 560, 318, 78, 8, 3); k.flower(1024 + s * 880, 560, 122, 10, 6, 5); k.flower(1024 + s * 800, 372, 66, 8, 3); }
    k.rect(0, 6, 0, 716, 2048, 112); k.diamonds(0, 734, 2048, 74, 34);
  }],
  // split windscreen with fringe, stickers and the reflected sky
  glass: [1600, 560, k => {
    k.bg(0); k.rect(0, 9, 30, 20, 1540, 520, 44);
    k.c.save(); k.c.beginPath(); k.c.roundRect(30, 20, 1540, 520, 44); k.c.clip();
    if (k.m) { k.c.fillStyle = '#10202a'; k.c.fillRect(0, 0, 1600, 560); }
    for (const [x, w] of [[250, 8], [300, 26], [380, 5], [1060, 8], [1110, 40], [1210, 5]]) k.p(null, w * .5, c => { c.moveTo(x + 190, 20); c.lineTo(x - 60, 540); });
    k.p(null, 12, c => c.ellipse(1200, 560, 170, 92, 0, Math.PI, TAU));
    k.scallops(30, 22, 1540, 26, 1); k.p(null, 4, c => { for (let i = 0; i <= 52; i++) { const x = 45 + i * 29; c.moveTo(x, 80); c.lineTo(x, 112 + (i % 2) * 22); } });
    for (let i = 0; i < 9; i++) k.flower(800 + (i - 4) * 46, 486 + Math.abs(i - 4) * -5, 22, 6, 6, 2.5);
    k.c.restore();
    k.p(1, 0, c => c.rect(790, 20, 20, 520));
    for (const s of [0, 1]) k.p(null, 8, c => { c.moveTo(420 + s * 760, 540); c.lineTo(190 + s * 760, 420); });
  }],
  // grille, lamp surrounds and painted nose
  nose: [1600, 620, k => {
    k.bg(0); k.rect(5, 8, 12, 12, 1576, 596, 22);
    k.vine(90, 72, 1420, 34, 12);
    k.rect(0, 8, 440, 138, 720, 372, 30);
    for (let i = 0; i < 9; i++) k.rect(i % 2 ? 1 : 0, 4, 470, 162 + i * 37, 660, 22, 10);
    k.circle(0, 8, 800, 322, 92); k.flower(800, 322, 80, 12, 6, 4);
    for (const s of [-1, 1]) { const x = 800 + s * 570; k.circle(3, 6, x, 335, 186); for (let a = 0; a < 24; a++) k.at(x, 335, a / 24 * TAU, () => { k.c.translate(0, -126); k.petal(a % 2 ? 1 : 6, 3, 54, 18); }); k.circle(0, 8, x, 335, 124); }
    k.diamonds(30, 548, 1540, 46, 34);
  }],
  bumper: [1600, 190, k => {
    k.bg(0); k.rect(0, 8, 6, 6, 1588, 178, 12);
    for (let i = -2; i < 44; i++) if (i < 14 || i > 25) k.p(i % 2 ? 1 : 3, 0, c => { const x = i * 40; c.moveTo(x, 14); c.lineTo(x + 40, 14); c.lineTo(x + 80, 176); c.lineTo(x + 40, 176); c.closePath(); });
    k.rect(0, 7, 505, 16, 590, 158, 10); k.text('রাজশাহী-ট ১১-২৩৪৫', 800, 100, 78, { max: 560 });
  }],
  door: [900, 1000, k => {
    k.bg(0); k.rect(5, 8, 40, 30, 820, 940, 40);
    k.rect(0, 8, 110, 80, 680, 330, 46);
    for (const x of [260, 330, 560]) k.p(null, x === 330 ? 16 : 5, c => { c.moveTo(x + 110, 84); c.lineTo(x - 50, 406); });
    k.scallops(116, 82, 668, 14);
    k.rect(1, 0, 90, 462, 720, 10); k.rect(1, 0, 90, 900, 720, 10);
    k.flower(450, 690, 170, 12, 6, 6); for (const s of [-1, 1]) { k.flower(450 + s * 260, 590, 62, 8, 3); k.flower(450 + s * 260, 790, 62, 8, 3); }
    k.rect(0, 6, 110, 428, 120, 24, 10);
  }],
  gate: [1600, 1060, k => {
    k.bg(0); k.frame(20, 20, 1560, 1020, 5);
    k.scallops(44, 44, 1512, 26);
    for (const s of [-1, 1]) k.peacock(800 + s * 480, 520, 250, -s);
    k.lotus(800, 470, 210, 6);
    k.rect(0, 8, 100, 640, 1400, 220, 20); k.text('১০০ হাত দূরে থাকুন', 800, 762, 150, { max: 1300 });
    k.diamonds(60, 910, 1480, 80, 24);
  }],
};

// name -> [ink canvas, painted canvas]
export async function drawPanels() {
  try { await Promise.all([document.fonts.load(`800 80px "Anek Bangla"`, 'মায়ের দোয়া ৫'), document.fonts.load(`800 80px "Anek Bangla"`, 'Abc')]); } catch { /* system Bangla font is the fallback */ }
  const out = {};
  for (const [n, [w, h, fn]] of Object.entries(PANELS)) out[n] = [false, true].map(col => { const k = new Ink(w, h, col); fn(k); return k.cv; });
  return out;
}

export function drawLabel(lines, w = 2048, h = 512) {
  const k = new Ink(w, h, false);
  lines.forEach(([s, y, size, gap]) => { k.c.letterSpacing = (gap || 0) + 'px'; k.text(s, w / 2, y, size, { max: w - 40 }); });
  return k.cv;
}
