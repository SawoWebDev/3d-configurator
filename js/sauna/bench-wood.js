/* js/sauna/bench-wood.js
 * SAUNA: the wood of the benches - boards with rounded edges, the cabin wall texture in a paler colour, board-to-board tone changes.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

const BENCH_TILE_U = 1.6, BENCH_TILE_V = 0.4;            // metres of wood in one texture: along / across the grain
const BENCH_TONES = [1, 0.95, 1.03, 0.98, 0.93, 1.01];    // each board gets one of these
const benchWoodCache = new Map();
let benchBoardNo = 0;                                    // reset on every rebuild, so each board keeps its look

// Bench boards use the SAME wood texture as the cabin walls (hemlock photo, or the procedural wall wood of another species) and differ only in
// colour: a paler tint (user, 2026-12-10). The texture sits on the board UVs in metres: one wall board (8.5 cm) per bench board.
const BENCH_TINT = { hemlock: [1.30, 1.24, 1.12], other: [1.10, 1.06, 1.0] };
function benchMaterials(speciesKey) {
  const hem = state.species === 'hemlock' && typeof hemlockWallTex !== 'undefined' && !!hemlockWallTex;
  const ck = speciesKey + '|' + state.species + '|' + (hem ? 1 : 0);
  if (benchWoodCache.has(ck)) return benchWoodCache.get(ck);
  const spec = WOOD_SPECIES[state.species] || WOOD_SPECIES.aspen, tint = hem ? BENCH_TINT.hemlock : BENCH_TINT.other;
  let map;
  if (hem) { map = hemlockWallTex.clone(); map.repeat.set(1 / HEMLOCK_TILE_W, 1 / HEMLOCK_TILE_H); }
  else { map = getWoodTexture(state.species, 'horizontal').clone(); map.repeat.set(1 / 0.56, 1 / 0.56); }
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true;
  const mats = BENCH_TONES.map(t => new THREE.MeshStandardMaterial({
    map, color: new THREE.Color(tint[0] * t, tint[1] * t, tint[2] * t), roughness: spec.roughness + 0.08, metalness: 0,
  }));
  benchWoodCache.set(ck, mats);
  return mats;
}

// One board running along `axis`. crossA = size in z (x boards), x (z and y boards); crossB = size in y (x and z boards),
// z (y boards). bend(u) pushes the board sideways (crossA direction) at position u along the room - used by the wave bench.
function benchBoardGeo(axis, len, crossA, crossB, radius, centre, bend, seed) {
  const r = Math.min(radius, crossA * 0.45, crossB * 0.45, len * 0.2), SEG = 4;
  // rounded-rectangle cross section: [a, b, normal a, normal b, distance round the board]
  const ring = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sa, sb], q) => {
    for (let i = 0; i <= SEG; i++) {
      const ang = (q + i / SEG) * Math.PI / 2, na = Math.cos(ang), nb = Math.sin(ang);
      ring.push([sa * (crossA / 2 - r) + na * r, sb * (crossB / 2 - r) + nb * r, na, nb]);
    }
  });
  ring.push(ring[0].slice(0, 4));
  let run = 0;
  ring.forEach((p, i) => { if (i) run += Math.hypot(p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]); p[4] = run; });

  // stations along the board: rounded in at both ends, extra ones in between only when it bends
  const mid = bend ? Math.max(8, Math.ceil(len / 0.04)) : 1;
  const stations = [[-len / 2, 1, -1]];
  for (let i = 0; i <= mid; i++) stations.push([-len / 2 + r + (len - 2 * r) * i / mid, 0, 0]);
  stations.push([len / 2, 1, 1]);

  const pos = [], nor = [], uv = [], idx = [];
  const u0 = (seed * 0.618034 % 1) * BENCH_TILE_U, v0 = (seed * 0.414214 % 1) * BENCH_TILE_V;
  const map = (l, a, b) => axis === 'x' ? [l, b, a] : axis === 'z' ? [a, b, l] : [a, l, b];
  const along = axis === 'x' ? centre[0] : axis === 'z' ? centre[2] : centre[1];
  const push = (l, a, b, nl, na, nb, u, v) => {
    const shift = bend ? bend(along + l) : 0, n = Math.hypot(nl, na, nb);
    pos.push(...map(l, a + shift, b)); nor.push(...map(nl / n, na / n, nb / n)); uv.push(u0 + u, v0 + v);
  };
  stations.forEach(([l, inset, end]) => ring.forEach(([a, b, na, nb, s]) => push(l, a - inset * na * r, b - inset * nb * r, end, na, nb, l, s)));
  const R = ring.length;
  for (let k = 0; k < stations.length - 1; k++) {
    for (let i = 0; i < R - 1; i++) {
      const p = k * R + i;
      idx.push(p, p + 1, p + R, p + 1, p + R + 1, p + R);
    }
  }
  [-1, 1].forEach(end => {                                 // end grain caps
    const first = pos.length / 3, l = end * len / 2;
    push(l, 0, 0, end, 0, 0, 0, 0);
    ring.forEach(([a, b, na, nb]) => { const ia = a - na * r, ib = b - nb * r; push(l, ia, ib, end, 0, 0, ib * 6, ia); });
    for (let i = 1; i < R; i++) idx.push(first, first + i, first + i + 1);
  });
  // the three axis mappings differ in handedness: turn every triangle to face the way its normals point
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    A.fromArray(pos, idx[i] * 3); B.fromArray(pos, idx[i + 1] * 3).sub(A); C.fromArray(pos, idx[i + 2] * 3).sub(A);
    N.set(0, 0, 0);
    for (let j = 0; j < 3; j++) { N.x += nor[idx[i + j] * 3]; N.y += nor[idx[i + j] * 3 + 1]; N.z += nor[idx[i + j] * 3 + 2]; }
    if (B.cross(C).dot(N) < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

// Same argument order as addBox(w, h, d, ..., x, y, z); the grain follows the longest side unless `axis` says otherwise.
function addBoard(parent, w, h, d, x, y, z, { radius = 0.005, bend = null, axis = null } = {}) {
  const ax = axis || (w >= h && w >= d ? 'x' : d >= h ? 'z' : 'y');
  const len = ax === 'x' ? w : ax === 'z' ? d : h;
  const crossA = ax === 'x' ? d : w, crossB = ax === 'y' ? d : h;
  const seed = ++benchBoardNo, mats = benchMaterials(state.benchWood);
  const mesh = new THREE.Mesh(benchBoardGeo(ax, len, crossA, crossB, radius, [x, y, z], bend, seed), mats[(seed * 5) % mats.length]);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Mirror chrome for the lower bench legs. On an upright tube the reflection runs in vertical bands: mostly the warm, darker
// room with two soft bright highlights (the hinge reflection in textures.js is striped for flat plates, wrong on a tube).
let chromeTube = null;
function chromeTubeMat() {
  if (chromeTube) return chromeTube;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 512, 0);
  const half = [[0, '#4a3b2c'], [0.12, '#a9957c'], [0.2, '#ffffff'], [0.27, '#b9b4ac'], [0.42, '#2e261f'], [0.6, '#8a7a66'], [0.7, '#f2efe9'], [0.76, '#6d6257'], [0.9, '#2a221b'], [1, '#4a3b2c']];
  half.forEach(([at, col]) => { gr.addColorStop(at / 2, col); gr.addColorStop(0.5 + at / 2, col); });
  c.fillStyle = gr; c.fillRect(0, 0, 512, 256);
  const env = new THREE.CanvasTexture(cv);
  env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace;
  chromeTube = new THREE.MeshStandardMaterial({ color: 0xeef0f2, metalness: 1, roughness: 0.08, envMap: env, envMapIntensity: 1.1 });
  return chromeTube;
}
