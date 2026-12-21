// Night-drive sound: mostly a quiet night. The truck is a soft hum far underneath: its clatter is filtered out,
// it hardly changes pitch, and it sinks when nobody scrolls.
const LOOP = [10.8, 20.8]; // the steady idle inside truck.m4a; everything before it is the ignition
const LEVEL = .5;
export function createSound() {
  let ac, master, buf, engine, landedWas = 0, tone, engineG, road, night, river, pass, ready = false, on = false;
  const noise = (sec, fn) => { const b = ac.createBuffer(2, ac.sampleRate * sec, ac.sampleRate); for (let c = 0; c < 2; c++) fn(b.getChannelData(c), c); return b; };
  const loop = (buf, ...chain) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; chain.reduce((a, n) => (a.connect(n), n), s); s.start(); return s; };
  const filter = (type, f, q = .7) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
  const gain = v => { const n = ac.createGain(); n.gain.value = v; return n; };

  async function build() {
    ac = new AudioContext(); master = gain(0); const lim = ac.createDynamicsCompressor(); master.connect(lim).connect(ac.destination);
    const hiss = noise(6, d => { let v = 0; for (let i = 0; i < d.length; i++) { v = v * .98 + (Math.random() * 2 - 1) * .2; d[i] = v; } for (let i = 0; i < 4000; i++) { const t = i / 4000; d[i] = d[i] * t + d[d.length - 4000 + i] * (1 - t); } });
    // crickets: short trills of a high tone, each insect with its own pitch, rhythm and side
    const bugs = noise(12, (d, c) => { for (let k = 0; k < 6; k++) { const f = 3900 + k * 260, every = .62 + k * .11, side = (c ? k % 3 : 2 - k % 3) / 2 * .8 + .2, vol = .16 / (1 + k * .5); const n = Math.floor(12 / every);
      for (let j = 0; j < n; j++) for (let q = 0; q < 3 + k % 2; q++) { const at = Math.floor((j * 12 / n + q * .034 + .004 * Math.sin(j * 7 + k)) * ac.sampleRate), len = Math.floor(.022 * ac.sampleRate); for (let i = 0; i < len; i++) { const x = at + i; if (x >= 0 && x < d.length) d[x] += Math.sin(i / ac.sampleRate * f * 6.2832) * Math.sin(i / len * Math.PI) * vol * side; } } } });
    night = gain(0); night.connect(master); loop(bugs, gain(.34), night); loop(hiss, filter('lowpass', 420), gain(.16), night);
    river = gain(0); river.connect(master); loop(hiss, filter('bandpass', 620, .5), gain(.6), river);
    pass = gain(0); pass.connect(master); loop(hiss, filter('lowpass', 900), gain(1.1), pass);
    tone = filter('lowpass', 300, .5); engineG = gain(0); tone.connect(filter('lowpass', 420, .5)).connect(engineG).connect(master); // two in a row: steep enough to remove the knocking
    road = gain(0); road.connect(master); loop(hiss, filter('lowpass', 260, .5), gain(.5), road); // tyres on tarmac
    buf = await ac.decodeAudioData(await (await fetch('sound/truck.m4a')).arrayBuffer()); ready = true;
  }
  const ignition = past => { engine = ac.createBufferSource(); engine.buffer = buf; engine.loop = true; [engine.loopStart, engine.loopEnd] = LOOP; engine.connect(tone); engine.playbackRate.value = .8; engine.start(0, past ? LOOP[0] : 0); };
  const thud = () => { const o = ac.createOscillator(), g = gain(0), n = ac.currentTime; o.frequency.setValueAtTime(105, n); o.frequency.exponentialRampToValueAtTime(48, n + .11); g.gain.setValueAtTime(.025, n); g.gain.exponentialRampToValueAtTime(.001, n + .16); o.connect(g).connect(master); o.start(n); o.stop(n + .18); };
  const to = (param, v, t = .25) => param.setTargetAtTime(v, ac.currentTime, t);
  return {
    get on() { return on; },
    async toggle(v = !on) { on = v; if (on && !ac) { try { await build(); } catch (e) { console.warn('sound off:', e); on = false; return; } } if (!ac) return; if (on) await ac.resume(); to(master.gain, on ? LEVEL : 0, .4); },
    hush(h) { if (ac) h || !on ? ac.suspend() : ac.resume(); },
    // run: engine on, landed: goods put down so far, away: page scrolled past the scene, s: speed 0..1, far: camera 0 near .. 1 sky, water 0..1, passing 0..1, end 0..1
    update({ run, landed, s, far, water, passing, end, away }) {
      if (!ready || !on) { landedWas = landed; return; }
      if (run && !engine) ignition(s > .1); else if (!run && engine) { engine.stop(ac.currentTime + .5); engine = null; }
      if (landed !== landedWas) { if (Math.abs(landed - landedWas) < 6) thud(); landedWas = landed; } // goods set down
      const here = (1 - .6 * end) * (1 - away) * (run ? 1 : 0);
      if (engine) to(engine.playbackRate, .8 + .08 * s, 1.5); to(tone.frequency, 300 - 110 * far, .8);
      to(engineG.gain, (.07 + .05 * s) * (1 - .5 * far) * here, 1.2); to(road.gain, .09 * s * here, .9);
      to(night.gain, .2 + .06 * far * (1 - water * .7) - .12 * away); to(river.gain, .07 * water, 1); to(pass.gain, .04 * passing, .3);
    },
  };
}
