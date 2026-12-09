/* js/main.js
 * ENTRY: resize handler, animation loop, appInit() (called by index.html once all files loaded).
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 10. RESIZE HANDLER & ANIMATION LOOP
// =========================================================================
function onResize() {
  const w = container.clientWidth;
  const h = container.clientHeight;
  if (w === 0 || h === 0) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', onResize);

controls.addEventListener('start', () => {
  targetCamPos = null;
  targetLookAt = null;
});

// One frame of a camera preset move. It always ends on the exact preset: looking straight down, a leftover of even 1 cm
// would turn the floor plan by a random angle.
const camNow = new THREE.Spherical(), camGoal = new THREE.Spherical();
function stepCameraMove() {
  let done;
  if (state.cameraMode === 'top') {
    // swing round by angle, so the plan turns square (back wall up) while the camera rises
    camNow.setFromVector3(camera.position.clone().sub(controls.target));
    camGoal.setFromVector3(targetCamPos.clone().sub(targetLookAt));
    const turn = Math.atan2(Math.sin(camGoal.theta - camNow.theta), Math.cos(camGoal.theta - camNow.theta));   // shortest way
    const tilt = camGoal.phi - camNow.phi, zoom = camGoal.radius - camNow.radius;
    camNow.theta += turn * 0.1; camNow.phi += tilt * 0.1; camNow.radius += zoom * 0.1;
    controls.target.lerp(targetLookAt, 0.1);
    camera.position.setFromSpherical(camNow).add(controls.target);
    done = Math.abs(turn) < 0.004 && Math.abs(tilt) < 0.004 && Math.abs(zoom) < 0.01 && controls.target.distanceTo(targetLookAt) < 0.01;
  } else {
    camera.position.lerp(targetCamPos, 0.08);
    controls.target.lerp(targetLookAt, 0.08);
    done = camera.position.distanceTo(targetCamPos) < 0.02;
  }
  if (done) {
    camera.position.copy(targetCamPos);
    controls.target.copy(targetLookAt);
    targetCamPos = null;
    targetLookAt = null;
  }
}

function animate() {
  requestAnimationFrame(animate);

  if (targetCamPos && targetLookAt) stepCameraMove();

  controls.update();
  updateDoor();
  updateDimensions();
  renderer.render(scene, camera);
}

window.appInit = function () {
  onResize();
  if (typeof renderAccessoryUI === 'function') renderAccessoryUI();   // accessories / scenery code is loaded on demand (js/core/lazy.js)
  if (typeof applyScenery === 'function') { renderSceneryUI(); applyScenery(); }
  applyPreset(state.preset);       // syncs the buttons / inputs with the default model, then builds the cabin
  animate();
};
