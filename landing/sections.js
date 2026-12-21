// Everything below the drive. One loop reads the scroll position and moves things; nothing here needs WebGL.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = v => v * v * (3 - 2 * v), part = (p, a, b) => ease(clamp((p - a) / (b - a)));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, look = document.documentElement.dataset.look;
const isBn = () => document.documentElement.lang === 'bn', num = n => n.toLocaleString(isBn() ? 'bn-BD' : 'en');

// ---------- the map: real positions, so the shape of the route is true ----------
const at = (lon, lat) => [60 + (lon - 88.1) * 364, 40 + (25.2 - lat) * 400];
const HUBS = { // name, Bangla, lon, lat, when it lights up, label side
  gabtoli: ['Gabtoli', 'গাবতলী', 90.34, 23.78, .02, -1], chandra: ['Chandra', 'চন্দ্রা', 90.25, 24.03, .14, 1], tangail: ['Tangail', 'টাঙ্গাইল', 89.92, 24.25, .26, 1], sirajganj: ['Sirajganj', 'সিরাজগঞ্জ', 89.55, 24.42, .42, 2],
  bogura: ['Bogura', 'বগুড়া', 89.37, 24.85, .55, 1], joypurhat: ['Joypurhat', 'জয়পুরহাট', 89.02, 25.1, .7, 1], naogaon: ['Naogaon', 'নওগাঁ', 88.94, 24.8, .8, -1],
  natore: ['Natore', 'নাটোর', 88.99, 24.41, .55, 0], rajshahi: ['Rajshahi', 'রাজশাহী', 88.6, 24.37, .66, 0], chapai: ['Chapainawabganj', 'চাঁপাইনবাবগঞ্জ', 88.27, 24.6, .78, 2], pabna: ['Pabna', 'পাবনা', 89.24, 24, .8, -1],
};
const P = k => at(HUBS[k][2], HUBS[k][3]), join = pts => 'M' + pts.map(p => p.map(v => v.toFixed(1)).join()).join('L'), off = at(89.19, 24.4); // Pabna's road leaves the main one here
const ROADS = [[['gabtoli', 'chandra', 'tangail', 'sirajganj'].map(P), 0, .42], [['sirajganj', 'bogura', 'joypurhat'].map(P), .42, .7], [['sirajganj', 'natore', 'rajshahi', 'chapai'].map(P), .42, .78], [['bogura', 'naogaon'].map(P), .7, .8], [[off, P('pabna')], .7, .8]];
const river = Array.from({ length: 34 }, (_, i) => { const y = -20 + i * 21; return [672 + 22 * Math.sin(y / 60) + (y - 360) * .04, y]; }), svg = $('.map svg');
svg.innerHTML = [-13, -5, 5, 13].map((o, i) => `<path class="river" d="${join(river.map(([x, y]) => [x + o * (1 + .35 * Math.sin(y / 47 + i)), y]))}"/>`).join('') + `<text class="jamuna" x="712" y="178" data-en="Jamuna" data-bn="যমুনা"></text>` + [-9, 9].map(o => { const a = P('sirajganj'), b = P('tangail'), k = Math.hypot(b[0] - a[0], b[1] - a[1]), q = t => `${a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / k * o} ${a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / k * o}`; return `<path class="bridge" d="M${q(.38)}L${q(.9)}"/>`; }).join('') + ROADS.map(([d]) => `<path class="bed" d="${join(d)}"/><path class="way" pathLength="1" d="${join(d)}"/>`).join('')
  + Object.entries(HUBS).map(([k, h]) => { const [x, y] = P(k), s = h[5]; return `<g class="hub" data-k="${k}"><circle cx="${x}" cy="${y}" r="7"/><text x="${x + (s === 1 ? 17 : s === -1 ? -17 : 0)}" y="${y + (s === 0 ? 32 : s === 2 ? -18 : 6)}" text-anchor="${s === 1 ? 'start' : s === -1 ? 'end' : 'middle'}"></text></g>`; }).join('') + '<circle class="me" r="6"/><circle class="me halo" r="16"/>';
const ways = $$('.way', svg), hubs = $$('.hub', svg), me = $$('.me', svg);

// ---------- twenty trucks, seven of them empty: 35% ----------
const EMPTY = [2, 5, 7, 11, 13, 16, 18];
$('.fleet').innerHTML = Array.from({ length: 20 }, (_, i) => `<div><img src="img/${look}-truckfull.webp" alt="">${EMPTY.includes(i) ? '<img src="img/ink-truckempty.webp" alt="">' : ''}</div>`).join('');
const fleet = $$('.fleet div');

// ---------- language ----------
const texts = $$('main [data-bn]').filter(e => !('words' in e.dataset)).map(e => [e, e.textContent]), say = $('[data-words]'), sayEn = say.textContent; let lit = [];
function words() {
  for (const [e, en] of texts) e.textContent = isBn() ? e.dataset.bn : en;
  say.replaceChildren(...(isBn() ? say.dataset.bn : sayEn).split(' ').flatMap(w => { const m = w.match(/^\{(\w+)\}$/), e = document.createElement(m ? 'img' : 'span'); if (m) { e.src = `img/${look}-${m[1]}.webp`; e.alt = ''; } else e.textContent = w; return [e, ' ']; }));
  lit = [...say.children]; hubs.forEach(g => { $('text', g).textContent = HUBS[g.dataset.k][isBn() ? 1 : 0]; }); { const j = $('.jamuna'); j.textContent = isBn() ? j.dataset.bn : j.dataset.en; }
}
words(); new MutationObserver(words).observe(document.documentElement, { attributeFilter: ['lang'] });

// ---------- endless strips: content is repeated to fill the screen twice over, then slid ----------
const strips = $$('.slide').map(el => ({ el, ul: $('ul', el), dir: +el.dataset.dir, x: 0, w: 0 }));
function fill(s) { const own = s.own ??= [...s.ul.children]; if (!own.length) return; s.ul.replaceChildren(...own); s.w = s.ul.scrollWidth; const n = Math.ceil(innerWidth / s.w) + 1; for (let i = 1; i < n; i++) s.ul.append(...own.map(copy)); }
const copy = li => { const c = li.cloneNode(true), a = li.querySelector('canvas'); if (a) c.querySelector('canvas').getContext('2d').drawImage(a, 0, 0); return c; };
export function film(panels) { // the truck's own painted panels, shrunk to strip size
  const f = strips.find(s => s.el.classList.contains('film')), h = 260;
  f.ul.append(...['gate', 'door', 'crown', 'side', 'nose'].map(n => { const a = panels[n], c = Object.assign(document.createElement('canvas'), { height: h, width: Math.round(a.width / a.height * h) }), li = document.createElement('li'); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, c.width, h); li.append(c); return li; })); f.own = null; f.own = [...f.ul.children]; fill(f);
}
const refill = () => strips.forEach(fill); addEventListener('resize', refill); document.fonts.ready.then(refill);

// ---------- the loop ----------
const pins = $$('.pin').map(el => ({ el, act: el.dataset.act, hold: $('.hold', el) })), rail = $('.rail'), lane = $('.lane i'), rig = $('.rig'), drifts = $$('.drift'), rows = $$('.sheet details'), pass = $('.pass img'), stations = $$('.rail li');
const acts = {
  count(p) {
    const k = part(p, .3, .72); $('#pct').textContent = `${num(Math.round(35 * k))}%`;
    fleet.forEach((d, i) => { const r = i / 4 | 0, inn = part(p, (i % 4) * .035 + r * .018, .16 + (i % 4) * .035 + r * .018), e = EMPTY.indexOf(i); d.style.transform = `translateX(${(1 - inn) * 72}vw)`; if (e >= 0) { const o = part(p, .3 + e * .055, .38 + e * .055); d.children[0].style.opacity = 1 - o; d.children[1].style.opacity = o; } });
  },
  road(p, t) {
    const x = -p * Math.max(0, rail.scrollWidth - innerWidth); rail.style.transform = `translateX(${x}px)`; lane.style.transform = `translateX(${x * 1.35 % 160}px)`; rig.style.transform = `translate(${p * 8}vw, ${Math.sin(t / 90) * .6 + Math.sin(x / 23) * 1.2}px)`;
    stations.forEach(li => { const b = li.getBoundingClientRect(), k = part(innerWidth - b.left, innerWidth * .12, innerWidth * .62); li.style.setProperty('--k', k); });
    const s = stations[3].getBoundingClientRect(); $('#kg').textContent = (150 * part(innerWidth - s.left, innerWidth * .35, innerWidth * .95)).toFixed(1);
  },
  map(p) {
    const q = clamp(p / .88); ways.forEach((w, i) => { const [, a, b] = ROADS[i]; w.style.strokeDashoffset = 1 - clamp((q - a) / (b - a)); });
    hubs.forEach(g => g.classList.toggle('on', q >= HUBS[g.dataset.k][4])); // the dot: trunk road, then west to the end
    const trunk = q < .42, w = ways[trunk ? 0 : 2], d = w.getPointAtLength(w.getTotalLength() * clamp(trunk ? q / .42 : (q - .42) / .36)); me.forEach(c => { c.setAttribute('cx', d.x); c.setAttribute('cy', d.y); });
  },
};
let lastY = scrollY, push = 0, last = performance.now();
const near = (b, m = 600) => b.bottom > -m && b.top < innerHeight + m;
function tick(t) {
  const dt = Math.min(.05, (t - last) / 1000); last = t; push += ((scrollY - lastY) - push) * .12; lastY = scrollY;
  for (const s of strips) if (s.w && near(s.el.getBoundingClientRect())) { s.x = ((s.x + dt * 70 + push * .9) % s.w + s.w) % s.w; s.ul.style.transform = `translateX(${s.dir < 0 ? -s.x : s.x - s.w}px)`; }
  for (const { el, act } of pins) { const b = el.getBoundingClientRect(); if (near(b)) acts[act](clamp(-b.top / (b.height - innerHeight)), t); }
  { const b = say.getBoundingClientRect(); if (near(b)) { const p = clamp((innerHeight * .82 - b.top) / (b.height + innerHeight * .34)) * (lit.length + 3); lit.forEach((e, i) => { e.style.opacity = .16 + .84 * clamp(p - i); }); } }
  for (const d of drifts) { const b = d.getBoundingClientRect(); if (near(b)) d.style.transform = `translateX(${d.dataset.x * clamp((b.top - innerHeight * .3) / (innerHeight * .7))}vw)`; }
  rows.forEach((d, i) => { const b = d.getBoundingClientRect(); if (near(b)) { const k = part(innerHeight - b.top, -40, innerHeight * .26); d.style.transform = `translateX(${(1 - k) * (i % 2 ? 9 : -9)}vw)`; d.style.opacity = k; } });
  { const b = pass.parentElement.getBoundingClientRect(); if (near(b)) { const k = clamp((innerHeight - b.top) / (innerHeight + b.height)); pass.style.transform = `translate(${-40 + k * 140}vw, ${Math.sin(t / 90) * .8}px)`; } }
  requestAnimationFrame(tick);
}
// people who ask for less motion get the finished picture of every section, laid out plainly
if (calm) { acts.count(1); acts.map(1); stations.forEach(li => li.style.setProperty('--k', 1)); } else requestAnimationFrame(tick);
// decode the pictures while the drive is on screen, so scrolling to them never stutters
addEventListener('load', () => setTimeout(() => { for (const i of $$('main img')) i.decode().catch(() => {}); }, 1500));
$('#again').onclick = () => scrollTo({ top: 0, behavior: 'instant' });
