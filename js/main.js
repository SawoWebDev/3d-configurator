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

// Stop the browser page zoom (user, 2026-12-10): Ctrl + mouse wheel and touchpad pinch (the browser sends both as wheel events
// with ctrlKey) zoomed the whole page in and out (the 90% / 110% popup). Over the 3D view the gesture still zooms the camera
// (OrbitControls); everywhere else it does nothing. Ctrl +/- on the keyboard still zooms the page on purpose.
window.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));   // Safari pinch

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

// Intro hint (two steps, once, right after the loading fade): 1) the view swings gently left and right while a hand
// icon "drags" in step with it (like the swipe hint in Google's 3D viewer); 2) the hand glides to the Cutaway button,
// taps it (roof and front wall disappear), waits, taps again (they come back), then glides to Dimensions and taps it
// (the dimension lines are shown while the room appears, and hidden after this hint). It stops at once when the user touches
// the view / any control or picks a camera preset (undoing its own Cutaway tap), and is skipped with "reduce motion".
const INTRO_SWAY = { amp: 0.2, dur: 2.0, gap: 0.2, hand: 70 };   // amp = radians (before the ease), dur = s, gap = pause after the fade, hand = px of travel
const INTRO_TAP = { glide: 0.6, press: 0.14, hold: 0.55, out: 0.25 };   // glide was 0.32 (too fast to follow), slowed a little (user 2026-12-10)   // seconds: glide to a button, press, wait with the roof off, fade out
const HAND_TIP = { x: 31, y: 8 };                                    // fingertip inside the 64 px hand icon
let introSwayPrev = 0, introSwayClock = 0, introSwayLast = null, introSwayHand = null, introCutTapped = false, introDimTapped = false;
let introSwayDone = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function introBox(id) {
  const b = document.getElementById(id), v = document.getElementById('viewport-container');
  if (!b || !v) return null;
  const r = b.parentElement.getBoundingClientRect(), vr = v.getBoundingClientRect();
  return { x: r.left - vr.left + r.width / 2, y: r.top - vr.top + r.height / 2, w: vr.width, h: vr.height, box: b };
}
function endIntro() {            // user took over (or finished): remove the hand, give the roof back if our tap removed it
  introSwayDone = true;
  if (introSwayHand) { introSwayHand.remove(); introSwayHand = null; }
  const b = document.getElementById('chk-cutaway');
  if (introCutTapped && b && b.checked) b.click();
  introCutTapped = false;
}
controls.addEventListener('start', endIntro);
window.addEventListener('pointerdown', e => { if (e.isTrusted && !introSwayDone) endIntro(); }, true);
function makeIntroHand() {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:absolute;left:0;top:0;width:64px;height:64px;z-index:20;pointer-events:none;opacity:0;will-change:transform,opacity;transform-origin:31px 8px;';
  el.innerHTML = '<span class="ih-ring" style="position:absolute;left:11px;top:-12px;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid rgba(255,255,255,.85);box-shadow:0 0 12px rgba(0,0,0,.25)"></span>' +
    '<svg viewBox="0 0 24 24" width="64" height="64" style="position:absolute;left:0;top:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,.45))"><path fill="#fff" stroke="#2c1a0e" stroke-width=".6" d="M9 11.24V7.5C9 6.12 10.12 5 11.5 5S14 6.12 14 7.5v3.74c1.21-.81 2-2.18 2-3.74C16 5.01 13.99 3 11.5 3S7 5.01 7 7.5c0 1.56.79 2.93 2 3.74zm9.84 4.63l-4.54-2.26c-.17-.07-.35-.11-.54-.11H13v-6c0-.83-.67-1.5-1.5-1.5S10 6.67 10 7.5v10.74l-3.43-.72c-.08-.01-.15-.03-.24-.03-.31 0-.59.13-.79.33l-.79.8 4.94 4.94c.27.27.65.44 1.06.44h6.79c.75 0 1.33-.55 1.44-1.28l.75-5.27c.01-.07.02-.14.02-.2 0-.62-.38-1.16-.91-1.38z"/></svg>';
  document.getElementById('viewport-container').appendChild(el);
  return el;
}
// fingertip at (x, y) in the viewport; press 0..1 pushes the finger down and pops the ring
function placeIntroHand(x, y, rot, press, opacity) {
  const el = introSwayHand, ring = el.firstChild;
  el.style.opacity = String(opacity);
  el.style.transform = `translate(${(x - HAND_TIP.x).toFixed(1)}px, ${(y - HAND_TIP.y).toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${(1 - 0.12 * Math.sin(press * Math.PI)).toFixed(3)})`;
  ring.style.transform = `scale(${(1 + 0.7 * press).toFixed(3)})`;
  ring.style.opacity = String(press > 0 ? 1 - press : 0.9);
}
const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
// ease in and out: the hand starts and stops gently (the plain ease-out jumped to full speed at the start)
const easeIO = x => { x = Math.min(1, Math.max(0, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
function stepIntroSway() {
  if (introSwayDone || !window.introGo) return;
  if (targetCamPos) { endIntro(); return; }
  const now = performance.now() / 1000;
  if (introSwayLast !== null) introSwayClock += Math.min(now - introSwayLast, 0.05);   // capped, like the dimension clock
  introSwayLast = now;
  const t = introSwayClock - INTRO_SWAY.gap;
  if (t < 0) return;
  const cb = introBox('chk-cutaway'), db = introBox('chk-dims');
  if (!cb || !db || !cb.box.parentElement.offsetParent) { endIntro(); return; }   // toolbar not visible: nothing to point at
  if (!introSwayHand) introSwayHand = makeIntroHand();
  const sx = cb.w / 2, sy = cb.h * 0.6;                       // where the hand rests during the sway

  if (t < INTRO_SWAY.dur) {                                    // ---- step 1: sway
    const q = t / INTRO_SWAY.dur;
    const ang = INTRO_SWAY.amp * Math.sin(q * Math.PI * 2) * Math.sin(q * Math.PI);   // right, then left, eased in and out
    const off = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), ang - introSwayPrev);
    camera.position.copy(controls.target).add(off);
    introSwayPrev = ang;
    // the hand drags the other way to the camera, so the room seems to follow the finger
    const x = -ang / (INTRO_SWAY.amp * 0.77) * INTRO_SWAY.hand;
    placeIntroHand(sx + x, sy, x * 0.12, 0, Math.min(1, q / 0.12));
    return;
  }
  if (introSwayPrev !== 0) {                                   // settle the camera exactly where it started
    const off = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), -introSwayPrev);
    camera.position.copy(controls.target).add(off);
    introSwayPrev = 0;
  }
  // ---- step 2: glide to Cutaway, tap (roof off); step 3: glide to Dimensions, tap (lines grow in); step 4: glide back to
  // Cutaway, tap (roof back), fade out. The dimensions are off after loading and appear only with this tap (user 2026-12-10).
  const u = t - INTRO_SWAY.dur, G = INTRO_TAP.glide, P = INTRO_TAP.press, H = INTRO_TAP.hold, O = INTRO_TAP.out;
  const T1 = G;                          // press 1: Cutaway on
  const A = T1 + P + 0.25, T2 = A + G;   // glide to Dimensions, press 2: Dimensions on
  const B = T2 + P + H, T3 = B + G;      // wait (room open, lines growing), glide back, press 3: Cutaway off
  const END = T3 + P;
  const glide = (from, to, s) => { const e = easeIO((u - s) / G); return [from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e]; };
  const [x, y] = u < A ? glide({ x: sx, y: sy }, cb, 0) : u < B ? glide(cb, db, A) : glide(db, cb, B);
  const win = (s) => (u - s) / P;
  const w1 = win(T1), w2 = win(T2), w3 = win(T3);
  const press = [w1, w2, w3].find(w => w >= 0 && w <= 1) ?? 0;
  // each tap fires when its press is done (finger still), so the room rebuild does not stutter the moving hand
  if (w1 >= 1 && !introCutTapped && u < T3 && !cb.box.checked) { introCutTapped = true; cb.box.click(); }
  if (w2 >= 1 && !introDimTapped) { introDimTapped = true; if (!db.box.checked) db.box.click(); }
  if (w3 >= 1 && introCutTapped) { introCutTapped = false; if (cb.box.checked) cb.box.click(); }
  placeIntroHand(x, y, 0, press, u > END ? Math.max(0, 1 - (u - END) / O) : 1);
  if (u > END + O) endIntro();
}

function animate() {
  requestAnimationFrame(animate);

  if (targetCamPos && targetLookAt) stepCameraMove();
  stepIntroSway();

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
