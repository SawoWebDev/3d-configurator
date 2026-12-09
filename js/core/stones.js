/* js/core/stones.js
 * CORE: natural grey sauna stones (procedural). Two shapes:
 *   'rounded' - smooth, irregular river stones (flattened, lumpy, no two alike)
 *   'split'   - angular split stones (flat broken faces, softened edges)
 * Shared granite-speckle canvas texture + 4 grey tints. Geometries are made once and cached.
 * addStonePile()   - stones piled on a tray / tower top; each layer rests on the one below (no floating).
 * addStoneColumn() - a tower packed with stones from bottom to top (no visible inner tube).
 * Settings chosen by the user on 2026-12-07: Large stones, Packed, Low pile, mid grey; Rounded is the default style.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// Seeded random numbers, so the same heater always gets the same pile
function stoneRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Granite speckle texture: mid grey base, soft blotches, dark / light / white grains
function makeGraniteTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = stoneRng(77);
  g.fillStyle = '#9aa0a8';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) {           // soft tonal blotches
    const x = r() * S, y = r() * S, rad = 20 + r() * 70;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    const v = r() < 0.5 ? '70,72,75' : '175,177,180';
    grd.addColorStop(0, `rgba(${v},0.16)`);
    grd.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  const grains = [['#4a4c50', 9000, 1.6], ['#6c6f73', 9000, 1.4], ['#b9bcbf', 7000, 1.3], ['#e4e5e6', 1800, 1.0], ['#2f3134', 2200, 1.1]];
  grains.forEach(([col, n, sz]) => {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const s = 0.5 + r() * sz;
      g.fillRect(r() * S, r() * S, s, s);
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

let _stoneMats = null;
function getStoneMaterials() {
  if (_stoneMats) return _stoneMats;
  const tex = makeGraniteTexture();
  const bump = tex.clone();
  bump.colorSpace = THREE.NoColorSpace;
  bump.needsUpdate = true;
  // cool greys: the sauna's warm 2700K light would otherwise turn them brown (all grey, never black)
  _stoneMats = [0xe4ecf5, 0xd9e2ec, 0xccd5df, 0xb2bcc7].map(col => new THREE.MeshStandardMaterial({
    color: col, map: tex, bumpMap: bump, bumpScale: 0.9, roughness: 0.9, metalness: 0.0
  })).map(roughStoneMaterial);
  return _stoneMats;
}

// Smooth sum-of-sines noise on the unit sphere (seeded)
function stoneNoise(r, octaves, freq) {
  const waves = [];
  for (let o = 0; o < octaves; o++) {
    const f = freq * Math.pow(1.9, o);
    for (let k = 0; k < 3; k++) {
      const v = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().multiplyScalar(f);
      waves.push([v, r() * Math.PI * 2, Math.pow(0.5, o) / 3]);
    }
  }
  return p => waves.reduce((s, [v, ph, a]) => s + a * Math.sin(p.dot(v) + ph), 0);
}

// One stone shape, unit size (about 2 units across before mesh scaling)
function makeStoneGeometry(style, seed) {
  const r = stoneRng(seed * 9973 + (style === 'split' ? 17 : 3));
  const geo = new THREE.IcosahedronGeometry(1, 6);
  const pos = geo.attributes.position;
  const p = new THREE.Vector3();
  const lumps = stoneNoise(r, 3, 1.2);
  // split stones: 6-9 random break planes flatten the shape into faces
  const planes = [];
  if (style === 'split') {
    const n = 8 + Math.floor(r() * 5);
    for (let i = 0; i < n; i++) {
      planes.push([new THREE.Vector3(r() - 0.5, (r() - 0.5) * 1.2, r() - 0.5).normalize(), 0.38 + r() * 0.30]);
    }
  }
  const sx = style === 'split' ? 0.95 + r() * 0.35 : 1.05 + r() * 0.45;
  const sy = style === 'split' ? 0.70 + r() * 0.25 : 0.55 + r() * 0.22;
  const sz = style === 'split' ? 0.80 + r() * 0.25 : 0.78 + r() * 0.25;
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const dir = p.clone().normalize();
    let rad = 1 + (style === 'split' ? 0.07 : 0.22) * lumps(dir);
    p.copy(dir).multiplyScalar(rad);
    planes.forEach(([nrm, d]) => {
      const h = p.dot(nrm);
      if (h > d) p.addScaledVector(nrm, -(h - d) * (style === 'split' ? 0.98 : 0.9));   // cut a flat broken face
    });
    p.set(p.x * sx, p.y * sy, p.z * sz);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  roughStonePositions(geo, seed);                  // js/core/stone-rough.js
  // normals: smooth across gentle curves, keep crisp edges where a split face meets the rest
  const crease = style === 'split' ? 0.82 : 0.72;     // cos of the max smoothing angle
  const map = new Map();
  const key = i => `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const faceN = [];
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    const n = new THREE.Vector3().subVectors(c, b).cross(a.clone().sub(b)).normalize();
    faceN.push(n);
    for (let j = 0; j < 3; j++) {
      const k = key(i + j);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(n);
    }
  }
  const normals = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const own = faceN[Math.floor(i / 3)];
    v.set(0, 0, 0);
    map.get(key(i)).forEach(n => { if (n.dot(own) > crease) v.add(n); });
    v.normalize();
    normals[i * 3] = v.x; normals[i * 3 + 1] = v.y; normals[i * 3 + 2] = v.z;
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  geo.userData.halfH = -bb.min.y;                                   // to rest the stone on a surface
  geo.userData.len = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z); // longest flat size
  return geo;
}

const STONE_VARIANTS = 10;
const _stoneGeos = {};
function getStoneGeometries(style) {
  if (!_stoneGeos[style]) {
    _stoneGeos[style] = [];
    // skip shapes that came out as thin shards
    for (let seed = 1; _stoneGeos[style].length < STONE_VARIANTS && seed < 80; seed++) {
      const g = makeStoneGeometry(style, seed);
      const s = new THREE.Vector3(); g.boundingBox.getSize(s);
      if (Math.min(s.x, s.y, s.z) / Math.max(s.x, s.y, s.z) < 0.42) { g.dispose(); continue; }
      _stoneGeos[style].push(g);
    }
  }
  return _stoneGeos[style];
}

// User-chosen look (2026-12-07): Large 7-10 cm, Packed, Low pile
const STONE_SIZE = [0.07, 0.10];   // stone length range, m
const STONE_PACK = 0.4;            // how far each stone sinks into the ones below (0.25 loose - 0.55 tight)
const STONE_MOUND = 0.5;           // pile height factor (0.5 low, 1 normal, 1.6 high)

// One InstancedMesh per shape x tint: thousands of stones in a few draw calls
function stoneBatch() {
  const m = new Map();
  return {
    add(geo, mat, matrix) {
      const k = geo.uuid + mat.uuid;
      if (!m.has(k)) m.set(k, { geo, mat, list: [] });
      m.get(k).list.push(matrix.clone());
    },
    flush(group) {
      m.forEach(({ geo, mat, list }) => {
        const im = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach((mx, i) => im.setMatrixAt(i, mx));
        im.castShadow = true;
        im.receiveShadow = true;
        group.add(im);
      });
    }
  };
}
const _stQ = new THREE.Quaternion(), _stE = new THREE.Euler(), _stS = new THREE.Vector3(), _stP = new THREE.Vector3(), _stM = new THREE.Matrix4(), _stB = new THREE.Box3();

/* Pile stones on a flat surface (heater tray, wall-heater top, tower top).
 * opts: { shape: 'rect' | 'round', w, d (rect) or r (round), y (surface height), x, z (centre),
 *         style: 'rounded' | 'split', mound: pile height in the middle (m), seed }
 * A height map records the pile surface; each layer of stones rests on the layer below,
 * settles into its hollows and sinks in a little, so stones overlap and never float.
 */
function addStonePile(group, opts) {
  const o = Object.assign({ shape: 'rect', w: 0.3, d: 0.3, r: 0.15, y: 0, x: 0, z: 0, style: 'rounded', mound: 0.06, seed: 1 }, opts);
  const geos = getStoneGeometries(o.style), mats = getStoneMaterials(), batch = stoneBatch();
  const rnd = stoneRng(o.seed * 131 + 7), size = STONE_SIZE, avg = (size[0] + size[1]) / 2;
  const halfW = o.shape === 'round' ? o.r : o.w / 2, halfD = o.shape === 'round' ? o.r : o.d / 2, res = 0.006;
  const nx = Math.ceil(halfW * 2 / res) + 1, nz = Math.ceil(halfD * 2 / res) + 1, H = new Float32Array(nx * nz).fill(o.y);
  const inside = (x, z, m) => o.shape === 'round' ? Math.hypot(x, z) <= o.r - m : Math.abs(x) <= halfW - m && Math.abs(z) <= halfD - m;
  const edge = (x, z) => o.shape === 'round' ? Math.hypot(x, z) / o.r : Math.max(Math.abs(x) / halfW, Math.abs(z) / halfD);
  const cells = (x, z, rad, fn) => {
    const i0 = Math.max(0, Math.floor((x - rad + halfW) / res)), i1 = Math.min(nx - 1, Math.ceil((x + rad + halfW) / res));
    const j0 = Math.max(0, Math.floor((z - rad + halfD) / res)), j1 = Math.min(nz - 1, Math.ceil((z + rad + halfD) / res));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const d = Math.hypot(i * res - halfW - x, j * res - halfD - z) / rad;
      if (d <= 1) fn(i * nz + j, d);
    }
  };
  const passes = [1, 0.8, 0.58, 0.36, 0.2].slice(0, Math.min(5, Math.max(2, Math.round(2 + o.mound * STONE_MOUND * 30))));
  passes.forEach((reach, pi) => {
    const H0 = H.slice();                                   // this layer rests on the layer below only
    const cell = avg * (pi === 0 ? 0.6 : 0.7 + pi * 0.04), pts = [];
    for (let gx = -halfW; gx <= halfW; gx += cell)
      for (let gz = -halfD; gz <= halfD; gz += cell) pts.push([gx + (rnd() - 0.5) * cell * 0.9, gz + (rnd() - 0.5) * cell * 0.9]);
    pts.sort(() => rnd() - 0.5);
    pts.forEach(([x, z]) => {
      const len = size[0] + rnd() * (size[1] - size[0]);
      if (edge(x, z) > reach || !inside(x, z, len * 0.32)) return;
      if (pi > 0 && rnd() < 0.15) return;
      const geo = geos[Math.floor(rnd() * geos.length)], sc = len / geo.userData.len, tilt = o.style === 'rounded' ? 0.35 : 0.7;
      _stE.set((rnd() - 0.5) * tilt, rnd() * Math.PI * 2, (rnd() - 0.5) * tilt);
      _stQ.setFromEuler(_stE); _stS.setScalar(sc);
      _stM.compose(_stP.set(0, 0, 0), _stQ, _stS); _stB.copy(geo.boundingBox).applyMatrix4(_stM);
      const rad = Math.max(_stB.max.x - _stB.min.x, _stB.max.z - _stB.min.z) * 0.42;
      let mx = -1e9, sum = 0, cnt = 0;
      cells(x, z, rad * 0.75, k => { mx = Math.max(mx, H0[k]); sum += H0[k]; cnt++; });
      const base = cnt ? (sum / cnt) * 0.5 + mx * 0.5 : o.y;  // settle into the hollow
      const y = base - _stB.min.y - (_stB.max.y - _stB.min.y) * STONE_PACK;
      cells(x, z, rad, (k, d) => { H[k] = Math.max(H[k], y + _stB.max.y * (1 - 0.55 * d * d)); });
      _stM.compose(_stP.set(o.x + x, y, o.z + z), _stQ, _stS);
      batch.add(geo, mats[Math.floor(rnd() * mats.length)], _stM);
    });
  });
  batch.flush(group);
}

/* A tower heater packed with stones from bottom to top: two overlapping rings per row
 * (outer + inner) and a hidden dark filler in the middle, so no inner tube shows.
 * opts: { shape: 'round' (r) | 'rect' (half = half width), y0, y1, style, seed }
 */
function addStoneColumn(group, opts) {
  const o = Object.assign({ shape: 'round', r: 0.15, half: 0.17, y0: 0.1, y1: 0.9, style: 'rounded', seed: 1 }, opts);
  const geos = getStoneGeometries(o.style), mats = getStoneMaterials(), batch = stoneBatch();
  const rnd = stoneRng(o.seed * 211 + 5), size = STONE_SIZE, avg = (size[0] + size[1]) / 2, step = avg * (1 - STONE_PACK) * 0.75;
  const per = o.shape === 'round' ? 2 * Math.PI * o.r : 8 * o.half;
  const at = (t, inset) => {
    if (o.shape === 'round') { const a = t / per * Math.PI * 2, R = o.r - inset; return [Math.cos(a) * R, Math.sin(a) * R, a]; }
    const h = o.half - inset, s = (t / per) * 8 * o.half, seg = Math.floor(s / (2 * o.half)) % 4, u = s % (2 * o.half) - o.half;
    return seg === 0 ? [u, -h, 0] : seg === 1 ? [h, u, Math.PI / 2] : seg === 2 ? [-u, h, Math.PI] : [-h, -u, -Math.PI / 2];
  };
  for (let y = o.y0; y <= o.y1; y += step * 0.8) {
    [0, 1].forEach(ring => {
      const off = rnd() * avg, gap = step * (ring ? 1.25 : 1);
      for (let t = off; t < per + off - gap * 0.3; t += gap * (0.85 + rnd() * 0.3)) {
        const len = size[0] + rnd() * (size[1] - size[0]);
        const geo = geos[Math.floor(rnd() * geos.length)], sc = len / geo.userData.len;
        const [x, z, a] = at(t % per, ring ? len * 0.55 + avg * 0.6 : len * (o.shape === 'rect' ? 0.56 : 0.48));
        _stE.set((rnd() - 0.5) * 0.9, -a + (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.9);
        _stQ.setFromEuler(_stE); _stS.setScalar(sc);
        _stM.compose(_stP.set(x, y + (rnd() - 0.5) * step * 0.5, z), _stQ, _stS);
        batch.add(geo, mats[Math.floor(rnd() * mats.length)], _stM);
      }
    });
  }
  const inner = o.shape === 'round' ? o.r - avg * 1.25 : o.half - avg * 1.25;
  if (inner > 0.01) {
    const core = o.shape === 'round'
      ? new THREE.CylinderGeometry(inner, inner, o.y1 - o.y0, 16)
      : new THREE.BoxGeometry(inner * 2, o.y1 - o.y0, inner * 2);
    const cm = new THREE.Mesh(core, stoneFillerMat());
    cm.position.y = (o.y0 + o.y1) / 2;
    group.add(cm);
  }
  batch.flush(group);
}
let _stoneFiller = null;
function stoneFillerMat() { return _stoneFiller || (_stoneFiller = new THREE.MeshStandardMaterial({ color: 0x4b5057, roughness: 1 })); }
