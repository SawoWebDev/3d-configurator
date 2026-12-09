/* js/modules/heater-tower-round-nb.js
 * MODULE: SAWO Tower Round NB heater - round wire-ring tower on four flat posts, built-in dials, stones heaped over the top ring.
 * Approved in concepts/tower-round-nb-render.html (2026-12-09); the model code is copied from that page, only wrapped for the app.
 * Size modelled (sawo.com/tower-round-nb, 3.0-9.0 kW over three footprints 260 / 315 / 365 mm, all 1300 mm high): the 315 mm footprint,
 * 315 mm over the post faces, 333 mm over the round feet, 1300 mm high, 31 wire rings. TODO (ask the user): the footprint shown in the
 * user's photo is not confirmed (the 315 mm one fits the proportions); ring count, post and wire sizes, base/tray heights are estimated.
 * buildTowerRoundNBHeater(stoneStyle) returns a group standing on y = 0, centred on its footprint, front (the two dials) = local +Z.
 * Built once, then cloned. The stones are a child group (userData.stones). Plain script (not an ES module): needs the global THREE and renderer.
 */
'use strict';

const buildTowerRoundNBHeater = (() => {
  const LOGO = 'assets/heaters/shared/logo.png';
  const cache = {};
  let env = null;

  const D = { W: 0.315,  Rp: 0.1515,  R: 0.1455,  H: 1.3,  postTop: 1.31,  postW: 0.02,  postT: 0.016,  panel0: 0.045,  panel1: 0.196,  tray1: 0.22,  trayR: 0.149,  ring0: 0.252,  ring1: 1.296,  rings: 31,  wire: 0.003,  joint: 0.66,  tagY: 1.245,  stoneS: 0.025,  kink0: 12,  k: 0.9878 };
const at = (th, r, y) => new THREE.Vector3(r * Math.sin(th), y, r * Math.cos(th));

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

function buildTower() {
  const g = new THREE.Group(), stones = new THREE.Group(), inner = new THREE.Group();
  const steel = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2 });
  const skin = new THREE.MeshPhysicalMaterial({ color: 0xf4f5f8, metalness: 1, roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.12 });
  const black = new THREE.MeshStandardMaterial({ color: 0x151517, metalness: 0.2, roughness: 0.45 });
  const satin = new THREE.MeshStandardMaterial({ color: 0xc3c4c7, metalness: 0.55, roughness: 0.42, envMapIntensity: 0.8 });   // brushed posts and panels as in the photo
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const { R, Rp } = D;
  const CORNERS = [0, 1, 2, 3].map(i => i * Math.PI / 2);      // post angles: front, right, back, left

  // base body: a square turned so that a corner (and a post) points to the front
  const bs = new THREE.Shape(), rb = Rp - 0.004;
  CORNERS.forEach((th, i) => { const x = rb * Math.sin(th), z = rb * Math.cos(th); i ? bs.lineTo(x, -z) : bs.moveTo(x, -z); }); bs.closePath();
  const bg = new THREE.ExtrudeGeometry(bs, { depth: D.panel1 - D.panel0, bevelEnabled: false }); bg.rotateX(-Math.PI / 2);
  add(g, bg, satin, 0, D.panel0, 0);
  // round stone tray on top of the base: polished band, lip curling in
  const tp = [[0, D.panel1 - 0.002], [D.trayR - 0.004, D.panel1 - 0.002], [D.trayR, D.panel1 + 0.004], [D.trayR, D.tray1 - 0.006], [D.trayR - 0.002, D.tray1 - 0.002], [D.trayR - 0.007, D.tray1], [D.trayR - 0.010, D.tray1 - 0.003], [D.trayR - 0.010, D.tray1 - 0.016], [0, D.tray1 - 0.016]].map(([x, y]) => new THREE.Vector2(x, y));
  const tray = new THREE.Mesh(new THREE.LatheGeometry(tp, 96), new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2, side: THREE.DoubleSide }));
  tray.castShadow = tray.receiveShadow = true; g.add(tray);

  // wire rings: complete circles, behind the posts (posts stand outside the cage)
  const ringMat = new THREE.MeshPhysicalMaterial({ color: 0xcfd1d5, metalness: 1, roughness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.0 });
  const ringGeo = new THREE.TorusGeometry(R, D.wire, 8, 120); ringGeo.rotateX(Math.PI / 2);
  const ringY = i => D.ring0 + (D.ring1 - D.ring0) * i / (D.rings - 1);
  const kinked = i => i >= D.kink0 && i <= D.kink0 + 2;      // three rings jog outwards where the two cage halves meet (diagonals)
  const kinkGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 240 }, (_, k) => { const th = k / 240 * Math.PI * 2; let b = 0;
    [1, 3, 5, 7].forEach(q => { let dth = Math.atan2(Math.sin(th - q * Math.PI / 4), Math.cos(th - q * Math.PI / 4)); b += Math.exp(-(dth * dth) / 0.012); });
    return at(th, R + 0.005 * b, -0.006 * b); }), true), 480, D.wire, 8, true);
  for (let i = 0; i < D.rings; i++) add(g, kinked(i) ? kinkGeo : ringGeo, ringMat, 0, ringY(i), 0);

  // posts: flat steel strips on round feet
  CORNERS.forEach(th => {
    const p = at(th, Rp, 0), h = D.postTop - 0.022;
    const m = add(g, new THREE.BoxGeometry(D.postW, h, D.postT), satin, p.x, 0.022 + h / 2, p.z); m.rotation.y = th;
    add(g, new THREE.CylinderGeometry(0.0150, 0.0170, 0.022, 24), black, p.x, 0.011, p.z);
  });
  // short top rods on the four diagonals (the tallest points, 1300 mm)
  [1, 3, 5, 7].forEach(k => { const th = k * Math.PI / 4, p = at(th, R - 0.012, 0);
    add(g, new THREE.CylinderGeometry(0.004, 0.004, 0.03, 10), steel, p.x, D.ring1 + 0.005, p.z); });
  // the two cage halves meet at the diagonals: small joint plates mid-height (the step seen on the side posts in the photo)
  [-1, 1].forEach(s => { const th = s * Math.PI / 2, p = at(th, Rp + 0.004, D.joint);
    const m = add(g, new THREE.BoxGeometry(0.014, 0.040, 0.003), steel, p.x, p.y, p.z); m.rotation.y = th; });

  // controls on the base panels (panel normals point front-left and front-right)
  const pd = 0.7071 * rb + 0.0005;
  const onPanel = (th, y, obj, side = 0) => { const n = new THREE.Vector3(Math.sin(th), 0, Math.cos(th)), t = new THREE.Vector3(Math.cos(th), 0, -Math.sin(th));
    obj.position.copy(n.clone().multiplyScalar(pd)).addScaledVector(t, side); obj.position.y = y; obj.rotation.y = th; g.add(obj); };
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
    } else {
      add(d, new THREE.TorusGeometry(r * 1.0, r * 0.28, 12, 40), black, 0, 0, 0.004);
      const led = new THREE.MeshBasicMaterial({ color: 0xff3b2f });
      for (let i = 0; i < 5; i++) { const a = -1.5 + i * 0.32; add(d, new THREE.CircleGeometry(0.0017, 10), led, r * 1.0 * Math.cos(a), r * 1.0 * Math.sin(a), 0.0125); }
    }
    add(d, new THREE.CylinderGeometry(r * 0.78, r * 0.88, 0.016, 32), black, 0, 0, 0.009).rotation.x = Math.PI / 2;
    add(d, new THREE.BoxGeometry(r * 0.24, r * 1.35, 0.006), black, 0, 0, 0.019);
    return d;
  };
  onPanel(-Math.PI / 4, 0.131, dial(0.0275, true));
  onPanel(Math.PI / 4, 0.132, dial(0.0245, false));
  [-1, 1].forEach(s => { const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.4 })); onPanel(s * Math.PI / 4, 0.071, dot, 0); dot.position.addScaledVector(new THREE.Vector3(Math.sin(s * Math.PI / 4), 0, Math.cos(s * Math.PI / 4)), 0.001); });

  // SAWO Finland sticker on the left panel, and the vertical SAWO tag on the front post
  const badge = new THREE.TextureLoader().load(LOGO);
  badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 8;
  const bw = 0.040, bh = bw * 255 / 400;
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: badge, toneMapped: false, transparent: true }));
  onPanel(-Math.PI / 4, 0.160, sticker, -0.058); sticker.position.addScaledVector(new THREE.Vector3(Math.sin(-Math.PI / 4), 0, Math.cos(-Math.PI / 4)), 0.0005);
  const tag = canvasTex(64, 256, c => {
    c.fillStyle = '#e9eaec'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#3a3b40'; c.font = 'bold 40px Arial'; c.textAlign = 'center';
    'SAWO'.split('').forEach((ch, i) => c.fillText(ch, 32, 62 + i * 54));
  });
  add(g, new THREE.PlaneGeometry(0.0155, 0.062), new THREE.MeshStandardMaterial({ map: tag, roughness: 0.4 }), 0, D.tagY, Rp + D.postT / 2 + 0.0004);

  // heating elements (seen with the stones off, as in the line drawing): three U-tubes in a triangle around the middle
  const tube = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 0.9, roughness: 0.35 });
  [0, 1, 2].forEach(k => { const th = Math.PI + k * 2 * Math.PI / 3, cx = 0.040 * Math.sin(th), cz = 0.040 * Math.cos(th);
    const u = new THREE.CatmullRomCurve3([[-0.014, D.tray1], [-0.014, 1.14], [-0.009, 1.172], [0, 1.185], [0.009, 1.172], [0.014, 1.14], [0.014, D.tray1]].map(([px, py]) => new THREE.Vector3(px, py, 0)), false, 'catmullrom', 0.1);
    const m = add(inner, new THREE.TubeGeometry(u, 160, 0.0055, 10, false), tube, cx, 0, cz); m.rotation.y = th + Math.PI / 2; });

  // stones: dark rounded pebbles, packed in layers inside the rings, heaped on top
  const speck = canvasTex(512, 256, (c, w, h) => {
    const r = rng(3); c.fillStyle = '#7d7e83'; c.fillRect(0, 0, w, h);
    [['#5c5d62', 5000], ['#96979c', 4500], ['#b4b5ba', 900], ['#44454a', 1400]].forEach(([col, n]) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * h, 0.5 + r() * 1.7, 0, 7); c.fill(); } });
  });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x939395, map: speck, bumpMap: speck, bumpScale: 1.4, roughness: 0.68, envMapIntensity: 0.5 });
  const shapes = [1, 2, 3, 4, 5, 6].map(seed => {
    const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, 5), p = geo.attributes.position, v = new THREE.Vector3(), nor = geo.attributes.normal;
    const waves = [[1.6, 0.13], [2.7, 0.07], [4.5, 0.03]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a]);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(1 + waves.reduce((s, [w, ph, a]) => s + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z); }
    return geo;
  });
  const r = rng(41), lists = shapes.map(() => []), dummy = new THREE.Object3D();
  const place = (x, y, z, s) => {
    const sx = s * (1.0 + r() * 0.35), sy = s * (0.66 + r() * 0.24), sz = s * (0.8 + r() * 0.25);
    const ext = Math.max(sx, sz) * 1.08;                    // nothing pokes out through the rings
    const rad = Math.hypot(x, z), max = R - D.wire - 0.001 - ext; if (rad > max) { x *= max / rad; z *= max / rad; }
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz);
    dummy.rotation.set((r() - .5) * 1.5, Math.atan2(x, z) + (r() - .5) * 2.2, (r() - .5) * 1.5); dummy.updateMatrix();
    lists[Math.floor(r() * lists.length)].push(dummy.matrix.clone());
  };
  const S0 = D.stoneS;
  for (let layer = 0, y = D.tray1 - 0.004; y < D.ring1 + 0.005; layer++, y += 0.034) {
    [[0.105, 11], [0.066, 7], [0.026, 3]].forEach(([rad, n], k) => {
      for (let i = 0; i < n; i++) {
        const th = (i + (layer % 2) * 0.5 + k * 0.3 + (r() - .5) * 0.4) / n * Math.PI * 2;
        place(rad * Math.sin(th), y + (r() - .5) * 0.040, rad * Math.cos(th), S0 + r() * 0.010);
      }
    });
  }
  // heap above the top ring, narrowing upward
  [[D.ring1 + 0.016, [[0.102, 10], [0.064, 6], [0.024, 2]]], [D.ring1 + 0.038, [[0.078, 7], [0.040, 4], [0.0, 1]]]].forEach(([y, bands], layer) => {
    bands.forEach(([rad, n], k) => { for (let i = 0; i < n; i++) { const th = (i + layer * 0.5 + k * 0.3 + (r() - .5) * 0.4) / n * Math.PI * 2; place(rad * Math.sin(th), y + (r() - .5) * 0.02, rad * Math.cos(th), S0 + 0.004 + r() * 0.009); } });
  });
  lists.forEach((list, i) => { const m = new THREE.InstancedMesh(shapes[i], stoneMat, list.length); list.forEach((mx, j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar(0.6 + r() * 0.85)); }); m.castShadow = m.receiveShadow = true; stones.add(m); });

  g.add(inner, stones);
  g.userData.stones = stones;
  g.scale.setScalar(D.k);                                  // proportions come from the photo; this scale makes the overall height exactly 1300 mm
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
