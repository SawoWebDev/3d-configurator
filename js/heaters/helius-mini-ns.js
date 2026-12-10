/* js/modules/heater-helius-mini-ns.js
 * MODULE: SAWO Helius Mini NS - small stainless heater for the compact rooms (1310MS / 1313MS): a flat box 480 x 200 mm with the
 * built-in stone hood on top. Built from the user's photo, line drawings and dimension drawing (2026-12-09):
 *   body 480 W x 200 D x 600 H, with the hood 750 high; side posts, recessed front panel with the SAWO sticker (top left) and the
 *   warning label (bottom), four feet, a top frame with four corner brackets, a stainless hood (trapezoid in side view,
 *   open top, ~125 mm at the base, ~60 mm at the top, 150 mm high) full of stones, and the water cup with its hose that goes into
 *   the side of the hood. Safety distances from the drawing: 170 mm to the back wall (above 450 mm), 20 mm to the sides.
 * SIZES come from the dimension drawing; the hood details (taper, hose hole) are read from the drawings - TODO check with the user.
 * Local frame: origin = middle of the footprint on the floor, +Z = front (the SAWO sticker side), X along the 480 mm width.
 * buildHeliusMiniNSHeater(stoneStyle, withCup, noStones) (noStones: no stones built - the compact rooms hide the heater behind the back panel). Needs the globals THREE, renderer, roughStone, roughStoneMaterial
 * (js/core/stone-rough.js). Built once per variant, then cloned. Preview page: concepts/helius-mini-ns-render.html.
 * Plain script (not an ES module): shares globals with the other js/ files.
 */
'use strict';


// SAWO sticker (shared with the Helius NS module)
const HELIUS_BADGE_IMG = 'assets/heaters/shared/badge.png';

const buildHeliusMiniNSHeater = (() => {
  const BADGE = HELIUS_BADGE_IMG;
  const cache = {};
  let env = null, shared = null;
  const { W, D, BODY_H, HOOD_H } = HELIUS_MINI;

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  function imageTex(url) { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  function buildHeater(withCup, split, noStones) {
    const g = new THREE.Group(), stones = new THREE.Group();
    stones.name = 'stones';
    const steel = new THREE.MeshStandardMaterial({ color: 0xcfd0d2, metalness: 1, roughness: 0.38, envMapIntensity: 1.1 });
    const steelDark = new THREE.MeshStandardMaterial({ color: 0xa9aaad, metalness: 1, roughness: 0.45, envMapIntensity: 0.8 });
    const inner = new THREE.MeshStandardMaterial({ color: 0x242426, roughness: 0.8, metalness: 0.2, side: THREE.DoubleSide });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.9 });
    const screw = new THREE.MeshStandardMaterial({ color: 0x9b9ea4, metalness: 0.9, roughness: 0.35 });
    const add = (parent, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const box = (w, h, d, mat, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z);

    const FEET = 0.02, y0 = FEET, post = 0.047, t = 0.0016;
    // ---- body: two side posts (full depth), recessed front and back panels, dark inside
    [-1, 1].forEach(sx => box(post, BODY_H - y0, D, steel, sx * (W / 2 - post / 2), (BODY_H + y0) / 2, 0));
    const pw = W - 2 * post, rec = 0.006;
    box(pw, BODY_H - y0, t, steel, 0, (BODY_H + y0) / 2, D / 2 - rec);                // front panel, set back from the posts
    box(pw, BODY_H - y0, t, steel, 0, (BODY_H + y0) / 2, -D / 2 + rec);
    box(pw, BODY_H - y0 - 0.02, D - 2 * rec - 0.004, inner, 0, (BODY_H + y0) / 2, 0);
    // thin rolled edge lines on the posts' front faces
    [-1, 1].forEach(sx => [-1, 1].forEach(k => box(0.0016, BODY_H - y0 - 0.01, 0.0016, steelDark, sx * (W / 2 - post) , (BODY_H + y0) / 2, k * (D / 2 - 0.0008))));
    // feet
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => add(g, new THREE.CylinderGeometry(0.0125, 0.014, FEET, 20), rubber, sx * (W / 2 - 0.03), FEET / 2, sz * (D / 2 - 0.03)));
    // screws on the posts and at the panel edges
    [0.07, 0.30, 0.53].forEach(y => [-1, 1].forEach(sx => add(g, new THREE.SphereGeometry(0.0022, 8, 6), screw, sx * (W / 2 - post / 2), y, D / 2 + 0.0004)));
    [0.04, 0.55].forEach(y => [-1, 1].forEach(sx => add(g, new THREE.SphereGeometry(0.0022, 8, 6), screw, sx * (pw / 2 - 0.012), y, D / 2 - rec + 0.0012)));
    // ---- stickers on the front panel: SAWO (top left), warning label (bottom)
    const stick = new THREE.Mesh(new THREE.PlaneGeometry(0.054, 0.0335), new THREE.MeshBasicMaterial({ map: shared.badge, transparent: true, toneMapped: false }));
    stick.position.set(-pw / 2 + 0.040, BODY_H - 0.072, D / 2 - rec + 0.0012); g.add(stick);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.034), new THREE.MeshStandardMaterial({ map: shared.label, roughness: 0.6 }));
    label.position.set(0.0, 0.065, D / 2 - rec + 0.0012); g.add(label);

    // ---- top frame (ring) + four corner brackets
    const ringY = BODY_H - 0.008, ringH = 0.016, ringT = 0.026;
    box(W, ringH, ringT, steel, 0, ringY, D / 2 - ringT / 2); box(W, ringH, ringT, steel, 0, ringY, -D / 2 + ringT / 2);
    [-1, 1].forEach(sx => box(ringT, ringH, D - 2 * ringT, steel, sx * (W / 2 - ringT / 2), ringY, 0));
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => {
      box(0.058, 0.044, 0.05, steelDark, sx * (W / 2 - 0.029), BODY_H + 0.012, sz * (D / 2 - 0.025));      // bracket block
      box(0.012, 0.03, 0.036, steel, sx * (W / 2 + 0.0035), BODY_H + 0.012, sz * (D / 2 - 0.025));          // small ear outward
    }));
    box(0.003, 0.04, 0.024, steelDark, W / 2 + 0.002, BODY_H - 0.045, 0.0);                                  // latch tab on the right side
    // tray floor inside the frame (dark) so no daylight shows between the stones
    box(W - 2 * ringT, 0.004, D - 2 * ringT, inner, 0, BODY_H + 0.001, 0);

    // ---- hood: trapezoid prism along X, open top, tilted a little to the back like the drawing
    const hw = 0.205, zb = 0.062, zt = 0.030, zc = -0.012, hy0 = BODY_H + 0.002, hy1 = BODY_H + HOOD_H;
    const slope = Math.atan2(zb - zt, HOOD_H), len = Math.hypot(zb - zt, HOOD_H);
    [-1, 1].forEach(sz => {                                        // front and back sloping sheets
      const m = add(g, new THREE.BoxGeometry(2 * hw, len, t), steel, 0, (hy0 + hy1) / 2, zc + sz * (zb + zt) / 2);
      m.rotation.x = -sz * slope;
    });
    [-1, 1].forEach(sx => {                                        // trapezoid end plates
      const sh = new THREE.Shape(); sh.moveTo(-zb, 0); sh.lineTo(zb, 0); sh.lineTo(zt, HOOD_H); sh.lineTo(-zt, HOOD_H); sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false });
      geo.rotateY(Math.PI / 2);
      add(g, geo, steel, sx * hw - t / 2, hy0, zc);
    });
    // fixing clips on the front of the ring
    [-0.13, 0.13].forEach(x => box(0.03, 0.02, 0.003, steelDark, x, BODY_H + 0.012, D / 2 - 0.005));
    // hose hole + hose collar on the right end plate
    add(g, new THREE.CylinderGeometry(0.0085, 0.0085, 0.01, 16), steelDark, hw + 0.001, BODY_H + 0.05, zc).rotation.z = Math.PI / 2;

    // ---- stones: in the hood and heaped above its open top (left out in the sauna rooms: the heater is behind the back panel, nobody sees them)
    if (!noStones) {
    const place = (x, y, z, s, list, r, shapes) => {
      const sx = s * (1.05 + r() * 0.3), sy = s * (0.65 + r() * 0.2), sz = s * (0.8 + r() * 0.2);
      const o = new THREE.Object3D(); o.position.set(x, y, z); o.scale.set(sx, sy, sz);
      o.rotation.set((r() - .5) * 1.6, r() * 6.28, (r() - .5) * 1.6); o.updateMatrix(); list[Math.floor(r() * list.length)].push(o.matrix.clone());
    };
    const r = rng(77), lists = shared.stoneShapes(split).map(() => []);
    const halfAt = y => { const k = Math.min(1, Math.max(0, (y - hy0) / HOOD_H)); return zb + (zt - zb) * k; };
    for (let y = hy0 + 0.016; y < hy1 + 0.045; y += 0.026) {
      const dz = y < hy1 ? halfAt(y) - 0.032 : Math.max(0.012, zt - (y - hy1) * 0.5);
      const dx = y < hy1 ? hw - 0.034 : hw - 0.03 - (y - hy1) * 1.1;
      const nx = Math.max(3, Math.round(dx * 2 / 0.052)), nz = dz > 0.03 ? 3 : 2;
      for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++)
        place(-dx + (i + 0.5 + (r() - .5) * 0.5) * (2 * dx / nx), y + (r() - .5) * 0.01, zc + (nz === 1 ? 0 : (-dz + (k + 0.5) * (2 * dz / nz))) + (r() - .5) * 0.006, 0.0215 * (0.85 + r() * 0.3), lists, r);
    }
    // a few on the tray beside the hood
    [-1, 1].forEach(sz => { for (let i = 0; i < 7; i++) place(-0.17 + i * 0.056 + (r() - .5) * 0.01, BODY_H + 0.017, zc + sz * (zb + 0.016), 0.019, lists, r); });
    const geos = shared.stoneShapes(split);
    lists.forEach((list, i) => {
      const m = new THREE.InstancedMesh(geos[i], roughStoneMaterial(shared.stone), list.length);
      list.forEach((mx, j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar(1.7 + r() * 0.7)); });
      m.castShadow = m.receiveShadow = true; stones.add(m);
    });
    g.add(stones);
    }

    // ---- water cup and hose (as on the drawing: cup beside the hood, hose goes into the side of the hood)
    if (withCup) {
      const cup = new THREE.Group(), cx = hw + 0.15, cy = BODY_H + 0.27;
      const cs = new THREE.Shape(); const cw = 0.075, ch = 0.045, rr = 0.012;
      cs.moveTo(-cw + rr, -ch); cs.lineTo(cw - rr, -ch); cs.quadraticCurveTo(cw, -ch, cw, -ch + rr); cs.lineTo(cw, ch - rr); cs.quadraticCurveTo(cw, ch, cw - rr, ch); cs.lineTo(-cw + rr, ch); cs.quadraticCurveTo(-cw, ch, -cw, ch - rr); cs.lineTo(-cw, -ch + rr); cs.quadraticCurveTo(-cw, -ch, -cw + rr, -ch);
      const hole = new THREE.Path(); const iw = cw - 0.008, ih = ch - 0.008; hole.moveTo(-iw + rr, -ih); hole.lineTo(iw - rr, -ih); hole.quadraticCurveTo(iw, -ih, iw, -ih + rr); hole.lineTo(iw, ih - rr); hole.quadraticCurveTo(iw, ih, iw - rr, ih); hole.lineTo(-iw + rr, ih); hole.quadraticCurveTo(-iw, ih, -iw, ih - rr); hole.lineTo(-iw, -ih + rr); hole.quadraticCurveTo(-iw, -ih, -iw + rr, -ih); cs.holes.push(hole);
      const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(cs, { depth: 0.008, bevelEnabled: false }), steel); rim.rotation.x = Math.PI / 2; rim.position.y = 0.03; cup.add(rim);
      const bowl = new THREE.Mesh(new THREE.BoxGeometry(2 * iw + 0.012, 0.05, 2 * ih + 0.012), new THREE.MeshStandardMaterial({ color: 0xd9d7d3, metalness: 0.4, roughness: 0.4 })); bowl.position.y = 0.0; cup.add(bowl);
      cup.scale.set(0.82, 1, 1.0); cup.position.set(cx, cy, 0.0); cup.rotation.y = 0.35; g.add(cup);
      const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx, cy - 0.03, 0), new THREE.Vector3(cx + 0.02, cy - 0.12, 0.01), new THREE.Vector3(cx - 0.01, cy - 0.20, 0.03), new THREE.Vector3(hw + 0.07, BODY_H + 0.075, 0.02), new THREE.Vector3(hw + 0.01, BODY_H + 0.052, zc)]), 40, 0.0065, 8, false),
        new THREE.MeshStandardMaterial({ color: 0xdedcd7, roughness: 0.5 }));
      g.add(hose);
    }
    return g;
  }

  function setup() {
    const pano = canvasTex(1024, 512, (c, w, h) => {
      const around = c.createLinearGradient(0, 0, w, 0);
      [[0, '#c4c7cc'], [0.10, '#66696f'], [0.22, '#d5d8dd'], [0.34, '#b9bcc2'], [0.46, '#56595f'], [0.56, '#f4f5f7'], [0.63, '#ffffff'], [0.70, '#85888e'],
       [0.755, '#c9ccd1'], [0.81, '#ffffff'], [0.86, '#e8eaed'], [0.93, '#63666c'], [1, '#c4c7cc']].forEach(([o, col]) => around.addColorStop(o, col));
      c.fillStyle = around; c.fillRect(0, 0, w, h);
      const up = c.createLinearGradient(0, 0, 0, h);
      up.addColorStop(0, 'rgba(255,255,255,1)'); up.addColorStop(0.3, 'rgba(255,255,255,0)'); up.addColorStop(0.72, 'rgba(60,60,66,0)'); up.addColorStop(1, 'rgba(60,60,66,.75)');
      c.fillStyle = up; c.fillRect(0, 0, w, h);
    });
    pano.mapping = THREE.EquirectangularReflectionMapping;
    env = new THREE.PMREMGenerator(renderer).fromEquirectangular(pano).texture;
    const speck = canvasTex(512, 256, (c, w, h) => {
      const r = rng(3); c.fillStyle = '#77787c'; c.fillRect(0, 0, w, h);
      [['#5a5b5f', 5000], ['#929398', 4500], ['#c2c3c8', 900], ['#404145', 1500]].forEach(([col, n]) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * h, 0.5 + r() * 1.7, 0, 7); c.fill(); } });
    });
    const label = canvasTex(512, 88, (c, w, h) => {
      c.fillStyle = '#c9cacd'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a4b50';
      const r = rng(9); for (let col = 0; col < 4; col++) for (let row = 0; row < 7; row++) { c.fillRect(8 + col * 126, 8 + row * 11, 40 + r() * 70, 3); }
    });
    const shapesCache = {};
    shared = {
      badge: imageTex(BADGE), label,
      stone: new THREE.MeshStandardMaterial({ color: 0xbab8b7, map: speck, bumpMap: speck, bumpScale: 2.4, roughness: 0.66, envMapIntensity: 0.42 }),
      stoneShapes: split => {
        const k = split ? 's' : 'r';
        if (shapesCache[k]) return shapesCache[k];
        return shapesCache[k] = [1, 2, 3, 4, 5, 6].map(seed => {
          const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, 5), p = geo.attributes.position, v = new THREE.Vector3(), nor = geo.attributes.normal;
          const waves = [[1.6, 0.14], [2.7, 0.08], [4.5, 0.035]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a]);
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(1 + waves.reduce((s, [w, ph, a]) => s + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z); }
          return roughStone(geo, seed);
        });
      },
    };
  }

  return (stoneStyle, withCup, noStones) => {
    if (!env) setup();
    const split = stoneStyle === 'split', key = [split, !!withCup, !!noStones].join('|');
    if (!cache[key]) {
      cache[key] = buildHeater(!!withCup, split, !!noStones);
      cache[key].traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial && !o.material.map) o.material.envMap = env; });
    }
    return cache[key].clone(true);
  };
})();
