/* js/sauna/room-edges.js
 * SAUNA: room edges and corners, ported from concepts/room-edges-render.html (user's pictures, 2026-12-08).
 *  - addRoomCornerPost(): square 50 x 50 mm post in an inside corner (small chamfer on the room edge, shadow gaps)
 *  - addWallCap(): joined wooden cap on the wall tops, shown when the roof is off (cut-away and top view).
 *    Side pieces run through; the back pieces join them as in the user's picture 3, the front ones as in picture 2.
 *    A lower strip runs round the outside, a stepped frame under the inner edge.
 * Plain script (not an ES module): shares globals with the other js/ files. Load order is defined in index.html.
 */
'use strict';

const EDGE = { CPW: 0.095, OL: 0.03, CT: 0.03, POST: 0.05 };   // cap piece width, outer strip, cap thickness, post size

// Wood of these pieces: one straight-grain board of the wall picture (like plainWood() in build-sauna.js), laid out by
// position in metres so the grain runs on along each piece. Three tones so the pieces do not look cut from one plank.
function edgeWoodMats(species) {
  const hemlock = species === 'hemlock' && typeof hemlockWallTex !== 'undefined' && hemlockWallTex;
  const tileU = hemlock ? HEMLOCK_TILE_W : 0.56, boards = hemlock ? 24 : 8, board = hemlock ? 16 : 5;
  const wood = [0, 0.31, 0.67].map((ox, i) => {
    const m = createWallMaterial(species, 'horizontal', 1, 1);
    m.map.rotation = 0; m.map.repeat.set(1, 1); m.map.offset.set(ox, 0);
    if (i) m.color.multiplyScalar(i === 1 ? 0.96 : 1.03);
    return m;
  });
  const woodDS = wood.map(m => { const d = m.clone(); d.side = THREE.DoubleSide; return d; });
  return {
    wood, woodDS, tileU,
    board: c => { const t = Math.abs((((c / 0.24) % 1) + 1) % 1 * 2 - 1); return (board + 0.05 + 0.9 * t) / boards; },
    dark: new THREE.MeshStandardMaterial({ color: 0x24160b, roughness: 0.9 }),
    groove: new THREE.MeshStandardMaterial({ color: 0x5c534b, roughness: 0.95 }),   // neutral shadow tone (the brown one read as red)
  };
}

// UVs from position: u along `axis` (metres / tile), v inside one board across it
function edgeUV(geo, axis, W, r) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2), P = {};
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const pl = ax >= ay && ax >= az ? ['y', 'z'] : ay >= az ? ['x', 'z'] : ['x', 'y'];
    P.x = p.getX(i); P.y = p.getY(i); P.z = p.getZ(i);
    const u = pl.includes(axis) ? axis : pl[0], v = pl[0] === u ? pl[1] : pl[0];
    uv[i * 2] = P[u] / W.tileU + r; uv[i * 2 + 1] = W.board(P[v] + r);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
let edgePieceNo = 0;
function edgePiece(parent, geo, axis, W, kind = 'wood') {
  const k = ++edgePieceNo;
  if (kind === 'wood') edgeUV(geo, axis, W, (k * 0.618034) % 1);
  const m = new THREE.Mesh(geo, kind === 'wood' ? W.wood[k % 3] : W[kind]);
  m.castShadow = kind === 'wood'; m.receiveShadow = true; parent.add(m);
  return m;
}
function edgeBox(parent, x0, x1, y0, y1, z0, z1, axis, W, kind) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return edgePiece(parent, g, axis, W, kind);
}
const edgeRect = (a, b, c, d) => [[Math.min(a, c), Math.min(b, d)], [Math.max(a, c), Math.min(b, d)], [Math.max(a, c), Math.max(b, d)], [Math.min(a, c), Math.max(b, d)]];
const edgeShape = pts => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

// One cap piece (local: x along it, y across, z up). Core block + a raised face with a stepped edge; holes in the face
// are slots (with a sunk panel) and dark key notches; `lines` are thin cut lines drawn on the face.
function edgeMember(g, x0, x1, y0, y1, W, { slots = [], keys = [], lines = [] } = {}) {
  const th = EDGE.CT, z0 = th - 0.0045;
  edgeBox(g, x0, x1, y0, y1, 0, z0, 'x', W);
  const sh = edgeShape(edgeRect(x0 + 0.005, y0 + 0.005, x1 - 0.005, y1 - 0.005));
  [...slots, ...keys].forEach(h => sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
  const face = new THREE.ExtrudeGeometry(sh, { depth: 0.0018, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1, curveSegments: 1 });
  face.translate(0, 0, z0); edgePiece(g, face, 'x', W);
  slots.forEach(h => {
    const xs = h.map(p => p[0]), ys = h.map(p => p[1]);
    const r = edgeRect(Math.min(...xs) + 0.0045, Math.min(...ys) + 0.0045, Math.max(...xs) - 0.0045, Math.max(...ys) - 0.0045);
    const p = new THREE.ExtrudeGeometry(edgeShape(r), { depth: 0.0006, bevelEnabled: true, bevelThickness: 0.0007, bevelSize: 0.0007, bevelSegments: 1 });
    p.translate(0, 0, z0 - 0.0012); edgePiece(g, p, 'x', W);
  });
  keys.forEach(h => edgePiece(g, new THREE.ShapeGeometry(edgeShape(h)).translate(0, 0, z0 + 0.0003), 'x', W, 'dark'));
  lines.forEach(pl => { for (let i = 0; i < pl.length - 1; i++) {
    const [a, b] = [pl[i], pl[i + 1]], lw = 0.0008;
    const r = edgeRect(Math.min(a[0], b[0]) - lw, Math.min(a[1], b[1]) - lw, Math.max(a[0], b[0]) + lw, Math.max(a[1], b[1]) + lw);
    edgePiece(g, new THREE.ShapeGeometry(edgeShape(r)).translate(0, 0, th - 0.0013), 'x', W, 'groove');
  } });
}
// a group whose local x, y, z point along the given world directions
function edgeFrame(parent, pos, ex, ey, ez) {
  const g = new THREE.Group(); g.position.set(...pos);
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...ex), new THREE.Vector3(...ey), new THREE.Vector3(...ez)));
  parent.add(g); return g;
}
// Sweep a profile [[n, y], ...] along a plan path (n = distance into the room). Corners are mitred.
function edgeSweep(parent, pts, closed, profile, y0, W, mat = null) {
  const N = pts.length, segs = closed ? N : N - 1, S = [];
  for (let i = 0; i < segs; i++) {
    const a = pts[i], b = pts[(i + 1) % N], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    let nx = -dz / l, nz = dx / l; if (nx * -(a[0] + b[0]) + nz * -(a[1] + b[1]) < 0) { nx = -nx; nz = -nz; }
    S.push({ nx, nz, dx: dx / l, dz: dz / l });
  }
  const offAt = v => (closed ? [(v - 1 + segs) % segs, v % segs] : [v - 1, v].filter(i => i >= 0 && i < segs)).reduce((o, i) => [o[0] + S[i].nx, o[1] + S[i].nz], [0, 0]);
  const pos = [], uv = [], vacc = [0];
  for (let j = 1; j < profile.length; j++) vacc.push(vacc[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]));
  const k = ++edgePieceNo, r = (k * 0.618034) % 1;
  for (let i = 0; i < segs; i++) {
    const A = pts[i], B = pts[(i + 1) % N], oA = offAt(i), oB = offAt((i + 1) % N), s = S[i];
    const P = (C, o, j) => [C[0] + o[0] * profile[j][0], y0 + profile[j][1], C[1] + o[1] * profile[j][0]];
    for (let j = 0; j < profile.length - 1; j++) {
      const q = [P(A, oA, j), P(B, oB, j), P(B, oB, j + 1), P(A, oA, j + 1)], vv = [vacc[j], vacc[j], vacc[j + 1], vacc[j + 1]];
      [0, 1, 2, 0, 2, 3].forEach(t => { pos.push(...q[t]); uv.push((q[t][0] * s.dx + q[t][2] * s.dz) / W.tileU + r, W.board(vv[t] + r)); });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat || W.woodDS[k % 3]); m.castShadow = m.receiveShadow = true; parent.add(m);
  return m;
}

// Square post in an inside corner. (cx, cz) = the corner of the inner wall boards; sx, sz = which corner (-1 / +1).
function addRoomCornerPost(parent, cx, cz, sx, sz, y0, y1, species) {
  const W = edgeWoodMats(species), C = EDGE.POST, P = (p, q) => [cx - sx * p, cz - sz * q];
  const prof = [P(C, 0), P(C, C - 0.004), P(C - 0.004, C), P(0, C)], pos = [], uv = [];
  let v = 0;
  for (let j = 0; j < prof.length - 1; j++) {
    const a = prof[j], b = prof[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [[...a, y0], [...b, y0], [...b, y1], [...a, y1]];
    [0, 1, 2, 0, 2, 3].forEach(k => { pos.push(q[k][0], q[k][2], q[k][1]); uv.push(q[k][2] / W.tileU, W.board(k === 1 || k === 2 ? v + l : v)); });
    v += l;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, W.woodDS[0]); m.castShadow = m.receiveShadow = true; parent.add(m);
  // shadow gap where the post meets each wall, so it reads as its own piece
  [[C, 0.0011, C + 0.004, 0.0003], [0.0011, C, 0.0003, C + 0.004]].forEach(([p0, q0, p1, q1]) => {
    const [x0, z0] = P(p0, q0), [x1, z1] = P(p1, q1);
    addBox(parent, Math.abs(x1 - x0) + 0.0004, y1 - y0, Math.abs(z1 - z0) + 0.0004, W.groove, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, false, true);
  });
}

// Cap on the wall tops. halfW / halfD = inside half sizes (inner face of the wall cores), topY = top of the walls.
// withFront: also the front piece (top view); without it the side pieces end flush with the front of the side walls.
function addWallCap(parent, halfW, halfD, topY, wallT, withFront, species) {
  const W = edgeWoodMats(species), { CPW, OL, CT } = EDGE, yi = -CPW / 2, yo = CPW / 2;
  const zB = -(halfD + CPW), zF = withFront ? halfD + CPW : halfD + wallT;
  // side pieces: local x = s * world z
  [-1, 1].forEach(s => {
    const g = edgeFrame(parent, [s * (halfW + CPW / 2), topY, 0], [0, 0, s], [s, 0, 0], [0, 1, 0]);
    const L = z => s * z, slots = [], lines = [];
    const jb = -halfD;                                                            // back joint (picture 3)
    lines.push([[jb, yi + 0.005], [jb, -0.02], [jb + 0.014, -0.02], [jb + 0.014, 0.02], [jb, 0.02], [jb, yo - 0.005]]);
    slots.push([[jb + 0.045, -0.0135], [jb + 0.19, 0.0135]]);
    if (withFront) {                                                              // front joint (picture 2)
      const jf = halfD, len = Math.min(0.495, 2 * halfD - 0.3);
      lines.push([[jf, yi + 0.005], [jf, yo - 0.005]]);
      if (len > 0.1) slots.push([[jf - 0.045, -0.0135], [jf - len, 0.0135]]);
    }
    edgeMember(g, Math.min(L(zB), L(zF)), Math.max(L(zB), L(zF)), yi, yo, W, {
      slots: slots.map(([a, b]) => edgeRect(L(a[0]), a[1], L(b[0]), b[1])),
      lines: lines.map(pl => pl.map(([z, y]) => [L(z), y]))
    });
  });
  // back piece (picture 3) and, in top view, front piece (picture 2), between the side pieces
  [-1, 1].forEach(s => {
    if (s > 0 && !withFront) return;
    const g = edgeFrame(parent, [0, topY, s * (halfD + CPW / 2)], [-s, 0, 0], [0, 0, s], [0, 1, 0]);
    const slots = [], keys = [], lines = [];
    if (s > 0) slots.push(edgeRect(-halfW + 0.05, yi + 0.017, halfW - 0.05, yi + 0.056));
    [-1, 1].forEach(e => {
      const end = e * halfW;
      if (s > 0) {
        lines.push([[end - e * 0.005, yi + 0.012], [end - e * 0.045, yi + 0.012], [end - e * 0.045, yi + 0.075], [end - e * 0.005, yi + 0.075]]);
        keys.push(edgeRect(end - e * 0.006, yi + 0.036, end - e * 0.017, yi + 0.052));
      } else {
        keys.push(edgeRect(end - e * 0.006, -0.012, end - e * 0.02, 0.012));            // notch at the joint
        slots.push(edgeRect(end - e * 0.03, -0.0135, end - e * 0.17, 0.0135));          // slot
        keys.push(edgeRect(end - e * 0.198, -0.008, end - e * 0.21, 0.008));            // square key past the slot
      }
    });
    edgeMember(g, -halfW, halfW, yi, yo, W, { slots, keys, lines });
  });
  // lower strip round the outside of the cap
  const ox = halfW + CPW, oz = halfD + CPW;
  edgeSweep(parent, withFront ? [[-ox, -oz], [ox, -oz], [ox, oz], [-ox, oz]] : [[-ox, zF], [-ox, -oz], [ox, -oz], [ox, zF]], withFront,
    [[0.004, CT - 0.009], [-OL + 0.004, CT - 0.009], [-OL, CT - 0.013], [-OL, -0.03], [0.004, -0.03]], topY, W);
  // stepped frame under the inner edge of the cap, mitred at the corners
  edgeSweep(parent, withFront ? [[-halfW, -halfD], [halfW, -halfD], [halfW, halfD], [-halfW, halfD]] : [[-halfW, halfD], [-halfW, -halfD], [halfW, -halfD], [halfW, halfD]], withFront,
    [[-0.002, -0.004], [0.012, -0.004], [0.012, -0.012], [0.03, -0.012], [0.03, -0.045], [0.014, -0.045]], topY, W);
}

// Stepped cornice where the walls meet the ceiling (user's picture, 2026-12-08), along the back and side walls,
// mitred in the back corners; the corner posts run up into it. (halfW, halfD) = inner face of the wall boards.
const CORNICE_PROFILE = [[0, -0.09], [0.016, -0.09], [0.016, -0.064], [0.04, -0.064], [0.04, -0.036], [0.07, -0.036], [0.07, 0]];
const CORNICE_DROP = 0.036;                                   // depth of the widest step: the corner posts end there
// One sweep per profile face; the faces looking down are a shade darker, so the steps read as in the picture.
function addCeilingCornice(parent, halfW, halfD, ceilY, species) {
  const W = edgeWoodMats(species), under = W.woodDS[1].clone(); under.color.multiplyScalar(0.7);
  const path = [[-halfW, halfD], [-halfW, -halfD], [halfW, -halfD], [halfW, halfD]];
  for (let j = 0; j < CORNICE_PROFILE.length - 1; j++) {
    const a = CORNICE_PROFILE[j], b = CORNICE_PROFILE[j + 1];
    edgeSweep(parent, path, false, [a, b], ceilY, W, a[1] === b[1] ? under : W.woodDS[j % 3]);
  }
}
