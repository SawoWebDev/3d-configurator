/* js/ui/door.js
 * UI: click the glass door to open / close it. buildSauna() puts the moving leaf in `doorLeaf`.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

const DOOR_OPEN_ANGLE = Math.PI * 0.53;   // about 95 degrees, swings outward
let doorLeaf = null;                      // null while the front is hidden (cutaway / plan view)

// The hinge side decides the turn direction, so the leaf always swings out of the cabin.
function doorTargetAngle() { return state.doorOpen ? doorLeaf.userData.doorSide * DOOR_OPEN_ANGLE : 0; }

// Called every frame by animate()
function updateDoor() {
  if (!doorLeaf) return;
  const target = doorTargetAngle(), diff = target - doorLeaf.rotation.y;
  doorLeaf.rotation.y = Math.abs(diff) < 0.002 ? target : doorLeaf.rotation.y + diff * 0.1;
}

const doorRay = new THREE.Raycaster(), doorNdc = new THREE.Vector2();
// True when the first thing under the pointer is part of the door
function doorAt(e) {
  if (!doorLeaf) return false;
  const r = renderer.domElement.getBoundingClientRect();
  doorNdc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  doorRay.setFromCamera(doorNdc, camera);
  const hit = doorRay.intersectObject(saunaGroup, true).find(h => h.object.visible);
  let o = hit && hit.object;
  while (o && o !== doorLeaf) o = o.parent;
  return !!o;
}

// A click is a press and release on the same spot; a longer drag is the camera orbiting.
let doorDown = null, doorHover = false;
renderer.domElement.addEventListener('pointerdown', e => {
  doorDown = e.button === 0 && doorAt(e) ? { x: e.clientX, y: e.clientY } : null;
});
renderer.domElement.addEventListener('pointerup', e => {
  if (doorDown && Math.hypot(e.clientX - doorDown.x, e.clientY - doorDown.y) < 5 && doorAt(e)) state.doorOpen = !state.doorOpen;
  doorDown = null;
});
renderer.domElement.addEventListener('pointermove', e => {
  if (e.buttons) return;
  const over = doorAt(e);
  if (over) renderer.domElement.style.cursor = 'pointer';
  else if (doorHover && renderer.domElement.style.cursor === 'pointer') renderer.domElement.style.cursor = '';
  doorHover = over;
});
