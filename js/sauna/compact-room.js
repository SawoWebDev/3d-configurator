/* js/sauna/compact-room.js
 * SAUNA: the inside of the SAWO compact rooms (1310MS, 1313MS), built from the user's SAWO renders and photos (2026-12-09):
 *   - bench of curved "waterfall" boards (top runs front to back, bends down at the front edge, gaps between boards)
 *   - back panel: three boards between two upright stiles, LED glow under a tilted head board, a second LED slot above the
 *     second tilted board
 *   - the heater is HIDDEN (SAWO HES-MN 3.0 kW): only its dark woven-mesh grille shows under the ceiling on the back wall
 *   - wooden cup (ladle holder) with a drain tube on the right wall; black door handle and hinges are in build-sauna.js
 * Heights are metres above the floor boards (FLOOR_TOP). Plain script: shares globals with the other js/ files
 * (saunaGroup, addBox, addBoard, benchMaterials, ledLightsGroup, state).
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

const COMPACT_SEAT = 0.45;          // top of the seat above the floor boards
const COMPACT_SEAT_DEPTH = 0.58;    // from the back panel to the front edge (plan 1310MS: bench about 0.61 m)
const COMPACT_BACK = 0.255;         // back wall to the front of the panel: the Helius Mini NS (200 mm deep, 20 mm off the wall) stands behind it

// One curved board: centre line in (z, y) swept across x0..x1; thickness th. pts = [[z, y], ...] along the TOP surface line.
function compactSweepGeo(pts, th, x0, x1, seed) {
  const pos = [], nor = [], uv = [], idx = [];
  const u0 = (seed * 0.618034 % 1) * BENCH_TILE_U, v0 = (seed * 0.414214 % 1) * BENCH_TILE_V;
  const n = pts.length, run = [0];
  for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const nrm = pts.map((p, i) => {      // outward (up / forward) normal of the path
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty);
    return [-ty / l, tz / l];
  });
  const vert = (x, i, side, nx, ny, nz, u, v) => {            // side = +1 top, -1 bottom
    const p = pts[i], o = nrm[i];
    pos.push(x, p[1] + o[1] * side * th / 2, p[0] + o[0] * side * th / 2); nor.push(nx, ny, nz); uv.push(u0 + u, v0 + v);
  };
  [1, -1].forEach(side => {                                   // top and bottom surfaces (smooth along the bend)
    const base = pos.length / 3;
    for (let i = 0; i < n; i++) [x0, x1].forEach(x => vert(x, i, side, 0, side * nrm[i][1], side * nrm[i][0], run[i], x));
    for (let i = 0; i < n - 1; i++) {
      const a = base + i * 2;
      if (side > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  [x0, x1].forEach((x, k) => {                                // side edges
    const base = pos.length / 3, sg = k ? 1 : -1;
    for (let i = 0; i < n; i++) [1, -1].forEach(side => vert(x, i, side, sg, 0, 0, run[i], side * th));
    for (let i = 0; i < n - 1; i++) {
      const a = base + i * 2;
      if (sg > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  [0, n - 1].forEach(i => {                                   // the two ends (one winding each, facing outward)
    const base = pos.length / 3;
    [1, -1].forEach(side => [x0, x1].forEach(x => vert(x, i, side, 0, 0, 0, run[i], x)));
    if (i === 0) idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    else idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// Woven dark mesh of the hidden heater's air grille
let compactMeshMat = null;
function compactMeshMaterial() {
  if (compactMeshMat) return compactMeshMat;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
  const c = cv.getContext('2d');
  c.clearRect(0, 0, 128, 128);                       // transparent: the wall wood behind shows through (user 2026-12-10: not dark brown)
  c.strokeStyle = 'rgba(70,42,20,0.5)'; c.lineWidth = 2;
  for (let i = 0; i <= 128; i += 8) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 128); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(128, i); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  compactMeshMat = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, metalness: 0.05 });
  return compactMeshMat;
}

// Tapered open basin, flat back at x = 0 (the wall), growing toward -x. w along the wall, d out of the wall, h high; thickness th.
// Rim at y = 0, bottom at y = -h. Wider at the top, rounded corners, front lower corner rounded too.
function compactCupGeo(w, d, h, th) {
  const M = 48, N = 10, pos = [], uv = [], idx = [];
  const ring = (rw, rd, rr) => {                              // rounded rectangle in (u along wall, v out of the wall), v from 0
    const pts = [], cor = [[rw / 2 - rr, rd - rr, 0], [-rw / 2 + rr, rd - rr, Math.PI / 2], [-rw / 2 + rr, rr, Math.PI], [rw / 2 - rr, rr, Math.PI * 1.5]];
    cor.forEach(([cu, cv, a0], c) => { for (let i = 0; i <= M / 4; i++) { const a = a0 + (i / (M / 4)) * Math.PI / 2; pts.push([cu + rr * Math.cos(a), cv + rr * Math.sin(a)]); } });
    return pts;
  };
  const prof = t => ({ s: 0.62 + 0.38 * Math.pow(t, 0.7), y: -h * (1 - t) });   // t = 0 bottom, 1 top
  const addRings = (inset, flip) => {
    const base = pos.length / 3, P = M + 4;
    for (let k = 0; k <= N; k++) {
      const { s, y } = prof(k / N), rw = Math.max(0.02, w * s - 2 * inset), rd = Math.max(0.02, d * s - 2 * inset), rr = Math.min(0.03 * s, rw / 3);
      ring(rw, rd, rr).forEach(([u, v]) => { pos.push(-(v + inset), y + (inset && k === 0 ? inset : 0), u); uv.push(u, y); });
    }
    for (let k = 0; k < N; k++) for (let i = 0; i < P; i++) {   // closed loop: the last point wraps to the first
      const a = base + k * P + i, b = base + k * P + (i + 1) % P, c = a + P, e = base + (k + 1) * P + (i + 1) % P;
      if (flip) idx.push(a, b, c, b, e, c); else idx.push(a, c, b, b, c, e);
    }
    return base;
  };
  const P = M + 4;
  const outer = addRings(0, false), inner = addRings(th, true);
  const top = N * P;                                           // rim ring: join the top of the outer and inner rings
  for (let i = 0; i < P; i++) { const a = outer + top + i, b = outer + top + (i + 1) % P, c = inner + top + i, e = inner + top + (i + 1) % P; idx.push(a, c, b, b, c, e); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  return geo;
}

// ctx = { halfW, halfD, topIn, floorTop, backLedRuns }. Returns { seat: [x0, x1, z0, z1, y], benchRects }.
function buildCompactInterior(ctx) {
  const { halfW, halfD, topIn, floorTop } = ctx;
  const g = saunaGroup, fl = floorTop, zb = -halfD + 0.014, Wi = 2 * halfW - 0.012;
  const mats = benchMaterials(state.benchWood);
  const wood = i => mats[(i * 5) % mats.length];
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.9 });
  let no = 0;

  // ---- seat: curved waterfall boards
  const seatTop = fl + COMPACT_SEAT, th = 0.022, R = 0.055, drop = 0.17;
  const z0 = zb + COMPACT_BACK, zf = z0 + COMPACT_SEAT_DEPTH;
  const n = Math.max(5, Math.round(Wi / 0.1)), pitch = Wi / n, gap = 0.012, bw = pitch - gap;
  const path = [[z0, seatTop - th / 2], [zf - R - 0.02, seatTop - th / 2]];
  for (let k = 1; k <= 8; k++) { const a = k / 8 * Math.PI / 2; path.push([zf - R + R * Math.sin(a), seatTop - th / 2 - R + R * Math.cos(a)]); }
  path.push([zf, seatTop - th / 2 - drop]);
  for (let i = 0; i < n; i++) {
    const x0 = -Wi / 2 + i * pitch + gap / 2, mesh = new THREE.Mesh(compactSweepGeo(path, th, x0, x0 + bw, ++no + 40), wood(++benchBoardNo));
    mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  }
  // hidden frame under the seat (dark, seen between the boards and under the front)
  [z0 + 0.03, (z0 + zf) / 2, zf - 0.07].forEach(z => addBox(g, Wi - 0.01, 0.05, 0.045, dark, 0, seatTop - th - 0.025, z, false));

  // ---- back panel: three boards between two upright stiles
  const panelZ = zb + COMPACT_BACK - 0.01, panelTop = fl + 0.69, bh = (panelTop - seatTop) / 3;
  const stileTop = topIn - 0.20, stileW = 0.04;
  [-1, 1].forEach(sx => addBoard(g, stileW, stileTop - seatTop, 0.045, sx * (halfW - 0.006 - stileW / 2), (stileTop + seatTop) / 2, panelZ - 0.005, { radius: 0.004 }));
  const inner = Wi - 2 * stileW - 0.006;
  for (let k = 0; k < 3; k++) addBoard(g, inner, bh - 0.004, 0.02, 0, seatTop + bh * (k + 0.5), panelZ, { radius: 0.003 });

  // ---- LED light: the same hidden backlight as the other rooms (js/modules/backrest-led.js: glow on the wall, linear lights, aura,
  // sliders). Two runs: the gap under the head board (0.69-0.77) and the slot between the two tilted boards (about 0.98).
  // A run's y is "top board centre"; the glow sits 0.0675 below it.
  if (ctx.backLedRuns) [fl + 0.735, fl + 0.98].forEach(gapY => ctx.backLedRuns.push({ axis: 'x', from: -inner / 2, to: inner / 2, y: gapY + 0.0675, sg: 0, off: COMPACT_BACK - 0.042 }));
  // ---- the two tilted boards: top leans to the wall, the lower edge stands proud
  const tilt = (h, y, zc, tx) => { const b = addBoard(g, inner, h, 0.04, 0, y, zc, { radius: 0.006, axis: 'x' }); b.rotation.x = -tx; return b; };
  tilt(0.19, fl + 0.865, panelZ + 0.053, 0.17);
  tilt(0.12, fl + 1.06, panelZ + 0.038, 0.12);
  [-0.33, 0.33].forEach(sx => { if (Math.abs(sx) < inner / 2) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 16), dark); s.rotation.x = Math.PI / 2; s.position.set(sx * inner / 0.66 * 0.9, fl + 0.98, panelZ + 0.01); g.add(s); } });

  // ---- hidden heater: only the dark woven grille under the ceiling shows (SAWO HES-MN 3.0 kW)
  const gy = topIn - 0.045 - 0.055, gh = 0.11, gw = Wi - 0.01;
  // backing block behind the grille: its top face shows from above in the cutaway, so it is wall wood a shade darker (user 2026-12-10), not flat dark brown
  const backWood = createWallMaterial(state.species, 'vertical', 0.2, 2.0); backWood.color.multiplyScalar(0.84);
  addBox(g, gw, gh + 0.02, 0.02, backWood, 0, gy, zb + 0.01, false);
  const mesh = compactMeshMaterial().clone(); mesh.map = compactMeshMaterial().map.clone(); mesh.map.needsUpdate = true; mesh.map.repeat.set(gw / 0.06, gh / 0.06);
  const grilleWood = new THREE.Mesh(new THREE.PlaneGeometry(gw - 0.03, gh), backWood); grilleWood.position.set(0, gy, zb + 0.0213); g.add(grilleWood);   // wall wood, a shade darker
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(gw - 0.03, gh), mesh); grille.position.set(0, gy, zb + 0.0218); g.add(grille);   // fine grid of slots on top
  addBoard(g, gw, 0.012, 0.03, 0, gy - gh / 2 - 0.016, zb + 0.015, { radius: 0.003 });      // frame under the grille

  // ---- cup (water cup) on the right wall: tapered open wooden basin, flat back on the wall, metal drain fitting with a clamp and
  // a short pale hose (user's photos + the SAWO drawing, 2026-12-09). Origin = the wall contact, the basin grows toward -x.
  const cy = fl + 0.92, cz = -halfD + 0.83;
  const cup = new THREE.Group(); cup.position.set(halfW - 0.007, cy, cz); g.add(cup);
  const cupW = 0.175, cupD = 0.105, cupH = 0.085, wall = 0.011;
  const cupGeo = compactCupGeo(cupW, cupD, cupH, wall);
  const cupMat = wood(3).clone(); cupMat.side = THREE.DoubleSide;   // the rim and the inside are seen from both sides
  const cupMesh = new THREE.Mesh(cupGeo, cupMat); cupMesh.castShadow = cupMesh.receiveShadow = true; cup.add(cupMesh);
  const metal = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 1, roughness: 0.28 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.02, 16), metal); stem.position.set(-cupD * 0.45, -cupH - 0.008, 0); cup.add(stem);
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.008, 6), metal); nut.position.set(-cupD * 0.45, -cupH - 0.002, 0); cup.add(nut);
  const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.0095, 0.0016, 8, 20), metal); clamp.rotation.x = Math.PI / 2; clamp.position.set(-cupD * 0.45, -cupH - 0.03, 0); cup.add(clamp);
  const hoseM = new THREE.MeshStandardMaterial({ color: 0xf1ece4, roughness: 0.45 });
  const hose = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(-cupD * 0.45, -cupH - 0.02, 0), new THREE.Vector3(-cupD * 0.45, -cupH - 0.05, 0), new THREE.Vector3(-cupD * 0.45 + 0.012, -cupH - 0.085, 0.002), new THREE.Vector3(-cupD * 0.2, -cupH - 0.1, 0.004)]), 20, 0.0055, 10, false), hoseM);
  hose.castShadow = true; cup.add(hose);

  return { seat: [-halfW, halfW, z0, zf, seatTop] };
}
