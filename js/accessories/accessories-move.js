/* js/modules/accessories-move.js
 * MODULE 04 add-on: let the user drag the accessories in the 3D view ("Move Accessories" toggle on the viewport).
 * Plain script (not an ES module): shares globals with the other js/ files. Load order is defined in index.html:
 * after accessories.js, before build-sauna.js.
 *
 * Rules
 *  - Free items (pail, ladle, scent, stone cup, headrest) can be put almost anywhere inside the room (user, 2026-12-08): on the floor
 *    or on any bench. They stand on the highest bench top they are mostly over, otherwise on the floor. They cannot go through the
 *    heater, the bench bodies or the door opening, nor out through a wall.
 *  - Inside wall items (thermometer, sand timer) slide along a wall and hop to any other inside wall (30 cm .. ceiling).
 *    Outside wall items (sign, plaque) only slide along their own outer wall.
 *  - Two accessories always keep ACC_MOVE_GAP of free space between them; wall items also keep clear of the door.
 *    A move into a taken spot is refused (the item stops at the last free spot and a "Not enough space" hint shows).
 *  - Moves are kept in state.accMoved (item key -> offset from its default spot, metres), so they survive every
 *    buildSauna() rebuild. If a room change makes a moved item collide or fall off its surface, it goes home.
 *  - Choosing another set or Reset clears the moves.
 *  - Rotating (2026-12-08): clicking an accessory SELECTS it (outline box + rotate bar). Only a selected bench item can be
 *    turned, in 15 degree steps (Shift = 5): bar buttons, or Q (left) / E (right). Esc or a click on empty space deselects.
 *    Wall items cannot be turned (they hang flat on the wall). A turn that would touch a neighbour first tries to slide the item
 *    to a free spot on its bench; if there is none the turn is refused. Turns are kept in state.accRot (key -> radians) and
 *    cleared with the moves.
 */
'use strict';

const ACC_MOVE_GAP = 0.02;          // required free space between two accessories (metres)
let accMoveOn = false;              // "Move Accessories" toggle
let accPlaced = [];                 // accessories placed by the last buildAccessorySet()
let accDoorBox = null;              // door opening, an obstacle for wall items
let accDrag = null;                 // { obj, plane, offset, last, grabH, oa, oy, stuck }
let accCtx = null;                  // room data of the last build
let accSupports = [];               // bench tops {x0,x1,z0,z1,y}: free items stand on the highest one they are mostly over
let accSolids = [];                 // boxes free items cannot enter (bench bodies, heater)
let accWalls = [];                  // the four inside walls {ry, normal, axis, p0, half, surf}
let accRoom = { x: 1, z: 1 };       // free items stay inside +-x, +-z (metres)
const ACC_FLOOR_Y = 0.12;           // top of the raised wooden floor (FLOOR_TOP in build-sauna.js)
const ACC_EASE = 0.38;               // share of the remaining distance covered each frame while dragging (smaller = softer)
const ACC_ROT_STEP = Math.PI / 12;  // one click / key press = 15 degrees (Shift = a third of that)
const ACC_MOVE_TIP = 'Drag an accessory anywhere in the room · click one to rotate it';
let accSelKey = null;               // key of the selected (clicked) accessory; only a selected bench item can be turned
let accSelHelper = null;            // outline box around the selected accessory (lives in `scene`, not saunaGroup)
let accEmpty = null;                // pointer-down on empty space: a short click there deselects, a drag orbits

// ---- Called from buildAccessorySet() -----------------------------------------------------------
function accMoveBegin(ctx) {
  accPlaced = [];
  accDoorBox = null;
  accCtx = ctx || null;
  accSupports = []; accSolids = []; accWalls = [];
  if (ctx) {
    const H = state.height / 100;
    accRoom = { x: ctx.halfW - 0.012, z: ctx.halfD - 0.012 };
    (ctx.benchRects || []).forEach(r => {
      const x0 = Math.min(...r.x), x1 = Math.max(...r.x), z0 = Math.min(...r.z), z1 = Math.max(...r.z);
      accSupports.push({ x0, x1, z0, z1, y: r.y + 0.005 });
      accSolids.push(new THREE.Box3(new THREE.Vector3(x0, r.y - 0.06, z0), new THREE.Vector3(x1, r.y - 0.004, z1)));   // the bench top slab
    });
    if (ctx.heaterRect) accSolids.push(new THREE.Box3(new THREE.Vector3(ctx.heaterRect.x[0], 0, ctx.heaterRect.z[0]), new THREE.Vector3(ctx.heaterRect.x[1], 1.3, ctx.heaterRect.z[1])));
    [[0, ctx.halfW, [0, 0, -ctx.halfD]], [Math.PI, ctx.halfW, [0, 0, ctx.halfD]], [Math.PI / 2, ctx.halfD, [-ctx.halfW, 0, 0]], [-Math.PI / 2, ctx.halfD, [ctx.halfW, 0, 0]]].forEach(([ry, half, p0]) => {
      const normal = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), axis = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
      accWalls.push({ ry, normal, axis, p0: new THREE.Vector3(...p0), half,
        surf: { type: 'wall', hop: true, ry, axis, normal, lo: -half, hi: half, ymin: 0.30, ymax: H - 0.06 } });
    });
  }
  if (accSelHelper) accSelHelper.visible = false;                       // shown again by accMoveFinish -> accSelRefresh
  const bar = document.getElementById('acc-rot-bar'); if (bar) bar.classList.add('hidden');
  const f = ctx && ctx.front;
  if (f) {
    const top = f.headerY - 0.075;
    accDoorBox = new THREE.Box3(new THREE.Vector3(f.doorCx - f.doorW / 2, 0, f.fz - 0.25), new THREE.Vector3(f.doorCx + f.doorW / 2, top, f.fz + 0.25));
  }
}

// obj has its default position / rotation already; key = ACC_ITEMS key.
function accMoveRegister(obj, key, ctx) {
  obj.userData.accItem = key;
  obj.userData.accHome = obj.position.clone();
  obj.userData.accSurf = accSurfaceFor(obj, key, ctx);
  obj.userData.accSurf0 = obj.userData.accSurf;             // starting wall / surface (a hopped wall item goes back to it)
  obj.userData.accRot0 = obj.rotation.y;                    // default angle; a user turn is added to it
  accMeasureBox(obj);
  accPlaced.push(obj);
}
function accBoxOf(obj) { return obj.userData.accBox.clone().translate(obj.position); }
// exact outer box (real vertices), stored relative to the item's position; measured again after every turn
function accMeasureBox(obj) {
  obj.updateMatrixWorld(true);
  obj.userData.accBox = new THREE.Box3().setFromObject(obj, true).translate(obj.position.clone().negate());
}

// Slide an item along its bench / wall to the nearest free spot (2 cm steps, up to 1.2 m each way).
function accSettle(obj) {
  if (!accCollides(obj)) return true;
  const S = obj.userData.accSurf, start = obj.position.clone();
  const dir = S.type === 'wall' ? S.axis : new THREE.Vector3(1, 0, 0);
  for (let d = 0.02; d <= 1.2; d += 0.02) {
    for (const sg of [1, -1]) {
      obj.position.copy(start).addScaledVector(dir, sg * d);
      const want = obj.position.clone();
      accClamp(obj);
      if (obj.position.distanceTo(want) < 1e-4 && !accCollides(obj)) return true;
    }
  }
  obj.position.copy(start); obj.updateMatrixWorld(true);
  return false;
}

// After all items are placed: settle default spots that overlap (real sizes in small rooms), then apply the
// saved moves; send a moved item home if its saved spot is no longer valid.
function accMoveFinish() {
  const moved = state.accMoved || {}, rot = state.accRot || (state.accRot = {});
  accPlaced.forEach(obj => { if (!moved[obj.userData.accItem]) { accSettle(obj); obj.userData.accHome = obj.position.clone(); } });
  accPlaced.forEach(obj => {
    const key = obj.userData.accItem, d = moved[key], r = rot[key];
    if (!d && !r) return;
    if (r && obj.userData.accSurf.type !== 'wall') { obj.rotation.y = obj.userData.accRot0 + r; accMeasureBox(obj); }
    if (d && d.ry !== undefined && obj.userData.accSurf.hop) {     // a wall item that was moved to another wall
      const w = accWalls.find(w => accSameAngle(w.ry, d.ry));
      if (w) { obj.rotation.y = w.ry; obj.userData.accSurf = w.surf; accMeasureBox(obj); }
    }
    obj.position.copy(obj.userData.accHome);
    if (d) obj.position.add(new THREE.Vector3(d.x, d.y, d.z));
    const before = obj.position.clone();
    accClamp(obj);
    if (obj.position.distanceTo(before) > 1e-4 || accCollides(obj)) {       // no longer valid in this room: back to the default spot and angle
      obj.position.copy(obj.userData.accHome);
      obj.userData.accSurf = obj.userData.accSurf0;
      obj.rotation.y = obj.userData.accRot0; accMeasureBox(obj);
      delete moved[key]; delete rot[key];
    }
    obj.updateMatrixWorld(true);
  });
  accSelRefresh();
}

// ---- Surfaces --------------------------------------------------------------------------------------
function accSameAngle(a, b) { return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 1e-3; }

function accSurfaceFor(obj, key, ctx) {
  const H = state.height / 100;
  if (ACC_WALL_ITEMS.includes(key)) {
    const ry = obj.rotation.y, side = Math.abs(Math.sin(ry)) > 0.5;
    const outside = Math.abs(obj.position.z) > ctx.halfD + 0.001 && !side || Math.abs(obj.position.x) > ctx.halfW + 0.001 && side;
    if (!outside) { const w = accWalls.find(w => accSameAngle(w.ry, ry)); if (w) return w.surf; }   // inside wall item: may hop to the other inside walls
    const half = (side ? ctx.halfD : ctx.halfW) + (outside ? ctx.wallT : 0);
    return { type: 'wall', hop: false, ry, axis: new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)), normal: new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)),
             lo: -half, hi: half, ymin: 0.30, ymax: H - 0.06 };
  }
  return { type: 'free' };
}

// Snap logic for free items. An item is "on" one bench top (userData.accOn) or on the floor (null) - never in between:
//  - over a bench (its centre inside the bench top) it snaps onto it and is held fully inside the bench top;
//  - it only lets go when its centre is pulled past the edge by half its own size, then it drops to the floor / the lower bench.
// That dead band (not a single threshold) is what stops it flickering up and down at an edge.
function accSnapLevel(obj, p, lo, hi) {
  const cx = p.x + (lo.x + hi.x) / 2, cz = p.z + (lo.z + hi.z) / 2, hx = (hi.x - lo.x) / 2 + 0.02, hz = (hi.z - lo.z) / 2 + 0.02;
  const ud = obj.userData;
  if (ud.accOn === undefined) ud.accOn = accSupports.find(s => Math.abs(s.y - p.y) < 0.003 && cx >= s.x0 && cx <= s.x1 && cz >= s.z0 && cz <= s.z1) || null;
  let on = ud.accOn;
  if (on && (cx < on.x0 - hx || cx > on.x1 + hx || cz < on.z0 - hz || cz > on.z1 + hz)) on = null;      // pulled clearly off it
  for (const s of accSupports) {                                                                          // a higher bench under the centre wins
    if (cx >= s.x0 && cx <= s.x1 && cz >= s.z0 && cz <= s.z1 && (!on || s.y > on.y + 0.003)) on = s;
  }
  ud.accOn = on;
  return on;
}

// Keep the whole item inside the room (free items) or on its wall (wall items).
function accClamp(obj) {
  const S = obj.userData.accSurf;
  const box = accBoxOf(obj), p = obj.position;
  const lo = box.min.clone().sub(p), hi = box.max.clone().sub(p);         // item extents around its origin
  const fit = (v, a, b, el, eh) => (b - eh < a - el) ? (a + b) / 2 - (el + eh) / 2 : Math.min(b - eh, Math.max(a - el, v));
  if (S.type === 'free') {
    p.x = fit(p.x, -accRoom.x, accRoom.x, lo.x, hi.x);
    p.z = fit(p.z, -accRoom.z, accRoom.z, lo.z, hi.z);
    if (accSupports.length) {
      const on = accSnapLevel(obj, p, lo, hi);
      if (on) {                                                         // snap fully onto the bench top
        const mg = obj.userData.accItem === 'cluster' ? ACC_CLUSTER_SIDE : 0;   // the display group keeps off the bench edges and the backrest
        p.x = fit(p.x, on.x0 + mg, on.x1 - mg, lo.x, hi.x);
        p.z = fit(p.z, on.z0 + (mg ? ACC_CLUSTER_BACK - ACC_CLUSTER_SIDE : 0) + mg, on.z1 - mg, lo.z, hi.z);
        p.y = on.y;
      } else p.y = ACC_FLOOR_Y;
    }
  } else {
    const ext = [lo, hi].map(v => v.dot(S.axis)), elo = Math.min(...ext), ehi = Math.max(...ext);
    const along = fit(p.dot(S.axis), S.lo, S.hi, elo, ehi), cur = p.dot(S.axis);
    p.addScaledVector(S.axis, along - cur);
    p.y = fit(p.y, S.ymin, S.ymax, lo.y, hi.y);
  }
  obj.updateMatrixWorld(true);
}

// true when obj (plus the required gap) touches another accessory or the door opening; a free item also may not be inside a
// bench body or the heater.
function accCollides(obj) {
  const raw = accBoxOf(obj), box = raw.clone().expandByScalar(ACC_MOVE_GAP / 2);
  if (!accDrag) for (const o of accPlaced) {          // while dragging, an item may pass over the others; it is sorted out on release
    if (o === obj || !o.parent) continue;
    if (box.intersectsBox(accBoxOf(o).expandByScalar(ACC_MOVE_GAP / 2))) return true;
  }
  if (accDoorBox && box.intersectsBox(accDoorBox)) return true;
  if (obj.userData.accSurf.type === 'free') for (const s of accSolids) if (raw.intersectsBox(s)) return true;
  return false;
}

// ---- Pointer handling ------------------------------------------------------------------------------
const accRay = new THREE.Raycaster(), accNdc = new THREE.Vector2();
function accPickAt(e) {
  const r = renderer.domElement.getBoundingClientRect();
  accNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  accRay.setFromCamera(accNdc, camera);
  // first solid thing under the pointer (walls block, glass does not); it counts only if it is an accessory
  const see = m => { const mt = Array.isArray(m.material) ? m.material[0] : m.material; return !(mt && mt.transparent && mt.opacity < 0.6); };
  const hit = accRay.intersectObject(saunaGroup, true).find(h => h.object.visible && see(h.object));
  if (!hit) return null;
  let o = hit.object;
  while (o && !o.userData.accItem) o = o.parent;
  return o ? { obj: o, point: hit.point } : null;
}

let accHintTimer = null;
function accMoveHint(text, warn) {
  const el = document.getElementById('acc-move-hint');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('text-amber-300', !!warn);
  el.classList.toggle('text-slate-300', !warn);
  clearTimeout(accHintTimer);
  if (warn) accHintTimer = setTimeout(() => accMoveHint(ACC_MOVE_TIP, false), 1400);
}

function accMoveDown(e) {
  if (!accMoveOn || e.button !== 0) return;
  const pick = accPickAt(e);
  if (!pick) { accEmpty = { x: e.clientX, y: e.clientY }; return; }   // empty space: the camera orbits as usual; a short click deselects (accMoveUp)
  accEmpty = null;
  e.stopImmediatePropagation(); e.preventDefault();
  const obj = pick.obj, S = obj.userData.accSurf;
  accSelect(obj.userData.accItem);                     // clicking (or grabbing) an accessory selects it; only a selected one can be rotated
  const free = S.type === 'free';
  const plane = free
    ? new THREE.Plane(new THREE.Vector3(0, 1, 0), -pick.point.y)
    : new THREE.Plane().setFromNormalAndCoplanarPoint(S.normal, pick.point);
  const offset = obj.position.clone().sub(pick.point);
  if (free) offset.y = 0;                                // the height always comes from what the item stands on
  // stuck = it already overlaps something (e.g. a default spot in a small room): let it move freely until it is clear
  accDrag = { obj, plane, offset, last: obj.position.clone(), stuck: accCollides(obj),
              start: { pos: obj.position.clone(), ry: obj.rotation.y, surf: S, box: obj.userData.accBox.clone(), on: obj.userData.accOn }, grabH: pick.point.y - obj.position.y, oa: S.axis ? offset.dot(S.axis) : 0, oy: offset.y };
  controls.enabled = false;
  try { renderer.domElement.setPointerCapture(e.pointerId); } catch (err) { /* synthetic events have no capture */ }
  renderer.domElement.style.cursor = ACC_CUR_DRAG;
}

// Cursors in Move Accessories mode (user, 2026-12-08: the hand was not helpful): a four-way arrow "move" cursor over a movable item,
// filled amber while it is being dragged. Falls back to the standard 'move' cursor.
const ACC_CUR_HOVER = 'url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2232%22 height=%2232%22 viewBox=%220 0 32 32%22%3E%3Cpath d=%22M16 3l4.5 5h-3v6h6v-3l5 4.5-5 4.5v-3h-6v6h3L16 29l-4.5-5h3v-6h-6v3L3 16.5 8 12v3h6V9h-3z%22 fill=%22%23ffffff%22 stroke=%22%232a1d12%22 stroke-width=%221.6%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E") 16 16, move';
const ACC_CUR_DRAG = 'url("data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2232%22 height=%2232%22 viewBox=%220 0 32 32%22%3E%3Cpath d=%22M16 3l4.5 5h-3v6h6v-3l5 4.5-5 4.5v-3h-6v6h3L16 29l-4.5-5h3v-6h-6v3L3 16.5 8 12v3h6V9h-3z%22 fill=%22%23f2b24c%22 stroke=%22%232a1d12%22 stroke-width=%221.6%22 stroke-linejoin=%22round%22/%3E%3C/svg%3E") 16 16, move';

function accMoveMove(e) {
  if (accDrag) { accDrag.ptr = { clientX: e.clientX, clientY: e.clientY }; return; }   // the frame loop (accTick) moves the item smoothly
  accMoveMoveCore(e); accSelUpdateBox();
}

// Where the pointer ray meets an inside wall that faces it (the wall's inner face, between 30 cm and the ceiling).
function accWallHit() {
  const H = state.height / 100, o = accRay.ray.origin, d = accRay.ray.direction;
  let best = null;
  for (const w of accWalls) {
    const den = d.dot(w.normal);
    if (den > -1e-6) continue;                           // this wall faces away from the pointer
    const t = w.p0.clone().sub(o).dot(w.normal) / den;
    if (t <= 0) continue;
    const P = o.clone().addScaledVector(d, t);
    if (Math.abs(P.dot(w.axis)) > w.half || P.y < 0.30 || P.y > H - 0.06) continue;
    if (!best || t < best.t) best = { t, P, w };
  }
  return best;
}

// After a drop on top of another accessory: move to the closest free spot (rings of 2 cm steps, up to 1.5 m away).
function accNearestFree(obj) {
  const base = obj.position.clone(), on0 = obj.userData.accOn, S = obj.userData.accSurf;
  const dirs = [];
  if (S.type === 'wall') { const u = new THREE.Vector3(0, 1, 0), a = S.axis; [a, a.clone().negate(), u, u.clone().negate(), a.clone().add(u), a.clone().sub(u), a.clone().negate().add(u), a.clone().negate().sub(u)].forEach(v => dirs.push(v.normalize())); }
  else for (let i = 0; i < 24; i++) dirs.push(new THREE.Vector3(Math.cos(i * Math.PI / 12), 0, Math.sin(i * Math.PI / 12)));
  for (let r = 0.02; r <= 1.5; r += 0.02) {
    for (const v of dirs) {
      obj.userData.accOn = on0;
      obj.position.copy(base).addScaledVector(v, r);
      accClamp(obj);
      if (!accCollides(obj)) return true;
    }
  }
  obj.userData.accOn = on0; obj.position.copy(base); obj.updateMatrixWorld(true);
  return false;
}

// Try each candidate position in turn; the first free one wins. A later one means the item slid along a neighbour.
function accSlide(obj, last, tries) {
  const on0 = obj.userData.accOn;
  for (let i = 0; i < tries.length; i++) {
    obj.userData.accOn = on0;
    obj.position.copy(tries[i]);
    accClamp(obj);
    if (!accCollides(obj)) {
      last.copy(obj.position);
      if (i > 0) accMoveHint('Not enough space — keep ' + Math.round(ACC_MOVE_GAP * 100) + ' cm between items', true);
      return;
    }
  }
  obj.userData.accOn = on0;
  obj.position.copy(last);
  obj.updateMatrixWorld(true);
  accMoveHint('Not enough space — keep ' + Math.round(ACC_MOVE_GAP * 100) + ' cm between items', true);
}

function accMoveMoveCore(e) {
  if (!accMoveOn) return;
  if (!accDrag) { renderer.domElement.style.cursor = accPickAt(e) ? ACC_CUR_HOVER : ''; return; }
  const r = renderer.domElement.getBoundingClientRect();
  accNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  accRay.setFromCamera(accNdc, camera);
  const { obj, last } = accDrag, S = obj.userData.accSurf;
  let target;

  if (S.type === 'wall' && S.hop) {
    // inside wall item: follow the pointer over whichever inside wall it is on, and hop to another wall when the pointer goes there
    const hit = accWallHit();
    if (hit && !accSameAngle(hit.w.ry, S.ry)) {
      const old = { pos: obj.position.clone(), ry: obj.rotation.y, surf: S, box: obj.userData.accBox.clone() };
      obj.rotation.y = hit.w.ry; obj.userData.accSurf = hit.w.surf; accMeasureBox(obj);
      obj.position.copy(hit.P).addScaledVector(hit.w.normal, 0.014);
      accClamp(obj);
      if (accCollides(obj)) {                            // that spot is taken: stay on the old wall
        obj.rotation.y = old.ry; obj.userData.accSurf = old.surf; obj.userData.accBox = old.box; obj.position.copy(old.pos); obj.updateMatrixWorld(true);
        accMoveHint('Not enough space on that wall', true);
      } else { last.copy(obj.position); accDrag.oa = 0; accDrag.oy = 0; accDrag.stuck = false; }
      return;
    }
    if (hit) target = hit.P.clone().addScaledVector(S.normal, 0.014).addScaledVector(S.axis, accDrag.oa).add(new THREE.Vector3(0, accDrag.oy, 0));
  }
  if (!target) {
    if (S.type === 'free') accDrag.plane.constant = -(last.y + accDrag.grabH);   // keep the grab plane at the height of the grabbed point
    const hitP = accRay.ray.intersectPlane(accDrag.plane, new THREE.Vector3());
    if (!hitP) return;
    target = hitP.add(accDrag.offset);
  }
  {                                                          // glide toward the pointer instead of jumping to it
    const gap = target.clone().sub(last); if (S.type === 'free') gap.y = 0;
    if (gap.length() > 0.0015) target = last.clone().addScaledVector(gap, ACC_EASE); else if (S.type === 'free') target.y = last.y;
  }
  if (accDrag.stuck) {
    obj.position.copy(target); accClamp(obj); last.copy(obj.position);
    accDrag.stuck = accCollides(obj);
    return;
  }
  // try the full move, then each direction on its own, so the item slides along a neighbour instead of sticking
  accSlide(obj, last, S.type === 'wall'
    ? [target, new THREE.Vector3(target.x, last.y, target.z), new THREE.Vector3(last.x, target.y, last.z)]
    : [target, new THREE.Vector3(target.x, last.y, last.z), new THREE.Vector3(last.x, last.y, target.z)]);
}

function accMoveUp(e) {
  if (!accDrag) {
    // a short click on empty space (not an orbit drag) deselects
    if (accMoveOn && accEmpty && Math.hypot(e.clientX - accEmpty.x, e.clientY - accEmpty.y) < 5) accDeselect();
    accEmpty = null;
    return;
  }
  const obj = accDrag.obj, st = accDrag.start;
  obj.position.copy(accDrag.last); obj.updateMatrixWorld(true);                        // drop the lift animation: land exactly on the logical spot
  accDrag = null;
  if (accCollides(obj) && !accNearestFree(obj)) {                                      // dropped on another accessory and no free spot nearby: back where it was
    obj.rotation.y = st.ry; obj.userData.accSurf = st.surf; obj.userData.accBox = st.box; obj.userData.accOn = st.on;
    obj.position.copy(st.pos); obj.updateMatrixWorld(true);
    accMoveHint('No free spot there — put back', true);
  }
  const d = obj.position.clone().sub(obj.userData.accHome);
  if (!state.accMoved) state.accMoved = {};
  if (d.length() > 1e-4 || state.accMoved[obj.userData.accItem]) {                  // a plain click is not a move
    const rec = { x: d.x, y: d.y, z: d.z };
    if (obj.userData.accSurf.hop) rec.ry = obj.rotation.y;                            // which inside wall it hangs on
    state.accMoved[obj.userData.accItem] = rec;
  }
  accDrag = null;
  controls.enabled = true;
  try { if (renderer.domElement.hasPointerCapture(e.pointerId)) renderer.domElement.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  renderer.domElement.style.cursor = ACC_CUR_HOVER;
}

// capture: true so this runs before OrbitControls on the same canvas (it is stopped when an accessory is grabbed)
renderer.domElement.addEventListener('pointerdown', accMoveDown, { capture: true });
renderer.domElement.addEventListener('pointermove', accMoveMove);
renderer.domElement.addEventListener('pointerup', accMoveUp);
renderer.domElement.addEventListener('pointercancel', accMoveUp);

// ---- Selecting and rotating ------------------------------------------------------------------------
function accSelObj() { return accSelKey ? (accPlaced.find(o => o.userData.accItem === accSelKey && o.parent) || null) : null; }
function accSelUpdateBox() {
  const o = accSelObj();
  if (accSelHelper && o) accSelHelper.box.copy(accBoxOf(o)).expandByScalar(0.006);
}
// Outline + rotate bar for the selected item; hides both when nothing (valid) is selected or the toggle is off.
function accSelRefresh() {
  const o = accMoveOn ? accSelObj() : null;
  if (!o) accSelKey = null;
  if (o && !accSelHelper) {
    accSelHelper = new THREE.Box3Helper(new THREE.Box3(), 0xffc457);
    accSelHelper.material.depthTest = false; accSelHelper.renderOrder = 999;
    scene.add(accSelHelper);
  }
  if (accSelHelper) accSelHelper.visible = !!o;
  const bar = document.getElementById('acc-rot-bar');
  if (bar) bar.classList.toggle('hidden', !o);
  if (!o) return;
  accSelUpdateBox();
  const bench = o.userData.accSurf.type !== 'wall', deg = Math.round(((state.accRot && state.accRot[accSelKey]) || 0) * 180 / Math.PI);
  document.getElementById('acc-rot-name').textContent = ACC_ITEMS[accSelKey] || accSelKey;
  document.getElementById('acc-rot-angle').textContent = (deg > 0 ? '+' : '') + deg + '°';
  document.getElementById('acc-rot-left').disabled = !bench;
  document.getElementById('acc-rot-right').disabled = !bench;
  document.getElementById('acc-rot-reset').disabled = !bench || deg === 0;
  document.getElementById('acc-rot-note').classList.toggle('hidden', bench);
}
function accSelect(key) { accSelKey = key; accSelRefresh(); }
function accDeselect() { accSelKey = null; accSelRefresh(); }

// Turn a bench item to `ang` radians (relative to its default angle). If the new footprint touches a neighbour, slide it to the
// nearest free spot on its bench; if there is none, put everything back and return false.
function accSetRot(obj, ang) {
  if (obj.userData.accSurf.type === 'wall') return false;
  const key = obj.userData.accItem, oldRotY = obj.rotation.y, oldPos = obj.position.clone(), oldBox = obj.userData.accBox.clone();
  const alreadyTouching = accCollides(obj), on0 = obj.userData.accOn;
  obj.rotation.y = obj.userData.accRot0 + ang;
  accMeasureBox(obj);
  accClamp(obj);
  if (accCollides(obj) && !alreadyTouching && !accSettle(obj)) {
    obj.rotation.y = oldRotY; obj.position.copy(oldPos); obj.userData.accBox = oldBox; obj.userData.accOn = on0; obj.updateMatrixWorld(true);
    return false;
  }
  if (!state.accRot) state.accRot = {};
  if (!state.accMoved) state.accMoved = {};
  if (ang === 0) delete state.accRot[key]; else state.accRot[key] = ang;
  const d = obj.position.clone().sub(obj.userData.accHome);           // the turn may have slid it: keep that as a move
  if (d.length() > 1e-4 || state.accMoved[key]) state.accMoved[key] = { x: d.x, y: d.y, z: d.z };
  obj.updateMatrixWorld(true);
  return true;
}
function accTurn(dir, fine) {
  const o = accSelObj();
  if (!o) return;
  if (o.userData.accSurf.type === 'wall') { accMoveHint('Wall items stay flat on the wall', true); return; }
  const cur = (state.accRot && state.accRot[accSelKey]) || 0;
  let ang = cur + dir * (fine ? ACC_ROT_STEP / 3 : ACC_ROT_STEP);
  ang = Math.atan2(Math.sin(ang), Math.cos(ang));                      // keep within -180..180 degrees
  if (Math.abs(ang) < 1e-3) ang = 0;
  if (!accSetRot(o, ang)) accMoveHint('Not enough space to turn it here', true);
  accSelRefresh();
}
document.getElementById('acc-rot-left').addEventListener('click', () => accTurn(1, false));
document.getElementById('acc-rot-right').addEventListener('click', () => accTurn(-1, false));
document.getElementById('acc-rot-reset').addEventListener('click', () => { const o = accSelObj(); if (o) { accSetRot(o, 0); accSelRefresh(); } });
document.addEventListener('keydown', e => {
  if (!accMoveOn || !accSelKey || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes(t.type)))) return;
  const k = e.key.toLowerCase();
  if (k === 'q') { accTurn(1, e.shiftKey); e.preventDefault(); }
  else if (k === 'e') { accTurn(-1, e.shiftKey); e.preventDefault(); }
  else if (e.key === 'Escape') accDeselect();
});

// The "Move Accessories" checkbox only shows while a set is chosen (user, 2026-12-08). Called on every rebuild by buildAccessorySet().
function accMoveSyncVisible(hasSet) {
  const chk = document.getElementById('chk-moveacc'), label = chk.closest('label');
  if (label) label.style.display = hasSet ? '' : 'none';
  if (!hasSet && chk.checked) { chk.checked = false; chk.dispatchEvent(new Event('change')); }   // also leaves move mode and hides the hint
}

document.getElementById('chk-moveacc').addEventListener('change', e => {
  accMoveOn = e.target.checked;
  document.getElementById('acc-move-hint').classList.toggle('hidden', !accMoveOn);
  accMoveHint(ACC_SETS[state.accSet] ? ACC_MOVE_TIP : 'Choose an accessory set first (tab 04)', !ACC_SETS[state.accSet]);
  if (!accMoveOn) { renderer.domElement.style.cursor = ''; accDeselect(); }
});

// ---- Frame loop: smooth dragging + the rotate bar that follows the selected accessory ----------------
const accTmpV = new THREE.Vector3();
function accTick() {
  requestAnimationFrame(accTick);
  if (!accMoveOn) return;
  if (accDrag && accDrag.ptr) {
    const { obj, last } = accDrag;
    accMoveMoveCore(accDrag.ptr);
    if (obj.userData.accSurf.type === 'free') {              // ease the height too, so it rises onto / drops off a bench softly
      const v = accDrag.visY === undefined ? last.y : accDrag.visY;
      const ny = Math.abs(last.y - v) < 0.0008 ? last.y : v + (last.y - v) * 0.3;
      accDrag.visY = ny; obj.position.y = ny; obj.updateMatrixWorld(true);
    }
  }
  accSelUpdateBox();
  accPlaceRotBar();
}
function accPlaceRotBar() {
  const bar = document.getElementById('acc-rot-bar'), o = accSelObj();
  if (!bar || !o || bar.classList.contains('hidden')) return;
  const r = renderer.domElement.getBoundingClientRect(), b = accBoxOf(o);
  const toScreen = (x, y, z) => { accTmpV.set(x, y, z).project(camera); return { x: r.left + (accTmpV.x + 1) / 2 * r.width, y: r.top + (1 - accTmpV.y) / 2 * r.height, z: accTmpV.z }; };
  const c = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  const top = toScreen(c, b.max.y, cz), bot = toScreen(c, b.min.y, cz);
  if (top.z > 1) { bar.style.visibility = 'hidden'; return; }
  const w = bar.offsetWidth, h = bar.offsetHeight, gap = 14;
  let x = top.x - w / 2, y = top.y - h - gap;
  if (y < r.top + 8) y = bot.y + gap;                                      // no room above: put it under the item
  x = Math.max(r.left + 6, Math.min(r.right - w - 6, x));
  y = Math.max(r.top + 6, Math.min(r.bottom - h - 6, y));
  bar.style.visibility = '';
  bar.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
}
accTick();
