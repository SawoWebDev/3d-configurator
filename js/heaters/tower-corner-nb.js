/* js/modules/heater-tower-corner-nb.js
 * MODULE: SAWO Tower Corner NB heater - quarter-round wire-ring tower that fills a room corner, two flat wall plates, built-in dials.
 * Approved in concepts/tower-corner-nb-render.html (2026-12-09); the model code is copied from that page, only wrapped for the app.
 * Size modelled (sawo.com/tower-corner-nb): the smallest model (TH2-30NB to TH3-60NB, 3.0-6.0 kW), 300 x 300 mm in the corner, 1380 mm high.
 * TODO (ask the user): arc radius (285 mm), post and base sizes, ring count (30), dial positions are estimated from the photo + drawing.
 * Safety distance on sawo.com: A = 125 (unit not stated, taken as mm), B = 1900 mm; drawing: 20 mm to the side wall, max 500 / max 900 mm cladding.
 * buildTowerCornerNBHeater(stoneStyle) returns a group standing on y = 0. Local frame: the ROOM CORNER is the origin, the two walls are the
 * planes x = 0 and z = 0, the quarter round grows toward +X and +Z. build-sauna.js places and turns it into the heater-side back corner.
 * Built once, then cloned. The stones are a child group (userData.stones). Plain script (not an ES module): needs the global THREE and renderer.
 */
'use strict';


const buildTowerCornerNBHeater = (() => {
  const LOGO = 'assets/heaters/shared/logo.png';
  const cache = {};
  let env = null;

  const D = { R: 0.285, foot: 0.036, rimY: 0.201, base: 0.218, ring0: 0.244, ring1: 1.362, rings: 30, wire: 0.0024, H: 1.38,
            postAlong: 0.020, postDepth: 0.032, tab: 0.0, roof: 0.045 };
const P = (phi, r, y) => new THREE.Vector3(r * Math.cos(phi), y, r * Math.sin(phi));       // phi from +X toward +Z

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

function buildTower(opts = {}) {
  const g = new THREE.Group(), stones = new THREE.Group(), inner = new THREE.Group();
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2 });
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xf4f5f8, metalness: 1, roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.12 });
  const post_m = new THREE.MeshPhysicalMaterial({ color: 0xb4b8be, metalness: 1, roughness: 0.28, clearcoat: 0.3, envMapIntensity: 1.0 });
  const black = new THREE.MeshStandardMaterial({ color: 0x151517, metalness: 0.2, roughness: 0.45 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  // quarter-round outline in the floor plane (shape y = -world z, so the extrusion rises along +Y)
  const sector = (r, a0 = 0, a1 = Math.PI / 2) => { const s = new THREE.Shape(); s.moveTo(0, 0); for (let i = 0; i <= 64; i++) { const a = a0 + (a1 - a0) * i / 64; s.lineTo(r * Math.cos(a), -r * Math.sin(a)); } s.closePath(); return s; };
  const drum = (r, y0, y1, mat) => { const geo = new THREE.ExtrudeGeometry(sector(r), { depth: y1 - y0, bevelEnabled: false, curveSegments: 4 }); geo.rotateX(-Math.PI / 2); return add(g, geo, mat, 0, y0, 0); };
  drum(D.R - 0.006, D.foot, D.rimY, skin);
  // folded rim on top of the drum: a flat step, a sloped shoulder and a wide flat lip (as in the photo)
  const rim = new THREE.Shape(); { const r0 = D.R - 0.006, r1 = D.R + 0.003; rim.moveTo(0, 0); rim.lineTo(r0, 0); rim.lineTo(r1, 0.004); rim.lineTo(r1, 0.017); rim.lineTo(r0 - 0.004, 0.017); rim.lineTo(0, 0.017); rim.closePath(); }
  const lathe = (pts, mat) => { const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 64, 0, Math.PI / 2); geo.rotateY(Math.PI / 2 - 0); return add(g, geo, mat); };
  // lathe sweeps theta from the +Z axis toward +X; rotate so it covers phi 0..90 deg between +X and +Z
  const ringLathe = (pts, mat) => { const geo = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 64, 0, Math.PI / 2); return add(g, geo, mat); };
  ringLathe([[0.0001, D.rimY + 0.017], [D.R - 0.012, D.rimY + 0.017], [D.R - 0.004, D.rimY + 0.012], [D.R + 0.002, D.rimY + 0.003], [D.R + 0.002, D.rimY - 0.001], [0.0001, D.rimY - 0.001]], steel);
  ringLathe([[D.R - 0.012, D.rimY + 0.017], [D.R - 0.012, D.rimY + 0.024], [D.R - 0.016, D.rimY + 0.024], [D.R - 0.016, D.rimY + 0.017]], steel);
  drum(D.R - 0.012, D.rimY + 0.017, D.rimY + 0.0175, skin);
  drum(D.R - 0.003, D.foot, D.foot + 0.006, steel);

  // wire rings: quarter circles between the two posts
  const a0 = Math.asin((D.postDepth - 0.004) / D.R), a1 = Math.PI / 2 - a0;
  const loop = new THREE.CurvePath(), pts = [];
  for (let i = 0; i <= 80; i++) pts.push(P(a0 + (a1 - a0) * i / 80, D.R, 0));
  for (let i = 0; i < 80; i++) loop.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  const ringGeo = new THREE.TubeGeometry(loop, 324, D.wire, 8, false);
  for (let i = 0; i < D.rings; i++) add(g, ringGeo, steel, 0, D.ring0 + (D.ring1 - D.ring0) * i / (D.rings - 1), 0);
  // one thin upright rod behind the rings at each end of the arc (rings are welded to it)
  [a0 + 0.02, a1 - 0.02].forEach(a => { const p = P(a, D.R - 0.0035, 0); add(g, new THREE.CylinderGeometry(0.0022, 0.0022, D.ring1 - D.ring0 + 0.02, 8), steel, p.x, (D.ring0 + D.ring1) / 2, p.z); });

  // end posts: square steel tubes standing against each wall (wide face to the room), with a folded cap on top
  const post = (wallAxis) => {                                   // wallAxis 'x' = the post at the end on the z = 0 wall (x = R), 'z' = the other
    const sw = D.postAlong, sd = D.postDepth, c = 0.30 - sw / 2, top = D.H - 0.018, y0 = 0.022;
    const place = (along, perp) => wallAxis === 'x' ? [along, perp] : [perp, along];
    const mk = (w, h, d, ay, py, pp, mat) => { const m = add(g, new THREE.BoxGeometry(wallAxis === 'x' ? w : d, h, wallAxis === 'x' ? d : w), mat, ...(() => { const [x, z] = place(pp, py); return [x, ay, z]; })()); return m; };
    mk(sw, top - y0, sd, y0 + (top - y0) / 2, sd / 2, c + 0.0, post_m);                       // tube
    mk(sw + 0.006, 0.004, sd + 0.012, top + 0.002, sd / 2 + 0.003, c, steel);                  // folded cap
    mk(sw + 0.012, 0.004, 0.003, top + 0.016, 0.0, c, steel);                                // small upturned tab on the wall side
    mk(0.003, 0.016, sd + 0.012, top + 0.008, sd / 2 + 0.003, c + sw / 2 + 0.003, steel);   // cap flange (outer end)
    [[c - 0.006, sd / 2]].forEach(([al, pe]) => { const [x, z] = place(al, pe); add(g, new THREE.CylinderGeometry(0.011, 0.013, 0.024, 20), black, x, 0.012, z); });
  };
  post('x'); post('z');

  // back: the two wall plates (flat, standing on the walls) with a raised, slotted back corner under the stones
  const plate = (axis) => {
    const L = D.R - 0.012, s = new THREE.Shape();
    s.moveTo(0, D.foot); s.lineTo(L, D.foot); s.lineTo(L, D.H - 0.045); s.lineTo(L - 0.02, D.H - 0.02);
    s.lineTo(0.15, D.H + D.roof); s.lineTo(0.0, D.H + D.roof); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: false });
    if (axis === 'z') { const m = add(g, geo, post_m, 0, 0, 0.0004); }                       // plate on the z = 0 wall, runs along +X
    else { geo.rotateY(-Math.PI / 2); add(g, geo, post_m, 0.0004, 0, 0); }                    // plate on the x = 0 wall, runs along +Z
  };
  plate('z'); plate('x');
  { const slot = new THREE.BoxGeometry(0.003, 0.0045, 0.020), edge = z => z < 0.15 ? D.H + D.roof : (D.H + D.roof) - (z - 0.15) / (D.R - 0.012 - 0.02 - 0.15) * (D.roof + 0.02) ;
    for (let i = 0; i < 7; i++) { const z = 0.16 + i * 0.016 + 0.008; add(g, slot, black, 0.0025, edge(z) - 0.016, z); } }
  // top: stainless lid over the back corner (so the heap of stones sits in a tray)
  const lid = new THREE.Shape(); lid.moveTo(0, 0); lid.lineTo(0.17, 0); lid.lineTo(0, -0.17); lid.closePath();

  // controls on the drum
  const onDrum = (phi, y, obj, out = 0) => { obj.position.copy(P(phi, D.R - 0.006 + out, y)); obj.rotation.y = Math.PI / 2 - phi; g.add(obj); };
  const dial = (r, scale) => {
    const d = new THREE.Group();
    if (scale) {
      const face = canvasTex(256, 256, (c, w) => {
        c.fillStyle = '#17171a'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill();
        c.strokeStyle = '#b7222a'; c.lineWidth = 34; c.beginPath(); c.arc(128, 128, 96, -1.4, 0.9); c.stroke();
        c.fillStyle = '#eee'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
        for (let i = 0; i < 9; i++) { const a = -3.6 + i * 0.62; c.fillText(String(i), 128 + 96 * Math.cos(a), 128 + 96 * Math.sin(a)); }
      });
      add(d, new THREE.CircleGeometry(r * 1.45, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5 }), 0, 0, 0.0015);
    }
    add(d, new THREE.CylinderGeometry(r * 0.78, r * 0.88, 0.016, 32), black, 0, 0, 0.009).rotation.x = Math.PI / 2;
    add(d, new THREE.BoxGeometry(r * 0.24, r * 1.35, 0.006), black, 0, 0, 0.019);
    return d;
  };
  const DIAL_L = 1.145, DIAL_R = 0.515;
  onDrum(DIAL_L, 0.134, dial(0.026, true), 0.001);
  onDrum(DIAL_R, 0.141, dial(0.021, true), 0.001);
  const dot = new THREE.Group(); add(dot, new THREE.SphereGeometry(0.004, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf4f4f4 })); onDrum(DIAL_L, 0.07, dot, 0.002);
  const dot2 = dot.clone(); onDrum(DIAL_R, 0.074, dot2, 0.002);

  // centre strap down the middle of the drum, continuing below as the foot bracket with a bent tab
  { const phi = Math.PI / 4, strap = new THREE.Group(), top = D.rimY + 0.002, bot = 0.008;
    add(strap, new THREE.BoxGeometry(0.018, top - bot, 0.004), post_m, 0, (top + bot) / 2, 0);
    add(strap, new THREE.BoxGeometry(0.018, 0.003, 0.034), steel, 0, bot, 0.015).rotation.x = 0.0;                       // bent foot tab
    add(strap, new THREE.CylinderGeometry(0.01, 0.012, 0.022, 20), black, 0, 0.026, -0.011);
    strap.position.copy(P(phi, D.R - 0.006 + 0.002, 0)); strap.rotation.y = Math.PI / 2 - phi; g.add(strap); }

  // SAWO sticker (curved on the drum) and the little vertical tag on the cage
  const badge = new THREE.TextureLoader().load(LOGO);
  badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 8;
  const curved = (w, h, out, mat, phi, y) => { const r = D.R - 0.006 + out, a = w / r, tc = Math.PI / 2 - phi; add(g, new THREE.CylinderGeometry(r, r, h, 32, 1, true, tc - a / 2, a), mat, 0, y, 0); };
  const BADGE_PHI = 1.27;
  curved(0.069, 0.045, 0.0006, steel, BADGE_PHI, 0.18);
  curved(0.064, 0.0408, 0.0012, new THREE.MeshBasicMaterial({ map: badge, toneMapped: false }), BADGE_PHI, 0.18);
  const tag = canvasTex(64, 256, c => {
    c.fillStyle = '#e9eaec'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#3a3b40'; c.font = 'bold 40px Arial'; c.textAlign = 'center';
    'SAWO'.split('').forEach((ch, i) => c.fillText(ch, 32, 62 + i * 54));
  });
  { const TAG_PHI = 0.76; const t = add(g, new THREE.PlaneGeometry(0.015, 0.068), new THREE.MeshStandardMaterial({ map: tag, roughness: 0.4 }), 0, 0, 0);
    t.position.copy(P(TAG_PHI, D.R + 0.0058, 1.286)); t.rotation.y = Math.PI / 2 - TAG_PHI; }

  // heating elements (seen with the stones off, as in the line drawing)
  const tube = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 0.9, roughness: 0.35 });
  [0.35, 0.785, 1.22].forEach((phi, k) => {
    const c = P(phi, 0.17, 0), t = new THREE.Vector3(-Math.sin(phi), 0, Math.cos(phi)).multiplyScalar(0.016);
    const u = new THREE.CatmullRomCurve3([[-1, D.rimY + 0.02], [-1, 1.20], [-0.7, 1.24], [0, 1.255], [0.7, 1.24], [1, 1.20], [1, D.rimY + 0.02]].map(([s, y]) => new THREE.Vector3(c.x + t.x * s, y, c.z + t.z * s)));
    add(inner, new THREE.TubeGeometry(u, 160, 0.0055, 10, false), tube);
  });
  [0.45, 0.85, 1.15].forEach(y => { const m = add(inner, new THREE.BoxGeometry(0.16, 0.008, 0.012), tube, 0, y, 0); const c = P(Math.PI / 4, 0.16, y); m.position.set(c.x, y, c.z); m.rotation.y = Math.PI / 4 - 0 * 1; });

  // stones: dark rounded pebbles, packed in layers inside the rings
  const speck = canvasTex(512, 256, (c, w, h) => {
    const r = rng(3); c.fillStyle = '#7d7e83'; c.fillRect(0, 0, w, h);
    [['#5c5d62', 5000], ['#96979c', 4500], ['#b4b5ba', 900], ['#44454a', 1400]].forEach(([col, n]) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * h, 0.5 + r() * 1.7, 0, 7); c.fill(); } });
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9c9ea4, map: speck, bumpMap: speck, bumpScale: 1.4, roughness: 0.68, envMapIntensity: 0.75 });
  const detail = opts.lowStones ? 2 : 5;
  const shapes = [1, 2, 3, 4, 5, 6].map(seed => {
    const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, detail), p = geo.attributes.position, v = new THREE.Vector3(), nor = geo.attributes.normal;
    const waves = [[1.6, 0.13], [2.7, 0.07], [4.5, 0.03]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a]);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(1 + waves.reduce((s, [w, ph, a]) => s + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z); }
    return geo;
  });
  const r = rng(41), lists = shapes.map(() => []), dummy = new THREE.Object3D();
  const place = (x, y, z, s, heap) => {
    const sx = s * (1.0 + r() * 0.35), sy = s * (0.62 + r() * 0.22), sz = s * (0.8 + r() * 0.25);
    const ext = Math.max(sx, sz) * 1.08;                    // nothing pokes out through the rings or the wall plates
    const rad = Math.hypot(x, z), max = D.R - 0.0045 - ext; if (rad > max) { x *= max / rad; z *= max / rad; }
    x = Math.max(x, 0.007 + ext); z = Math.max(z, 0.007 + ext);
    const rad2 = Math.hypot(x, z); if (rad2 > max + 0.0005 && !heap) { x *= max / rad2; z *= max / rad2; }
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz);
    dummy.rotation.set((r() - .5) * 1.5, Math.atan2(x, z) + (r() - .5) * 2.2, (r() - .5) * 1.5); dummy.updateMatrix();
    lists[Math.floor(r() * lists.length)].push(dummy.matrix.clone());
  };
  const ringsAt = [[0.245, 7], [0.185, 5], [0.125, 4], [0.065, 2]];
  for (let layer = 0, y = D.base + 0.035; y < 1.335; layer++, y += 0.038) {
    ringsAt.forEach(([rad, n], k) => {
      for (let i = 0; i < n; i++) {
        const th = (0.07 + ((i + 0.5 + (layer % 2) * 0.5 * (n > 2 ? 1 : 0) + k * 0.3 + (r() - .5) * 0.35) / n) * (Math.PI / 2 - 0.14));
        place(rad * Math.cos(th), y + (r() - .5) * 0.040, rad * Math.sin(th), 0.030 + r() * 0.013);
      }
    });
  }
  // heap above the top ring
  [[1.372, [[0.235, 6], [0.17, 4], [0.11, 3], [0.05, 2]]], [1.405, [[0.19, 4], [0.12, 3], [0.06, 2]]]].forEach(([y, lay], l) => {
    lay.forEach(([rad, n], k) => { for (let i = 0; i < n; i++) {
      const th = 0.09 + ((i + 0.5 + (r() - .5) * 0.4) / n) * (Math.PI / 2 - 0.18);
      place(rad * Math.cos(th), y + (r() - .5) * 0.03, rad * Math.sin(th), 0.031 + r() * 0.012, true); } });
  });
  lists.forEach((list, i) => { const m = new THREE.InstancedMesh(shapes[i], stoneMat, list.length); list.forEach((mx, j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar(0.6 + r() * 0.85)); }); m.castShadow = m.receiveShadow = true; stones.add(m); });

  g.add(inner, stones);
  g.userData.stones = stones;
  return g;
}

  function setup() {
    // Studio reflections painted as one smooth panorama (same as the Tower Wall NB): soft bright and soft dark bands = a glossy shine.
    const pano = canvasTex(1024, 512, (c, w, h) => {
    const around = c.createLinearGradient(0, 0, w, 0);       // u = 0.75 is straight in front of the heater
    [[0, '#c9ccd2'], [0.10, '#55585e'], [0.22, '#d5d8dd'], [0.34, '#bfc2c8'], [0.46, '#4a4d53'], [0.56, '#ffffff'], [0.62, '#ffffff'], [0.69, '#8d9096'],
     [0.755, '#d9dce1'], [0.82, '#ffffff'], [0.86, '#ffffff'], [0.93, '#5b5e64'], [1, '#c9ccd2']].forEach(([o, col]) => around.addColorStop(o, col));
    c.fillStyle = around; c.fillRect(0, 0, w, h);
    const up = c.createLinearGradient(0, 0, 0, h);
    up.addColorStop(0, 'rgba(255,255,255,1)'); up.addColorStop(0.3, 'rgba(255,255,255,0)'); up.addColorStop(0.72, 'rgba(60,60,66,0)'); up.addColorStop(1, 'rgba(60,60,66,.75)');
    c.fillStyle = up; c.fillRect(0, 0, w, h);
  });    pano.mapping = THREE.EquirectangularReflectionMapping;
    env = new THREE.PMREMGenerator(renderer).fromEquirectangular(pano).texture;
  }


  return stoneStyle => {
    if (!env) setup();
    if (!cache.m) {
      const model = buildTower();
      model.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMap = env; });
      cache.m = new THREE.Group(); cache.m.add(model);
    }
    return cache.m.clone(true);
  };
})();
