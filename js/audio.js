// All sound is synthesised. Each leak type is a different loop, coloured by its pipe material.
// Leaks are air bubbling out of a water-filled pipe and reach only the listening device bus. The ear bus carries footsteps, doors and the sound library.
const AUDIO = (() => {
  let ctx = null, master, ear, dev, hp, lp, analyser, cache = {}, volume = .8, muted = false;
  const rnd = () => Math.random() * 2 - 1;
  const N = s => Math.floor(ctx.sampleRate * s);
  // Make a loop seamless by cross-fading its tail into its head.
  const loop = (d, fade = .15) => { const n = N(fade), L = d.length - n; for (let i = 0; i < n; i++) { const t = i / n; d[i] = d[i] * Math.sqrt(t) + d[L + i] * Math.sqrt(1 - t); } return d.subarray(0, L); };
  const norm = (d, peak) => { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= peak / (m || 1); return d; };
  const plink = (d, at, f, amp, len) => { const n = N(len), s = N(at); let ph = 0; for (let i = 0; i < n && s + i < d.length; i++) { const t = i / n; ph += 2 * Math.PI * f * (1 + .55 * t) / ctx.sampleRate; d[s + i] += Math.sin(ph) * amp * Math.exp(-6 * t) * Math.min(1, i / 40); } };
  // One bubble is a short sine that rises as it decays; small bubbles ring higher. Each leak type is a different pattern of them.
  const R = (a, b) => a + Math.random() * (b - a), hiss = (d, amp) => { let a = 0; for (let i = 0; i < d.length; i++) { const x = rnd(); a += .35 * (x - a); d[i] += (x - a) * amp; } };
  const make = {
    // small hole: a fast, even string of small bubbles over a thread of hiss
    pin(d) { for (let t = 0; t < 7.1; t += R(.022, .05)) plink(d, t, R(1000, 2100), R(.4, 1), R(.025, .045)); hiss(d, .05); return norm(d, .8); },
    // broken pipe: big bubbles crowding each other, a deep gurgle
    crack(d) { for (let t = 0; t < 7.1; t += R(.008, .03)) plink(d, t, R(190, 780), R(.4, 1), R(.05, .13)); let a = 0; for (let i = 0; i < d.length; i++) { a += .05 * (rnd() - a); d[i] += a * 1.4; } return norm(d, .95); },
    // loose joint: the seal lifts, lets a burst out, then closes
    joint(d) { for (let t = .1; t < 6.9;) { const n = Math.round(R(5, 11)); for (let k = 0; k < n; k++) { plink(d, t, R(450, 1100), R(.5, 1), R(.04, .08)); t += R(.02, .06); } t += R(.35, .85); } return norm(d, .9); },
    // not a leak: air rolling slowly through water standing in the pipe, an even low glug
    slug(d) { for (let t = .1; t < 6.8; t += .62 + R(-.03, .03)) { plink(d, t, R(150, 210), 1, .2); plink(d, t + .11, R(230, 300), .6, .13); } return norm(d, .9); },
    // hairline crack: single tiny bubbles, far apart
    hair(d) { for (let t = .1; t < 7; t += R(.16, .5)) plink(d, t, R(1600, 2800), R(.5, 1), R(.02, .04)); hiss(d, .012); return norm(d, .7); },
  };
  const buffer = type => cache[type] ??= (() => { const raw = new Float32Array(N(7.15)), d = loop(make[type](raw)), b = ctx.createBuffer(1, d.length, ctx.sampleRate); b.copyToChannel(d, 0); return b; })();
  const set = (p, v, tc = .07) => p.setTargetAtTime(v, ctx.currentTime, tc);

  function init() {
    if (ctx) return ctx.resume();
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); ear = ctx.createGain(); dev = ctx.createGain(); hp = ctx.createBiquadFilter(); lp = ctx.createBiquadFilter(); analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 10;
    hp.type = 'highpass'; hp.frequency.value = 100; lp.type = 'lowpass'; lp.frequency.value = 8000; dev.gain.value = 1.5;
    dev.connect(hp); hp.connect(lp); lp.connect(master); ear.connect(master); master.connect(lim); lim.connect(analyser); analyser.connect(ctx.destination); master.gain.value = volume;
    return ctx.resume();
  }
  // peak: the pipe material's resonance in Hz. Returns a handle whose two levels are set every frame.
  function source(type, peak) {
    const s = ctx.createBufferSource(), eq = ctx.createBiquadFilter(), e = ctx.createGain(), d = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    s.buffer = buffer(type); s.loop = true; eq.type = 'peaking'; eq.frequency.value = peak; eq.Q.value = .8; eq.gain.value = 4; e.gain.value = d.gain.value = 0;
    s.connect(eq); eq.connect(d); d.connect(dev); eq.connect(e); if (pan) { e.connect(pan); pan.connect(ear); } else e.connect(ear); s.start(0, Math.random() * 2);
    return { levels(a, b, p = 0) { set(e.gain, a); set(d.gain, b); if (pan) set(pan.pan, Math.max(-.85, Math.min(.85, p))); }, stop(t = .1) { set(e.gain, 0, t); set(d.gain, 0, t); setTimeout(() => { s.stop(); s.disconnect(); e.disconnect(); d.disconnect(); }, t * 6000); } };
  }
  function shot(fn, len, gain) { if (!ctx) return; const b = ctx.createBuffer(1, N(len), ctx.sampleRate), d = b.getChannelData(0); fn(d); const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = gain; s.connect(g); g.connect(ear); s.start(); }
  const fx = {
    step: () => shot(d => { let a = 0; for (let i = 0; i < d.length; i++) { a += .09 * (rnd() - a); d[i] = a * Math.exp(-i / d.length * 7); } }, .12, .35),
    door: () => shot(d => { let a = 0; for (let i = 0; i < d.length; i++) { const t = i / d.length; a += .03 * (rnd() - a); d[i] = a * 1.2 * Math.sin(Math.PI * t) + (t > .86 ? rnd() * .3 * (1 - t) * 6 : 0); } }, .45, .5),
    smash: () => shot(d => { let a = 0; for (let i = 0; i < d.length; i++) { a += .3 * (rnd() - a); d[i] = a * Math.exp(-i / d.length * 6); } for (let k = 0; k < 14; k++) plink(d, Math.random() * .4, 900 + Math.random() * 2600, .25, .05); }, .6, .6),
    chug: () => shot(d => { let a = 0; for (let i = 0; i < d.length; i++) { a += .12 * (rnd() - a); d[i] = a * Math.sin(Math.PI * i / d.length) + .25 * Math.sin(i / ctx.sampleRate * 2 * Math.PI * 95) * Math.exp(-i / d.length * 5); } }, .15, .45),
    vent: () => shot(d => { let a = 0; for (let i = 0; i < d.length; i++) { const x = rnd(); a += .3 * (x - a); d[i] = (x - a) * .5 * Math.exp(-i / d.length * 4); } }, 1.1, .35),
    fix: () => shot(d => { for (let k = 0; k < 5; k++) { plink(d, k * .13, 420 + k * 30, .5, .07); plink(d, k * .13, 1300, .2, .03); } plink(d, .75, 660, .4, .3); plink(d, .9, 880, .4, .4); }, 1.4, .5),
  };
  const buf = new Uint8Array(1024);
  return { init, source, fx, get on() { return !!ctx; },
    filters(a, b) { if (ctx) { set(hp.frequency, a); set(lp.frequency, b); } },
    earLevel(v) { if (ctx) set(ear.gain, v); },
    volume(v) { volume = v; if (ctx) set(master.gain, muted ? 0 : v); }, mute(v) { muted = v; if (ctx) set(master.gain, v ? 0 : volume); return v; },
    hide(h) { if (ctx) h ? ctx.suspend() : ctx.resume(); },
    wave() { if (!ctx) return null; analyser.getByteTimeDomainData(buf); return buf; },
    rms() { if (!ctx) return 0; const f = new Float32Array(1024); analyser.getFloatTimeDomainData(f); return Math.sqrt(f.reduce((s, v) => s + v * v, 0) / f.length); } };
})();
