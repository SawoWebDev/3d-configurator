/* js/ui/cad-dimensions.js
 * UI: CAD dimension lines and sprite labels in the 3D view.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 6. CAD DIMENSION LINES & SPRITE LABELS
// =========================================================================
// Entrance animation (once, after loading): each line grows from its middle while its number counts up.
const DIM_INTRO = { delay: 0.5, stagger: 0.18, grow: 1.5, cap: 0.06 };   // seconds; cap = half length of the T end (m)
let dimIntroTime = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1e3 : 0;
let dimIntroLast = null;
// restart the grow-in (each line from its middle, numbers counting up) when the dimensions are switched on (user 2026-12-10)
function dimReplayIntro() { if (dimIntroTime < 1e3) dimIntroTime = DIM_INTRO.delay - 0.05; }
let dimLines = [];
const DIM_LINE_COLOR = 0x5a3516;   // dark brown lines (user 2026-12-10)
const DIM_LABEL_ORDER = 20;        // labels render after the lines (renderOrder 0), so they stay in front

function drawDimensionLabel(c, text) {
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);

  // dark brown pill, white text (user 2026-12-10)
  ctx.fillStyle = '#5a3516';
  ctx.beginPath();
  ctx.roundRect(16, 10, 224, 44, 12);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 21px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 33);
}

// flatTurn: null = label that always faces the camera (height); a number = label lying on the ground, turned by that angle.
function createDimensionLabel(flatTurn) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;                    // stays sharp when seen at a low angle
  if (flatTurn === null) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: true, depthWrite: false, transparent: true }));   // depth-tested: the room hides it when it is behind a wall (user 2026-12-10)
    sprite.scale.set(0.68, 0.17, 1);
    sprite.renderOrder = DIM_LABEL_ORDER;   // drawn after the lines, so a line never crosses the label
    return sprite;
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.19),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
  mesh.rotation.set(-Math.PI / 2, 0, flatTurn);
  mesh.renderOrder = DIM_LABEL_ORDER;
  return mesh;
}

function addDimLine(p1, p2, axisName, valueCm, labelOffset, flatTurn = null) {
  const lineMat = new THREE.LineBasicMaterial({ color: DIM_LINE_COLOR });
  const segment = () => {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), lineMat);
    line.frustumCulled = false;            // its points move every frame
    dimsGroup.add(line);
    return line;
  };
  const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
  const sprite = createDimensionLabel(flatTurn);
  sprite.position.copy(mid).add(labelOffset);
  dimsGroup.add(sprite);

  const dim = { p1, p2, mid, flat: flatTurn !== null, axisName, valueCm, sprite, line: segment(), caps: [segment(), segment()], shown: null };
  dimLines.push(dim);
}

function setSegment(line, a, b) {
  const pos = line.geometry.attributes.position;
  pos.setXYZ(0, a.x, a.y, a.z);
  pos.setXYZ(1, b.x, b.y, b.z);
  pos.needsUpdate = true;
}

// Called every frame (js/main.js): grows the lines. Ground lines (W, D) have flat T ends; the height's face the camera.
function updateDimensions() {
  const now = performance.now() / 1000;
  // The intro clock starts only when index.html has finished the loading fade-in (window.introGo).
  // Capped step, so a slow first frame (shader compile) does not skip the animation.
  if (window.introGo && dimIntroLast !== null) dimIntroTime += Math.min(now - dimIntroLast, 0.05);
  dimIntroLast = now;

  dimLines.forEach((d, i) => {
    const t = Math.min(1, Math.max(0, (dimIntroTime - DIM_INTRO.delay - i * DIM_INTRO.stagger) / DIM_INTRO.grow));
    const e = 1 - Math.pow(1 - t, 3);
    const a = d.mid.clone().lerp(d.p1, e);
    const b = d.mid.clone().lerp(d.p2, e);
    const side = d.flat ? new THREE.Vector3(0, 1, 0) : camera.position.clone().sub(d.mid);
    const cap = d.p2.clone().sub(d.p1).cross(side).normalize().multiplyScalar(DIM_INTRO.cap);

    setSegment(d.line, a, b);
    [a, b].forEach((end, k) => setSegment(d.caps[k], end.clone().add(cap), end.clone().sub(cap)));
    d.line.visible = d.caps[0].visible = d.caps[1].visible = d.sprite.visible = t > 0;
    d.sprite.material.opacity = Math.min(1, t * 4);

    // label follows the unit picked in the Room tab (mm / m, `dimUnit` in events.js)
    const cm = d.valueCm * e;
    const txt = `${d.axisName}: ${typeof dimUnit !== 'undefined' && dimUnit === 'm' ? (cm / 100).toFixed(2) + ' m' : Math.round(cm * 10) + ' mm'}`;
    if (txt !== d.shown) {
      d.shown = txt;
      drawDimensionLabel(d.sprite.material.map.image, txt);
      d.sprite.material.map.needsUpdate = true;
    }
  });
}

function buildCadDimensions(W, D, H, wallT, heaterX, heaterZ) {
  const halfW = W / 2;
  const halfD = D / 2;
  const outOffset = wallT + 0.22;
  dimLines = [];

  // Width Dimension (Front). Compact rooms have a 0.35 m entry step in front: the line and its label sit beyond it.
  const wOffset = state.frontStyle === 'compact' ? 0.35 + 0.14 : outOffset;
  addDimLine(
    new THREE.Vector3(-halfW, 0.03, halfD + wOffset),
    new THREE.Vector3(halfW, 0.03, halfD + wOffset),
    'W', state.width,
    new THREE.Vector3(0, 0, 0.17), 0
  );

  // Depth Dimension (Left Side: the side seen on load)
  addDimLine(
    new THREE.Vector3(-halfW - outOffset, 0.03, -halfD),
    new THREE.Vector3(-halfW - outOffset, 0.03, halfD),
    'D', state.depth,
    new THREE.Vector3(-0.17, 0, 0), -Math.PI / 2
  );

  // Ceiling Height Dimension (Back-Left Corner)
  addDimLine(
    new THREE.Vector3(-halfW - outOffset * 0.7, 0.04, -halfD - outOffset * 0.7),
    new THREE.Vector3(-halfW - outOffset * 0.7, H + 0.04, -halfD - outOffset * 0.7),
    'H', state.height,
    new THREE.Vector3(-0.22, 0, -0.1)
  );

  // Safety Clearance Ring around Heater: hidden on request (user, 2026-12-08). Set SHOW_HEATER_RING to true to show it again.
  const SHOW_HEATER_RING = false;
  if (SHOW_HEATER_RING) {
    const safeRingGeo = new THREE.RingGeometry(0.28, 0.30, 32);
    const safeRingMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65
    });
    const safeRing = new THREE.Mesh(safeRingGeo, safeRingMat);
    safeRing.rotation.x = -Math.PI / 2;
    safeRing.position.set(heaterX, 0.046, heaterZ);
    dimsGroup.add(safeRing);
  }
}
