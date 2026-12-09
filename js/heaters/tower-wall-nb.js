/* js/modules/heater-tower-wall-nb.js
 * MODULE: SAWO Tower Wall NB heater - polished stainless wire tower, flat stainless back, built-in dials.
 * From the user's photo + line drawing, approved in concepts/tower-wall-nb-render.html (2026-12-08).
 * Listed size (sawo.com/tower-wall-nb, 3.5-6 kW): 230 x 385 x 1395 mm.
 * buildTowerWallNBHeater(stoneStyle) returns a group standing on y = 0, centred on its footprint: flat back at
 * local z = -0.12, front = local +Z, width along X. Built once per stone style, then cloned.
 * Plain script (not an ES module): shares globals with the other js/ files. Load order: index.html.
 */
'use strict';

const buildTowerWallNBHeater = (() => {
  const LOGO = 'assets/heaters/shared/logo.png';
  const cache = {};
  let env = null;

  // Metres. Origin on the floor at the centre of the ring circle, front = +Z. The back is cut flat (wall side).
  const D = { R: 0.189, back: -0.005, BZ: -0.0355, fx: 0.1915, H: 1.395, foot: 0.04, base: 0.215, ring0: 0.243, ring1: 1.272, rings: 31, wire: 0.0024, flangeTop: 1.335 };
  // R = ring radius, back = where the rings end (welded to the flanges), BZ = outer face of the back sheet, fx = side flange centre
  const A = Math.acos(D.back / D.R);                         // half angle of the front arc, measured from +Z
  const at = (th, r, y) => new THREE.Vector3(r * Math.sin(th), y, r * Math.cos(th));

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  function buildTower(split) {
    const g = new THREE.Group(), stones = new THREE.Group(), inner = new THREE.Group();
    const steel = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.2 });
    const skin = new THREE.MeshPhysicalMaterial({ color: 0xf4f5f8, metalness: 1, roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.12 });
    const black = new THREE.MeshStandardMaterial({ color: 0x151517, metalness: 0.2, roughness: 0.45 });
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

    // D-shaped outline (front arc + flat back), used for the base drum and its trims
    const outline = r => { const s = new THREE.Shape(), a = Math.acos(D.back / r), e = D.fx - 0.001; for (let i = 0; i <= 96; i++) { const th = -a + 2 * a * i / 96; s[i ? 'lineTo' : 'moveTo'](r * Math.sin(th), -r * Math.cos(th)); }
    s.lineTo(e, -D.back); s.lineTo(e, -D.BZ - 0.002); s.lineTo(-e, -D.BZ - 0.002); s.lineTo(-e, -D.back); s.closePath(); return s; };
    const drum = (r, y0, y1, mat) => { const geo = new THREE.ExtrudeGeometry(outline(r), { depth: y1 - y0, bevelEnabled: false, curveSegments: 4 }); geo.rotateX(-Math.PI / 2); add(g, geo, mat, 0, y0, 0); };
    drum(D.R - 0.006, D.foot, D.base, skin);
    drum(D.R - 0.002, D.base, D.base + 0.008, steel);
    drum(D.R - 0.003, D.foot, D.foot + 0.006, steel);

    // wire rings
    const loop = new THREE.CurvePath(), pts = [];
    for (let i = 0; i <= 80; i++) pts.push(at(-A + 2 * A * i / 80, D.R, 0));
    for (let i = 0; i < 80; i++) loop.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
      const ringGeo = new THREE.TubeGeometry(loop, 170, D.wire, 6, false);
    for (let i = 0; i < D.rings; i++) add(g, ringGeo, steel, 0, D.ring0 + (D.ring1 - D.ring0) * i / (D.rings - 1), 0);

    // three posts on feet: one front, two at the back corners
    const post = (x, z, ry, top, w, t) => {
      add(g, new THREE.BoxGeometry(w, top - 0.022, t), steel, x, 0.022 + (top - 0.022) / 2, z).rotation.y = ry;
      add(g, new THREE.CylinderGeometry(0.011, 0.013, 0.024, 20), black, x, 0.012, z);
    };
    post(0, D.R + 0.002, 0, 1.262, 0.017, 0.007);
    // side flanges: the back sheet folds forward on both sides, standing just outside the cage, floor to below the top lip
  [-1, 1].forEach(s => {
    const fd = D.back - D.BZ + 0.002;
    add(g, new THREE.BoxGeometry(0.002, D.flangeTop - 0.022, fd), steel, s * D.fx, 0.022 + (D.flangeTop - 0.022) / 2, D.BZ + fd / 2);
    add(g, new THREE.CylinderGeometry(0.011, 0.013, 0.024, 20), black, s * (D.fx - 0.01), 0.012, D.BZ + fd / 2);
  });

    // back: one plain stainless sheet from under the base up to the curved deflector on top
    const BZ = D.BZ, dw = 2 * D.fx + 0.002;
    const sheen = canvasTex(512, 4, (c, w, h) => {             // soft light and dark bands: a flat polished sheet, no pattern
      const gr = c.createLinearGradient(0, 0, w, 0);
      [[0, '#a9adb4'], [0.18, '#f6f8fb'], [0.30, '#ffffff'], [0.48, '#9a9ea6'], [0.66, '#c9cdd3'], [0.80, '#ffffff'], [1, '#999da5']].forEach(([o, col]) => gr.addColorStop(o, col));
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    const sheet = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: sheen, metalness: 1, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.15 });
    add(g, new THREE.BoxGeometry(dw, D.H - 0.124 - D.foot, 0.0016), sheet, 0, (D.H - 0.124 + D.foot) / 2, BZ + 0.0008);
    const prof = new THREE.Shape();                          // side profile (z, y): straight up, then a lip curling forward
    prof.moveTo(0, 0); prof.lineTo(0, 0.095); prof.quadraticCurveTo(0, 0.118, 0.024, 0.123); prof.lineTo(0.034, 0.124); prof.lineTo(0.034, 0.121);
    prof.quadraticCurveTo(0.004, 0.118, 0.003, 0.095); prof.lineTo(0.003, 0); prof.closePath();
    const dg = new THREE.ExtrudeGeometry(prof, { depth: dw, bevelEnabled: false, curveSegments: 16 });
    dg.rotateY(-Math.PI / 2); dg.translate(dw / 2, 0, 0);
    add(g, dg, steel, 0, D.H - 0.124, BZ);

    // controls on the base drum
    const onDrum = (th, y, obj, out = 0) => { obj.position.copy(at(th, D.R - 0.006 + out, y)); obj.rotation.y = th; g.add(obj); };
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
    onDrum(-0.80, 0.128, dial(0.021, true), 0.001);
    onDrum(0.62, 0.150, dial(0.017, false), 0.001);
    const dot = new THREE.Group(); add(dot, new THREE.SphereGeometry(0.005, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf4f4f4 })); onDrum(-0.80, 0.078, dot, 0.002);

    // SAWO marks: on the drum (curved) and vertically on the front post
    const badge = new THREE.TextureLoader().load(LOGO);
    badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 8;
    const curved = (w, h, out, mat) => { const r = D.R - 0.006 + out, a = w / r; add(g, new THREE.CylinderGeometry(r, r, h, 32, 1, true, -1.0 - a / 2, a), mat, 0, 0.181, 0); };
    curved(0.069, 0.045, 0.0006, steel);
    curved(0.064, 0.0408, 0.0012, new THREE.MeshBasicMaterial({ map: badge, toneMapped: false }));
    const tag = canvasTex(64, 256, c => {
      c.fillStyle = '#e9eaec'; c.fillRect(0, 0, 64, 256); c.fillStyle = '#3a3b40'; c.font = 'bold 40px Arial'; c.textAlign = 'center';
      'SAWO'.split('').forEach((ch, i) => c.fillText(ch, 32, 62 + i * 54));
    });
    add(g, new THREE.PlaneGeometry(0.015, 0.068), new THREE.MeshStandardMaterial({ map: tag, roughness: 0.4 }), 0, 1.185, D.R + 0.0058);

    // heating elements (seen with the stones off, as in the line drawing)
    const tube = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 0.9, roughness: 0.35 });
    [-0.07, 0, 0.07].forEach(x => {
      const u = new THREE.CatmullRomCurve3([[x - 0.018, D.base], [x - 0.018, 1.12], [x - 0.012, 1.15], [x, 1.162], [x + 0.012, 1.15], [x + 0.018, 1.12], [x + 0.018, D.base]].map(([px, py]) => new THREE.Vector3(px, py, 0.045)), false, 'catmullrom', 0.1);
      add(inner, new THREE.TubeGeometry(u, 160, 0.0055, 10, false), tube);
    });
    [0.40, 0.76, 1.08].forEach(y => add(inner, new THREE.BoxGeometry(0.20, 0.008, 0.02), tube, 0, y, 0.045));

    // stones: dark rounded pebbles, packed in layers inside the rings
    const speck = canvasTex(512, 256, (c, w, h) => {
      const r = rng(3); c.fillStyle = '#7d7e83'; c.fillRect(0, 0, w, h);
      [['#5c5d62', 5000], ['#96979c', 4500], ['#b4b5ba', 900], ['#44454a', 1400]].forEach(([col, n]) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * h, 0.5 + r() * 1.7, 0, 7); c.fill(); } });
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xaaacb2, map: speck, bumpMap: speck, bumpScale: 1.4, roughness: 0.68, envMapIntensity: 0.75, flatShading: split });
    const shapes = [1, 2, 3, 4, 5, 6].map(seed => {
      const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, 5), p = geo.attributes.position, v = new THREE.Vector3(), nor = geo.attributes.normal;
      const waves = [[1.6, 0.13], [2.7, 0.07], [4.5, 0.03]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a]);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(1 + waves.reduce((s, [w, ph, a]) => s + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z); }
      for (let k = 0; split && k < 7; k++) {                     // split stones: a few flat broken faces
        const n = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), d = 0.6 + r() * 0.25;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const o = v.dot(n) - d; if (o > 0) { v.addScaledVector(n, -o * 0.9); p.setXYZ(i, v.x, v.y, v.z); } }
      }
      return roughStone(geo, seed);
    });
    const r = rng(41), lists = shapes.map(() => []), dummy = new THREE.Object3D();
    const place = (x, y, z, s) => {
      const sx = s * (1.0 + r() * 0.35), sy = s * (0.62 + r() * 0.22), sz = s * (0.8 + r() * 0.25);
      const ext = Math.max(sx, sz) * 1.08;                    // nothing pokes out through the rings or the back plate
      const rad = Math.hypot(x, z), max = D.R - 0.003 - ext; if (rad > max) { x *= max / rad; z *= max / rad; }
      z = Math.max(z, D.BZ + 0.009 + ext); if (z < D.back) x = Math.max(-D.fx + 0.008 + ext, Math.min(D.fx - 0.008 - ext, x));
      dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz);
      dummy.rotation.set((r() - .5) * 1.5, Math.atan2(x, z) + (r() - .5) * 2.2, (r() - .5) * 1.5); dummy.updateMatrix();
      lists[Math.floor(r() * lists.length)].push(dummy.matrix.clone());
    };
    for (let layer = 0, y = D.base + 0.03; y < 1.335; layer++, y += 0.034) {
      [[0.156, 15], [0.103, 10], [0.048, 6]].forEach(([rad, n], k) => {
        for (let i = 0; i < n; i++) {
          const th = (i + (layer % 2) * 0.5 + k * 0.3 + (r() - .5) * 0.4) / n * Math.PI * 2;
          if (rad * Math.cos(th) < D.BZ + 0.015) continue;
          place(rad * Math.sin(th), y + (r() - .5) * 0.040, rad * Math.cos(th), 0.026 + r() * 0.012);
        }
      });
    }
    lists.forEach((list, i) => { const m = new THREE.InstancedMesh(shapes[i], roughStoneMaterial(stoneMat), list.length); list.forEach((mx, j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar(0.6 + r() * 0.85)); }); m.castShadow = m.receiveShadow = true; stones.add(m); });

    g.add(inner, stones);
    g.userData.stones = stones;
    return g;
  }

  function setup() {
    // Studio reflections painted as one smooth panorama: soft bright bands and soft dark bands = a glossy, not striped, shine.
    const pano = canvasTex(1024, 512, (c, w, h) => {
      const around = c.createLinearGradient(0, 0, w, 0);       // u = 0.75 is straight in front of the heater
      [[0, '#c9ccd2'], [0.10, '#55585e'], [0.22, '#d5d8dd'], [0.34, '#bfc2c8'], [0.46, '#4a4d53'], [0.56, '#ffffff'], [0.62, '#ffffff'], [0.69, '#8d9096'],
       [0.755, '#d9dce1'], [0.82, '#ffffff'], [0.86, '#ffffff'], [0.93, '#5b5e64'], [1, '#c9ccd2']].forEach(([o, col]) => around.addColorStop(o, col));
      c.fillStyle = around; c.fillRect(0, 0, w, h);
      const up = c.createLinearGradient(0, 0, 0, h);
      up.addColorStop(0, 'rgba(255,255,255,1)'); up.addColorStop(0.3, 'rgba(255,255,255,0)'); up.addColorStop(0.72, 'rgba(60,60,66,0)'); up.addColorStop(1, 'rgba(60,60,66,.75)');
      c.fillStyle = up; c.fillRect(0, 0, w, h);
    });
    pano.mapping = THREE.EquirectangularReflectionMapping;
    env = new THREE.PMREMGenerator(renderer).fromEquirectangular(pano).texture;
  }

  return stoneStyle => {
    if (!env) setup();
    const key = stoneStyle === 'split' ? 'split' : 'rounded';
    if (!cache[key]) {
      const model = buildTower(key === 'split');
      model.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMap = env; });
      model.position.z = -0.12 - D.BZ;                          // back face at local z = -0.12 (build-sauna.js puts it on the wall)
      cache[key] = new THREE.Group(); cache[key].add(model);
    }
    return cache[key].clone(true);
  };
})();
