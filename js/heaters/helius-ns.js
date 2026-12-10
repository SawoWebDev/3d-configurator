/* js/modules/heater-helius-ns.js
 * MODULE: SAWO Helius NS - wide stainless heater, 861 W x 230 D x 655 H mm (HELIUS_NS in catalog.js). Built from the user's photo and
 * drawings (2026-12-10): four corner legs with feet, closed side panels with a vent patch at the bottom, a recessed front panel with the
 * SAWO sticker (top left) and the warning label, an open lower strip with the SAWO name on the front rail, a chunky top frame, and the
 * stone hood: vertical back plate, sloping front plate with two rows of vent slots, two side plates (trapezoid), open top, a hose hole
 * on each side plate. The water cup (grey stone bowl on a bracket) hangs over the right side plate, its hose runs down into the right hole.
 * HEIGHTS are read from the photo / side drawing (body ~450 mm, hood ~205 mm) - TODO check with the user.
 * Local frame: origin = middle of the footprint on the floor, +Z = front (the SAWO sticker side), X along the 861 mm width.
 * buildHeliusNSHeater(stoneStyle, withCup, noStones). Needs the globals THREE, renderer, roughStone, roughStoneMaterial (js/core/stone-rough.js),
 * HELIUS_NS (catalog.js) and HELIUS_BADGE_IMG (heater-helius-mini-ns.js, load that one first). Preview page: concepts/helius-ns-render.html.
 * Plain script (not an ES module): shares globals with the other js/ files.
 */
'use strict';

const buildHeliusNSHeater = (() => {
  const cache = {};
  let env = null, shared = null;
  const { W, D, H } = HELIUS_NS;
  const BODY_H = 0.4875, HOOD_TOP = 0.6375;   // ring top / sloping-plate top, measured on the side drawing (scale: 655 mm total height)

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

    const FEET = 0.022, leg = 0.056, t = 0.0016, panelBottom = 0.15, sideBottom = 0.05, rec = 0.012, BD = D - 0.036;   // BD = body depth (legs / panels), the top frame is D deep
    const midY = (BODY_H + panelBottom) / 2, panH = BODY_H - panelBottom;
    // ---- four corner legs, closed side panels, recessed front and back panels, dark inside
    [-1, 1].forEach(sx => [-1, 1].forEach(sz => box(leg, BODY_H - FEET, leg, steel, sx * (W / 2 - leg / 2), (BODY_H + FEET) / 2, sz * (BD / 2 - leg / 2))));
    const pw = W - 2 * leg;
    box(pw, panH, t, steel, 0, midY, BD / 2 - rec);
    box(pw, panH, t, steel, 0, midY, -BD / 2 + rec);
    [-1, 1].forEach(sx => box(t, BODY_H - sideBottom, BD - 2 * leg, steel, sx * (W / 2 - 0.006), (BODY_H + sideBottom) / 2, 0));   // side panels are closed down to the bottom rail (side drawing)
    box(pw - 0.01, panH - 0.01, BD - 2 * rec - 0.006, inner, 0, midY, 0);
    // open lower strip: front + back rail, shallow tray between them
    box(pw, 0.05, 0.012, steel, 0, 0.088, BD / 2 - 0.016);
    box(pw, 0.05, 0.012, steel, 0, 0.088, -BD / 2 + 0.016);
    box(pw, 0.004, BD - 2 * leg, steelDark, 0, 0.06, 0);
    [-1, 1].forEach(sx => box(0.006, 0.03, BD - 2 * leg, steelDark, sx * (pw / 2 - 0.02), 0.075, 0));
    // feet
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => add(g, new THREE.CylinderGeometry(0.0125, 0.014, FEET, 20), rubber, sx * (W / 2 - 0.03), FEET / 2, sz * (BD / 2 - 0.03)));
    // vent patches (perforated) low on the outer face of the left and right legs, and on the front of the right leg
    [-1, 1].forEach(sx => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.07), new THREE.MeshStandardMaterial({ map: shared.perf, roughness: 0.6, metalness: 0.5 }));
      p.rotation.y = sx * Math.PI / 2; p.position.set(sx * (W / 2 + 0.0006), 0.082, BD / 2 - leg / 2); g.add(p);
    });
    // screws on the front legs and along the panel edges
    [0.10, 0.27, BODY_H - 0.05].forEach(y => [-1, 1].forEach(sx => add(g, new THREE.SphereGeometry(0.0022, 8, 6), screw, sx * (W / 2 - leg / 2), y, BD / 2 + 0.0004)));
    [panelBottom + 0.02, BODY_H - 0.04].forEach(y => [-1, 1].forEach(sx => add(g, new THREE.SphereGeometry(0.0022, 8, 6), screw, sx * (pw / 2 - 0.012), y, BD / 2 - rec + 0.0012)));
    // ---- stickers: SAWO (top left of the front panel), warning label (bottom), SAWO name on the front rail
    const stick = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.041), new THREE.MeshBasicMaterial({ map: shared.badge, transparent: true, toneMapped: false }));
    stick.position.set(-pw / 2 + 0.05, BODY_H - 0.085, BD / 2 - rec + 0.0012); g.add(stick);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.04), new THREE.MeshStandardMaterial({ map: shared.label, roughness: 0.6 }));
    label.position.set(0.02, panelBottom + 0.05, BD / 2 - rec + 0.0012); g.add(label);
    const name = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.03), new THREE.MeshBasicMaterial({ map: shared.name, transparent: true, toneMapped: false }));
    name.position.set(0, 0.088, BD / 2 - 0.0098); g.add(name);

    // ---- top frame: chunky rim, a little wider than the body
    const ringH = 0.04, ringY = BODY_H - ringH / 2, ringT = 0.03, RW = W + 0.01, RD = D;
    box(RW, ringH, ringT, steel, 0, ringY, RD / 2 - ringT / 2); box(RW, ringH, ringT, steel, 0, ringY, -RD / 2 + ringT / 2);
    [-1, 1].forEach(sx => box(ringT, ringH, RD - 2 * ringT, steel, sx * (RW / 2 - ringT / 2), ringY, 0));
    box(RW - 2 * ringT, 0.004, RD - 2 * ringT, inner, 0, BODY_H + 0.002, 0);                    // tray floor inside the frame

    // ---- hood: vertical back plate, sloping front plate, two trapezoid side plates, open top (side view drawing)
    const hw = W / 2 - 0.022, zb = -D / 2 + 0.0165, zf = D / 2 - 0.03, zt = -D / 2 + 0.091, hy0 = BODY_H + 0.004, hh = HOOD_TOP - hy0;
    const slope = Math.atan2(zt - zf, hh), len = Math.hypot(zf - zt, hh);
    const front = add(g, new THREE.BoxGeometry(2 * hw, len, t * 1.5), steel, 0, hy0 + hh / 2, (zf + zt) / 2); front.rotation.x = slope;
    box(2 * hw, H - hy0, t * 1.5, steel, 0, hy0 + (H - hy0) / 2, zb);                              // back plate (a little higher than the sloping plate)
    box(2 * hw, 0.003, 0.014, steel, 0, H - 0.0015, zb - 0.007);                                   // hook folded back over the top (side drawing)
    [-1, 1].forEach(sx => {
      const sh = new THREE.Shape(); sh.moveTo(zb, 0); sh.lineTo(zf, 0); sh.lineTo(zt, hh); sh.lineTo(zb, hh); sh.closePath();
      const geo = new THREE.ExtrudeGeometry(sh, { depth: t * 1.5, bevelEnabled: false });
      geo.rotateY(-Math.PI / 2);                                                                    // shape x -> world z, extrude -> world x
      add(g, geo, steel, sx * hw + t * 0.75, hy0, 0);
    });
    // vent slots on the sloping plate: two strips of short slots near its bottom, a gap in the middle
    const fg = new THREE.Group(); fg.position.set(0, hy0 + hh / 2, (zf + zt) / 2); fg.rotation.x = slope; g.add(fg);
    [-1, 1].forEach(sx => {
      const v = new THREE.Mesh(new THREE.PlaneGeometry(0.245, 0.03), new THREE.MeshStandardMaterial({ map: shared.slots, transparent: true, roughness: 0.5, metalness: 0.5 }));
      v.position.set(sx * 0.14, -len / 2 + 0.034, t * 0.75 + 0.0007); fg.add(v);
    });
    // fixing ears (corner brackets) on top of the back plate ends, small screws on the sloping plate
    [-1, 1].forEach(sx => {
      box(0.036, 0.003, 0.03, steel, sx * (hw - 0.024), H + 0.0005, zb + 0.005);
      box(0.003, 0.012, 0.03, steel, sx * (hw - 0.024), H - 0.006, zb + 0.005);
      add(g, new THREE.SphereGeometry(0.0022, 8, 6), screw, sx * (hw - 0.012), hy0 + 0.02, zf - 0.006 + 0.0012);
    });
    // hose hole + collar on each side plate, low on the sloping end
    const holeZ = zt, holeY = BODY_H + 0.0175;      // hose hole: 91 mm from the back, 18 mm above the frame (side drawing)
    [-1, 1].forEach(sx => {
      const col = add(g, new THREE.CylinderGeometry(0.0125, 0.0125, 0.008, 20), steelDark, sx * (hw + 0.003), holeY, holeZ); col.rotation.z = Math.PI / 2;
      const hole = add(g, new THREE.CylinderGeometry(0.0085, 0.0085, 0.01, 20), inner, sx * (hw + 0.0045), holeY, holeZ); hole.rotation.z = Math.PI / 2;
    });

    // ---- stones: in the hood, heaped a little above the open top (left out when the heater is hidden behind the back panel)
    if (!noStones) {
      const place = (x, y, z, s, list, r) => {
        const sx = s * (1.05 + r() * 0.3), sy = s * (0.65 + r() * 0.2), sz = s * (0.8 + r() * 0.2);
        const o = new THREE.Object3D(); o.position.set(x, y, z); o.scale.set(sx, sy, sz);
        o.rotation.set((r() - .5) * 1.6, r() * 6.28, (r() - .5) * 1.6); o.updateMatrix(); list[Math.floor(r() * list.length)].push(o.matrix.clone());
      };
      const r = rng(41), lists = shared.stoneShapes(split).map(() => []);
      const zFront = y => zf + (zt - zf) * Math.min(1, Math.max(0, (y - hy0) / hh)) - 0.02;
      for (let y = hy0 + 0.014; y < HOOD_TOP + 0.03; y += 0.026) {
        const zF = y < HOOD_TOP ? zFront(y) : zt - 0.02, zB = zb + 0.02, nz = Math.max(1, Math.round((zF - zB) / 0.046));
        const dx = hw - 0.04, nx = Math.round(dx * 2 / 0.05);
        for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++)
          place(-dx + (i + 0.5 + (r() - .5) * 0.5) * (2 * dx / nx), y + (r() - .5) * 0.008, zB + (k + 0.5 + (r() - .5) * 0.4) * ((zF - zB) / nz), 0.0215 * (0.85 + r() * 0.3), lists, r);
      }
      const geos = shared.stoneShapes(split);
      lists.forEach((list, i) => {
        const m = new THREE.InstancedMesh(geos[i], roughStoneMaterial(shared.stone), list.length);
        list.forEach((mx, j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar(1.7 + r() * 0.7)); });
        m.castShadow = m.receiveShadow = true; stones.add(m);
      });
      g.add(stones);
    }

    // ---- water cup (grey stone bowl on a bent bracket over the right side plate) and its hose into the right hole
    if (withCup) {
      const cx = hw + 0.115, cy = H + 0.085, bs = 0.095;
      const cup = new THREE.Mesh(new THREE.BoxGeometry(bs, 0.058, bs), shared.cupStone); cup.position.set(cx, cy, 0); cup.castShadow = cup.receiveShadow = true; g.add(cup);
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.026, 0.02, 28), new THREE.MeshStandardMaterial({ color: 0x8a8b8e, roughness: 0.85 }));
      bowl.position.set(cx - 0.004, cy + 0.0245, 0.002); g.add(bowl);
      add(g, new THREE.BoxGeometry(0.075, 0.004, 0.03), steel, cx - 0.04, cy - 0.04, 0).rotation.z = 0;                        // bracket arm under the cup
      const arm = add(g, new THREE.BoxGeometry(0.1, 0.004, 0.03), steel, hw + 0.045, H - 0.005, 0); arm.rotation.z = -0.5;       // bent down over the side plate
      add(g, new THREE.BoxGeometry(0.004, 0.06, 0.03), steel, hw - 0.002, H - 0.032, 0);                                         // hook on the plate's outer face
      const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx - 0.035, cy - 0.04, 0.0), new THREE.Vector3(cx - 0.03, cy - 0.11, 0.0), new THREE.Vector3(hw + 0.062, H - 0.09, 0.012),
        new THREE.Vector3(hw + 0.058, holeY + 0.12, holeZ - 0.02), new THREE.Vector3(hw + 0.045, holeY + 0.02, holeZ - 0.004), new THREE.Vector3(hw + 0.008, holeY, holeZ)]), 48, 0.0065, 8, false),
        new THREE.MeshStandardMaterial({ color: 0xdedcd7, roughness: 0.5, transparent: true, opacity: 0.92 }));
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
    const label = canvasTex(1024, 150, (c, w, h) => {
      c.fillStyle = '#c9cacd'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a4b50';
      const r = rng(9); for (let col = 0; col < 6; col++) for (let row = 0; row < 8; row++) { c.fillRect(10 + col * 168, 12 + row * 16, 60 + r() * 90, 4); }
    });
    // perforated vent patch: dark holes on steel
    const perf = canvasTex(128, 200, (c, w, h) => {
      c.fillStyle = '#b9bbbf'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2a2d';
      for (let y = 8; y < h - 4; y += 12) for (let x = 8; x < w - 4; x += 12) c.fillRect(x, y, 7, 7);
    });
    // short slot rows (transparent background, dark slots) for the sloping plate
    const slots = canvasTex(512, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = '#26262a';
      for (let row = 0; row < 2; row++) for (let x = 6; x < w - 8; x += 14) c.fillRect(x, 14 + row * 24, 9, 7);
    });
    const name = canvasTex(256, 64, (c, w, h) => {
      c.clearRect(0, 0, w, h); c.fillStyle = '#17171a'; c.font = 'bold 44px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SAWO', w / 2, h / 2 + 2);
    });
    const shapesCache = {};
    shared = {
      badge: imageTex(HELIUS_BADGE_IMG), label, perf, slots, name,
      stone: new THREE.MeshStandardMaterial({ color: 0xbab8b7, map: speck, bumpMap: speck, bumpScale: 2.4, roughness: 0.66, envMapIntensity: 0.42 }),
      cupStone: new THREE.MeshStandardMaterial({ color: 0x9c9da0, bumpMap: speck, bumpScale: 2, roughness: 0.8, envMapIntensity: 0.3 }),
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
