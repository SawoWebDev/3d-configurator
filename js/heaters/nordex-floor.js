/* js/modules/heater-nordex-floor.js
 * MODULE: SAWO Nordex Floor heater, black or stainless - closed sheet-steel casing, level open mouth with a slotted band
 * inside the top (through-slots in the back panel), four folded feet, SAWO Finland badge.
 * Rebuilt 2026-12-08 from the user's four photos (user: the old one looked bad and the mouth was not accurate); camera
 * fitted to the product photo (Temporary Files/nordex2/fit.py). Casing 400 x 450 mm, rim at 616 mm, stones heaped above
 * (SAWO lists 450 x 400 x 670 mm). Badge face = local +Z.
 * buildNordexFloorHeater(stoneStyle, finish 'black' | 'steel') returns a group standing on y = 0. Built once per variant.
 * Plain script (not an ES module): needs the globals THREE, renderer and addStonePile (js/core/stones.js).
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

const buildNordexFloorHeater = (() => {
  const LOGO = 'assets/heaters/shared/logo.png';
  const D = { W: 0.40, depth: 0.45, leg: 0.034, top: 0.616, t: 0.004 };
  const SLOT = { w: 0.0105, h: 0.0048, px: 0.0145, py: 0.0092, rows: 7, from: 0.011 };   // slotted band under the rim
  const cache = {};
  let env = null, badge = null;

  function setup() {
    // studio reflections: upright soft panels, so the gloss casing shows long highlights
    const room = new THREE.Scene();
    room.background = new THREE.Color(0x2a2a2e);
    const panel = (w, h, level, az, y) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(level, level, level * 1.03), side: THREE.DoubleSide }));
      const a = az * Math.PI / 180; m.position.set(Math.sin(a) * 6, y, Math.cos(a) * 6); m.lookAt(0, y * 0.4, 0); room.add(m);
    };
    panel(1.7, 13, 1.2, -62, 0.6); panel(2.2, 13, 0.35, -26, 0.6); panel(1.1, 13, 1.15, 38, 0.6); panel(2.2, 13, 0.3, 68, 0.6); panel(3, 3, 1.6, 150, 3);
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.7, 1.75), side: THREE.DoubleSide }));
    lid.rotation.x = Math.PI / 2; lid.position.y = 6.5; room.add(lid);
    const pmrem = new THREE.PMREMGenerator(renderer);
    env = pmrem.fromScene(room, 0.02).texture;
    pmrem.dispose();
    badge = new THREE.TextureLoader().load(LOGO);
    badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 8;
  }

  // slot positions on a panel `len` wide: x from its centre, y below the rim; every other row is shifted half a step
  function slots(len) {
    const out = [], n = Math.floor((len - 0.03) / SLOT.px);
    for (let row = 0; row < SLOT.rows; row++) {
      const shift = row % 2 ? SLOT.px / 2 : 0;
      for (let i = 0; i < n - (row % 2); i++) out.push([-(n * SLOT.px) / 2 + shift + i * SLOT.px, SLOT.from + row * SLOT.py]);
    }
    return out;
  }
  // inner liner of the front and side walls: the same slots, painted
  function linerTex(len, hgt, base) {
    const k = 3000, c = document.createElement('canvas'); c.width = Math.round(len * k); c.height = Math.round(hgt * k);
    const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#050506';
    slots(len).forEach(([x, y]) => g.fillRect((x + len / 2) * k, y * k, SLOT.w * k, SLOT.h * k));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  // Sheet metal is never perfectly flat: lean the normals of the big outer faces a little, so reflections sweep across them.
  function softFace(geo, bw, bh, bd) {
    const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(n, i);
      const along = Math.abs(v.z) > 0.9 ? p.getX(i) / (bw / 2) * Math.sign(v.z) : Math.abs(v.x) > 0.9 ? -p.getZ(i) / (bd / 2) * Math.sign(v.x) : null;
      if (along === null) continue;
      const lean = new THREE.Vector3(Math.abs(v.z) > 0.9 ? Math.sign(v.z) : 0, 0, Math.abs(v.x) > 0.9 ? -Math.sign(v.x) : 0).multiplyScalar(along * 0.22);
      v.add(lean).add(new THREE.Vector3(0, p.getY(i) / (bh / 2) * 0.07, 0)).normalize();
      n.setXYZ(i, v.x, v.y, v.z);
    }
    return geo;
  }

  function build(style, steel) {
    const g = new THREE.Group(), w = D.W / 2, d = D.depth / 2, t = D.t, H = D.top - D.leg, cy = D.leg + H / 2;
    const skin = new THREE.MeshPhysicalMaterial(steel
      ? { color: 0xe9eaec, metalness: 0.62, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12, envMap: env, envMapIntensity: 1.9, emissive: 0x38383a }
      : { color: 0x2b2b30, metalness: 0.85, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 1.2 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.8 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const wall = (bw, bh, bd, x, z) => add(softFace(new THREE.BoxGeometry(bw, bh, bd, 24, 24, 24), bw, bh, bd), skin, x, cy, z);

    // ---- casing: front and sides plain, back pierced by the slots, with its top corners clipped ----
    wall(D.W, H, t, 0, d - t / 2);
    wall(t, H, D.depth - 2 * t, -w + t / 2, 0);
    wall(t, H, D.depth - 2 * t, w - t / 2, 0);
    const clip = 0.009;
    const back = new THREE.Shape([[-w, 0], [w, 0], [w, H - clip], [w - clip, H], [-w + clip, H], [-w, H - clip]].map(([x, y]) => new THREE.Vector2(x, y)));
    slots(D.W - 2 * t).forEach(([x, y]) => {
      const x1 = x + SLOT.w, y1 = H - y, y0 = y1 - SLOT.h;
      back.holes.push(new THREE.Path([[x, y0], [x1, y0], [x1, y1], [x, y1]].map(([a, b]) => new THREE.Vector2(a, b))));
    });
    add(new THREE.ExtrudeGeometry(back, { depth: t, bevelEnabled: false }), skin, 0, D.leg, -d);
    add(new THREE.BoxGeometry(D.W - 2 * t, 0.004, D.depth - 2 * t), dark, 0, D.leg + 0.03, 0);       // bottom plate
    add(new THREE.BoxGeometry(D.W - 2 * t, 0.004, D.depth - 2 * t), dark, 0, D.top - 0.17, 0);       // under the stones

    // ---- slotted liner inside the front and side walls ----
    const hgt = 0.085, base = steel ? '#c9cacd' : '#1d1d21';
    [[D.W - 2 * t, 0, d - t - 0.0006, Math.PI], [D.depth - 2 * t, -w + t + 0.0006, 0, Math.PI / 2], [D.depth - 2 * t, w - t - 0.0006, 0, -Math.PI / 2]].forEach(([len, x, z, ry]) => {
      add(new THREE.PlaneGeometry(len, hgt), new THREE.MeshStandardMaterial({ map: linerTex(len, hgt, base), roughness: 0.45, metalness: steel ? 0.5 : 0.35 }), x, D.top - hgt / 2 - 0.001, z).rotation.y = ry;
    });
    // folded edge of the mouth
    const lip = 0.007;
    add(new THREE.BoxGeometry(D.W, 0.0022, lip), skin, 0, D.top - 0.0011, d - lip / 2);
    [-1, 1].forEach(s => add(new THREE.BoxGeometry(lip, 0.0022, D.depth - 2 * lip), skin, s * (w - lip / 2), D.top - 0.0011, 0));
    // the short row of vent dashes down each front corner
    [-1, 1].forEach(s => { for (let i = 0; i < 12; i++) add(new THREE.BoxGeometry(0.0032, 0.0026, 0.0008), dark, s * (w - 0.0035), D.top - 0.012 - i * 0.0062, d + 0.0002); });

    // ---- four folded feet, same finish as the casing (positions measured on the photo) ----
    const foot = (x0, x1, z) => {
      const half = (x1 - x0) / 2, h = D.leg, c = 0.012;
      const s = new THREE.Shape([[-half, h + 0.003], [half, h + 0.003], [half, c], [half - c, 0], [-half + c * 0.4, 0], [-half, c * 0.4]].map(([a, b]) => new THREE.Vector2(a, b)));
      const geo = new THREE.ExtrudeGeometry(s, { depth: 0.034, bevelEnabled: false }); geo.translate(0, 0, -0.017);
      add(geo, skin, (x0 + x1) / 2, 0, z);
    };
    [d - 0.022, -d + 0.022].forEach(z => { foot(-w + 0.001, -w + 0.073, z); foot(0.092, 0.142, z); });

    // ---- SAWO Finland badge, upper left of the front ----
    const bw = 0.05, bh = bw * 255 / 400, bx = -0.152, by = D.top - 0.043;
    add(new THREE.PlaneGeometry(bw + 0.004, bh + 0.004), new THREE.MeshStandardMaterial({ color: 0xc9cbcd, roughness: 0.28, metalness: 0.7, envMap: env, envMapIntensity: 1.4 }), bx, by, d + 0.0006);
    add(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ map: badge, toneMapped: false }), bx, by, d + 0.0012);

    // ---- stones: packed to just under the rim, so the slotted band of the back panel shows above them ----
    addStonePile(g, { shape: 'rect', w: D.W - 0.026, d: D.depth - 0.03, y: D.top - 0.075, style, mound: 0.075, seed: 14 });
    return g;
  }

  return (stoneStyle, finish) => {
    if (!env) setup();
    const style = stoneStyle === 'split' ? 'split' : 'rounded', steel = finish === 'steel', key = style + steel;
    return (cache[key] || (cache[key] = build(style, steel))).clone(true);
  };
})();
