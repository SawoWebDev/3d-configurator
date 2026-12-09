// Zoom buttons, top right of the viewport (user, 2026-12-08): same as scrolling the wheel over the 3D view, for people who do not
// know they can scroll. Each click moves the camera 25% nearer / further along its line to the orbit target, kept inside the
// OrbitControls limits, with a short ease.
(function () {
  const bIn = document.getElementById('btn-zoom-in'), bOut = document.getElementById('btn-zoom-out');
  if (!bIn || !bOut) return;
  let anim = 0;
  function zoomBy(factor) {
    targetCamPos = null; targetLookAt = null;      // stop a running camera preset move (main.js) so it does not fight the zoom
    const dir = camera.position.clone().sub(controls.target), from = dir.length();
    const to = Math.min(controls.maxDistance, Math.max(controls.minDistance, from * factor));
    if (Math.abs(to - from) < 1e-4) return;
    dir.normalize();
    const t0 = performance.now(), dur = 220; cancelAnimationFrame(anim);
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      camera.position.copy(controls.target).addScaledVector(dir, from + (to - from) * e);
      controls.update();
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  bIn.addEventListener('click', () => zoomBy(0.75));
  bOut.addEventListener('click', () => zoomBy(1 / 0.75));
})();
