/* js/core/textures.js
 * CORE: procedural wood and stone canvas textures.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 3. PROCEDURAL WOOD & STONE TEXTURE GENERATOR
// =========================================================================
const textureCache = new Map();

function getWoodTexture(speciesKey, orientation = 'horizontal') {
  const cacheKey = `${speciesKey}_${orientation}`;
  if (textureCache.has(cacheKey)) return textureCache.get(cacheKey);

  const spec = WOOD_SPECIES[speciesKey] || WOOD_SPECIES.aspen;
  const texCanvas = document.createElement('canvas');
  texCanvas.width = 512;
  texCanvas.height = 512;
  const ctx = texCanvas.getContext('2d');

  // Base wood fill
  ctx.fillStyle = spec.baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle wood grain fibers
  const isHoriz = orientation === 'horizontal';
  const plankCount = 8;
  const plankSize = 512 / plankCount;

  for (let p = 0; p < plankCount; p++) {
    const offset = p * plankSize;
    // Slight tone variation per board
    ctx.fillStyle = p % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    if (isHoriz) {
      ctx.fillRect(0, offset, 512, plankSize);
    } else {
      ctx.fillRect(offset, 0, plankSize, 512);
    }

    // Fine grain lines inside each plank
    for (let g = 0; g < 18; g++) {
      ctx.strokeStyle = g % 3 === 0 ? spec.highlightHex : spec.grainHex;
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 1 + (g % 2);
      ctx.beginPath();
      const posInPlank = ((g * 19 + p * 37) % (plankSize - 6)) + 3;
      if (isHoriz) {
        ctx.moveTo(0, offset + posInPlank);
        ctx.bezierCurveTo(170, offset + posInPlank + Math.sin(p + g) * 2.5, 340, offset + posInPlank - Math.cos(p) * 2.5, 512, offset + posInPlank);
      } else {
        ctx.moveTo(offset + posInPlank, 0);
        ctx.bezierCurveTo(offset + posInPlank + Math.sin(p + g) * 2.5, 170, offset + posInPlank - Math.cos(p) * 2.5, 340, offset + posInPlank, 512);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1.0;

    // Tongue-and-groove shadow seam
    ctx.fillStyle = 'rgba(18, 10, 5, 0.42)';
    if (isHoriz) {
      ctx.fillRect(0, offset, 512, 2.5);
      ctx.fillStyle = 'rgba(255, 235, 210, 0.12)';
      ctx.fillRect(0, offset + 2.5, 512, 1.5);
    } else {
      ctx.fillRect(offset, 0, 2.5, 512);
      ctx.fillStyle = 'rgba(255, 235, 210, 0.12)';
      ctx.fillRect(offset + 2.5, 0, 1.5, 512);
    }
  }

  const texture = new THREE.CanvasTexture(texCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  textureCache.set(cacheKey, texture);
  return texture;
}

function createWoodMaterial(speciesKey, orientation = 'horizontal', repeatX = 1.5, repeatY = 1.5) {
  const baseTex = getWoodTexture(speciesKey, orientation);
  const tex = baseTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(repeatX, repeatY);
  const spec = WOOD_SPECIES[speciesKey] || WOOD_SPECIES.aspen;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: spec.roughness,
    metalness: 0.04,
  });
}

// Cabin walls and ceiling. Hemlock uses the user's photo texture (js/modules/hemlock-wall-img.js); other woods stay
// procedural. The image has 24 boards = 3 procedural tiles of 8, so repeat / 3 keeps the board width as before.
// It is 3248 x 2000 (seamless left-right), so along the grain it spans 3 * 3248 / 2000 tiles.
const HEMLOCK_TILES_ALONG = 3 * 3248 / 2000;
let hemlockWallTex = null;
function createWallMaterial(speciesKey, orientation = 'horizontal', repeatX = 1.5, repeatY = 1.5) {
  if (speciesKey !== 'hemlock' || !hemlockWallTex) return createWoodMaterial(speciesKey, orientation, repeatX, repeatY);
  const tex = hemlockWallTex.clone();
  if (orientation === 'vertical') { tex.rotation = Math.PI / 2; tex.repeat.set(repeatY / HEMLOCK_TILES_ALONG, repeatX / 3); }
  else tex.repeat.set(repeatX / HEMLOCK_TILES_ALONG, repeatY / 3);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: WOOD_SPECIES.hemlock.roughness, metalness: 0.04 });
}
// Wall and ceiling BOARDS, matched to the SAWO cabin renders (user, 2026-12-08): paler oak, a shadow groove on every
// 8.5 cm board. Sizes are real metres. Trim (posts, cap, frames) keeps createWallMaterial(), without grooves.
const HEMLOCK_BOARD_M = 0.085, HEMLOCK_TILE_H = 24 * HEMLOCK_BOARD_M, HEMLOCK_TILE_W = HEMLOCK_TILE_H * 3248 / 2000;
let hemlockPanelTex = null;
function createPanelMaterial(speciesKey, orientation, widthM, heightM, bottomM = 0) {
  if (speciesKey !== 'hemlock' || !hemlockPanelTex) return createWoodMaterial(speciesKey, orientation, widthM / 0.56, heightM / 0.56);
  const tex = hemlockPanelTex.clone();
  if (orientation === 'vertical') { tex.rotation = Math.PI / 2; tex.repeat.set(heightM / HEMLOCK_TILE_W, widthM / HEMLOCK_TILE_H); }
  else { tex.repeat.set(widthM / HEMLOCK_TILE_W, heightM / HEMLOCK_TILE_H); tex.offset.y = bottomM / HEMLOCK_TILE_H; }   // boards level across pieces
  return new THREE.MeshStandardMaterial({ map: tex, roughness: WOOD_SPECIES.hemlock.roughness, metalness: 0.04 });
}
// From the loaded image: [trim texture, board texture]. Colour gains bring it to the wood of the SAWO renders.
function prepareHemlock(img) {
  const W = img.width, H = img.height;
  const canvas = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return cv; };
  const trim = canvas(), tc = trim.getContext('2d', { willReadFrequently: true });
  tc.drawImage(img, 0, 0);
  const data = tc.getImageData(0, 0, W, H), d = data.data;
  for (let i = 0; i < d.length; i += 4) { d[i] *= 1.04; d[i + 1] *= 1.13; d[i + 2] *= 1.21; }
  tc.putImageData(data, 0, 0);
  const panel = canvas(), c = panel.getContext('2d'), step = H / 24;
  c.drawImage(trim, 0, 0);
  const band = (y, h, style) => { c.fillStyle = style; c.fillRect(0, y, W, h); };
  for (let i = 0; i < 24; i++) {                                   // each board a slightly different tone
    const v = Math.sin(i * 12.9898) * 43758.5453, k = v - Math.floor(v) - 0.5;
    band(i * step, step, k > 0 ? `rgba(255,238,210,${k * 0.14})` : `rgba(70,45,22,${-k * 0.18})`);
  }
  for (let i = 0; i <= 24; i++) {                                  // 0 and 24 are the two halves of the wrap-around groove
    const y = Math.round(i * step);
    band(y - 9, 6, 'rgba(60,36,18,0.22)');
    band(y - 3, 6, 'rgba(48,28,12,0.78)');
    band(y + 3, 4, 'rgba(255,232,196,0.38)');
  }
  return [trim, panel].map(cv => {
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    return tex;
  });
}
// Hemlock wall texture: assets/timbers/hemlock-wall.jpg, fetched only while Hemlock is the selected timber (js/core/lazy.js).
const HEMLOCK_WALL_IMG = 'assets/timbers/hemlock-wall.jpg';
let hemlockLoaded = false;
function loadHemlockWall() {
  return new Promise((ok, fail) => new THREE.ImageLoader().load(HEMLOCK_WALL_IMG, img => {
    [hemlockWallTex, hemlockPanelTex] = prepareHemlock(img);
    hemlockLoaded = true;
    ok();
  }, undefined, () => fail(new Error('Could not load ' + HEMLOCK_WALL_IMG))));
}

// Door handle bars: fine lengthwise grain in the three finishes of the SAWO handle render.
const DOOR_HANDLE_FINISH = { natural: ['#a68a55', '#7d6334', '#c2a974'], white: ['#e4ded3', '#c9bfae', '#f4f0e9'], dark: ['#1f1412', '#0d0807', '#33221d'] };
function doorHandleTex(finish) {
  const key = 'handle_' + finish;
  if (textureCache.has(key)) return textureCache.get(key);
  const [base, grain, light] = DOOR_HANDLE_FINISH[finish] || DOOR_HANDLE_FINISH.natural;
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = base; c.fillRect(0, 0, 128, 512);
  c.globalAlpha = 0.22;
  for (let i = 0; i < 46; i++) {
    const x = (i * 47) % 128, wob = Math.sin(i * 1.7) * 5;
    c.strokeStyle = i % 3 ? grain : light; c.lineWidth = 1 + (i % 3);
    c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + wob, 170, x - wob, 340, x, 512); c.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  textureCache.set(key, tex);
  return tex;
}

// What polished door hardware reflects: bright around the horizon (the flat hinge faces are seen from above and below),
// with dark and white bands so it reads as mirror metal and not as grey paint.
let stainlessEnv = null;
function stainlessEnvTex() {
  if (stainlessEnv) return stainlessEnv;
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 256);
  [[0, '#ffffff'], [0.3, '#9aa2ab'], [0.4, '#ffffff'], [0.47, '#e8edf2'], [0.53, '#7d858e'], [0.6, '#f4f6f8'], [0.7, '#c3c9cf'], [0.8, '#59606a'], [1, '#8b9198']]
    .forEach(([at, col]) => gr.addColorStop(at, col));
  c.fillStyle = gr; c.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 64) {
    c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(x, 0, 12, 256);
    c.fillStyle = 'rgba(40,46,54,0.45)'; c.fillRect(x + 30, 40, 10, 180);
  }
  stainlessEnv = new THREE.CanvasTexture(cv);
  stainlessEnv.mapping = THREE.EquirectangularReflectionMapping; stainlessEnv.colorSpace = THREE.SRGBColorSpace;
  return stainlessEnv;
}

// Roof sheet: one plywood-like piece with flowing wood streaks and no board lines (user, 2026-12-08). Made from noise,
// 3.2 x 3.2 m of wood, which is bigger than any room, so nothing repeats. Colour matches the hemlock top frame.
let woodSheet = null;
function woodSheetTex() {
  if (woodSheet) return woodSheet;
  const N = 2048, M = N / 3.2;                                  // px, px per metre
  const hash = (i, j) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), d = img.data;
  const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let py = 0, k = 0; py < N; py++) {
    const y = py / M;
    for (let px = 0; px < N; px++, k += 4) {
      const x = px / M;                                          // metres; the grain runs along x
      const w = y + (noise(x / 0.9, y / 0.45) - 0.5) * 0.16 + (noise(x / 0.28 + 31, y / 0.16) - 0.5) * 0.035;   // gentle flow
      const broad = noise(x / 1.6 + 7, w / 0.17) - 0.5;
      const band = noise(x / 0.85 + 3, w / 0.036);
      const line = step(0.56, 0.82, noise(x / 0.6 + 11, w / 0.012));        // thin darker growth streaks
      const light = step(0.6, 0.85, noise(x / 0.7 + 23, w / 0.019));
      const pore = noise(x / 0.02, y / 0.0022) - 0.5;
      const tone = broad * 22 + (band - 0.5) * 30 - line * 24 * (0.4 + band * 0.6) + light * 17 + pore * 14;
      d[k] = 174 + tone; d[k + 1] = 147 + tone * 0.97; d[k + 2] = 114 + tone * 0.85; d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  woodSheet = new THREE.CanvasTexture(cv);
  woodSheet.colorSpace = THREE.SRGBColorSpace; woodSheet.anisotropy = 8;
  return woodSheet;
}
function createSheetMaterial(speciesKey, widthM, depthM) {
  if (speciesKey !== 'hemlock') return createWoodMaterial(speciesKey, 'horizontal', widthM, depthM);
  const tex = woodSheetTex().clone();
  tex.needsUpdate = true;
  tex.repeat.set(widthM / 3.2, depthM / 3.2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: WOOD_SPECIES.hemlock.roughness, metalness: 0.04 });
}

// Shared Architectural Materials
const exteriorWallMat = new THREE.MeshStandardMaterial({
  color: 0x232833,
  roughness: 0.82,
  metalness: 0.08,
});

const darkTileFloorMat = new THREE.MeshStandardMaterial({
  color: 0x1b1f27,
  roughness: 0.45,
  metalness: 0.15,
});

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0xdff2f8,
  transparent: true,
  opacity: 0.28,
  roughness: 0.08,
  metalness: 0.05,
  transmission: 0.55,
  ior: 1.5,
  depthWrite: false,
});

const brushedSteelMat = new THREE.MeshStandardMaterial({
  color: 0xb9c2ce,
  roughness: 0.28,
  metalness: 0.85,
});

const darkCageMat = new THREE.MeshStandardMaterial({
  color: 0x1c2026,
  roughness: 0.42,
  metalness: 0.78,
});

const saunaStoneMat = new THREE.MeshStandardMaterial({
  color: 0x3b3f46,
  roughness: 0.88,
  metalness: 0.08,
});

const soapstoneMat = new THREE.MeshStandardMaterial({
  color: 0x5c646d,
  roughness: 0.52,
  metalness: 0.12,
});

const dragonfireRedMat = new THREE.MeshStandardMaterial({
  color: 0xb92b27,
  emissive: 0x3a0806,
  roughness: 0.35,
  metalness: 0.65,
});

const matteBlackMetalMat = new THREE.MeshStandardMaterial({
  color: 0x16191e,
  roughness: 0.45,
  metalness: 0.72,
});
