/* js/modules/heater-move.js
 * "Move Heater" toggle on the viewport: drag the heater over the floor of the sauna.
 * Plain script (not an ES module): shares globals with the other js/ files. Loaded after accessories-move.js.
 *
 * Rules (the limits are worked out in buildSauna() and published as window.heaterMoveInfo)
 *  - (2026-12-10) The heater only slides LEFT / RIGHT on its row in front of the benches, in the zones left and right of the door
 *    (info.zones from buildSauna). It never stands in front of the door; it may jump to the zone on the other side of the door.
 *    The option is shown only for the straight plans that leave such a spot (buildSauna hides the switch otherwise).
 *    On the other side of the door the heater takes that side (state.heaterMove.side, read by js/core/engineering.js).
 *  - The spot is saved in state.heaterMove and buildSauna() is run again on release, so benches, accessories and dimensions follow.
 *    It is only used while the set-up it was made in is unchanged (see heaterSig in build-sauna.js).
 *  - Double-click the heater to put it back at its default spot.
 *  - Turning: a click SELECTS the heater (outline + turn bar next to it). Turn it in 15 degree steps (Shift = 5): bar buttons, or
 *    Q (left) / E (right); Esc or a click on empty space deselects. Wall heaters hang flat and cannot be turned. A turn that
 *    would push the heater into the door opening is refused. The angle is saved with the spot in state.heaterMove.ry.
 */
'use strict';

let heaterMoveOn = false;
let heaterDrag = null;                  // { info, plane, off, goal, cur, ptr, moved }
let heaterLastClick = 0;
let heaterSel = false;                  // heater selected (clicked): shows the outline + turn bar
let heaterHelper = null;                // outline box (lives in `scene`)
let heaterEmpty = null;                 // pointer-down on empty space: a short click there deselects, a drag orbits
const HEATER_ROT_STEP = Math.PI / 12;
const HEATER_EASE = 0.4;
const hmRay = new THREE.Raycaster(), hmNdc = new THREE.Vector2();

function hmSetRay(e) {
  const r = renderer.domElement.getBoundingClientRect();
  hmNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  hmRay.setFromCamera(hmNdc, camera);
}
// first solid thing under the pointer (glass does not count); it counts only if it is the heater
function hmPick(e) {
  hmSetRay(e);
  const see = m => { const mt = Array.isArray(m.material) ? m.material[0] : m.material; return !(mt && mt.transparent && mt.opacity < 0.6); };
  const hit = hmRay.intersectObject(saunaGroup, true).find(h => h.object.visible && see(h.object));
  if (!hit) return null;
  let o = hit.object;
  while (o && o.name !== 'heater') o = o.parent;
  return o ? hit : null;
}
const hmClamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
// the heater footprint (plus 5 cm) may not touch the door opening
function hmBlocked(info, x, z) {
  if (typeof accDoorBox === 'undefined' || !accDoorBox) return false;
  const d = accDoorBox;
  return x + info.ax / 2 + 0.05 > d.min.x && x - info.ax / 2 - 0.05 < d.max.x && z + info.az / 2 + 0.05 > d.min.z - 0.45 && z - info.az / 2 - 0.05 < d.max.z;
}

function heaterMoveDown(e) {
  if (!heaterMoveOn || e.button !== 0 || !window.heaterMoveInfo) return;
  const hit = hmPick(e);
  if (!hit) { heaterEmpty = { x: e.clientX, y: e.clientY }; return; }
  heaterEmpty = null;
  e.stopImmediatePropagation(); e.preventDefault();
  const info = window.heaterMoveInfo;
  heaterDrag = { info, plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -hit.point.y), off: { x: info.x - hit.point.x, z: info.z - hit.point.z },
                 goal: { x: info.x, z: info.z }, cur: { x: info.x, z: info.z }, ptr: null };
  controls.enabled = false;
  try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events have no capture */ }
  renderer.domElement.style.cursor = typeof ACC_CUR_DRAG === 'undefined' ? 'grabbing' : ACC_CUR_DRAG;
}
function heaterMoveMove(e) {
  if (!heaterMoveOn) return;
  if (heaterDrag) { heaterDrag.ptr = { clientX: e.clientX, clientY: e.clientY }; return; }
  if (typeof accDrag === 'undefined' || !accDrag) renderer.domElement.style.cursor = hmPick(e) ? (typeof ACC_CUR_HOVER === 'undefined' ? 'grab' : ACC_CUR_HOVER) : (typeof accMoveOn !== 'undefined' && accMoveOn ? renderer.domElement.style.cursor : '');
}
function heaterMoveUp(e) {
  if (!heaterDrag) {
    if (heaterMoveOn && heaterEmpty && Math.hypot(e.clientX - heaterEmpty.x, e.clientY - heaterEmpty.y) < 5) heaterSelect(false);
    heaterEmpty = null;
    return;
  }
  const { info, goal, cur } = heaterDrag;
  heaterDrag = null;
  controls.enabled = true;
  try { if (renderer.domElement.hasPointerCapture(e.pointerId)) renderer.domElement.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  renderer.domElement.style.cursor = typeof ACC_CUR_HOVER === 'undefined' ? 'grab' : ACC_CUR_HOVER;
  const moved = Math.hypot(goal.x - info.x, goal.z - info.z) > 1e-3;
  const now = performance.now();
  if (!moved) {                                            // a plain click selects; two in a row put the heater back
    if (now - heaterLastClick < 400 && state.heaterMove) { state.heaterMove = null; heaterLastClick = 0; heaterSelect(true); buildSauna(); heaterRefresh(); return; }
    heaterLastClick = now;
    heaterSelect(true);
    return;
  }
  heaterLastClick = 0;
  info.group.position.x = goal.x; info.group.position.z = goal.z;
  const side = goal.x < 0 ? 'left' : 'right', flipped = (side === 'left' ? -1 : 1) !== info.hSign;
  state.heaterMove = { x: goal.x, z: info.z, ry: flipped ? 0 : (info.ry || 0), sig: flipped ? info.sigFlip : info.sig, side, key: info.key };
  heaterSelect(true);
  buildSauna();                                            // benches, accessories and dimensions follow the new spot
  heaterRefresh();
}

// capture: true so this runs before OrbitControls on the same canvas (it is stopped when the heater is grabbed)
renderer.domElement.addEventListener('pointerdown', heaterMoveDown, { capture: true });
renderer.domElement.addEventListener('pointermove', heaterMoveMove);
renderer.domElement.addEventListener('pointerup', heaterMoveUp);
renderer.domElement.addEventListener('pointercancel', heaterMoveUp);

// ---- Selecting and turning ---------------------------------------------------------------------------
function heaterSelect(on) { heaterSel = on && heaterMoveOn; heaterRefresh(); }
function heaterRefresh() {
  const info = window.heaterMoveInfo, show = heaterSel && heaterMoveOn && !!info;
  if (show && !heaterHelper) {
    heaterHelper = new THREE.Box3Helper(new THREE.Box3(), 0xffc457);
    heaterHelper.material.depthTest = false; heaterHelper.renderOrder = 999;
    scene.add(heaterHelper);
  }
  if (heaterHelper) heaterHelper.visible = show;
  const bar = document.getElementById('heater-rot-bar');
  if (bar) bar.classList.toggle('hidden', !show);
  if (!show) return;
  const deg = Math.round((info.ry || 0) * 180 / Math.PI), flat = !!info.wall;
  document.getElementById('heater-rot-angle').textContent = (deg > 0 ? '+' : '') + deg + '°';
  ['left', 'right'].forEach(k => { document.getElementById('heater-rot-' + k).disabled = flat; });
  document.getElementById('heater-rot-reset').disabled = flat || deg === 0;
  document.getElementById('heater-rot-note').classList.toggle('hidden', !flat);
}
function heaterSetRot(ang) {
  const info = window.heaterMoveInfo;
  if (!info || info.wall) return false;
  if (!info.round) {                                       // refuse a turn whose bigger footprint would reach into the door opening
    const c = Math.abs(Math.cos(ang)), sn = Math.abs(Math.sin(ang));
    const nx = c * info.bx + sn * info.bz, nz = sn * info.bx + c * info.bz;
    if (hmBlocked({ ax: nx, az: nz }, info.x, info.z)) return false;
  }
  state.heaterMove = { x: info.x, z: info.z, ry: Math.abs(ang) < 1e-3 ? 0 : ang, sig: info.sig, side: info.hSign < 0 ? 'left' : 'right', key: info.key };
  buildSauna();                                            // limits, benches and accessories follow the new footprint
  heaterRefresh();
  return true;
}
function heaterTurn(dir, fine) {
  const info = window.heaterMoveInfo;
  if (!info || !heaterSel) return;
  if (info.wall) { hmHint('Wall heaters stay flat on the wall', true); return; }
  let ang = (info.ry || 0) + dir * (fine ? HEATER_ROT_STEP / 3 : HEATER_ROT_STEP);
  ang = Math.atan2(Math.sin(ang), Math.cos(ang));
  if (!heaterSetRot(ang)) hmHint('Not enough space to turn it here', true);
}
let hmHintTimer = null;
const HM_TIP = 'Drag the heater left or right (not in front of the door) · click it to turn it · double-click to put it back';
function hmHint(text, warn) {
  const el = document.getElementById('heater-move-hint');
  el.textContent = text;
  el.classList.toggle('text-amber-300', !!warn); el.classList.toggle('text-slate-300', !warn);
  clearTimeout(hmHintTimer);
  if (warn) hmHintTimer = setTimeout(() => hmHint(HM_TIP, false), 1400);
}
document.getElementById('heater-rot-left').addEventListener('click', () => heaterTurn(1, false));
document.getElementById('heater-rot-right').addEventListener('click', () => heaterTurn(-1, false));
document.getElementById('heater-rot-reset').addEventListener('click', () => heaterSetRot(0));
document.addEventListener('keydown', e => {
  if (!heaterMoveOn || !heaterSel || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(t.type)))) return;
  const k = e.key.toLowerCase();
  if (k === 'q') { heaterTurn(1, e.shiftKey); e.preventDefault(); }
  else if (k === 'e') { heaterTurn(-1, e.shiftKey); e.preventDefault(); }
  else if (e.key === 'Escape') heaterSelect(false);
});

// outline + turn bar follow the heater (also while it glides / is turned)
const hmTmp = new THREE.Vector3(), hmBox = new THREE.Box3();
function heaterPlaceBar() {
  const info = window.heaterMoveInfo, bar = document.getElementById('heater-rot-bar');
  if (!heaterSel || !heaterMoveOn || !info || !bar || bar.classList.contains('hidden')) return;
  hmBox.setFromObject(info.group);
  if (heaterHelper) heaterHelper.box.copy(hmBox).expandByScalar(0.01);
  const r = renderer.domElement.getBoundingClientRect();
  const toScreen = (x, y, z) => { hmTmp.set(x, y, z).project(camera); return { x: r.left + (hmTmp.x + 1) / 2 * r.width, y: r.top + (1 - hmTmp.y) / 2 * r.height, z: hmTmp.z }; };
  const cx = (hmBox.min.x + hmBox.max.x) / 2, cz = (hmBox.min.z + hmBox.max.z) / 2;
  const top = toScreen(cx, hmBox.max.y, cz), bot = toScreen(cx, hmBox.min.y, cz);
  if (top.z > 1) { bar.style.visibility = 'hidden'; return; }
  const w = bar.offsetWidth, h = bar.offsetHeight, gap = 14;
  let x = top.x - w / 2, y = top.y - h - gap;
  if (y < r.top + 8) y = bot.y + gap;
  x = Math.max(r.left + 6, Math.min(r.right - w - 6, x));
  y = Math.max(r.top + 6, Math.min(r.bottom - h - 6, y));
  bar.style.visibility = '';
  bar.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
}

function heaterMoveTick() {
  requestAnimationFrame(heaterMoveTick);
  heaterPlaceBar();
  if (!heaterDrag || !heaterDrag.ptr) return;
  const D = heaterDrag, info = D.info;
  hmSetRay(D.ptr);
  const p = hmRay.ray.intersectPlane(D.plane, new THREE.Vector3());
  if (p) {
    // left / right only: the nearest spot in the zones beside the door (never in front of it)
    let gx = p.x + D.off.x, best = D.goal.x, bd = Infinity;
    (info.zones || []).forEach(([a, b]) => { const c = Math.min(b, Math.max(a, gx)), d = Math.abs(c - gx); if (d < bd) { bd = d; best = c; } });
    if (Math.abs(best - D.cur.x) > 0.6) D.cur.x = best;      // crossing the door: jump, do not glide through the doorway
    D.goal.x = best; D.goal.z = info.z;
  }
  const dx = D.goal.x - D.cur.x, dz = D.goal.z - D.cur.z;
  if (Math.hypot(dx, dz) < 0.0015) { D.cur.x = D.goal.x; D.cur.z = D.goal.z; } else { D.cur.x += dx * HEATER_EASE; D.cur.z += dz * HEATER_EASE; }
  info.group.position.x = D.cur.x; info.group.position.z = D.cur.z;
  info.group.updateMatrixWorld(true);
}
heaterMoveTick();

document.getElementById('chk-moveheater').addEventListener('change', e => {
  heaterMoveOn = e.target.checked;
  document.getElementById('heater-move-hint').classList.toggle('hidden', !heaterMoveOn);
  if (!heaterMoveOn) renderer.domElement.style.cursor = '';
  heaterSelect(false);
  hmHint(HM_TIP, false);
});
