/* js/core/helpers.js
 * CORE: small 3D helpers used by every builder (clearGroup, addBox).
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 5. PROCEDURAL 3D SAUNA BUILDER (SAWO CABINS, BENCHES, ACCESSORIES & HEATERS)
// =========================================================================
function clearGroup(group) {
  while (group.children.length > 0) {
    const obj = group.children[0];
    group.remove(obj);
    if (obj.geometry) obj.geometry.dispose();
    obj.traverse(o => { if (o.isInstancedMesh) o.dispose(); });   // stone instances (js/core/stones.js)
  }
}

function addBox(parent, w, h, d, mat, x, y, z, castShadow = true, receiveShadow = true) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}
