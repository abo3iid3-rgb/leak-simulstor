// Leak library. Supply lines are filled with water and given a little air, which bubbles at the leak. Drains are tested with water only.
// Rule: a leak is either low in a side wall, or in a ceiling directly below a bathroom or kitchen. Its sign sits right on it.
// Points are absolute metres [x, y, z]; each is snapped onto its real pipe at load.
const SCENARIOS = (() => {
  const F = 3.6;
  const types = {   // base = loudness at the source, 0-100. hz = where most of its energy is
    pin: { name: 'ثقب صغير', sound: 'فقاعات رفيعة وسريعة ورا بعض', look: 'خيط موية رفيع ومستمر', base: 86, hz: 1500 },
    crack: { name: 'كسر في الماسورة', sound: 'قرقرة قوية وغليظة', look: 'موية تنزل بقوة', base: 96, hz: 420 },
    joint: { name: 'وصلة مرتخية', sound: 'دفعات فقاعات وبينها سكوت', look: 'موية تجي وتنقطع', base: 82, hz: 750 },
    hair: { name: 'شرخ شعري', sound: 'فقاعات بالكاد تنسمع', look: 'نقط خفيفة ومتباعدة', base: 30, hz: 2100 },
    slug: { name: 'صوت كاذب، موية راكدة', sound: 'بقبقة بطيئة ومنتظمة', base: 66, hz: 300, noise: true },   // air passing through water left in the pipe
    cond: { name: 'تكاثف، ما هو تسريب', sound: 'بدون صوت', base: 0 },
    old: { name: 'بقعة قديمة جافة', sound: 'بدون صوت', base: 0 },
  };
  // axis/line: the wall. side: which face shows the sign (+1 or -1). s: position along the wall. h: height above the floor.
  const wall = (id, f, pipe, type, axis, line, side, s, h, kind, size = .75) => ({ id, pipe, type, p: axis === 'x' ? [line, f * F + h, s] : [s, f * F + h, line],
    signs: [{ surf: 'wall', f, p: axis === 'x' ? [line + side * .1, f * F + h, s] : [s, f * F + h, line + side * .1], n: axis === 'x' ? [side, 0, 0] : [0, 0, side], size, kind }] });
  const ceil = (id, f, pipe, type, x, z, kind, size = 1) => ({ id, pipe, type, p: [x, f * F + 3.1, z], signs: [{ surf: 'ceil', f, p: [x, f * F + 2.68, z], n: [0, -1, 0], size, kind }] });
  const leaks = [
    wall('g-kitchen', 0, 'g-d-wash', 'hair', 'x', 4, -1, 1.6, .45, 'bubble'),
    wall('g-living', 0, 'g-c-tap', 'hair', 'z', 10, -1, 3.4, .42, 'bubble'),
    wall('g-guest', 0, 'g-c-gbas', 'joint', 'z', 10, -1, 8.2, .4, 'mold'),
    wall('g-bath', 0, 'g-d-bas', 'crack', 'z', 0, 1, 8.7, .38, 'salt'),
    wall('f-shower', 1, 'f-c-sh1', 'pin', 'x', 4, -1, 2.4, .45, 'salt'),
    wall('f-heater', 1, 'f-h-out', 'crack', 'x', 4, -1, 1.4, .45, 'bubble'),
    wall('f-bedroom', 1, 'f-c-e', 'joint', 'x', 10, 1, .6, .45, 'mold'),
    wall('f-master', 1, 'f-h-bas2', 'pin', 'z', 0, 1, 8.8, .4, 'mold'),
    wall('f-common', 1, 'f-c-bas1', 'hair', 'z', 0, 1, 5.4, .4, 'salt'),
    wall('s-kitchen', 2, 's-c-wash', 'joint', 'x', 4, -1, 1.2, .4, 'bubble'),
    wall('s-bath', 2, 's-c-e', 'crack', 'z', 0, 1, 8.1, .4, 'mold'),
    wall('s-laundry', 2, 's-c-w', 'pin', 'z', 0, 1, 4.6, .4, 'salt'),
    ceil('gc-laundry', 0, 'f-d-sh1', 'joint', 4.75, 1.6, 'stain'),    // under the first-floor common bathroom
    ceil('gc-bath', 0, 'f-d-e', 'crack', 8.35, .85, 'stain'),          // under the master bathroom
    ceil('gc-kitchen', 0, 'f-d-w', 'pin', 2.6, .85, 'mold'),           // under the first-floor kitchen
    ceil('fc-kitchen', 1, 's-d-w', 'hair', 2.6, .85, 'stain'),         // under the second-floor kitchen
    ceil('fc-bath', 1, 's-d-e', 'joint', 8.35, .85, 'mold'),           // under the second-floor bathroom
  ];
  const decoys = [
    ceil('d1', 0, null, 'old', 1.1, 2.6, 'stain'), ceil('d2', 1, null, 'cond', 8.6, 2.3, 'damp'), ceil('d6', 0, null, 'cond', 6.4, 2.4, 'damp'),
    wall('d3', 1, null, 'cond', 'x', 10, 1, 2.6, .45, 'damp'), wall('d4', 2, null, 'old', 'x', 4, -1, 2.5, .45, 'bubble'), wall('d5', 0, null, 'old', 'z', 10, -1, 6.5, .45, 'salt'),
  ];
  const snap = (pipe, p) => { let best = null; for (let i = 1, run = 0; i < pipe.pts.length; i++) { const a = pipe.pts[i - 1], b = pipe.pts[i], d = b.map((v, k) => v - a[k]), L2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, L = Math.sqrt(L2);
      const t = L2 ? Math.max(0, Math.min(1, d.reduce((s, v, k) => s + v * (p[k] - a[k]), 0) / L2)) : 0, q = a.map((v, k) => v + d[k] * t), dist = Math.hypot(...q.map((v, k) => v - p[k]));
      if (!best || dist < best.dist) best = { q, dist, at: run + L * t }; run += L; } return best; };
  return { types, leaks, decoys, snap };
})();
if (typeof module !== 'undefined') module.exports = SCENARIOS;
