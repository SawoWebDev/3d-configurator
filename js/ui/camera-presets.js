/* js/ui/camera-presets.js
 * UI: 3D Exterior / Floor Plan camera moves.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 7. CAMERA PRESET TRANSITIONS
// =========================================================================
let targetCamPos = null;
let targetLookAt = null;

function setCameraPreset(mode) {
  state.cameraMode = mode;
  // drop any leftover drag momentum, so it cannot turn the view during or after the move
  controls.enableDamping = false; controls.update(); controls.enableDamping = true;

  // Sync active button state across desktop & mobile
  document.querySelectorAll('.cam-btn').forEach(btn => {
    const isMatch = btn.dataset.cam === mode;
    btn.classList.toggle('active', isMatch);
  });

  const W = state.width / 100;
  const D = state.depth / 100;
  const H = state.height / 100;
  const span = Math.max(W, D);

  if (mode === 'orbit') {
    // default view: straight at the front of the room, slightly above (user 2026-12-10); same as the opening camera in
    // core/scene.js (0, 1.35, 4.98 for the 223 x 185 x 212 cm default room). Was front-left: (-span * 1.15 - 0.9, H * 0.62, span * 1.35 + 1.9)
    targetCamPos = new THREE.Vector3(0, H * 0.637, span * 1.35 + 1.97);
    targetLookAt = new THREE.Vector3(0, H * 0.46, 0);
  } else if (mode === 'top') {
    targetCamPos = new THREE.Vector3(0, span * 2.25, 0.02);
    targetLookAt = new THREE.Vector3(0, 0.2, 0);
  }

  buildSauna();
}
