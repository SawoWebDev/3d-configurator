/* js/modules/heater-aries-corner-nb.js
 * MODULE: Aries Corner NB - corner heater with built-in control (timer + thermostat knobs), stainless or black.
 * GENERATED from the preview page's source (Temporary Files/aries-corner-nb/page.template.html, `python build-module.py`):
 * edit the template and rebuild, so app and preview stay the same model (concepts/aries-corner-nb-render.html).
 * Front: quarter circle (radius 314 mm) with the brick-pattern grille; back (user's side + back view photos, 2026-12-09): square
 * casing corner, sloped top cap, a wall plate with rails + handle on each back wall, 2 rows of holes, base with cut corner,
 * connection box and cable gland. Sizes measured on the user's drawings / photos, NOT confirmed by SAWO (TODO ask the user).
 * Local frame: the ROOM CORNER is the origin, +Z points out of the corner along the diagonal (the knobs face that way),
 * the walls run at +-45 degrees from +Z; casing 41 mm off each wall (bracket gap). Group stands on y = 0; stones = child 'stones'.
 * buildAriesCornerNBHeater(finish 'steel' | 'black'): built once per finish, then cloned. Needs the globals THREE, renderer.
 * Plain script (not an ES module): shares globals with the other js/ files.
 */
'use strict';


const buildAriesCornerNBHeater = (() => {
  const BADGE = 'assets/heaters/shared/badge.png', WORD = 'assets/heaters/shared/word.png';
  const DIM = {
  wall: 0.314,      // casing radius = length along each wall (top view drawing: 267 px; 1 px = 1.175 mm, room corner to arc 355 mm)
  cut: 0.130,       // ridge of the top cap / cut corner of the base, along each wall from the casing corner (top view drawing: 99 px = 116 mm; back view photo: 130-140 mm, 130 used)
  flat: 0,          // the arc meets the back panels square (drawing)
  gap: 0.041,       // casing corner to each room wall: mounting brackets sit in this gap (drawing: 35 px)
  H: 1.000,         // top rim
  shoulder: 0.060,  // the wall tops run flat for the last bit at the front end, then round up into the slope to the ridge (photo: flat tick at each front end)
  rise: 0.066,      // back panels higher at the cut corner than at the front (side drawing, fitted on the photo)
  feet: 0.024, base: [0.024, 0.222], ledge: [0.222, 0.238], band: 0.035,
  row: 0.0586, hole: 0.0454, bar: 0.0115, cornerR: 0.009, edge: 0.010,
  // back (user's side + back view photos, 2026-12-09): wall plate on each back wall, 2 rows of holes below it
  plate: [0.430, 0.990], plateLen: 0.300, backRows: [[0.334, 0.383], [0.273, 0.322]],
};

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  function imageTex(url) { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  // ---------- footprint (x, z), front = +z, centred on the origin
  const S = Math.SQRT1_2;
  function footprint() {
    const { wall, cut, flat } = DIM, sag = wall * (1 - S);   // front = true quarter circle round the casing corner
    const d0 = (wall * S + flat * S + sag) / 2;               // room corner sits d0 behind the middle
    const C = [0, -d0], dl = [-S, S], dr = [S, S];
    const P = (o, d, k) => [o[0] + d[0] * k, o[1] + d[1] * k];
    const A = P(C, dl, wall), B = P(C, dr, wall);
    const FL = P(A, dr, flat), FR = P(B, dl, flat);
    const back = [FR, B, C, A, FL];                              // casing: the two back walls meet in a square corner (back view photo)
    const backCut = [FR, B, P(C, dr, cut), P(C, dl, cut), A, FL];  // base: back corner cut off (back view photo)
    // the curved front from FL to FR
    const half = (FR[0] - FL[0]) / 2, R = (half * half + sag * sag) / (2 * sag);
    const ctr = [0, FL[1] + sag - R], a0 = Math.asin(half / R);
    return { back, backCut, R, ctr, a0, len: 2 * a0 * R, FL, FR, d0 };
  }
  let FP = footprint();
  // point on the front curve at arc length u (0 = left end), with offset w inwards
  function arcAt(u, w = 0) {
    const a = -FP.a0 + u / FP.R, r = FP.R - w;
    return { x: FP.ctr[0] + r * Math.sin(a), z: FP.ctr[1] + r * Math.cos(a), nx: Math.sin(a), nz: Math.cos(a), a };
  }
  // whole outline as a dense closed polyline (for the base, the ledge, point-in-shape)
  function outline(inset = 0, cut = false) {
    const raw = [];
    for (let i = 0; i <= 64; i++) { const p = arcAt(FP.len * i / 64, 0); raw.push([p.x, p.z]); }       // front curve, left to right
    FP[cut ? 'backCut' : 'back'].slice(1, -1).forEach(p => raw.push(p));                             // then round the back
    const pts = raw.filter((p, i) => i === 0 || Math.hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]) > 1e-6);
    if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 1e-6) pts.pop();
    if (!inset) return pts;
    const n = pts.length, out = [], nrm = (a, b) => { const t = norm([b[0] - a[0], b[1] - a[1]]); return [-t[1], t[0]]; };   // outward normal
    for (let i = 0; i < n; i++) {                                                                  // every corner moved in along its mitre
      const p = pts[i], n1 = nrm(pts[(i + n - 1) % n], p), n2 = nrm(p, pts[(i + 1) % n]), m = norm([n1[0] + n2[0], n1[1] + n2[1]]);
      const k = inset / Math.max(0.3, m[0] * n1[0] + m[1] * n1[1]);
      out.push([p[0] - m[0] * k, p[1] - m[1] * k]);
    }
    return out;
  }
  function norm(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }
  function rrPath(x, y, w, h, r) {   // rounded rectangle (hole in a Shape)
    const p = new THREE.Path(); p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); p.lineTo(x + w, y + h - r);
    p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); p.lineTo(x, y + r);
    p.absarc(x + r, y + r, r, Math.PI, 1.5 * Math.PI); return p;
  }
  function inside(pts, x, z) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, zi] = pts[i], [xj, zj] = pts[j];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  }

  // ---------- sheet along a polyline (x,z) between two heights, with thickness (inwards = left of travel when CCW)
  function stripGeo(path, y0, top, T, closed = false) {
    const Y = typeof top === 'function' ? top : () => top;   // top height may vary along the path
    const pos = [], nor = [];
    const push = (p, n) => { pos.push(p[0], p[1], p[2]); nor.push(n[0], n[1], n[2]); };
    const quad = (a, b, c, d, n) => { [a, b, c, a, c, d].forEach(p => push(p, n)); };
    const segs = closed ? path.length : path.length - 1;
    for (let i = 0; i < segs; i++) {
      const p = path[i], q = path[(i + 1) % path.length];
      const t = norm([q[0] - p[0], q[1] - p[1]]), n = [-t[1], t[0]];          // outward normal (walk: front curve left->right, then round the back)
      const pi = [p[0] - n[0] * T, p[1] - n[1] * T], qi = [q[0] - n[0] * T, q[1] - n[1] * T], yp = Y(p), yq = Y(q);
      quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], yq, q[1]], [p[0], yp, p[1]], [n[0], 0, n[1]]);
      quad([qi[0], y0, qi[1]], [pi[0], y0, pi[1]], [pi[0], yp, pi[1]], [qi[0], yq, qi[1]], [-n[0], 0, -n[1]]);
      quad([p[0], yp, p[1]], [q[0], yq, q[1]], [qi[0], yq, qi[1]], [pi[0], yp, pi[1]], [0, 1, 0]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  }

  // ---------- the grille: flat sheet with rounded holes in a brick pattern, bent onto the front curve
  function grilleMask() {
    // white = steel, black = hole. 1 px = 0.25 mm
    const { H, ledge, band, row, hole, bar, cornerR, edge } = DIM, L = FP.len, y0 = ledge[1], PX = 4000;
    const W = Math.round(L * PX), Hh = Math.round((H - y0) * PX);
    return canvasTex(W, Hh, (c) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#000';
      const rect = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x * PX, (H - y - h) * PX, w * PX, h * PX, r * PX); c.fill(); };
      // brick pattern traced from the front photo (unwrapped onto the curve): 12 rows, the same 3 rows repeating, [start, end] in mm from the left end.
      // The two end holes of each row run into the casing's ends, so they're clipped to the edge margin.
      const PAT = [
        [[10, 58], [70.5, 106], [117.5, 182], [193, 286.5], [297.5, 329.5], [341, 410], [422, 482]],
        [[10, 39], [52, 155.5], [166.5, 198], [209, 271], [282, 379.5], [392, 429], [441, 482]],
        [[8, 18], [32, 105], [117, 214], [224.5, 255.5], [266, 329.5], [341, 449], [462, 482]],
      ];
      const top = H - band;
      for (let k = 0; k < 12; k++) {
        const hy = top - k * row - hole;
        PAT[k % 3].forEach(([a, b]) => rect(a / 1000, hy, (b - a) / 1000, hole, Math.min(cornerR, (b - a) / 3000)));
      }
    });
  }
  function grilleGeo(w) {
    // bent sheet over the front curve, uv 0..1 along and up
    const { H, ledge } = DIM, y0 = ledge[1], N = 160, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const q = arcAt(FP.len * i / N, w);
      pos.push(q.x, y0, q.z, q.x, H, q.z); uv.push(i / N, 0, i / N, 1);
      if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // ---------- knob with its dial plate (timer = numbered ring, thermostat = red dots)
  function knob(thermo, M) {
    const d = new THREE.Group();
    const add = (geo, mat, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; m.castShadow = true; d.add(m); return m; };
    const face = canvasTex(256, 256, c => {
      c.fillStyle = '#1a1a1c'; c.beginPath(); c.arc(128, 128, 127, 0, 7); c.fill();
      c.strokeStyle = '#46474c'; c.lineWidth = 5; c.beginPath(); c.arc(128, 128, 121, 0, 7); c.stroke();
      if (thermo) {
        c.fillStyle = '#d33a33';
        for (let i = 0; i < 7; i++) { const a = 0.4 + i * 0.36; c.beginPath(); c.arc(128 + 96 * Math.cos(a), 128 + 96 * Math.sin(a), 15 - i * 1.2, 0, 7); c.fill(); }
        c.fillStyle = '#c9cacd'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('°C', 168, 50);
      } else {
        c.fillStyle = '#d33a33'; c.font = 'bold 22px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
        ['0', '1', '2', '3', '4'].forEach((s, i) => { const a = -2.7 + i * 0.42; c.fillText(s, 128 + 97 * Math.cos(a), 128 + 97 * Math.sin(a)); });
        c.fillStyle = '#b8b9bd';
        ['2', '4', '6', '8', '10', '12'].forEach((s, i) => { const a = -0.55 + i * 0.5; c.fillText(s, 128 + 97 * Math.cos(a), 128 + 97 * Math.sin(a)); });
      }
    });
    const lie = m => { m.rotation.x = Math.PI / 2; return m; };
    lie(add(new THREE.CylinderGeometry(0.030, 0.031, 0.008, 48), M.knob, 0.003));
    add(new THREE.TorusGeometry(0.0295, 0.0017, 8, 48), M.ring, 0.007);
    add(new THREE.CircleGeometry(0.0285, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.45 }), 0.0072);
    lie(add(new THREE.CylinderGeometry(0.0165, 0.018, 0.012, 40), M.knob, 0.013));
    const grip = add(new THREE.CapsuleGeometry(0.0055, 0.025, 4, 12), M.knob, 0.021);
    grip.rotation.z = thermo ? 0.5 : -0.35;
    return d;
  }

  // ---------- stones: pebbles packed in layers inside the casing, heaped above the rim
  function stoneShapes() {
    return [1, 2, 3, 4, 5, 6].map(seed => {
      const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, 4), p = geo.attributes.position, v = new THREE.Vector3(), nor = geo.attributes.normal;
      const waves = [[1.6, 0.13], [2.7, 0.07], [4.5, 0.03]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a]);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize(); nor.setXYZ(i, v.x, v.y, v.z);
        v.multiplyScalar(1 + waves.reduce((s, [w, ph, a]) => s + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z);
      }
      return geo;
    });
  }
  function stones(mat) {
    const g = new THREE.Group(); g.name = 'stones';
    const shapes = stoneShapes(), lists = shapes.map(() => []), r = rng(41), dummy = new THREE.Object3D();
    const inner = outline(0.040), H = DIM.H;
    const place = (x, y, z, s, shade = 1, turn = null) => {
      dummy.position.set(x, y, z); dummy.scale.set(s * (1.02 + r() * 0.28), s * (0.62 + r() * 0.18), s * (0.82 + r() * 0.18));
      if (turn === null) dummy.rotation.set((r() - .5) * 0.7, r() * 7, (r() - .5) * 0.7);   // pebbles lie mostly flat
      else dummy.rotation.set((r() - .5) * 0.25, turn + (r() - .5) * 0.3, (r() - .5) * 0.5);   // long side along the grille
      dummy.updateMatrix();
      lists[Math.floor(r() * lists.length)].push([dummy.matrix.clone(), shade]);
    };
    const cx = 0, cz = 0, step = 0.046;
    for (let y = DIM.ledge[1] + 0.02, layer = 0; y < H - 0.05; y += 0.029, layer++) {
      const off = (layer % 2) * step / 2;
      for (let x = -0.35 + off; x < 0.35; x += step) for (let z = -0.3 + (layer % 3) * 0.013; z < 0.3; z += step * 0.92) {
        const jx = x + (r() - .5) * 0.018, jz = z + (r() - .5) * 0.018;
        if (inside(inner, jx, jz)) place(jx, y + (r() - .5) * 0.012, jz, 0.0265 * (0.85 + r() * 0.3));
      }
    }
    // top, as in the photo: tight stones right up to the walls; the surface follows the walls, level with the front rim
    // and rising toward the higher back corner, with a low dome in the middle
    const topIn = outline(0.034), zFront = FP.ctr[1] + FP.R, zBack = -FP.d0 + DIM.cut * S;   // zBack: the top cap's ridge
    const surface = (x, z) => {
      const t = Math.min(1, Math.max(0, (DIM.wall - DIM.shoulder - Math.hypot(x, z + FP.d0)) / (DIM.wall - DIM.shoulder - DIM.cut)));   // like the wall tops: 0 front .. 1 cut corner
      const d = Math.min(1, Math.hypot(x, z - 0.03) / 0.23);
      return H + 0.016 + 0.014 * (1 - d * d) + (DIM.rise - 0.03) * t;
    };
    for (let y0 = H - 0.045, layer = 0; y0 < H + DIM.rise + 0.02; y0 += 0.019, layer++) {
      const st = 0.046, sz = 0.0292;
      for (let x = -0.3 + (layer % 3) * st / 3; x < 0.3; x += st) for (let z = -0.3 + (layer % 2) * st / 2; z < 0.3; z += st * 0.88) {
        const jx = x + (r() - .5) * st * 0.45, jz = z + (r() - .5) * st * 0.45;
        if (!inside(topIn, jx, jz) || jz < zBack + 0.02) continue;                    // the cap covers the corner behind the ridge
        const top = surface(jx, jz);
        if (y0 > top - 0.012 || (y0 < top - 0.05 && y0 > H - 0.03)) continue;      // only the band just under the surface
        // near the grille: lie along it, so no stone pokes through the top band
        const fa = Math.atan2(jx - FP.ctr[0], jz - FP.ctr[1]), nearFront = FP.R - Math.hypot(jx - FP.ctr[0], jz - FP.ctr[1]) < 0.06 && Math.abs(fa) < FP.a0 + 0.05;
        place(jx, y0 + (r() - .5) * 0.008, jz, sz * (0.85 + r() * 0.3), 1, nearFront ? fa : null);
      }
    }
    // one neat row right behind the grille, so the holes show stones and not gaps
    for (let y = DIM.ledge[1] + 0.025, layer = 0; y < H - 0.005; y += 0.032, layer++) {
      for (let u = 0.062 + (layer % 2) * 0.026; u < FP.len - 0.062; u += 0.052) {
        const q = arcAt(u + (r() - .5) * 0.01, 0.031);
        place(q.x, y + (r() - .5) * 0.008, q.z, 0.0255 * (0.9 + r() * 0.2), 1, q.a);
      }
    }
    // and one row behind the holes low on each back wall
    [[-S, S, -S, -S], [S, S, S, -S]].forEach(([dx, dz, ox, oz]) => {
      for (let y = DIM.ledge[1] + 0.03, layer = 0; y < DIM.backRows[0][1] + 0.025; y += 0.03, layer++)
        for (let d = 0.035 + (layer % 2) * 0.024; d < DIM.wall - 0.03; d += 0.05) {
          const dd = d + (r() - .5) * 0.01;
          place(dx * dd - ox * 0.03, y + (r() - .5) * 0.008, -FP.d0 + dz * dd - oz * 0.03, 0.025 * (0.9 + r() * 0.2), 1, Math.atan2(-dz, dx));
        }
    });
    lists.forEach((list, i) => {
      const m = new THREE.InstancedMesh(shapes[i], mat, list.length);
      list.forEach(([mx, shade], j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar((0.70 + r() * 0.45) * shade)); });
      m.castShadow = m.receiveShadow = true; g.add(m);
    });
    return g;
  }

  let pano, env, speck, stoneMat, badgeTex, wordTex;
  function initShared() {
    if (env) return;
  // ---------- materials, environment
  pano = canvasTex(1024, 512, (c, w, h) => {
    const around = c.createLinearGradient(0, 0, w, 0);
    [[0, '#c4c7cc'], [0.10, '#5f6268'], [0.22, '#d5d8dd'], [0.34, '#b9bcc2'], [0.46, '#4f5258'], [0.56, '#f4f5f7'], [0.63, '#ffffff'], [0.70, '#80838a'],
     [0.755, '#c9ccd1'], [0.81, '#ffffff'], [0.86, '#e8eaed'], [0.93, '#5e6167'], [1, '#c4c7cc']].forEach(([o, col]) => around.addColorStop(o, col));
    c.fillStyle = around; c.fillRect(0, 0, w, h);
    const up = c.createLinearGradient(0, 0, 0, h);
    up.addColorStop(0, 'rgba(255,255,255,1)'); up.addColorStop(0.3, 'rgba(255,255,255,0)'); up.addColorStop(0.72, 'rgba(60,60,66,0)'); up.addColorStop(1, 'rgba(60,60,66,.8)');
    c.fillStyle = up; c.fillRect(0, 0, w, h);
  });
  pano.mapping = THREE.EquirectangularReflectionMapping;
  env = new THREE.PMREMGenerator(renderer).fromEquirectangular(pano).texture;
  speck = canvasTex(512, 256, (c, w, h) => {
    const r = rng(3); c.fillStyle = '#6f7074'; c.fillRect(0, 0, w, h);
    [['#55565a', 5000], ['#8b8c91', 4500], ['#b9bac0', 900], ['#3c3d41', 1500]].forEach(([col, n]) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * h, 0.5 + r() * 1.7, 0, 7); c.fill(); } });
  });
  stoneMat = new THREE.MeshStandardMaterial({ color: 0xc6c5c4, map: speck, bumpMap: speck, bumpScale: 1.4, roughness: 0.62, envMap: env, envMapIntensity: 0.4 });
  badgeTex = imageTex(BADGE), wordTex = imageTex(WORD);

  }

  function materials(black) {
    const M = black ? {
      case: new THREE.MeshStandardMaterial({ color: 0x222224, metalness: 0.45, roughness: 0.42, envMapIntensity: 0.8 }),
      base: new THREE.MeshStandardMaterial({ color: 0x1d1d1f, metalness: 0.45, roughness: 0.38, envMapIntensity: 0.85 }),
      inside: new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0.4, roughness: 0.5 }),
    } : {
      case: new THREE.MeshStandardMaterial({ color: 0xd4d3d1, metalness: 1, roughness: 0.22, envMapIntensity: 1.0 }),
      base: new THREE.MeshStandardMaterial({ color: 0xcfcecc, metalness: 1, roughness: 0.3, envMapIntensity: 0.9 }),
      inside: new THREE.MeshStandardMaterial({ color: 0xcfcfcf, metalness: 1, roughness: 0.25, envMapIntensity: 1.1 }),
    };
    M.knob = new THREE.MeshStandardMaterial({ color: 0x18181a, metalness: 0.4, roughness: 0.3 });
    M.ring = new THREE.MeshStandardMaterial({ color: 0x7a7b80, metalness: 0.9, roughness: 0.3 });
    M.foot = new THREE.MeshStandardMaterial({ color: 0x3a3b3f, metalness: 0.5, roughness: 0.45 });
    Object.values(M).forEach(m => { m.envMap = env; m.side = THREE.DoubleSide; });
    return M;
  }

  function buildHeater(black) {
    const g = new THREE.Group(), M = materials(black);
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const { H, base, ledge } = DIM, T = 0.0018;

    // grille on the curved front, plain sheet round the flats and the back
    const mask = grilleMask();
    [0, 0.0022].forEach((w, i) => {
      const mat = M.case.clone(); mat.alphaMap = mask; mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; if (i) mat.color.multiplyScalar(0.75);
      const m = add(grilleGeo(w), mat);
      m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: mask, alphaTest: 0.5 });
    });
    // ledge: a band round the whole outline where the casing sits on the base
    const out = outline(0), outClosed = out;
    add(stripGeo(outClosed, ledge[0], ledge[1], 0.003, true), M.case);
    // base: plain band, set in a little, back corner cut off (back view photo), with a floor plate at the ledge
    const ins = outline(0.016, true);
    add(stripGeo(ins, base[0], base[1] + 0.001, T, true), M.base);
    const floor = new THREE.Shape(out.map(([x, z]) => new THREE.Vector2(x, -z)));
    const plate = add(new THREE.ShapeGeometry(floor), M.inside, 0, ledge[0] + 0.001, 0); plate.rotation.x = -Math.PI / 2;

    // ---------- the back, from the user's side + back view photos. Built per back wall in a wall frame:
    // x = distance from the casing corner along the wall, y = height, z = outwards (toward the room wall)
    const { wall, cut, rise } = DIM;
    const wallFrame = i => { const d = i ? [S, S] : [-S, S], o = i ? [S, -S] : [-S, -S];
      return new THREE.Matrix4().makeBasis(new THREE.Vector3(d[0], 0, d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(o[0], 0, o[1])).setPosition(0, 0, -FP.d0); };
    const dark = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.8, side: THREE.DoubleSide });
    const hose = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.55, metalness: 0.1 });
    [0, 1].forEach(i => {
      const w = new THREE.Group(); w.name = 'back' + i;
      const lb = (x0, x1, y0, y1, z0, z1, mat = M.case) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.castShadow = m.receiveShadow = true; w.add(m); return m; };
      const disc = (x, y, z, r, alongX = false, mat = dark) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20), mat); m.position.set(x, y, z); if (alongX) m.rotation.y = Math.PI / 2; w.add(m); return m; };
      // back wall, casing corner to front end: gable top (corner at H, peak at the cap's ridge, front end at H); 2 rows of holes under the plate
      const sh = new THREE.Shape(); sh.moveTo(0, ledge[1]); sh.lineTo(wall, ledge[1]); sh.lineTo(wall, H);
      { const xa = wall - DIM.shoulder, dx = cut - xa, dy = rise, l = Math.hypot(dx, dy), f = 0.040;     // xa: where the straight slope would meet the rim height
        sh.lineTo(xa + f, H); sh.quadraticCurveTo(xa, H, xa + dx / l * f, dy / l * f + H); }
      sh.lineTo(cut, H + rise); sh.lineTo(0, H); sh.closePath();
      const r = rng(11 + i * 6), widths = [0.036, 0.044, 0.052, 0.060];
      DIM.backRows.forEach(([y0, y1], k) => {
        let x = 0.016 + (k ? 0.012 + r() * 0.024 : r() * 0.01);
        while (x < wall - 0.03) {
          let ww = widths[Math.floor(r() * widths.length)];
          if (x + ww > wall - 0.034) ww = wall - 0.016 - x;
          if (ww < 0.012) break;
          sh.holes.push(rrPath(x, y0, ww, y1 - y0, Math.min(0.0065, ww / 3))); x += ww + DIM.bar;
        }
      });
      const bw = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 6 }), M.case);
      bw.position.z = -T; bw.castShadow = bw.receiveShadow = true; w.add(bw);
      // rolled rail: flat strip with a rolled lower edge, open tube ends
      const rail = (x0, x1, y, z) => {
        const rr = 0.0115;
        lb(x0, x1, y, y + 0.026, z, z + 0.0025);
        const c = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, x1 - x0, 28, 1, true), M.case);
        c.rotation.z = Math.PI / 2; c.position.set((x0 + x1) / 2, y, z + rr); c.castShadow = true; w.add(c);
        [x0, x1].forEach(x => disc(x, y, z + rr, rr * 0.72, true, M.foot));
      };
      rail(0.018, wall - 0.03, 0.396, 0);                          // rail on the casing just under the plate
      // corner strip where the two walls meet, with screws
      lb(0, 0.013, ledge[1] + 0.01, H - 0.012, 0, 0.0022);
      [0.30, 0.52, 0.74, 0.93].forEach(y => disc(0.0068, y, 0.0024, 0.0017, false, M.foot));
      // wall plate: a tray with its edges turned toward the room wall, rail top and bottom, keyhole near the corner
      const [py0, py1] = DIM.plate, p = 0.006, pt = 0.0025, ret = 0.013, x0 = 0.014, x1 = DIM.plateLen, zf = p + pt;
      lb(x0, x1, py0, py1, p, zf);
      lb(x0, x1, py1 - pt, py1, p, p + ret); lb(x0, x1, py0, py0 + pt, p, p + ret);
      lb(x0, x0 + pt, py0, py1, p, p + ret); lb(x1 - pt, x1, py0, py1, p, p + ret);
      rail(x0 + 0.012, x1 - 0.008, 0.942, zf); rail(x0 + 0.012, x1 - 0.008, 0.480, zf);
      disc(x0 + 0.021, 0.906, zf + 0.0006, 0.0042); lb(x0 + 0.0195, x0 + 0.0225, 0.886, 0.906, zf, zf + 0.0008, dark); lb(x0 + 0.0195, x0 + 0.0265, 0.884, 0.888, zf, zf + 0.0008, dark);
      disc(x0 + 0.014, 0.450, zf + 0.0006, 0.0026, false, M.foot); disc(x1 - 0.014, 0.450, zf + 0.0006, 0.0026, false, M.foot);
      // lifting handle on top of the plate
      lb(0.095, 0.205, py1, py1 + 0.034, p + 0.0035, p + 0.0065);
      lb(0.095, 0.205, py1 + 0.031, py1 + 0.034, p, p + 0.0125);
      [0.095, 0.197].forEach(a => lb(a, a + 0.008, py1, py1 + 0.034, p, p + 0.0125));
      lb(0.112, 0.188, py1 + 0.021, py1 + 0.026, p + 0.0066, p + 0.0072, dark);
      // connection box on the base, back view: right-hand wall (seen from behind it is on the left)
      if (i === 1) {
        const bz0 = -0.016, bz = bz0 + 0.004;
        lb(0.142, 0.290, 0.045, 0.211, bz0, bz, M.base);
        [[0.149, 0.204], [0.283, 0.204], [0.149, 0.052], [0.283, 0.052]].forEach(([a, b]) => disc(a, b, bz + 0.0005, 0.0022, false, M.foot));
        disc(0.226, 0.116, bz + 0.0005, 0.0042);                                  // round hole
        lb(0.1715, 0.1785, 0.104, 0.128, bz, bz + 0.0006, dark);                   // slot
        lb(0.162, 0.256, 0.050, 0.088, bz, bz + 0.0012, M.base);                   // label plate
        const gl = new THREE.Group(); gl.position.set(0.262, 0.146, bz); gl.rotation.set(0.25, 0.55, 0); w.add(gl);
        [[0.0115, 0.007, 0, M.base, 6], [0.0082, 0.030, 0.007, hose, 20]].forEach(([rr, l, z0, mat, seg]) => {
          const m = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, l, seg), mat); m.rotation.x = Math.PI / 2; m.position.z = z0 + l / 2; m.castShadow = true; gl.add(m); });
        const end = new THREE.Mesh(new THREE.CircleGeometry(0.0035, 16), dark); end.position.z = 0.0371; gl.add(end);
      }
      w.applyMatrix4(wallFrame(i)); g.add(w);
    });
    // top cap: from the ridge (H + rise) down to the casing corner (H), covers the back corner of the stones
    {
      const C = [0, -FP.d0], y1 = H + rise, ra = [C[0] - S * cut, C[1] + S * cut], rb = [C[0] + S * cut, C[1] + S * cut];
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([C[0], H, C[1], ra[0], y1, ra[1], rb[0], y1, rb[1]], 3));
      geo.computeVertexNormals(); add(geo, M.case);
    }
    // element frame on the casing floor, as in the top view drawing: right-angle triangle, 4 round holes, slotted rim
    {
      const C = [0, -FP.d0], dl = [-S, S], dr = [S, S], k0 = 0.062, Lo = 0.200, e = 0.005, y = DIM.ledge[1] + 0.004;   // Lo: outer legs incl. the rim; e: rim width
      const slot = (x0, y0, x1, y1, w) => {                        // rounded slot between two points, width w
        const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, px = -uy * w / 2, py = ux * w / 2, p = new THREE.Path();
        p.moveTo(x0 + px, y0 + py); p.lineTo(x1 + px, y1 + py); p.absarc(x1, y1, w / 2, Math.atan2(py, px), Math.atan2(py, px) - Math.PI, true);
        p.lineTo(x0 - px, y0 - py); p.absarc(x0, y0, w / 2, Math.atan2(-py, -px), Math.atan2(-py, -px) - Math.PI, true); return p;
      };
      const tri = (i) => { const q = Lo - i * Math.SQRT2 - i, sh = new THREE.Shape(); sh.moveTo(i, i); sh.lineTo(q, i); sh.lineTo(i, q); sh.closePath(); return sh; };   // i = inset from the outer triangle
      const place = (geo, yy, mat) => {
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i);                 // a: along dl (screen right in the top view), b: along dr (screen up)
          p.setXYZ(i, C[0] + (k0 + a) * dl[0] + (k0 + b) * dr[0], yy, C[1] + (k0 + a) * dl[1] + (k0 + b) * dr[1]); }
        geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; st.add(m); return m;
      };
      const st = new THREE.Group(); st.name = 'frame'; g.add(st);
      const dark = new THREE.MeshStandardMaterial({ color: black ? 0x0e0e10 : 0x6d6e72, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide });
      const plate = new THREE.MeshStandardMaterial({ color: black ? 0x2a2a2d : 0xc9c9cb, metalness: 0.8, roughness: 0.38, side: THREE.DoubleSide, envMap: env });
      place(new THREE.ShapeGeometry(tri(0)), y - 0.0015, dark);   // rim under the plate
      const sh = tri(e);
      [[0.048, 0.106], [0.076, 0.077], [0.0515, 0.0515], [0.105, 0.049]].forEach(([a, b]) => { const h = new THREE.Path(); h.absarc(a, b, 0.0145, 0, Math.PI * 2, true); sh.holes.push(h); });
      [[0.015, 0.033, 0.015, 0.078], [0.015, 0.090, 0.015, 0.131], [0.015, 0.150, 0.015, 0.165],      // slots along the left leg
       [0.030, 0.015, 0.066, 0.015], [0.090, 0.015, 0.126, 0.015], [0.139, 0.015, 0.188, 0.015],      // along the bottom leg
       [0.087, 0.109, 0.109, 0.086], [0.123, 0.076, 0.158, 0.043]].forEach(([a0, b0, a1, b1]) => sh.holes.push(slot(a0, b0, a1, b1, 0.011)));
      [[0.044, 0.150], [0.054, 0.143], [0.066, 0.133]].forEach(([a, b]) => { const h = new THREE.Path(); h.absarc(a, b, 0.0048, 0, Math.PI * 2, true); sh.holes.push(h); });
      place(new THREE.ShapeGeometry(sh), y, plate);
    }
    // room walls for the corner top view
    {
      const walls = new THREE.Group(); walls.name = 'walls'; walls.visible = false; g.add(walls);
      const C = [0, -FP.d0], t = 0.0235, wm = new THREE.MeshBasicMaterial({ color: 0xaf8764 });
      [[[-S, S], [-S, -S]], [[S, S], [S, -S]]].forEach(([d, o]) => {
        const len = 0.563, m = new THREE.Mesh(new THREE.BoxGeometry(t, 1.2, len), wm), off = DIM.gap + t / 2;
        m.position.set(C[0] + o[0] * off + d[0] * (len / 2 - (DIM.gap + t)), 0.6, C[1] + o[1] * off + d[1] * (len / 2 - (DIM.gap + t)));
        m.rotation.y = Math.atan2(d[0], d[1]); walls.add(m);
      });
    }
    // feet
    [0.16, 0.5, 0.84].map(f => arcAt(FP.len * f, 0.04))
      .concat([[-S, S, -S, -S], [S, S, S, -S]].map(([dx, dz, ox, oz]) => ({ x: dx * (DIM.cut + 0.012) - ox * 0.03, z: -FP.d0 + dz * (DIM.cut + 0.012) - oz * 0.03 })))   // two at the cut back corner of the base
      .forEach(({ x, z }) => add(new THREE.CylinderGeometry(0.012, 0.013, DIM.feet, 20), M.foot, x, DIM.feet / 2, z));

    // controls on the base front: timer (left), SAWO badge, thermostat (right)
    const mid = FP.len / 2, onBase = (u, y) => arcAt(u, 0.016);
    // knobs symmetric, ~18 deg each side of the middle (top view drawing)
    [[mid - 0.095, false], [mid + 0.095, true]].forEach(([u, thermo]) => {
      const q = onBase(u), k = knob(thermo, M); k.position.set(q.x, 0.118, q.z); k.rotation.y = q.a; g.add(k);
    });
    const q = onBase(mid);
    const badge = add(new THREE.PlaneGeometry(0.046, 0.0288), new THREE.MeshBasicMaterial({ map: badgeTex, toneMapped: false }), q.x + q.nx * 0.0012, 0.132, q.z + q.nz * 0.0012);
    badge.rotation.y = q.a; badge.castShadow = false;
    // two small screw holes low on the base
    [mid - 0.19, mid - 0.01].forEach(u => { const s = onBase(u); const h = add(new THREE.CircleGeometry(0.0018, 12), M.knob, s.x + s.nx * 0.0011, 0.05, s.z + s.nz * 0.0011); h.rotation.y = s.a; });

    // SAWO stamped in the top band, right of the middle
    const w = arcAt(mid + 0.015, -0.0004);
    const word = add(new THREE.PlaneGeometry(0.062, 0.0175), new THREE.MeshStandardMaterial({
      map: wordTex, color: black ? 0x4a4b50 : 0xb9babd, transparent: true, depthWrite: false, metalness: black ? 0.7 : 1, roughness: 0.35, envMap: env,
    }), w.x, H - 0.0185, w.z);
    word.rotation.y = w.a; word.castShadow = false;

    // dark inside so the grille never shows straight through
    const core = new THREE.Shape(outline(0.045).map(([x, z]) => new THREE.Vector2(x, -z)));
    const coreM = add(new THREE.ExtrudeGeometry(core, { depth: H - 0.1 - ledge[1], bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 1 }), 0, ledge[1], 0);
    coreM.rotation.x = -Math.PI / 2;
    const st = stones(stoneMat); st.add(coreM); g.add(st);
    return g;
  }


  const cache = {};
  return (finish = 'steel') => {
    if (!cache[finish]) {
      initShared();
      const h = buildHeater(finish === 'black');
      const walls = h.getObjectByName('walls'); if (walls) h.remove(walls);         // room walls: preview top view only
      h.position.z = FP.d0 + DIM.gap * Math.SQRT2;                                    // room corner -> origin
      const root = new THREE.Group(); root.name = 'ariesCornerNB'; root.add(h); cache[finish] = root;
    }
    return cache[finish].clone();
  };
})();
