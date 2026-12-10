/* js/modules/heater-tower-wall-nb.js
 * MODULE: SAWO Tower Wall NB heater - polished stainless wire tower, flat stainless back, built-in dials.
 * From the user's photo + line drawing, approved in concepts/tower-wall-nb-render.html (2026-12-08).
 * 2026-12-10: model replaced by the reworked concepts/tower-wall-nb-render.html (user: "apply our New 3D model to the index.html"):
 *   back channel + vent cap + curved deflector, SAWO cut through the front bar, base tray, control box, detailed bottom and back,
 *   procedural pebble stones (custom geometry + shader surface). Back channel is ~397 mm wide (user widened it; sawo.com: 385).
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
  const D = { R: 0.189, back: -0.005, BZ: -0.0355, fx: 0.1975, H: 1.395, foot: 0.04, base: 0.215, ring0: 0.258, ring1: 1.272, rings: 31, drum: 0.165, wire: 0.0024, flangeTop: 1.30 };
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
    drum(D.drum, D.foot, D.base, skin);                                // base drum: ~20 mm inside the rings, so the rings and stones show round it from below
    // tray on top of the base: a polished band flaring outward from the drum top to a rolled rim, just below the lowest ring
    {
      const N = 96, r0 = D.drum - 0.003, r1 = D.R - 0.017, y0 = D.base - 0.001, y1 = D.ring0 - 0.011, pos = [], idx = [];
      for (let i = 0; i <= N; i++) [[r0, y0], [r1, y1]].forEach(([r, y]) => { const a = Math.acos(D.back / r), th = -a + 2 * a * i / N; pos.push(r * Math.sin(th), y, r * Math.cos(th)); });
      for (let i = 0; i < N; i++) { const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setIndex(idx); tg.computeVertexNormals();
      const trayMat = skin.clone(); trayMat.side = THREE.DoubleSide; add(g, tg, trayMat);
      drum(D.drum + 0.0015, D.base - 0.004, D.base, steel);                // narrow step where the tray sits on the drum
    }
    drum(D.drum + 0.003, D.foot, D.foot + 0.006, steel);
    // bottom plate (seen from below, as in the photo): light steel D-plate with vent slits, screws, a black grommet and a white plug
    {
      const yb = D.foot - 0.0008, a = Math.acos(D.back / D.drum), sh = new THREE.Shape();
      for (let i = 0; i <= 96; i++) { const th = -a + 2 * a * i / 96; sh[i ? 'lineTo' : 'moveTo'](D.drum * Math.sin(th), D.drum * Math.cos(th)); }
      sh.closePath();
      const pg = new THREE.ShapeGeometry(sh, 4); pg.rotateX(Math.PI / 2);                 // shape (x, z) -> world, facing down
      const plateMat = new THREE.MeshStandardMaterial({ color: 0xc8cacd, metalness: 0.4, roughness: 0.4, emissive: 0x8a8c90, side: THREE.DoubleSide });   /* lifted: the lights shine from above */
      add(g, pg, plateMat, 0, yb, 0);
      const hole = new THREE.MeshBasicMaterial({ color: 0x151517 }), y2 = yb - 0.0006, screwMat2 = new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: 0.7, roughness: 0.3, emissive: 0x404245 });
      const slit = (x, z, len, w, ang = 0) => { const sg = new THREE.PlaneGeometry(len, w); sg.rotateX(Math.PI / 2); sg.rotateY(ang);
        add(g, sg, hole, x, y2, z); return sg; };
      slit(0, 0.141, 0.095, 0.0055); slit(0, 0.130, 0.095, 0.0055);                      // two long slits at the front
      [-1, 1].forEach(sd => {
        // two curved slits each side, following the plate edge (radii and angles measured on the bottom photo), round ends
        [0.150, 0.133].forEach(rc => {
          const w = 0.0058, t0 = 0.77, t1 = 1.25, pts = [], P = (r, t) => [sd * r * Math.sin(t), r * Math.cos(t)];
          for (let i = 0; i <= 24; i++) pts.push(P(rc + w / 2, t0 + (t1 - t0) * i / 24));
          for (let i = 1; i < 12; i++) { const c = P(rc, t1), a = Math.PI * i / 12, e = [Math.sin(t1), Math.cos(t1)];   // end cap
            const n = [sd * e[0], e[1]], tg = [sd * Math.cos(t1), -Math.sin(t1)];
            pts.push([c[0] + w / 2 * (n[0] * Math.cos(a) + tg[0] * Math.sin(a)), c[1] + w / 2 * (n[1] * Math.cos(a) + tg[1] * Math.sin(a))]); }
          for (let i = 24; i >= 0; i--) pts.push(P(rc - w / 2, t0 + (t1 - t0) * i / 24));
          for (let i = 1; i < 12; i++) { const c = P(rc, t0), a = Math.PI * i / 12, e = [Math.sin(t0), Math.cos(t0)];   // start cap
            const n = [sd * e[0], e[1]], tg = [sd * Math.cos(t0), -Math.sin(t0)];
            pts.push([c[0] - w / 2 * (n[0] * Math.cos(a) + tg[0] * Math.sin(a)), c[1] - w / 2 * (n[1] * Math.cos(a) + tg[1] * Math.sin(a))]); }
          const cg = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)))); cg.rotateX(Math.PI / 2);
          const mm = new THREE.MeshBasicMaterial({ color: 0x151517, side: THREE.DoubleSide }); add(g, cg, mm, 0, y2, 0);
        });
        const bx = sd * 0.059; slit(bx, 0.019, 0.046, 0.0055); slit(bx, 0.008, 0.046, 0.0055);   // short slit pairs at the back
        [[sd * 0.066, 0.121], [sd * 0.118, 0.039]].forEach(([sx, sz]) => add(g, new THREE.CircleGeometry(0.003, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: 0.7, roughness: 0.3 }), sx, y2, sz));   // screws
      });
      add(g, new THREE.CircleGeometry(0.003, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: 0.7, roughness: 0.3 }), 0, y2, 0.162);
      add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.004, 28), black, -0.105, yb - 0.002, 0.008);                       // black grommet
      add(g, new THREE.CylinderGeometry(0.011, 0.011, 0.003, 28), new THREE.MeshStandardMaterial({ color: 0xeeeeee, roughness: 0.5 }), 0.103, yb - 0.0015, 0.008);   // white plug
      add(g, new THREE.BoxGeometry(2 * D.fx + 0.002, 0.002, D.back - D.BZ - 0.002), plateMat, 0, D.foot - 0.002, (D.back + D.BZ) / 2);   // cover under the back channel, full width
      // back corner bracket blocks holding the back feet (light square boxes, flush with the sides)
      [-1, 1].forEach(sd => {
        add(g, new THREE.BoxGeometry(0.031, 0.030, 0.047), plateMat, sd * (D.fx + 0.001 - 0.0155), 0.024 + 0.015, D.back + 0.0225);
        add(g, new THREE.CircleGeometry(0.002, 12).rotateX(Math.PI / 2), screwMat2, sd * (D.fx - 0.004), 0.0235, D.back + 0.042);
      });
      // front foot tab: a small steel strap from the plate edge out to the front foot, with a screw
      { const z0 = D.drum - 0.012, z1 = D.R + 0.008;
        add(g, new THREE.BoxGeometry(0.026, 0.003, z1 - z0), plateMat, 0, D.foot - 0.0025, (z0 + z1) / 2);
        add(g, new THREE.CircleGeometry(0.0028, 16).rotateX(Math.PI / 2), screwMat2, 0, D.foot - 0.0045, D.drum - 0.004); }
    }

    // wire rings
    const loop = new THREE.CurvePath(), pts = [];
    for (let i = 0; i <= 80; i++) pts.push(at(-A + 2 * A * i / 80, D.R, 0));
    for (let i = 0; i < pts.length - 1; i++) loop.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
      const ringGeo = new THREE.TubeGeometry(loop, 170, D.wire, 6, false);
    for (let i = 0; i < D.rings; i++) add(g, ringGeo, steel, 0, D.ring0 + (D.ring1 - D.ring0) * i / (D.rings - 1), 0);

    // three posts on feet: one front, two at the back corners
    const post = (x, z, ry, top, w, t) => {
      add(g, new THREE.BoxGeometry(w, top - 0.022, t), steel, x, 0.022 + (top - 0.022) / 2, z).rotation.y = ry;
      add(g, new THREE.CylinderGeometry(0.011, 0.013, 0.024, 20), black, x, 0.012, z);
    };
    add(g, new THREE.CylinderGeometry(0.011, 0.013, 0.024, 20), black, 0, 0.012, D.R + 0.002);   // front bar foot (the bar itself is built with the SAWO cut-out below)
    // side flanges: the back sheet folds forward on both sides, standing just outside the cage, floor to below the top lip
  [-1, 1].forEach(s => {
    const fd = D.back - D.BZ + 0.002;
    add(g, new THREE.BoxGeometry(0.002, D.flangeTop - 0.022, fd), steel, s * D.fx, 0.022 + (D.flangeTop - 0.022) / 2, D.BZ + fd / 2);
    add(g, new THREE.CylinderGeometry(0.011, 0.013, 0.024, 20), black, s * (D.fx + 0.001 - 0.0155), 0.012, D.back + 0.0225);   // back feet: in the corner bracket blocks, just in front of the wall channel (bottom photo)
  });

    // back: one plain stainless sheet from under the base up to the curved deflector on top
    const BZ = D.BZ, dw = 2 * D.fx + 0.002;
    const sheen = canvasTex(512, 4, (c, w, h) => {             // soft light and dark bands: a flat polished sheet, no pattern
      const gr = c.createLinearGradient(0, 0, w, 0);
      [[0, '#a9adb4'], [0.18, '#f6f8fb'], [0.30, '#ffffff'], [0.48, '#9a9ea6'], [0.66, '#c9cdd3'], [0.80, '#ffffff'], [1, '#999da5']].forEach(([o, col]) => gr.addColorStop(o, col));
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
    });
    const sheet = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: sheen, metalness: 1, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.15 });
    // the back channel ends flat at flangeTop (sheet + flanges + a top cap)
    // back sheet: matte light steel on the wall side (as in the back photo), polished on the stone side
    const backMat = new THREE.MeshStandardMaterial({ color: 0xd3d5d8, metalness: 0.35, roughness: 0.42, emissive: 0x7a7c80 });   /* lifted: the lights are in front */
    add(g, new THREE.BoxGeometry(dw, D.flangeTop - D.foot, 0.0016), [sheet, sheet, sheet, sheet, sheet, backMat], 0, (D.flangeTop + D.foot) / 2, BZ + 0.0008);
    {
      const hole = new THREE.MeshBasicMaterial({ color: 0x1b1b1d }), screwMat = new THREE.MeshStandardMaterial({ color: 0xa7a9ad, metalness: 0.6, roughness: 0.35, emissive: 0x55575a });
      const back = (geo, mat, x, y, z) => { geo.rotateY(Math.PI); return add(g, geo, mat, x, y, z); };          // flat things facing the wall (-Z)
      const screw = (x, y, z) => add(g, new THREE.CylinderGeometry(0.0032, 0.0032, 0.0016, 16), screwMat, x, y, z).rotation.x = Math.PI / 2;
      const ex = D.fx + 0.001, rw = 0.030, rz = BZ - 0.0015;                                                    // side rails framing the panel
      [-1, 1].forEach(sd => {
        add(g, new THREE.BoxGeometry(rw, D.flangeTop - D.foot, 0.003), backMat, sd * (ex - rw / 2), (D.flangeTop + D.foot) / 2, rz);
        add(g, new THREE.BoxGeometry(0.0012, D.flangeTop - D.foot, 0.0008), hole, sd * (ex - rw), (D.flangeTop + D.foot) / 2, rz - 0.0012).material = new THREE.MeshStandardMaterial({ color: 0x8d9095 });   // rail edge line
        [0.085, 0.62, 1.255].forEach(y => screw(sd * (ex - rw / 2), y, rz - 0.002));                            // screws on the rails
        [0.2, 1.23].forEach(y => screw(sd * (ex - rw - 0.05), y, BZ - 0.0008));                                 // screws on the panel
      });
      // two wall brackets: a band across the panel with square end tabs over the rails (sticking out a little), keyhole slots
      [1.08, 0.33].forEach(hc => {
        const bh = 0.072, bz = BZ - 0.0035;
        add(g, new THREE.BoxGeometry(2 * (ex - rw), bh, 0.002), backMat, 0, hc, BZ - 0.001);
        [-1, 1].forEach(sd => {
          add(g, new THREE.BoxGeometry(0.044, bh + 0.006, 0.003), backMat, sd * (ex - 0.017), hc, bz);
          screw(sd * (ex - 0.017), hc, bz - 0.0018);
          const kx = sd * (ex - rw - 0.045);                                                                   // keyhole: round head + slot
          back(new THREE.CircleGeometry(0.0055, 24), hole, kx, hc + 0.006, BZ - 0.0021);
          back(new THREE.PlaneGeometry(0.0034, 0.014), hole, kx, hc - 0.003, BZ - 0.0021);
        });
      });
      back(new THREE.CircleGeometry(0.0055, 3), screwMat, 0, D.foot + 0.03, BZ - 0.0009).rotation.z = Math.PI / 2;   // small mark at the bottom
    }
    const capD = D.back - BZ + 0.002;
    add(g, new THREE.BoxGeometry(dw, 0.002, capD), steel, 0, D.flangeTop - 0.001, BZ + capD / 2);
    // vent slots along the top cap, behind the deflector: a row of dark upright rectangles
    const slot = new THREE.MeshStandardMaterial({ color: 0x232427, metalness: 0.3, roughness: 0.6 }), slotGeo = new THREE.BoxGeometry(0.0075, 0.0006, capD * 0.58);
    const nSlots = 25, span = dw - 0.03;
    for (let i = 0; i < nSlots; i++) add(g, slotGeo, slot, -span / 2 + span * (i + 0.5) / nSlots, D.flangeTop + 0.0002, BZ + capD * 0.45);
    // deflector: a thin sheet rising from the front (stone-side) edge of the channel, then curving forward over the stones
    const cl = [], dt = 0.0025, rise = D.H - D.flangeTop - dt / 2;   // outer top surface lands exactly on 1395 mm     // centreline (z, y) from the channel top up to the full height
    for (let i = 0; i <= 6; i++) cl.push([0, rise * 0.30 * i / 6]);
    // one smooth convex arch (cubic Bezier): leaves vertically, bends forward, levels off with a slight rise, no kink
    const P = [[0, rise * 0.30], [0, rise * 0.88], [0.035, rise * 0.985], [0.095, rise]];
    for (let i = 1; i <= 40; i++) { const t = i / 40, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      cl.push([0, 1].map(k => w.reduce((s, wi, j) => s + wi * P[j][k], 0))); }
    const side = sgn => cl.map(([z, y], i) => { const a = cl[Math.max(i - 1, 0)], b = cl[Math.min(i + 1, cl.length - 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy);
      return [z + sgn * dt / 2 * dy / l, y - sgn * dt / 2 * dz / l]; });
    const prof = new THREE.Shape(), o = side(-1), n = side(1).reverse();
    o.forEach(([z, y], i) => prof[i ? 'lineTo' : 'moveTo'](z, y)); n.forEach(([z, y]) => prof.lineTo(z, y)); prof.closePath();
    const defW = dw - 2 * 0.025 - 2 * 0.006;                  // inset 25 mm from the left and right edges of the original 385 mm back
    const dg = new THREE.ExtrudeGeometry(prof, { depth: defW, bevelEnabled: false });
    dg.rotateY(-Math.PI / 2); dg.translate(defW / 2, 0, 0);
    add(g, dg, steel, 0, D.flangeTop, D.back + dt / 2);

    // controls on the base drum
    const onDrum = (th, y, obj, out = 0) => { obj.position.copy(at(th, D.drum + out, y)); obj.rotation.y = th; g.add(obj); };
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
    // right control: a raised flat-fronted box on the drum, black dial on top, small hole below
    {
      const box = new THREE.Group(), bw = 0.075, bh = 0.125, by = D.foot + 0.006 + bh / 2;
      add(box, new THREE.BoxGeometry(bw, bh, 0.02), skin, 0, 0, -0.004);
      add(box, new THREE.BoxGeometry(bw - 0.004, 0.004, 0.006), steel, 0, -bh / 2 + 0.006, 0.006).rotation.x = -0.6;   // bent lip at the bottom edge
      const d = dial(0.019, false); d.position.set(0, 0.022, 0.006); box.add(d);
      add(box, new THREE.CylinderGeometry(0.023, 0.023, 0.004, 40), black, 0, 0.022, 0.008).rotation.x = Math.PI / 2;   // dark round base under the knob
      add(box, new THREE.CircleGeometry(0.0035, 24), new THREE.MeshBasicMaterial({ color: 0x0b0b0c }), 0, -0.018, 0.0062);
      onDrum(0.62, by, box);
    }
    const dot = new THREE.Group(); add(dot, new THREE.SphereGeometry(0.005, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf4f4f4 })); onDrum(-0.80, 0.078, dot, 0.002);

    // SAWO marks: on the drum (curved) and vertically on the front post
    const badge = new THREE.TextureLoader().load(LOGO);
    badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 8;
    const curved = (w, h, out, mat) => { const r = D.drum + out, a = w / r; add(g, new THREE.CylinderGeometry(r, r, h, 32, 1, true, -1.0 - a / 2, a), mat, 0, 0.181, 0); };
    curved(0.069, 0.045, 0.0006, steel);
    curved(0.064, 0.0408, 0.0012, new THREE.MeshBasicMaterial({ map: badge, toneMapped: false }));
    // front bar: rises a little above the top ring; SAWO is cut right through it (letters are holes, stones show through)
    {
      const ring2 = D.ring1 - (D.ring1 - D.ring0) / (D.rings - 1);   // the letter S starts at the 2nd ring from the top
      const pw = 0.017, pt = 0.007, pz = D.R + 0.002, top = D.ring1 + 0.02, th = 0.068, ty = ring2 - th / 2 + 0.0088;   // S top is 33 px down the 256 px tag
      const seg = (y0, y1) => add(g, new THREE.BoxGeometry(pw, y1 - y0, pt), steel, 0, (y0 + y1) / 2, pz);
      seg(0.022, ty - th / 2); seg(ty + th / 2, top);
      const cut = canvasTex(64, 256, c => {
        c.fillStyle = '#ffffff'; c.fillRect(0, 0, 64, 256);
        c.globalCompositeOperation = 'destination-out'; c.font = 'bold 44px "Times New Roman", Georgia, serif'; c.textAlign = 'center';   // same font as the Phoenix NS name plate; cap top stays ~33 px down
        'SAWO'.split('').forEach((ch, i) => c.fillText(ch, 32, 62 + i * 54));
      });
      const cutBack = cut.clone(); cutBack.wrapS = THREE.RepeatWrapping; cutBack.repeat.x = -1; cutBack.offset.x = 1; cutBack.needsUpdate = true;   // mirrored so the holes line up front to back
      const face = map => { const m = steel.clone(); m.map = map; m.alphaTest = 0.5; return m; };
      // raised rectangular plate carrying the letters: square corners, a little wider and thicker than the bar, so its edges stand out
      const plW = pw + 0.0024, plT = pt + 0.003;
      add(g, new THREE.BoxGeometry(plW, th, plT), [steel, steel, steel, steel, face(cut), face(cutBack)], 0, ty, pz + 0.0015);
    }

    // heating elements (seen with the stones off, as in the line drawing)
    const tube = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 0.9, roughness: 0.35 });
    [-0.07, 0, 0.07].forEach(x => {
      const u = new THREE.CatmullRomCurve3([[x - 0.018, D.base], [x - 0.018, 1.12], [x - 0.012, 1.15], [x, 1.162], [x + 0.012, 1.15], [x + 0.018, 1.12], [x + 0.018, D.base]].map(([px, py]) => new THREE.Vector3(px, py, 0.045)), false, 'catmullrom', 0.1);
      add(inner, new THREE.TubeGeometry(u, 160, 0.0055, 10, false), tube);
    });
    [0.40, 0.76, 1.08].forEach(y => add(inner, new THREE.BoxGeometry(0.20, 0.008, 0.02), tube, 0, y, 0.045));

    // stones: dark rounded pebbles, packed in layers inside the rings
    // stones: smooth round river pebbles like assets/images/stones/sauna_stones_round.webp: mid grey, matte, fine dark/light speckle
    const speck = canvasTex(1024, 512, (c, w, h) => {
      const r = rng(3); c.fillStyle = '#8b8c90'; c.fillRect(0, 0, w, h);
      [['#6a6b70', 26000, 0.9], ['#56575c', 9000, 0.8], ['#a4a5aa', 14000, 0.8], ['#bfc0c4', 2500, 0.6], ['#46474b', 2200, 1.3]].forEach(([col, n, sz]) => {
        c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * h, 0.35 + r() * sz, 0, 7); c.fill(); } });
    });
    speck.wrapS = speck.wrapT = THREE.RepeatWrapping;
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e3e6, map: speck, bumpMap: speck, bumpScale: 0.35, roughness: 0.86, metalness: 0, envMapIntensity: 0.45, flatShading: split });
    // ---- rounded stones: custom geometry + procedural surface (no image textures) ----
    // Geometry: a soft superellipsoid (boxy-round, flatter top and bottom like a water-worn pebble) with a family outline
    // (egg / rounded triangle / rounded box / disc / bean), low lumps only, smooth normals. Unit size: horizontal radius 1.
    const FAMILIES = [
      { k: 0, a: 0.00, n: 2.3, ny: 2.6, egg: 0.13 },   // egg / oval
      { k: 3, a: 0.075, n: 2.4, ny: 2.8, egg: 0.05 },  // rounded triangle
      { k: 4, a: 0.05, n: 2.7, ny: 2.9, egg: 0.04 },   // rounded box
      { k: 0, a: 0.00, n: 2.2, ny: 2.9, egg: 0.06 },   // flat disc
      { k: 2, a: 0.07, n: 2.4, ny: 2.7, egg: 0.10 },   // bean / long oval
    ];
    const smoothNormals = geo => {                        // average every face sharing a point (non-indexed icosahedron)
      const p = geo.attributes.position, sum = new Map(), key = i => `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`;
      const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
      for (let i = 0; i < p.count; i += 3) { A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1); C.fromBufferAttribute(p, i + 2);
        const n = new THREE.Vector3().subVectors(C, B).cross(A.sub(B));
        for (let j = 0; j < 3; j++) { const k = key(i + j); sum.set(k, (sum.get(k) || new THREE.Vector3()).add(n)); } }
      const out = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) sum.get(key(i)).clone().normalize().toArray(out, i * 3);
      geo.setAttribute('normal', new THREE.BufferAttribute(out, 3)); geo.computeBoundingBox(); geo.computeBoundingSphere(); return geo;
    };
    const pebbleGeo = seed => {
      const r = rng(seed * 131 + 9), F = FAMILIES[seed % FAMILIES.length], geo = new THREE.IcosahedronGeometry(1, 4), p = geo.attributes.position, v = new THREE.Vector3();
      const n = F.n + (r() - .5) * 0.3, ny = F.ny + (r() - .5) * 0.4, ph = r() * 7, ephi = r() * 7, egg = F.egg * (0.7 + r() * 0.6), a = F.a * (0.8 + r() * 0.4);
      const lumps = [[1.2, 0.045], [2.1, 0.022]].map(([f, amp]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, amp]);
      const tilt = (r() - .5) * 0.25;                                // slightly wedge-shaped
      let maxH = 0;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize();
        const ax = Math.abs(v.x), ay = Math.abs(v.y), az = Math.abs(v.z), e = (n + ny) / 2;
        let rad = Math.pow(Math.pow(ax, n) + Math.pow(az, n) + Math.pow(ay, ny), -1 / e);   // superellipsoid: round but with soft flats
        const phi = Math.atan2(v.z, v.x);
        rad *= 1 + a * Math.cos(F.k * phi + ph) * (1 - ay * ay) + egg * Math.cos(phi - ephi) * (1 - ay);   // outline family + egg
        rad *= 1 + lumps.reduce((s2, [w, q, amp]) => s2 + amp * Math.sin(v.dot(w) + q), 0);
        v.multiplyScalar(rad); v.y += tilt * v.x * 0.3;
        p.setXYZ(i, v.x, v.y, v.z); maxH = Math.max(maxH, Math.hypot(v.x, v.z));
      }
      geo.scale(1 / maxH, 1 / maxH, 1 / maxH);
      return smoothNormals(geo);
    };
    // Surface: procedural in the shader from each stone's own 3D surface point (no UVs, no seams, every stone different):
    // fine dark grains + light flecks (diabase / olivine speckle), faint mottling, pits on some coarser stones, matching micro-bump.
    const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x5e646b,   /* app only: cooler + darker than the page's 0x7a7b7d, so under the sauna's warm light they read the same neutral grey as on the render page (measured 2026-12-10) */ roughness: 0.95, metalness: 0, envMapIntensity: 0.2 });
    pebbleMat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vStP;\nvarying vec3 vStSeed;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStP = position;\n#ifdef USE_INSTANCING\nvStSeed = instanceMatrix[3].xyz * 41.0;\n#else\nvStSeed = vec3(0.0);\n#endif');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vStP;
varying vec3 vStSeed;
float stH = 0.0;
float stHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float stNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(stHash(i), stHash(i + vec3(1,0,0)), f.x), mix(stHash(i + vec3(0,1,0)), stHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(stHash(i + vec3(0,0,1)), stHash(i + vec3(1,0,1)), f.x), mix(stHash(i + vec3(0,1,1)), stHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
vec3 stBump(vec3 pos, vec3 nrm, float h) {
  vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, nrm), r2 = cross(nrm, sx);
  float det = dot(sx, r1); vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * nrm - grad);
}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 so = fract(vStSeed * 0.137) * 100.0, p = vStP;
  float coarse = stHash(floor(so) + 3.1);                                   // per stone: how pitted / coarse it is
  float mott = stNoise(p * 2.2 + so) - 0.5;                                 // faint broad mottling (stone stays one tone)
  float g1 = stNoise(p * 52.0 + so), g2 = stNoise(p * 96.0 + so * 1.7), g3 = stNoise(p * 170.0 + so * 2.3);
  float dark = smoothstep(0.58, 0.68, g1) * (0.75 + 0.5 * coarse);          // dark grains, well under 1 mm
  float lite = smoothstep(0.64, 0.74, g2);                                  // light flecks ~0.5 mm
  float fine = g3 - 0.5;                                                    // salt-and-pepper grain
  float pit = coarse > 0.7 ? smoothstep(0.74, 0.82, stNoise(p * 16.0 + so * 3.1)) : 0.0;
  diffuseColor.rgb *= 1.0 + mott * 0.07 - dark * 0.30 + lite * 0.20 + fine * 0.14 - pit * 0.30;
  stH = -dark * 0.6 + lite * 0.3 + fine * 0.5 - pit * 1.6;
}`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = stBump(-vViewPosition, normal, stH * 0.00012);');
    };
    const shapes = split
      ? [1, 2, 3, 4, 5, 6].map(seed => {                                    // split stones: unchanged (broken faces, rough)
          const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, 5), p = geo.attributes.position, v = new THREE.Vector3();
          const waves = [[1.3, 0.12], [2.2, 0.05]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a]);
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); v.multiplyScalar(1 + waves.reduce((s2, [w, ph, a]) => s2 + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z); }
          for (let k = 0; k < 7; k++) {
            const n = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), d = 0.6 + r() * 0.25;
            for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const o = v.dot(n) - d; if (o > 0) { v.addScaledVector(n, -o * 0.9); p.setXYZ(i, v.x, v.y, v.z); } }
          }
          return roughStone(geo, seed);
        })
      : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(pebbleGeo);                     // 10 pebble shapes, 2 of each family
    const r = rng(41), lists = shapes.map(() => []), dummy = new THREE.Object3D();
    const place = (x, y, z, s) => {
      const sx = s * (1.0 + r() * 0.28), sy = sx * (0.58 + r() * 0.12), sz = s * (0.84 + r() * 0.2);   // pebbles 58-70 % as thick as long, as in the reference photo
      const ext = Math.max(sx, sz) * 1.08;                    // nothing pokes out through the rings or the back plate
      const rad = Math.hypot(x, z), max = D.R - 0.003 - ext; if (rad > max) { x *= max / rad; z *= max / rad; }
      z = Math.max(z, D.BZ + 0.009 + ext); if (z < D.back) x = Math.max(-D.fx + 0.008 + ext, Math.min(D.fx - 0.008 - ext, x));
      // near the top: nothing behind or through the deflector, nothing on the back cap
      const up = Math.max(sy * 1.15, sx * 0.8);
      if (y + up > D.flangeTop - 0.005) z = Math.max(z, D.back + 0.006 + ext);
      if (z - ext < D.back + 0.105) y = Math.min(y, D.flangeTop + 0.03 - up);
      // bottom layer sits inside the tray: above its floor and inside its wall, never poking through or under it
      y = Math.max(y, D.base + 0.004 + up * 0.8);
      if (y - up < D.ring0 - 0.011) { const rr = Math.hypot(x, z), mx = D.R - 0.017 - ext; if (rr > mx) { x *= mx / rr; z *= mx / rr; } }
      dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz);
      dummy.rotation.set((r() - .5) * 1.5, Math.atan2(x, z) + (r() - .5) * 2.2, (r() - .5) * 1.5); dummy.updateMatrix();
      lists[Math.floor(r() * lists.length)].push(dummy.matrix.clone());
    };
    for (let layer = 0, y = D.base + 0.03; y < 1.335; layer++, y += 0.034) {
      [[0.156, 15], [0.103, 10], [0.048, 6]].forEach(([rad, n], k) => {
        for (let i = 0; i < n; i++) {
          const th = (i + (layer % 2) * 0.5 + k * 0.3 + (r() - .5) * 0.4) / n * Math.PI * 2;
          if (rad * Math.cos(th) < D.BZ + 0.015) continue;
          place(rad * Math.sin(th), y + (r() - .5) * 0.040, rad * Math.cos(th), 0.026 + r() * 0.016);   // biggest ~1.6x the smallest
        }
      });
    }
    lists.forEach((list, i) => { const m = new THREE.InstancedMesh(shapes[i], split ? roughStoneMaterial(stoneMat.clone()) : pebbleMat, list.length); list.forEach((mx, j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar([0.62, 0.9, 1.2, 1.55][Math.floor(r() * 4)] * (0.95 + r() * 0.1))); /* 4 neutral greys: charcoal / dark-mid / mid / light, one even tone per stone */ }); m.castShadow = m.receiveShadow = true; stones.add(m); });

    g.add(inner, stones);
    stones.name = 'stones';   // find with getObjectByName('stones'); not in userData: clone() copies userData through JSON (slow, texture warnings)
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
    const key = 'rounded';   // always the render page's pebbles (user 2026-12-10: "use our stones from concepts/tower-wall-nb-render.html"), even when the app's stone style is Split
    if (!cache[key]) {
      const model = buildTower(key === 'split');
      model.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => { if (m.isMeshStandardMaterial) m.envMap = env; }); });   // also multi-material meshes (SAWO plate, back sheet)
      model.position.z = -0.12 - D.BZ;                          // back face at local z = -0.12 (build-sauna.js puts it on the wall)
      cache[key] = new THREE.Group(); cache[key].add(model);
    }
    return cache[key].clone(true);
  };
})();
