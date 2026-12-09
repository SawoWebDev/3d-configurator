/* js/modules/heater-sawo30-round.js
 * MODULE: SAWO30 Round floor heater - ONLY the user's real SAWO CAD model (GLB). No hand-made / procedural model (user, 2026-12-08:
 * "the heater is from the glb file, not the earlier one").
 *   Source: assets/glb/SAWO 30 BLACK 5HE UL ROUND STONE.glb (303 MB, 10.5 M triangles - too heavy for the web).
 *   Web copy: assets/glb/sawo30-round-web.glb (8.5 MB, KHR_mesh_quantization: positions to 0.01 mm), made from it without changing its shape: centred on the heater axis,
 *   floor at y = 0, metres, badge toward +Z; the stone pile is cut to the outer layer you can see and simplified (5 mm grid,
 *   ~295 k triangles, vertex colours); parts grouped into named meshes: casing, body, rods, elements, feet, bolts, badge,
 *   guard_wood, guard_steel, collar, stones. The CAD has no materials, so they are set here by part name.
 * buildSawo30RoundHeater(stoneStyle, kw, guard) returns a group standing on y = 0. Until the GLB has loaded the group is empty;
 * when it is ready the event 'sawo30-ready' fires and the sauna is rebuilt. If it cannot load, nothing is shown (console warning).
 * Pages outside the project root set window.SAWO30_GLB_BASE (e.g. '../' in concepts/), or hand over the file itself as an
 * ArrayBuffer in window.SAWO30_GLB_DATA (concepts/sawo30-round-render.html embeds it, so it also works opened as a file).
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// Sizes follow the CAD model (one size for every kW): casing 286 mm across, guard rail 592 mm across, 1.40 m with the top rods.

// ---- Real CAD model (GLB) -----------------------------------------------------------------------------
const SAWO30_GLB = { file: 'assets/heaters/sawo30-round/sawo30-round-web.glb', state: 'idle', root: null };
function sawo30LoadGlb() {
  if (SAWO30_GLB.state !== 'idle') return;
  SAWO30_GLB.state = 'loading';
  import('three/addons/loaders/GLTFLoader.js')
    .then(({ GLTFLoader }) => window.SAWO30_GLB_DATA
      ? new Promise((ok, fail) => new GLTFLoader().parse(window.SAWO30_GLB_DATA, '', ok, fail))   // embedded copy
      : new GLTFLoader().loadAsync((window.SAWO30_GLB_BASE || '') + SAWO30_GLB.file))
    .then(gltf => {
      SAWO30_GLB.root = sawo30Dress(gltf.scene);
      SAWO30_GLB.state = 'ready';
      window.dispatchEvent(new Event('sawo30-ready'));
    })
    .catch(err => { SAWO30_GLB.state = 'failed'; console.warn('SAWO30 Round GLB could not be loaded:', err); window.dispatchEvent(new Event('sawo30-ready')); });
}
// materials by part name (the CAD file has none)
function sawo30Dress(root) {
  const black = new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 0.46, metalness: 0.5 });
  const satin = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.62, metalness: 0.3 });
  const steel = typeof brushedSteelMat !== 'undefined' ? brushedSteelMat : new THREE.MeshStandardMaterial({ color: 0xc8cbd0, roughness: 0.28, metalness: 0.92 });
  const element = new THREE.MeshStandardMaterial({ color: 0x4a4a4e, roughness: 0.4, metalness: 0.75 });
  const badge = new THREE.MeshStandardMaterial({ map: sawo30BadgeTex(), roughness: 0.35, metalness: 0.35, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  const wood = typeof createWoodMaterial === 'function' ? createWoodMaterial('cedar', 'horizontal', 1, 1) : new THREE.MeshStandardMaterial({ color: 0xa8683e, roughness: 0.7 });
  const stones = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const MAT = { casing: black, body: black, feet: satin, rods: steel, bolts: steel, guard_steel: steel, collar: steel, elements: element, badge, guard_wood: wood, stones };
  root.traverse(o => {
    if (!o.isMesh) return;
    const name = o.name || (o.parent && o.parent.name);
    o.material = MAT[name] || black;
    o.userData.sawo30Part = name;
    o.castShadow = name !== 'badge'; o.receiveShadow = true;
  });
  return root;
}
window.addEventListener('sawo30-ready', () => {        // put the loaded GLB into the sauna
  if (typeof buildSauna === 'function' && typeof state !== 'undefined' && state.heaterId === 'sawo30') buildSauna();
});

// Heights on the tower (from the product photo proportions)
// Small SAWO badge (silver frame, red field, white letters)
const sawo30BadgeTex = (() => {
  let tex = null;
  return () => {
    if (tex) return tex;
    const cv = document.createElement('canvas'); cv.width = 200; cv.height = 130;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 200, 130); g.addColorStop(0, '#e4e6e9'); g.addColorStop(0.5, '#a9adb3'); g.addColorStop(1, '#d6d8dc');
    c.fillStyle = g; c.fillRect(0, 0, 200, 130);
    c.fillStyle = '#b3141b'; c.fillRect(12, 12, 176, 106);
    c.fillStyle = '#ffffff'; c.font = 'bold 54px Arial, Helvetica, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('SAWO', 100, 60);
    c.font = 'bold 13px Arial, Helvetica, sans-serif'; c.fillText('FINLAND', 100, 100);
    tex = new THREE.CanvasTexture(cv);
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
})();

function buildSawo30RoundHeater(stoneStyle, kw, guard) {
  const g = new THREE.Group();
  g.name = 'sawo30-round';
  if (SAWO30_GLB.state !== 'ready') { sawo30LoadGlb(); return g; }   // empty until the GLB is ready (then the sauna is rebuilt)
  const m = SAWO30_GLB.root.clone(true);                 // geometry and materials are shared with the loaded GLB
  m.traverse(o => {
    const part = o.userData.sawo30Part;
    if (part === 'guard_wood' || part === 'guard_steel') o.visible = !!guard;   // Heater Guard Rail: optional
    if (part === 'collar') o.visible = false;              // integration collar: not offered (yet)
  });
  g.add(m);
  return g;
}
