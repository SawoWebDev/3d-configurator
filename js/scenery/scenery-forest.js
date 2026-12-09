/* js/modules/scenery-forest.js
 * MODULE 05 (2/3): buildForestScenery - used by Green Forest and Autumn Forest.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// ---- Forest (Green / Autumn: same layout, colours from cfg.pal) -------
function buildForestScenery(cfg) {
  const p = cfg.pal;
  const g = new THREE.Group();
  const rng = scnRng(p.seed);
  g.add(scnSkyDome(cfg.skyTop, cfg.skyHorizon));
  g.add(scnGround(cfg, p.ground, p.speckles, p.seed + 4));

  // Distant rolling hills covered in woods
  const hillColors = p.hills;
  g.add(scnTerrainRing(29, {
    rIn: 62, rOut: 112, base: 3, peak: 12, rough: 2.5,
    colorAt: (c, h, r) => c.set(hillColors[Math.floor(r() * hillColors.length)]).multiplyScalar(0.8 + r() * 0.3)
  }));

  // Stone path from the cabin door toward the front
  const slabs = [];
  for (let i = 0; i < 16; i++) {
    const z = 2.1 + i * 0.62;
    const x = Math.sin(i * 0.45) * 0.55 + (rng() - 0.5) * 0.12;
    slabs.push({ x, y: 0.012, z, ry: (rng() - 0.5) * 0.6, sx: 0.55 + rng() * 0.2, sy: 1, sz: 0.4 + rng() * 0.12 });
  }
  g.add(scnInstanced(new THREE.CylinderGeometry(0.5, 0.5, 0.03, 9), new THREE.MeshStandardMaterial({ color: 0x9a958c, roughness: 0.95, flatShading: true }), slabs, false));

  // Trees: broadleaf (brown trunk) and birches (white trunk); crown colours from the palette
  const birchTex = scnCanvasTex(64, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e9e6dc'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a2622';
    for (let i = 0; i < 40; i++) ctx.fillRect(rng() * w, rng() * h, 6 + rng() * 22, 2 + rng() * 4);
  });
  const pts = scnScatter(rng, 210, 12, 62, (x, z) => Math.abs(x) < 2.6 && z > 0 && z < 13);
  const mapleTrunks = [], birchTrunks = [], crowns = [];
  const mapleCols = p.maple;
  const birchCols = p.birch;
  pts.forEach(([x, z]) => {
    const birch = rng() < 0.4;
    const s = 0.8 + rng() * 0.8;
    const th = (birch ? 5.2 : 3.6) * s;
    (birch ? birchTrunks : mapleTrunks).push({ x, y: th / 2, z, sx: s, sy: th, sz: s });
    const cols = birch ? birchCols : mapleCols;
    const blobs = birch ? 3 : 4;
    for (let b = 0; b < blobs; b++) {
      const r = (birch ? 1.1 : 1.6) * s * (0.75 + rng() * 0.4);
      crowns.push({
        x: x + (rng() - 0.5) * 1.6 * s, y: th + (birch ? 0.2 : 0.6) * s + b * (birch ? 0.9 : 0.5) * s, z: z + (rng() - 0.5) * 1.6 * s,
        rx: rng() * 3, ry: rng() * 3, sx: r, sy: r * (birch ? 1.3 : 0.9), sz: r,
        color: cols[Math.floor(rng() * cols.length)]
      });
    }
  });
  g.add(scnInstanced(new THREE.CylinderGeometry(0.17, 0.24, 1, 7), new THREE.MeshStandardMaterial({ color: 0x4b3424, roughness: 1 }), mapleTrunks));
  g.add(scnInstanced(new THREE.CylinderGeometry(0.11, 0.14, 1, 7), new THREE.MeshStandardMaterial({ map: birchTex, roughness: 0.9 }), birchTrunks));
  g.add(scnInstanced(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }), crowns));

  // Low shrubs and grass clumps
  const shrubs = scnScatter(rng, 70, 4.5, 25, (x, z) => Math.abs(x) < 1.6 && z > 0 && z < 13).map(([x, z]) => {
    const s = 0.25 + rng() * 0.35;
    return { x, y: s * 0.5, z, ry: rng() * 3, sx: s * 1.4, sy: s, sz: s * 1.2, color: p.shrubs[Math.floor(rng() * p.shrubs.length)] };
  });
  g.add(scnInstanced(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true }), shrubs));
  return g;
}
