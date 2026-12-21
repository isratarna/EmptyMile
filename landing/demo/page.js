// Shared by ink.html and painted.html; <html data-look> picks the version.
import { createScene, distance, STOPS, LAST } from './scene.js';
import { createSound } from './sound.js';
import { film } from './sections.js';
const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), caps = [...document.querySelectorAll('.cap')];
const S = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
let bn = q.get('lang') === 'bn';
const room = () => $('.trip').offsetHeight - innerHeight, fixed = q.has('p') ? +q.get('p') : null;
// browsers only allow sound after a click, tap or key press, so the first one starts the engine
const sound = createSound(), showSound = () => { $('#sound').textContent = sound.on ? (bn ? 'শব্দ চালু' : 'Sound on') : (bn ? 'শব্দ বন্ধ' : 'Sound off'); $('#sound').ariaPressed = String(sound.on); };
const first = e => { if (e.target.closest?.('.skip')) return; for (const ev of ['pointerup', 'keydown']) removeEventListener(ev, first); if (!e.target.closest?.('#sound')) sound.toggle(true).then(showSound); };
for (const ev of ['pointerup', 'keydown']) addEventListener(ev, first);
$('#sound').onclick = () => sound.toggle().then(showSound);
document.addEventListener('visibilitychange', () => sound.hush(document.hidden));
const words = [...caps, $('.cue')], en = words.map(c => c.textContent);
const setLang = () => { document.documentElement.lang = bn ? 'bn' : 'en'; words.forEach((c, i) => c.replaceChildren(...(bn ? c.dataset.bn : en[i]).split('|').map(t => Object.assign(document.createElement('span'), { textContent: t })))); $('.skip').textContent = bn ? 'স্কিপ করুন' : 'Skip animation'; $('#lang').textContent = bn ? 'English' : 'বাংলা'; showSound(); };
$('#lang').onclick = () => { bn = !bn; setLang(); }; setLang();
let scene;
try { scene = await createScene($('#gl'), { paint: document.documentElement.dataset.look === 'painted' }); }
catch (e) { console.error(e); for (const s of document.querySelectorAll('h1 span')) s.style.opacity = 1; $('.trip').style.height = '100vh'; throw e; } // no WebGL: the headline and the rest of the page still work
film(scene.panels);
const at = caps.map(c => c.dataset.at.split(' ').map(Number));
for (const s of STOPS) $('.bar i').append(Object.assign(document.createElement('s'), { style: `left:${s.x / LAST * 100}%` }));
function tick() {
  scene.set(scrollY / room());
  const p = fixed ?? scene.p; sound.update({ ...scene.feel, away: Math.min(1, Math.max(0, (scrollY - room()) / innerHeight)) });
  caps.forEach((c, i) => {
    const [from, to] = at[i], out = 1 - S(to - .02, to, p), gap = from < 0 ? 0 : Math.min(.07, (Math.min(to, 1) - from) * .3);
    [...c.children].forEach((s, k) => { const o = S(from + k * gap, from + k * gap + .022, p); s.style.opacity = o * out; s.style.transform = `translateY(${(1 - o) * .5 - (1 - out) * .35}em)`; });
    c.style.visibility = p < from || p > to ? 'hidden' : 'visible';
  });
  $('.cue').style.opacity = 1 - S(.004, .02, p);
  const x = distance(p), m = (1410 + x / LAST * 270) % 1440 | 0, h = m / 60 | 0;
  $('#clock').textContent = `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; $('#km').textContent = `${Math.round(x / LAST * 250)} km`;
  $('.bar b').style.transform = `scaleX(${x / LAST})`;
  requestAnimationFrame(tick);
}
if (fixed !== null) scene.freeze(fixed);
requestAnimationFrame(tick);
