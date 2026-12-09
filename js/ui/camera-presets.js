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
    btn.classList.toggle('bg-studio-800', isMatch);
    btn.classList.toggle('text-white', isMatch);
    btn.classList.toggle('text-slate-400', !isMatch);
  });

  const W = state.width / 100;
  const D = state.depth / 100;
  const H = state.height / 100;
  const span = Math.max(W, D);

  if (mode === 'orbit') {
    // same viewing angle as the SAWO product renders (front-left, slightly above)
    targetCamPos = new THREE.Vector3(-span * 1.15 - 0.9, H * 0.62, span * 1.35 + 1.9);
    targetLookAt = new THREE.Vector3(0, H * 0.46, 0);
  } else if (mode === 'top') {
    targetCamPos = new THREE.Vector3(0, span * 2.25, 0.02);
    targetLookAt = new THREE.Vector3(0, 0.2, 0);
  }

  buildSauna();
}
