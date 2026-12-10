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

// Intro hint (once, right after the loading fade; user 2026-12-10). One hand shows what the viewer can do, everything eased and smooth:
//  1) tap Cutaway (roof + front off), the view tilts up over the room and comes back down;  2) tap Cutaway again (roof back);
//  3) the room turns to the side angle, the hand taps Dimensions (they grow in and STAY on), the room turns back to the front;
//  4) the hand taps the door: it opens.
// It stops at once when the user touches the view / any control or picks a camera preset (undoing its own Cutaway tap, the
// rest stays as it is), and is skipped with "reduce motion". Timings below are seconds.
const INTRO_T = { gap: 0.2, swipe: 0.65, glide: 0.32, press: 0.1, cutWait: 0.35, lead: 0.22, tilt: 0.55, tiltHold: 0.18,
                  rot: 0.7, rotHold: 0.2, dimsWait: 0.45, doorWait: 0.75, out: 0.25 };   // quicker again (user 2026-12-10: "kinda slow"; swipes, tilts and turns quicker still), ~8 s total
const INTRO_TILT = 0.5;     // radians the camera rises over the room (about 29 degrees)
const INTRO_SIDE = -0.67;   // radians the room is turned for the side angle (the old left 3/4 view)
const INTRO_DRAG = 70;      // px of hand travel while dragging
const HAND_TIP = { x: 31, y: 8 };                                    // fingertip inside the 64 px hand icon
let introSwayClock = 0, introSwayLast = null, introSwayHand = null, introCutTapped = false, introSegs = null, introFired = 0, introCam = null;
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
// Camera on a sphere round the orbit target: theta = turn about the room (0 = looking at the front), phi = angle from straight up
function introSetCam(theta, phi) {
  const off = new THREE.Vector3().setFromSpherical(new THREE.Spherical(introCam.r, phi, theta));
  camera.position.copy(controls.target).add(off);
}
// Where the glass door is on screen (the hand taps it); falls back to the middle of the view while the front is not built
function introDoorPoint(w, h) {
  if (!doorLeaf) return { x: w / 2, y: h * 0.55 };
  const c = new THREE.Box3().setFromObject(doorLeaf).getCenter(new THREE.Vector3()).project(camera);
  return { x: (c.x * 0.5 + 0.5) * w, y: (-c.y * 0.5 + 0.5) * h };
}
// The timeline: a list of segments, each with a hand path (from -> to), an optional camera move (cam(e), e = eased 0..1), a press
// (finger pushes down) and a function that runs once when it ends (the tap itself fires when the press is done)
function buildIntroSegs(ctx) {
  const T = INTRO_T, segs = []; let t = 0;
  const add = (dur, from, to, o = {}) => { segs.push(Object.assign({ t0: t, t1: t + dur, from, to }, o)); t += dur; };
  const rest = () => ({ x: ctx.sx, y: ctx.sy });
  const L = dx => () => ({ x: ctx.sx + dx, y: ctx.sy });          // a point left / right of rest
  const V = dy => () => ({ x: ctx.sx, y: ctx.sy + dy });          // a point above / below rest
  const cb = () => ctx.pos('chk-cutaway'), db = () => ctx.pos('chk-dims'), door = () => introDoorPoint(ctx.w, ctx.h);
  const th0 = introCam.th, ph0 = introCam.phi;
  // 1) Cutaway on (the hand fades in on the button; the room opens facing the front), then tilt up over the room and back down
  add(T.glide, rest, cb, { fadeIn: true }); add(T.press, cb, cb, { press: true, end: () => { const b = document.getElementById('chk-cutaway'); if (b && !b.checked) { introCutTapped = true; b.click(); } } });
  add(T.cutWait, cb, cb);
  add(T.lead, cb, V(-INTRO_DRAG * 0.6));
  add(T.tilt, V(-INTRO_DRAG * 0.6), V(INTRO_DRAG * 0.6), { cam: e => introSetCam(th0, ph0 - INTRO_TILT * e) });
  add(T.tiltHold, V(INTRO_DRAG * 0.6), V(INTRO_DRAG * 0.6));
  add(T.tilt, V(INTRO_DRAG * 0.6), V(-INTRO_DRAG * 0.6), { cam: e => introSetCam(th0, ph0 - INTRO_TILT * (1 - e)) });
  // 2) Cutaway off (roof back), still facing the front
  add(T.glide, V(-INTRO_DRAG * 0.6), cb); add(T.press, cb, cb, { press: true, end: () => { const b = document.getElementById('chk-cutaway'); if (b && b.checked) b.click(); introCutTapped = false; } });
  add(T.cutWait, cb, cb);
  // 3) turn to the side angle (view 3), where Dimensions get tapped (the lines grow in and stay on), then back to the front
  add(T.lead, cb, L(-INTRO_DRAG));
  add(T.rot, L(-INTRO_DRAG), L(INTRO_DRAG), { cam: e => introSetCam(th0 + INTRO_SIDE * e, ph0) });
  add(T.rotHold, L(INTRO_DRAG), L(INTRO_DRAG));
  add(T.glide, L(INTRO_DRAG), db); add(T.press, db, db, { press: true, end: () => { const b = document.getElementById('chk-dims'); if (b && !b.checked) b.click(); } });
  add(T.dimsWait, db, db);
  add(T.lead, db, L(INTRO_DRAG));
  add(T.rot, L(INTRO_DRAG), L(-INTRO_DRAG), { cam: e => introSetCam(th0 + INTRO_SIDE * (1 - e), ph0) });
  // 4) tap the door: it swings open
  add(T.glide, L(-INTRO_DRAG), door); add(T.press, door, door, { press: true, end: () => { state.doorOpen = true; } });
  add(T.doorWait, door, door);
  add(T.out, door, door, { fadeOut: true });
  return segs;
}
function stepIntroSway() {
  if (introSwayDone || !window.introGo) return;
  if (targetCamPos) { endIntro(); return; }
  const now = performance.now() / 1000;
  if (introSwayLast !== null) introSwayClock += Math.min(now - introSwayLast, 0.05);   // capped, like the dimension clock
  introSwayLast = now;
  const u = introSwayClock - INTRO_T.gap;
  if (u < 0) return;
  const cb = introBox('chk-cutaway'), db = introBox('chk-dims');
  if (!cb || !db || !cb.box.parentElement.offsetParent) { endIntro(); return; }   // toolbar not visible: nothing to point at
  if (!introSwayHand) introSwayHand = makeIntroHand();
  const ctx = { w: cb.w, h: cb.h, sx: cb.w / 2, sy: cb.h * 0.6, pos: id => { const b = introBox(id); return b ? { x: b.x, y: b.y } : { x: cb.w / 2, y: cb.h * 0.6 }; } };
  if (!introSegs) {
    const off = camera.position.clone().sub(controls.target), sph = new THREE.Spherical().setFromVector3(off);
    introCam = { r: sph.radius, phi: sph.phi, th: sph.theta };
    introSegs = buildIntroSegs(ctx);
    introFired = 0;
  }
  // segments that have ended: land their camera move exactly, then run their action once
  while (introFired < introSegs.length && introSegs[introFired].t1 <= u) {
    const g = introSegs[introFired++];
    if (g.start && !g.started) { g.started = true; g.start(); }
    if (g.cam) g.cam(1);
    if (g.end) g.end();
  }
  if (introFired >= introSegs.length) { endIntro(); return; }
  const g = introSegs[introFired], q = (u - g.t0) / (g.t1 - g.t0), e = easeIO(q);
  if (g.start && !g.started) { g.started = true; g.start(); }
  if (g.cam) g.cam(e);
  const a = g.from(), b = g.to();
  const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
  const opacity = g.fadeIn ? Math.min(1, q / 0.2) : g.fadeOut ? 1 - ease(q) : 1;
  placeIntroHand(x, y, g.cam && g.from === g.to ? 0 : (b.x - a.x) * 0.02 * Math.sin(q * Math.PI), g.press ? q : 0, opacity);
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
