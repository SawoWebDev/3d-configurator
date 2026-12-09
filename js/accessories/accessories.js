/* js/modules/accessories.js
 * MODULE 04: accessory sets catalog, 3D accessory models, accessory tab UI.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 5b. MODULE 04 — SAWO ACCESSORY SETS (catalog + procedural 3D models)
//     Models are built to match the product photos in "assets/accessory-sets".
// =========================================================================
const ACC_IMG_DIR = 'assets/accessories/sets/';

const ACC_ITEMS = {
  sign:     'Sauna Sign',
  plaque:   'Sauna Instruction Plaque',
  thermo:   'Thermo-Hygrometer',
  timer:    'Sand Timer (15 min)',
  pail:     'Sauna Pail',
  ladle:    'Sauna Ladle',
  scent:    'Sauna Scent (Eucalyptus)',
  stone:    'Aroma Stone Cup',
  headrest: 'Wave Headrest'
};

// Contents of each set were read from the product photos.
const ACC_SETS = {
  basic: {
    name: 'Basic Set', blurb: 'Pail · Ladle · Timer · Scent',
    img: { natural: 'SET-BASIC-H.jpg' },
    items: ['pail', 'ladle', 'timer', 'scent'],
    styles: { pail: 'coopered', ladle: 'wood', timer: 'twin' },
    timerSand: 0.62,                       // mid-run, as on the set photo
    wood: 0xf0dfc0,                        // pale aspen (photo): the set's other wooden items keep this
    // pail copied from the Essential Set (user, 2026-12-08)
    linerColor: 0x8f7f6a, linerEdge: 0xf0ece4, pailRings: 2   // pail wood is back to the set wood (user), so no pailWood
  },
  essential: {
    name: 'Essential Set', blurb: 'Dual-dial gauge · Pail · Ladle · Timer',
    img: { natural: 'SET-ESS-D.jpg' },
    items: ['sign', 'thermo', 'pail', 'ladle', 'scent', 'stone', 'timer', 'plaque'],
    styles: { pail: 'coopered', ladle: 'wood', timer: 'frame', thermo: 'dual' },
    wood: 0xe4bf98,                        // light cedar (photo): the set's other wooden items
    linerColor: 0x8f7f6a,                  // lining colour from the user's close-up (inside ~143,127,106)
    linerEdge: 0xf0ece4,                   // white edge of the lining at the rim
    pailRings: 2,                          // two hoops, as on the render
    pailWood: 0x93683a                     // same as the Traditional pail (user, 2026-12-08); was 0xa6885e, sampled from the SAWO Wooden Pail Classic render
  },
  traditional: {
    name: 'Traditional Set', blurb: 'Thermometer · Pail · Ladle · Timer',
    img: { natural: 'SET-TRAD-D.jpg' },
    items: ['sign', 'thermo', 'pail', 'ladle', 'scent', 'timer', 'plaque'],
    styles: { pail: 'coopered', ladle: 'wood', timer: 'twin', thermo: 'octagon' },
    timerWood: 0xc8aa88,                   // timer frame, paler than the pail (photo)
    wood: 0xd2a07a,                        // red cedar (photo): the set's other wooden items
    pailWood: 0x93683a,                    // 70% of the way from the Essential wood 0xa6885e back to the old cedar swatch 0x8b5a2b (user 2026-12-08)
    ringBase: [176, 134, 90],              // rings browner than Essential's [198,165,122]
    linerColor: 0x8f7f6a, linerEdge: 0xf0ece4, pailRings: 2   // lining and rings copied from the Essential pail
  },
  signature: {
    name: 'Signature Set', blurb: 'Modern pail · Headrest · Rounded timer',
    img: { natural: 'SET-SIG-D.webp', black: 'SET-SIG-BL.webp' },
    items: ['plaque', 'thermo', 'pail', 'ladle', 'scent', 'stone', 'sign', 'timer', 'headrest'],
    styles: { pail: 'modern', ladle: 'curved', timer: 'rounded', thermo: 'square' },
    timerWood: 0xc6a887,                   // natural timer, from the user's render (paler value: the cabin light warms it)
    wood: 0xd8a070
  },
  dragon: {
    name: 'Dragon Set', blurb: 'Bail-handle pail · Steel ladle · Headrest',
    img: { natural: 'SET-DRAGON-D.jpg', black: 'SET-DRAGON-BLACK.jpg' },
    items: ['sign', 'plaque', 'thermo', 'pail', 'stone', 'scent', 'timer', 'ladle', 'headrest'],
    styles: { pail: 'bail', ladle: 'steel', timer: 'frame', thermo: 'square' },
    wood: 0xc9915a
  }
};

// ---- Real product sizes (mm) ------------------------------------------
// Source: docs/files/2026 ACCESSORIES PRICELIST 030926 0900 L.xlsx, section "ACCESSORY SETS" (client file, 2026-12-07).
// Written in MODEL axes: w = X (left-right), h = Y (up), d = Z (depth / toward the viewer). The Excel gives L x W x H;
// the order differs between rows, so each value was mapped by hand (the row number is in the comment).
// fit 'round' = round object: X and Z get the same scale (from the larger of w / d), Y is scaled to h.
// fit 'box'   = each axis is scaled to its own size.
// fit 'uniform' = all axes get one scale, from the length w (carved ladle: its depth follows the shape, not the Excel h).
const ACC_SIZES = {
  basic: {
    pail:  { code: '340-H',    w: 279, h: 262, d: 255, fit: 'round' },   // row 7
    ladle: { code: '430-H',    w: 360, h: 48,  d: 96, fit: 'uniform' },                  // row 8  (36 cm)
    timer: { code: '552-BH',   w: 45,  h: 300, d: 31.5 },                // row 9
    scent: { code: 'ARO-EUCA', w: 60,  h: 140, d: 60,  fit: 'round' }    // row 10
  },
  traditional: {
    pail:   { code: '340-BD',   w: 279, h: 262, d: 255, fit: 'round' },  // row 20
    ladle:  { code: '430-D',    w: 360, h: 48,  d: 96, fit: 'uniform' },                 // row 21
    thermo: { code: '220-TD',   w: 136, h: 136, d: 34 },                 // row 22
    timer:  { code: '552-BD',   w: 45,  h: 300, d: 31.5 },               // row 23
    scent:  { code: 'ARO-EUCA', w: 60,  h: 140, d: 60,  fit: 'round' },  // row 24
    sign:   { code: '950-H',    w: 149, h: 79,  d: 8 },                  // row 25
    plaque: { code: '955-H',    w: 135, h: 135, d: 7 }                   // row 26
  },
  essential: {
    pail:   { code: '340-D',    w: 279, h: 262, d: 255, fit: 'round' },  // row 33
    ladle:  { code: '430-D',    w: 360, h: 48,  d: 96, fit: 'uniform' },                 // row 34
    thermo: { code: '221-THD',  w: 251, h: 136, d: 34 },                 // row 35
    timer:  { code: '553-D',    w: 67,  h: 340, d: 34 },                 // row 36
    // row 37 (R-100) repeats the signage size 8 x 149 x 79 by mistake; 50 x 50 x 60 from rows 51/65/79/93/107 is used.
    stone:  { code: 'R-100',    w: 50,  h: 60,  d: 50,  fit: 'round' },
    scent:  { code: 'ARO-EUCA', w: 60,  h: 140, d: 60,  fit: 'round' },  // row 38
    sign:   { code: '950-H',    w: 149, h: 79,  d: 8 },                  // row 39
    plaque: { code: '955-H',    w: 135, h: 135, d: 7 }                   // row 40
  },
  signature: {
    pail:     { code: '347',      w: 280, h: 225, d: 278, fit: 'round' }, // rows 46 / 60 (Kanto)
    ladle:    { code: '459',      w: 510, h: 48,  d: 130, fit: 'uniform' },               // rows 47 / 61 (Puro 51 cm)
    thermo:   { code: '225-TH',   w: 178, h: 178, d: 33 },                // rows 48 / 62
    timer:    { code: '554',      w: 65,  h: 340, d: 34 },                // rows 49 / 63 (Kanto)
    headrest: { code: '515',      w: 293, h: 58,  d: 275 },               // rows 50 / 64 (Wave; 275 along the wave)
    stone:    { code: 'R-100',    w: 50,  h: 60,  d: 50,  fit: 'round' }, // rows 51 / 65
    scent:    { code: 'ARO-EUCA', w: 60,  h: 140, d: 60,  fit: 'round' }, // rows 52 / 66
    sign:     { code: '950-H',    w: 149, h: 79,  d: 8 },                 // rows 53 / 67
    plaque:   { code: '955-H',    w: 135, h: 135, d: 7 }                  // rows 54 / 68
  },
  dragon: {
    pail:     { code: '342',      w: 300, h: 293, d: 273, fit: 'round' }, // rows 88 / 102
    ladle:    { code: '449',      w: 498, h: 79,  d: 101, fit: 'uniform' }, // rows 89 / 103 (length 498 drives; shape from the photo)
    thermo:   { code: '225-TH',   w: 178, h: 178, d: 33 },                // rows 90 / 104
    timer:    { code: '553',      w: 65,  h: 340, d: 34 },                // rows 91 / 105
    headrest: { code: '515',      w: 293, h: 58,  d: 275 },               // rows 92 / 106
    stone:    { code: 'R-100',    w: 50,  h: 60,  d: 50,  fit: 'round' }, // rows 93 / 107
    scent:    { code: 'ARO-EUCA', w: 60,  h: 140, d: 60,  fit: 'round' }, // rows 94 / 108
    sign:     { code: '950-H',    w: 149, h: 79,  d: 8 },                 // rows 95 / 109
    plaque:   { code: '955-H',    w: 135, h: 135, d: 7 }                  // rows 96 / 110
  }
};

// Scales a finished model (built in its own axes, before placement) so its outer box matches the real size.
// Bench items keep their base on y = 0; wall items keep their centre.
const ACC_WALL_ITEMS = ['thermo', 'timer', 'sign', 'plaque'];   // hung on a wall; every other item stands on a bench
function accFitSize(obj, setKey, item) {
  const s = ACC_SIZES[setKey] && ACC_SIZES[setKey][item];
  if (!s) return obj;
  // precise = measure the real vertices: a tilted model (the carved ladle) has a loose quick box that sits ~5 cm too low
  const box = new THREE.Box3().setFromObject(obj, true), size = box.getSize(new THREE.Vector3());
  if (size.x <= 0 || size.y <= 0 || size.z <= 0) return obj;
  let sx = s.w / 1000 / size.x, sy = s.h / 1000 / size.y, sz = s.d / 1000 / size.z;
  if (s.fit === 'round') sx = sz = Math.max(s.w, s.d) / 1000 / Math.max(size.x, size.z);
  if (s.fit === 'uniform') sx = sy = sz = s.w / 1000 / size.x;
  obj.scale.set(sx, sy, sz);
  if (ACC_WALL_ITEMS.includes(item)) return obj; // wall item (centred): done
  const wrap = new THREE.Group();               // bench item: put its lowest point exactly on y = 0
  obj.position.y = -box.min.y * sy;
  wrap.add(obj);
  return wrap;
}

const accTexCache = new Map();
const accMatCache = new Map();

function accMat(color, roughness = 0.72, metalness = 0) {
  const key = `${color}|${roughness}|${metalness}`;
  if (!accMatCache.has(key)) {
    accMatCache.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide }));
  }
  return accMatCache.get(key);
}

function accCanvasTex(key, w, h, draw) {
  if (accTexCache.has(key)) return accTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  accTexCache.set(key, t);
  return t;
}

function accPlane(parent, w, h, tex, x, y, z) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6 })
  );
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function accMesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Rectangle with chamfered corners, extruded along Z (depth), centred on the origin.
function accChamferGeo(w, h, c, depth) {
  const x = w / 2, y = h / 2;
  const s = new THREE.Shape();
  s.moveTo(-x + c, -y); s.lineTo(x - c, -y); s.lineTo(x, -y + c); s.lineTo(x, y - c);
  s.lineTo(x - c, y); s.lineTo(-x + c, y); s.lineTo(-x, y - c); s.lineTo(-x, -y + c);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
  g.translate(0, 0, -depth / 2);
  return g;
}

// ---- Canvas textures -------------------------------------------------
function accDialTex(kind) {
  return accCanvasTex('dial-' + kind, 256, 256, (ctx, w, h) => {
    const silver = kind !== 'sq';
    ctx.fillStyle = silver ? '#cdd1d4' : '#fbfaf5';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#222'; ctx.fillStyle = '#222';
    const cx = w / 2, cy = h / 2;
    const nums = kind === 'hygro' ? [0, 10, 20, 30, 40, 50] : [0, 20, 40, 60, 80, 100, 120];
    ctx.font = 'bold 15px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let i = 0; i <= 30; i++) {
      const a = Math.PI * 0.75 + (i / 30) * Math.PI * 1.5;
      const r1 = 104, r2 = i % 5 === 0 ? 92 : 98;
      ctx.lineWidth = i % 5 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    nums.forEach((n, i) => {
      const a = Math.PI * 0.75 + (i / (nums.length - 1)) * Math.PI * 1.5;
      ctx.fillText(String(n), cx + Math.cos(a) * 74, cy + Math.sin(a) * 74);
    });
    ctx.font = kind === 'sq' ? 'italic bold 30px serif' : 'bold 13px sans-serif';
    const title = kind === 'sq' ? 'Sauna' : kind === 'hygro' ? 'SAUNA HYGROMETER' : 'SAUNA THERMOMETER';
    ctx.fillText(title, cx, cy + 48);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(kind === 'hygro' ? '0 %' : '°C', cx, cy + 22);
    // needle
    const na = Math.PI * 0.75 + (kind === 'hygro' ? 0.3 : 0.62) * Math.PI * 1.5;
    ctx.lineWidth = 4; ctx.strokeStyle = '#111';
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(na) * 80, cy + Math.sin(na) * 80); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
  });
}

// Oval "SAUNA" sign as on the SAWO cabin renders: pale wood, thin darker edge, brown letters, a screw at each end.
function accSignTex() {
  // Redrawn 2026-12-09 to match the user's reference render: light beech board, flowing grain, laminated tan edge,
  // heavy laser-engraved block letters with a thin offset outline, two small screw holes.
  return accCanvasTex('sign-oval-v2', 1192, 632, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    c.fillStyle = '#cfae82'; c.fillRect(0, 0, w, h);
    const lg = c.createLinearGradient(0, 0, 0, h);                           // slightly lighter top, warmer bottom
    lg.addColorStop(0, 'rgba(235,212,176,0.55)'); lg.addColorStop(0.5, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(150,105,60,0.22)');
    c.fillStyle = lg; c.fillRect(0, 0, w, h);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {                                           // cathedral grain: long sweeping lines, darker + lighter
      const y = (i / 46) * h * 1.3 - h * 0.15, a = (rnd() - 0.5) * 70, b = (rnd() - 0.5) * 90;
      c.strokeStyle = i % 4 === 0 ? 'rgba(255,236,204,0.35)' : 'rgba(150,100,55,' + (0.12 + rnd() * 0.2).toFixed(2) + ')';
      c.lineWidth = 1 + rnd() * 3.2;
      c.beginPath(); c.moveTo(-10, y + rnd() * 40);
      c.bezierCurveTo(w * 0.25, y + a - 40, w * 0.55, y + b + 50, w + 10, y - a * 0.6 + 25); c.stroke();
    }
    for (let i = 0; i < 5; i++) {                                            // a few tighter figure lines
      const y = h * (0.12 + i * 0.07);
      c.strokeStyle = 'rgba(140,92,48,0.3)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(w * 0.12, y + 90); c.bezierCurveTo(w * 0.3, y - 30, w * 0.6, y - 10, w * 0.92, y + 120 - i * 14); c.stroke();
    }
    const snap = document.createElement('canvas'); snap.width = w; snap.height = h;   // plain wood, used to cut the gap round the letters
    snap.getContext('2d').drawImage(c.canvas, 0, 0);
    const woodPat = c.createPattern(snap, 'no-repeat');
    c.strokeStyle = '#d9a768'; c.lineWidth = 16;                              // laminated edge band
    c.beginPath(); c.ellipse(cx, cy, w / 2 - 6, h / 2 - 6, 0, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = 'rgba(120,76,36,0.35)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(cx, cy, w / 2 - 15, h / 2 - 15, 0, 0, Math.PI * 2); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'miter'; c.miterLimit = 3;
    c.font = '900 270px Impact, "Arial Black", "Helvetica Neue", Arial, sans-serif';
    const tx = cx, ty = cy + 4, tw = w * 0.74;
    c.strokeStyle = '#a5622f'; c.lineWidth = 22; c.strokeText('SAUNA', tx, ty, tw);   // thin outline, offset from the letters
    c.strokeStyle = woodPat; c.lineWidth = 14; c.strokeText('SAUNA', tx, ty, tw);    // wood gap between outline and fill
    const fg = c.createLinearGradient(0, ty - 120, 0, ty + 120);
    fg.addColorStop(0, '#a8602a'); fg.addColorStop(1, '#8c4c1f');
    c.fillStyle = fg; c.fillText('SAUNA', tx, ty, tw);                                 // engraved brown letters
    [w * 0.085, w * 0.915].forEach(x => {                                              // screw holes
      c.fillStyle = '#8a5a30'; c.beginPath(); c.arc(x, cy + 8, 20, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#4a2c14'; c.beginPath(); c.arc(x, cy + 10, 12, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#c99a62'; c.beginPath(); c.arc(x, cy + 8, 6, 0, Math.PI * 2); c.fill();
    });
  });
}

function accPlaqueTex() {
  return accCanvasTex('plaque', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#7b4a2a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('SAWO', 52, 24);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('ENJOY AN', 150, 52);
    ctx.fillText('AUTHENTIC', 150, 78);
    ctx.fillText('FINNISH SAUNA', 140, 104);
    ctx.strokeStyle = '#7b4a2a'; ctx.lineWidth = 4;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const x = 48 + c * 78, y = 160 + r * 62;
        ctx.beginPath(); ctx.arc(x, y - 16, 8, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y + 14); ctx.moveTo(x - 12, y); ctx.lineTo(x + 12, y); ctx.stroke();
        if (c < 2) { ctx.beginPath(); ctx.moveTo(x + 24, y); ctx.lineTo(x + 40, y); ctx.stroke(); }
      }
    }
  });
}

// Scent label, wraps ~260 degrees round the bottle (from the render study concepts/basic-set-render.html,
// approved by the user 2026-12-07). Front of the bottle = middle of the canvas.
function accLabelTex() {
  return accCanvasTex('scent-label-v2', 1800, 1000, (g, W, Hc) => {
    g.fillStyle = '#f4efe4'; g.fillRect(0, 0, W, Hc);
    g.strokeStyle = 'rgba(150,150,150,.25)'; g.lineWidth = 4;        // faint grey cloud shapes
    [[760, 520, 170], [1030, 450, 140], [980, 700, 150], [700, 760, 120]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); });
    const cx = W / 2;
    g.fillStyle = '#2b2622'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = '700 118px Georgia, "Times New Roman", serif'; g.fillText('SAWO', cx - 40, 205);
    g.font = '700 74px Arial, Helvetica, sans-serif'; g.fillText('SAUNA SCENT', cx, 320);
    g.fillStyle = 'rgba(70,70,70,.65)';                                 // small instruction text block
    for (let i = 0; i < 9; i++) g.fillRect(300, 380 + i * 30, 110 + (i * 37 % 60), 12);
    for (let i = 0; i < 4; i++) g.fillRect(300, 760 + i * 30, 120 - (i * 23 % 50), 12);
    g.fillStyle = '#3a332e'; g.beginPath(); g.ellipse(395, 145, 18, 30, -0.4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3c3a36'; g.lineWidth = 5; g.lineCap = 'round';      // eucalyptus sprig
    const stem = p => { g.beginPath(); g.moveTo(...p[0]); g.bezierCurveTo(...p[1], ...p[2], ...p[3]); g.stroke(); };
    stem([[880, 380], [900, 520], [930, 680], [990, 860]]);
    stem([[905, 520], [960, 560], [1000, 640], [1010, 720]]);
    const leaf = (x, y, len, ang, wid) => {
      g.save(); g.translate(x, y); g.rotate(ang);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.45, -wid, len, 0); g.quadraticCurveTo(len * 0.45, wid, 0, 0); g.stroke();
      g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.95, 0); g.stroke(); g.lineWidth = 5; g.restore();
    };
    leaf(900, 470, 230, 2.2, 32); leaf(915, 600, 260, 1.95, 30); leaf(950, 640, 250, 1.25, 28); leaf(1005, 700, 220, 1.4, 26); leaf(930, 740, 160, 2.4, 22);
    [[870, 380], [895, 360], [850, 395], [905, 395]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.stroke(); });
    g.fillStyle = '#4f8f4a'; g.font = '500 70px Arial, Helvetica, sans-serif'; g.fillText('EUCALYPTUS', cx, 935);
  });
}

// ---- Palette ---------------------------------------------------------
function accPalette(set, variant) {
  const black = variant === 'black';
  return {
    black,
    wood: accMat(black ? 0x17181a : set.wood, 0.78),
    woodDark: accMat(black ? 0x0c0d0f : new THREE.Color(set.wood).multiplyScalar(0.7).getHex(), 0.8),
    hoop: accMat(black ? 0x101113 : 0xdcb988, 0.7),
    pale: accMat(0xeed3a8, 0.7),
    steel: accMat(0xc9ced3, 0.28, 0.85),
    stone: accMat(0x7d8185, 0.95),
    amber: accMat(0x6b3b14, 0.25),
    cap: accMat(0x161616, 0.5),
    sand: accMat(0xf2efe6, 0.9),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, roughness: 0.05 }),
    tick: accMat(black ? 0xe9e4d8 : 0x2a1d12, 0.8)
  };
}

// ---- Item builders ---------------------------------------------------
// ---- Coopered pail (Basic / Essential / Traditional) -------------------------------------------------
// From the render study concepts/basic-set-render.html (approved by the user 2026-12-07). Sizes in metres,
// measured on the SAWO Basic set photo. The handle is the back stave carried on above the rim (one curved slab).
const ACC_PAIL = { rimR: 0.150, baseR: 0.122, h: 0.183, wall: 0.011, staves: 16, hoopY: 0.114, hoopR: 0.0085,
                   handleBaseW: 0.138, shoulderH: 0.045, neckW: 0.036, headR: 0.034, headY: 0.099 };

// Stave wood texture: fine vertical grain, each stave a slightly different tone, thin dark seams. Cached per colour.
function accStaveTex(hex, staves) {
  const c = new THREE.Color(hex), base = [c.r * 255, c.g * 255, c.b * 255];
  const rgba = (d, a) => `rgba(${base.map(v => Math.max(0, Math.min(255, Math.round(v + d)))).join(',')},${a})`;
  return accCanvasTex('stave-' + hex + '-' + staves, 1024, 512, (g, W, H) => {
    let seed = 1234567; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.fillStyle = rgba(0, 1); g.fillRect(0, 0, W, H);
    for (let s = 0; s < staves; s++) { g.fillStyle = rgba((rnd() - 0.5) * 22, 0.5); g.fillRect(s * W / staves, 0, W / staves, H); }
    for (let i = 0; i < 260; i++) {
      const x0 = rnd() * W, amp = 1 + rnd() * 4, ph = rnd() * 6, dark = rnd() < 0.7;
      g.strokeStyle = dark ? rgba(-55, 0.05 + rnd() * 0.15) : rgba(28, 0.05 + rnd() * 0.1); g.lineWidth = 0.6 + rnd() * 1.4;
      g.beginPath(); for (let y = 0; y <= H; y += 16) { const x = x0 + Math.sin(y * 0.004 + ph) * amp; y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
    for (let s = 0; s < staves; s++) { g.fillStyle = rgba(-60, 0.3); g.fillRect(s * W / staves - 1, 0, 1.5, H); }
  });
}

// Handle = curved slab on the pail's cone, meshed as a grid so it bends with the wall. Back of the pail = -Z.
function accPailHandleGeo(D, rAt, rt) {
  const H = D.h, t = D.wall, bw = D.handleBaseW / 2, nw = D.neckW / 2, hr = D.headR, hy = D.headY, shH = D.shoulderH, top = hy + hr;
  const smax = (a, b, k) => { const q = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + q * q * k / 4; };
  const Wd = h => {
    const c = Math.abs(h - hy) < hr ? Math.sqrt(hr * hr - (h - hy) ** 2) : 0;
    if (h > hy) return c;
    return smax(h < shH ? nw + (bw - nw) * Math.pow(1 - h / shH, 2.2) : nw, c, 0.014);
  };
  const pos = [], uv = [], idx = [], M = 90, N = 20, h0 = 0.0015;
  const V = (s, h, d) => { const y = H + h, r = rAt(y) - t * (1 - d), th = s / rt;
    pos.push(r * Math.sin(th), y, -r * Math.cos(th)); uv.push(0.5 + s / (2 * Math.PI * rt), y / (H + top)); };
  const rows = [];
  for (let i = 0; i <= M; i++) { const h = h0 + (top - h0) * Math.sin(i / M * Math.PI / 2); rows.push([h, Math.max(Wd(h), 1e-4)]); }
  [1, 0].forEach(d => {
    const b = pos.length / 3;
    rows.forEach(([h, w]) => { for (let j = 0; j <= N; j++) V(-w + 2 * w * j / N, h, d); });
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) {
      const p = b + i * (N + 1) + j, q = p + 1, r = p + N + 1, s = r + 1;
      if (d === 1) idx.push(p, r, q, q, r, s); else idx.push(p, q, r, q, s, r);
    }
  });
  [-1, 1].forEach(side => {
    const b = pos.length / 3;
    rows.forEach(([h, w]) => { V(side * w, h, 1); V(side * w, h, 0); });
    for (let i = 0; i < M; i++) { const o = b + i * 2; if (side < 0) idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); else idx.push(o, o + 2, o + 1, o + 2, o + 3, o + 1); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

// Plastic lining for every other pail, the same as the Dragon pail's (user's reference, 2026-12-08): it runs down the
// wall and rounds into a deep floor, so it reads as a coating and not as water. rIn(y) = inner wall radius, metres.
function accAddPailLiner(g, black, rIn, yTop, yFloor, tint, edge) {   // tint = optional liner colour (Essential), edge = its white top edge
  const mat = new THREE.MeshStandardMaterial({ color: black ? 0x1c1c1e : (tint || ACC_PAIL_DRAGON.liner), roughness: black ? 0.2 : 0.28,
    side: THREE.DoubleSide, envMap: accSteelEnvTex(), envMapIntensity: black ? 0.6 : (tint ? 0.15 : 0.34),
    emissive: tint && !black ? tint : 0xffffff, emissiveIntensity: black ? 0.008 : (tint ? 0.45 : 0) });
  const pts = [[rIn(yTop) + 0.0006, yTop], [rIn(yTop) - 0.0031, yTop - 0.0017], [rIn(yFloor + 0.0098) - 0.0042, yFloor + 0.0098],
               [rIn(yFloor + 0.0042) - 0.0126, yFloor], [0, yFloor]].map(([r, y]) => new THREE.Vector2(r, y));
  accMesh(g, new THREE.LatheGeometry(pts, 112), mat);
  if (edge && !black) {                                   // thin white edge where the lining meets the rim
    const em = new THREE.MeshStandardMaterial({ color: edge, roughness: 0.4, side: THREE.DoubleSide, emissive: edge, emissiveIntensity: 0.6 });
    const ep = [[rIn(yTop) + 0.0008, yTop + 0.0004], [rIn(yTop) - 0.0031, yTop - 0.0017], [rIn(yTop - 0.007) - 0.0036, yTop - 0.007]].map(([r, y]) => new THREE.Vector2(r, y));
    accMesh(g, new THREE.LatheGeometry(ep, 112), em);
  }
}

const ACC_PAIL_FILL = 0.85;     // emissive fill for sets with their own pail colour (set.pailWood); measured lit wall about 141,81,30 vs swatch 139,90,43
const ACC_PAIL_DIFFUSE = 0.3;   // and how much of the (orange) cabin light the wall still takes, for shading
// set.wood = stave colour (different per set); set.pailWood overrides it for the pail only
function accBuildCooperedPail(P, set) {
  const D = ACC_PAIL, g = new THREE.Group(), H = D.h, t = D.wall, rb = D.baseR, rt = D.rimR;
  const rAt = y => rb + (rt - rb) * (y / H);
  // set.pailWood = pail-only colour as a real sRGB colour (Traditional: the cedar swatch). accStaveTex reads a colour's LINEAR values as
  // if they were sRGB (everything comes out darker and redder), so for pailWood the hex is converted so that the texture is the true colour.
  const own = set.pailWood && !P.black;
  const woodHex = P.black ? 0x17181a : own
    ? new THREE.Color().setRGB(((set.pailWood >> 16) & 255) / 255, ((set.pailWood >> 8) & 255) / 255, (set.pailWood & 255) / 255, THREE.LinearSRGBColorSpace).getHex()
    : set.wood;
  const staveMap = accStaveTex(woodHex, D.staves);
  // A fill (emissive) keeps the true hue: the warm cabin light, which also comes from behind, would turn this wall red-black.
  const mat = new THREE.MeshStandardMaterial(Object.assign({ map: staveMap, roughness: 0.62 },
    own ? { emissive: 0xffffff, emissiveMap: staveMap, emissiveIntensity: ACC_PAIL_FILL, color: new THREE.Color().setScalar(ACC_PAIL_DIFFUSE) } : {}));
  const prof = [[0, 0], [rb - 0.006, 0], [rb, 0.006], [rt, H], [rt - 0.002, H + 0.0015], [rt - t + 0.002, H + 0.0015], [rt - t, H], [rAt(0.02) - t, 0.02], [0, 0.02]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  accMesh(g, new THREE.LatheGeometry(prof, 72), mat);
  // hoops: bent-wood bands, paler than the staves. set.pailRings = 2 puts one high and one low, as on the SAWO Wooden Pail Classic render
  // hoop wood with grain running round the ring (user's close-up of the render: warm wood, not cream). Base is darker than the target
  // because the fill + cabin light lift and pale it (lit about 205,177,138).
  const ringBase = set.ringBase || [198, 165, 122];   // per-set ring colour (Traditional is browner)
  const hoopTex = () => accCanvasTex('hoop-grain-' + ringBase.join('-'), 1024, 128, (g, W, H) => {
    let seed = 987654; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const c = d => `rgb(${ringBase.map(v => Math.max(0, Math.min(255, Math.round(v + d)))).join(',')})`;
    g.fillStyle = c(0); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i++) {                        // broad tone bands along the ring
      g.fillStyle = c((rnd() - 0.5) * 26); g.globalAlpha = 0.5; g.fillRect(0, rnd() * H, W, 3 + rnd() * 14);
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 160; i++) {                       // fine grain lines
      const y0 = rnd() * H, amp = 0.5 + rnd() * 2.5, f = 0.002 + rnd() * 0.006, ph = rnd() * 6;
      g.strokeStyle = c(rnd() < 0.7 ? -34 : 22); g.globalAlpha = 0.12 + rnd() * 0.3; g.lineWidth = 0.6 + rnd() * 1.6;
      g.beginPath(); for (let x = 0; x <= W; x += 16) { const y = y0 + Math.sin(x * f + ph) * amp; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
    g.globalAlpha = 1;
  });
  const hoopMat = (own || (set.pailRings === 2 && !P.black))   // the Essential ring wood also on sets whose pail wood is their own (Basic)
    ? new THREE.MeshStandardMaterial({ map: hoopTex(), color: new THREE.Color().setScalar(ACC_PAIL_DIFFUSE), emissive: 0xffffff, emissiveMap: hoopTex(), emissiveIntensity: ACC_PAIL_FILL, roughness: 0.55 })
    : new THREE.MeshStandardMaterial({ color: new THREE.Color(woodHex).lerp(new THREE.Color(0xf2dcb4), 0.35), roughness: 0.5 });
  // band with a softly rounded (super-elliptic) section that follows the cone: almost round, a little flattened, as on the render
  const bandGeo = (hy, hh, th, p) => {
    const pts = [], n = 28, yb = hy - hh / 2;
    for (let i = 0; i <= n; i++) {
      const t = -1 + 2 * i / n, d = th * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), p)), 1 / p), y = hy + t * hh / 2;
      pts.push(new THREE.Vector2(rAt(y) + d - 0.002, y));
    }
    return new THREE.LatheGeometry(pts, 96);
  };
  (set.pailRings === 2 ? [0.74 * H, 0.21 * H] : [D.hoopY]).forEach(hy => {
    if (set.pailRings === 2) accMesh(g, bandGeo(hy, 0.030, 0.0095, 2.4), hoopMat);
    else { const hoop = accMesh(g, new THREE.TorusGeometry(rAt(hy) + D.hoopR * 0.55, D.hoopR, 14, 96), hoopMat, 0, hy, 0); hoop.rotation.x = Math.PI / 2; }
  });
  accMesh(g, accPailHandleGeo(D, rAt, rt), mat);
  accAddPailLiner(g, P.black, y => rAt(y) - t, H - 0.025, 0.024, set.linerColor, set.linerEdge);
  return g;
}

// ---- Dragon pail 342 (staved tub + liner + one bent flat handle) ----------------------------------------
// Matched to the user's two SAWO renders (2026-12-08): proportions come from a camera fit on the single-pail render.
// All shape values are in rim radii (R). The handle is one flat laminated strip: it runs down the OUTSIDE of the back
// stave almost to the bottom, rises past the rim, bends over and ends in a flat arm just past the pail's centre.
// Built with the handle toward -X; buildAccessorySet turns it by rotY so it sits back-left as in the render.
const ACC_PAIL_DRAGON = { R: 0.1395, H: 1.229, rb: 0.774, wall: 0.09, chamfer: 0.014, staves: 28, linerDrop: 0.18,
  stripT: 0.106, stripW: 0.274, stripY0: 0.04, bend1: 0.35, bend2: 0.76, armX: 0.113, armEnd: -0.135, top: 2.092,
  rotY: -0.456, wood: 0xaa978b, liner: 0x7c7c88, fill: 0.2, fillTint: 0xffd2ac };

// Oak-like grain, running along the texture's V. staves > 0: tone step + seam per stave; staves 0: laminated strip.
function accOakTex(key, hex, staves) {
  const c = new THREE.Color(hex).convertLinearToSRGB(), base = [c.r * 255, c.g * 255, c.b * 255];
  const dark = base[0] < 60;                                   // black stain: the grain stays faint
  return accCanvasTex('oak-' + key + '-' + hex, staves ? 2048 : 256, 1024, (g, W, H) => {
    let seed = 7654321; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const k = dark ? 0.22 : 1;
    const rgba = (d, a) => `rgba(${base.map(v => Math.max(0, Math.min(255, Math.round(v + d * k)))).join(',')},${a})`;
    g.fillStyle = rgba(0, 1); g.fillRect(0, 0, W, H);
    const line = (x0, amp, freq, ph, w, style, y0 = 0, y1 = H, drift = 0) => {
      g.strokeStyle = style; g.lineWidth = w;
      [-W, 0, W].forEach(off => {                              // wraps round the seam of the lathe
        if (x0 + off < -80 || x0 + off > W + 80) return;
        g.beginPath();
        for (let y = y0; y <= y1; y += 8) {
          const x = x0 + off + Math.sin(y * freq + ph) * amp + drift * (y - y0);
          y > y0 ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      });
    };
    const n = staves || 1, sw = W / n;
    for (let s = 0; s < n; s++) {
      const x = s * sw;
      if (staves) { g.fillStyle = rgba((rnd() - 0.5) * 30, 0.55); g.fillRect(x, 0, sw, H); }
      // flame figure: a few nested pointed arches in some staves
      if (staves && rnd() < 0.6) {
        const cx = x + sw * (0.25 + rnd() * 0.5), peak = rnd() * H * 0.6, light = rnd() < 0.5;
        for (let j = 0; j < 5; j++) {
          const hw = 5 + j * sw * 0.09, top = peak + j * 55;
          g.strokeStyle = light ? rgba(46, 0.34) : rgba(-40, 0.26); g.lineWidth = 2.5 + rnd() * 3;
          g.beginPath(); g.moveTo(cx - hw, H); g.bezierCurveTo(cx - hw * 0.8, top + 220, cx - 4, top + 40, cx, top);
          g.bezierCurveTo(cx + 4, top + 40, cx + hw * 0.8, top + 220, cx + hw, H); g.stroke();
        }
      }
    }
    const lines = staves ? 620 : 70;
    for (let i = 0; i < lines; i++) {
      const light = rnd() < 0.38;
      line(rnd() * W, 1 + rnd() * 5, 0.003 + rnd() * 0.006, rnd() * 6, 0.7 + rnd() * 1.8,
           light ? rgba(48, 0.18 + rnd() * 0.26) : rgba(-46, 0.1 + rnd() * 0.2), 0, H, (rnd() - 0.5) * 0.02);
    }
    // short pores and light flecks
    for (let i = 0; i < (staves ? 5200 : 500); i++) {
      const y = rnd() * H, light = rnd() < 0.5;
      line(rnd() * W, 0, 0, 0, 0.8 + rnd() * 1.3, light ? rgba(56, 0.34) : rgba(-52, 0.24), y, y + 8 + rnd() * 22, (rnd() - 0.5) * 0.3);
    }
    if (staves) for (let s = 0; s < n; s++) line(s * sw, 0, 0, 0, 1.6, rgba(-55, 0.35));
    else [0.2, 0.43, 0.66, 0.85].forEach(f => line(f * W, 0.6, 0.004, f * 9, 2, rgba(-55, 0.35)));   // glue lines
  });
}

// Side profile of the handle's centre line, [radius, height] in R.
function accDragonStripLine(D) {
  const rAt = y => D.rb + (1 - D.rb) * (y / D.H), inset = D.stripT / 2 - 0.011;   // 0.011 = flat strip on a round wall
  const pts = [];
  for (let i = 0; i <= 12; i++) { const y = D.stripY0 + (D.H - D.stripY0) * i / 12; pts.push([rAt(y) + inset, y]); }
  const p0 = pts[pts.length - 1], len = Math.hypot(1 - D.rb, D.H), ya = D.top - D.stripT / 2;
  const p1 = [p0[0] + D.bend1 * (1 - D.rb) / len, p0[1] + D.bend1 * D.H / len];
  const p2 = [D.armX + D.bend2, ya], p3 = [D.armX, ya];
  for (let i = 1; i <= 56; i++) {
    const u = i / 56, v = 1 - u, b = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    pts.push([0, 1].map(k => b[0] * p0[k] + b[1] * p1[k] + b[2] * p2[k] + b[3] * p3[k]));
  }
  pts.push([D.armEnd, ya]);
  return pts;
}

// Rectangular section swept along the profile. Group 0 = the four long faces, group 1 = the two end cuts.
function accDragonStripGeo(D) {
  const R = D.R, line = accDragonStripLine(D), ht = D.stripT / 2, hw = D.stripW / 2 * R;
  const outer = [], inner = [], dist = [];
  let L = 0;
  line.forEach(([r, y], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const dr = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dr, dy), nr = dy / n, ny = -dr / n;
    outer.push([-(r + nr * ht) * R, (y + ny * ht) * R]);        // handle side = -X
    inner.push([-(r - nr * ht) * R, (y - ny * ht) * R]);
    if (i) L += Math.hypot(r - line[i - 1][0], y - line[i - 1][1]) * R;
    dist.push(L);
  });
  const pos = [], uv = [], idx = [];
  const face = (A, za, B, zb, u0, u1) => {
    const b = pos.length / 3;
    A.forEach((p, i) => {
      pos.push(p[0], p[1], za, B[i][0], B[i][1], zb);
      uv.push(u0, dist[i] * 2.4, u1, dist[i] * 2.4);
    });
    for (let i = 0; i < A.length - 1; i++) { const o = b + i * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  };
  face(outer, hw, outer, -hw, 0, 1);
  face(inner, -hw, inner, hw, 0, 1);
  face(inner, hw, outer, hw, 0, 0.5);
  face(outer, -hw, inner, -hw, 0, 0.5);
  const sides = idx.length;
  [0, line.length - 1].forEach((i, end) => {
    const b = pos.length / 3, o = outer[i], n = inner[i];
    pos.push(n[0], n[1], hw, o[0], o[1], hw, n[0], n[1], -hw, o[0], o[1], -hw);
    uv.push(0, 0, 0.4, 0, 0, 0.03, 0.4, 0.03);
    if (end) idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); else idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.addGroup(0, sides, 0); geo.addGroup(sides, idx.length - sides, 1);
  geo.computeVertexNormals();
  return geo;
}

function accBuildDragonPail(P) {
  const D = ACC_PAIL_DRAGON, g = new THREE.Group(), R = D.R, H = D.H, t = D.wall, c = D.chamfer;
  const rAt = y => D.rb + (1 - D.rb) * (y / H);
  const hex = P.black ? 0x313134 : D.wood;
  const finish = P.black
    ? { roughness: 0.3, envMap: accSteelEnvTex(), envMapIntensity: 0.45, emissive: 0xffffff, emissiveIntensity: 0.009 }
    : { roughness: 0.52, emissive: D.fillTint, emissiveIntensity: D.fill };     // fill: the cabin light comes from behind
  const wood = (map, extra) => new THREE.MeshStandardMaterial(Object.assign({ map, emissiveMap: P.black ? null : map }, finish, extra));
  const body = wood(accOakTex('stave', hex, D.staves));
  // one lathe per face so the rim edges stay crisp; V follows the profile length
  const lathe = (pts, mat, v0 = 0, v1 = 1) => {
    const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * R, y * R)), 112);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + (v1 - v0) * uv.getY(i));
    accMesh(g, geo, mat);
  };
  lathe([[0, 0], [D.rb - c, 0]], body, 0, 0.2);
  lathe([[D.rb - c, 0], [rAt(c), c]], body, 0, 0.02);
  lathe([[rAt(c), c], [rAt(H - c), H - c]], body);
  lathe([[1, H - c], [1 - c, H]], body, 0.96, 0.98);
  lathe([[1 - c, H], [1 - t + c, H]], body, 0.9, 0.96);
  lathe([[1 - t + c, H], [rAt(H - c) - t, H - c]], body, 0.96, 0.98);
  const yl = H - D.linerDrop;
  const inside = wood(body.map, { color: 0xc2c2c2, emissiveIntensity: P.black ? 0.006 : D.fill * 0.5 });   // inner wall sits in its own shade
  lathe([[rAt(H - c) - t, H - c], [rAt(yl - 0.02) - t, yl - 0.02]], inside, 0.8, 0.95);
  // liner: satin plastic insert sitting below the wooden rim
  const liner = new THREE.MeshStandardMaterial({ color: P.black ? 0x1c1c1e : D.liner, roughness: P.black ? 0.2 : 0.28,
    side: THREE.DoubleSide, envMap: accSteelEnvTex(), envMapIntensity: P.black ? 0.6 : 0.34,
    emissive: 0xffffff, emissiveIntensity: P.black ? 0.008 : 0 });
  const ri = y => rAt(y) - t;
  lathe([[ri(yl) + 0.004, yl], [ri(yl) - 0.022, yl - 0.012], [ri(0.2) - 0.03, 0.2], [ri(0.16) - 0.09, 0.13], [0, 0.13]], liner);
  const strip = accOakTex('strip', hex, 0);
  strip.wrapS = strip.wrapT = THREE.RepeatWrapping;
  accMesh(g, accDragonStripGeo(D), [wood(strip, { side: THREE.DoubleSide }),
    wood(strip, { side: THREE.DoubleSide, color: 0xcfc4ba })]);
  return g;
}

// ---- Signature pail 347 (slanted rim, slot handle through the back wall) --------------------------------
// Matched to the user's SAWO renders (2026-12-08): proportions come from a camera fit on the single-pail render.
// Shape values are in R (radius at the mean rim height H). The rim is a slanted plane through the cone, highest at
// the back (-Z); the slot sits under the highest point. buildAccessorySet turns it by rotY as in the render.
const ACC_PAIL_SIG = { R: 0.136, H: 1.453, rb: 0.738, slope: 0.343, wall: 0.086, chamfer: 0.012,
  slotY: 1.08, slotH: 0.222, slotW: 0.76, linerY: 0.94, rotY: 0.52,
  wood: 0xd0b293, black: 0x37383e, fill: 0.2, fillTint: 0xffd2ac, rimTint: 0xffffff };  // wood tuned so the lit pail matches the Essential pail (lit 200,163,119), user 2026-12-08; was 0xf7b050 (Wave Headrest match), before that the Dragon 0xaa978b

// Smooth pale wood: soft vertical grain with a few long figure lines, no stave seams.
function accAshTex(hex) {
  const c = new THREE.Color(hex).convertLinearToSRGB(), base = [c.r * 255, c.g * 255, c.b * 255];
  const dark = base[0] < 80;
  return accCanvasTex('ash-' + hex, 2048, 1024, (g, W, H) => {
    let seed = 24681357; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const rgba = (r, gr, b, a) => `rgba(${[r, gr, b].map((d, i) => Math.max(0, Math.min(255, Math.round(base[i] + d)))).join(',')},${a})`;
    const grainDark = a => dark ? rgba(-22, -22, -22, a) : rgba(-14, -26, -56, a);
    const grainLight = a => dark ? rgba(30, 30, 32, a) : rgba(20, 18, 12, a);
    g.fillStyle = rgba(0, 0, 0, 1); g.fillRect(0, 0, W, H);
    const line = (x0, amp, freq, ph, w, style, drift, y0 = 0, y1 = H) => {
      g.strokeStyle = style; g.lineWidth = w;
      [-W, 0, W].forEach(off => {                              // wraps round the seam
        if (x0 + off < -90 || x0 + off > W + 90) return;
        g.beginPath();
        for (let y = y0; y <= y1; y += 8) {
          const x = x0 + off + Math.sin(y * freq + ph) * amp + drift * (y - y0);
          y > y0 ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      });
    };
    for (let i = 0; i < 46; i++) line(rnd() * W, rnd() * 9, 0.002 + rnd() * 0.004, rnd() * 6, 18 + rnd() * 50,
      rnd() < 0.5 ? grainDark(0.07) : grainLight(0.12), (rnd() - 0.5) * 0.05);              // broad tone bands
    for (let i = 0; i < 150; i++) {                            // growth lines, in small bundles
      const x = rnd() * W, amp = 2 + rnd() * 9, f = 0.003 + rnd() * 0.005, ph = rnd() * 6, drift = (rnd() - 0.5) * 0.06;
      const y0 = rnd() < 0.5 ? 0 : rnd() * H * 0.5, y1 = rnd() < 0.5 ? H : y0 + H * (0.3 + rnd() * 0.5);
      for (let j = 0; j < 2 + rnd() * 3; j++) line(x + j * (5 + rnd() * 5), amp, f, ph, 1.2 + rnd() * 2.6, grainDark(0.18 + rnd() * 0.26), drift, y0, y1);
    }
    for (let i = 0; i < 2600; i++) { const y = rnd() * H; line(rnd() * W, 0, 0, 0, 1, grainDark(0.18), (rnd() - 0.5) * 0.12, y, y + 10 + rnd() * 20); }
  });
}

function accBuildSignaturePail(P) {
  const D = ACC_PAIL_SIG, g = new THREE.Group(), R = D.R, H = D.H, t = D.wall, c = D.chamfer;
  const taper = (1 - D.rb) / H, rOut = y => D.rb + taper * y, rIn = y => rOut(y) - t;
  // height of the slanted rim plane where it meets a cone of base radius b, at angle th (th = PI is the back)
  const rimY = (th, b, drop = 0) => { const k = -D.slope * Math.cos(th); return (H - drop + k * b) / (1 - k * taper); };
  const topMax = rimY(Math.PI, D.rb);

  // columns round the pail, denser across the slot so its round ends stay smooth
  const half = D.slotW / 2, endA = (D.slotH / 2) / rOut(D.slotY), ths = [];
  for (let i = 0; i <= 160; i++) ths.push(i / 160 * Math.PI * 2);
  for (let i = 0; i <= 16; i++) {
    const e = half - endA + endA * Math.sin(i / 16 * Math.PI / 2);
    ths.push(Math.PI - e, Math.PI + e);
  }
  ths.sort((a, b) => a - b);
  const slotHalfH = th => {                                    // half height of the opening at this angle
    const u = Math.abs(th - Math.PI);
    if (u > half + 1e-9) return 0;
    const q = Math.max(0, u - (half - endA)) / endA;
    return D.slotH / 2 * Math.sqrt(Math.max(0, 1 - q * q));
  };
  const slotMid = th => D.slotY + 0.012 * Math.cos((th - Math.PI) / half * Math.PI / 2);   // gently arched

  // a band between two curves th -> [radius, height]; flip turns its face round
  const band = (A, B, mat, opt = {}) => {
    const pos = [], uv = [], nor = [], col = [], idx = [], rows = opt.rows || 1, cols = opt.cols || ths;
    cols.forEach(th => {
      const a = A(th), b = B(th), sn = Math.sin(th), cs = Math.cos(th);
      for (let j = 0; j <= rows; j++) {
        const r = a[0] + (b[0] - a[0]) * j / rows, y = a[1] + (b[1] - a[1]) * j / rows;
        pos.push(r * sn * R, y * R, r * cs * R);
        uv.push(th / (Math.PI * 2), y / topMax);
        if (opt.cone) { const l = Math.hypot(1, taper) * opt.cone; nor.push(sn / l, -taper / l, cs / l); }
        if (opt.shade) { const s = opt.shade(y, th); col.push(s, s, s); }
      }
    });
    for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < rows; j++) {
      const p = i * (rows + 1) + j, q = p + rows + 1;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (col.length) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    if (nor.length) geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); else geo.computeVertexNormals();
    return accMesh(g, geo, mat);
  };

  const map = accAshTex(P.black ? D.black : D.wood);
  const wood = extra => new THREE.MeshStandardMaterial(Object.assign({ map }, P.black
    ? { roughness: 0.36, envMap: accSteelEnvTex(), envMapIntensity: 0.4, emissive: 0xb8c4ff, emissiveIntensity: 0.012 }
    : { roughness: 0.55, emissive: D.fillTint, emissiveMap: map, emissiveIntensity: D.fill }, extra));
  const outer = wood(), rim = wood({ color: P.black ? 0xd6d2cc : D.rimTint });
  const inner = wood({ vertexColors: true, emissiveIntensity: P.black ? 0.005 : D.fill * 0.6 });
  // inside gets darker toward the floor, most under the high back wall
  const shade = (y, th) => 1 - (0.3 + 0.22 * Math.max(0, -Math.cos(th - 0.5))) * Math.max(0, 1 - (y - D.linerY) / 0.8);

  const lo = th => slotMid(th) - slotHalfH(th), hi = th => slotMid(th) + slotHalfH(th);
  const topOut = th => { const y = rimY(th, D.rb, c); return [rOut(y), y]; };
  const lipOut = th => { const y = rimY(th, D.rb - c); return [rOut(y) - c, y]; };
  const lipIn = th => { const y = rimY(th, D.rb - t + c); return [rIn(y) + c, y]; };
  const topIn = th => { const y = rimY(th, D.rb - t, c); return [rIn(y), y]; };
  const at = (r, y) => th => [r(y(th)), y(th)];

  band(() => [D.rb - c, 0], () => [rOut(c), c], outer);
  band(() => [rOut(c), c], at(rOut, lo), outer, { cone: 1 });
  band(at(rOut, hi), topOut, outer, { cone: 1 });
  band(topOut, lipOut, rim);
  band(lipOut, lipIn, rim);
  band(lipIn, topIn, rim);
  band(at(rIn, lo), () => [rIn(D.linerY - 0.02), D.linerY - 0.02], inner, { shade, rows: 2 });
  band(topIn, at(rIn, hi), inner, { shade, rows: 8 });
  // the cut faces of the slot
  const cols = ths.filter(th => Math.abs(th - Math.PI) <= half + 1e-9);
  band(at(rOut, lo), at(rIn, lo), rim, { cols });
  band(at(rIn, hi), at(rOut, hi), rim, { cols });
  // bottom, and the plastic lining (same as the Dragon pail)
  band(() => [0, 0], () => [D.rb - c, 0], outer);
  accAddPailLiner(g, P.black, y => rIn(y / R) * R, D.linerY * R, 0.018);
  return g;
}

function accBuildPail(P, style, set) {
  if (style === 'coopered' && set) return accBuildCooperedPail(P, set);
  if (style === 'bail') return accBuildDragonPail(P);
  if (style === 'modern') return accBuildSignaturePail(P);
  const g = new THREE.Group();
  const d = { rt: 0.150, rb: 0.125, h: 0.20 };
  accMesh(g, new THREE.CylinderGeometry(d.rt, d.rb, d.h, 40, 1, true), P.wood, 0, d.h / 2, 0);
  accMesh(g, new THREE.CylinderGeometry(d.rb, d.rb, 0.014, 40), P.wood, 0, 0.012, 0);

  if (style === 'coopered') {
    const hy = 0.075;
    const r = d.rb + (d.rt - d.rb) * (hy / d.h);
    const hoop = accMesh(g, new THREE.TorusGeometry(r + 0.003, 0.008, 8, 48), P.hoop, 0, hy, 0);
    hoop.rotation.x = Math.PI / 2;
    // upright paddle handle at the back rim
    const pts = [new THREE.Vector2(-0.03, 0), new THREE.Vector2(0.03, 0)];
    const cy = 0.15, cr = 0.058;
    const a0 = Math.atan2(0.1004 - cy, 0.03);
    for (let i = 0; i <= 24; i++) {
      const a = a0 + (i / 24) * (Math.PI - 2 * a0);
      pts.push(new THREE.Vector2(Math.cos(a) * cr, cy + Math.sin(a) * cr));
    }
    const shape = new THREE.Shape(pts);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false });
    geo.translate(0, 0, -0.006);
    accMesh(g, geo, P.wood, 0, d.h - 0.02, -(d.rt - 0.02));
  }
  return g;
}

// ---- Carved wooden ladle (Basic / Essential / Traditional) -------------------------------------------
// From the render study concepts/basic-set-render.html (approved by the user 2026-12-07). ONE carved piece: egg bowl with
// a flat rim and a deep cup, concave neck, squarish handle widening to a rounded end with a hanging hole, wrap turns, SAWO burnt in.
// Loft of closed superellipse rings along X (0 = bowl tip, +X = handle end); the cup is carved out of the top half.
// 430 ladle (Basic / Essential / Traditional), rebuilt 2026-12-08 from the user's SAWO photo + line drawing, 360 mm. Metres.
// half = half width, deep = thickness below the top face, both as [distance from the bowl tip, value].
const ACC_LADLE = { length: 0.36, handleW: 0.028, handleT: 0.028, rimT: 0.010, rise: 0.05, wrapAt: 0.147, wrapLen: 0.013, wrapTurns: 5, wrapT: 0.0016,
  wrapCols: ['#8a6128', '#d3ab62', '#f0d596'], holeR: 0, twoToneAt: 0.22, labelAt: 0.169, labelZ: 0.0062,
  cupX: 0.057, cupL: 0.100, cupW: 0.072, cupD: 0.040,
  half: [[0.055, 0.0465], [0.072, 0.0450], [0.088, 0.0385], [0.100, 0.0305], [0.112, 0.0228], [0.126, 0.0165], [0.140, 0.0134], [0.158, 0.0134], [0.200, 0.0146], [0.260, 0.0161], [0.320, 0.0178], [0.360, 0.0186]],
  deep: [[0.055, 0.0500], [0.075, 0.0470], [0.095, 0.0380], [0.115, 0.0290], [0.140, 0.0244], [0.160, 0.0250], [0.220, 0.0268], [0.320, 0.0290], [0.360, 0.0270]] };
// Signature ladle (SAWO photo): round deep bowl with a pouring spout, long thin handle, light handle end, wrap + SAWO + hole.
const ACC_LADLE_SIG = { length: 0.51, bowlL: 0.112, bowlW: 0.108, bowlH: 0.066, cupD: 0.054, rimW: 0.008, rimT: 0.008,
  handleW: 0.018, handleT: 0.013, flare: 0.1, neckSoft: 0.05, rise: 0.12, wrapAt: 0.158, wrapLen: 0.014, wrapTurns: 5, wrapT: 0.0012, holeR: 0.0035,
  spout: 0.026, spoutDx: -0.01, spoutSig: 0.016, twoToneAt: 0.30, toneA: 0.8, toneB: 1.22, woodMix: 0.4, wrapCols: ['#bf9a5c', '#e2c88e', '#f2e2b4'] };
// Smooth curve through [x, value] points (Catmull-Rom).
function accLadleCurve(P, x) {
  let i = 0; while (i < P.length - 2 && x > P[i + 1][0]) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], h = p2[0] - p1[0];
  const t = Math.min(1, Math.max(0, (x - p1[0]) / h)), m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * h, m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * h;
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (3 * t2 - 2 * t3) * p2[1] + (t3 - t2) * m2;
}
// Same interface as accLadleShape, for a ladle given as measured width / thickness profiles (the 430).
function accLadleShapeProf(L) {
  const len = L.length, xc = L.half[0][0], bw = L.half[0][1], endR = 0.020;
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const round = x => Math.sqrt(Math.max(0, 1 - Math.pow((x - xc) / xc, 2)));   // elliptical bowl tip
  const plan = x => {
    let a = x < xc ? bw * round(x) : accLadleCurve(L.half, x);
    const t = (x - (len - endR)) / endR;
    if (t > 0) a *= Math.pow(Math.max(0, 1 - Math.pow(t, 3)), 1 / 3);           // squarish rounded handle end
    return a;
  };
  const Dtot = x => x < xc ? L.rimT + (L.deep[0][1] - L.rimT) * round(x) : accLadleCurve(L.deep, x);
  const rise = Math.tan(L.rise), x0 = 0.105, e = 0.05;
  const Ytop = x => { const d = x - x0; return d <= 0 ? 0 : (d < e ? rise * d * d / (2 * e) : rise * (d - e / 2)); };
  const ring = x => {
    const w = sstep(0.090, 0.140, x), D = Dtot(x), ht = Math.min(lerp(L.rimT * 0.45, D / 2, w), D * 0.5);
    return { a: plan(x), ym: Ytop(x) - ht, ht, hb: D - ht, nT: lerp(7, 3.4, w), nB: lerp(2.3, 3.4, w) };
  };
  const cupR = (x, z) => Math.pow(Math.pow(Math.abs(x - L.cupX) / (L.cupL / 2), 2.3) + Math.pow(Math.abs(z) / (L.cupW / 2), 2.3), 1 / 2.3);
  const cup = (x, z) => { const r = cupR(x, z); return r < 1 ? L.cupD * Math.pow(1 - Math.pow(r, 3.0), 0.62) : 0; };
  return { len, xc, endR, ring, cup, cupR, Ytop, Dtot, spout: () => 0, bw };
}
function accLadleShape(L) {
  const len = L.length, rx = L.bowlL / 2, xc = rx, xn = xc + rx, bw = L.bowlW / 2, hw = L.handleW / 2, T = L.handleT;
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const smax = (a, b, k) => { const q = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + q * q * k / 4; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const endR = hw * (1 + L.flare) * 1.05;
  const aBowl = x => { const s = (x - xc) / rx; return Math.abs(s) < 1 ? bw * Math.sqrt(1 - s * s) : 0; };
  const plan = x => {
    let a = x < xc ? aBowl(x) : smax(aBowl(x), hw * (1 + L.flare * clamp01((x - xn) / (len - xn))), L.neckSoft);
    const t = (x - (len - endR)) / endR;
    if (t > 0) a *= Math.pow(Math.max(0, 1 - Math.pow(t, 2.5)), 1 / 2.5);
    return a;
  };
  const wB = x => sstep(xc + rx * 0.3, xn + 0.035, x);
  const dOut = x => { const s = (x - xc) / rx; return Math.abs(s) < 1 ? L.bowlH * Math.pow(1 - s * s, 0.5) : 0; };
  const Dtot = x => x < xc ? Math.max(dOut(x), L.rimT) : smax(Math.max(dOut(x), L.rimT), T, 0.014);
  const rise = Math.tan(L.rise), e = 0.05;
  const Ytop = x => { const d = x - xn; return d <= 0 ? 0 : (d < e ? rise * d * d / (2 * e) : rise * (d - e / 2)); };
  const ring = x => {
    const w = wB(x), D = Dtot(x), ht = Math.min(lerp(L.rimT * 0.45, T / 2, w), D * 0.5);
    return { a: plan(x), ym: Ytop(x) - ht, ht, hb: D - ht, nT: lerp(7, 3.2, w), nB: lerp(2.2, 3.2, w) };
  };
  const cup = (x, z) => {
    const r = Math.hypot((x - xc) / (rx - L.rimW), z / (bw - L.rimW));
    return r < 1 ? L.cupD * Math.pow(1 - Math.pow(r, 3.0), 0.62) : 0;
  };
  // pouring spout (Signature ladle): a pointed lip on the +Z side of the bowl, bump along X is a narrow gaussian
  const spout = x => L.spout ? L.spout * Math.exp(-Math.pow((x - (xc + (L.spoutDx || 0))) / (L.spoutSig || 0.02), 2)) : 0;
  return { len, xc, endR, ring, cup, Ytop, Dtot, spout, bw };
}
const accSpow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
function accLadleLoft(sh, x0, x1, M, N, inflate = 0, carve = true, tone = null) {
  const pos = [], uv = [], uvRing = [], idx = [], col = [];
  for (let i = 0; i <= M; i++) {
    const s = i / M, x = x0 + (x1 - x0) * (0.5 - 0.5 * Math.cos(Math.PI * s)), sb = carve ? sh.spout(x) : 0, tf = tone ? tone(x) : 1;
    const R = sh.ring(x), inf = typeof inflate === 'function' ? inflate(s) : inflate;
    const a = R.a + (R.a > 1e-5 ? inf : 0);
    for (let k = 0; k < N; k++) {
      const th = (k / N) * Math.PI * 2, c = Math.cos(th), sn = Math.sin(th), top = sn >= 0;
      const n = top ? R.nT : R.nB; let z = a * accSpow(c, 2 / n);
      if (sh.cupR && top && a > 1e-5) z = a * (0.65 * (1 - 4 * k / N) + 0.35 * accSpow(c, 2 / n));   // 430: even points across the cup
      const zc0 = z;
      if (sb > 1e-5 && z > 0) z += sb * Math.pow(z / Math.max(a, 1e-4), 3);
      let y = sh.cupR && top && a > 1e-5 ? R.ym + (R.ht + inf) * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(z) / a), n)), 1 / n)
                                        : R.ym + (top ? R.ht + inf : R.hb + inf) * accSpow(sn, 2 / n);
      if (top && carve) {
        const d = sh.cup(x, sb > 1e-5 && zc0 > 0 ? z / (1 + sb / sh.bw) : z);
        if (d > 0) {
          const u = Math.min(1, Math.abs(z) / Math.max(R.a, 1e-6));
          const bot = R.ym - R.hb * Math.pow(Math.max(0, 1 - Math.pow(u, R.nB)), 1 / R.nB);
          y = Math.max(y - d, bot + 0.006);
        }
      }
      const tc = typeof tf === 'function' ? tf(z, top) : null;           // a THREE.Color per vertex, or one grey factor
      pos.push(x, y, z); uv.push(0.5 + z * 3, x * 2.2); uvRing.push(k / N, s); if (tc) col.push(tc.r, tc.g, tc.b); else col.push(tf, tf, tf);
    }
  }
  for (let i = 0; i < M; i++) for (let k = 0; k < N; k++) {
    const p = i * N + k, q = p + N, r = i * N + (k + 1) % N, t = r + N;
    idx.push(p, q, r, r, q, t);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.userData.uvRing = uvRing;
  if (tone) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}
function accLadleDecal(parent, key, w, h, cw, draw, rotX, x, y, slope) {
  const tex = accCanvasTex(key, cw, Math.round(cw * h / w), draw);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({
    map: tex, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.rotation.x = rotX;
  const grp = new THREE.Group(); grp.add(m); grp.rotation.z = slope; grp.position.set(x, y, 0);
  parent.add(grp);
}
// 430 colours from the photo: red-brown bowl with growth rings, warmer lower handle, pale handle end. Sets with a paler
// wood than the photo's cedar (Basic) keep part of their own tint.
function accLadlePhotoTone(sh, L, set) {
  const pale = new THREE.Color(set.wood).getHSL({}, THREE.SRGBColorSpace).l > 0.8 ? 0.6 : 0;
  const c = hex => new THREE.Color(hex).lerp(new THREE.Color(set.wood), pale);
  const bowl = c(0xb9773a), low = c(0xe6aa5e), end = c(0xfacc85), ringDark = c(0x7c4318), cupBase = c(0xb9743a);
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return x => (z, top) => {
    const col = x < L.wrapAt ? bowl.clone() : low.clone().lerp(end, step(L.twoToneAt - 0.003, L.twoToneAt + 0.003, x));
    const r = sh.cupR(x, z);
    if (top && r < 1) {                                  // inside the cup: rings around a point toward the bowl tip
      const q = Math.hypot((x - L.cupX + 0.012) / 1.5, z);
      col.copy(cupBase).lerp(ringDark, 0.6 * Math.pow(0.5 + 0.5 * Math.sin(q * 950), 2) * step(0.003, 0.010, q));
    } else if (x < L.wrapAt) {                           // outside of the bowl: grain stripes down the side
      col.lerp(ringDark, 0.45 * Math.pow(0.5 + 0.5 * Math.sin(z * 750 + x * 140), 4));
    }
    return col;
  };
}
// Fine straight grain, near white, tinted by the vertex colours.
function accLadleGrainTex() {
  return accCanvasTex('ladle-grain', 256, 512, (c, w, h) => {
    let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    c.fillStyle = '#fbf8f3'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * w, wob = 1 + r() * 4, ph = r() * 6;
      c.strokeStyle = `rgba(150,95,45,${0.08 + r() * 0.22})`; c.lineWidth = 0.6 + r() * 1.8; c.beginPath();
      for (let y = 0; y <= h; y += 16) c.lineTo(x + Math.sin(y / 90 + ph) * wob, y);
      c.stroke();
    }
  });
}
// Lies along X: bowl at -X, handle toward +X. Rests on the bowl belly and the handle end.
function accBuildCarvedLadle(P, set, L = ACC_LADLE) {
  const sh = L.half ? accLadleShapeProf(L) : accLadleShape(L), g = new THREE.Group();
  const woodHex = P.black ? 0x17181a : (L.woodMix ? new THREE.Color(set.wood).lerp(new THREE.Color(0xe6c796), L.woodMix).getHex() : set.wood);
  // two-tone (Signature): bowl and lower handle a bit darker, the end of the handle lighter (as on the SAWO photo)
  const tone = L.twoToneAt && !P.black ? (x => { const t = Math.min(1, Math.max(0, (x - L.twoToneAt) / 0.012 + 0.5)); return L.toneA + (L.toneB - L.toneA) * t * t * (3 - 2 * t); }) : null;
  const photo = L.half && !P.black ? accLadlePhotoTone(sh, L, set) : null;
  const mat = photo ? new THREE.MeshStandardMaterial({ map: accLadleGrainTex(), roughness: 0.42, vertexColors: true })
                    : new THREE.MeshStandardMaterial({ map: accStaveTex(woodHex, 1), roughness: 0.55, vertexColors: !!tone });
  accMesh(g, accLadleLoft(sh, 0, sh.len, photo ? 420 : 240, photo ? 260 : 160, 0, true, photo || tone), mat);
  // wrap: thin cord turns around the neck
  const wx0 = L.wrapAt - L.wrapLen / 2, wx1 = L.wrapAt + L.wrapLen / 2;
  const wc = L.wrapCols || ['#5f3d1b', '#9c6e3e', '#c99a62'];
  const wtex = accCanvasTex('ladle-wrap-' + wc.join(''), 64, 64, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, wc[0]); gr.addColorStop(0.18, wc[1]); gr.addColorStop(0.5, wc[2]); gr.addColorStop(0.82, wc[1]); gr.addColorStop(1, wc[0]);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
  });
  const wt = wtex.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(1, L.wrapTurns);
  const wgeo = accLadleLoft(sh, wx0, wx1, 16, 72, s => 0.0003 + L.wrapT * Math.pow(Math.max(0, 1 - Math.pow(2 * s - 1, 8)), 0.5), false);
  wgeo.setAttribute('uv', new THREE.Float32BufferAttribute(wgeo.userData.uvRing, 2));
  accMesh(g, wgeo, new THREE.MeshStandardMaterial({ map: wt, bumpMap: wt, bumpScale: 0.8, roughness: 0.45, metalness: 0.15 }));
  const slope = x => Math.atan((sh.Ytop(x + 0.002) - sh.Ytop(x - 0.002)) / 0.004);
  // "SAWO" burnt in after the wrap (skipped in the black finish: it would not show)
  const lx = L.labelAt || wx1 + 0.012 + L.handleW * 0.9;
  if (!P.black) accLadleDecal(g, 'ladle-sawo', L.handleW * 1.6, L.handleW * 0.42, 256, (c, w, h) => {
    c.fillStyle = 'rgba(70,38,16,.82)'; c.font = `bold ${Math.round(h * 0.86)}px Arial, Helvetica, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SAWO', w / 2, h * 0.54);
  }, -Math.PI / 2, lx, sh.Ytop(lx) + 0.0004, slope(lx));
  if (!P.black && L.labelZ) g.children[g.children.length - 1].position.z = L.labelZ;
  // hanging hole, top and bottom
  const hx = sh.len - sh.endR * 0.95, hd = L.holeR * 2.6, Rb = sh.ring(hx);
  const hole = (c, w, h) => {
    const r = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(20,10,4,1)'); r.addColorStop(0.62, 'rgba(30,16,6,1)'); r.addColorStop(0.78, 'rgba(90,55,25,.7)'); r.addColorStop(1, 'rgba(90,55,25,0)');
    c.fillStyle = r; c.fillRect(0, 0, w, h);
  };
  if (L.holeR) {
    accLadleDecal(g, 'ladle-hole', hd, hd, 64, hole, -Math.PI / 2, hx, sh.Ytop(hx) + 0.0004, slope(hx));
    accLadleDecal(g, 'ladle-hole', hd, hd, 64, hole, Math.PI / 2, hx, Rb.ym - Rb.hb - 0.0004, slope(hx));
  }
  g.traverse(m => { if (m.isMesh && m.material.transparent) m.castShadow = false; });
  g.position.x = -sh.len / 2;                                   // centred on its length
  const endBot = sh.Ytop(sh.len - sh.endR) - L.handleT, bowlBot = -sh.Dtot(sh.xc);
  const pitch = new THREE.Group(); pitch.add(g);
  pitch.rotation.z = -Math.atan2(endBot - bowlBot, sh.len - sh.endR - sh.xc);
  const out = new THREE.Group(); out.add(pitch);
  out.updateMatrixWorld(true);                                   // lowest point on y = 0, so accFitSize treats it as a bench item (not a wall item)
  pitch.position.y -= new THREE.Box3().setFromObject(out).min.y;
  return out;
}
// ---- Dragon ladle 449 (stainless cup + steel rod + round wooden handle) ---------------------------------
// From the user's SAWO product photos (2026-12-07): long round handle tapering toward the rod with a flat end,
// thin steel rod, cup = a short stainless cylinder lying sideways (closed back, open front, rolled rim), rod
// joined to the top of the cup with a small strap. Sizes in metres measured on the photo (whole ladle 498 mm).
// Natural = light wooden handle, Black = black handle; cup and rod are steel in both.
const ACC_LADLE_DRAGON = { cupR: 0.042, cupL: 0.082, rodL: 0.106, rodR: 0.0022, handleL: 0.302, handleRTip: 0.0175, handleRRod: 0.013,
  beech: 0xe2d6c6 };   // natural handle colour, light beech as in the photo; kept pale because the grain texture
                       // and the warm sauna light both add orange (set.wood is far too orange for it)
// Polished steel needs something to reflect: a soft studio "room" painted on a canvas (bright top, light walls,
// dark floor, two light strips), used as the material's own envMap. Made once.
let accSteelEnv = null;
function accSteelEnvTex() {
  if (accSteelEnv) return accSteelEnv;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.42, '#d8d4cf'); gr.addColorStop(0.5, '#8d8780'); gr.addColorStop(0.62, '#3a3633'); gr.addColorStop(1, '#1d1b1a');
  x.fillStyle = gr; x.fillRect(0, 0, 512, 256);
  x.fillStyle = 'rgba(255,255,255,0.95)'; x.fillRect(90, 40, 46, 120); x.fillRect(330, 60, 30, 100);
  accSteelEnv = new THREE.CanvasTexture(c);
  accSteelEnv.mapping = THREE.EquirectangularReflectionMapping; accSteelEnv.colorSpace = THREE.SRGBColorSpace;
  return accSteelEnv;
}
function accBuildDragonLadle(P, set) {
  const D = ACC_LADLE_DRAGON, g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xe6e8ea, metalness: 1.0, roughness: 0.12, side: THREE.DoubleSide, envMap: accSteelEnvTex(), envMapIntensity: 1.0 });
  const woodHex = P.black ? 0x141516 : D.beech;
  const wood = new THREE.MeshStandardMaterial({ map: accStaveTex(woodHex, 1), roughness: P.black ? 0.5 : 0.6 });
  // cup: cylinder with its axis along Z (open toward +Z), centred on the origin
  const cup = accMesh(g, new THREE.CylinderGeometry(D.cupR, D.cupR, D.cupL, 56, 1, true), steel);
  cup.rotation.x = Math.PI / 2;
  const back = accMesh(g, new THREE.CircleGeometry(D.cupR, 56), steel, 0, 0, -D.cupL / 2);
  back.rotation.y = Math.PI;                                              // faces -Z (outside); inside seen via DoubleSide
  const rim = accMesh(g, new THREE.TorusGeometry(D.cupR, 0.0018, 8, 64), steel, 0, 0, D.cupL / 2);
  rim.castShadow = false;
  // rod: leaves the top of the cup, toward +X
  const yRod = D.cupR + D.rodR, x0 = D.cupR * 0.35, x1 = x0 + D.rodL;
  const rod = accMesh(g, new THREE.CylinderGeometry(D.rodR, D.rodR, D.rodL + 0.02, 12), steel, (x0 + x1) / 2 - 0.01, yRod, -D.cupL * 0.25);
  rod.rotation.z = Math.PI / 2;
  // strap: small bent plate that ties the rod to the top of the cup
  accMesh(g, new THREE.BoxGeometry(0.03, 0.004, 0.012), steel, x0 + 0.005, D.cupR + 0.0015, -D.cupL * 0.25);
  // handle: tapered round wood, thin end on the rod, flat cap at the far end
  const handle = accMesh(g, new THREE.CylinderGeometry(D.handleRRod, D.handleRTip, D.handleL, 40), wood, x1 + D.handleL / 2, yRod, -D.cupL * 0.25);
  handle.rotation.z = Math.PI / 2;                                        // top (handleRRod) -> -X, bottom (handleRTip) -> +X
  // rest it on the bench: tilt so the cup bottom and the handle end both touch
  const xEnd = x1 + D.handleL, endBot = yRod - D.handleRTip;
  const pitch = new THREE.Group(); pitch.add(g);
  pitch.rotation.z = -Math.atan2(endBot - (-D.cupR), xEnd);
  g.position.x = -(xEnd - D.cupR) / 2;                                    // centred on its length
  const out = new THREE.Group(); out.add(pitch);
  return out;
}

// ---- Dragon ladle, arch-opening stainless dipper (user's photo + green outline, 2026-12-07) ------------
// Round wooden handle, thin steel rod, and a stainless cup that is NOT round: its opening is an arch (flat across the far end,
// dome toward the handle) and the rod is fixed by a flat tab on the SIDE of the cup rim, low. Sizes in metres from the photo
// scaled to the 498 mm length of the price list. Lies along X, cup at -X, opening up. Used by accBuildLadle for style 'steel'.
const ACC_DRAGON = { cupL: 0.087, cupW: 0.101, cupH: 0.079, wall: 0.0018, corner: 0.009, rodL: 0.106, rodR: 0.0026, handleR0: 0.0165, handleR1: 0.018, total: 0.498 };
function accArchShape(D, off) {
  const w = D.cupW / 2 - off, r = w, flat = off, apex = D.cupL - off, cx = apex - r, c = Math.max(0.001, D.corner - off * 0.5);
  const s = new THREE.Shape();
  s.moveTo(flat + c, -w);
  s.lineTo(cx, -w);
  s.absarc(cx, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(flat + c, w);
  s.quadraticCurveTo(flat, w, flat, w - c);
  s.lineTo(flat, -w + c);
  s.quadraticCurveTo(flat, -w, flat + c, -w);
  return s;
}function accBuildDragonDipper(P, set) {
  const D = ACC_DRAGON, g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.16, envMap: accSteelEnvTex(), envMapIntensity: 1.25, side: THREE.DoubleSide });
  // cup: arch-shaped wall (outer outline with an inner hole), extruded upward, plus a thin base plate and a rim lip
  const outer = accArchShape(D, 0); outer.holes.push(new THREE.Path(accArchShape(D, D.wall).getPoints(24).reverse()));
  const wallGeo = new THREE.ExtrudeGeometry(outer, { depth: D.cupH - 0.002, bevelEnabled: false, curveSegments: 24 });
  wallGeo.rotateX(-Math.PI / 2); wallGeo.translate(0, 0.002, 0);
  accMesh(g, wallGeo, steel);
  const baseGeo = new THREE.ExtrudeGeometry(accArchShape(D, 0), { depth: 0.002, bevelEnabled: false, curveSegments: 24 });
  baseGeo.rotateX(-Math.PI / 2);
  accMesh(g, baseGeo, steel);
  // flat tab fixing the rod to the side of the rim (apex of the dome), bent over the rim
  const ay = D.cupH - 0.007 - D.rodR;                                           // rod axis just below the rim line (low, as on the photo)
  accMesh(g, new THREE.BoxGeometry(0.0026, 0.03, 0.016), steel, D.cupL + 0.0013, D.cupH - 0.0135, 0);
  accMesh(g, new THREE.BoxGeometry(0.02, 0.0026, 0.016), steel, D.cupL + 0.008, ay - D.rodR - 0.0013, 0);
  // rod
  const rod = accMesh(g, new THREE.CylinderGeometry(D.rodR, D.rodR, D.rodL + 0.01, 12), steel, D.cupL + 0.006 + (D.rodL + 0.01) / 2 - 0.005, ay, 0);
  rod.rotation.z = Math.PI / 2;
  // round wooden handle (lathe: slightly wider at the free end, softly rounded edge)
  const x0 = D.cupL + D.rodL, hl = D.total - x0, r0 = D.handleR0, r1 = D.handleR1, e = 0.003;
  const prof = [[0, 0], [r0 - e, 0], [r0, e * 0.6], [r0 + (r1 - r0) * 0.97, hl - e], [r1 - e * 0.7, hl - e * 0.1], [r1 - e * 1.6, hl], [0, hl]].map(([r, y]) => new THREE.Vector2(r, y));
  const hex = P.black ? 0x17181a : new THREE.Color(set.wood).lerp(new THREE.Color(0xf0d9ae), 0.75).getHex();
  const handle = accMesh(g, new THREE.LatheGeometry(prof, 40), new THREE.MeshStandardMaterial({ map: accStaveTex(hex, 1), roughness: 0.6 }));
  handle.rotation.z = -Math.PI / 2; handle.position.set(x0, ay, 0);
  // rest pose: the cup apex edge and the handle end touch the bench (tilted about the cup apex), then centred on its length
  const tilt = Math.atan2(ay - r1, D.total - D.cupL);
  g.position.x = -D.cupL;                                                       // cup apex at the pivot
  const pitch = new THREE.Group(); pitch.add(g); pitch.rotation.z = -tilt;
  const out = new THREE.Group(); out.add(pitch);
  out.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(out);
  pitch.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, 0);               // centred in X, lowest point on y = 0 (a bench item)
  return out;
}
// ---- Dragon ladle 449, round tapered cup (user's sketch + render, 2026-12-08) -------------------------------
// Cup = short stainless truncated cone (wider at the open end), thin wall, rolled lip, round closed base. The thin steel
// rod ends in a flat strap, angled down onto the outside of the cup at the rim, with a small flat tab on the wall. Long
// round handle in light oak, a little thinner at the rod end, steel ferrule ring. Lies along X: cup at -X, opening up,
// handle toward +X. Sizes in metres; whole ladle 498 mm (price list code 449). Black finish = black handle, steel stays steel.
// Oak handle grain: long soft lines along the handle (beech look of the SAWO render).
function accOakGrainTex(hex) {
  const c = new THREE.Color(hex), base = [c.r * 255, c.g * 255, c.b * 255];
  const rgba = (d, a) => `rgba(${base.map(v => Math.max(0, Math.min(255, Math.round(v + d)))).join(',')},${a})`;
  return accCanvasTex('oak-grain2-' + hex, 512, 1024, (g, W, H) => {
    let seed = 7654321; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.fillStyle = rgba(0, 1); g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {                                   // broad soft bands
      const x0 = rnd() * W, w = 8 + rnd() * 30, ph = rnd() * 6;
      g.strokeStyle = rnd() < 0.6 ? rgba(-34, 0.05 + rnd() * 0.07) : rgba(18, 0.05 + rnd() * 0.06); g.lineWidth = w;
      g.beginPath(); for (let y = 0; y <= H; y += 24) { const x = x0 + Math.sin(y * 0.004 + ph) * (4 + rnd() * 6); y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
    for (let i = 0; i < 130; i++) {                                  // fine grain lines
      const x0 = rnd() * W, amp = 1 + rnd() * 5, ph = rnd() * 6, dark = rnd() < 0.72;
      g.strokeStyle = dark ? rgba(-60, 0.08 + rnd() * 0.18) : rgba(20, 0.06 + rnd() * 0.1); g.lineWidth = 0.6 + rnd() * 1.6;
      g.beginPath(); for (let y = 0; y <= H; y += 24) { const x = x0 + Math.sin(y * 0.006 + ph) * amp; y ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    }
  });
}
const ACC_DRAGON_R = { phi: -0.33, H: 0.083, Rb: 0.0325, Ro: 0.045, wall: 0.0016, rodR: 0.0018, rodL: 0.105, strapL: 0.055,
  hR0: 0.0138, hR1: 0.0178, handleL: 0.29, oak: 0xede2d0 };   // oak kept pale: the warm sauna light turns it tan
function accBuildDragonRound(P, set, noRest) {         // noRest = true: no resting tilt (handle straight), for comparing with the product renders
  const D = ACC_DRAGON_R, g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.1, envMap: accSteelEnvTex(), envMapIntensity: 2.1, side: THREE.DoubleSide });
  // cup: lathe profile (outer wall, rolled lip, inner wall), axis Y, base on y = 0
  const t = D.wall, fr = 0.006, ir = fr - t, pts = [[0, 0]];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); pts.push([D.Rb - fr + fr * Math.cos(a), fr + fr * Math.sin(a)]); }
  pts.push([D.Ro, D.H - 0.002], [D.Ro + 0.0009, D.H - 0.0008], [D.Ro - t / 2, D.H + 0.0011], [D.Ro - t - 0.0009, D.H - 0.0008], [D.Ro - t, D.H - 0.002]);
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (-Math.PI / 2); pts.push([D.Rb - t - ir + ir * Math.cos(a), t + ir + ir * Math.sin(a)]); }
  pts.push([0, t]);
  const cupGeo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 72);
  // The rod runs straight to the top of the rim on the handle side (point P0), bends there and lies along the OUTSIDE wall toward the
  // base, held by a small flat tab. The cup (axis Y) leans by D.phi about P0: its opening tilts toward the handle (as in the render).
  const lean = Math.atan((D.Ro - D.Rb) / D.H), c = D.rodR + 0.0016;
  const nx = Math.cos(lean), ny = -Math.sin(lean), wx = -Math.sin(lean), wy = -Math.cos(lean);   // wall normal (outward) and wall direction (rim -> base)
  const ox = -(D.Ro + nx * c), oy = -(D.H - 0.002 + ny * c);                                       // cup coords -> P0 coords
  const px = D.Ro + 0.004, py = D.H;                                                              // P0 in the ladle frame
  const cupG = new THREE.Group(); cupG.position.set(px, py, 0); cupG.rotation.z = D.phi; g.add(cupG);
  accMesh(cupG, cupGeo, steel, ox, oy, 0);
  const bend = accMesh(cupG, new THREE.CylinderGeometry(D.rodR, D.rodR, D.strapL, 10), steel, wx * D.strapL / 2, wy * D.strapL / 2, 0);
  bend.rotation.z = Math.PI - lean;
  accMesh(cupG, new THREE.SphereGeometry(D.rodR, 10, 8), steel, 0, 0, 0);                         // elbow
  const tab = accMesh(cupG, new THREE.BoxGeometry(0.0016, 0.03, 0.016), steel, wx * 0.02 - nx * (c - 0.0009), wy * 0.02 - ny * (c - 0.0009), 0);
  tab.rotation.z = -lean;
  // rod + ferrule + oak handle (thin end at the rod)
  const rodEnd = px + D.rodL;
  const rod = accMesh(g, new THREE.CylinderGeometry(D.rodR, D.rodR, D.rodL, 12), steel, (px + rodEnd) / 2, py, 0);
  rod.rotation.z = Math.PI / 2;
  const hl = D.handleL, e = 0.003;
  const prof = [[0, 0], [D.hR0 - e, 0], [D.hR0, e * 0.6], [D.hR0 + (D.hR1 - D.hR0) * 0.97, hl - e], [D.hR1 - e * 0.7, hl - e * 0.1], [D.hR1 - e * 1.6, hl], [0, hl]].map(([r, y]) => new THREE.Vector2(r, y));
  const hex = P.black ? 0x17181a : D.oak;
  const handle = accMesh(g, new THREE.LatheGeometry(prof, 48), new THREE.MeshStandardMaterial({ map: P.black ? accStaveTex(hex, 1) : accOakGrainTex(hex), roughness: P.black ? 0.5 : 0.6 }));
  handle.rotation.z = -Math.PI / 2; handle.position.set(rodEnd, py, 0);
  const fer = accMesh(g, new THREE.CylinderGeometry(D.hR0 + 0.0006, D.hR0 + 0.0006, 0.008, 40), steel, rodEnd + 0.004, py, 0);
  fer.rotation.z = Math.PI / 2;
  if (noRest) { const flat = new THREE.Group(); flat.add(g); return flat; }
  // rest pose: solve the tilt so the lowest point of the leaning cup and the handle end touch the bench, then centre on the length
  const pos = cupGeo.attributes.position, cp = []; cupG.updateMatrix();
  for (let i = 0; i < pos.count; i += 3) cp.push(new THREE.Vector3(pos.getX(i) + ox, pos.getY(i) + oy, pos.getZ(i)).applyMatrix4(cupG.matrix));
  const xEnd = rodEnd + hl, yEnd = py - D.hR1;
  const f = tl => { const s = Math.sin(-tl), co = Math.cos(-tl); let m = 1e9; for (const p of cp) m = Math.min(m, p.x * s + p.y * co); return m - (xEnd * s + yEnd * co); };
  let lo = 0, hi = 0.7; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (f(mid) < 0) lo = mid; else hi = mid; }
  const pitch = new THREE.Group(); pitch.add(g); pitch.rotation.z = -(lo + hi) / 2;
  const out = new THREE.Group(); out.add(pitch);
  out.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(out, true);
  pitch.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, 0);
  return out;
}
// ---- Dragon ladle 449, approved preview concepts/dragon-ladle-render.html (user, 2026-12-08) ----------------
// Tapered stainless cup with a round opening cut flat at the bottom, flat floor with a pressed panel, soft-cornered back,
// rod bent to lie along the top of the cup, tapered wooden handle. Opening and back are level with the handle.
// Built in mm with the handle along +Y and the opening toward +Z, then laid down: handle +X, opening up, resting on
// the back of the cup and the end of the handle.
const ACC_DRAGON449 = { Rf: 50, Rback: 31.5, L: 84, floor: 0.68, wall: 1.1, rimR: 1.15, rodR: 2.6,
  rodDrop: 120.7, handleL: 292.4, handleTop: 17.8, handleBot: 12.6, rodAt: 31.3,
  profile: [[0, 50], [20, 45.6], [42, 40.8], [62, 36.4], [74, 33.8], [79, 32], [82, 29.8], [83.5, 27.5], [84, 25]] };

function accDragon449Env() {
  const t = accCanvasTex('dragon449-env', 2048, 1024, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#cfd0d2'); gr.addColorStop(.18, '#8a898c'); gr.addColorStop(.36, '#343336'); gr.addColorStop(.52, '#151413');
    gr.addColorStop(.66, '#4d4139'); gr.addColorStop(.8, '#b3a193'); gr.addColorStop(1, '#5a504a');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const band = (y, h, color, amp, waves, ph, blur, x0 = 0, x1 = W) => {
      g.filter = `blur(${blur}px)`; g.strokeStyle = color; g.lineWidth = h; g.beginPath();
      for (let x = x0; x <= x1; x += 16) { const yy = y + Math.sin(x / W * Math.PI * 2 * waves + ph) * amp; x > x0 ? g.lineTo(x, yy) : g.moveTo(x, yy); }
      g.stroke(); g.filter = 'none';
    };
    band(250, 46, 'rgba(255,255,255,.85)', 40, 3, .4, 7);
    band(345, 20, 'rgba(0,0,0,.85)', 34, 4, 2.1, 4);
    band(400, 30, 'rgba(235,232,228,.7)', 46, 3, 3.6, 6);
    band(485, 64, 'rgba(0,0,0,.8)', 30, 5, 1.2, 8);
    band(585, 22, 'rgba(255,238,220,.55)', 38, 4, 4.4, 6);
    band(700, 44, 'rgba(30,22,16,.75)', 52, 2, .9, 10);
    const box = (x, y, w, h, color, blur) => { g.filter = `blur(${blur}px)`; g.fillStyle = color; g.fillRect(x, y, w, h); g.filter = 'none'; };
    // u = 0.75 is toward the camera side (+Z), u = 0 / 1 is -X, u = 0.5 is +X
    box(90, 220, 110, 430, 'rgba(255,255,255,.95)', 14); box(840, 90, 380, 470, 'rgba(255,255,255,.72)', 60);
    box(1380, 60, 230, 220, 'rgba(255,255,255,.9)', 20); box(1800, 340, 70, 320, 'rgba(255,255,255,.75)', 10);
    box(1130, 430, 190, 400, 'rgba(0,0,0,.6)', 22); box(260, 230, 80, 500, 'rgba(0,0,0,.65)', 18); box(1640, 300, 100, 420, 'rgba(0,0,0,.7)', 16);
  });
  t.mapping = THREE.EquirectangularReflectionMapping;
  return t;
}

// handle wood: soft bands + short slanted rays
function accDragon449Wood(black) {
  return accCanvasTex('dragon449-wood-' + (black ? 'black' : 'natural'), 1024, 2048, (g, W, H) => {
    let seed = 97531; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const [base, dark, light] = black ? ['#232325', '10,10,12', '90,90,96'] : ['#ab8362', '86,56,34', '222,196,162'];
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const wrap = fn => [-W, 0, W].forEach(o => { g.save(); g.translate(o, 0); fn(); g.restore(); });
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, w = 10 + rnd() * 60, c = rnd() < 0.5 ? dark : light, al = 0.05 + rnd() * 0.08, sl = rnd() * 60 - 10;
      wrap(() => { g.strokeStyle = `rgba(${c},${al})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + sl, H * 0.3, x - sl, H * 0.7, x + sl, H); g.stroke(); });
    }
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * W, y = rnd() * H, len = 20 + rnd() * 70, c = rnd() < 0.55 ? dark : light, al = 0.14 + rnd() * 0.3, lw = 1 + rnd() * 2.4;
      wrap(() => { g.strokeStyle = `rgba(${c},${al})`; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * 0.18, y - len * 0.6, x + len * 0.45, y - len); g.stroke(); });
    }
  });
}

function accBuildDragon449(P) {
  const D = ACC_DRAGON449, MM = 0.001, g = new THREE.Group();
  const env = accDragon449Env();
  const metal = (color, roughness, envMapIntensity) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, envMap: env, envMapIntensity });
  const steel = metal(0xc4bcb3, 0.055, 1.2), steelOut = metal(0xd6d4d2, 0.36, 1.3), satin = metal(0xcfc6bc, 0.24, 1.5), rodMat = metal(0xe2e3e5, 0.2, 1.35);

  const rAt = depth => {
    for (let i = 1; i < D.profile.length; i++) {
      const [d0, r0] = D.profile[i - 1], [d1, r1] = D.profile[i];
      if (depth <= d1) return r0 + (r1 - r0) * (depth - d0) / (d1 - d0);
    }
    return D.profile[D.profile.length - 1][1];
  };
  const floorAt = depth => -D.floor * (D.Rf + (D.Rback - D.Rf) * depth / D.L);   // flat floor plate
  const a = new THREE.Vector3(0, 0, 1), u = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(1, 0, 0);
  const F = u.clone().multiplyScalar(-rAt(D.rodAt)).addScaledVector(a, D.rodAt);  // centre of the opening; rod bend = origin
  const cupPoint = (side, up, depth) => F.clone().addScaledVector(s, side).addScaledVector(u, up).addScaledVector(a, -depth).multiplyScalar(MM);

  const grid = (rows, cols, point, flip) => {
    const pos = [], idx = [];
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const p = point(i, j / cols); pos.push(p.x, p.y, p.z); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const p = i * (cols + 1) + j, q = p + cols + 1;
      if (flip) idx.push(p, p + 1, q, q, p + 1, q + 1); else idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  };
  const edgeAngle = (r, depth) => Math.asin(Math.max(-1, Math.min(1, floorAt(depth) / Math.max(r, 1e-3))));
  const shell = (profile, inside, mat) => {
    const round = (i, t) => {
      const [d, r] = profile[i], t0 = edgeAngle(r, d), th = t0 + (Math.PI - 2 * t0) * t;
      const rr = inside ? r + 0.5 * Math.sin(d * 0.17 + th * 2.5) * Math.sin(Math.PI * t) * Math.min(1, d / 8, (D.L - d) / 14) : r;   // faint ripple = wavy reflections
      return cupPoint(rr * Math.cos(th), rr * Math.sin(th), d);
    };
    const flat = (i, t) => {
      const [d, r] = profile[i], t0 = edgeAngle(r, d), x = r * Math.cos(t0);
      return cupPoint(-x + 2 * x * t, r * Math.sin(t0) + 2.2 * Math.sin(Math.PI * t) * Math.min(1, x / 20), d);
    };
    [[round, 96, mat], [flat, 12, inside ? satin : mat]].forEach(([fn, cols, m]) => accMesh(g, grid(profile.length - 1, cols, fn, inside), m));
  };
  const tube = (points, radius, mat, seg) => {
    const path = new THREE.CurvePath();
    for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(points[i - 1], points[i]));
    accMesh(g, new THREE.TubeGeometry(path, seg, radius * MM, 14, false), mat);
  };

  // cup: outer skin, inner skin, flat back outside, domed back plate inside
  const rEnd = D.profile[D.profile.length - 1][1];
  shell(D.profile, false, steelOut);
  const inner = [];
  for (let d = 0; d < 72; d += 3) inner.push([d, rAt(d) - D.wall]);
  D.profile.filter(([d]) => d >= 72).forEach(([d, r]) => inner.push([Math.min(d, D.L - D.wall), r - D.wall]));
  inner.push([75.5, 32.2], [76.5, 33], [77.8, 31.4]);                       // pressed bead around the back
  inner.sort((p, q) => p[0] - q[0]);
  shell(inner, true, steel);
  shell([[D.L, rEnd], [D.L, 0.01]], false, steelOut);
  const R0 = rEnd - D.wall, dome = [];
  for (let i = 0; i <= 14; i++) { const k = 1 - i / 14; dome.push([D.L - D.wall - 3.5 * (1 - k * k), Math.max(0.01, R0 * k)]); }
  shell(dome, true, satin);

  // groove across the floor, near the back (the square panel was removed, user 2026-12-08)
  const half = depth => { const rr = rAt(depth) - D.wall; return rr * Math.cos(edgeAngle(rr, depth)); };
  const groove = [];
  for (let i = 0; i <= 20; i++) {
    const d = D.L - 12, w = half(d), side = -w * 0.15 + w * 1.1 * i / 20;
    groove.push(cupPoint(side, floorAt(d) + 2.2 * Math.sin(Math.PI * (side + w) / (2 * w)) + 0.4, d));
  }
  tube(groove, 0.9, steel, 40);

  // rolled rim round the opening (round top, straight lip across the bottom)
  const r = D.Rf - D.wall / 2, t0 = edgeAngle(r, 0), rim = [];
  for (let i = 0; i <= 120; i++) { const th = t0 + (Math.PI - 2 * t0) * i / 120; rim.push(cupPoint(r * Math.cos(th), r * Math.sin(th), 0)); }
  const x = r * Math.cos(t0), y = r * Math.sin(t0);
  rim.push(cupPoint(-x - 1.4, y - 1.6, -0.6), cupPoint(-x + 4, y, -0.2), cupPoint(x - 4, y, -0.2), cupPoint(x + 1.4, y - 1.6, -0.6), rim[0].clone());
  tube(rim, D.rimR, steelOut, 420);

  // rod: out of the handle, bent, lying along the top of the cup toward the back
  const m = v => v.clone().multiplyScalar(MM);
  const back = a.clone().negate().addScaledVector(u, -(D.Rf - rAt(40)) / 40).normalize();
  const corner = u.clone().multiplyScalar(D.rodR + 0.3), bendR = 7;
  const p0 = corner.clone().add(new THREE.Vector3(0, bendR, 0)), p1 = corner.clone().addScaledVector(back, bendR);
  const end = corner.clone().addScaledVector(back, 31);
  const curve = new THREE.CurvePath();
  curve.add(new THREE.LineCurve3(m(new THREE.Vector3(corner.x, D.rodDrop + 6, corner.z)), m(p0)));
  curve.add(new THREE.QuadraticBezierCurve3(m(p0), m(corner), m(p1)));
  curve.add(new THREE.LineCurve3(m(p1), m(end)));
  accMesh(g, new THREE.TubeGeometry(curve, 220, D.rodR * MM, 16, false), rodMat);
  accMesh(g, new THREE.SphereGeometry(D.rodR * MM, 16, 10), rodMat).position.copy(m(end));

  // handle: round wood, wider at the free end, small chamfers
  const L = D.handleL, r0 = D.handleBot, r1 = D.handleTop, e = 1.6, map = accDragon449Wood(P.black);
  const wood = new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: P.black ? 0x000000 : 0xffe6cc, emissiveMap: P.black ? null : map, emissiveIntensity: 0.12 });
  const cap = wood.clone(); cap.color.set(0xe6cdbd);
  const handle = new THREE.Group();
  const side = [[r0 - e, 0], [r0, e], [r1, L - e], [r1 - e, L]].map(([rr, yy]) => new THREE.Vector2(rr * MM, yy * MM));
  accMesh(handle, new THREE.LatheGeometry(side, 72), wood);
  [[r0 - e, 0, Math.PI / 2], [r1 - e, L, -Math.PI / 2]].forEach(([rr, yy, rx]) => { accMesh(handle, new THREE.CircleGeometry(rr * MM, 72), cap, 0, yy * MM, 0).rotation.x = rx; });
  handle.position.set(corner.x * MM, D.rodDrop * MM, corner.z * MM);
  g.add(handle);

  // lay it down (handle +X, opening +Y), then tip it so the back of the cup and the handle end both touch
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)));
  const heelX = (F.y + rEnd) * MM, heelY = (F.z - D.L) * MM;               // handle-side edge of the cup's back
  const tilt = Math.atan2(-r1 * MM - heelY, (D.rodDrop + L) * MM - heelX);
  g.position.set(-heelX, -heelY, 0);
  const pitch = new THREE.Group(); pitch.add(g); pitch.rotation.z = -tilt;
  const out = new THREE.Group(); out.add(pitch);
  out.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(out, true);
  pitch.position.set(-(bb.min.x + bb.max.x) / 2, -bb.min.y, 0);
  return out;
}

// Lies along X: bowl at -X, handle toward +X.
function accBuildLadle(P, style, set) {
  if (style === 'steel' && set) return accBuildDragon449(P);              // approved ladle; the other Dragon ladle builders above are unused
  if (style === 'wood' && set) return accBuildCarvedLadle(P, set);
  if (style === 'steel') return accBuildDragonLadle(P, set);
  if (style === 'curved' && set) return accBuildCarvedLadle(P, set, ACC_LADLE_SIG);
  const g = new THREE.Group();
  if (style === 'steel') {
    const handle = accMesh(g, new THREE.CylinderGeometry(0.014, 0.014, 0.30, 12), P.wood, 0.17, 0.016, 0);
    handle.rotation.z = Math.PI / 2;
    const rod = accMesh(g, new THREE.CylinderGeometry(0.004, 0.004, 0.16, 8), P.steel, -0.01, 0.016, 0);
    rod.rotation.z = Math.PI / 2;
    const cup = accMesh(g, new THREE.SphereGeometry(0.062, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), P.steel, -0.115, 0.040, 0);
    cup.scale.set(1, 0.62, 1);
  } else {
    const curved = style === 'curved';
    const shaft = accMesh(g, new THREE.CylinderGeometry(0.011, 0.014, 0.30, 12), P.wood, 0.02, 0.022, 0);
    shaft.rotation.z = Math.PI / 2;
    const bowl = accMesh(g, new THREE.SphereGeometry(curved ? 0.058 : 0.064, 24, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), P.wood, -0.165, 0.040, 0);
    bowl.scale.set(curved ? 1.15 : 1, 0.6, curved ? 0.9 : 1);
    const wrap = accMesh(g, new THREE.CylinderGeometry(0.0155, 0.0155, 0.03, 12), P.hoop, -0.10, 0.022, 0);
    wrap.rotation.z = Math.PI / 2;
  }
  return g;
}

// ---- Traditional frame sand timer (552-B: Basic / Traditional), from the SAWO set photos -------------
// Two wooden rails with a burnt scale, a back board scooped at the top, two glass bulbs and a screwed steel clamp.
// Built at real size (45 x 300 x 31.5 mm). Heights are fractions of the frame measured from the top.
function accTimerScaleTex(side) {
  return accCanvasTex('timer-scale-' + side, 128, 3072, (c, w, h) => {
    c.fillStyle = c.strokeStyle = '#3d2412'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const at = (f, flip, draw) => { c.save(); c.translate(w / 2, f * h); if (flip) c.rotate(Math.PI); draw(); c.restore(); };
    const text = (t, f, px, flip) => at(f, flip, () => { c.font = `bold ${px}px Arial, Helvetica, sans-serif`; c.fillText(t, 0, 0); });
    const dot = f => at(f, false, () => { c.beginPath(); c.arc(0, 0, 14, 0, Math.PI * 2); c.fill(); });
    const clock = (f, flip) => at(f, flip, () => { c.lineWidth = 9; c.beginPath(); c.arc(0, 0, 37, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 0); c.lineTo(20, 0); c.stroke(); });
    if (side < 0) {                        // upper half reads when the timer is turned over
      [['0', 0.039], ['5', 0.136], ['10', 0.235], ['15', 0.331]].forEach(([t, f]) => text(t, f, 76, true));
      text('MIN', 0.374, 50, true); clock(0.404, true);
      [0.646, 0.743, 0.840].forEach(dot);
    } else {
      [0.136, 0.235, 0.331].forEach(dot);
      clock(0.572, false); text('MIN', 0.603, 50, false);
      [['15', 0.646], ['10', 0.743], ['5', 0.840], ['0', 0.936]].forEach(([t, f]) => text(t, f, 76, false));
    }
  });
}

function accBuildFrameTimer(P, set) {
  const g = new THREE.Group();
  const W = 0.045, H = 0.300, D = 0.0315, railW = 0.0122, chan = W - 2 * railW;
  const zBack = -D / 2, zFloor = zBack + 0.010, zFace = D / 2 - 0.0022;
  const Y = f => H / 2 - f * H;                                 // fraction from the top -> model y

  const woodMat = new THREE.MeshStandardMaterial({ map: accStaveTex(set.timerWood || set.wood, 1), roughness: 0.7 });
  const grain = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };

  // back board, its top scooped out between the rails
  const sh = new THREE.Shape();
  sh.moveTo(-W / 2, -H / 2); sh.lineTo(W / 2, -H / 2); sh.lineTo(W / 2, H / 2); sh.lineTo(chan / 2, H / 2);
  sh.quadraticCurveTo(0, H / 2 - 0.011, -chan / 2, H / 2);
  sh.lineTo(-W / 2, H / 2); sh.closePath();
  accMesh(g, grain(new THREE.ExtrudeGeometry(sh, { depth: zFloor - zBack, bevelEnabled: false }), 4, 3), woodMat, 0, 0, zBack);

  // rails with the burnt scale
  [-1, 1].forEach(side => {
    const x = side * (W - railW) / 2;
    accMesh(g, grain(new THREE.BoxGeometry(railW, H, zFace - zFloor), 0.14, 1), woodMat, x, 0, (zFace + zFloor) / 2);
    const mark = accMesh(g, new THREE.PlaneGeometry(railW, H), new THREE.MeshStandardMaterial({ map: accTimerScaleTex(side), transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), x, 0, zFace + 0.0001);
    mark.castShadow = false;
  });
  // block closing the channel at the bottom
  accMesh(g, grain(new THREE.BoxGeometry(chan, 0.020, zFace - zFloor), 0.2, 0.1), woodMat, 0, -H / 2 + 0.010, (zFace + zFloor) / 2);

  // two glass bulbs: rounded outer end, cone into the neck at the clamp
  const R = 0.0096, zGlass = zFloor + R + 0.0003;
  const neck = Y(0.490), topEnd = Y(0.034), botEnd = -H / 2 + 0.020;
  const bulb = (end, r, from, to) => {                          // lathe profile between the heights from..to (from < to)
    const dir = Math.sign(end - neck), len = Math.abs(end - neck), cone = 0.016;
    const rAt = y => {
      const a = Math.abs(y - neck), b = len - a;
      const k = a < cone ? 0.24 + 0.76 * Math.sin(a / cone * Math.PI / 2) : 1;
      const cap = b < r ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - b / r, 2))) : 1;
      return Math.max(0.0001, r * k * cap);
    };
    const lo = Math.max(from, Math.min(neck, end)), hi = Math.min(to, Math.max(neck, end)), pts = [];
    pts.push(new THREE.Vector2(0.0001, lo));
    for (let i = 0; i <= 90; i++) { const y = lo + (hi - lo) * i / 90; pts.push(new THREE.Vector2(rAt(y - 0.0000001 * dir), y)); }
    pts.push(new THREE.Vector2(0.0001, hi));
    return new THREE.LatheGeometry(pts, 40);
  };

  // sand: set.timerSand = share still in the upper bulb (0 = run through)
  const upper = set.timerSand || 0;
  const sand = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 1, emissive: 0xf4f1e8, emissiveIntensity: 0.12 });
  const put = geo => { const m = accMesh(g, geo, sand, 0, 0, zGlass); m.castShadow = false; };
  if (upper > 0) put(bulb(topEnd, R - 0.0014, neck, neck + upper * (topEnd - neck)));
  put(bulb(botEnd, R - 0.0014, botEnd, botEnd + Math.max(0.07, 1 - upper) * 0.092));

  const glass = new THREE.MeshPhysicalMaterial({ color: 0xfff6ea, transparent: true, opacity: 0.2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false });
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
  [topEnd, botEnd].forEach(end => {
    const m = accMesh(g, bulb(end, R, -H, H), glass, 0, 0, zGlass); m.castShadow = false; m.renderOrder = 2;
    const len = Math.abs(end - neck) - 0.034;                   // the long reflection line seen on the photos
    const s = accMesh(g, new THREE.PlaneGeometry(0.0013, len), shine, -R * 0.35, (end + neck) / 2, zGlass + R * 0.95); s.castShadow = false; s.renderOrder = 3;
  });

  // steel clamp over the neck, a screw into each rail
  const steel = new THREE.MeshStandardMaterial({ color: 0xe4e6e8, metalness: 0.9, roughness: 0.22, envMap: accSteelEnvTex() });
  [-1, 1].forEach(s => {                                         // flat ear + round-headed screw on each rail
    accMesh(g, new THREE.BoxGeometry(0.0085, 0.0038, 0.0010), steel, s * 0.0132, neck, zFace + 0.0005);
    const ear = accMesh(g, new THREE.CylinderGeometry(0.0033, 0.0033, 0.0010, 24), steel, s * 0.0165, neck, zFace + 0.0005); ear.rotation.x = Math.PI / 2;
    const head = accMesh(g, new THREE.SphereGeometry(0.0024, 20, 10), steel, s * 0.0165, neck, zFace + 0.0010); head.scale.z = 0.45;
    accMesh(g, new THREE.BoxGeometry(0.0030, 0.0006, 0.0002), P.tick, s * 0.0165, neck, zFace + 0.0021).rotation.z = 0.6 * s;
  });
  // middle of the clamp: a strap bowed forward round the glass neck
  const strap = accMesh(g, new THREE.CylinderGeometry(0.0108, 0.0108, 0.0060, 32, 1, true, -Math.PI / 2, Math.PI), steel, 0, neck, zFace);
  strap.scale.z = 0.2;
  g.position.z = D / 2;      // wall items are placed with their origin ON the wall lining: keep the whole frame in front of it
  const out = new THREE.Group(); out.add(g);
  return out;
}

// Wall mounted, faces +Z, height ≈ 0.30.
// ---- Sand timer 553 (Essential and Dragon), from the user's product render ------------------------------------
// 67 x 340 x 34 mm. The front face is the render itself, straightened (js/modules/timer-img.js); windows,
// glass tubes and sand are real 3D.
const accTimerTex = new Map();
function accBuildCasedTimer(P) {
  const MM = 0.001, W = 67, H = 340, g = new THREE.Group();
  const key = P.black ? 'faceBlack' : 'face';
  if (!accTimerTex.has(key)) {
    const t = new THREE.TextureLoader().load(TIMER_IMG[key]);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    accTimerTex.set(key, t);
  }
  const map = accTimerTex.get(key);
  // the picture keeps its own shading, so part of it glows by itself to stay true in the warm cabin light
  const wood = tint => new THREE.MeshStandardMaterial({ map, color: tint, emissive: tint, emissiveMap: map, emissiveIntensity: 0.18, roughness: 0.7 });
  const rounded = (path, x0, x1, y0, y1, r) => {
    const [a, b, c, d, q] = [x0, x1, y0, y1, r].map(v => v * MM);
    path.moveTo(a + q, c); path.lineTo(b - q, c); path.quadraticCurveTo(b, c, b, c + q); path.lineTo(b, d - q);
    path.quadraticCurveTo(b, d, b - q, d); path.lineTo(a + q, d); path.quadraticCurveTo(a, d, a, d - q);
    path.lineTo(a, c + q); path.quadraticCurveTo(a, c, a + q, c);
    return path;
  };
  // slab from z0 to z1; the face picture is laid over the front, the edges take a strip of its plain wood
  const slab = (w, h, z0, z1, mat, holes = []) => {
    const shape = rounded(new THREE.Shape(), -w / 2, w / 2, -h / 2, h / 2, 1.2);
    holes.forEach(([x0, x1, y0, y1], i) => shape.holes.push(rounded(new THREE.Path(), x0, x1, y0, y1, i ? 1.5 : 4.5)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: (z1 - z0) * MM, bevelEnabled: false, curveSegments: 8 });
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / MM, y = pos.getY(i) / MM, z = pos.getZ(i) / MM;
      if (Math.abs(nor.getZ(i)) > 0.5) uv.setXY(i, x / W + 0.5, y / H + 0.5);
      else if (Math.abs(nor.getX(i)) > Math.abs(nor.getY(i))) uv.setXY(i, 0.02 + z / W * 0.2, y / H + 0.5);
      else uv.setXY(i, 0.02 + (x / W + 0.5) * 0.12, 0.49 + z / H * 0.2);
    }
    accMesh(g, geo, mat, 0, 0, z0 * MM);
  };
  const front = 17, floor = front - 19;                                      // z of the face and of the window floor
  slab(W, H, floor - 3, front, wood(0xc8c8c8), TIMER_IMG.win);                // main board with the two windows
  slab(W - 5, H - 4, floor - 6, floor - 3, wood(0x8a8a8a));                   // groove
  slab(W, H - 8, -17, floor - 6, wood(0xb4b4b4));                             // back strip
  TIMER_IMG.win.forEach(([x0, x1, y0, y1]) => {                               // shaded wooden floor of each window
    accMesh(g, new THREE.PlaneGeometry((x1 - x0) * MM, (y1 - y0) * MM), accMat(P.black ? 0x141210 : 0x5a4837, 0.9), (x0 + x1) / 2 * MM, (y0 + y1) / 2 * MM, (floor + 0.2) * MM);
  });

  // tube profile: flat ends with rounded corners
  const rod = (r, y0, y1, corner, mat, x) => {
    const pts = [new THREE.Vector2(0.0001, y0 * MM)];
    for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; pts.push(new THREE.Vector2((r - corner + Math.cos(a) * corner) * MM, (y0 + corner + Math.sin(a) * corner) * MM)); }
    for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push(new THREE.Vector2((r - corner * 0.5 + Math.cos(a) * corner * 0.5) * MM, (y1 - corner * 0.5 + Math.sin(a) * corner * 0.5) * MM)); }
    pts.push(new THREE.Vector2(0.0001, y1 * MM));
    return accMesh(g, new THREE.LatheGeometry(pts, 32), mat, x * MM, 0, (front - 10) * MM);
  };
  const glass = new THREE.MeshStandardMaterial({ color: 0xa99d90, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.5, depthWrite: false });
  const sand = new THREE.MeshStandardMaterial({ color: 0xf4f5f6, emissive: 0xeef2ff, emissiveIntensity: 0.28, roughness: 0.95 });
  TIMER_IMG.tube.forEach((t, i) => {
    const [x0, x1] = TIMER_IMG.win[i], x = (x0 + x1) / 2 - 0.8;
    rod(t.r - 0.2, t.bottom + 0.2, t.sand, 5, sand, x);
    rod(t.r, t.bottom, t.top, 5, glass, x).castShadow = false;
  });
  g.children.forEach(c => { c.position.z += 17 * MM; });                      // back on the wall, not sunk into it
  return g;
}

// ---- Rounded sand timer 554 (Signature), natural and black, from the user's product render -------------------
// 65 x 340 x 34 mm. The print is the same turned 180 degrees, so one half is drawn and then repeated.
function accRoundTimerTex(black) {
  return accCanvasTex('timer-round-' + (black ? 'black' : 'natural'), 520, 2720, (c, w, h) => {
    c.scale(8, 8);                                              // 8 px per mm
    c.fillStyle = black ? '#eeeae2' : '#2b180c'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const half = () => {                                        // mm: x from the centre line, y below the middle
      c.font = 'bold 7px Arial, Helvetica, sans-serif';
      [['15', 57], ['10', 83.8], ['5', 110.6], ['0', 137.4]].forEach(([t, y]) => c.fillText(t, 21, y));
      c.font = 'bold 5.5px Arial, Helvetica, sans-serif'; c.fillText('M I N', 21, 32);
      for (let i = 0; i <= 15; i++) { const major = i % 5 === 0, len = major ? 10.5 : 6.5; c.fillRect(-13.5 - len, 57 + i * 5.36 - 0.6, len, major ? 1.4 : 0.9); }
      c.font = 'bold 11.5px "Times New Roman", Georgia, serif'; c.fillText('SAWO', 0, 154);
    };
    c.translate(32.5, 170); half(); c.rotate(Math.PI); half();
  });
}

function accBuildRoundTimer(P, set) {
  const MM = 0.001, W = 65, H = 340, D = 34, b = 1.5, g = new THREE.Group();
  const hex = P.black ? 0x23272e : (set.timerWood || set.wood);
  const map = accStaveTex(hex, 1);
  const wood = tint => new THREE.MeshStandardMaterial({ map, color: tint, roughness: P.black ? 0.42 : 0.68 });
  const body = wood(0xffffff), edge = wood(0xb8b8b8);

  // capsule slab from z0 to z1 with rounded edges; holes = [x0, x1, y0, y1] windows
  const slab = (inset, z0, z1, bevel, mat, holes = []) => {
    const r = (W / 2 - inset - bevel) * MM, s = (H / 2 - W / 2) * MM, sh = new THREE.Shape();
    sh.absarc(0, s, r, 0, Math.PI, false); sh.absarc(0, -s, r, Math.PI, Math.PI * 2, false); sh.closePath();
    holes.forEach(([x0, x1, y0, y1]) => {
      const [a, c, d, e] = [x0 - bevel, x1 + bevel, y0 - bevel, y1 + bevel].map(v => v * MM), q = 6 * MM, p = new THREE.Path();
      p.moveTo(a + q, d); p.lineTo(c - q, d); p.quadraticCurveTo(c, d, c, d + q); p.lineTo(c, e - q); p.quadraticCurveTo(c, e, c - q, e);
      p.lineTo(a + q, e); p.quadraticCurveTo(a, e, a, e - q); p.lineTo(a, d + q); p.quadraticCurveTo(a, d, a + q, d);
      sh.holes.push(p);
    });
    const geo = new THREE.ExtrudeGeometry(sh, { depth: (z1 - z0 - 2 * bevel) * MM, bevelEnabled: bevel > 0, bevelThickness: bevel * MM, bevelSize: bevel * MM, bevelSegments: 4, curveSegments: 32 });
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + (pos.getX(i) + pos.getZ(i)) / (W * MM) * 0.4, 0.5 + pos.getY(i) / (H * MM));
    accMesh(g, geo, mat, 0, 0, (z0 + bevel) * MM);
  };
  const front = D / 2, floor = -6, windows = [[-9, 9, 8.5, 140], [-9, 9, -140, -8.5]];
  slab(0, floor, front, b, body, windows);                      // face board with the two windows
  slab(3, -10, floor, 0, edge);                                 // groove
  slab(0, -D / 2, -10, b, body);                                // back board

  const print = accMesh(g, new THREE.PlaneGeometry(W * MM, H * MM), new THREE.MeshStandardMaterial({ map: accRoundTimerTex(P.black), transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0, (front + 0.1) * MM);
  print.castShadow = false;

  // glass tubes, one per window; sand stands in the bottom of each (mid-run, as on the render)
  const R = 7.6, zT = 5;
  const tube = (r, y0, y1, mat) => {
    const pts = [new THREE.Vector2(0.0001, y0 * MM)];
    for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; pts.push(new THREE.Vector2((r - 4.5 + Math.cos(a) * 4.5) * MM, (y0 + 4.5 + Math.sin(a) * 4.5) * MM)); }
    pts.push(new THREE.Vector2(r * MM, (y1 - 1.2) * MM), new THREE.Vector2((r - 1.2) * MM, y1 * MM), new THREE.Vector2(0.0001, y1 * MM));
    const m = accMesh(g, new THREE.LatheGeometry(pts, 32), mat, 0, 0, zT * MM); m.castShadow = false;
    return m;
  };
  const sand = new THREE.MeshStandardMaterial({ color: 0xe9e8e2, emissive: 0xffffff, emissiveIntensity: 0.1, roughness: 0.95 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xe8ded0, transparent: true, opacity: 0.22, roughness: 0.05, clearcoat: 1, depthWrite: false });
  const shine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false });
  [[9.5, 139, 50], [-139, -9.5, -83]].forEach(([y0, y1, level]) => {
    tube(R - 0.9, y0 + 0.8, level, sand);
    tube(R, y0, y1, glass).renderOrder = 2;
    const s = accMesh(g, new THREE.PlaneGeometry(1.3 * MM, (y1 - y0 - 14) * MM), shine, -R * 0.4 * MM, (y0 + y1) / 2 * MM, (zT + R * 0.94) * MM); s.castShadow = false; s.renderOrder = 3;
  });

  g.position.z = D / 2 * MM;   // wall items are placed with their origin ON the wall lining: keep the whole timer in front of it
  const out = new THREE.Group(); out.add(g);
  return out;
}

function accBuildTimer(P, style, set) {
  if (style === 'twin') return accBuildFrameTimer(P, set);
  if (style === 'rounded') return accBuildRoundTimer(P, set);
  return accBuildCasedTimer(P);
}

// ---- Square thermo-hygrometer 225-TH (Signature and Dragon), from the user's product render ------------------
// 178 x 178 x 33 mm. Frame face and dial are the render itself, straightened (js/modules/hygro-img.js).
const accHygroTex = new Map();
function accHygroImg(key) {
  if (!accHygroTex.has(key)) {
    const t = new THREE.TextureLoader().load(HYGRO_IMG[key]);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    accHygroTex.set(key, t);
  }
  return accHygroTex.get(key);
}
function accBuildSquareHygro(g, P) {
  const MM = 0.001, S = 178, D = 33, [x0, x1, y0, y1, depth] = HYGRO_IMG.win;
  const rounded = (path, xa, xb, ya, yb, r) => {
    const [a, b, c, d, q] = [xa, xb, ya, yb, r].map(v => v * MM);
    path.moveTo(a + q, c); path.lineTo(b - q, c); path.quadraticCurveTo(b, c, b, c + q); path.lineTo(b, d - q);
    path.quadraticCurveTo(b, d, b - q, d); path.lineTo(a + q, d); path.quadraticCurveTo(a, d, a, d - q);
    path.lineTo(a, c + q); path.quadraticCurveTo(a, c, a + q, c);
    return path;
  };
  // the picture keeps its own shading, so part of it glows by itself to stay true in the warm cabin light
  const photo = (map, fill) => new THREE.MeshStandardMaterial({ map, color: 0xb4b4b4, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: fill, roughness: 0.7 });
  const faceMap = accHygroImg(P.black ? 'faceBlack' : 'face');
  const face = photo(faceMap, 0.2);

  const shape = rounded(new THREE.Shape(), -S / 2, S / 2, -S / 2, S / 2, 3);
  shape.holes.push(rounded(new THREE.Path(), x0, x1, y0, y1, 3));
  const body = new THREE.ExtrudeGeometry(shape, { depth: D * MM, bevelEnabled: false, curveSegments: 6 });
  // face picture laid flat over the front; on the edges the grain runs across the depth
  const pos = body.attributes.position, nor = body.attributes.normal, uv = body.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / (S * MM) + 0.5, y = pos.getY(i) / (S * MM) + 0.5, z = pos.getZ(i) / (S * MM);
    if (Math.abs(nor.getZ(i)) > 0.5) uv.setXY(i, x, y);
    else if (Math.abs(nor.getX(i)) > Math.abs(nor.getY(i))) uv.setXY(i, 0.03 + z, y);
    else uv.setXY(i, x, 0.9 + z * 0.4);
  }
  accMesh(g, body, face, 0, 0, -D / 2 * MM);

  // inner walls of the opening are pale grey, like the bezel in the render
  const rim = new THREE.Shape(); rounded(rim, x0, x1, y0, y1, 3);
  rim.holes.push(rounded(new THREE.Path(), x0 + 0.8, x1 - 0.8, y0 + 0.8, y1 - 0.8, 2.4));
  accMesh(g, new THREE.ExtrudeGeometry(rim, { depth: (depth - 0.3) * MM, bevelEnabled: false }), accMat(0x8d8a86, 0.6), 0, 0, (D / 2 - depth) * MM);

  const dial = new THREE.Mesh(new THREE.PlaneGeometry((x1 - x0) * MM, (y1 - y0) * MM), photo(accHygroImg('dial'), 0.25));
  dial.position.set((x0 + x1) / 2 * MM, (y0 + y1) / 2 * MM, (D / 2 - depth) * MM);
  g.add(dial);
}

// ---- Octagon thermometer 220-TD (Traditional set), from the user's product render -----------------------------
// 136 x 136 x 34 mm: an octagon base with a raised octagon plate. Wood and dial are the render itself, straightened
// (js/modules/accessories-thermo-img.js).
let accThermoTex = null;
function accBuildOctagonThermo(g, P) {
  if (!accThermoTex) {
    accThermoTex = new THREE.TextureLoader().load(THERMO_IMG.face);
    accThermoTex.colorSpace = THREE.SRGBColorSpace; accThermoTex.anisotropy = 8;
  }
  const S = 0.136, BASE = 0.026, TOP = 0.008, map = accThermoTex;
  // the picture keeps its own shading, so part of it glows by itself to stay true in the warm cabin light
  const photo = (color, fill) => new THREE.MeshStandardMaterial({ map, color, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: fill, roughness: 0.7 });
  const wood = P.black ? photo(0x2a2a2a, 0) : photo(0x7a7a7a, 0.42);
  const at = ([u, v]) => new THREE.Vector2((u - 0.5) * S, (0.5 - v) * S);
  const slab = (pts, z0, depth) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(at)), { depth, bevelEnabled: false });
    // picture laid flat over the front; on the edges the grain runs across the depth
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) / S + 0.5, y = pos.getY(i) / S + 0.5, z = pos.getZ(i) / S;
      if (Math.abs(nor.getZ(i)) > 0.5) uv.setXY(i, x, y);
      else if (Math.abs(nor.getX(i)) > Math.abs(nor.getY(i))) uv.setXY(i, 0.05 + z * 0.2, y);
      else uv.setXY(i, x, 0.06 + z * 0.2);
    }
    accMesh(g, geo, wood, 0, 0, z0);
  };
  const z0 = -(BASE + TOP) / 2;
  slab(THERMO_IMG.outer, z0, BASE);
  slab(THERMO_IMG.inner, z0 + BASE, TOP);
  // dial with its glass, cut round from the same picture
  const [cu, cv, r] = THERMO_IMG.dial, disc = new THREE.CircleGeometry(r * S, 64), uv = disc.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, cu + (uv.getX(i) - 0.5) * 2 * r, 1 - cv + (uv.getY(i) - 0.5) * 2 * r);
  const c = at([cu, cv]);
  accMesh(g, disc, photo(0x6e6e6e, 0.52), c.x, c.y, -z0 + 0.0004);
}

// Wall mounted, faces +Z.
function accBuildThermo(P, style) {
  const g = new THREE.Group();
  if (style === 'dual') {
    accMesh(g, accChamferGeo(0.34, 0.17, 0.026, 0.028), P.wood);
    [['therm', -0.085], ['hygro', 0.085]].forEach(([kind, x]) => {
      const rim = accMesh(g, new THREE.TorusGeometry(0.058, 0.006, 10, 40), P.steel, x, 0.006, 0.016);
      accPlane(g, 0.112, 0.112, accDialTex(kind), x, 0.006, 0.0155);
      rim.castShadow = false;
    });
  } else if (style === 'octagon') {
    accBuildOctagonThermo(g, P);
  } else {
    accBuildSquareHygro(g, P);
  }
  return g;
}

// 149 x 79 x 8 mm (price list 950-H). Faces +Z.
function accBuildSign() {
  const g = new THREE.Group(), w = 0.149, h = 0.079, t = 0.008, b = 0.0018;
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, w / 2 - b, h / 2 - b, 0, Math.PI * 2, false, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: t - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 64 });
  geo.translate(0, 0, -(t - 2 * b) / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  const map = accSignTex();
  accMesh(g, geo, new THREE.MeshStandardMaterial({ map, color: 0xd8d8d8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.2, roughness: 0.6 }));
  return g;
}

// Guidelines plaque: a wooden board whose front face is the user's photo of the real engraved SAWO plaque
// (js/modules/accessories-plaque-img.js). Size measured on the Traditional set photo: ~15 cm wide.
// Faces +Z. Tweak ACC_PLAQUE (metres) or the study page concepts/basic-set-render.html.
const ACC_PLAQUE = { w: 0.15, t: 0.012 };
let accPlaqueTexCache = null;
function accPlaqueImgTex() {
  if (!accPlaqueTexCache) {
    accPlaqueTexCache = new THREE.TextureLoader().load(ACC_PLAQUE_IMG);   // data URI: works from file:// too
    accPlaqueTexCache.colorSpace = THREE.SRGBColorSpace; accPlaqueTexCache.anisotropy = 8;
  }
  return accPlaqueTexCache;
}
function accBuildPlaque(P) {
  const g = new THREE.Group(), w = ACC_PLAQUE.w, h = w * ACC_PLAQUE_ASPECT, t = ACC_PLAQUE.t;
  accMesh(g, new THREE.BoxGeometry(w, h, t), accMat(0xdcc196, 0.7));                 // board (edges)
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: accPlaqueImgTex(), roughness: 0.7 }));
  face.position.z = t / 2 + 0.0004; face.receiveShadow = true; g.add(face);
  return g;
}

// SAWO Sauna Scent 250 ml: amber Boston-round bottle, ribbed black cap, wrap label. 6.6 cm wide, 15.8 cm high.
// Model from the render study concepts/basic-set-render.html (approved by the user 2026-12-07). Label faces +Z.
let accScentMats = null;
function accBuildScent() {
  if (!accScentMats) {
    const rc = document.createElement('canvas'); rc.width = 512; rc.height = 8; const rg = rc.getContext('2d');
    rg.fillStyle = '#777'; rg.fillRect(0, 0, 512, 8); for (let i = 0; i < 512; i += 8) { rg.fillStyle = '#222'; rg.fillRect(i, 0, 3, 8); }
    const ribs = new THREE.CanvasTexture(rc); ribs.wrapS = THREE.RepeatWrapping;
    accScentMats = {
      glass: new THREE.MeshPhysicalMaterial({ color: 0x4a2208, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transmission: 0.18, thickness: 0.02, ior: 1.5, envMapIntensity: 1.4 }),
      cap: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.45, bumpMap: ribs, bumpScale: 2 }),
      label: new THREE.MeshStandardMaterial({ map: accLabelTex(), roughness: 0.75 })
    };
  }
  const M = accScentMats, g = new THREE.Group(), r = 0.033;
  const prof = [[0, 0], [r - 0.003, 0], [r, 0.004], [r, 0.120], [r * 0.93, 0.128], [r * 0.62, 0.136], [0.0125, 0.140], [0.0115, 0.146], [0, 0.146]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  accMesh(g, new THREE.LatheGeometry(prof, 64), M.glass);
  accMesh(g, new THREE.CylinderGeometry(0.0135, 0.0135, 0.014, 48), M.cap, 0, 0.151, 0);
  accMesh(g, new THREE.CylinderGeometry(0.0128, 0.0135, 0.0015, 48), M.cap, 0, 0.158, 0);
  accMesh(g, new THREE.CylinderGeometry(r + 0.0004, r + 0.0004, 0.089, 64, 1, true, -2.25, 4.5), M.label, 0, 0.0205 + 0.089 / 2, 0);
  return g;
}

// Aroma stone cup: speckled grey stone with a wide round hollow (user's photo, 2026-12-08: lit colour ~136,131,128, grain +-17).
function accStoneTex() {
  return accCanvasTex('stone-speckle', 512, 512, (g, W, H) => {
    let seed = 5551212; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    g.fillStyle = 'rgb(136,131,128)'; g.fillRect(0, 0, W, H);
    const blob = (n, rmin, rmax, light, a) => { for (let i = 0; i < n; i++) {         // wraps round both edges so the seam hides
      const x = rnd() * W, y = rnd() * H, r = rmin + rnd() * (rmax - rmin), v = light ? 150 + rnd() * 70 : 20 + rnd() * 60;
      g.fillStyle = `rgba(${v | 0},${(v - 2) | 0},${(v - 4) | 0},${a * (0.5 + rnd() * 0.5)})`;
      [[0, 0], [-W, 0], [W, 0], [0, -H], [0, H]].forEach(([ox, oy]) => { g.beginPath(); g.arc(x + ox, y + oy, r, 0, 6.3); g.fill(); }); } };
    blob(260, 10, 26, false, 0.05); blob(260, 10, 26, true, 0.05);    // soft patches
    blob(5200, 0.7, 2.0, false, 0.75); blob(4200, 0.7, 1.8, true, 0.75); // fine dark / light speckle
  });
}

function accBuildStone(P) {
  const g = new THREE.Group(), r = 0.04, h = 0.09, ri = 0.022, depth = 0.07, map = accStoneTex();
  const mk = k => new THREE.MeshStandardMaterial({ map, color: new THREE.Color().setScalar(0.3 * k), emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.85 * k, roughness: 0.95 });
  const V = a => a.map(([x, y]) => new THREE.Vector2(x, y));
  // outside + rim, then the hollow (darker, as it sits in shade)
  accMesh(g, new THREE.LatheGeometry(V([[0, 0], [r - 0.002, 0], [r, 0.002], [r, h - 0.002], [r - 0.002, h], [ri + 0.002, h]]), 64), mk(1));
  accMesh(g, new THREE.LatheGeometry(V([[ri + 0.002, h], [ri, h - 0.002], [ri, h - depth], [0, h - depth]]), 64), mk(0.6));
  return g;
}

// 515 headrest finishes, matched to the user's two SAWO photos (natural tan ~175,147,104; charcoal ~68,68,70).
// lit = share left to the room lights; the rest glows its own colour, so the warm sauna light cannot turn it orange or crush the black.
const ACC_HEADREST = {
  natural: { face: '#9f825a', grain: '90,64,32', k: 1, edge: '#a8895f', lit: 0.22, glow: 0.80, rough: 0.62, stamp: 'rgba(52,28,10,.92)' },
  black:   { face: '#3b3b3d', grain: '12,12,12', k: 0.3, edge: '#2b2825', lit: 0.22, glow: 0.84, rough: 0.55, stamp: 'rgba(4,4,4,.96)' } };
// Fine straight grain running across the board (along its width), or the plywood layers on the cut edges.
function accHeadrestTex(name, base, grain, edge, k = 1) {
  return accCanvasTex(`headrest-${name}-${edge ? 'edge' : 'face'}`, edge ? 64 : 1024, edge ? 64 : 256, (c, w, h) => {
    let n = 11; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    if (edge) { for (let y = 8; y < h; y += 13) { c.fillStyle = `rgba(${grain},0.22)`; c.fillRect(0, y, w, 2); } return; }
    for (let i = 0; i < 22; i++) { const x = r() * w; c.fillStyle = `rgba(${grain},${(0.03 + r() * 0.08) * k})`; c.fillRect(x, 0, 8 + r() * 36, h); }
    for (let i = 0; i < 230; i++) {
      const x = r() * w, ph = r() * 6, wob = r() * 2.5;
      c.strokeStyle = `rgba(${grain},${(0.10 + r() * 0.32) * k})`; c.lineWidth = 0.7 + r() * 1.6; c.beginPath();
      for (let y = 0; y <= h; y += 16) c.lineTo(x + Math.sin(y / 60 + ph) * wob, y);
      c.stroke();
    }
  });
}
// Wave headrest, width along X, wave profile along Z.
function accBuildHeadrest(P, set) {
  // Bent-plywood wave board (SAWO photo): constant section along X, thin sheet (1.4 cm) that curves up from a foot,
  // crest, shallow valley, second crest, then drops to the bench. Hollow underneath. Section runs along Z.
  const g = new THREE.Group();
  const EXT = 0.293, PROF = 0.275, T = 0.013, M = 24, NS = 160;
  const ctrl = [[0, 0.0], [0.010, 0.018], [0.028, 0.040], [0.052, 0.055], [0.078, 0.058], [0.108, 0.051], [0.140, 0.041], [0.168, 0.041], [0.196, 0.047], [0.222, 0.046], [0.250, 0.034], [0.275, 0.018], [0.2935, 0.0]]
    .map(([u, y]) => new THREE.Vector3(u, y, 0));
  const curve = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
  const pts = curve.getSpacedPoints(NS);
  const u0 = pts[0].x, uMax = pts[NS].x, sc = PROF / (uMax - u0);
  const pos = [], uv = [], idx = [];
  const top = [], bot = [], arc = [];
  let s = 0;
  pts.forEach((q, i) => {
    const tg = curve.getTangent(i / NS), nx = -tg.y, ny = tg.x;           // normal pointing up
    if (i) s += q.distanceTo(pts[i - 1]);
    arc.push(s);
    top.push([(q.x - u0) * sc, q.y]);
    bot.push([(q.x - u0) * sc - nx * T, q.y - ny * T]);
  });
  const Z = u => -(u - PROF / 2);                                           // profile coordinate -> world Z
  const X = j => -EXT / 2 + EXT * j / M;
  const v3 = k => new THREE.Vector3(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]);
  const addV = (x, y, z, a, b) => { pos.push(x, y, z); uv.push(a, b); return pos.length / 3 - 1; };
  const tri = (a, b, c, hint) => {
    const A = v3(a), B = v3(b), C = v3(c), n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A));
    if (n.dot(hint) < 0) idx.push(a, c, b); else idx.push(a, b, c);
  };
  const grid = (arr, hint) => {
    const base = pos.length / 3;
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= M; j++) addV(X(j), arr[i][1], Z(arr[i][0]), arc[i] * 3.2, X(j) * 1.4);
    for (let i = 0; i < NS; i++) for (let j = 0; j < M; j++) {
      const p = base + i * (M + 1) + j, q = p + 1, r = p + M + 1, w = r + 1;
      tri(p, q, r, hint); tri(q, w, r, hint);
    }
  };
  grid(top, new THREE.Vector3(0, 1, 0));
  grid(bot, new THREE.Vector3(0, -1, 0));
  const faces = idx.length;
  [[-1, 0], [1, M]].forEach(([sg, j]) => {                                   // the two side faces (plywood layers show here)
    const base = pos.length / 3;
    for (let i = 0; i <= NS; i++) { addV(X(j), top[i][1], Z(top[i][0]), arc[i] * 3.2, top[i][1] * 6); addV(X(j), bot[i][1], Z(bot[i][0]), arc[i] * 3.2, bot[i][1] * 6); }
    for (let i = 0; i < NS; i++) { const p = base + i * 2; tri(p, p + 1, p + 2, new THREE.Vector3(sg, 0, 0)); tri(p + 1, p + 3, p + 2, new THREE.Vector3(sg, 0, 0)); }
  });
  [[0, -1], [NS, 1]].forEach(([i, sg]) => {                                  // the two cut ends
    const base = pos.length / 3, tg = curve.getTangent(i / NS), h = new THREE.Vector3(0, -tg.y * sg * 0 + 0, -tg.x * sg * -1);
    for (let j = 0; j <= M; j++) { addV(X(j), top[i][1], Z(top[i][0]), 0, X(j) * 1.4); addV(X(j), bot[i][1], Z(bot[i][0]), 0.05, X(j) * 1.4); }
    const hint = new THREE.Vector3(0, sg * tg.y, -sg * tg.x);
    for (let j = 0; j < M; j++) { const p = base + j * 2; tri(p, p + 1, p + 2, hint); tri(p + 1, p + 3, p + 2, hint); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  geo.addGroup(0, faces, 0); geo.addGroup(faces, idx.length - faces, 1);
  // soft baked light, as in the product photo: crests and the long drop lighter, the valley darker
  const nrm = geo.attributes.normal, shade = [], light = new THREE.Vector3(0, 1, -0.45).normalize(), nv = new THREE.Vector3();
  for (let i = 0; i < nrm.count; i++) {
    const k = 0.80 + 0.24 * Math.max(0, nv.fromBufferAttribute(nrm, i).dot(light)) + 1.6 * Math.max(0, pos[3 * i + 1] - 0.036);
    shade.push(k, k, k);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  const name = P.black ? 'black' : 'natural', F = ACC_HEADREST[name];
  const mat = (base, edge) => {
    const map = accHeadrestTex(name, base, F.grain, edge, F.k); map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const m = new THREE.MeshStandardMaterial({ map, color: new THREE.Color().setScalar(F.lit), emissive: 0xffffff, emissiveMap: map, emissiveIntensity: F.glow, roughness: F.rough, vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + String.fromCharCode(10) + 'totalEmissiveRadiance *= vColor.rgb;'); };
    return m;
  };
  accMesh(g, geo, [mat(F.face, false), mat(F.edge, true)]);
  // SAWO stamped on the long drop near one end: a thin strip that follows the surface
  const stamp = accCanvasTex('headrest-sawo-' + name, 256, 80, (c, w, h) => {
    c.fillStyle = F.stamp; c.font = `bold ${Math.round(h * 0.82)}px "Times New Roman", Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SAWO', w / 2, h * 0.54);
  });
  const topY = u => { let i = 1; while (i < NS && top[i][0] < u) i++; const t = (u - top[i - 1][0]) / (top[i][0] - top[i - 1][0]); return top[i - 1][1] + (top[i][1] - top[i - 1][1]) * t; };
  const strip = new THREE.PlaneGeometry(1, 1, 24, 2), sp = strip.attributes.position, uc = 0.243;
  for (let i = 0; i < sp.count; i++) {
    const a = sp.getX(i), b = sp.getY(i), u = uc - a * 0.046;                  // reads toward +Z, letter tops toward +X
    sp.setXYZ(i, -EXT / 2 + 0.025 + b * 0.0145, topY(u) + 0.0008, Z(u));
  }
  strip.computeVertexNormals();
  const label = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ map: stamp, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide }));
  label.castShadow = false; g.add(label);
  return g;
}
// ---- Placement --------------------------------------------------------
// One display group per set, arranged like the set's product photo (assets/accessory-sets). Every number is in millimetres:
//   x = across the bench (+ = right when facing the sauna front), z = from the back line toward the room to the CENTRE of the piece,
//   ry = turn about the vertical, lean = tilt back (boards lean on the backrest), rot = [x, y, z] turn with order 'YXZ' (overrides ry / lean).
// Real sizes come from ACC_SIZES; the pieces are placed from the left of the photo to the right, back row first.
const ACC_LAYOUT = {
  basic: [
    { k: 'pail',   x: -40,  z: 140 },
    { k: 'timer',  x: 200,  z: 32,  lean: 0.05 },
    { k: 'scent',  x: 150,  z: 212 },
    { k: 'ladle',  x: -10,  z: 338, ry: -0.05 }
  ],
  traditional: [
    { k: 'sign',   x: -300, z: 118, lean: 0.14 },
    { k: 'thermo', x: -195, z: 45,  lean: 0.08 },
    { k: 'pail',   x: 20,   z: 145 },
    { k: 'scent',  x: 195,  z: 215 },
    { k: 'timer',  x: 258,  z: 36,  lean: 0.05 },
    { k: 'plaque', x: 352,  z: 16,  lean: 0.2 },
    { k: 'ladle',  x: 10,   z: 343, ry: -0.05 }
  ],
  essential: [
    { k: 'sign',   x: -330, z: 118, lean: 0.14 },
    { k: 'thermo', x: -185, z: 45,  lean: 0.08 },
    { k: 'pail',   x: 100,  z: 150 },
    { k: 'stone',  x: 185,  z: 250 },
    { k: 'scent',  x: 272,  z: 190 },
    { k: 'timer',  x: 338,  z: 38,  lean: 0.05 },
    { k: 'plaque', x: 435,  z: 16,  lean: 0.2 },
    { k: 'ladle',  x: 40,   z: 343, ry: -0.05 }
  ],
  signature: [
    { k: 'plaque',   x: -400, z: 16,  lean: 0.2 },
    { k: 'thermo',   x: -240, z: 45,  lean: 0.08 },
    { k: 'pail',     x: 0,    z: 145 },
    { k: 'stone',    x: 130,  z: 258 },
    { k: 'scent',    x: 215,  z: 195 },
    { k: 'timer',    x: 258,  z: 38,  lean: 0.05 },
    { k: 'sign',     x: 300,  z: 342, lean: 0.14 },
    { k: 'headrest', x: 520,  z: 190, ry: Math.PI / 2 },
    { k: 'ladle',    x: -60,  z: 343, ry: -0.05 }
  ],
  dragon: [
    { k: 'plaque',   x: -330, z: 16,  lean: 0.2 },
    { k: 'thermo',   x: -200, z: 45,  lean: 0.08 },
    { k: 'sign',     x: -270, z: 128, lean: 0.14 },
    { k: 'pail',     x: 30,   z: 150 },
    { k: 'stone',    x: 175,  z: 278 },
    { k: 'scent',    x: 235,  z: 205 },
    { k: 'timer',    x: 268,  z: 42,  lean: 0.05 },
    { k: 'ladle',    x: 350,  z: 120, rot: [0, Math.PI / 2, Math.PI / 2 - 0.12] },
    { k: 'headrest', x: 575,  z: 190, ry: Math.PI / 2 }
  ]
};
const ACC_CLUSTER_BACK = 0.062;     // metres between the bench's back edge and the back of the group (clears the leaning backrest boards)
const ACC_CLUSTER_SIDE = 0.07;      // free space kept to the bench ends

function accBuildCluster(set, P, has) {
  const key = state.accSet, layout = ACC_LAYOUT[key] || [];
  const make = {
    thermo: () => accBuildThermo(P, set.styles.thermo || 'square'), sign: () => accBuildSign(P), plaque: () => accBuildPlaque(P),
    timer: () => accBuildTimer(P, set.styles.timer || 'frame', set), headrest: () => accBuildHeadrest(P, set),
    pail: () => accBuildPail(P, set.styles.pail || 'coopered', set), scent: () => accBuildScent(P),
    ladle: () => accBuildLadle(P, set.styles.ladle || 'wood', set), stone: () => accBuildStone(P)
  };
  const cl = new THREE.Group();
  cl.userData.accKey = 'cluster';
  const parts = [];
  layout.forEach(it => {
    if (!has(it.k) || !make[it.k]) return;
    const o = accFitSize(make[it.k](), key, it.k);                  // real SAWO size
    const h = new THREE.Group();
    h.add(o);
    h.rotation.order = 'YXZ';
    if (it.rot) h.rotation.set(it.rot[0], it.rot[1], it.rot[2]);
    else h.rotation.set(-(it.lean || 0), (it.ry || 0) + (it.k === 'pail' ? (({ bail: ACC_PAIL_DRAGON, modern: ACC_PAIL_SIG }[set.styles.pail] || { rotY: 0 }).rotY) : 0), 0);
    h.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(h, true);              // lowest point on the bench, middle of the piece on its spot
    h.position.set(it.x / 1000 - (b.min.x + b.max.x) / 2, -b.min.y, it.z / 1000 - (b.min.z + b.max.z) / 2);
    cl.add(h);
    parts.push({ h, x: it.x / 1000 });
  });
  return { cl, parts };
}

function buildAccessorySet(ctx) {
  const set = ACC_SETS[state.accSet];
  if (typeof accMoveBegin === 'function') accMoveBegin(ctx);   // drag & move add-on (js/modules/accessories-move.js)
  if (typeof accMoveSyncVisible === 'function') accMoveSyncVisible(!!set);   // no set = nothing to move: hide the checkbox
  if (!set) return;
  const variant = set.img[state.accVariant] ? state.accVariant : 'natural';
  const P = accPalette(set, variant);
  const has = k => set.items.includes(k) && !state.accHidden[k];

  // The bench the group stands on: the widest bench top at the upper bench height (the heater's end is already cut off it)
  const B = ctx.bench;
  const tops = (ctx.benchRects || []).filter(r => Math.abs(r.y - ctx.upperBenchY) < 0.01 && r.x[1] - r.x[0] > 0.3 && r.z[1] - r.z[0] > 0.3);
  tops.sort((a, b) => (b.x[1] - b.x[0]) * 2 + (b.z[1] - b.z[0]) - ((a.x[1] - a.x[0]) * 2 + (a.z[1] - a.z[0])));
  const top = tops[0] || (B ? { x: B.upperX, z: B.upperZ } : { x: [-ctx.halfW * 0.8, ctx.halfW * 0.8], z: [-ctx.halfD + 0.05, -ctx.halfD + 0.6] });
  const x0 = Math.min(...top.x), x1 = Math.max(...top.x), z0 = Math.min(...top.z), z1 = Math.max(...top.z);
  const benchY = ctx.upperBenchY + 0.005;                      // bench surface

  const { cl, parts } = accBuildCluster(set, P, has);
  if (!parts.length) return;
  // squeeze the spacing (never the pieces) when the bench is short, then centre the group and put its back on z = 0
  let box = new THREE.Box3().setFromObject(cl, true);
  const turned = z1 - z0 > (x1 - x0) * 1.3 && x1 - x0 < 0.75;
  const avail = (turned ? z1 - z0 : x1 - x0) - 2 * ACC_CLUSTER_SIDE, width = box.max.x - box.min.x;
  if (width > avail && avail > 0.3) {
    const c = Math.max(0.8, avail / width), cx0 = (box.min.x + box.max.x) / 2;
    parts.forEach(p => { p.h.position.x = cx0 + (p.h.position.x - cx0) * c; });
    box = new THREE.Box3().setFromObject(cl, true);
  }
  const ox = -(box.min.x + box.max.x) / 2, oz = -box.min.z;
  cl.children.forEach(h => { h.position.x += ox; h.position.z += oz; });
  if (turned) {                                                // bench on a side wall: back of the group on the wall, facing the room centre
    const sg = (x0 + x1) / 2 < 0 ? -1 : 1;
    cl.rotation.y = -sg * Math.PI / 2;
    cl.position.set(sg < 0 ? x0 + ACC_CLUSTER_BACK : x1 - ACC_CLUSTER_BACK, benchY, (z0 + z1) / 2);
  } else cl.position.set((x0 + x1) / 2, benchY, z0 + ACC_CLUSTER_BACK);
  saunaGroup.add(cl);
  if (typeof accMoveRegister === 'function') accMoveRegister(cl, 'cluster', ctx);
  if (typeof accMoveFinish === 'function') accMoveFinish();   // re-apply the user's moves (state.accMoved)
}

// ---- Module 04 UI -------------------------------------------------------
function accItemList() {
  const set = ACC_SETS[state.accSet];
  return set ? set.items.filter(k => !state.accHidden[k]).map(k => ACC_ITEMS[k]) : [];
}

function renderAccessoryUI() {
  const sel = 'border-cedar-500/80 bg-cedar-500/10 text-white';
  const idle = 'border-studio-700 bg-studio-900 text-slate-300 hover:border-studio-600';
  const set = ACC_SETS[state.accSet];
  const variant = set && set.img[state.accVariant] ? state.accVariant : 'natural';

  const noneCard = `
    <button data-accset="none" class="acc-set-btn rounded-xl border p-2 text-left transition ${state.accSet === 'none' ? sel : idle}">
      <div class="h-[72px] rounded-lg bg-studio-950 border border-studio-800 flex items-center justify-center text-slate-500 text-[11px]">No accessories</div>
      <div class="mt-1.5 text-xs font-semibold">None</div>
    </button>`;
  const cards = Object.entries(ACC_SETS).map(([key, s]) => `
    <button data-accset="${key}" class="acc-set-btn rounded-xl border p-2 text-left transition ${state.accSet === key ? sel : idle}">
      <img src="${ACC_IMG_DIR}${s.img.natural}" alt="${s.name}" loading="lazy" class="h-[72px] w-full object-cover rounded-lg border border-studio-800" />
      <div class="mt-1.5 text-xs font-semibold">${s.name}</div>
    </button>`).join('');
  const accList = document.getElementById('acc-set-list'), accPanel = document.getElementById('acc-detail-panel');
  accList.after(accPanel);                       // park the panel outside the list before it is rebuilt
  accList.innerHTML = noneCard + cards;

  const detail = document.getElementById('acc-detail');
  document.getElementById('acc-preview-card').classList.toggle('hidden', !set);
  accPanel.classList.toggle('hidden', !set);
  if (!set) { detail.classList.add('hidden'); return; }
  detail.classList.remove('hidden');
  {                                              // finish colours + tick boxes sit under the clicked set (after the end of its grid row)
    const btns = [...accList.querySelectorAll('.acc-set-btn')], i = btns.findIndex(b => b.dataset.accset === state.accSet);
    const rowEnd = i % 2 === 0 && btns[i + 1] ? btns[i + 1] : btns[i];
    if (rowEnd) rowEnd.after(accPanel);
  }

  const variants = Object.keys(set.img);
  const varRow = document.getElementById('acc-variant-row');
  varRow.classList.toggle('hidden', variants.length < 2);
  document.getElementById('acc-variant-btns').innerHTML = variants.map(v => `
    <button data-accvar="${v}" class="accvar-btn" aria-pressed="${variant === v}"><i class="fx-swatch ${v === 'black' ? 'fx-swatch-black' : 'fx-swatch-hnat'}"></i>${v === 'black' ? 'Black' : 'Natural'}</button>`).join('');

  document.getElementById('acc-preview').src = ACC_IMG_DIR + set.img[variant];
  document.getElementById('acc-preview-name').textContent = set.name + (variant === 'black' ? ' · Black' : '');

  document.getElementById('acc-items').innerHTML = set.items.map(k => `
    <label class="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
      <input type="checkbox" data-accitem="${k}" class="rounded accent-cedar-500 w-3.5 h-3.5" ${state.accHidden[k] ? '' : 'checked'} />
      <span>${ACC_ITEMS[k]}</span>
    </label>`).join('');
}

// Reference photo popup: close with the X, a click on the backdrop, or Escape.
function accPhotoToggle(open) {
  const modal = document.getElementById('acc-photo-modal');
  if (open) {
    document.getElementById('acc-photo-full').src = document.getElementById('acc-preview').src;
    document.getElementById('acc-photo-title').textContent = document.getElementById('acc-preview-name').textContent;
  }
  modal.classList.toggle('hidden', !open);
  modal.classList.toggle('flex', open);
  document.getElementById(open ? 'acc-photo-close' : 'acc-preview-open').focus();
}
document.getElementById('acc-preview-open').addEventListener('click', () => accPhotoToggle(true));
document.getElementById('acc-photo-close').addEventListener('click', () => accPhotoToggle(false));
document.getElementById('acc-photo-modal').addEventListener('click', e => { if (e.target.id === 'acc-photo-modal') accPhotoToggle(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !document.getElementById('acc-photo-modal').classList.contains('hidden')) accPhotoToggle(false);
});

document.getElementById('tab-accessories').addEventListener('click', e => {
  const setBtn = e.target.closest('[data-accset]');
  const varBtn = e.target.closest('[data-accvar]');
  if (setBtn) {
    state.accSet = setBtn.dataset.accset;
    state.accVariant = 'natural';
    state.accHidden = {};
    state.accMoved = {};                  // a new set starts at the default spots
    state.accRot = {};                    // ... and at the default angles
  } else if (varBtn) {
    state.accVariant = varBtn.dataset.accvar;
  } else {
    return;
  }
  renderAccessoryUI();
  buildSauna();
});
document.getElementById('tab-accessories').addEventListener('change', e => {
  const item = e.target.closest('[data-accitem]');
  if (!item) return;
  state.accHidden[item.dataset.accitem] = !item.checked;
  buildSauna();
});
