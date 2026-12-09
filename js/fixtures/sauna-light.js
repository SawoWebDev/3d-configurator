/* js/modules/sauna-light.js
 * MODULE: wall sauna light - half-round slatted wooden shade over a frosted lamp, with a warm glow on the wall.
 * Modelled on the user's SAWO renders (2026-12-08): 11 slats, the middle one set apart by two wider light gaps,
 * recessed half-disc boards top and bottom, three finishes.
 * Size from the user: 150 x 110 mm (5.91 x 4.33 in), read as width x depth; the 285 mm height follows the render's proportions.
 * TODO (ask the user): confirm the height and give the article number.
 * buildSaunaLight(finish, on, dim) -> group; back on z = 0 (wall), faces +Z, centred on y = 0.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

const SAUNA_LIGHT = { r: 0.125, h: 0.47, slats: 11, slatW: 0.0305, midW: 0.0205, slatT: 0.008 };
const SAUNA_LIGHT_SIZE = { w: 0.150, d: 0.110, h: 0.285 };   // real size; SAUNA_LIGHT above is the shape it is drawn in, then scaled
const SAUNA_LIGHT_FINISHES = {
  golden:  { name: 'Golden',  base: '#c49a58', grain: '#9c7236', light: '#d8b476' },
  natural: { name: 'Natural', base: '#d3b883', grain: '#b0935c', light: '#e4cd9d' },
  white:   { name: 'White',   base: '#e9e6df', grain: '#d2cdc2', light: '#f6f4ef' }
};

const _saunaLightCache = {};
function saunaLightWood(finish) {
  if (_saunaLightCache[finish]) return _saunaLightCache[finish];
  const f = SAUNA_LIGHT_FINISHES[finish], r = stoneRng(finish.length * 41 + 9);
  const c = document.createElement('canvas'); c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = f.base; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 150; i++) {                       // long vertical grain
    const x = r() * 256, w = 0.6 + r() * r() * 9;
    g.strokeStyle = r() < 0.6 ? f.grain : f.light; g.globalAlpha = 0.12 + r() * 0.3; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, -10);
    g.bezierCurveTo(x + (r() - 0.5) * 18, 170, x + (r() - 0.5) * 18, 340, x + (r() - 0.5) * 12, 522); g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  // each slat takes its own strip of the grain; a faint self-light keeps the finish colour true next to the lamp
  const mats = [0, 1, 2].map(i => {
    const m = map.clone(); m.needsUpdate = true; m.repeat.set(0.28, 1); m.offset.set(i * 0.33, i * 0.21);
    const face = new THREE.MeshStandardMaterial({ map: m, roughness: 0.62, emissive: 0xffffff, emissiveMap: m, emissiveIntensity: 0.04 });
    const side = face.clone(); side.color.setScalar(0.42);            // slat edges in shadow, so each slat reads on its own
    return { face, side };
  });
  return (_saunaLightCache[finish] = mats);
}

let _saunaGlowTex = null;
function saunaLightGlowTex() {
  if (_saunaGlowTex) return _saunaGlowTex;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,196,112,1)'); gr.addColorStop(0.35, 'rgba(255,170,80,0.5)');
  gr.addColorStop(0.7, 'rgba(255,150,60,0.14)'); gr.addColorStop(1, 'rgba(255,140,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  _saunaGlowTex = new THREE.CanvasTexture(c); _saunaGlowTex.colorSpace = THREE.SRGBColorSpace;
  return _saunaGlowTex;
}

function buildSaunaLight(finish, on, dim) {
  const L = SAUNA_LIGHT, g = new THREE.Group(), mats = saunaLightWood(SAUNA_LIGHT_FINISHES[finish] ? finish : 'golden');
  g.name = 'saunaLight';
  const body = new THREE.Group(), S = SAUNA_LIGHT_SIZE;
  body.scale.set(S.w / (2 * L.r), S.h / L.h, S.d / L.r);
  g.add(body);
  const mesh = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; body.add(m); return m; };
  const R = L.r - L.slatT / 2, mid = (L.slats - 1) / 2, end = 83 * Math.PI / 180;

  // slats round the half circle
  for (let i = 0; i < L.slats; i++) {
    const a = (i - mid) / mid * end, w = i === mid ? L.midW : L.slatW;
    const { face, side } = mats[i % 3];
    mesh(new THREE.BoxGeometry(w, L.h, L.slatT), [side, side, face, face, face, face], Math.sin(a) * R, 0, Math.cos(a) * R).rotation.y = a;
  }
  // half-disc boards, recessed from the ends, with a cable notch at the back
  const ri = L.r - L.slatT - 0.001, s = new THREE.Shape();
  s.moveTo(ri, 0); s.absarc(0, 0, ri, 0, Math.PI, false);
  s.lineTo(-0.062, 0); s.absarc(-0.045, 0, 0.017, Math.PI, 0, true); s.closePath();
  const board = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 28 });
  board.rotateX(Math.PI / 2);                            // shape +y -> +z (out from the wall), thickness downward
  mesh(board, mats[1].face, 0, L.h / 2 - 0.016, 0);
  mesh(board.clone(), mats[1].face, 0, -L.h / 2 + 0.050, 0);

  // lamp: wall base + frosted glass
  const base = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.5, metalness: 0.4 });
  mesh(new THREE.BoxGeometry(0.07, 0.25, 0.016), base, 0, 0, 0.008);
  const glass = new THREE.MeshBasicMaterial({ color: on ? new THREE.Color(1.0, 0.78, 0.46).multiplyScalar(0.8 + dim * 1.6) : new THREE.Color(0x9a9ea4) });
  mesh(new THREE.CapsuleGeometry(0.038, 0.17, 6, 20), glass, 0, 0, 0.052).castShadow = false;

  if (on) {
    // soft warm glow on the wall around and behind the shade
    const halo = (w, h, y, opacity) => {
      const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: saunaLightGlowTex(), transparent: true, opacity: opacity * dim, blending: THREE.AdditiveBlending, depthWrite: false }), 0, y, 0.0015);
      m.castShadow = false;
      g.add(m);                                            // the glow keeps its own size, not the shade's scale
    };
    halo(0.74, 0.96, 0, 0.7);
    halo(0.32, 0.38, S.h / 2 + 0.012, 0.75);
    halo(0.32, 0.38, -S.h / 2 - 0.012, 0.75);
  }
  return g;
}
