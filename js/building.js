// Single source of truth for the building. Metres. x = east, z = south, h = height above that floor's tile.
// The review page draws it; the 3D prototype will build its geometry and instrument readings from it.
const BUILDING = (() => {
  const FH = 3.6;            // floor to floor
  const CEIL = 2.7;          // false ceiling height
  const SLAB = [3.3, 3.5];   // structural slab, then screed + tile up to 3.6
  const W = 14, D = 10;

  // One letter per 1 m cell. A wall is generated wherever two neighbouring letters differ.
  const floors = [
    { name: 'الدور الأرضي', grid: [
      'KKKKLLSBBBPPPP',
      'KKKKLLLBBBPPPP',
      'KKKKLLLBBBPPPP',
      'KKKKHHHHHHHPPP',
      'DDDDHHHTTTMMMM',
      'DDDDHHHTTTMMMM',
      'DDDDHHHTTTMMMM',
      'DDDDHHHTTTMMMM',
      'DDDDHHHGGGMMMM',
      'DDDDHHHGGGMMMM'],
      rooms: { K: ['المطبخ', 'wet'], L: ['الغسيل', 'wet'], S: ['منور', 'shaft'], B: ['دورة مياه', 'wet'], P: ['المضخات', 'plant'],
        H: ['المدخل', 'dry'], D: ['المعيشة', 'dry'], T: ['السلم', 'stair'], M: ['المجلس', 'dry'], G: ['حمام ضيوف', 'wet'] } },
    { name: 'الدور الأول', grid: [
      'KKKKCCSBBBNNNN',
      'KKKKCCCBBBNNNN',
      'KKKKCCCBBBNNNN',
      'KKKKHHHHHHNNNN',
      'DDDDHHHTTTNNNN',
      'DDDDHHHTTTRRRR',
      'DDDDHHHTTTRRRR',
      'DDDDHHHTTTRRRR',
      'DDDDHHHHHHRRRR',
      'DDDDHHHHHHRRRR'],
      rooms: { K: ['المطبخ', 'wet'], C: ['حمام مشترك', 'wet'], S: ['منور', 'shaft'], B: ['حمام رئيسي', 'wet'], N: ['نوم رئيسية', 'dry'],
        H: ['الصالة والممر', 'dry'], D: ['المعيشة', 'dry'], T: ['السلم', 'stair'], R: ['غرفة نوم', 'dry'] } },
    { name: 'الدور الثاني', grid: [
      'KKKKLLSBBBYYYY',
      'KKKKLLLBBBYYYY',
      'KKKKLLLBBBYYYY',
      'KKKKHHHHHHYYYY',
      'AAAAHHHTTTYYYY',
      'AAAAHHHTTTYYYY',
      'AAAAHHHTTTYYYY',
      'AAAAHHHTTTYYYY',
      'AAAAHHHHHHYYYY',
      'AAAAHHHHHHYYYY'],
      rooms: { K: ['المطبخ', 'wet'], L: ['الغسيل', 'wet'], S: ['منور', 'shaft'], B: ['دورة مياه', 'wet'], Y: ['السطح', 'terrace'],
        H: ['الصالة والممر', 'dry'], A: ['غرفة نوم', 'dry'], T: ['السلم', 'stair'] } },
  ];

  // [floor, axis, line, at, width, kind, sill, head]. axis 'x': the wall lies on x=line and runs along z.
  const o = (f, axis, line, at, w, kind, sill = 0, head = 2.1) => ({ f, axis, line, at, w, kind, sill, head });
  const win = (f, axis, line, at, w = 1) => o(f, axis, line, at, w, 'window', 1.1, 2.2);
  const hiwin = (f, axis, line, at) => o(f, axis, line, at, 1, 'window', 1.7, 2.3);
  const openings = [
    o(0,'z',10,5,1,'door'), o(0,'x',4,3,1,'door'), o(0,'z',3,5,1,'door'), o(0,'z',3,8,1,'door'), o(0,'z',3,10,1,'door'),
    o(0,'z',4,10,1,'door'), o(0,'x',7,8,1,'door'), o(0,'x',14,3,1,'door'), o(0,'x',4,6,2,'open',0,2.5), o(0,'z',4,7,3,'open',0,3.6),
    win(0,'x',0,1,2), win(0,'x',0,5), win(0,'x',0,7), win(0,'z',10,1,2), win(0,'x',14,5), win(0,'x',14,7), win(0,'z',10,11,2),
    hiwin(0,'z',0,9), hiwin(0,'z',0,13), hiwin(0,'z',10,7),
    o(1,'x',4,3,1,'door'), o(1,'z',3,5,1,'door'), o(1,'x',10,1,1,'door'), o(1,'x',10,3,1,'door'), o(1,'x',10,8,1,'door'),
    o(1,'x',4,6,2,'open',0,2.5), o(1,'z',4,7,3,'open',0,3.6),
    win(1,'x',0,1,2), win(1,'x',0,5), win(1,'x',0,7), win(1,'z',10,1,2), win(1,'z',10,5), win(1,'z',10,8), win(1,'x',14,1,2), win(1,'x',14,7), win(1,'z',10,11,2),
    hiwin(1,'z',0,9), hiwin(1,'z',0,5),
    o(2,'x',4,3,1,'door'), o(2,'z',3,5,1,'door'), o(2,'z',3,8,1,'door'), o(2,'x',10,3,1,'door'), o(2,'x',4,6,1,'door'), o(2,'z',4,7,3,'open',0,3.6),
    win(2,'x',0,1,2), win(2,'x',0,5), win(2,'x',0,7), win(2,'z',10,1,2), win(2,'z',10,5), win(2,'z',10,8), win(2,'x',10,8),
    hiwin(2,'z',0,9), hiwin(2,'z',0,5),
  ];

  // U stair in the T cells: enter from the z=4 side, half landing at the far end.
  const stair = { x: 7, z: 4, w: 3, d: 4, risers: 20, rise: 0.18, tread: 0.29, landing: 1.2 };

  // What the trainee can see. wall = side of the room the item is fixed to.
  const fx = (f, type, name, x, z, wall) => ({ f, type, name, x, z, wall });
  const bath = f => [fx(f,'wc','مرحاض',7.5,0,'n'), fx(f,'basin','مغسلة',8.7,0,'n'), fx(f,'shower','دش',10,.65,'e')];
  const fixtures = [
    ...bath(0), ...bath(1), ...bath(2),
    ...[0,1,2].flatMap(f => [fx(f,'sink','مجلى',1.6,0,'n'), fx(f,'dish','غسالة صحون',2.5,0,'n')]),
    ...[0,2].flatMap(f => [fx(f,'heater','سخان',4.65,0,'n'), fx(f,'sink','حوض خدمة',5.6,0,'n'), fx(f,'washer','غسالة',4,1.5,'w')]),
    fx(1,'wc','مرحاض',4.6,0,'n'), fx(1,'basin','مغسلة',5.5,0,'n'), fx(1,'heater','سخان',4,1.3,'w'), fx(1,'shower','دش',4,2.35,'w'),
    fx(0,'basin','مغسلة',8,10,'s'), fx(0,'wc','مرحاض',9.3,10,'s'), fx(0,'tap','حنفية الحوش',3.4,10,'n'),
    fx(0,'pump','مضخة الرفع',10.7,.6,''), fx(0,'gtank','خزان أرضي',12.45,1.5,''), fx(0,'meter','العداد',14.8,11.8,''),
    fx(2,'rtank','خزان علوي',12.3,2,''), fx(2,'pump','مضخة ضغط',10.7,2,''),
  ];
  const hatches = [
    ...[0,1,2].map(f => ({ f, name: 'باب المنور', x: 6.5, z: 1, kind: 'shaft' })),
    { f: 0, name: 'غطاء الخزان الأرضي', x: 12.9, z: 2.2, kind: 'floor' },
    { f: 0, name: 'غرفة العداد', x: 14.8, z: 11.8, kind: 'floor' },
    { f: 0, name: 'غرفة تفتيش 1', x: 6.5, z: -.8, kind: 'floor' },
    { f: 0, name: 'غرفة تفتيش 2', x: -.8, z: 11.5, kind: 'floor' },
    ...[0,1,2].map(f => ({ f, name: 'فتحة سقف', x: 9, z: 1.5, kind: 'ceiling' })),
  ];
  const plot = { x0: -1.5, z0: -1.5, x1: 15.5, z1: 13 };
  const gtank = { x0: 11.2, x1: 13.7, z0: .3, z1: 2.7, y0: -2.2, y1: -.25, mat: 'concrete' };

  const materials = {   // lo/hi/peak in Hz and reach in m: copied from the original simulator
    ppr: { name: 'PPR', lo: 100, hi: 600, peak: 260, reach: .85 }, pvc: { name: 'UPVC', lo: 100, hi: 650, peak: 290, reach: 1 },
    hdpe: { name: 'HDPE', lo: 80, hi: 550, peak: 220, reach: .85 }, copper: { name: 'نحاس', lo: 200, hi: 1500, peak: 950, reach: 2.3 },
    steel: { name: 'فولاذ', lo: 200, hi: 2000, peak: 1100, reach: 2.6 }, iron: { name: 'حديد دكتايل', lo: 150, hi: 1500, peak: 720, reach: 1.9 },
    concrete: { name: 'خرسانة', lo: 100, hi: 1000, peak: 350, reach: 1.2 } };
  const systems = { supply: 'تغذية من العداد', lift: 'رفع للخزان العلوي', cold: 'بارد', hot: 'حار', drain: 'صرف' };

  // ---- pipes: points are [x, z, h] on floor f, stored as absolute [x, y, z]
  const pipes = [];
  const pipe = (id, name, sys, mat, dn, f, from, pts) => pipes.push({ id, name, sys, mat, dn, f, from, pts: pts.map(([x, z, h]) => [x, +(h + f * FH).toFixed(4), z]) });

  pipe('street', 'خط الشارع', 'supply', 'iron', 150, 0, null, [[-1.5,14,-1],[15.5,14,-1]]);
  pipe('service', 'من العداد للخزان الأرضي', 'supply', 'hdpe', 32, 0, 'street', [[14.8,14,-1],[14.8,12.6,-.6],[14.8,1.5,-.6],[13.7,1.5,-.6]]);
  pipe('suction', 'سحب المضخة', 'lift', 'steel', 40, 0, null, [[11.5,.6,-1.9],[11.5,.6,.35],[10.7,.6,.35]]);
  pipe('lift', 'خط الرفع للخزان العلوي', 'lift', 'steel', 32, 0, 'suction', [[10.7,.6,.35],[10.7,.25,.35],[10.7,.25,3.05],[6.75,.25,3.05],[6.75,.25,2*FH+3.12],[10.25,.25,2*FH+3.12],[10.25,.25,2*FH+.15],[12.3,.25,2*FH+.15],[12.3,.8,2*FH+.15],[12.3,.8,2*FH+2.1],[12.3,1.15,2*FH+2.1]]);
  pipe('main', 'الخط النازل الرئيسي', 'cold', 'ppr', 40, 2, null, [[11.3,2,.35],[10.7,2,.35],[10.7,2,-.06],[10.7,.35,-.06],[6.3,.35,-.06],[6.3,.3,-.06],[6.3,.3,-2*FH-.06]]);
  pipe('main2', 'صاعد الدور الثاني', 'cold', 'ppr', 32, 2, 'main', [[6.3,.3,-.06],[6.3,.3,.4]]);

  // Ground floor: distribution above the false ceiling, drops inside the walls.
  { const f = 0, y = 2.95, yh = 3, drop = (id, name, sys, x, z, h, from) => { const Y = sys === 'hot' ? yh : y; pipe(id, name, sys, 'ppr', 20, f, from, [[x,z,Y],[x,0,Y],[x,0,h]]); };
    pipe('g-c-w', 'بارد: المطبخ', 'cold', 'ppr', 25, f, 'main', [[6.3,.3,y],[6.3,.5,y],[1.5,.5,y],[1.5,0,y],[1.5,0,.55]]);
    drop('g-c-dish', 'بارد: غسالة الصحون', 'cold', 2.5, .5, .4, 'g-c-w');
    drop('g-c-heat', 'بارد: دخول السخان', 'cold', 4.5, .5, 1.7, 'g-c-w');
    drop('g-c-serv', 'بارد: حوض الخدمة', 'cold', 5.5, .5, 1, 'g-c-w');
    pipe('g-c-wash', 'بارد: الغسالة', 'cold', 'ppr', 20, f, 'g-c-w', [[4,.5,y],[4,1.5,y],[4,1.5,1]]);
    pipe('g-c-e', 'بارد: دورة المياه', 'cold', 'ppr', 25, f, 'g-c-w', [[6.3,.4,y],[10,.4,y],[10,.6,y],[10,.6,1.1]]);
    drop('g-c-wc', 'بارد: المرحاض', 'cold', 7.5, .4, .25, 'g-c-e');
    drop('g-c-bas', 'بارد: المغسلة', 'cold', 8.6, .4, .55, 'g-c-e');
    pipe('g-h-out', 'حار: خروج السخان', 'hot', 'ppr', 25, f, null, [[4.8,0,1.7],[4.8,0,yh],[4.8,.7,yh]]);
    pipe('g-h-w', 'حار: المطبخ', 'hot', 'ppr', 20, f, 'g-h-out', [[4.8,.7,yh],[1.7,.7,yh],[1.7,0,yh],[1.7,0,.55]]);
    pipe('g-h-e', 'حار: دورة المياه', 'hot', 'ppr', 20, f, 'g-h-out', [[4.8,.7,yh],[10,.7,yh],[10,.7,1.1]]);
    drop('g-h-serv', 'حار: حوض الخدمة', 'hot', 5.7, .7, 1, 'g-h-e');
    drop('g-h-bas', 'حار: المغسلة', 'hot', 8.8, .7, .55, 'g-h-e');
    pipe('g-c-guest', 'بارد: حمام الضيوف تحت بلاط المدخل', 'cold', 'ppr', 25, f, 'main', [[6.3,.3,-.06],[6.3,9.85,-.06],[9.4,9.85,-.06],[9.4,10,-.06],[9.4,10,.25]]);
    pipe('g-c-gbas', 'بارد: مغسلة الضيوف', 'cold', 'ppr', 20, f, 'g-c-guest', [[8.2,9.85,-.06],[8.2,10,-.06],[8.2,10,.55]]);
    pipe('g-c-tap', 'بارد: حنفية الحوش', 'cold', 'ppr', 20, f, 'g-c-guest', [[6.3,9.85,-.06],[3.4,9.85,-.06],[3.4,10,-.06],[3.4,10,.6]]);
  }
  // First floor: copper under the tile, risers inside the walls. Hot sits 4 cm above cold where they cross.
  { const f = 1, c = -.09, w = -.04, up = (id, name, sys, x, z, h, from) => { const y = sys === 'hot' ? w : c; pipe(id, name, sys, 'copper', 15, f, from, [[x,z,y],[x,0,y],[x,0,h]]); };
    pipe('f-c-w', 'بارد: المطبخ', 'cold', 'copper', 22, f, 'main', [[6.3,.3,c],[6.3,.5,c],[1.5,.5,c],[1.5,0,c],[1.5,0,.55]]);
    up('f-c-dish', 'بارد: غسالة الصحون', 'cold', 2.5, .5, .4, 'f-c-w');
    up('f-c-wc1', 'بارد: مرحاض المشترك', 'cold', 4.35, .5, .25, 'f-c-w');
    up('f-c-bas1', 'بارد: مغسلة المشترك', 'cold', 5.4, .5, .55, 'f-c-w');
    pipe('f-c-heat', 'بارد: دخول السخان', 'cold', 'copper', 22, f, 'f-c-w', [[4,.5,c],[4,1.2,c],[4,1.2,1.7]]);
    pipe('f-c-sh1', 'بارد: دش المشترك', 'cold', 'copper', 15, f, 'f-c-heat', [[4,1.2,c],[4,2.4,c],[4,2.4,1.1]]);
    pipe('f-c-e', 'بارد: الحمام الرئيسي', 'cold', 'copper', 22, f, 'f-c-w', [[6.3,.4,c],[10,.4,c],[10,.6,c],[10,.6,1.1]]);
    up('f-c-wc2', 'بارد: مرحاض الرئيسي', 'cold', 7.25, .4, .25, 'f-c-e');
    up('f-c-bas2', 'بارد: مغسلة الرئيسي', 'cold', 8.6, .4, .55, 'f-c-e');
    pipe('f-h-out', 'حار: خروج السخان', 'hot', 'copper', 22, f, null, [[4,1.4,1.7],[4,1.4,w],[4.3,1.4,w],[4.3,.7,w]]);
    pipe('f-h-sh1', 'حار: دش المشترك', 'hot', 'copper', 15, f, 'f-h-out', [[4,1.4,1.1],[4,2.3,1.1]]);
    pipe('f-h-w', 'حار: المطبخ', 'hot', 'copper', 15, f, 'f-h-out', [[4.3,.7,w],[1.7,.7,w],[1.7,0,w],[1.7,0,.55]]);
    pipe('f-h-e', 'حار: الحمام الرئيسي', 'hot', 'copper', 22, f, 'f-h-out', [[4.3,.7,w],[10,.7,w],[10,.7,1.1]]);
    up('f-h-bas1', 'حار: مغسلة المشترك', 'hot', 5.6, .7, .55, 'f-h-e');
    up('f-h-bas2', 'حار: مغسلة الرئيسي', 'hot', 8.8, .7, .55, 'f-h-e');
  }
  // Second floor: runs chased horizontally into the north wall. Hot sits 5 cm nearer the room.
  { const f = 2, c = .4, w = .6, up = (id, name, sys, x, h, from) => { const s = sys === 'hot'; pipe(id, name, sys, 'ppr', 20, f, from, [[x, s ? .05 : 0, s ? w : c],[x, s ? .05 : 0, h]]); };
    pipe('s-c-w', 'بارد: المطبخ', 'cold', 'ppr', 25, f, 'main2', [[6.3,.3,c],[6.3,0,c],[1.5,0,c],[1.5,0,.55]]);
    up('s-c-dish', 'بارد: غسالة الصحون', 'cold', 2.5, .45, 's-c-w');
    up('s-c-heat', 'بارد: دخول السخان', 'cold', 4.5, 1.7, 's-c-w');
    up('s-c-serv', 'بارد: حوض الخدمة', 'cold', 5.5, 1, 's-c-w');
    pipe('s-c-wash', 'بارد: الغسالة', 'cold', 'ppr', 20, f, 's-c-w', [[4,0,c],[4,1.5,c],[4,1.5,1]]);
    pipe('s-c-e', 'بارد: دورة المياه', 'cold', 'ppr', 25, f, 's-c-w', [[6.3,0,c],[10,0,c],[10,.6,c],[10,.6,1.1]]);
    up('s-c-wc', 'بارد: المرحاض', 'cold', 7.5, .25, 's-c-e');
    up('s-c-bas', 'بارد: المغسلة', 'cold', 8.6, .55, 's-c-e');
    pipe('s-h-out', 'حار: خروج السخان', 'hot', 'ppr', 25, f, null, [[4.8,.05,1.7],[4.8,.05,w]]);
    pipe('s-h-w', 'حار: المطبخ', 'hot', 'ppr', 20, f, 's-h-out', [[4.8,.05,w],[1.7,.05,w],[1.7,.05,.55]]);
    pipe('s-h-e', 'حار: دورة المياه', 'hot', 'ppr', 20, f, 's-h-out', [[4.8,.05,w],[9.95,.05,w],[9.95,.7,w],[9.95,.7,1.1]]);
    up('s-h-serv', 'حار: حوض الخدمة', 'hot', 5.7, 1, 's-h-e');
    up('s-h-bas', 'حار: المغسلة', 'hot', 8.8, .55, 's-h-e');
  }

  // Drainage: every horizontal run falls towards the stack, then the street.
  const SLOPE = .02, SEWER = .012, ZS = .85;
  pipe('stack', 'عمود الصرف والتهوية', 'drain', 'pvc', 110, 2, null, [[6.5,ZS,FH+.4],[6.5,ZS,-2*FH-.65]]);
  { let h = -.65; const p = [[6.5,ZS],[6.5,-.8],[-.8,-.8],[-.8,11.5],[-.8,13.6]];
    pipe('sewer', 'خط الصرف الخارجي', 'drain', 'pvc', 110, 0, 'stack', p.map(([x, z], i) => { if (i) h -= SEWER * Math.hypot(x - p[i-1][0], z - p[i-1][1]); return [x, z, h]; })); }
  for (const f of [0, 1, 2]) {
    const k = 'gfs'[f], base = f ? -.5 : -.65, hw = x => base + SLOPE * Math.abs(x - 6.5);
    const arm = (id, name, x, z, top, dn, from, wall) => { const h = hw(x), rise = h + SLOPE * Math.abs(z - ZS); pipe(id, name, 'drain', 'pvc', dn, f, from, [[x,z,top],[x,z,rise],[x,ZS,h]]); };
    pipe(k+'-d-w', 'صرف: الجهة الغربية', 'drain', 'pvc', f === 1 ? 110 : 75, f, 'stack', [[1.6,ZS,hw(1.6)],[6.5,ZS,base]]);
    pipe(k+'-d-e', 'صرف: دورة المياه', 'drain', 'pvc', 110, f, 'stack', [[9.4,ZS,hw(9.4)],[6.5,ZS,base]]);
    arm(k+'-d-sink', 'صرف: المجلى', 1.6, -.06, .45, 50, k+'-d-w');
    arm(k+'-d-wc', 'صرف: المرحاض', 7.5, .6, 0, 110, k+'-d-e');
    arm(k+'-d-bas', 'صرف: المغسلة', 8.7, -.06, .45, 50, k+'-d-e');
    pipe(k+'-d-sh', 'صرف: صفاية الدش', 'drain', 'pvc', 75, f, k+'-d-e', [[9.4,ZS,0],[9.4,ZS,hw(9.4)]]);
    if (f !== 1) { arm(k+'-d-serv', 'صرف: حوض الخدمة', 5.6, -.06, .6, 50, k+'-d-w'); arm(k+'-d-wash', 'صرف: الغسالة', 4, 1.6, .7, 50, k+'-d-w'); }
    else { arm('f-d-wc1', 'صرف: مرحاض المشترك', 4.6, .6, 0, 110, 'f-d-w'); arm('f-d-bas1', 'صرف: مغسلة المشترك', 5.5, -.06, .45, 50, 'f-d-w'); arm('f-d-sh1', 'صرف: صفاية المشترك', 4.75, 2.2, 0, 75, 'f-d-w'); }
  }
  { const end = pipes.find(p => p.id === 'sewer').pts[3][1], hx = x => +(end + SEWER * (x + .8)).toFixed(4);
    pipe('g-d-guest', 'صرف: مرحاض الضيوف', 'drain', 'pvc', 110, 0, 'sewer', [[9.2,9.65,0],[9.2,9.65,hx(9.2)+.04],[9.2,11.5,hx(9.2)],[-.8,11.5,end]]);
    pipe('g-d-gbas', 'صرف: مغسلة الضيوف', 'drain', 'pvc', 50, 0, 'g-d-guest', [[8.1,10,.45],[8.1,10,hx(8.1)+.04],[8.1,11.5,hx(8.1)]]); }

  // ---- geometry helpers shared by the page, the checker and the 3D prototype
  const cell = (f, x, z) => (floors[f].grid[Math.floor(z)] || '')[Math.floor(x)] || '.';
  const walls = [];
  floors.forEach((fl, f) => {
    for (let z = 0; z <= D; z++) for (let x = 0; x < W; x++) { const a = cell(f, x, z - 1), b = cell(f, x, z); if (a !== b) walls.push({ f, axis: 'z', line: z, at: x, low: (a === '.' && b === 'Y') || (b === '.' && a === 'Y') }); }
    for (let x = 0; x <= W; x++) for (let z = 0; z < D; z++) { const a = cell(f, x - 1, z), b = cell(f, x, z); if (a !== b) walls.push({ f, axis: 'x', line: x, at: z, low: (a === '.' && b === 'Y') || (b === '.' && a === 'Y') }); }
  });
  const openAt = (f, axis, line, s) => openings.find(q => q.f === f && q.axis === axis && q.line === line && s > q.at && s < q.at + q.w);
  const wallAt = (f, x, z) => walls.find(w => w.f === f && !w.low && (w.axis === 'z' ? Math.abs(z - w.line) < .1 && x >= w.at - .1 && x <= w.at + 1.1 : Math.abs(x - w.line) < .1 && z >= w.at - .1 && z <= w.at + 1.1));
  // Where is this point hidden? Returns {k: kind, f: floor whose surface covers it}
  const cover = (x, y, z) => {
    const inside = x > -.1 && x < W + .1 && z > -.1 && z < D + .1;
    if (y < 0) {
      if (x >= gtank.x0 && x <= gtank.x1 && z >= gtank.z0 && z <= gtank.z1 && y > gtank.y0) return { k: 'tank', f: 0 };
      return { k: inside && y > -.12 ? 'tile' : 'buried', f: 0 };
    }
    if (!inside || y >= 3 * FH) return { k: 'open', f: Math.min(2, Math.floor(y / FH)) };
    const f = Math.min(2, Math.floor(y / FH + 1e-6)), r = y - f * FH, c = cell(f, Math.min(W - .01, Math.max(0, x)), Math.min(D - .01, Math.max(0, z)));
    if (c === 'S' && z > .1 && x > 6.1) return { k: 'shaft', f };
    if (r >= SLAB[0]) return { k: f < 2 ? 'tile' : 'ceiling', f: f < 2 ? f + 1 : 2 };
    const w = wallAt(f, x, z);
    if (w) { const q = openAt(f, w.axis, w.line, w.axis === 'z' ? x : z); return q && r > q.sill && r < q.head ? { k: 'opening', f } : { k: 'wall', f }; }
    if (r > CEIL && !['plant', 'terrace', 'stair'].includes(floors[f].rooms[c][1])) return { k: 'ceiling', f };
    return { k: 'open', f, room: c };
  };
  const len = p => p.pts.slice(1).reduce((s, b, i) => s + Math.hypot(...b.map((v, k) => v - p.pts[i][k])), 0);
  return { FH, CEIL, SLAB, W, D, floors, openings, stair, fixtures, hatches, plot, gtank, materials, systems, pipes, walls, cell, openAt, wallAt, cover, len };
})();
if (typeof module !== 'undefined') module.exports = BUILDING;
