// EmptyMile landing scroll story. See plan.md §4 (scenes).
// The 3D scene (scene3d.js) renders from a plain state object S; this file only tweens S.
// The timeline runs in "scroll percent" units: position 14 = 14% of the scroll.
(async () => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Language switch (works with or without motion).
  let lang = 'en';
  const applyLang = () => {
    const T = window.STRINGS?.[lang];
    if (!T) return;
    $$('[data-s]').forEach(el => { if (T[el.dataset.s]) el.textContent = T[el.dataset.s]; });
    document.documentElement.lang = lang;
    $('.lang').textContent = lang === 'en' ? 'বাংলা' : 'English';
  };
  $('.lang').addEventListener('click', () => { lang = lang === 'en' ? 'bn' : 'en'; applyLang(); });
  applyLang();
  // "Skip intro" lands on the text, so keyboard users skip the whole pin
  $('.skip').addEventListener('click', () => setTimeout(() => $('#content').focus(), 0));

  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.gsap) return;
  gsap.registerPlugin(ScrollTrigger, DrawSVGPlugin);

  // Wait for the 3D module; without WebGL the static SVG hero frame simply stays.
  if (!window.Scene3D) await new Promise(r => { addEventListener('scene3d-ready', r, { once: true }); setTimeout(r, 6000); });
  let scene;
  document.body.classList.add('is-3d'); // show the canvas first: the scene sizes itself from it
  try { scene = window.Scene3D.createScene($('#gl')); } catch (e) { console.warn('3D off:', e); document.body.classList.remove('is-3d'); return; }
  const S = scene.S;

  // The route map for the outro lives in lights.svg; inline it so its line can draw in.
  const lightsBox = $('#l-lights');
  try { const r = await fetch(lightsBox.dataset.src); if (r.ok) lightsBox.innerHTML = await r.text(); } catch { /* map just won't show */ }
  $$('#stars, #moon, #sun, #glow, #headlights, #lamp-light').forEach(el => el.remove()); // the 3D scene draws these

  const caps = Object.fromEntries($$('.cap').map(el => [el.dataset.s, el]));
  gsap.fromTo(S, { intro: 0 }, { intro: 1, duration: 2, ease: 'power1.inOut' }); // scene 0: lines fade in

  // ---- clock: piecewise between scene times (plan §4) ----
  const P = [0, 6, 14, 32, 46, 54, 72, 90, 100];
  const M = [1410, 1425, 1540, 1590, 1630, 1780, 1845, 1850, 1850]; // minutes from midnight of the day before
  const clock = $('.clock'), km = $('.km');
  const setClock = p => {
    let i = 0; while (i < P.length - 2 && p > P[i + 1]) i++;
    const m = Math.round(M[i] + (M[i + 1] - M[i]) * Math.min(1, (p - P[i]) / (P[i + 1] - P[i]))) % 1440;
    const h = Math.floor(m / 60);
    clock.textContent = `${(h % 12) || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
    km.textContent = Math.round(S.d / 6400 * 250);
  };

  // ---- unload rule: door side first. ORDER runs from the door to the cab wall. ----
  const ORDER = ['tangail', 'sirajganj', 'natore', 'rajshahi'];
  const unloadAt = {};
  const unload = (tl, stop, at, carry) => {
    unloadAt[stop] = at;
    tl.to(S.goods, { [stop]: 0, duration: carry ? 2.5 : 1, ease: 'power1.inOut' }, at)
      .to(S.ghost, { [stop]: 1, duration: 0.5 }, at + (carry ? 2.3 : 0.8));
  };
  const person = (tl, who, on, at) => tl.to(S.people, { [who]: on, duration: 0.6 }, at);
  const pose = (tl, who, p, at) => tl.set(S.pose, { [who]: p }, at);
  const caption = (tl, key, from, to) => tl.to(caps[key], { autoAlpha: 1, duration: 0.8 }, from).to(caps[key], { autoAlpha: 0, duration: 0.8 }, to - 0.8);
  const cam = (tl, to, at, dur = 2) => tl.to(S, { cam: to, duration: dur, ease: 'power1.inOut' }, at);
  const go = (tl, to, at, dur) => tl.to(S, { d: to, duration: dur, ease: 'power1.inOut' }, at);

  // open the bed: ropes undraw, tarp floats up, near side board drops away
  const explode = (tl, at) => tl.to(S, { ropes: 0, duration: 1.2 }, at).to(S, { tarp: 1, duration: 1.5, ease: 'power2.out' }, at + 1).to(S, { side: 1, duration: 1.2 }, at + 1.2);
  const assemble = (tl, at) => tl.to(S, { side: 0, duration: 1.2 }, at).to(S, { tarp: 0, duration: 1.2, ease: 'power2.in' }, at + 0.6).to(S, { ropes: 1, duration: 1.2 }, at + 1.8);
  const gate = (tl, at, open) => tl.to(S, { gate: open ? 1 : 0, duration: 1 }, at);

  const mm = gsap.matchMedia();
  mm.add({ phone: '(max-width: 700px) and (orientation: portrait)', wide: '(min-width: 701px), (orientation: landscape)' }, ({ conditions }) => {
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '.intro', start: 'top top', end: conditions.phone ? '+=600%' : '+=800%',
        pin: '.stage', scrub: 1,
        onUpdate: self => {
          const p = self.progress * 100;
          setClock(p);
          $$('.trip li[data-stop]').forEach(li => li.classList.toggle('done', p >= unloadAt[li.dataset.stop] + 2.5));
        },
      },
    });

    // 1 · lights down (0–6)
    tl.to([caps.hero, '.cue'], { autoAlpha: 0, duration: 1 }, 0)
      .to(S, { lamp: 0, duration: 0.4 }, 0.5)
      .to(S, { lines: 0.35, duration: 3 }, 1)
      .to(S, { stars: 1, moon: 1, duration: 2 }, 2)
      .to(S, { headlights: 1, duration: 0.3 }, 4);
    caption(tl, 'lights', 1, 6);

    // 2 · drive off, camera pulls back to the chase shot (6–14)
    cam(tl, 1, 6, 4); go(tl, 1600, 7, 7);
    caption(tl, 'depart', 6, 14);

    // 3 · Tangail, full exploded view (14–32)
    cam(tl, 2, 14);
    explode(tl, 15);
    person(tl, 'receiver', 1, 17); person(tl, 'operator', 1, 17.5);
    pose(tl, 'receiver', 1, 19); pose(tl, 'operator', 1, 20);
    person(tl, 'loader', 1, 20.5); pose(tl, 'loader', 1, 21.5);
    unload(tl, 'tangail', 22, true);
    pose(tl, 'loader', 2, 23);
    tl.to(S.people, { loader: 0, operator: 0, receiver: 0, duration: 0.6 }, 26);
    assemble(tl, 27);
    cam(tl, 1, 29.5);
    caption(tl, 'tangail', 14, 22); caption(tl, 'tangail2', 22, 32);

    // 4 · two roads become one near the Jamuna, toll booth, the crossing (32–46)
    cam(tl, 3, 32);
    go(tl, 2400, 32, 3.5);        // through the merge to the toll booth
    go(tl, 4000, 37.5, 8.5);      // the long crossing
    tl.to(S, { train: 1, duration: 9 }, 37);
    cam(tl, 1, 43);
    caption(tl, 'merge', 32, 37.5); caption(tl, 'bridge', 37.5, 46);

    // 5 · Sirajganj quick stop (~2%) and the Hatikumrul fork (46–54)
    go(tl, 4400, 46, 2.5);
    gate(tl, 48.5, true); unload(tl, 'sirajganj', 49, false); gate(tl, 50.3, false);
    cam(tl, 3, 50);
    go(tl, 4800, 51.5, 2.5);
    cam(tl, 1, 53);
    caption(tl, 'sirajganj', 46, 54);

    // 6 · Natore at first light (54–72)
    tl.to(S, { lines: 0.7, duration: 8 }, 54)
      .to(S, { glow: 1, duration: 6 }, 55)
      .to(S, { stars: 0, duration: 4 }, 57);
    go(tl, 5200, 54, 4);
    cam(tl, 2, 57);
    gate(tl, 59, true);
    person(tl, 'receiver', 1, 59.5); pose(tl, 'receiver', 1, 61);
    unload(tl, 'natore', 62, true);
    // the layer left inside gets a dashed frame: untouched
    tl.to(S.ghost, { rajshahi: 1, duration: 0.5 }, 65).to(S.ghost, { rajshahi: 0, duration: 0.5 }, 68.5);
    person(tl, 'receiver', 0, 68);
    gate(tl, 69.5, false);
    cam(tl, 1, 70);
    caption(tl, 'natore', 54, 72);

    // 7 · Rajshahi, full light, final unload (72–90)
    tl.to(S, { lines: 1, duration: 5 }, 72)
      .to(S, { glow: 0, duration: 5 }, 76)
      .to(S, { moon: 0, duration: 3 }, 72)
      .to(S, { sun: 1, duration: 8 }, 72)
      .to(S, { headlights: 0, duration: 0.5 }, 75);
    go(tl, 6400, 72, 5);
    cam(tl, 2, 76);
    explode(tl, 77);
    person(tl, 'loader', 1, 79); pose(tl, 'loader', 1, 80);
    unload(tl, 'rajshahi', 80.5, true);
    person(tl, 'loader', 0, 83.5);
    tl.to(S, { tarpFold: 1, duration: 1.5 }, 84);
    tl.to(S, { phone: 1, duration: 0.6 }, 85.5);
    caption(tl, 'rajshahi', 72, 90);

    // 8 · outro: camera rises straight up, the scene hands over to the route map (90–100)
    cam(tl, 4, 90, 4);
    tl.to(S, { fade: 1, duration: 2 }, 93.5)
      .to('#map', { opacity: 1, duration: 1 }, 94)
      .fromTo('#route', { drawSVG: '0%' }, { drawSVG: '100%', duration: 4 }, 94)
      .from('#map circle', { scale: 0, transformOrigin: '50% 50%', stagger: 0.3, duration: 0.5 }, 95);
    caption(tl, 'outro', 93, 101);
    tl.to({}, { duration: 0 }, 100); // make the timeline exactly 100 units long

    // self-check: unloads happen door side first, and each one waits for the one before it
    ORDER.forEach((s, i) => console.assert(i === 0 || unloadAt[s] > unloadAt[ORDER[i - 1]] + 1, `unload order broken at ${s}`));

    // dev aid: ?p=40 shows the frame at 40% with scrolling off (used for headless screenshots)
    const jump = new URLSearchParams(location.search).get('p');
    if (jump) { gsap.ticker.lagSmoothing(0); tl.scrollTrigger.kill(); tl.progress(jump / 100); setClock(+jump); }
    return () => tl.kill();
  });
})();
