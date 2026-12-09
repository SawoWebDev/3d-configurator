/* js/core/stone-rough.js
 * CORE: rough broken-granite surface for every sauna stone (user, 2026-12-08: the heater stones looked too smooth).
 * roughStonePositions(geo, seed) - pushes the vertices in and out with 3 sizes of noise (lumps, chips, grit).
 * roughStone(geo, seed)          - the same, plus matching normals. Give it a geometry fine enough (icosahedron detail 5+).
 * roughStoneMaterial(mat)        - matte, no sheen, with a pitted bump map; colour and colour map are kept.
 * Plain script (not an ES module): needs the global THREE. Load before stones.js and the heater modules.
 */
'use strict';

const roughHash = (x, y, z, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// 3D value noise, -1 .. 1
function roughNoise(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
  const fx = ease(x - ix), fy = ease(y - iy), fz = ease(z - iz);
  const at = (i, j, k) => roughHash(ix + i, iy + j, iz + k, s);
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), fx), mix(at(0, 1, 0), at(1, 1, 0), fx), fy),
             mix(mix(at(0, 0, 1), at(1, 0, 1), fx), mix(at(0, 1, 1), at(1, 1, 1), fx), fy), fz) * 2 - 1;
}
function roughStonePositions(geo, seed = 1) {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = v.clone().normalize();                       // same direction = same push, so the surface stays closed
    const lump = roughNoise(d.x * 2.2, d.y * 2.2, d.z * 2.2, seed);
    const chip = 1 - 2 * Math.abs(roughNoise(d.x * 4.5, d.y * 4.5, d.z * 4.5, seed + 1));   // ridged: sharp breaks
    const grit = roughNoise(d.x * 10, d.y * 10, d.z * 10, seed + 2);
    v.multiplyScalar(1 + 0.10 * lump + 0.055 * chip + 0.032 * grit);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  p.needsUpdate = true;
}
function roughStone(geo, seed = 1) {
  roughStonePositions(geo, seed);
  // normals: average the faces round each point, but keep sharp edges sharp
  const p = geo.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const faces = [], shared = new Map(), key = i => `${p.getX(i).toFixed(5)},${p.getY(i).toFixed(5)},${p.getZ(i).toFixed(5)}`;
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = new THREE.Vector3().subVectors(c, b).cross(a.sub(b)).normalize();
    faces.push(n);
    for (let j = 0; j < 3; j++) { const k = key(i + j); if (!shared.has(k)) shared.set(k, []); shared.get(k).push(n); }
  }
  const out = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const own = faces[Math.floor(i / 3)];
    v.set(0, 0, 0);
    shared.get(key(i)).forEach(n => { if (n.dot(own) > 0.72) v.add(n); });
    v.normalize().toArray(out, i * 3);
  }
  geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  return geo;
}

let roughBumpTex = null;
function roughStoneBump() {
  if (roughBumpTex) return roughBumpTex;
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  let n = 0;
  const r = () => roughHash(++n, 7, 3, 99);
  [[260, 5, 12, 0.35], [2600, 1.6, 4, 0.55], [16000, 0.6, 1.6, 0.7]].forEach(([count, lo, hi, alpha]) => {
    for (let i = 0; i < count; i++) {                      // pits (dark) and grains (light) of three sizes
      g.fillStyle = `rgba(${r() < 0.55 ? '0,0,0' : '255,255,255'},${alpha * r()})`;
      g.beginPath(); g.arc(r() * S, r() * S, lo + r() * (hi - lo), 0, 7); g.fill();
    }
  });
  roughBumpTex = new THREE.CanvasTexture(cv);
  roughBumpTex.wrapS = roughBumpTex.wrapT = THREE.RepeatWrapping;
  roughBumpTex.anisotropy = 4;
  return roughBumpTex;
}
function roughStoneMaterial(mat) {
  mat.bumpMap = roughStoneBump();
  mat.bumpScale = 3.5;
  mat.roughness = 0.96;
  mat.envMapIntensity = Math.min(mat.envMapIntensity, 0.35);
  mat.flatShading = false;
  mat.needsUpdate = true;
  return mat;
}
