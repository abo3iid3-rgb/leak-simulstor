// Turns building.js into geometry. Everything opaque, so pipes are hidden by the real tile, ceiling or wall in front of them.
// solids: boxes the aim ray can hit (id = something that can be opened). blocks: boxes the player cannot walk through.
const WORLD = (() => {
  const B = BUILDING, FH = B.FH, T3 = THREE, H = .1;
  const scene = new T3.Scene(); scene.background = new T3.Color('#bcd9ea');
  const opened = new Set(), floorsG = [0, 1, 2].map(() => ({ group: new T3.Group(), solids: [], blocks: [] })), doors = [];
  floorsG.forEach(f => scene.add(f.group));

  // ---- textures, one repeat per metre unless noted
  const tex = (draw, rep = 1, size = 256) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.repeat.set(1 / rep, 1 / rep); t.encoding = T3.sRGBEncoding; t.anisotropy = 8; return t; };
  const speck = (g, s, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2); } };
  const tiles = (base, grout, n, vary = 5, w = 2) => (g, s) => { const k = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = base; g.fillRect(i * k, j * k, k, k); g.fillStyle = `rgba(${Math.random() < .5 ? '0,20,40' : '255,255,255'},${Math.random() * vary / 100})`; g.fillRect(i * k, j * k, k, k); } speck(g, s, 500, .035); g.strokeStyle = grout; g.lineWidth = w; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * k, 0); g.lineTo(i * k, s); g.moveTo(0, i * k); g.lineTo(s, i * k); g.stroke(); } };
  const plain = (base, n = 1500, a = .05) => (g, s) => { g.fillStyle = base; g.fillRect(0, 0, s, s); speck(g, s, n, a); };
  const lam = (map, o = {}) => new T3.MeshPhongMaterial({ map, shininess: 6, specular: 0x111111, ...o });
  const M = {
    wetFloor: lam(tex(tiles('#a9bfca', '#7f959f', 3)), { shininess: 60, specular: 0x444444 }), dryFloor: lam(tex(tiles('#cbb998', '#9d8c70', 1, 5), .8), { shininess: 70, specular: 0x3a3a3a }),
    wetWall: lam(tex(tiles('#f1f5f5', '#c3d0d3', 4, 3)), { shininess: 50, specular: 0x333333 }), dryWall: lam(tex(plain('#efe8db'))), ext: lam(tex(plain('#ddcfb4', 4000, .09))),
    ceil: lam(tex(tiles('#f6f6f3', '#c9cbc8', 1, 2, 3), .5)), slab: lam(tex(plain('#9b9a95', 5000, .12))), core: lam(tex(tiles('#a7654a', '#c0aa98', 4, 10, 5))), pave: lam(tex(tiles('#b9b2a3', '#958e80', 2, 8), 1)),
    plant: lam(tex(plain('#8f979b', 4000, .1))), stair: lam(tex(plain('#cfc6b6', 2500, .07)), { shininess: 40 }), trim: lam(tex(plain('#8d7a62'))), frame: lam(tex(plain('#5d4531'))),
    prop: new T3.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: 0x2c2c2c }), glass: new T3.MeshPhongMaterial({ color: '#9cc7dc', transparent: true, opacity: .28, shininess: 100, depthWrite: false }) };
  const finish = (f, c) => c === '.' ? 'ext' : c === 'K' ? 'dryWall' : ({ wet: 'wetWall', dry: 'dryWall', stair: 'dryWall', plant: 'plant', terrace: 'ext', shaft: 'slab' })[B.floors[f].rooms[c][1]];
  const FL = { wet: 'wetFloor', dry: 'dryFloor', plant: 'plant', terrace: 'pave', shaft: 'slab', stair: 'dryFloor' };

  // ---- a tiny mesh batcher
  const batch = () => { const m = {}; const get = k => m[k] ??= { p: [], n: [], u: [], c: [] };
    const quad = (k, a, b, c, d, n) => { const o = get(k); for (const v of [a, b, c, a, c, d]) { o.p.push(...v); o.n.push(...n); o.u.push(...(n[1] ? [v[0], v[2]] : n[0] ? [v[2], v[1]] : [v[0], v[1]])); o.c.push(1, 1, 1); } };
    const box = (k, a, b) => { const [x, y, z] = a, [X, Y, Z] = b, K = typeof k === 'string' ? () => k : k; let q;
      if (q = K('+x')) quad(q, [X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], [1, 0, 0]); if (q = K('-x')) quad(q, [x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], [-1, 0, 0]);
      if (q = K('+y')) quad(q, [x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], [0, 1, 0]); if (q = K('-y')) quad(q, [x, y, z], [X, y, z], [X, y, Z], [x, y, Z], [0, -1, 0]);
      if (q = K('+z')) quad(q, [x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], [0, 0, 1]); if (q = K('-z')) quad(q, [X, y, z], [x, y, z], [x, Y, z], [X, Y, z], [0, 0, -1]); };
    const geo = (g, color, mat, k = 'prop') => { g = g.index ? g.toNonIndexed() : g; if (mat) g.applyMatrix4(mat); const o = get(k), c = new T3.Color(color).convertSRGBToLinear(), P = g.attributes.position.array; for (let i = 0; i < P.length; i++) { o.p.push(P[i]); o.n.push(g.attributes.normal.array[i]); } for (let i = 0; i < P.length / 3; i++) { o.u.push(0, 0); o.c.push(c.r, c.g, c.b); } };
    const flush = group => { for (const k in m) { const g = new T3.BufferGeometry(), o = m[k]; g.setAttribute('position', new T3.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new T3.Float32BufferAttribute(o.c, 3)); const me = new T3.Mesh(g, M[k]); if (k === 'glass') me.renderOrder = 2; group.add(me); } };
    return { box, geo, flush }; };

  const gone = (f, axis, line, at) => { const q = B.openings.find(o => o.f === f && o.axis === axis && o.line === line && at >= o.at && at < o.at + o.w); return q && q.head >= 3.5; };
  const wallSet = new Set(B.walls.filter(w => !gone(w.f, w.axis, w.line, w.at)).map(w => [w.f, w.axis, w.line, w.at].join()));
  const has = (...k) => wallSet.has(k.join());

  function buildFloor(f) {
    const F = floorsG[f], g = F.group, y0 = f * FH, fl = B.floors[f], b = batch(); while (g.children.length) { const c = g.children.pop(); c.geometry && c.geometry.dispose(); } g.children.length = 0; F.solids = []; F.blocks = [];
    const solid = (a, c, id, kind) => F.solids.push({ a, b: c, id, kind }), block = (a, c) => F.blocks.push({ a, b: c });
    const both = (k, a, c, id, kind) => { b.box(k, a, c); solid(a, c, id, kind); };
    // floors, slabs, ceilings
    for (let z = 0; z < B.D; z++) for (let x = 0; x < B.W; x++) { const c = B.cell(f, x, z), kind = fl.rooms[c][1], id = `F:${f}:${x}:${z}`;
      if (kind !== 'stair' || !f) { if (!opened.has(id) && kind !== 'shaft') both(FL[kind], [x, y0 - H, z], [x + 1, y0, z + 1], id, 'floor'); if (kind !== 'shaft') both('slab', [x, y0 - .3, z], [x + 1, y0 - H, z + 1]); }
      if (!['stair', 'plant', 'terrace', 'shaft'].includes(kind)) { const cid = `C:${f}:${x}:${z}`; if (!opened.has(cid)) both('ceil', [x, y0 + 2.68, z], [x + 1, y0 + 2.7, z + 1], cid, 'ceil'); if ((x + z * 3) % 4 === 1 && !opened.has(cid)) b.geo(new T3.CylinderGeometry(.09, .09, .012, 20), '#ffffff', new T3.Matrix4().makeTranslation(x + .5, y0 + 2.676, z + .5), 'lamp'); }
      if (f === 2 && kind !== 'terrace') both('slab', [x, y0 + 3.3, z], [x + 1, y0 + 3.5, z + 1]); }
    // walls: two skins with a real cavity between them, split into panels that open one by one
    B.walls.filter(w => w.f === f).forEach(w => { const X = w.axis === 'x', L = w.line, s = w.at, P = (n, y, t) => X ? [L + n, y0 + y, s + t] : [s + t, y0 + y, L + n], mk = (n1, h1, t1, n2, h2, t2) => [P(n1, h1, t1), P(n2, h2, t2)];
      if (w.low) { const [a, c] = mk(-.08, 0, -.08, .08, 1.1, 1.08); both('ext', a, c); block(a, c); const t = mk(-.12, 1.1, -.08, .12, 1.15, 1.08); b.box('slab', ...t); return; }
      const op = B.openAt(f, w.axis, L, s + .5); if (op && op.head >= 3.5) return;
      const ca = X ? B.cell(f, L - 1, s) : B.cell(f, s, L - 1), cb = X ? B.cell(f, L, s) : B.cell(f, s, L);
      const post = k => { const t = X ? [L, k] : [k, L], n = [has(f, 'z', t[1], t[0]), has(f, 'z', t[1], t[0] - 1), has(f, 'x', t[0], t[1]), has(f, 'x', t[0], t[1] - 1)]; return !((n[0] && n[1] && !n[2] && !n[3]) || (n[2] && n[3] && !n[0] && !n[1])); };
      const t0 = post(s) ? H : 0, t1 = 1 - (post(s + 1) ? H : 0), rows = op ? [...(op.sill ? [[0, op.sill, 0]] : []), [op.head, FH - .02, 2]] : [[0, 1.1, 0], [1.1, 2.2, 1], [2.2, FH - .02, 2]];
      for (const [h1, h2, r] of rows) { for (const side of [-1, 1]) { const c = side < 0 ? ca : cb, id = `W:${f}:${w.axis}:${L}:${s}:${r}:${side}`, [a, e] = side < 0 ? mk(-H, h1, t0, -.07, h2, t1) : mk(.07, h1, t0, H, h2, t1); if (opened.has(id) || (c === 'S' && opened.has(id.replace(/:-?1$/, ':' + -side)))) continue;
            if (r === 1 && c !== 'S' && (side < 0 ? cb : ca) === 'S' && !X && side > 0) { b.geo(new T3.BoxGeometry(.8, .95, .012), '#c3ccd1', new T3.Matrix4().makeTranslation(s + .5, y0 + 1.65, L + H + .006)); b.geo(new T3.BoxGeometry(.03, .1, .02), '#2e3a42', new T3.Matrix4().makeTranslation(s + .82, y0 + 1.65, L + H + .02)); }
            const out = (side > 0 ? '+' : '-') + (X ? 'x' : 'z'), fin = finish(f, c); b.box(d => d === out ? fin : 'core', a, e); solid(a, e, id, c === '.' || c === 'Y' ? 'ext' : 'wall');
            if (h1 === 0 && fin === 'dryWall') { const [q, v] = side < 0 ? mk(-.112, 0, t0, -H, .09, t1) : mk(H, 0, t0, .112, .09, t1); b.box('trim', q, v); } }
        const [a, e] = mk(-H, h1, 0, H, h2, 1); if (h1 < 1.7) block(a, e); }
      if (op) { const dk = op.kind === 'door' ? 'frame' : op.kind === 'window' ? 'trim' : 'dryWall', first = s === op.at, last = s === op.at + op.w - 1, j = .05, d = H + .012;
        if (first) both(dk, ...mk(-d, op.sill, 0, d, op.head, j)); if (last) both(dk, ...mk(-d, op.sill, 1 - j, d, op.head, 1)); both(dk, ...mk(-d, op.head - j, 0, d, op.head + .001, 1)); if (op.sill) both(dk, ...mk(-d - .02, op.sill - .001, 0, d + .02, op.sill + .04, 1));
        if (op.kind === 'window') { const [a, e] = mk(-.008, op.sill, 0, .008, op.head, 1); both('glass', a, e, null, 'glass'); block(a, e); b.box('frame', ...mk(-.02, op.sill, .485, .02, op.head, .515)); } }
    });
    for (let z = 0; z <= B.D; z++) for (let x = 0; x <= B.W; x++) { const n = [has(f, 'z', z, x), has(f, 'z', z, x - 1), has(f, 'x', x, z), has(f, 'x', x, z - 1)], k = n.filter(Boolean).length; if (!k || (n[0] && n[1] && k === 2) || (n[2] && n[3] && k === 2)) continue;
      const onlyLow = !B.walls.some(w => w.f === f && !w.low && (w.axis === 'z' ? w.line === z && (w.at === x || w.at === x - 1) : w.line === x && (w.at === z || w.at === z - 1))); if (onlyLow) continue;
      const at = (dx, dz) => finish(f, B.cell(f, Math.floor(x + dx), Math.floor(z + dz))), side = { '+x': at(.5, n[2] ? .5 : -.5), '-x': at(-.5, n[2] ? .5 : -.5), '+z': at(n[0] ? .5 : -.5, .5), '-z': at(n[0] ? .5 : -.5, -.5), '+y': 'slab', '-y': 'slab' };
      const a = [x - H, y0, z - H], c = [x + H, y0 + FH - .02, z + H]; b.box(d => side[d], a, c); solid(a, c, null, 'post'); block(a, c); }
    if (f === 0) { const y = -.12; for (const [x, z, X, Z] of [[-8, -8, 22, 0], [-8, 10, 22, 22], [-8, 0, 0, 10], [14, 0, 22, 10]]) both('pave', [x, y, z], [X, 0, Z]);
      const p = B.plot; for (const [x, z, X, Z] of [[p.x0, p.z0, p.x1, p.z0 + .15], [p.x0, p.z1 - .15, p.x1, p.z1], [p.x0, p.z0, p.x0 + .15, p.z1], [p.x1 - .15, p.z0, p.x1, p.z1]]) { both('ext', [x, 0, z], [X, 2.4, Z]); block([x, 0, z], [X, 2.4, Z]); } }
    stairs(b, f, solid, block); props(b, f, solid, block); b.flush(g);
  }

  function stairs(b, f, solid) { if (f > 1) { const y = 2 * FH; for (let i = 0; i <= 5; i++) b.geo(new T3.CylinderGeometry(.018, .018, 1, 8), '#6d5540', new T3.Matrix4().makeTranslation(7.12 + i * .265, y + .5, 4.03)); b.geo(new T3.BoxGeometry(1.42, .05, .07), '#5d4531', new T3.Matrix4().makeTranslation(7.79, y + 1, 4.03)); return; }
    const y = f * FH, s = (a, c) => { b.box('stair', a, c); solid(a, c); };
    for (let i = 0; i < 9; i++) { const z = 4.15 + i * .29, h = y + (i + 1) * .18; s([7.1, h - .3, z], [8.45, h, z + .29]); s([8.55, y + 3.6 - (i + 1) * .18 - .3 + .18 - .18, z], [9.9, y + 3.6 - (i + 1) * .18 + .0, z + .29]); }
    s([7.1, y + 1.6, 6.76], [9.9, y + 1.8, 7.9]);
    for (let i = 0; i < 9; i += 2) { const z = 4.3 + i * .29; b.geo(new T3.CylinderGeometry(.014, .014, .95, 8), '#6d5540', new T3.Matrix4().makeTranslation(8.42, y + (i + 1) * .18 + .47, z)); b.geo(new T3.CylinderGeometry(.014, .014, .95, 8), '#6d5540', new T3.Matrix4().makeTranslation(8.58, y + 3.6 - (i + 1) * .18 + .47, z)); }
    const rail = (x, z1, y1, z2, y2) => { const L = Math.hypot(z2 - z1, y2 - y1), m = new T3.Matrix4().makeRotationX(-Math.atan2(y2 - y1, z2 - z1)); m.setPosition(x, (y1 + y2) / 2, (z1 + z2) / 2); b.geo(new T3.BoxGeometry(.06, .05, L), '#5d4531', m); };
    rail(8.42, 4.2, y + 1.1, 6.8, y + 2.75); rail(8.58, 4.2, y + 4.5, 6.8, y + 2.75);
    if (!f) s([8.5, 0, 4.15], [9.9, 3.1, 4.2]);
  }

  function props(b, f, solid, block) {
    const y = f * FH, cyl = (r, h, n = 24, r2 = r) => new T3.CylinderGeometry(r2, r, h, n), bx = (w, h, d) => new T3.BoxGeometry(w, h, d);
    // o: local frame at a wall point, local +z pointing into the room
    const frame = (x, z, wall) => { const r = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 }[wall] || 0, m = new T3.Matrix4().makeRotationY(r); m.setPosition(x, y, z); return (g, color, px, py, pz, rx = 0, ry = 0, rz = 0) => b.geo(g, color, m.clone().multiply(new T3.Matrix4().makeRotationFromEuler(new T3.Euler(rx, ry, rz)).setPosition(px, py, pz))); };
    const hit = (x, z, X, Z, h, h0 = 0, walk = true) => { const a = [x, y + h0, z], c = [X, y + h, Z]; solid(a, c, null, 'prop'); if (walk) block(a, c); };
    const W = '#f5f7f7', CH = '#b9c4c9', DK = '#2e3a42';
    for (const q of B.fixtures.filter(q => q.f === f)) { const { x, z, wall, type } = q, o = frame(x, z, wall), dir = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] }[wall] || [0, 0], area = (hw, d, h, h0 = 0, walk) => { const p = [x + dir[0] * .1, z + dir[1] * .1], e = [x + dir[0] * d, z + dir[1] * d], s = dir[0] ? [0, hw] : [hw, 0]; hit(Math.min(p[0], e[0]) - s[0], Math.min(p[1], e[1]) - s[1], Math.max(p[0], e[0]) + s[0], Math.max(p[1], e[1]) + s[1], h, h0, walk); };
      if (type === 'wc') { o(bx(.4, .42, .17), W, 0, .62, .2); o(cyl(.12, .38, 24, .19), W, 0, .19, .52); o(cyl(.2, .05, 28), '#e4eaea', 0, .41, .54); o(bx(.34, .06, .3), W, 0, .4, .33); o(cyl(.025, .02), CH, 0, .84, .2); area(.21, .76, .84); }
      if (type === 'basin') { o(bx(.58, .13, .42), W, 0, .82, .32); o(cyl(.17, .01, 28), '#cfdcdf', 0, .888, .34); o(cyl(.018, .16), CH, 0, .96, .16); o(bx(.03, .025, .14), CH, 0, 1.04, .22); o(bx(.55, .7, .02), '#a8c6d3', 0, 1.55, .112); area(.29, .54, .9, .72); }
      if (type === 'shower') { o(bx(.95, .06, .92), '#e9eeee', 0, .03, .57); o(cyl(.012, 1.05, 10), CH, 0, 1.6, .14); o(cyl(.09, .02), CH, 0, 2.08, .34); o(cyl(.012, .22, 10), CH, 0, 2.1, .24, Math.PI / 2); o(bx(.2, .06, .06), CH, 0, 1.1, .13); o(cyl(.05, .004), DK, 0, .062, .6); }
      if (type === 'sink' && z === 0 && x < 3) { o(bx(.6, .012, .4), '#7f8b91', 0, .922, .38); o(bx(.52, .014, .32), '#4c565c', 0, .924, .38); o(cyl(.015, .28), CH, 0, 1.05, .17); o(bx(.025, .025, .18), CH, 0, 1.19, .25); }
      if (type === 'sink' && x > 3) { o(bx(.6, .3, .46), W, 0, .75, .34); o(bx(.5, .01, .36), '#b9c8cc', 0, .904, .34); o(bx(.24, .05, .1), CH, 0, 1.02, .16); area(.3, .57, .9, .6); }
      if (type === 'dish') { o(bx(.58, .8, .02), '#cdd4d7', 0, .45, .715); o(bx(.4, .02, .03), DK, 0, .78, .735); }
      if (type === 'washer') { o(bx(.6, .86, .58), W, 0, .43, .42); o(cyl(.19, .02, 30), CH, 0, .43, .715, Math.PI / 2); o(cyl(.14, .025, 30), DK, 0, .43, .717, Math.PI / 2); o(bx(.5, .08, .01), '#c5d2d8', 0, .78, .714); area(.3, .73, .86); }
      if (type === 'heater') { o(cyl(.21, .72, 30), W, 0, 2.12, .34); o(cyl(.17, .04, 30), DK, 0, 1.75, .34); o(cyl(.035, .01), '#d94a3a', 0, 2.1, .552, Math.PI / 2); area(.21, .56, 2.48, 1.73, false); }
      if (type === 'pump') { o(bx(.55, .06, .3), DK, 0, .05, 0); o(cyl(.12, .34, 24), '#1f6fb2', .08, .24, 0, 0, 0, Math.PI / 2); o(cyl(.15, .1, 24), '#17558a', -.16, .24, 0, 0, 0, Math.PI / 2); hit(x - .3, z - .18, x + .3, z + .18, .42); }
      if (type === 'rtank') { o(cyl(1, 1.75, 40), '#eef1ee', 0, 1.15, 0); o(cyl(1.02, .05, 40), '#c9d2d2', 0, .7, 0); o(cyl(1.02, .05, 40), '#c9d2d2', 0, 1.5, 0); o(cyl(1, .22, 40, .32), '#e2e8e5', 0, 2.13, 0); o(cyl(.95, .28, 8), '#7d8488', 0, .14, 0); hit(x - .85, z - .85, x + .85, z + .85, 2.2); }
      if (type === 'gtank') { o(bx(.7, .03, .7), '#6f7a80', .45, .015, .7); o(cyl(.02, .2, 8), DK, .45, .05, .7, 0, 0, Math.PI / 2); }
      if (type === 'meter') { o(bx(.6, .04, .5), '#5a656b', 0, .02, 0); o(cyl(.12, .09, 26), '#1f6fb2', 0, .08, 0); o(cyl(.1, .01, 26), W, 0, .128, 0); }
      if (type === 'tap') { const t = frame(x, z, 'n'); t(cyl(.014, .18, 8), '#b08d3a', 0, .6, .18, Math.PI / 2); t(bx(.09, .02, .03), '#b9352c', 0, .64, .2); } }
    const put = (color, x, z, w, d, h, h0 = 0, walk = true) => { b.geo(bx(w, h, d), color, new T3.Matrix4().makeTranslation(x + w / 2, y + h0 + h / 2, z + d / 2)); hit(x, z, x + w, z + d, h0 + h, h0, walk); };
    const rug = (c, x, z, w, d) => b.geo(bx(w, .012, d), c, new T3.Matrix4().makeTranslation(x + w / 2, y + .006, z + d / 2));
    const legs = (x, z, w, d, h) => [[0, 0], [w - .05, 0], [0, d - .05], [w - .05, d - .05]].forEach(([a, c]) => b.geo(bx(.05, h, .05), '#6d5540', new T3.Matrix4().makeTranslation(x + a + .025, y + h / 2, z + c + .025)));
    const sofa = (c, x, z, w, d, back) => { put(c, x, z, w, d, .42); const t = .2, k = { n: [x, z, w, t], s: [x, z + d - t, w, t], w: [x, z, t, d], e: [x + w - t, z, t, d] }[back]; put(c, k[0], k[1], k[2], k[3], .4, .42); };
    // kitchens
    const kc = ['#5f7f8c', '#8a6f55', '#4f6b5d'][f]; put(kc, .1, .1, 2.95, .6, .86); b.geo(bx(2.98, .05, .64), '#2f3336', new T3.Matrix4().makeTranslation(1.59, y + .89, .42)); solid([.1, y + .86, .1], [3.08, y + .915, .74]);
    for (let i = 0; i < 5; i++) { b.geo(bx(.52, .7, .012), kc, new T3.Matrix4().makeTranslation(.42 + i * .58, y + .47, .706)); b.geo(bx(.14, .015, .02), CH, new T3.Matrix4().makeTranslation(.42 + i * .58, y + .76, .72)); }
    put(kc, .1, .1, .8, .33, .7, 1.5, false); put(kc, 2.2, .1, .85, .33, .7, 1.5, false); put('#d5dbdd', 3.15, .12, .68, .66, 1.8); put('#a98a66', 1.2, 2.55, 1.2, .7, .04, .72); legs(1.2, 2.55, 1.2, .7, .72);
    if (f < 2) { rug(f ? '#8c4b43' : '#3f6473', .9, 5.6, 2, 2.6); sofa(f ? '#7d8a78' : '#6e7f8e', .12, 5.5, .85, 2.8, 'w'); sofa(f ? '#7d8a78' : '#6e7f8e', .9, 9.02, 1.4, .85, 's'); put('#8a6f55', 1.5, 6.4, .6, 1, .35); put('#4a3a2d', 3.45, 8.3, .4, 1.4, .5); put('#15181b', 3.72, 8.35, .06, 1.3, .75, .65, false); }
    const bed = (c, x, z, dir = 1) => { put('#6d5540', x, z, 2, 1.7, .3); put('#f2efe8', x + .05, z + .05, 1.9, 1.6, .22, .3); put(c, dir > 0 ? x + .05 : x + .65, z + .04, 1.3, 1.62, .06, .5); put('#5d4531', dir > 0 ? x + 1.95 : x, z, .06, 1.7, 1.05); };
    if (f === 0) { rug('#7a3b34', 11, 5.2, 2.2, 3.6); sofa('#a5673f', 13.02, 4.6, .85, 4.6, 'e'); sofa('#a5673f', 10.8, 9.02, 2.2, .85, 's'); put('#6d5540', 11.7, 6.4, .7, 1.2, .38); put('#6d5540', 4.13, 8.4, .36, 1.1, .8); }
    if (f === 1) { bed('#496a86', 11.88, .6); put('#7d6650', 10.4, 4.26, 1.8, .6, 2.2); bed('#7c5a7a', 11.88, 5.6); put('#7d6650', 10.12, 5.15, .6, 1.8, 2.2); sofa('#7b6b8d', 7.4, 9.02, 2, .85, 's'); }
    if (f === 2) { bed('#5b7d5f', .12, 6, -1); put('#7d6650', .6, 9.28, 1.8, .6, 2.2); sofa('#6b7f8d', 7.4, 9.02, 2, .85, 's'); }
  }

  // ---- doors
  const leafMat = [new T3.MeshPhongMaterial({ color: '#8b6340', shininess: 30 }), new T3.MeshPhongMaterial({ color: '#c9ced1', shininess: 90 })]; leafMat[0].color.convertSRGBToLinear();
  B.openings.filter(o => o.kind === 'door').forEach(o => { const p = new T3.Group(), w = .89, leaf = new T3.Mesh(new T3.BoxGeometry(w, 2.04, .045), leafMat[0]); leaf.position.set(w / 2, 1.02, 0); p.add(leaf);
    for (const s of [-1, 1]) { const h = new T3.Mesh(new T3.BoxGeometry(.12, .025, .03), leafMat[1]); h.position.set(w - .1, 1, s * .05); p.add(h); const q = new T3.Mesh(new T3.BoxGeometry(w * .68, .75, .008), leafMat[0]); q.position.set(w / 2, 1.5, s * .025); p.add(q); const q2 = q.clone(); q2.position.y = .5; p.add(q2); }
    const x = o.axis === 'x' ? o.line : o.at + .055, z = o.axis === 'x' ? o.at + .055 : o.line, base = o.axis === 'x' ? -Math.PI / 2 : 0; p.position.set(x, o.f * FH + .01, z); p.rotation.y = base; scene.add(p);
    doors.push({ o, p, base, open: false, t: 0, a: o.axis === 'x' ? [o.line - .06, o.f * FH, o.at] : [o.at, o.f * FH, o.line - .06], b: o.axis === 'x' ? [o.line + .06, o.f * FH + 2.05, o.at + 1] : [o.at + 1, o.f * FH + 2.05, o.line + .06] }); });

  // ---- pipes: real material colours, plus an x-ray copy in system colours
  const pipeCol = { ppr: '#3f9a63', pvc: '#8f979c', hdpe: '#25303a', copper: '#c2703d', steel: '#8d9aa3', iron: '#5b4a42' }, sysCol = { cold: '#2f8bff', hot: '#ff4a3d', drain: '#c78a35', lift: '#a65cff', supply: '#12c4a5' };
  const pipeMesh = (col, extra) => { const b = batch(); for (const p of B.pipes) p.pts.slice(1).forEach((q, i) => { const a = new T3.Vector3(...p.pts[i]), c = new T3.Vector3(...q), d = c.clone().sub(a), L = d.length(); if (L < .002) return; const r = p.dn / 2000 + extra, m = new T3.Matrix4().makeRotationFromQuaternion(new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0, 1, 0), d.normalize())); m.setPosition(a.clone().add(c).multiplyScalar(.5)); b.geo(new T3.CylinderGeometry(r, r, L, 12), col(p), m); const j = new T3.Matrix4().makeTranslation(c.x, c.y, c.z); b.geo(new T3.SphereGeometry(r * 1.25, 10, 8), col(p), j); }); const g = new T3.Group(); b.flush(g); return g; };
  const pipes = pipeMesh(p => p.sys === 'hot' && p.mat === 'ppr' ? '#b5524a' : pipeCol[p.mat], 0); scene.add(pipes);
  const xray = pipeMesh(p => sysCol[p.sys], .006); xray.children.forEach(m => { m.material = new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, depthTest: false }); m.renderOrder = 9; }); xray.visible = false; scene.add(xray);

  // ---- light
  scene.add(new T3.HemisphereLight('#ffffff', '#8f8678', .74)); const sun = new T3.DirectionalLight('#fff3dc', .5); sun.position.set(6, 12, 9); scene.add(sun); const fill = new T3.DirectionalLight('#dcecff', .22); fill.position.set(-8, 3, -6); scene.add(fill);
  M.lamp = new T3.MeshBasicMaterial({ color: '#fffbe8' });
  [0, 1, 2].forEach(buildFloor);

  // ---- queries
  const D = 1e-9, slab = (o, d, a, b) => { let t0 = 0, t1 = 1e9, ax = 0; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < D) { if (o[i] < a[i] || o[i] > b[i]) return null; continue; } let p = (a[i] - o[i]) / d[i], q = (b[i] - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; if (p > t0) { t0 = p; ax = i; } t1 = Math.min(t1, q); if (t0 > t1) return null; } return [t0, ax]; };
  function ray(o, d, max) { let best = null; const test = (s, extra) => { const r = slab(o, d, s.a, s.b); if (r && r[0] > 0 && r[0] < max && (!best || r[0] < best.t)) best = { t: r[0], ax: r[1], s, ...extra }; };
    for (const F of floorsG) for (const s of F.solids) test(s); for (const q of doors) if (!q.open) test(q, { door: q }); if (!best) return null; best.p = o.map((v, i) => v + d[i] * best.t); best.n = [0, 0, 0]; best.n[best.ax] = d[best.ax] > 0 ? -1 : 1; return best; }
  function blocked(x, z, y, r = .22) { const hit = s => x > s.a[0] - r && x < s.b[0] + r && z > s.a[2] - r && z < s.b[2] + r && s.b[1] > y + .28 && s.a[1] < y + 1.65; for (const F of floorsG) if (F.blocks.some(hit)) return true; return doors.some(q => !q.open && hit(q)); }
  function height(x, z, y) { let best = null; const c = h => { if (Math.abs(h - y) < .62 && (best === null || Math.abs(h - y) < Math.abs(best - y))) best = h; };
    for (let f = 0; f < 3; f++) { const k = B.cell(f, x, z), b = f * FH; if (k === '.') { if (!f) c(0); } else if (k !== 'T') c(b); else { if (z < 4.15) c(b); if (f < 2) { if (z >= 6.76) c(b + 1.8); else { const t = Math.max(0, (z - 4.15) / 2.61); if (x < 8.5) c(b + 1.8 * t); else c(b + 3.6 - 1.8 * t); } } } } return best; }
  const open = id => { opened.add(id); buildFloor(+id.split(':')[1]); };
  const reset = () => { opened.clear(); doors.forEach(d => { d.open = false; }); [0, 1, 2].forEach(buildFloor); };
  // Which space does an opened panel expose?
  function volume(id) { const [k, f, a, b, c, r, side] = id.split(':'), y = f * FH; if (k === 'F') return [[+a, y - .3, +b], [+a + 1, y, +b + 1]]; if (k === 'C') return [[+a, y + 2.68, +b], [+a + 1, y + 3.32, +b + 1]];
    const L = +b, s = +c, h = [[0, 1.1], [1.1, 2.2], [2.2, 3.6]][r], S = a === 'z' && L === 1 && s === 6; return a === 'x' ? [[L - H, y + h[0], s], [L + H, y + h[1], s + 1]] : [[s, y + h[0], S ? 0 : L - H], [s + 1, y + h[1], L + H]]; }
  const inside = (id, p, e = .02) => { const [a, b] = volume(id); return p.every((v, i) => v > a[i] - e && v < b[i] + e); };
  return { scene, doors, xray, pipes, ray, blocked, height, open, opened, reset, inside, mats: M };
})();
