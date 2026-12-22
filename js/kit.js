// Isolation valves and the test rig. Each floor has a cold, a hot and a drain valve below the shaft hatch.
// Supply lines: fill with water, bleed, watch the gauge, then add a little air; the air bubbling out of the leak is what the listening device hears.
// Drains get water only: the leak shows up as rising moisture.
const KIT = (() => {
  const B = BUILDING, T3 = THREE, FH = B.FH;
  // Gauge bands in bar. TRAINING VALUES chosen for this simulator: low air for locating only, never a strength test.
  const limits = { supply: { lo: .3, hi: .5 }, drain: { lo: .2, hi: .35 } };
  const names = { cold: 'البارد', hot: 'الحار', drain: 'الصرف' }, colors = { cold: '#1f6fd6', hot: '#cf3328', drain: '#8a5a1c' };
  const loss = { crack: 10, joint: 18, pin: 22, hair: 40 };   // seconds for a water-filled line to fall to about a third
  const valves = [0, 1, 2].flatMap(f => ['cold', 'hot', 'drain'].map((sys, i) => ({ id: f + sys, f, sys, mat: sys === 'drain' ? 'pvc' : f === 1 ? 'copper' : 'ppr', p: [6.2 + i * .3, f * FH + .8, 1.17], label: `${names[sys]}، ${B.floors[f].name}` })));
  const zone = pipe => pipe.f + pipe.sys, mat = (c, s = 60) => new T3.MeshPhongMaterial({ color: new T3.Color(c).convertSRGBToLinear(), shininess: s });
  const mesh = (g, geo, m, x, y, z, rx = 0, rz = 0) => { const o = new T3.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); g.add(o); return o; };
  const brass = mat('#c9a24a', 90), steel = mat('#c3ccd1', 90), dark = mat('#1f2a33');
  const plate = (t, c) => { const k = document.createElement('canvas'); k.width = 128; k.height = 56; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 128, 56); g.fillStyle = '#fff'; g.font = '700 34px "IBM Plex Sans Arabic",Tahoma,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, 30); const x = new T3.CanvasTexture(k); x.encoding = T3.sRGBEncoding; return new T3.MeshBasicMaterial({ map: x }); };
  for (const v of valves) { const g = new T3.Group(); g.position.set(...v.p); WORLD.scene.add(g);
    mesh(g, new T3.CylinderGeometry(.022, .022, .2, 16), brass, 0, 0, 0); mesh(g, new T3.SphereGeometry(.036, 18, 14), brass, 0, 0, 0); mesh(g, new T3.CylinderGeometry(.014, .014, .1, 12), brass, 0, 0, .04, Math.PI / 2); mesh(g, new T3.CylinderGeometry(.018, .018, .03, 6), steel, 0, 0, .1, Math.PI / 2);
    for (const s of [-1, 1]) mesh(g, new T3.CylinderGeometry(.03, .03, .022, 6), brass, 0, s * .09, 0);
    v.lever = new T3.Group(); v.lever.position.set(0, .03, .045); g.add(v.lever); mesh(v.lever, new T3.BoxGeometry(.024, .13, .012), mat(colors[v.sys]), 0, .05, 0);
    const l = new T3.Mesh(new T3.PlaneGeometry(.17, .075), plate(names[v.sys].slice(2), colors[v.sys])); l.position.set(0, .2, -.06); g.add(l); }

  // The pump itself: a small box with a dial, standing on the floor and hosed to the valve in use
  const unit = new T3.Group(); unit.visible = false; WORLD.scene.add(unit); let hose = null;
  mesh(unit, new T3.BoxGeometry(.34, .2, .22), mat('#0079ad'), 0, .13, 0); mesh(unit, new T3.CylinderGeometry(.075, .075, .3, 20), dark, 0, .28, -.03, 0, Math.PI / 2); mesh(unit, new T3.CylinderGeometry(.062, .062, .03, 26), steel, .05, .15, .12, Math.PI / 2); mesh(unit, new T3.CylinderGeometry(.052, .052, .032, 26), mat('#ffffff'), .05, .15, .122, Math.PI / 2); mesh(unit, new T3.CylinderGeometry(.012, .012, .12, 10), steel, -.12, .28, .02);
  const needle = mesh(unit, new T3.BoxGeometry(.006, .045, .004), mat('#cf3328'), .05, .165, .141);

  // stage: 'water' (fill, bleed, watch the gauge) then 'air' or 'gas' (supply lines only; tracer gas goes into a drained pipe).
  // swapped: air fed from the far end, which silences air passing through standing water but not a real leak. fill 0-1. trapped: air left in the water, which hides a pressure drop.
  // open: regulated air feed on. reach: how far the air has travelled towards the leak. test: the timed gauge watch.
  const blank = () => ({ p: 0, set: 0, fill: 0, trapped: true, stage: 'water', open: false, swapped: false, reach: 0, testT: 0, p0: 0, result: null, pumping: false });
  const st = { v: null, reliefs: 0, ...blank() }, HOLD = 10, RELIEF = .7, MAX = 1;
  const lim = () => st.v && limits[st.v.sys === 'drain' ? 'drain' : 'supply'], retest = () => { st.testT = 0; st.result = null; };
  function attach(v) { Object.assign(st, blank(), { v, trapped: v.sys !== 'drain' }); v.lever.rotation.z = -Math.PI / 2; const y = v.f * FH, end = new T3.Vector3(v.p[0], v.p[1], v.p[2] + .11); unit.position.set(6.5, y, 1.42); unit.visible = true;
    const a = new T3.Vector3(6.38, y + .34, 1.44); hose = new T3.Mesh(new T3.TubeGeometry(new T3.CatmullRomCurve3([a, new T3.Vector3(a.x, y + .55, 1.5), new T3.Vector3(v.p[0], y + .72, 1.42), end]), 32, .011, 8), dark); WORLD.scene.add(hose); }
  function detach() { if (!st.v) return; st.v.lever.rotation.z = 0; Object.assign(st, blank(), { v: null }); unit.visible = false; WORLD.scene.remove(hose); hose.geometry.dispose(); hose = null; }
  const empty = () => { if (st.v) Object.assign(st, blank(), { trapped: st.v.sys !== 'drain' }); };
  const bleed = () => { if (st.stage !== 'water' || st.fill < 1 || !st.trapped) return false; st.trapped = false; st.p *= .5; retest(); return true; };
  const inject = () => { if (st.stage !== 'water' || st.fill < 1 || st.v.sys === 'drain') return false; Object.assign(st, { stage: 'air', open: true, set: st.p, reach: 0 }); retest(); return true; };
  const gas = () => { if (!st.v || st.stage !== 'water' || st.v.sys === 'drain') return false; Object.assign(st, blank(), { stage: 'gas', open: true, trapped: false }); return true; };
  const swap = () => { if (st.stage !== 'air') return false; st.swapped = !st.swapped; st.reach = Math.min(st.reach, .5); return true; };
  const toggle = () => { if (st.stage !== 'water') st.open = !st.open; return st.open; };
  // Advances the line and returns what just happened: 'relief', 'reach', 'leak' or 'hold'.
  function tick(dt, leaks) { if (!st.v) return null; const L = lim(), mine = leaks.filter(q => zone(q.pipe) === st.v.id); let ev = null;
    if (st.stage === 'water') {
      if (st.pumping) { retest(); if (st.fill < 1) st.fill = Math.min(1, st.fill + dt / 2.5); else st.p += dt * .13; }
      else { for (const q of mine) st.p -= st.p * dt / (loss[q.type] * (st.trapped ? 60 : 1));
        if (st.fill === 1 && !st.result) { if (!st.testT && st.p >= L.lo) st.p0 = st.p; if (st.p >= L.lo || st.testT) { st.testT += dt; if (st.p < L.lo * .98 || st.testT >= HOLD) ev = st.result = st.p / st.p0 < .97 ? 'leak' : 'hold'; } } }
    } else {
      if (st.pumping) { st.open = true; st.p += dt * .13; st.set = st.p; }
      if (st.open && st.p > .15 && st.reach < 1) { st.reach = Math.min(1, st.reach + dt / 5); if (st.reach === 1 && mine.length) { st.p *= .45; ev = 'reach'; } }
      if (mine.length && st.reach === 1 && !st.open) st.p -= st.p * dt / 1.6;
      else if (st.open && st.p < st.set) st.p = Math.min(st.set, st.p + dt * .07);
    }
    if (st.p > RELIEF) { st.p = st.set = L.lo; st.pumping = false; st.reliefs++; retest(); ev = 'relief'; }
    st.p = Math.max(0, st.p); needle.rotation.z = 2.3 - 4.6 * Math.min(1, st.p / MAX); return ev; }
  // Bubbling, 0-1. Only air reaching the leak in its own supply line makes any.
  const drive = pipe => !st.v || zone(pipe) !== st.v.id || st.stage !== 'air' || st.reach < 1 || st.p < .06 ? 0 : Math.min(1, Math.sqrt((st.p - .05) / .25));
  const gasOut = pipe => !!st.v && zone(pipe) === st.v.id && st.stage === 'gas' && st.reach === 1 && st.p > .06;
  // Water coming out of a leak, 0-1. This is what wets the surface when a drain is filled.
  const flow = pipe => !st.v || zone(pipe) !== st.v.id || st.stage !== 'water' || st.p < .04 ? 0 : Math.min(1, st.p / .25);
  const state = () => { const L = lim(); return st.p > L.hi ? 'high' : st.p >= L.lo ? 'ok' : 'low'; };
  const show = () => (Math.floor(st.p * 100 + 1e-6) / 100).toFixed(2);
  function dial(c) { const g = c.getContext('2d'), w = c.width, h = c.height, x = w / 2, y = h * .5, R = h * .46, a0 = Math.PI * .75, span = Math.PI * 1.5, L = lim(), at = v => a0 + span * Math.min(1, v / MAX); g.clearRect(0, 0, w, h);
    g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = '#f7fafc'; g.fill(); g.lineWidth = R * .07; g.strokeStyle = '#8fa3b2'; g.stroke(); const arc = (a, b, col) => { g.beginPath(); g.arc(x, y, R * .84, at(a), at(b)); g.lineWidth = R * .1; g.strokeStyle = col; g.stroke(); };
    arc(0, L.lo, '#c5d3dd'); arc(L.lo, L.hi, '#1f9d55'); arc(L.hi, RELIEF, '#f2a413'); arc(RELIEF, MAX, '#d92b2b'); g.strokeStyle = g.fillStyle = '#12304f'; g.font = `600 ${Math.round(R * .15)}px "IBM Plex Sans Arabic",Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr';
    for (let i = 0; i <= 50; i++) { const a = at(i / 50), big = i % 5 === 0; g.beginPath(); g.moveTo(x + Math.cos(a) * R * .78, y + Math.sin(a) * R * .78); g.lineTo(x + Math.cos(a) * R * (big ? .67 : .73), y + Math.sin(a) * R * (big ? .67 : .73)); g.lineWidth = big ? 3 : 1.2; g.stroke(); if (i % 10 === 0) g.fillText(String(i / 50), x + Math.cos(a) * R * .52, y + Math.sin(a) * R * .52); } g.fillText('bar', x, y + R * .55);
    const a = at(st.p); g.beginPath(); g.moveTo(x - Math.cos(a) * R * .15, y - Math.sin(a) * R * .15); g.lineTo(x + Math.cos(a) * R * .76, y + Math.sin(a) * R * .76); g.lineWidth = R * .04; g.lineCap = 'round'; g.strokeStyle = '#d92b2b'; g.stroke(); g.beginPath(); g.arc(x, y, R * .08, 0, 7); g.fillStyle = '#12304f'; g.fill(); }
  return { valves, limits, HOLD, st, attach, detach, empty, bleed, inject, gas, swap, toggle, tick, drive, gasOut, flow, state, show, dial, lim, zone, reset() { detach(); st.reliefs = 0; } };
})();
