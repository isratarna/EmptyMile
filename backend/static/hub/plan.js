// The loading plan page. The list and the flat plan work without this file; it adds the steps and the 3D.
const $ = (s, inside = document) => inside.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const trip = JSON.parse($('#plan').textContent), last = trip.steps.length, slider = $('.go input'), aloud = $('.aloud');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let step = 0, stop = 0, view; // step 0: the whole plan. last + 1: everything is in

function show(n, { jump = false } = {}) {
  const wasShut = step > last;
  step = Math.max(0, Math.min(last + 1, n));
  const when = step === 0 ? 'start' : step > last ? 'end' : 'step', row = $(`[data-step="${step}"]`);
  for (const part of $$('[data-when]')) part.hidden = part.dataset.when !== when;
  if (row) { $('.count span').textContent = $('b', row).textContent; $('.count + div').innerHTML = row.innerHTML; }
  $('.now').classList.toggle('gold', when === 'step'); $('.go').className = `go ${when}`;
  for (const r of $$('[data-step]')) r.ariaCurrent = r === row ? 'step' : null;
  slider.value = Math.max(1, Math.min(last, step)); slider.style.setProperty('--done', last > 1 ? Math.max(0, Math.min(1, (step - 1) / (last - 1))) : +(step > 0)); slider.classList.toggle('idle', when !== 'step');
  $('.back').disabled = step === 0;
  history.replaceState(null, '', step ? `#${step}` : location.pathname + location.search); // so a reload, or a phone that slept, comes back to this step
  if (stop) only(0);
  view?.step(step);
  if (wasShut !== step > last) press('look', 'corner'); // the 3D turns by itself when the truck closes or opens
  if (jump) $('.stage').scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  if (step) stayAwake();
  speak();
}
function press(kind, value) { for (const b of $$(`[data-${kind}]`)) b.setAttribute('aria-pressed', b.dataset[kind] === String(value)); }
function only(n) { stop = n; press('stop', n); view?.only(n); }

$('.go').hidden = false;
$('.on').onclick = () => show(step > last ? 1 : step + 1);
$('.back').onclick = () => show(step - 1);
slider.oninput = () => show(+slider.value);
for (const b of $$('[data-step]')) b.onclick = () => show(+b.dataset.step, { jump: true });
for (const b of $$('[data-stop]')) b.onclick = () => { const n = +b.dataset.stop; if (step && step <= last) show(0); only(stop === n ? 0 : n); };
for (const b of $$('[data-look]')) b.onclick = () => { press('look', b.dataset.look); view?.look(b.dataset.look); };

// A loader's hands are full: keep the screen on, and read the step aloud if this phone has a voice for the page's language
let lock;
async function stayAwake() { if (!lock && 'wakeLock' in navigator && !document.hidden) try { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => { lock = null; }; } catch { /* a low battery may refuse */ } }
document.addEventListener('visibilitychange', () => step && stayAwake());

const voice = () => window.speechSynthesis?.getVoices().find(v => v.lang.startsWith(document.documentElement.lang));
const listen = () => { aloud.hidden = !voice(); }; listen(); window.speechSynthesis?.addEventListener?.('voiceschanged', listen);
aloud.onclick = () => { aloud.setAttribute('aria-pressed', aloud.getAttribute('aria-pressed') !== 'true'); speak(); };
function speak() {
  if (!voice()) return; speechSynthesis.cancel(); if (aloud.getAttribute('aria-pressed') !== 'true') return;
  const s = trip.steps[step - 1], words = s ? [$(`[data-step="${step}"] strong`).textContent, s.where, s.how, s.to.name].join('. ') : step ? $('.now [data-when=end] strong').textContent : ''; if (!words) return;
  speechSynthesis.speak(Object.assign(new SpeechSynthesisUtterance(words), { voice: voice(), lang: voice().lang, rate: .95 }));
}

show(+location.hash.slice(1) || 0);
try {
  const { showPlan } = await import('./truck3d.js'); // comes after the list, so a slow phone can already read
  const canvas = $('canvas');
  view = await showPlan(canvas, trip, { onPick: n => show(n) });
  canvas.addEventListener('webglcontextlost', () => { view = null; $('.stage').classList.remove('ready'); $('.hint').hidden = $('.looks').hidden = true; }); // the phone took the 3D away: the flat plan is still there
  $('.stage').classList.add('ready'); $('.hint').hidden = $('.looks').hidden = false;
  if (step) view.step(step); if (stop) view.only(stop);
} catch (error) { console.warn('No 3D on this device, so the flat plan stays.', error); }
