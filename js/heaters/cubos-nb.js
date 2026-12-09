/* js/modules/heater-cubos-nb.js
 * MODULE: SAWO Cubos NB heater - square stainless tower with a brick-pattern casing, stones, built-in dials.
 * Traced from the user's product photo + line drawing (2026-12-08): camera fitted to the photo, faces flattened and measured.
 * Preview: concepts/cubos-nb-render.html. In the app since the user approved it (2026-12-08).
 * Size (sawo.com/cubos-nb): 290 x 290 x 930 mm, 75 kg stones, 4.5-9 kW. The stone pile rises above the 930 mm casing.
 * buildCubosNBHeater(stoneStyle) returns a group standing on y = 0, centred on its footprint, controls toward local +Z.
 * Built once per stone style, then cloned. Plain script (not an ES module): needs the global THREE and js/core/stone-rough.js.
 */
'use strict';

const buildCubosNBHeater = (() => {
  const IMG = { dialL: 'assets/heaters/cubos-nb/dial-l.png', dialR: 'assets/heaters/cubos-nb/dial-r.png', badge: 'assets/heaters/cubos-nb/badge.png' };   // cut from the photo
  const D = { half: 0.145, top: 0.93, cage: 0.203, box: 0.011, bhalf: 0.134, plate: 0.0016 };
  // Casing slots, measured on the flattened face in 0.5 mm units: x from the left edge, y from the top edge
  const ROWS = [74, 184, 296, 405, 513, 623, 733, 843, 953, 1064, 1173, 1282], ROW_H = 92;
  const SPLITS = [                                             // repeats every 3 rows: [left panel, right panel]
    [[[24, 86], [108, 276]], [[300, 360], [383, 553]]],
    [[[24, 148], [171, 276]], [[300, 420], [445, 553]]],
    [[[24, 192], [214, 276]], [[300, 466], [488, 553]]],
  ];
  const cache = new Map();

  const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const photoTex = src => { const t = new THREE.TextureLoader().load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  function build(style) {
    const g = new THREE.Group(), stones = new THREE.Group();
    const steel = new THREE.MeshStandardMaterial({ color: 0xf4f5f5, metalness: 0.3, roughness: 0.4, emissive: 0x262626 });
    const edge = new THREE.MeshStandardMaterial({ color: 0xaeb1b5, metalness: 0.7, roughness: 0.35 });
    const black = new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0.1, roughness: 0.4 });
    const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);

    // ---- casing: one pierced plate per side ----
    const h = D.top - D.cage, W = D.half * 2, U = 0.0005;
    const face = new THREE.Shape([[-D.half, 0], [D.half, 0], [D.half, h], [-D.half, h]].map(([x, y]) => new THREE.Vector2(x, y)));
    const slot = (x0, x1, y0, y1, r) => {
      const p = new THREE.Path();
      p.moveTo(x0 + r, y0); p.lineTo(x1 - r, y0); p.quadraticCurveTo(x1, y0, x1, y0 + r); p.lineTo(x1, y1 - r); p.quadraticCurveTo(x1, y1, x1 - r, y1);
      p.lineTo(x0 + r, y1); p.quadraticCurveTo(x0, y1, x0, y1 - r); p.lineTo(x0, y0 + r); p.quadraticCurveTo(x0, y0, x0 + r, y0);
      return p;
    };
    ROWS.forEach((top, i) => SPLITS[i % 3].forEach(panel => panel.forEach(([a, b]) =>
      face.holes.push(slot(-D.half + a * U, -D.half + b * U, h - (top + ROW_H) * U, h - top * U, 0.0065)))));
    const faceGeo = new THREE.ExtrudeGeometry(face, { depth: D.plate, bevelEnabled: false, curveSegments: 5 });
    faceGeo.translate(0, 0, D.half - D.plate);
    // SAWO pressed into the top band of the front and back
    const emboss = canvasTex(512, 176, (c, w, hh) => {
      c.strokeStyle = 'rgba(120,124,130,.45)'; c.lineWidth = 5; c.strokeRect(6, 6, w - 12, hh - 12);
      c.font = 'bold 132px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = 'rgba(255,255,255,.95)'; c.fillText('SAWO', w / 2 + 4, hh / 2 + 10);
      c.fillStyle = 'rgba(110,114,120,.55)'; c.fillText('SAWO', w / 2, hh / 2 + 6);
    });
    for (let k = 0; k < 4; k++) {
      const side = new THREE.Group(); side.rotation.y = k * Math.PI / 2; g.add(side);
      add(faceGeo, steel, 0, D.cage, 0, side);
      box(0.0012, h, 0.0006, edge, 0, D.cage + h / 2, D.half + 0.0002, side);                 // joint between the two panels
      box(W, 0.0022, 0.008, steel, 0, D.top - 0.0011, D.half - 0.004, side);                  // folded top lip
      box(W + 0.006, 0.005, 0.012, steel, 0, D.cage + 0.0025, D.half - 0.003, side);          // bottom flange
      box(W - 0.004, 0.0016, 0.001, edge, 0, D.cage - 0.001, D.half - 0.004, side);
      if (k % 2 === 0) add(new THREE.PlaneGeometry(0.072, 0.0247), new THREE.MeshStandardMaterial({ map: emboss, transparent: true, roughness: 0.4 }), -D.half + 0.059, D.top - 0.022, D.half + 0.0004, side);
      [-0.096, -0.004, 0.096].forEach(x => add(new THREE.SphereGeometry(0.0028, 12, 8), edge, x, D.cage - 0.012, D.bhalf, side));   // screws
    }
    box(W - 0.01, 0.006, W - 0.01, edge, 0, D.cage + 0.006, 0);                                // stone floor

    // ---- control box on four adjustable feet ----
    box(D.bhalf * 2, D.cage - D.box, D.bhalf * 2, steel, 0, (D.cage + D.box) / 2, 0);
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => {
      add(new THREE.CylinderGeometry(0.0165, 0.0175, 0.016, 28), black, sx * 0.121, 0.008, sz * 0.121);
      add(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 20), edge, sx * 0.121, 0.018, sz * 0.121);
    }));
    const front = D.bhalf;
    const dial = (src, x, y) => {
      const map = photoTex(src);
      add(new THREE.CylinderGeometry(0.034, 0.035, 0.008, 48), black, x, y, front + 0.004).rotation.x = Math.PI / 2;
      add(new THREE.CircleGeometry(0.0335, 48), new THREE.MeshBasicMaterial({ map, toneMapped: false }), x, y, front + 0.0082);
      add(new THREE.CylinderGeometry(0.0155, 0.0175, 0.008, 36), black, x, y, front + 0.012).rotation.x = Math.PI / 2;
      const grip = box(0.030, 0.0095, 0.008, new THREE.MeshStandardMaterial({ color: 0x38383d, roughness: 0.25 }), x, y, front + 0.019);
      grip.rotation.z = 0.62;
    };
    dial(IMG.dialL, -0.070, 0.087);
    dial(IMG.dialR, 0.0735, 0.089);
    add(new THREE.PlaneGeometry(0.0535, 0.035), new THREE.MeshBasicMaterial({ map: photoTex(IMG.badge), toneMapped: false }), -0.001, 0.144, front + 0.0006);

    // ---- stones: grey pebbles packed in the casing, heaped on top ----
    const speck = canvasTex(512, 256, (c, w, hh) => {
      const r = rng(3); c.fillStyle = '#878687'; c.fillRect(0, 0, w, hh);
      [['#6d6c6d', 6000], ['#9c9b9a', 5200], ['#bab9b7', 1100], ['#595858', 1200]].forEach(([col, n]) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * hh, 0.5 + r() * 1.5, 0, 7); c.fill(); } });
    });
    const split = style === 'split';
    const mat = new THREE.MeshStandardMaterial({ color: 0xbcc1ca, map: speck, bumpMap: speck, bumpScale: 1.5, roughness: 0.82, flatShading: split });
    const shapes = [1, 2, 3, 4, 5, 6].map(seed => {
      const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, 7), p = geo.attributes.position, v = new THREE.Vector3(), nor = geo.attributes.normal;
      const waves = [[1.7, 0.2], [2.9, 0.11], [4.8, 0.035]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a * (split ? 1.8 : 1)]);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); if (!split) nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(1 + waves.reduce((s, [w, ph, a]) => s + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z); }
      for (let k = 0; split && k < 7; k++) {                     // split stones: a few flat broken faces
        const n = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), d = 0.6 + r() * 0.25;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const o = v.dot(n) - d; if (o > 0) { v.addScaledVector(n, -o * 0.9); p.setXYZ(i, v.x, v.y, v.z); } }
      }
      return roughStone(geo, seed);
    });
    const r = rng(17), lists = shapes.map(() => []), dummy = new THREE.Object3D();
    const place = (x, y, z, s, limit) => {
      const sx = s * (1.04 + r() * 0.3), sy = s * (0.66 + r() * 0.2), sz = s * (0.8 + r() * 0.2);
      dummy.rotation.set((r() - .5) * 1.7, r() * Math.PI * 2, (r() - .5) * 1.7);
      const reach = Math.max(sx, sz) * 1.1, max = limit - reach;                              // nothing pokes through the plates
      dummy.position.set(Math.max(-max, Math.min(max, x)), y, Math.max(-max, Math.min(max, z))); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
      lists[Math.floor(r() * lists.length)].push(dummy.matrix.clone());
    };
    const inside = D.half - 0.003;
    for (let layer = 0, y = D.cage + 0.036; y < D.top - 0.012; layer++, y += 0.038) {
      const grid = layer % 2 ? [-0.108, -0.04, 0.032, 0.1] : [-0.1, -0.032, 0.04, 0.108];     // pressed against the plates
      grid.forEach((x, i) => grid.forEach((z, j) => {
        if (i > 0 && i < 3 && j > 0 && j < 3) return;                                          // centre: never seen
        place(x + (r() - .5) * 0.016, y + (r() - .5) * 0.016, z + (r() - .5) * 0.016, 0.033 + r() * 0.008, inside);
      }));
    }
    [[D.top + 0.006, [-0.095, -0.033, 0.033, 0.095], 0.03], [D.top + 0.036, [-0.066, 0, 0.066], 0.03], [D.top + 0.062, [-0.034, 0.034], 0.027]].forEach(([y, grid, s]) =>
      grid.forEach(x => grid.forEach(z => place(x + (r() - .5) * 0.02, y + (r() - .5) * 0.016, z + (r() - .5) * 0.02, s + r() * 0.006, inside - 0.006))));
    roughStoneMaterial(mat);
    lists.forEach((list, i) => {
      const m = new THREE.InstancedMesh(shapes[i], mat, list.length);
      list.forEach((mx, j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar(0.72 + r() * 0.4)); });
      m.castShadow = m.receiveShadow = true; stones.add(m);
    });
    g.add(stones);
    return g;
  }

  return (stoneStyle = 'rounded') => {
    if (!cache.has(stoneStyle)) cache.set(stoneStyle, build(stoneStyle));
    return cache.get(stoneStyle).clone();
  };
})();
