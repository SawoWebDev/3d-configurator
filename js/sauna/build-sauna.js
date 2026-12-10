/* js/sauna/build-sauna.js
 * SAUNA: buildSauna() - rebuilds cabin, benches, heater, glass, lights from `state`.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// Floor levels (m): grey sub-floor, top of the raised wooden floor, boards at the bottom of the heater opening
const SUB_TOP = 0.042, FLOOR_TOP = 0.12, PIT_BOARD = 0.012;
// darker copy of a bench wood material, for the shaded inside of the heater opening (made once per material and shade)
const shadedWoodCache = new Map();
function shadedWood(mat, shade) {
  const key = mat.uuid + shade;
  if (!shadedWoodCache.has(key)) { const m = mat.clone(); m.color.multiplyScalar(shade); if (m.emissive) m.emissive.multiplyScalar(shade); shadedWoodCache.set(key, m); }
  return shadedWoodCache.get(key);
}

function buildSauna() {
  edgePieceNo = 0;      // room-edges.js: number the cap / post pieces from 1 every build, so their grain offset and wood tone stay the same when the room is rebuilt (heater turned, moved ...)
  clearGroup(saunaGroup);
  clearGroup(dimsGroup);
  clearGroup(ledLightsGroup);
  doorLeaf = null;

  const eng = computeEngineering();
  const { resolvedHeaterSide, selectedHeater } = eng;
  const wallT = 0.085; // SAWO insulated element wall thickness
  // Sliders / presets are EXTERIOR sizes (as on sawo.com). Derive the interior clear size the benches & heater are built in.
  const W = eng.W - wallT * 2;
  const D = eng.D - wallT * 2;
  const H = eng.H - 0.04 - 0.07;           // minus base plinth and roof cap
  const halfW = W / 2;
  const halfD = D / 2;

  const wallWoodMat = createPanelMaterial(state.species, state.orientation, W, H);
  const shellTrim = createWallMaterial(state.species, 'vertical', 1.0, 1.0);   // exterior posts, frames & cap
  // wall core behind the cladding: seen on the cut edges in the cutaway / plan view. Same wood as the walls, slightly darker
  // (user 2026-12-10: was a flat dark brown). Fine grain repeat so the thin end faces do not stretch the texture.
  const exteriorWallMat = createWallMaterial(state.species, 'vertical', 0.2, 2.0);
  exteriorWallMat.color.multiplyScalar(0.84);

  const hideTopAndFront = state.cutaway || state.cameraMode === 'top';

  // -----------------------------------------------------------------------
  // A. FLOOR BASE (the wooden floor boards are laid after the heater, section I2)
  // -----------------------------------------------------------------------
  addBox(saunaGroup, W + wallT * 2 + 0.02, 0.04, D + wallT * 2 + 0.02, shellTrim, 0, 0.02, 0, true, true);   // base plinth
  // bare grey sub-floor inside the walls: this is what shows under the benches and between the floor boards
  addBox(saunaGroup, W, 0.002, D, new THREE.MeshStandardMaterial({ color: 0x85817c, roughness: 0.95 }), 0, 0.041, 0, false, true);

  // -----------------------------------------------------------------------
  // B-D. SHELL — modelled on the real SAWO renders (standalone check: sawo-3d/rooms/index.html)
  //      Sliders = exterior size. Interior (benches, heater, accessories) is built below, unchanged.
  // -----------------------------------------------------------------------
  const FLY = 0.04, OW = W + wallT * 2, OD = D + wallT * 2;
  const topIn = FLY + H, bodyY = FLY + H / 2;
  const fz = halfD + wallT;                         // outer face of the front wall
  const fd = wallT + 0.015, fcz = halfD + fd / 2;   // frame depth / centre (sits 1.5 cm proud of the wall)

  // Exterior cladding sheet (faces +Z in local space), optionally split in SAWO-style panel columns
  function clad(len, hgt, cx, cy, cz, rotY, colMax = 99) {
    const g = new THREE.Group(); g.position.set(cx, cy, cz); g.rotation.y = rotY;
    const n = Math.max(1, Math.round(len / colMax)), cw = len / n, gap = n > 1 ? 0.005 : 0;
    for (let i = 0; i < n; i++) {
      const w = cw - gap;
      const m = createPanelMaterial(state.species, state.orientation, w, hgt, cy - hgt / 2 - 0.04);
      m.map.offset.x = rotY === 0 ? (cx - len / 2) / HEMLOCK_TILE_W : i * 0.37;   // offset.y stays: boards level across pieces
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt), m);
      pl.position.x = -len / 2 + cw * (i + 0.5); pl.receiveShadow = true; g.add(pl);
      if (i) addBox(g, 0.038, hgt, 0.01, shellTrim, -len / 2 + cw * i, 0, 0.004);   // cover strip over the joint
    }
    saunaGroup.add(g);
  }
  function addBadge(x, y, z) {
    // The accessory-set "SAUNA" sign (Module 04) goes above the door: skip this built-in badge then, so there is only one
    const sign = buildSaunaSign(); sign.position.set(x, y, z); saunaGroup.add(sign);
  }
  // SAWO door handle (user's product render): a round wooden bar on each side of the glass, joined by two wood + chrome
  // standoffs; the outer (+Z) bar has a chrome collar at each standoff. Proportions measured on the render.
  function addDoorHandle(parent, x, y, len, finish) {
    const wood = new THREE.MeshStandardMaterial({ map: doorHandleTex(finish), roughness: 0.55 });
    const chrome = stainlessMat();
    const R = 0.015, r = 0.0105, z = 0.055, collar = len * 0.067, standY = len * (0.5 - 0.113);
    const cyl = (rad, h, mat, px, py, pz, alongZ) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 24), mat);
      m.position.set(px, py, pz); m.castShadow = true;
      if (alongZ) m.rotation.x = Math.PI / 2;
      parent.add(m);
    };
    cyl(R, len, wood, x, y, -z);                                          // inner bar: plain wood
    const endL = len / 2 - standY - collar / 2, midL = 2 * standY - collar;
    cyl(R, midL, wood, x, y, z);
    [-1, 1].forEach(k => {
      cyl(R, endL, wood, x, y + k * (len / 2 - endL / 2), z);
      cyl(R * 0.92, collar, chrome, x, y + k * standY, z);
      const sleeve = z * 0.9;                                             // wood part, from the inner bar
      cyl(r, sleeve, wood, x, y + k * standY, -z + sleeve / 2, true);
      cyl(r * 0.82, 2 * z - sleeve, chrome, x, y + k * standY, sleeve / 2, true);
    });
  }
  // Polished stainless (door hinges and handle fittings), see stainlessEnvTex() in textures.js
  function stainlessMat() {
    return new THREE.MeshStandardMaterial({ color: 0xf2f5f8, metalness: 1, roughness: 0.12, envMap: stainlessEnvTex(), envMapIntensity: 1.35 });
  }
  // Square clamp hinge, as on the SAWO renders: two square plates with a gap at the joint, and a rectangular knuckle of
  // the door plate set into a notch of the fixed plate. u = distance from the joint, + toward the fixed side (x = u * s).
  // toGlass = against a fixed glass panel; otherwise the joint sits a little onto the door so the post does not hide it.
  function addHinge(parent, fixed, s, y, toGlass) {
    const mat = state.frontStyle === 'compact' ? new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0.5, roughness: 0.4 }) : stainlessMat();   // compact: black hinges (SAWO render)
    const dark = new THREE.MeshStandardMaterial({ color: 0x3c444d, metalness: 0.8, roughness: 0.35 });
    const H = 0.0425, W = 0.052, g = 0.0035, tabH = 0.019, tabW = 0.013, c = 0.0032, b = 0.0012, depth = 0.0036;
    const x0 = toGlass ? 0 : -s * 0.022;
    const plates = [
      [[-W, -H], [-g, -H], [-g, -tabH], [tabW, -tabH], [tabW, tabH], [-g, tabH], [-g, H], [-W, H]],           // door side + knuckle
      [[g, -H], [W, -H], [W, H], [g, H], [g, tabH + c], [tabW + c, tabH + c], [tabW + c, -tabH - c], [g, -tabH - c]],   // fixed side
    ];
    const add = (to, geo, m, x, z) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = true; to.add(mesh); };
    plates.forEach((pts, i) => {
      const shape = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u * s, v)));
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 });
      geo.translate(0, 0, -depth / 2);
      [-1, 1].forEach(face => add(i ? fixed : parent, geo, mat, x0, face * 0.0098));
    });
    // dark backing in the notch, so the knuckle outline reads from a distance
    [-1, 1].forEach(face => add(fixed, new THREE.BoxGeometry(tabW + c + g, 2 * (tabH + c), 0.001), dark, x0 + s * (tabW + c - g) / 2, face * 0.0068));
  }
  // Hinged glass leaf: origin at hinge edge, leaf extends toward -s
  // Compact door handle (SAWO 1310MS / 1313MS renders): one long flat black bar each side of the glass, two short black standoffs
  function addCompactHandle(parent, x, y, len) {
    const black = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.42, metalness: 0.25 });
    [-1, 1].forEach(k => { const b = addBoard(parent, 0.034, len, 0.03, x, y, k * 0.036, { radius: 0.008, axis: 'y' }); b.material = black; });
    [-1, 1].forEach(k => {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.072, 16), black); st.rotation.x = Math.PI / 2;
      st.position.set(x, y + k * len * 0.36, 0); parent.add(st);
    });
  }
  function addDoorLeaf(s, leafW, leafH, hingeX, yBottom, zc, hLen, toGlass = false) {
    const g = new THREE.Group(); g.position.set(hingeX, yBottom, zc);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(leafW, leafH, 0.01), glassMat);
    pane.position.set(-s * leafW / 2, leafH / 2, 0); g.add(pane);
    const hx = -s * (leafW - 0.07), hy = Math.min(leafH * 0.55, 1.05);
    if (state.frontStyle === 'compact') addCompactHandle(g, hx, hy, hLen); else addDoorHandle(g, hx, hy, hLen, state.handleFinish);
    const fixed = new THREE.Group(); fixed.position.copy(g.position);        // hinge plates that stay on the frame
    for (const hyy of state.frontStyle === 'compact' ? [0.2, 0.94, leafH - 0.18] : [0.2, leafH / 2, leafH - 0.2]) addHinge(g, fixed, s, hyy, toGlass);
    saunaGroup.add(g, fixed);
    g.userData.doorSide = s; doorLeaf = g;
    g.rotation.y = doorTargetAngle();                                       // stays open across rebuilds
  }
  // Saunova 2.0 control: black plate (box) with the cropped SAWO photo of the panel as its face (js/modules/control-img.js)
  let ctrlTex = null;
  function addControlUnit(cx, cy, z, rotY = 0) {                            // rotY -PI/2 = on the left side wall, facing out (compact rooms)
    const w = 0.105, h = w / CTRL_ASPECT;                                    // slightly bigger than before (was 8.5 x 12.5 cm)
    const g = new THREE.Group(); g.position.set(cx, cy, z); g.rotation.y = rotY; saunaGroup.add(g);
    // white housing: sides and a thin white bezel around the black glass plate (as on the SAWO photo)
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f1ee, roughness: 0.4 });
    addBox(g, w + 0.012, h + 0.012, 0.02, whiteMat, 0, 0, 0.01, false);
    if (!ctrlTex) { ctrlTex = new THREE.TextureLoader().load(CTRL_IMG); ctrlTex.colorSpace = THREE.SRGBColorSpace; ctrlTex.anisotropy = 8; }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: ctrlTex, transparent: true, alphaTest: 0.5, roughness: 0.45 }));
    face.position.set(0, 0, 0.0206); g.add(face);
  }
  // ---- B. BACK & SIDE WALLS ----
  addBox(saunaGroup, OW, H, wallT, exteriorWallMat, 0, bodyY, -halfD - wallT / 2);
  addBox(saunaGroup, W, H, 0.014, wallWoodMat, 0, bodyY, -halfD + 0.007);
  clad(OW, H, 0, bodyY, -halfD - wallT - 0.001, Math.PI);

  ['left', 'right'].forEach(side => {
    const sign = side === 'left' ? -1 : 1;
    const extX = sign * (halfW + wallT / 2), intX = sign * (halfW - 0.007), outX = sign * (halfW + wallT + 0.001);
    const rot = sign * Math.PI / 2;
    const sideWoodMat = createPanelMaterial(state.species, state.orientation, D, H);

    if (state.sideWindow === side) {
      const winW = Math.min(0.88, D * 0.52), winH = 1.12;
      const winBottomY = FLY + 0.72, winTopY = winBottomY + winH, sideSegD = (D - winW) / 2;
      addBox(saunaGroup, wallT, H, sideSegD + wallT, exteriorWallMat, extX, bodyY, -halfD - wallT / 2 + (sideSegD + wallT) / 2);
      addBox(saunaGroup, 0.014, H, sideSegD, sideWoodMat, intX, bodyY, -halfD + sideSegD / 2);
      addBox(saunaGroup, wallT, H, sideSegD + wallT, exteriorWallMat, extX, bodyY, halfD + wallT / 2 - (sideSegD + wallT) / 2);
      addBox(saunaGroup, 0.014, H, sideSegD, sideWoodMat, intX, bodyY, halfD - sideSegD / 2);
      const sillH = winBottomY - FLY;
      addBox(saunaGroup, wallT, sillH, winW, exteriorWallMat, extX, FLY + sillH / 2, 0);
      addBox(saunaGroup, 0.014, sillH, winW, sideWoodMat, intX, FLY + sillH / 2, 0);
      const headH = topIn - winTopY;
      if (headH > 0.01) {
        addBox(saunaGroup, wallT, headH, winW, exteriorWallMat, extX, winTopY + headH / 2, 0);
        addBox(saunaGroup, 0.014, headH, winW, sideWoodMat, intX, winTopY + headH / 2, 0);
      }
      clad(sideSegD + wallT, H, outX, bodyY, -(halfD + wallT) + (sideSegD + wallT) / 2, rot);
      clad(sideSegD + wallT, H, outX, bodyY, (halfD + wallT) - (sideSegD + wallT) / 2, rot);
      clad(winW, sillH, outX, FLY + sillH / 2, 0, rot);
      if (headH > 0.01) clad(winW, headH, outX, winTopY + headH / 2, 0, rot);
      addBox(saunaGroup, 0.012, winH, winW, glassMat, sign * (halfW + wallT * 0.35), winBottomY + winH / 2, 0, false, false);
      addBox(saunaGroup, wallT + 0.01, 0.024, winW, shellTrim, sign * (halfW + wallT / 2), winBottomY + 0.012, 0);
      addBox(saunaGroup, wallT + 0.01, 0.024, winW, shellTrim, sign * (halfW + wallT / 2), winTopY - 0.012, 0);
    } else {
      addBox(saunaGroup, wallT, H, D, exteriorWallMat, extX, bodyY, 0);
      addBox(saunaGroup, 0.014, H, D, sideWoodMat, intX, bodyY, 0);
      clad(OD, H, outX, bodyY, 0, rot, 0.62);       // two panel columns, like the SAWO side walls
    }
  });

  // cover strips over the wall element joints inside, the same wood strip as outside (about every 62 cm)
  const joints = (len, put) => { const n = Math.max(1, Math.round(len / 0.62)); for (let i = 1; i < n; i++) put(-len / 2 + len * i / n); };
  joints(W, x => addBox(saunaGroup, 0.038, H, 0.006, shellTrim, x, bodyY, -halfD + 0.017, false));
  [-1, 1].forEach(sx => {
    if (state.sideWindow !== (sx < 0 ? 'left' : 'right')) joints(D, z => addBox(saunaGroup, 0.006, H, 0.038, shellTrim, sx * (halfW - 0.017), bodyY, z, false));
  });

  // room corners (user, 2026-12-08: "instead of one, make it 2" - replaces the single square post): in each back corner two
  // strips like the ones on the walls, one per wall, pushed together into the corner (user: no space between them). Each
  // stops at the other's face, which leaves a fine groove, so they still read as two. Plus one at the front of each side wall.
  const cornerAt = 0.020 + 0.019;                                     // other strip's face + half a strip
  [-1, 1].forEach(sx => {
    // dark streak where the two strips meet, so they read as separate boards (user, 2026-12-08)
    addBox(saunaGroup, 0.005, H, 0.005, shadedWood(shellTrim, 0.22), sx * (halfW - 0.020), bodyY, -halfD + 0.020, false);
    addBox(saunaGroup, 0.038, H, 0.006, shellTrim, sx * (halfW - cornerAt), bodyY, -halfD + 0.017, false);
    addBox(saunaGroup, 0.006, H, 0.038, shellTrim, sx * (halfW - 0.017), bodyY, -halfD + cornerAt, false);
    addBox(saunaGroup, 0.006, H, 0.038, shellTrim, sx * (halfW - 0.017), bodyY, halfD - 0.019, false);
  });

  // rear corner posts
  [-1, 1].forEach(sx => addBox(saunaGroup, 0.04, H, 0.04, shellTrim, sx * (halfW + wallT - 0.012), bodyY, -(halfD + wallT - 0.012)));

  // ---- TOP FRAME (SAWO cabin render): one flat wooden fascia flush round the cabin, 11 cm high, no overhang ----
  const TOP_DROP = 0.04, TOP_H = 0.11;                // how far it reaches below / its height
  // plain wood: one board of the hemlock picture along the piece, so there are no board joints on the face
  const plainWood = (len, vertical = false) => {
    const m = createWallMaterial(state.species, vertical ? 'vertical' : 'horizontal', vertical ? 0.125 : len * 1.13, vertical ? len * 1.13 : 0.125);
    m.map.offset.y = (vertical ? 17 : 16) / 24;          // a straight-grain board
    return m;
  };

  // ---- C. FRONT (style-specific) + D. ROOF ----
  let accFront = null;   // door geometry handed to the accessory module (sign / plaque / sand timer placement)
  if (!hideTopAndFront) {
    const s = state.doorPos === 'left' ? -1 : 1;     // hinge side

    if (state.frontStyle === 'glasswall') {
      // GLASS FRONT: wide corner posts, full-width glass, beam with badge
      const post = 0.09, rail = 0.05;
      const openBottom = FLY + rail, openTop = topIn - TOP_DROP, openH = openTop - openBottom, openW = OW - 2 * post;
      const postMat = plainWood(H, true), signY = openTop + TOP_H / 2;
      [-1, 1].forEach(sx => addBox(saunaGroup, post, H, fd, postMat, sx * (OW / 2 - post / 2), bodyY, fcz));
      addBox(saunaGroup, openW, rail, fd, plainWood(openW), 0, FLY + rail / 2, fcz);
      addBadge(0, signY, fz + 0.022);
      const doorW = Math.min(0.66, openW - 0.1), gz = halfD + wallT * 0.45;
      accFront = { style: 'glass', s, doorCx: state.doorPos === 'center' ? 0 : s * (OW / 2 - post - doorW / 2),
                   doorW, headerY: signY, signZ: fz + 0.022, fz };
      if (state.doorPos === 'center') {
        const fw = (openW - doorW) / 2;
        [-1, 1].forEach(sx => addBox(saunaGroup, fw, openH, 0.012, glassMat, sx * (openW / 2 - fw / 2), openBottom + openH / 2, gz, false, false));
        addDoorLeaf(1, doorW - 0.004, openH, doorW / 2, openBottom, gz, 0.78, true);
      } else {
        const fw = openW - doorW;
        addBox(saunaGroup, fw, openH, 0.012, glassMat, -s * (OW / 2 - post - fw / 2), openBottom + openH / 2, gz, false, false);
        addDoorLeaf(s, doorW - 0.004, openH, s * (OW / 2 - post), openBottom, gz, 0.78);
      }
    } else {
      const compact = state.frontStyle === 'compact';
      const headerH = compact ? 0.14 : 0.15, jamb = compact ? 0.04 : 0.045;
      const openBottom = FLY + 0.02, openTop = topIn - headerH, openH = openTop - openBottom;
      const postFar = compact ? 0.085 : 0.055, postHinge = compact ? 0.055 : 0;
      const frameW = compact ? OW - postFar - postHinge : 0.66;
      const midDoor = !compact && state.doorPos === 'center';   // standard front with the door in the middle (plans xxxxMD / MS / MIL...): panels on both sides (user 2026-12-10)
      const doorCx = midDoor ? 0 : s * (OW / 2 - postHinge - frameW / 2);
      const hz = halfD + wallT / 2;
      accFront = { style: compact ? 'compact' : 'standard', s, doorCx, doorW: frameW,
                   headerY: openTop + 0.068, signZ: fz + 0.007, fz, panelW: midDoor ? (OW - frameW - 2 * postFar) / 2 : OW - frameW - postFar };

      // wood-panel part (standard only): panel between the far corner post and the door frame
      const panelW = midDoor ? (OW - frameW - 2 * postFar) / 2 : OW - frameW - postFar;
      (!compact && panelW > 0.02 ? (midDoor ? [-1, 1] : [-s]) : []).forEach(psg => {
        const panelCx = psg * (OW / 2 - postFar - panelW / 2);
        const pm = createPanelMaterial(state.species, state.orientation, panelW, H);
        addBox(saunaGroup, panelW, H, wallT, exteriorWallMat, panelCx, bodyY, hz);
        addBox(saunaGroup, panelW, H, 0.014, pm, panelCx, bodyY, halfD - 0.007);
        clad(panelW, H, panelCx, bodyY, fz + 0.001, 0);
        if (panelW > 0.2 && psg === -s) addControlUnit(panelCx, 1.3, fz);        // SAWO control unit on the panel (left of a right-hinged door)
      });
      // far corner post (+ hinge-side post on compact)
      addBox(saunaGroup, postFar, H, fd, shellTrim, -s * (OW / 2 - postFar / 2), bodyY, fcz);
      if (midDoor) addBox(saunaGroup, postFar, H, fd, shellTrim, s * (OW / 2 - postFar / 2), bodyY, fcz);
      if (postHinge) addBox(saunaGroup, postHinge, H, fd, shellTrim, s * (OW / 2 - postHinge / 2), bodyY, fcz);

      // header above the door with badge
      const hm = createPanelMaterial(state.species, state.orientation, frameW, headerH, openTop - 0.04);
      addBox(saunaGroup, frameW, headerH, wallT, exteriorWallMat, doorCx, openTop + headerH / 2, hz);
      addBox(saunaGroup, frameW, headerH, 0.014, hm, doorCx, openTop + headerH / 2, halfD - 0.007);
      clad(frameW, headerH, doorCx, openTop + headerH / 2, fz + 0.001, 0);
      addBadge(doorCx, openTop + 0.068, fz + 0.007);

      // the corner trim carries on above the door, like the far corner
      if (!compact) addBox(saunaGroup, jamb, headerH, fd, shellTrim, doorCx + s * (frameW / 2 - jamb / 2), openTop + headerH / 2, fcz);

      // door frame
      [-1, 1].forEach(j => addBox(saunaGroup, jamb, openH, fd, shellTrim, doorCx + j * (frameW / 2 - jamb / 2), openBottom + openH / 2, fcz));
      addBox(saunaGroup, frameW, 0.03, fd, shellTrim, doorCx, openBottom + 0.015, fcz);
      addBox(saunaGroup, frameW, 0.025, fd, shellTrim, doorCx, openTop + 0.0125, fcz);

      const hingeX0 = midDoor ? doorCx + s * (frameW / 2 - jamb) : s * (OW / 2 - postHinge - jamb), inW = frameW - 2 * jamb;
      const leafW = compact ? Math.min(0.62, inW) : inW;                    // compact: door 0.62 m (plan), fixed glass for the rest
      addDoorLeaf(s, leafW, openH - 0.06, hingeX0, openBottom + 0.03, halfD + wallT * 0.45, compact ? 1.08 : 0.72);
      if (compact && inW - leafW > 0.02) addBox(saunaGroup, inW - leafW, openH - 0.06, 0.012, glassMat, hingeX0 - s * (leafW + (inW - leafW) / 2), openBottom + 0.03 + (openH - 0.06) / 2, halfD + wallT * 0.45, false, false);

      if (compact) {
        // controls on the left side wall, entry step in front (as in the SAWO compact render)
        const cx = -(halfW + wallT), cz = fz - 0.28;
        addControlUnit(cx - 0.004, 1.3, cz, -Math.PI / 2);       // same white-framed Saunova 2.0 control sticker as the standard rooms, facing out
        // entry step 0.35 m deep: width 0.79 m (1310MS) / 1.09 m (1313MS) as in the plans; plank tread on a lower slab
        const stepW = OW - (OW < 1.1 ? 0.16 : 0.18), stepZ = fz + 0.175;
        addBoard(saunaGroup, stepW, 0.04, 0.35, 0, 0.022, stepZ, { radius: 0.006 });
        for (let k = 0; k < 4; k++) addBoard(saunaGroup, stepW, 0.04, 0.0875 - 0.004, 0, 0.068, fz + 0.0875 * (k + 0.5), { radius: 0.005 });
      }
    }

    // ---- D. ROOF: interior ceiling + flush top frame with the roof panel inside it ----
    const ceilMat = createPanelMaterial(state.species, 'horizontal', W, D);
    addBox(saunaGroup, W, 0.016, D, ceilMat, 0, topIn - 0.008, 0);
    addCeilingCornice(saunaGroup, halfW - 0.014, halfD - 0.014, topIn - 0.016, state.species);   // stepped, back + sides (room-edges.js)
    const cy = topIn - TOP_DROP + TOP_H / 2, ox = OW / 2 + 0.011;          // 11 mm out: covers the wall cover strips
    const zF = fz + 0.017, zB = -(halfD + wallT + 0.011);
    addBox(saunaGroup, 2 * ox, TOP_H, 0.1, plainWood(2 * ox), 0, cy, zF - 0.05);
    addBox(saunaGroup, 2 * ox, TOP_H, 0.05, plainWood(2 * ox), 0, cy, zB + 0.025);
    const sideLen = zF - 0.1 - (zB + 0.05), sideZ = zB + 0.05 + sideLen / 2;
    [-1, 1].forEach(sx => { addBox(saunaGroup, sideLen, TOP_H, 0.05, plainWood(sideLen), sx * (ox - 0.025), cy, sideZ).rotation.y = sx * Math.PI / 2; });
    // roof panel: one plywood-like sheet with wood streaks, no board lines and no repeats
    const roofMat = createSheetMaterial(state.species, 2 * ox - 0.1, sideLen);
    addBox(saunaGroup, 2 * ox - 0.1, 0.066, sideLen, roofMat, 0, topIn + 0.033, sideZ);
  } else {
    // roof off (cut-away / top view): joined wooden cap on the back and side walls (js/sauna/room-edges.js).
    // No front piece: the front is hidden in both views, so it would float.
    addWallCap(saunaGroup, halfW, halfD, topIn, wallT, false, state.species);
  }

  // -----------------------------------------------------------------------
  // E. SAWO BENCHES: thick front board, slats with open gaps, slatted screen, tilted two-board backrest.
  //    Every piece is a rounded wooden board (js/sauna/bench-wood.js).
  // -----------------------------------------------------------------------
  const upperBenchY = state.benchLayout === 'compact' ? FLOOR_TOP + COMPACT_SEAT : Math.max(0.86, Math.min(1.00, H - 1.12));   // compact: seat 45 cm above the floor boards
  const lowerBenchY = upperBenchY * 0.50;
  const slatThick = 0.026;
  const frameH = 0.068;                         // hidden frame under the slats
  const apronH = 0.092;                         // visible front board
  const apronT = 0.042;
  benchBoardNo = 0;
  // Wave bench: the front edge of the benches and their aprons follow one shared S-curve (u = position along the wall, m)
  const WAVE_AMP = 0.055, WAVE_LEN = 1.7;
  const isWave = state.benchStyle === 'wave';
  const classicBench = !state.benchStyle || state.benchStyle === 'classic';
  // The wave fades to flat over WAVE_FADE m next to a corner join (L / U layouts), so the back bench and the side leg meet on one straight line
  const WAVE_FADE = 0.30;
  let waveEnv = u => 1;
  const fadeEnv = (a, b, fa, fb) => u => {
    let e = 1;
    if (fa) e = Math.min(e, (u - a) / WAVE_FADE);
    if (fb) e = Math.min(e, (b - u) / WAVE_FADE);
    e = Math.max(0, Math.min(1, e));
    return e * e * (3 - 2 * e);
  };
  const waveOff = u => isWave ? WAVE_AMP * Math.sin(u * Math.PI * 2 / WAVE_LEN) * waveEnv(u) : 0;
  const bendX = isWave ? waveOff : null;                                       // boards along X bend in Z
  const bendZ = wallSign => isWave ? u => -wallSign * waveOff(u) : null;       // boards along Z bend in X

  // Horizontal slatted screen between the upper and lower benches (and down to the floor under the lower one)
  function screenRows(bottomY, topY) {
    // client 2026-12-10: 6 boards, closer than before (was 16 mm) but still a clear 10 mm gap, not packed; fewer only where the screen is too low for 6
    const h = topY - bottomY, gap = 0.010, count = Math.max(2, Math.min(6, Math.floor((h + gap) / (0.035 + gap))));
    const step = (h + gap) / count, sH = step - gap;
    return Array.from({ length: count }, (_, i) => ({ y: bottomY + sH / 2 + i * step, h: sH, narrow: state.benchStyle === 'piano' && i % 2 === 1 }));
  }
  const battensAt = (start, end) => {
    const n = Math.max(2, Math.floor((end - start) / 0.55) + 1);
    return Array.from({ length: n }, (_, i) => start + 0.05 + i * ((end - start - 0.10) / (n - 1)));
  };
  function buildSawoHorizontalApronX(xStart, xEnd, zPos, bottomY, topY, joins = [false, false]) {
    const len = xEnd - xStart;
    if (len <= 0.12 || topY - bottomY <= 0.05) return;
    waveEnv = fadeEnv(xStart, xEnd, joins[0], joins[1]);
    // wave bench: the screen's vertical battens poke out between the curved boards as stray posts, so none there
    (isWave ? [] : battensAt(xStart, xEnd)).filter(bx => !(joins[0] && bx - xStart < 0.2) && !(joins[1] && xEnd - bx < 0.2)).forEach(bx => addBoard(saunaGroup, 0.03, topY - bottomY, 0.02, bx, (bottomY + topY) / 2, zPos - 0.019 + waveOff(bx), { radius: 0.003 }));
    screenRows(bottomY, topY).forEach(r => addBoard(saunaGroup, len, r.narrow ? r.h * 0.62 : r.h, r.narrow ? 0.026 : 0.02,
      (xStart + xEnd) / 2, r.y, zPos + (r.narrow ? 0.004 : 0), { bend: bendX }));
    waveEnv = u => 1;
  }
  function buildSawoHorizontalApronZ(zStart, zEnd, xPos, bottomY, topY, wallSign = -1) {
    const len = zEnd - zStart;
    if (len <= 0.12 || topY - bottomY <= 0.05) return;
    waveEnv = fadeEnv(zStart, zEnd, true, false);
    (isWave ? [] : battensAt(zStart, zEnd)).forEach(bz => addBoard(saunaGroup, 0.02, topY - bottomY, 0.03, xPos + wallSign * 0.019 - wallSign * waveOff(bz), (bottomY + topY) / 2, bz, { radius: 0.003 }));
    screenRows(bottomY, topY).forEach(r => addBoard(saunaGroup, r.narrow ? 0.026 : 0.02, r.narrow ? r.h * 0.62 : r.h, len,
      xPos - (r.narrow ? wallSign * 0.004 : 0), r.y, (zStart + zEnd) / 2, { bend: bendZ(wallSign) }));
    waveEnv = u => 1;
  }

  // Chrome tube leg of the lower bench (SAWO render): from the sub-floor up into the frame, with a foot flange
  function addChromeLeg(x, z, topY) {
    const floorY = 0.042, mat = chromeTubeMat();
    [[0.024, topY - floorY, (topY + floorY) / 2], [0.034, 0.008, floorY + 0.004]].forEach(([r, h, y]) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 32), mat);
      m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; saunaGroup.add(m);
    });
  }
  // leg positions along a bench: near both ends, plus a middle one only on very long benches
  const legsAt = (start, end) => {
    const n = Math.max(2, Math.ceil((end - start - 0.16) / 2.2) + 1);
    return Array.from({ length: n }, (_, i) => start + 0.08 + i * ((end - start - 0.16) / (n - 1)));
  };

  // Backrest: two wide boards leaning back, resting on the wall's cover strips (no battens of their own).
  // Where a side backrest meets the back one (L and U layouts) both boards are mitred at 45 degrees, so they join.
  let backCorners = [];                          // side walls (-1 / +1) that carry a backrest into the back corner
  const backLedRuns = [];                        // every backrest run, for the LED backlight (js/modules/backrest-led.js)
  const BR_OFF = 0.042, BR_LEAN = 0.13;
  // axis 'x' = on the back wall, 'z' = on the side wall `sg`. mitre = { at: 'start' | 'end', sg } for the corner end.
  function addBackrest(axis, from, to, y, sg, mitres) {
    const halfD_ = -halfD;
    backLedRuns.push({ axis, from, to, y: y + 0.37, sg });   // top board centre
    [0.235, 0.37].forEach(hOff => {
      const len = to - from, mid = (from + to) / 2;
      const m = axis === 'x'
        ? addBoard(saunaGroup, len, 0.105, 0.026, mid, y + hOff, halfD_ + BR_OFF, { radius: 0.007, axis })
        : addBoard(saunaGroup, 0.026, 0.105, len, sg * (halfW - BR_OFF), y + hOff, mid, { radius: 0.007, axis });
      if (axis === 'x') m.geometry.rotateX(-BR_LEAN); else m.geometry.rotateZ(-sg * BR_LEAN);
      const pos = m.geometry.attributes.position;
      mitres.forEach(c => {
        const end = (c.at === 'start' ? -1 : 1) * len / 2;
        for (let i = 0; i < pos.count; i++) {
          const along = axis === 'x' ? pos.getX(i) : pos.getZ(i);
          if (Math.abs(along - end) > 0.0075) continue;
          // the cut: as far from one wall as from the other
          if (axis === 'x') pos.setX(i, c.sg * (halfW - (m.position.z + pos.getZ(i) - halfD_)) - m.position.x);
          else pos.setZ(i, halfD_ + (halfW - c.sg * (m.position.x + pos.getX(i))) - m.position.z);
        }
      });
      pos.needsUpdate = true;
    });
  }

  // Slat layout across a bench of length `len`
  function slatRow(start, len) {
    const piano = state.benchStyle === 'piano';
    const sw = piano ? 0.028 : 0.072, gp = piano ? 0.012 : 0.015;
    const n = Math.max(3, Math.floor((len + gp) / (sw + gp))), step = (len + gp) / n;
    return { w: step - gp, at: Array.from({ length: n }, (_, i) => start + (step - gp) / 2 + i * step) };
  }

  function buildSawoBenchX(xStart, xEnd, zCenter, depth, yHeight, withBackrest = false, backWallZ = null, isUpper = true, joins = [false, false]) {
    const len = xEnd - xStart;
    if (len <= 0.1) return;
    waveEnv = fadeEnv(xStart, xEnd, joins[0], joins[1]);
    const cx = (xStart + xEnd) / 2;
    const frontZ = zCenter + depth / 2 - apronT / 2;
    const rearZ = zCenter - depth / 2 + 0.021;
    const beamY = yHeight - frameH / 2;

    // 1. Rear wall ledger + cross-bearers (seen through the slat gaps)
    addBoard(saunaGroup, len, frameH, 0.034, cx, beamY - slatThick, rearZ);
    // wave: a bearer stops behind the curved front board, or it pokes out through the trough as a stray post
    battensAt(xStart + 0.01, xEnd - 0.01).forEach(bx => {
      const b0 = zCenter - (depth - 0.07) / 2, b1 = Math.min(zCenter + (depth - 0.07) / 2, frontZ - apronT / 2 + waveOff(bx) - 0.004);
      addBoard(saunaGroup, 0.034, frameH - 0.008, b1 - b0, bx, yHeight - slatThick - (frameH - 0.008) / 2, (b0 + b1) / 2);
    });

    // 2. Front board and the two end boards, tops flush with the slats.
    //    Classic (SAWO reference, client 2026-12-10): the slats lie ON the front board and run out to the front edge (slat ends
    //    visible), no end boards; the board below keeps the same bottom line, so the slatted screen under it is unchanged.
    if (classicBench) addBoard(saunaGroup, len, apronH - slatThick, apronT, cx, yHeight - slatThick - (apronH - slatThick) / 2 - 0.001, frontZ, { radius: 0.006 });
    else addBoard(saunaGroup, len, apronH, apronT, cx, yHeight - apronH / 2, frontZ, { radius: 0.01, bend: bendX });
    // no end board where a side leg joins (it showed as a post on the front board)
    const endTs = classicBench || joins[0] ? 0 : 0.034, endTe = classicBench || joins[1] ? 0 : 0.034;
    if (endTs) { const ex = xStart + endTs / 2; addBoard(saunaGroup, endTs, apronH, depth - apronT + waveOff(ex), ex, yHeight - apronH / 2 - 0.0004, zCenter - apronT / 2 + waveOff(ex) / 2, { radius: 0.007 }); }
    if (endTe) { const ex = xEnd - endTe / 2; addBoard(saunaGroup, endTe, apronH, depth - apronT + waveOff(ex), ex, yHeight - apronH / 2 - 0.0004, zCenter - apronT / 2 + waveOff(ex) / 2, { radius: 0.007 }); }

    // 3. Slats from the wall to the front board (classic: to the front edge, over the board)
    const z0 = rearZ - 0.017, z1 = classicBench ? frontZ + apronT / 2 : frontZ - apronT / 2 - 0.008;
    const row = classicBench ? slatRow(xStart + 0.004, len - 0.008) : slatRow(xStart + endTs + 0.008, len - endTs - endTe - 0.016);
    row.at.forEach(sx => {
      const l = z1 + waveOff(sx) - z0;
      addBoard(saunaGroup, row.w, slatThick, l, sx, yHeight - slatThick / 2 - 0.0008, z0 + l / 2, { axis: 'z' });
    });

    // 4. Lower bench: open underneath, on chrome tube legs behind the front board (the wall ledger carries the back)
    if (!isUpper) legsAt(xStart, xEnd).forEach(lx => addChromeLeg(lx, frontZ - 0.065 + waveOff(lx), yHeight - slatThick));

    // 5. Backrest
    if (withBackrest && backWallZ !== null) {
      const left = backCorners.includes(-1), right = backCorners.includes(1);
      const mitres = [];
      if (left) mitres.push({ at: 'start', sg: -1 });
      if (right) mitres.push({ at: 'end', sg: 1 });
      addBackrest('x', left ? -halfW + BR_OFF : xStart + 0.02, right ? halfW - BR_OFF : xEnd - 0.02, yHeight, 0, mitres);
    }
    waveEnv = u => 1;
  }

  function buildSawoBenchZ(zStart, zEnd, xCenter, depth, yHeight, withBackrest = false, backWallX = null, wallSign = -1, isUpper = true) {
    const len = zEnd - zStart;
    if (len <= 0.1) return;
    const cz = (zStart + zEnd) / 2;
    waveEnv = fadeEnv(zStart, zEnd, true, false);
    const dir = -wallSign;                                   // direction of the room front edge (+1 = +x)
    const frontX = xCenter + dir * (depth / 2 - apronT / 2);
    const rearX = xCenter - dir * (depth / 2 - 0.021);
    const beamY = yHeight - frameH / 2;

    addBoard(saunaGroup, 0.034, frameH, len, rearX, beamY - slatThick, cz);
    if (classicBench) addBoard(saunaGroup, apronT, apronH - slatThick, len, frontX, yHeight - slatThick - (apronH - slatThick) / 2 - 0.001, cz, { radius: 0.006 });
    else addBoard(saunaGroup, apronT, apronH, len, frontX, yHeight - apronH / 2, cz, { radius: 0.01, bend: bendZ(wallSign) });
    // end board at the free end only (the other end butts against the back bench); classic: none, the slats show at the end
    const endT = 0.034, endZ = zEnd - endT / 2, endOff = dir * waveOff(endZ);
    if (!classicBench) addBoard(saunaGroup, depth - apronT + waveOff(endZ) * dir * dir, apronH, endT,
      xCenter - dir * apronT / 2 + endOff / 2, yHeight - apronH / 2 - 0.0004, endZ, { radius: 0.007 });

    // wave: a bearer stops behind the curved front board (see buildSawoBenchX)
    battensAt(zStart + 0.01, zEnd - 0.01).forEach(bz => {
      const b0 = -(depth - 0.07) / 2, b1 = Math.min((depth - 0.07) / 2, dir * (frontX - xCenter) - apronT / 2 + waveOff(bz) - 0.004);
      addBoard(saunaGroup, b1 - b0, frameH - 0.008, 0.034, xCenter + dir * (b0 + b1) / 2, yHeight - slatThick - (frameH - 0.008) / 2, bz);
    });

    // Slats from the side wall to the front board
    const x0 = rearX - dir * 0.017, x1 = classicBench ? frontX + dir * apronT / 2 : frontX - dir * (apronT / 2 + 0.008);
    const row = classicBench ? slatRow(zStart + 0.004, len - 0.008) : slatRow(zStart + 0.006, len - endT - 0.014);
    row.at.forEach(sz => {
      const xf = x1 + dir * waveOff(sz);
      addBoard(saunaGroup, Math.abs(xf - x0), slatThick, row.w, (x0 + xf) / 2, yHeight - slatThick / 2 - 0.0008, sz, { axis: 'x' });
    });

    if (!isUpper) {
      legsAt(zStart, zEnd).forEach(lz => addChromeLeg(frontX - dir * 0.065 + dir * waveOff(lz), lz, yHeight - slatThick));
      addChromeLeg(rearX + dir * 0.05, zEnd - 0.08, yHeight - slatThick);        // free end: a second leg by the wall
    }

    if (withBackrest && backWallX !== null) {
      const corner = backCorners.includes(wallSign);
      addBackrest('z', corner ? -halfD + BR_OFF : zStart + 0.02, zEnd - 0.02, yHeight, wallSign, corner ? [{ at: 'start', sg: wallSign }] : []);
    }
    waveEnv = u => 1;
  }

  // -----------------------------------------------------------------------
  // E2. ROOM PLAN — proportions measured on the SAWO top-view plans (2026-12-07):
  //   straight2 = 1214RS : upper ~50 % of depth on the back wall, lower ~20 % in front, heater in the front corner
  //   llower    = 1922MrL: upper on the back wall, lower bench is an L (back + leg down the wall away from the door)
  //   lshape    = 2020RL : upper AND lower are both L (back + leg away from the door); heater in front of the lower bench when the leg is not on its side
  //   ushape    = legs on both walls, heater-side legs stop before the heater, door-side legs before the door
  //   Back wall = -Z, door wall = +Z. Everything is clamped to the interior so nothing pokes through a wall.
  // -----------------------------------------------------------------------
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const layout = state.benchLayout;
  const hSign = resolvedHeaterSide === 'left' ? -1 : 1;
  // L legs run down the wall away from the door, so no bench crosses the entry; centre door: opposite the heater.
  const doorSign = state.doorPos === 'center' ? 0 : state.doorPos === 'left' ? -1 : 1;
  const legSign = doorSign ? -doorSign : -hSign;
  const legWithHeater = legSign === hSign;      // then the leg stops short of the heater
  document.querySelectorAll('.hpos-btn').forEach(btn => {      // grey out the corner that would block the door
    const blocked = !!doorSign && btn.dataset.hpos === state.doorPos;
    btn.disabled = blocked; btn.style.opacity = blocked ? 0.4 : ''; btn.title = blocked ? 'The door is on this side' : '';
  });
  const SIDE_BENCH_W = 0.54;                    // 2022MD plan: upper side benches 54 cm wide
  const tuck = 0.06;                            // lower bench runs 6 cm under the upper bench's front edge
  const inX = halfW - 0.004, backZ = -halfD + 0.004, frontWallZ = halfD - 0.004;

  let upperD, lowerVis = 0, upperLegW = 0, lowerLegW = 0;
  if (layout === 'straight1')      { upperD = clamp(D * 0.50, 0.48, 0.60); }
  else if (layout === 'straight2') { upperD = clamp(D * 0.505, 0.48, 0.60); lowerVis = clamp(D * 0.20, 0.20, 0.36); }
  else if (layout === 'llower')    { upperD = clamp(D * 0.27, 0.48, 0.60); lowerVis = clamp(D * 0.18, 0.22, 0.36); lowerLegW = clamp(W * 0.26, 0.40, 0.60); }
  else if (layout === 'compact')   { upperD = COMPACT_SEAT_DEPTH + 0.03; }
  else if (layout === 'sides')     { upperD = SIDE_BENCH_W; }                 // upper benches on both side walls (2022MD), the lower bench is in the middle
  else                             { upperD = clamp(D * 0.30, 0.48, 0.60); upperLegW = clamp(W * 0.28, 0.48, 0.60);
                                     lowerVis = clamp(D * 0.15, 0.22, 0.36); lowerLegW = clamp(W * 0.185, 0.22, 0.36); }
  // L-type legs follow the SAWO plan of the model (the 2D top view): upper leg width, and a lower step bench only where the plan has one
  // (2020MRL has a single wide leg; 2022L has leg + step). Without a plan (custom size) the defaults above stay.
  if (layout === 'lshape' && typeof rlPickForState === 'function') {
    const pl = rlPickForState(), e = pl && pl.layout;
    if (e && e.r) {
      const legs = t => e.r.filter(r => r[0] === t && r[4] >= e.d - 0.06 && r[3] > 0.3 && (r[2] - r[1]) < e.w * 0.6).map(r => r[2] - r[1]);
      const up = legs('U'), lo = legs('L');
      // L-type = identical upper AND lower legs (user 2026-12-10). Small plans (1515L, 1519L) draw no step strip: keep a lower leg anyway.
      if (up.length) { const sc = W / e.w; upperLegW = clamp(up[0] * sc, 0.40, 0.70); lowerLegW = lo.length ? clamp(lo[0] * sc, 0.22, 0.45) : clamp(W * 0.185, 0.22, 0.36); }
    }
  }
  // Heater footprint (local x = width, local z = depth); wall heaters hang on the heater-side wall, facing the room
  const hShape = selectedHeater.shape;
  const wallHeater = hShape.startsWith('wall_') || hShape === 'fire_wall';
  const standsOnFloor = hShape === 'wall_tower_nb' || hShape === 'wall_sawo30_nb';   // wall-fixed, but standing on feet: sunk into the raised floor
  const hiddenHeater = hShape === 'wall_hidden';   // SAWO HES-MN: built into the back wall, only the grille shows (compact rooms)
  const heaterBack = layout === 'sides';        // 2022MD plan: the heater hangs on the middle of the back wall, benches on both side walls
  const s30W = state.heaterGuard ? SAWO30_GUARD.r * 2 + 0.01 : sawo30Diameter(eng.activeHeaterKw) + 0.02;   // SAWO30 Round: casing, or the guard rail
  const nbD = sawo30NBDiameter(eng.activeHeaterKw);   // SAWO30 Round NB: footprint keeps the 100 mm safety distance (A) to walls, glass and benches
  const cubA = eng.activeHeaterKw >= 9 ? 0.125 : 0.10;   // Cubos NB: safety distance A (sawo.com/cubos-nb), casing 29 x 29 cm
  const tnbFoot = 0.333, tnbCorner = TOWERNB_CORNER_FP + 0.125 - 0.05;   // Tower Round NB: 333 mm over the feet, safety distance A = 100 mm assumed as for SAWO30 Round NB (TODO ask the user); Tower Corner NB: 300 mm in the corner + A = 125 (sawo.com)
  const phxFoot = 0.36;   // Phoenix NS: 359 mm over the cage rings; safety distance A not given in the user's drawing, 100 mm assumed as for Tower Round NB (TODO ask the user)
  const fpL = ({ tower_phoenix_round: [phxFoot + 0.10, phxFoot + 0.16], tower_nb_round: [tnbFoot + 0.10, tnbFoot + 0.16], tower_nb_corner: [tnbCorner, tnbCorner], tower_cubos_nb: [0.29 + 2 * (cubA - 0.05), 0.29 + 2 * (cubA - 0.02)], tower_round: [s30W, s30W], tower_round_nb: [nbD + 0.10, nbD + 0.16], tower_corner_nb: [SAWO30_CORNER_R, SAWO30_CORNER_R], tower_corner_aries: [ARIES_CORNER_FP, ARIES_CORNER_FP], tower_aries: [0.31, 0.31], fire_round: [0.35, 0.35], tower_cubos: [0.37, 0.37],
                 floor_box: [0.40, 0.36], floor_nordex: [0.40, 0.45], wall_tower_nb: [0.39, 0.24], wall_hidden: state.heaterId === 'helius_ns' ? [HELIUS_NS.W, HELIUS_NS.D] : [HELIUS_MINI.W, HELIUS_MINI.D], wall_sawo30_nb: [nbD + 0.02, nbD / 2 + 0.03], wall_mini: [0.28, 0.18] })[hShape] || [0.40, 0.25];
  // Nordex Floor: back against the heater-side wall, badge face toward the room, in every front style (user, 2026-12-08)
  const hSideways = wallHeater || hShape === 'floor_nordex' || hShape === 'tower_cubos_nb' || ['tower_phoenix_round', 'tower_nb_round', 'tower_round_nb', 'tower_round'].includes(hShape);   // controls / badge toward the room, not toward the door (user 2026-12-10: Phoenix, Tower Round NB, SAWO30 Round (NB) turn like the Cubos NB)
  const hBaseX = hSideways && !heaterBack ? fpL[1] : fpL[0], hBaseZ = hSideways && !heaterBack ? fpL[0] : fpL[1];
  // Move Heater (js/modules/heater-move.js): saved spot + turn, used only while the set-up it was made in is unchanged
  const heaterSigFor = sg => [hShape, sg, layout, doorSign, W.toFixed(2), D.toFixed(2)].join('|');
  const heaterSig = heaterSigFor(hSign);
  const hMoved = state.heaterMove && state.heaterMove.sig === heaterSig && hShape !== 'tower_corner_nb' && hShape !== 'tower_nb_corner' && hShape !== 'tower_corner_aries' ? state.heaterMove : null;   // the Corner NB stays in its corner
  const ariesWall = false;   // Aries Corner NB now stands in the room corner like the corner heaters (user 2026-12-10)
  const ariesCorner = hShape === 'tower_corner_aries';   // Aries Corner NB: default = usual heater spot, one back plate flat on the heater-side wall (user, 2026-12-09); then it can be moved and turned like any floor heater
  const hRound = /round|aries/.test(hShape) && !ariesWall && !ariesCorner;                    // a round heater has the same footprint at every angle
  const hRy = (hMoved && !wallHeater && hMoved.ry) || 0;        // extra turn from the user (radians); wall heaters hang flat
  const hCos = Math.abs(Math.cos(hRy)), hSin = Math.abs(Math.sin(hRy));
  const hAlongX = hRound ? hBaseX : hCos * hBaseX + hSin * hBaseZ;   // footprint box of the (turned) heater
  const hAlongZ = hRound ? hBaseZ : hSin * hBaseX + hCos * hBaseZ;
  // SAWO top view: full-width back benches with the heater in front of them, in every layout and every room size (user,
  // 2026-12-08). Where the usual depths would run into the heater, make the benches shallower (heater 2 cm off the front,
  // 3 cm off the bench). Two benches stay two benches: at the 100 cm minimum depth they are about 27 + 11 cm visible.
  const cornerBack = hShape === 'tower_corner_nb' || hShape === 'tower_nb_corner' || ariesCorner;
  const cornerGap = hShape === 'tower_nb_corner' ? 0.014 : ariesCorner ? 0.0045 + 0.02 : 0.004;   /* Aries: its rearmost parts were 4.5 mm into both walls; now 20 mm air to each wall (user 2026-12-10: "add allowance like the wall NB heaters") */   // Aries module already has its 41 mm bracket gap;   // corner heater origin: Tower Corner NB sits on the cladding's inner face (measured by ray: 14 mm inside the room edge)               // SAWO30 Corner NB stands in the back corner, so it takes no room in front of the benches
  const benchRoom = D - (cornerBack ? 0 : hAlongZ) - 0.12;   // heater 2 cm off the front wall, 10 cm off the benches (user 2026-12-10)
  const frontFit = !cornerBack && !heaterBack && !hiddenHeater && upperD + lowerVis > D - hAlongZ - 0.12 && benchRoom >= 0.37;
  if (frontFit) {
    if (lowerVis) lowerVis = Math.min(lowerVis, benchRoom >= 0.70 ? Math.max(0.20, benchRoom - 0.50) : benchRoom >= 0.53 ? 0.16 : benchRoom * 0.30);
    upperD = Math.min(upperD, benchRoom - lowerVis);
  }
  const upperFrontZ = -halfD + upperD;
  const lowerFrontZ = upperFrontZ + lowerVis;
  // L-type with the heater on the leg's side (plans 1519L ...): the heater stands beside the leg (inside it), the leg keeps its full length
  const heaterInsideLeg = layout === 'lshape' && legWithHeater && !wallHeater && !heaterBack && !cornerBack && !hiddenHeater;
  // Wall-fixed NB heaters keep 20 mm of air behind their rearmost part (user 2026-12-10: "put allowance or space when they are on the wall").
  // Gap from the wall surface (halfW - 0.0145) to the module's back face = parts behind the back plate (measured: Tower Wall NB brackets 5.6 mm,
  // SAWO30 Wall NB 9.8 mm) + 20 mm air.
  const wallNBGap = ({ wall_tower_nb: 0.0056 + 0.02, wall_sawo30_nb: 0.0098 + 0.02 })[hShape] || 0;
  const heaterX0 = heaterBack || hiddenHeater ? 0 : heaterInsideLeg ? hSign * (halfW - upperLegW - lowerLegW - 0.05 - hAlongX / 2) : hSign * (halfW - (hShape === 'wall_tower_nb' || hShape === 'wall_sawo30_nb' ? 0.0145 + wallNBGap : wallHeater ? 0.035 : cornerBack ? cornerGap : ariesWall ? 0.014 : 0.05) - hAlongX / 2);   // Tower Wall: flat back on the wall
  let heaterZ0 = layout === 'lshape' && !legWithHeater ? lowerFrontZ + 0.12 + hAlongZ / 2 : halfD - 0.06 - hAlongZ / 2;
  { // L-type / Middle-L: the heater stands where the SAWO plan has it (front corner between the door and the wall, not against the bench)
    const pl = (layout === 'lshape' || layout === 'llower') && typeof rlPickForState === 'function' ? rlPickForState() : null;
    if (pl && pl.layout.h && pl.layout.d) heaterZ0 = Math.max(lowerFrontZ + 0.12 + hAlongZ / 2, Math.min(halfD - 0.06 - hAlongZ / 2, ((pl.layout.h.z[0] + pl.layout.h.z[1]) / 2 / pl.layout.d - 0.5) * 2 * halfD));
  }
  heaterZ0 = frontFit ? halfD - 0.02 - hAlongZ / 2 : Math.min(heaterZ0, halfD - 0.05 - hAlongZ / 2);
  // floor heaters stand further from the front wall where there is room, so the floor opening shows in front of them too
  if (hiddenHeater) heaterZ0 = -halfD + 0.02 + (state.heaterId === 'helius_ns' ? HELIUS_NS : HELIUS_MINI).D / 2;   // Helius Mini NS behind the back panel, 20 mm off the wall (drawing)
  else if (heaterBack) heaterZ0 = -halfD + 0.0145 + wallNBGap + hAlongZ / 2;   // on the back wall (NB wall heaters: 20 mm air behind them)
  else if (cornerBack) heaterZ0 = -halfD + cornerGap + hAlongZ / 2;      // SAWO30 Corner NB: in the back corner of the heater side
  else if (!wallHeater && !frontFit) heaterZ0 = Math.min(heaterZ0, Math.max(halfD - 0.13 - hAlongZ / 2, lowerFrontZ + 0.12 + hAlongZ / 2));
  // Move Heater (js/modules/heater-move.js): the user may have dragged the heater. It stays on the floor in front of the benches,
  // clear of the other side's bench leg; wall heaters only slide along their wall. The saved spot is used only while the set-up it
  // was made in (heater, side, layout, door, size) is unchanged, otherwise the heater goes back to its default spot.
  let hxLo = -halfW + 0.05 + hAlongX / 2, hxHi = halfW - 0.05 - hAlongX / 2;
  (layout === 'ushape' ? [-1, 1] : (layout === 'lshape' || layout === 'llower') ? [legSign] : []).forEach(sg => {
    if (sg === hSign) return;                                         // the heater-side leg stops short of the heater by itself
    const occ = (layout === 'llower' ? lowerLegW : upperLegW + lowerLegW) + 0.05 + hAlongX / 2;
    if (sg < 0) hxLo = Math.max(hxLo, -halfW + occ); else hxHi = Math.min(hxHi, halfW - occ);
  });
  if (wallHeater || cornerBack || heaterBack) { hxLo = hxHi = heaterX0; }      // corner heaters cannot be moved
  hxLo = Math.min(hxLo, heaterX0); hxHi = Math.max(hxHi, heaterX0);
  const hzHi = cornerBack || heaterBack ? heaterZ0 : Math.max(heaterZ0, halfD - 0.03 - hAlongZ / 2), hzLo = cornerBack || heaterBack ? heaterZ0 : Math.min(lowerFrontZ + 0.10 + hAlongZ / 2, heaterZ0);
  // Door position for the layout rules (heater zones, bench legs). Same numbers as the front built in section C, but also available in the
  // Floor Plan view and the cutaway, where the front is not built (accFront is null): there the L legs used to be cut 62 cm short (user 2026-12-10).
  const doorGeo = accFront || (() => {
    if (state.frontStyle === 'compact') return null;
    const ds = state.doorPos === 'left' ? -1 : 1;
    if (state.frontStyle === 'glasswall') { const post = 0.09, dW = Math.min(0.66, OW - 2 * post - 0.1); return { doorW: dW, doorCx: state.doorPos === 'center' ? 0 : ds * (OW / 2 - post - dW / 2) }; }
    return { doorW: 0.66, doorCx: state.doorPos === 'center' ? 0 : ds * (OW / 2 - 0.66 / 2) };
  })();
  // Move Heater (user 2026-12-10): only left / right along the floor in front of the benches, never in front of the door, and only
  // for the straight plans (L-type, Middle-L, side-bench and compact plans leave no free spot: the option is hidden there).
  // hZones = the x ranges (heater centre) left and right of the door; the heater may stand in either one.
  let hZones = [];
  if (RL_FAMILY[layout] === 'straight' && !wallHeater && !cornerBack && !heaterBack && !hiddenHeater) {
    const lo = -halfW + 0.05 + hAlongX / 2, hi = halfW - 0.05 - hAlongX / 2;
    hZones = doorGeo ? [[lo, doorGeo.doorCx - doorGeo.doorW / 2 - hAlongX / 2], [doorGeo.doorCx + doorGeo.doorW / 2 + hAlongX / 2, hi]] : [[lo, hi]];
    hZones = hZones.filter(z => z[1] >= z[0]);
    if (!hZones.some(z => heaterX0 >= z[0] - 1e-6 && heaterX0 <= z[1] + 1e-6)) hZones.push([heaterX0, heaterX0]);   // the plan's own spot always stays valid
  }
  const hMoveOk = hZones.length >= 2 || (hZones.length === 1 && hZones[0][1] - hZones[0][0] > 0.10);
  const hSnap = x => { let best = x, bd = Infinity; hZones.forEach(([a, b]) => { const c = clamp(x, a, b), d = Math.abs(c - x); if (d < bd) { bd = d; best = c; } }); return best; };
  hxLo = Math.min(heaterX0, ...hZones.map(z => z[0])); hxHi = Math.max(heaterX0, ...hZones.map(z => z[1]));
  const heaterX = hMoved && hMoveOk ? hSnap(hMoved.x) : heaterX0;
  const heaterZ = heaterZ0;
  { const mvChk = document.getElementById('chk-moveheater');      // show the Move Heater switch only where the heater can go somewhere
    if (mvChk) { mvChk.disabled = !hMoveOk; const lbl = mvChk.closest('label'); if (lbl) lbl.style.display = hMoveOk ? '' : 'none';
      if (!hMoveOk && mvChk.checked) { mvChk.checked = false; mvChk.dispatchEvent(new Event('change')); } } }
  const heaterRotY = (hiddenHeater ? 0 : heaterBack ? (wallHeater && hShape !== 'wall_tower_nb' && hShape !== 'wall_sawo30_nb' ? Math.PI : 0)    // face the room (+Z)
    : hShape === 'wall_tower_nb' || hShape === 'wall_sawo30_nb' ? -hSign * Math.PI / 2 : wallHeater ? hSign * Math.PI / 2 : hSideways ? -hSign * Math.PI / 2 : 0) + hRy;
  const hz0 = cornerBack || hiddenHeater ? frontWallZ : heaterZ - hAlongZ / 2 - (frontFit ? 0.02 : 0.04);   // heater zone incl. air gap (corner heater: nothing in front of the benches)
  // Aries Corner NB footprint (355 mm) has no safety margin in it, the Tower Corner NB's (375 mm) has: add the 20 mm so the benches
  // are cut around the Aries exactly as around the Tower (user 2026-12-10: the lower bench ran in front of the Aries).
  const cornerClr = ariesCorner ? 0.02 : 0;
  const hxIn = heaterX - hSign * (hAlongX / 2 + cornerClr);   // heater edge facing the room centre
  // Cut a back-wall bench short where it would run into the heater (as in the SAWO photos: bench stops beside the heater)
  // A corner heater (Tower / SAWO30 / Aries Corner NB) stands in the back corner of its side: EVERY back bench (upper, lower) and its slatted
  // front stops beside it, so no bench or railing runs past the heater (user 2026-12-10, all layouts and room sizes). Other heaters keep
  // the old rule: only a bench that reaches the heater zone is cut.
  const trimX = (x0, x1, z0, z1) => (!cornerBack && z1 <= hz0) ? [x0, x1]
    : (hSign > 0 ? [x0, Math.min(x1, hxIn - 0.05)] : [Math.max(x0, hxIn + 0.05), x1]);

  // The slatted screen stands ON the lower bench slats (top at lowerBenchY - 0.8 mm): its bottom row is sunk 5 mm into them so the
  // rounded lower edge leaves no dark line (client 2026-12-10: "not connected, there is a gap" between the screen and the lower seat)
  const screenBottomY = lowerBenchY - 0.006;
  const screenTopY = upperBenchY - apronH - 0.01;
  const benchRects = [];                        // every bench top (x/z range + height): accessories can stand on them (accessories-move.js)
  const zBench = (x0, x1, z0, z1, y, backrest, isUpper, joins) => {
    benchRects.push({ x: [x0, x1], z: [z0, z1], y });
    return buildSawoBenchX(x0, x1, (z0 + z1) / 2, z1 - z0, y, backrest, backrest ? -halfD : null, isUpper, joins);
  };
  // side-wall bench between wall-distance a and b (a < b, measured from the `sign` wall)
  const sideBench = (sign, a, b, z0, z1, y, backrest, isUpper) => {
    const sx0 = sign * (halfW - a), sx1 = sign * (halfW - b);
    benchRects.push({ x: [Math.min(sx0, sx1), Math.max(sx0, sx1)], z: [z0, z1], y });
    return buildSawoBenchZ(z0, z1, sign * (halfW - (a + b) / 2), b - a, y, backrest, backrest ? sign * halfW : null, sign, isUpper);
  };

  // Wave bench fan corner (user 2026-12-10, SAWO wave renders; concept page: Temporary Files/wave-fan). Where an L bench turns the
  // corner, its front edge runs round a quarter circle (centre out in the room) and the slats fan out from that centre to the walls:
  // wedges with an even 12 mm gap. The back run and the leg start square to their walls at the two ends of the arc, and their wave
  // fades to flat there (fadeEnv / joins), so the corner joins both runs without a step or kink.
  // Plan units: u = from the `sg` side wall, v = from the back wall. w = leg front (u), vf = back run front (v), R = radius,
  // uMin / vMin = where the slats stop at the rear (the walls, or under the bench above). The upper level also gets the curved screen.
  const FAN_RU = 0.26, FAN_RL = 0.34, FAN_GAP = 0.012;
  let fanU = [];                                                  // side walls whose upper corner is a fan (set with the upper bench)
  const fanDS = new Map();                                        // double-sided copies of the bench materials (bent boards)
  function buildFanCorner(sg, w, vf, R, uMin, vMin, y, isUpper) {
    const mats = benchMaterials(state.benchWood);
    const pick = () => mats[(++benchBoardNo * 5) % mats.length];
    const ds = m => { if (!fanDS.has(m)) { const c = m.clone(); c.side = THREE.DoubleSide; fanDS.set(m, c); } return fanDS.get(m); };
    const P = (u, v) => [sg * (halfW - u), -halfD + v];           // plan -> world x, z
    const C = [w + R, vf + R];
    const dir = f => [-Math.sin(f), -Math.cos(f)], perp = f => [-Math.cos(f), Math.sin(f)];   // f: 0 = toward the back wall, 90 deg = toward the side wall
    const add = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; saunaGroup.add(o); return o; };
    // a board bent round the arc, between radii r0..r1, from y0 to y1
    function arcBoard(r0, r1, y0, y1) {
      const N = 40, pos = [], uv = [], idx = [];
      const at = (k, r, yy) => { const f = k / N * Math.PI / 2, d = dir(f), [x, z] = P(C[0] + d[0] * r, C[1] + d[1] * r); return [x, yy, z]; };
      const strip = (A, B, va, vb) => {
        const base = pos.length / 3;
        for (let k = 0; k <= N; k++) { pos.push(...A(k), ...B(k)); const s = k / N * Math.PI / 2 * R; uv.push(s, va, s, vb); }
        for (let k = 0; k < N; k++) { const i = base + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
      };
      strip(k => at(k, r0, y0), k => at(k, r0, y1), y0, y1);
      strip(k => at(k, r0, y1), k => at(k, r1, y1), 0, r1 - r0);
      strip(k => at(k, r1, y1), k => at(k, r1, y0), y1, y0);
      strip(k => at(k, r1, y0), k => at(k, r0, y0), 0, r1 - r0);
      [0, N].forEach(k => { const base = pos.length / 3; [[r0, y0], [r0, y1], [r1, y1], [r1, y0]].forEach(([r, yy]) => { pos.push(...at(k, r, yy)); uv.push(r, yy); }); idx.push(base, base + 1, base + 2, base, base + 2, base + 3); });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      return add(geo, ds(pick()));
    }
    // front board, top flush with the slats
    arcBoard(R, R + apronT, y - apronH, y);
    // the fan slats
    const r0 = R + apronT + 0.008, nF = Math.max(4, Math.round(r0 * Math.PI / 2 / 0.05));
    const ray = (f, off) => {                                     // the slat edge: a ray at angle f shifted sideways by off -> front and rear points
      const d = dir(f), q = perp(f), ox = C[0] + q[0] * off, oy = C[1] + q[1] * off;
      const rU = (uMin - ox) / d[0], rV = (vMin - oy) / d[1], r = Math.min(rU > 0 ? rU : 1e9, rV > 0 ? rV : 1e9);
      return { front: [ox + d[0] * r0, oy + d[1] * r0], rear: [ox + d[0] * r, oy + d[1] * r], wall: rU < rV ? 'u' : 'v', r };
    };
    for (let k = 0; k < nF; k++) {
      const fa = k / nF * Math.PI / 2, fb = (k + 1) / nF * Math.PI / 2;
      const a = ray(fa, FAN_GAP / 2), b = ray(fb, -FAN_GAP / 2);
      if (Math.min(a.r, b.r) < r0 + 0.04) continue;
      const poly = [a.front, a.rear];
      if (a.wall !== b.wall) poly.push([uMin, vMin]);             // a slat that reaches the corner follows both rear lines
      poly.push(b.rear, b.front);
      const shape = new THREE.Shape(poly.map(([u, v]) => { const [x, z] = P(u, v); return new THREE.Vector2(x, -z); }));
      const geo = new THREE.ExtrudeGeometry(shape, { depth: slatThick - 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 2, curveSegments: 1 });
      geo.rotateX(-Math.PI / 2); geo.translate(0, y - 0.0008 - slatThick + 0.003, 0); geo.computeVertexNormals();
      // wood grain along the slat (uv in metres, as in benchBoardGeo)
      const dm = dir((fa + fb) / 2), gx = -sg * dm[0], gz = dm[1], p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
      const o = (k * 0.618034 % 1) * 3;
      for (let i = 0; i < p.count; i++) {
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
        uv[i * 2] = o + X * gx + Z * gz;
        uv[i * 2 + 1] = Math.abs(n.getY(i)) < 0.5 ? Y : -X * gz + Z * gx;
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      add(geo, pick());
    }
    // hidden bearer under the fan (seen through the gaps), along the 45 degree line
    { const f = Math.PI / 4, d = dir(f), ra = r0 + 0.02, rb = ray(f, 0).r - 0.03;
      if (rb > ra + 0.05) { const [x0, z0] = P(C[0] + d[0] * ra, C[1] + d[1] * ra), [x1, z1] = P(C[0] + d[0] * rb, C[1] + d[1] * rb);
        const m = addBoard(saunaGroup, 0.034, frameH - 0.008, Math.hypot(x1 - x0, z1 - z0), (x0 + x1) / 2, y - slatThick - (frameH - 0.008) / 2, (z0 + z1) / 2);
        m.rotation.y = Math.atan2(x1 - x0, z1 - z0); } }
    if (isUpper) {                                                // the slatted screen below follows the arc (same 24..44 mm behind the front as the straight runs)
      screenRows(screenBottomY, screenTopY).forEach(r => arcBoard(R + 0.024, R + (r.narrow ? 0.050 : 0.044), r.y - (r.narrow ? r.h * 0.31 : r.h / 2), r.y + (r.narrow ? r.h * 0.31 : r.h / 2)));
    } else {                                                      // lower level: a chrome leg in the middle of the arc
      const d = dir(Math.PI / 4), [x, z] = P(C[0] + d[0] * (R + 0.086), C[1] + d[1] * (R + 0.086));
      addChromeLeg(x, z, y - slatThick);
    }
    // the bench footprint ends at the arc's top edge (v = vf), so the floor boards run on from there under the curve (no bare strip behind it)
    const [ax, az] = P(uMin, vMin), [bx, bz] = P(C[0], vf);
    benchRects.push({ x: [Math.min(ax, bx), Math.max(ax, bx)], z: [Math.min(az, bz), Math.max(az, bz)], y });
  }

  const sides = layout === 'ushape' ? [-1, 1] : layout === 'lshape' ? [legSign] : [];            // side walls with bench legs
  // A bench leg that reaches into the door opening stops 62 cm short of the front wall, also with a centre door (user, 2026-12-09)
  const doorSpan = doorGeo ? [doorGeo.doorCx - doorGeo.doorW / 2 - 0.06, doorGeo.doorCx + doorGeo.doorW / 2 + 0.06] : [-0.40, 0.40];
  const legInDoor = (sg, w) => { const a = sg * (halfW - w), b = sg * halfW; return Math.min(a, b) < doorSpan[1] && Math.max(a, b) > doorSpan[0]; };
  // L-type legs run to the front wall unless they would reach into the door opening (user 2026-12-10: the leg was cut 62 cm short in
  // centre / far-side door rooms although it does not touch the door). Where the full leg would overlap the door, the lower leg is made
  // narrower so it stays beside the door (or dropped when under 12 cm); only a leg whose own upper part is in the doorway is cut short.
  if (sides.length && doorGeo) {
    const room = sides.map(sg => sg < 0 ? halfW + (doorGeo.doorCx - doorGeo.doorW / 2 - 0.06) : halfW - (doorGeo.doorCx + doorGeo.doorW / 2 + 0.06));   // wall to door edge (+6 cm, same as doorSpan)
    const maxW = Math.min(...room);
    if (layout === 'llower') { if (lowerLegW > maxW && maxW >= 0.30) lowerLegW = maxW; }
    else if (upperLegW + lowerLegW > maxW && maxW >= 0.44) {      // keep BOTH levels, narrower (user 2026-12-10: the step was dropped in small rooms,
      // leaving a lone raised leg): the upper leg gives way first (down to 40 cm, then 30 cm), the step keeps at least 14 cm
      lowerLegW = Math.max(0.14, Math.min(lowerLegW, maxW - 0.40));
      upperLegW = Math.max(0.30, Math.min(upperLegW, maxW - lowerLegW));
    }
  }
  // Side benches (2022MD plan): 54 cm wide, but where the door is in the middle of a narrow room the bench is made narrower so it stays
  // beside the door and runs the full depth, instead of being cut 62 cm short (user 2026-12-10). Under 30 cm it is cut short as before.
  const sideW = sg => {
    if (!doorGeo) return SIDE_BENCH_W;
    const room = sg < 0 ? halfW + (doorGeo.doorCx - doorGeo.doorW / 2 - 0.06) : halfW - (doorGeo.doorCx + doorGeo.doorW / 2 + 0.06);
    return SIDE_BENCH_W > room && room >= 0.30 ? room : SIDE_BENCH_W;
  };
  const legW = layout === 'llower' ? lowerLegW : upperLegW + lowerLegW;
  const legEnd = sg => Math.min(sg === hSign && !heaterInsideLeg ? Math.min(frontWallZ, hz0 - 0.02) : frontWallZ, (sg === doorSign || legInDoor(sg, legW)) ? halfD - 0.62 : frontWallZ);   // 62 cm free at the door
  backCorners = sides.filter(sg => legEnd(sg) - upperFrontZ > 0.1);

  // ---- Upper bench on the back wall (always) ----
  let ux0, ux1;
  if (layout === 'compact') { ux0 = -inX; ux1 = inX; }
  else if (layout === 'sides') { ux0 = -inX; ux1 = -inX + sideW(-1); }       // no bench on the back wall: the heater hangs there (accessories use the left bench's back end)
  else {
    [ux0, ux1] = trimX(-inX, inX, backZ, upperFrontZ);
    const reach = sg => sg < 0 ? ux0 <= -inX + 1e-6 : ux1 >= inX - 1e-6;
    fanU = isWave ? sides.filter(sg => reach(sg) && legEnd(sg) - (upperFrontZ + FAN_RU) > 0.15 && halfW * 2 - upperLegW - FAN_RU > 0.4) : [];
    const bx0 = fanU.includes(-1) ? -(halfW - upperLegW - FAN_RU) : ux0, bx1 = fanU.includes(1) ? halfW - upperLegW - FAN_RU : ux1;
    zBench(bx0, bx1, backZ, upperFrontZ, upperBenchY, true, true, [sides.includes(-1) && reach(-1), sides.includes(1) && reach(1)]);
  }
  let lowerSpan = null;                         // [x0, x1] of the lower back bench (for accessories)

  if (layout === 'straight1') {
    // single bench: wooden support legs under the front edge
    const legs = Math.max(2, Math.ceil((ux1 - ux0) / 0.9) + 1);
    for (let i = 0; i < legs; i++) {
      const lx = ux0 + 0.05 + i * ((ux1 - ux0 - 0.10) / (legs - 1));
      addBoard(saunaGroup, 0.045, upperBenchY - apronH - 0.04, 0.045, lx, 0.04 + (upperBenchY - apronH - 0.04) / 2, upperFrontZ - 0.06, { radius: 0.008 });
    }
  } else if (layout === 'straight2') {
    const [lx0, lx1] = trimX(-inX, inX, upperFrontZ - tuck, lowerFrontZ);
    zBench(lx0, lx1, upperFrontZ - tuck, lowerFrontZ, lowerBenchY, false, false);
    buildSawoHorizontalApronX(lx0, lx1, upperFrontZ - 0.034, screenBottomY, screenTopY);
    lowerSpan = [lx0, lx1];
  } else if (layout === 'llower') {
    const [lx0, lx1] = trimX(-inX, inX, upperFrontZ - tuck, lowerFrontZ);
    const legZEnd = Math.min(legWithHeater ? hz0 - 0.02 : frontWallZ, legInDoor(legSign, lowerLegW) || legSign === doorSign ? halfD - 0.62 : frontWallZ);   // lower leg to the front wall, or up to the heater, or short of the door
    const fanX = legSign * (halfW - lowerLegW - FAN_RL);
    const fan = isWave && (legSign < 0 ? lx0 <= -inX + 1e-6 : lx1 >= inX - 1e-6) && legZEnd - (lowerFrontZ + FAN_RL) > 0.15 && (legSign < 0 ? lx1 - fanX : fanX - lx0) > 0.4;
    zBench(fan && legSign < 0 ? fanX : lx0, fan && legSign > 0 ? fanX : lx1, upperFrontZ - tuck, lowerFrontZ, lowerBenchY, false, false, [legSign < 0, legSign > 0]);
    buildSawoHorizontalApronX(lx0, lx1, upperFrontZ - 0.034, screenBottomY, screenTopY, [legSign < 0, legSign > 0]);
    sideBench(legSign, 0.004, lowerLegW, fan ? lowerFrontZ + FAN_RL : lowerFrontZ, legZEnd, lowerBenchY, false, false);
    if (fan) buildFanCorner(legSign, lowerLegW, upperD + lowerVis, FAN_RL, 0.004, upperD - tuck, lowerBenchY, false);
    lowerSpan = [lx0, lx1];
  } else if (layout === 'compact') {
    // js/sauna/compact-room.js: waterfall bench, back panel with LED, hidden-heater grille, cup (1310MS / 1313MS)
    const ci = buildCompactInterior({ halfW, halfD, topIn, floorTop: FLOOR_TOP, backLedRuns });
    benchRects.push({ x: [ci.seat[0], ci.seat[1]], z: [ci.seat[2], ci.seat[3]], y: ci.seat[4] });
  } else if (layout === 'sides') {
    // 2022MD plan (user, 2026-12-09): two upper benches along the side walls, full depth, slatted skirt + backrest on the wall;
    // one lower bench in the middle between the heater and an open strip at the door (45.6 cm in the plan)
    const inner = halfW - Math.min(sideW(-1), sideW(1));
    [-1, 1].forEach(sg => {
      const w = sideW(sg), inn = halfW - w;
      const zEnd = (sg === doorSign || legInDoor(sg, w)) ? halfD - 0.62 : frontWallZ;   // never into the doorway
      sideBench(sg, 0.004, w, backZ, zEnd, upperBenchY, true, true);
      buildSawoHorizontalApronZ(backZ, zEnd - 0.01, sg * (inn + 0.034), screenBottomY, screenTopY, sg);
    });
    const cz0 = backZ + hBaseZ + 0.08, cz1 = frontWallZ - 0.456;
    if (cz1 - cz0 > 0.25) {
      zBench(-inner - tuck, inner + tuck, cz0, cz1, lowerBenchY, false, false);
      lowerSpan = [-inner - tuck, inner + tuck];
    }
  } else {
    // lshape / ushape: upper + lower legs on the side wall(s)
    const inner = halfW - upperLegW;                           // distance from centre to the upper leg's front edge
    const pre0 = sides.includes(-1) ? -inner - tuck : -inX, pre1 = sides.includes(1) ? inner + tuck : inX;
    let [lx0, lx1] = trimX(pre0, pre1, upperFrontZ - tuck, lowerFrontZ);
    const fanXL = sg => sg * (halfW - upperLegW - lowerLegW - FAN_RL);
    const fanL = isWave && lowerLegW > 0.01 ? sides.filter(sg => (sg < 0 ? lx0 <= pre0 + 1e-6 : lx1 >= pre1 - 1e-6) && legEnd(sg) - (lowerFrontZ + FAN_RL) > 0.15) : [];
    if (fanL.length === 2 && fanXL(1) - fanXL(-1) < 0.4) fanL.length = 0;   // U layout in a narrow room: no room for two fans and a run between them
    if (fanL.length === 1 && (fanL[0] < 0 ? lx1 - fanXL(-1) : fanXL(1) - lx0) < 0.4) fanL.length = 0;
    sides.forEach(sg => {
      const fu = fanU.includes(sg), fl = fanL.includes(sg);
      sideBench(sg, 0.004, upperLegW, fu ? upperFrontZ + FAN_RU : upperFrontZ, legEnd(sg), upperBenchY, true, true);
      if (lowerLegW > 0.01) sideBench(sg, upperLegW - tuck, upperLegW + lowerLegW, fl ? lowerFrontZ + FAN_RL : lowerFrontZ, legEnd(sg), lowerBenchY, false, false);
      buildSawoHorizontalApronZ(fu ? upperFrontZ + FAN_RU : upperFrontZ - 0.04, legEnd(sg) - 0.01, sg * (inner + 0.034), screenBottomY, screenTopY, sg);
      if (fu) buildFanCorner(sg, upperLegW, upperD, FAN_RU, 0.004, 0.004, upperBenchY, true);
      if (fl) buildFanCorner(sg, upperLegW + lowerLegW, upperD + lowerVis, FAN_RL, upperLegW - tuck, upperD - tuck, lowerBenchY, false);
    });
    zBench(fanL.includes(-1) ? fanXL(-1) : lx0, fanL.includes(1) ? fanXL(1) : lx1, upperFrontZ - tuck, lowerFrontZ, lowerBenchY, false, false, [sides.includes(-1), sides.includes(1)]);
    lowerSpan = [lx0, lx1];
    // the screen under the upper front runs into the leg's screen at a square corner, or stops where the curved screen of a fan corner starts
    const ax0 = fanU.includes(-1) ? -(inner - FAN_RU) : sides.includes(-1) ? -inner - 0.045 : lx0, ax1 = fanU.includes(1) ? inner - FAN_RU : sides.includes(1) ? inner + 0.045 : lx1;
    buildSawoHorizontalApronX(ax0, ax1, upperFrontZ - 0.034, screenBottomY, screenTopY, [sides.includes(-1), sides.includes(1)]);
  }

  // -----------------------------------------------------------------------
  // F. SAWO VENTILATION (HIGH SLIDING EXHAUST)
  // -----------------------------------------------------------------------

  // (low fresh-air intake grille removed on request 2026-12-07)

  // High-wall SAWO sliding wooden vent (js/modules/vent.js). Wall and spot are chosen in the Fixtures menu;
  // 'auto' = the wall opposite the heater, toward the door from the lamp.
  const ventWall = state.ventWall === 'auto' ? (hSign > 0 ? 'left' : 'right') : state.ventWall;
  const ventSign = ventWall === 'left' ? -1 : 1;
  const ventHalf = ventWall === 'back' ? halfW : halfD;       // half length of that wall
  // the slide sticks out to one side, so the vent reaches [lo, hi] metres from its centre along the wall
  const ventExt = ventWall === 'left' ? [-0.108, 0.175] : [-0.175, 0.108];
  const ventMin = -ventHalf - ventExt[0] + 0.02, ventMax = ventHalf - ventExt[1] - 0.02;
  const ventDef = Math.min(ventMax, Math.max(ventMin, ventWall === 'back' ? -halfW * 0.5 : -halfD + 0.80));
  const ventShift = (state.ventShift || 0) / 100;             // -1 .. 1 : from the default spot to either end of the wall
  let ventAlong = ventDef + ventShift * (ventShift < 0 ? ventDef - ventMin : ventMax - ventDef);
  const exhaustGroup = buildSawoVent();
  const placeVent = () => {
    if (ventWall === 'back') exhaustGroup.position.set(ventAlong, 0.04 + H - 0.26, -halfD + 0.0145);
    else exhaustGroup.position.set(ventSign * (halfW - 0.0145), 0.04 + H - 0.26, ventAlong);
  };
  placeVent();
  exhaustGroup.rotation.y = ventWall === 'back' ? 0 : -ventSign * (Math.PI / 2);
  if (state.ventShow) saunaGroup.add(exhaustGroup);

  // -----------------------------------------------------------------------
  // G. SAWO INTERIOR ACCESSORIES (MODULE 04 SETS + WALL LAMP)
  // -----------------------------------------------------------------------
  // Module 04: accessory set (headrest, thermo-hygrometer, timer, pail, ladle, scent...)
  window.benchInfo = { benchRects, front: accFront, halfW, halfD };   // read by the doorway checks (and handy in the console)
  if (typeof buildAccessorySet === 'function') buildAccessorySet({ halfW, halfD, upperBenchY, thermoDy: layout === 'compact' ? 0.88 : 0.70, timerDz: layout === 'compact' ? 0.20 : 0, wallT, front: accFront, benchRects,
    heaterRect: hiddenHeater ? null : { x: [heaterX - hAlongX / 2 - 0.02, heaterX + hAlongX / 2 + 0.02], z: [heaterZ - hAlongZ / 2 - 0.02, heaterZ + hAlongZ / 2 + 0.02] },
    bench: { upperX: [ux0, ux1], upperZ: [backZ, upperFrontZ], hSign, upperLegOnHeaterSide: layout === 'ushape' || (layout === 'lshape' && legWithHeater) ? upperLegW : 0,
             lowerY: lowerBenchY, lowerX: lowerSpan, lowerZ: layout === 'sides' ? [backZ + hBaseZ + 0.08, frontWallZ - 0.456] : [upperFrontZ, lowerFrontZ] } });

  // -----------------------------------------------------------------------
  // H. SAUNA LIGHT (slatted wooden shade on the wall opposite the heater) - the room's warm light comes from here.
  //    The LED strips behind the backrest, under the bench and in the corners were removed (user, 2026-12-08).
  // -----------------------------------------------------------------------
  const dimFactor = state.ledIntensity / 100;
  // Wall and spot are chosen in the Fixtures menu. 'auto' = the side wall opposite the heater.
  const lampWall = state.lampWall === 'auto' ? (hSign > 0 ? 'left' : 'right') : state.lampWall;
  const lampSign = lampWall === 'left' ? -1 : 1;
  const lampY = upperBenchY + 0.76;
  const shift = (state.lampShift || 0) / 100;                 // -1 .. 1 : from the default spot to either end of the wall
  const slide = (def, min, max) => def + shift * (shift < 0 ? def - min : max - def);
  let lampX, lampZ;
  if (lampWall === 'back') {
    lampZ = -halfD + 0.017;
    lampX = slide(0, -halfW + 0.14, halfW - 0.14);
    const set = typeof ACC_SETS !== 'undefined' && ACC_SETS[state.accSet];                      // keep clear of the thermometer on the back wall
    if (false && set) {   // the thermometer now stands in the accessory group on the bench, not on the wall
      const tx = 0.58 * halfW;
      if (Math.abs(lampX - tx) < 0.17) lampX = (lampX > tx && tx + 0.17 <= halfW - 0.14) ? tx + 0.17 : tx - 0.17;
    }
  } else {
    lampX = lampSign * (halfW - 0.017);                       // just in front of the wall panelling
    const min = -halfD + 0.14, max = halfD - 0.14;
    lampZ = slide(clamp(-halfD + 0.48, min, max), min, max);
  }
  const lampN = lampWall === 'back' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-lampSign, 0, 0);   // out of the wall
  // Light Position switch (state.lampShow, off by default - user, 2026-12-08): off = no light fitting on any wall, and no lamp light
  if (state.lampShow) {
    const lamp = buildSaunaLight(state.lampFinish, state.ledOn, dimFactor);   // js/modules/sauna-light.js
    lamp.position.set(lampX, lampY, lampZ);
    lamp.rotation.y = Math.atan2(lampN.x, lampN.z);
    saunaGroup.add(lamp);
  }

  // the air vent steps aside when the light is on the same wall, in its way
  if (state.lampShow && lampWall === ventWall) {
    const lampAlong = lampWall === 'back' ? lampX : lampZ, gap = 0.084;
    if (ventAlong + ventExt[0] < lampAlong + gap && ventAlong + ventExt[1] > lampAlong - gap) {
      const spots = [lampAlong + gap - ventExt[0], lampAlong - gap - ventExt[1]].filter(v => v >= ventMin && v <= ventMax);
      if (spots.length) ventAlong = spots.sort((p, q) => Math.abs(p - ventAlong) - Math.abs(q - ventAlong))[0];
      placeVent();
    }
  }

  // Backrest LED backlight with adjustable brightness (Fixtures menu)
  buildBackrestLed(backLedRuns, { halfW, halfD, W, D, H });

  if (state.lampShow && state.ledOn) {
    const out = d => new THREE.Vector3(lampX, lampY, lampZ).addScaledVector(lampN, d);
    // behind the shade: lights the wall and the inside of the slats
    const backLight = new THREE.PointLight(0xffa94d, 0.16 * dimFactor, 1.0, 1.4);
    backLight.position.copy(out(0.07));
    ledLightsGroup.add(backLight);
    // the light it throws into the room
    const roomLight = new THREE.PointLight(0xffb15c, 3.0 * dimFactor, Math.max(W, D) * 2.4, 1.3);
    roomLight.position.copy(out(Math.min(0.8, (lampWall === 'back' ? D : W) * 0.5)));   // clear of the shade, which stays backlit
    ledLightsGroup.add(roomLight);
    // bounce light under the ceiling, so the lamp lights the whole room (benches, floor, far corners)
    const fillLight = new THREE.PointLight(0xffbe74, 2.2 * dimFactor, Math.hypot(W, D, H) * 1.25, 1.1);
    fillLight.position.set(0, H - 0.22, 0.05);
    ledLightsGroup.add(fillLight);
  }

  // -----------------------------------------------------------------------
  // I. AUTHENTIC SAWO ELECTRIC HEATERS (MATCHING SAWO.COM PRODUCT DESIGNS)
  // -----------------------------------------------------------------------
  const heaterGroup = new THREE.Group();
  // Tower Wall NB and SAWO30 Wall NB stand on feet like floor heaters: they get the same opening with boards at the bottom (user, 2026-12-09)
  const heaterBaseY = wallHeater && !hiddenHeater && !standsOnFloor ? 0.04 : SUB_TOP + PIT_BOARD;   // floor heaters stand on the boards at the bottom of the opening
  heaterGroup.position.set(heaterX, heaterBaseY, heaterZ);
  heaterGroup.rotation.y = heaterRotY;            // wall heaters: back against the side wall, controls toward the room
  heaterGroup.name = 'heater';
  window.heaterMoveInfo = { zones: hZones, moveOk: hMoveOk, hSign, sigFlip: heaterSigFor(-hSign), key: heaterMoveKey(), group: heaterGroup, sig: heaterSig, defX: heaterX0, defZ: heaterZ0, x: heaterX, z: heaterZ, xr: [hxLo, hxHi], zr: [hzLo, hzHi], ax: hAlongX, az: hAlongZ, ry: hRy, bx: hBaseX, bz: hBaseZ, round: hRound, wall: wallHeater };

  // Natural grey sauna stones (js/core/stones.js); style picked in the Heaters tab
  const stoneStyle = state.stoneStyle || 'rounded';
  const shape = selectedHeater.shape;

  if (shape === 'tower_corner_nb') {
    // js/modules/heater-sawo30-corner-nb.js: its origin is the room corner, +Z along the diagonal into the room
    const cornerHeater = buildSawo30CornerNBHeater(stoneStyle, eng.activeHeaterKw, state.heaterFinish, true);   // plates see-through from outside
    cornerHeater.position.set(hSign * hBaseX / 2, 0, -hBaseZ / 2);
    cornerHeater.rotation.y = Math.atan2(-hSign * Math.SQRT1_2, Math.SQRT1_2);   // arc faces the room centre
    heaterGroup.add(cornerHeater);
  } else if (shape === 'tower_corner_aries') {
    // js/modules/heater-aries-corner-nb.js: origin = the casing's back corner, +Z along the diagonal. Placed at the usual heater spot (not in the
    // room corner, user 2026-12-09): one back plate flat on the heater-side wall, the other toward the benches, grille + knobs toward the room
    const aries = buildAriesCornerNBHeater(state.heaterFinish);
    aries.position.set(hSign * hBaseX / 2, 0, -hBaseZ / 2);
    aries.rotation.y = Math.atan2(-hSign * Math.SQRT1_2, Math.SQRT1_2);   // knobs face the room centre
    heaterGroup.add(aries);
  } else if (shape === 'tower_round_nb') {
    heaterGroup.add(buildSawo30RoundNBHeater(stoneStyle, eng.activeHeaterKw, state.heaterFinish));   // js/modules/heater-sawo30-round-nb.js
  } else if (shape === 'tower_round') {
    heaterGroup.add(buildSawo30RoundHeater(stoneStyle, eng.activeHeaterKw, !!state.heaterGuard));   // js/modules/heater-sawo30-round.js
  } else if (shape === 'tower_aries' || shape === 'fire_round') {
    // SAWO Aries & Dragonfire Heaterking: Slender vertical wire-ribbed stone pillar
    const isFire = shape === 'fire_round';
    const towerH = 0.96;
    const towerR = isFire ? 0.165 : 0.145;
    const cageMat = isFire ? matteBlackMetalMat : brushedSteelMat;

    const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(towerR + 0.008, towerR + 0.014, 0.08, 24), cageMat);
    baseMesh.position.y = 0.04;
    baseMesh.castShadow = true;
    heaterGroup.add(baseMesh);

    // Packed with stones from bottom to top, visible between the cage bars
    addStoneColumn(heaterGroup, { shape: 'round', r: towerR, y0: 0.10, y1: towerH - 0.02, style: stoneStyle, seed: 21 });

    if (isFire) {
      // Stefan Lindfors Dragonfire lasered crimson flame wrap
      const flameSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(towerR + 0.003, towerR + 0.003, towerH * 0.64, 24, 1, true),
        dragonfireRedMat
      );
      flameSleeve.position.y = towerH * 0.50;
      heaterGroup.add(flameSleeve);
    }

    [0.10, 0.30, 0.50, 0.70, 0.90, 0.95].forEach(ry => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(towerR, 0.005, 8, 28), cageMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      heaterGroup.add(ring);
    });

    const barCount = 18;
    for (let r = 0; r < barCount; r++) {
      const angle = (r / barCount) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, towerH - 0.08, 6), cageMat);
      bar.position.set(Math.cos(angle) * towerR, 0.08 + (towerH - 0.08) / 2, Math.sin(angle) * towerR);
      heaterGroup.add(bar);
    }

    addStonePile(heaterGroup, { shape: 'round', r: towerR - 0.005, y: towerH - 0.03, style: stoneStyle, mound: 0.06, seed: 12 });
  } else if (shape === 'tower_cubos') {
    // SAWO Cubos: Brushed stainless corner posts + horizontally slotted louver panels
    const cW = 0.34;
    const cH = 0.92;
    addBox(heaterGroup, cW + 0.02, 0.08, cW + 0.02, brushedSteelMat, 0, 0.04, 0);
    addStoneColumn(heaterGroup, { shape: 'rect', half: cW / 2, y0: 0.10, y1: cH - 0.02, style: stoneStyle, seed: 41 });

    // 4 sturdy brushed stainless corner posts
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      addBox(heaterGroup, 0.026, cH - 0.06, 0.026, brushedSteelMat, sx * (cW / 2), 0.08 + (cH - 0.06) / 2, sz * (cW / 2));
    });
    // Horizontal stainless stone-retainer louvers on all 4 sides
    for (let lv = 0; lv < 10; lv++) {
      const ly = 0.13 + lv * 0.082;
      addBox(heaterGroup, cW + 0.006, 0.036, cW + 0.006, brushedSteelMat, 0, ly, 0);
    }
    addStonePile(heaterGroup, { shape: 'rect', w: cW - 0.01, d: cW - 0.01, y: cH - 0.03, style: stoneStyle, mound: 0.06, seed: 13 });
  } else if (shape === 'tower_phoenix_round') {
    heaterGroup.add(buildPhoenixNSHeater(stoneStyle));      // js/modules/heater-phoenix-ns.js (generated from Temporary Files/phoenix-ns/template.html)
  } else if (shape === 'tower_nb_round') {
    heaterGroup.add(buildTowerRoundNBHeater(stoneStyle));   // js/modules/heater-tower-round-nb.js
  } else if (shape === 'tower_nb_corner') {
    // js/modules/heater-tower-corner-nb.js: its origin is the room corner, the walls are its planes x = 0 and z = 0, it grows toward +X / +Z
    const towerCorner = buildTowerCornerNBHeater(stoneStyle);
    towerCorner.position.set(hSign * hBaseX / 2, 0, -hBaseZ / 2);
    towerCorner.rotation.y = hSign > 0 ? -Math.PI / 2 : 0;   // heater on the right: the quarter turns so its walls lie along the back and the right wall
    heaterGroup.add(towerCorner);
  } else if (shape === 'tower_cubos_nb') {
    heaterGroup.add(buildCubosNBHeater('rounded'));   // js/modules/heater-cubos-nb.js; rounded pebbles, as in the approved render
  } else if (shape === 'wall_hidden') {
    // SAWO Helius Mini NS (HES-MN) behind the back panel of the compact rooms; its hood top ends level with the panel top (js/modules/heater-helius-mini-ns.js)
    if (state.heaterId === 'helius_ns') {
      // SAWO Helius NS (js/modules/heater-helius-ns.js, re-rendered 2026-12-10 from the photo + drawings): also behind the back panel, so no stones / cup
      heaterGroup.add(buildHeliusNSHeater(stoneStyle, false, true));
    } else {
      heaterGroup.add(buildHeliusMiniNSHeater(stoneStyle, false, true));   // no stones: they are behind the panel and cannot be seen
    }
  } else if (shape === 'wall_sawo30_nb') {
    // js/modules/heater-sawo30-wall-nb.js: its origin is the middle of the back plate on the wall, +Z out into the room
    const wallNB = buildSawo30WallNBHeater(stoneStyle, eng.activeHeaterKw, state.heaterFinish);
    wallNB.position.z = -(heaterBack ? hBaseZ : hBaseX) / 2;
    heaterGroup.add(wallNB);
  } else if (shape === 'wall_tower_nb') {
    heaterGroup.add(buildTowerWallNBHeater(stoneStyle));   // js/modules/heater-tower-wall-nb.js
  } else if (shape === 'floor_nordex') {
    heaterGroup.add(buildNordexFloorHeater(stoneStyle, state.nordexFinish));   // js/modules/heater-nordex-floor.js
  } else if (shape === 'floor_box') {
    // SAWO floor-standing black box heater: short legs, steel cabinet, open stone tray piled with stones
    const bW = 0.40, bH = 0.60, bD = 0.36, legH = 0.05;
    const blackBox = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.42, metalness: 0.4 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      addBox(heaterGroup, 0.05, legH, 0.05, matteBlackMetalMat, sx * (bW / 2 - 0.05), legH / 2, sz * (bD / 2 - 0.05));
    });
    addBox(heaterGroup, bW, bH, bD, blackBox, 0, legH + bH / 2, 0);
    const rimY = legH + bH;
    addBox(heaterGroup, bW, 0.035, 0.012, blackBox, 0, rimY + 0.0175, -bD / 2 + 0.006);
    addBox(heaterGroup, bW, 0.035, 0.012, blackBox, 0, rimY + 0.0175, bD / 2 - 0.006);
    addBox(heaterGroup, 0.012, 0.035, bD, blackBox, -bW / 2 + 0.006, rimY + 0.0175, 0);
    addBox(heaterGroup, 0.012, 0.035, bD, blackBox, bW / 2 - 0.006, rimY + 0.0175, 0);
    // SAWO logo plate on the room-facing side
    addBox(heaterGroup, 0.075, 0.048, 0.006, brushedSteelMat, -bW / 2 + 0.065, rimY - 0.11, -bD / 2 - 0.003, false);
    addBox(heaterGroup, 0.024, 0.02, 0.0075, dragonfireRedMat, -bW / 2 + 0.045, rimY - 0.11, -bD / 2 - 0.004, false);
    // open stone tray piled with natural grey stones (mound in the middle)
    addStonePile(heaterGroup, { shape: 'rect', w: bW - 0.03, d: bD - 0.03, y: rimY + 0.004, style: stoneStyle, mound: 0.07, seed: 14 });
  } else {
    // SAWO Wall-Mounted Heaters: Nordex, Scandia, Mini X, Cumulus Soapstone, Scandifire
    const isMini = shape === 'wall_mini';
    const boxW = isMini ? 0.28 : 0.40;
    const boxH = isMini ? 0.45 : 0.58;
    const boxD = isMini ? 0.18 : 0.25;
    const mountY = isMini ? 0.26 : 0.20;

    let bodyMat = brushedSteelMat;
    if (shape === 'wall_scandia') bodyMat = matteBlackMetalMat;
    if (shape === 'wall_cumulus') bodyMat = soapstoneMat;
    if (shape === 'fire_wall') bodyMat = dragonfireRedMat;

    // Main outer casing + recessed upper stone tray collar
    addBox(heaterGroup, boxW, boxH, boxD, bodyMat, 0, mountY + boxH / 2, 0, true, true);
    addBox(heaterGroup, boxW + 0.012, 0.032, boxD + 0.012, brushedSteelMat, 0, mountY + boxH, 0);
    // Bottom drip tray + rotary control knobs
    addBox(heaterGroup, boxW - 0.01, 0.045, boxD - 0.01, matteBlackMetalMat, 0, mountY - 0.015, 0);
    [-boxW * 0.22, boxW * 0.22].forEach(kx => {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.016, 16), brushedSteelMat);
      knob.rotation.x = Math.PI / 2;
      knob.position.set(kx, mountY - 0.015, -boxD / 2 - 0.008);
      heaterGroup.add(knob);
    });

    // Vertical convective air slots on front/back faces (Nordex / Scandia signature look)
    if (shape === 'wall_nordex' || shape === 'wall_scandia' || shape === 'wall_mini') {
      const slotCount = isMini ? 5 : 7;
      for (let sl = 0; sl < slotCount; sl++) {
        const sx = ((sl - (slotCount - 1) / 2) / slotCount) * (boxW * 0.78);
        addBox(heaterGroup, 0.010, boxH * 0.56, boxD + 0.006, matteBlackMetalMat, sx, mountY + boxH * 0.52, 0);
      }
    }

    if (shape === 'wall_cumulus') {
      // Corner stainless trim channels framing thick chamfered Finnish soapstone slabs
      addBox(heaterGroup, 0.028, boxH + 0.01, boxD + 0.016, brushedSteelMat, -boxW / 2, mountY + boxH / 2, 0);
      addBox(heaterGroup, 0.028, boxH + 0.01, boxD + 0.016, brushedSteelMat, boxW / 2, mountY + boxH / 2, 0);
      addBox(heaterGroup, boxW + 0.016, 0.024, boxD + 0.016, brushedSteelMat, 0, mountY + boxH * 0.50, 0);
    }

    addStonePile(heaterGroup, { shape: 'rect', w: boxW - 0.02, d: boxD - 0.02, y: mountY + boxH + 0.012, style: stoneStyle, mound: 0.045, seed: isMini ? 15 : 16 });
  }

  // (wooden heater guardrail removed on request 2026-12-07)

  saunaGroup.add(heaterGroup);

  // -----------------------------------------------------------------------
  // I2. FLOOR BOARDS (SAWO top view, user 2026-12-08): front-to-back boards, same width and gap as the bench slats, only on
  //     the open floor - nothing under the benches. A border board closes them at the front, bearers run underneath.
  //     The floor is raised, so a floor-standing heater is sunk into it: an opening with boards at the bottom is cut around
  //     it (user's SAWO photo, 2026-12-08). Wall heaters hang above the floor: no opening.
  // -----------------------------------------------------------------------
  const floorIn = 0.016;                                              // clear of the wall cladding
  const boardY = FLOOR_TOP - 0.009, bearerH = FLOOR_TOP - 0.018 - SUB_TOP, bearerY = SUB_TOP + bearerH / 2;
  const floorX = halfW - floorIn, floorZ = halfD - floorIn;
  // The opening has the heater's own plan shape (user, 2026-12-08): a circle under round heaters, otherwise a square /
  // rectangle that turns with the heater. Size = everything the heater has below 30 cm, plus a gap. No frame round it.
  const holeGap = 0.045;
  let hole = null;                              // outline of the opening: convex polygon of [x, z] in room space
  if (!wallHeater || standsOnFloor) {
    const low = new THREE.Box3(), part = new THREE.Box3();
    heaterGroup.position.set(0, 0, 0); heaterGroup.rotation.y = 0; heaterGroup.updateMatrixWorld(true);
    heaterGroup.traverseVisible(o => {
      if (!o.isMesh) return;
      part.setFromObject(o);
      if (part.min.y < 0.30) low.union(part);          // heater is at y = 0 here
    });
    heaterGroup.position.set(heaterX, heaterBaseY, heaterZ); heaterGroup.rotation.y = heaterRotY; heaterGroup.updateMatrixWorld(true);
    if (!low.isEmpty()) {
      const { min, max } = low, mx = (min.x + max.x) / 2, mz = (min.z + max.z) / 2;
      const r = Math.max(max.x - min.x, max.z - min.z) / 2 + holeGap;
      // Wall-fixed towers (Tower Wall NB, SAWO30 Wall NB) are half-moons: flat back on the wall, round front. Their opening is a half-moon too
      // (user 2026-12-10): half circle round the tower, then straight sides run on to the wall (the points behind it are clamped to the wall below).
      const halfMoon = standsOnFloor, hw = (max.x - min.x) / 2, hcz = Math.max(min.z, max.z - hw), hr = hw + holeGap;
      const local = halfMoon
        ? [...Array.from({ length: 49 }, (_, i) => { const a = (i / 48 - 0.5) * Math.PI; return [mx + hr * Math.sin(a), hcz + hr * Math.cos(a)]; }),
           [mx + hr, min.z - 0.25], [mx - hr, min.z - 0.25]]
        : hRound
        ? Array.from({ length: 96 }, (_, i) => [mx + r * Math.cos(i / 96 * Math.PI * 2), mz + r * Math.sin(i / 96 * Math.PI * 2)])
        : [[min.x - holeGap, min.z - holeGap], [max.x + holeGap, min.z - holeGap], [max.x + holeGap, max.z + holeGap], [min.x - holeGap, max.z + holeGap]];
      const hc = Math.cos(heaterRotY), hs = Math.sin(heaterRotY);
      hole = local.map(([x, z]) => [heaterX + hc * x + hs * z, heaterZ - hs * x + hc * z]);
      if (halfMoon) hole = hole.map(([x, z]) => [clamp(x, -floorX, floorX), clamp(z, -floorZ, floorZ)]);   // flat edge on the wall, never into it
      if (cornerBack) {          // quarter-circle opening in the corner (not a square sticking into the walls)
        const ax = heaterX + hSign * hBaseX / 2, az = heaterZ - hBaseZ / 2, rr = (hShape === 'tower_nb_corner' ? TOWERNB_CORNER_R : ariesCorner ? ARIES_CORNER_FP : SAWO30_CORNER_R) + holeGap;
        hole = [[ax, az], ...Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI / 2; return [ax - hSign * rr * Math.cos(a), az + rr * Math.sin(a)]; })]
          .map(([x, z]) => [clamp(x, -floorX, floorX), Math.max(z, -floorZ)]);
      }
    }
  }
  // A flat board with any outline: pts = [along, across] in metres, for a board running along x or z
  const shapedBoard = (axis, pts, h, y) => {
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([l, c]) => new THREE.Vector2(l, c))), { depth: h, bevelEnabled: false });
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const l = pos.getX(i), c = pos.getY(i), up = pos.getZ(i) - h / 2;
      if (axis === 'z') pos.setXYZ(i, c, up, l); else pos.setXYZ(i, l, up, c);
    }
    if (axis === 'x') [pos, uv].forEach(at => {         // this mapping mirrors the shape: turn the triangles back
      for (let i = 0; i < at.count; i += 3) for (let k = 0; k < at.itemSize; k++) {
        const a = (i + 1) * at.itemSize + k, b = (i + 2) * at.itemSize + k, t = at.array[a];
        at.array[a] = at.array[b]; at.array[b] = t;
      }
    });
    geo.computeVertexNormals();
    const seed = ++benchBoardNo, mats = benchMaterials(state.benchWood);
    const m = new THREE.Mesh(geo, mats[(seed * 5) % mats.length]);
    m.position.y = y; m.castShadow = m.receiveShadow = true;
    saunaGroup.add(m);
    return m;
  };
  // where the line "across = c" of a board along axis k (0 = x, 1 = z) runs through the opening: [from, to]
  const through = (k, c) => {
    const at = [];
    hole.forEach((p, i) => {
      const q = hole[(i + 1) % hole.length], a = p[1 - k] - c, b = q[1 - k] - c;
      if (a * b <= 0 && a !== b) at.push(p[k] + (q[k] - p[k]) * a / (a - b));
    });
    return at.length ? [Math.min(...at), Math.max(...at)] : null;
  };
  // the part of the strip a..b that the opening reaches, and positions across it (fine steps, so curves stay round)
  const holeAcross = (k, a, b) => {
    if (!hole) return null;
    const cs = hole.map(p => p[1 - k]), lo = Math.max(a, Math.min(...cs) + 1e-5), hi = Math.min(b, Math.max(...cs) - 1e-5);
    if (hi - lo < 0.002) return null;
    const n = Math.max(2, Math.ceil((hi - lo) / 0.006));
    const at = [...Array.from({ length: n + 1 }, (_, i) => lo + (hi - lo) * i / n), ...cs.filter(c => hole.length === 4 && c > lo && c < hi)];
    return { lo, hi, at: at.sort((p, q) => p - q) };
  };
  // A floor board (axis 'x' or 'z', covering a..b across and from..to along), with the opening cut out of it
  const floorBoard = (axis, a, b, from, to, h, y, radius) => {
    const k = axis === 'x' ? 0 : 1;
    const plain = (c0, c1) => {
      if (c1 - c0 < 0.003) return;
      const w = c1 - c0, c = (c0 + c1) / 2, l = to - from, mid = (from + to) / 2;
      if (axis === 'x') addBoard(saunaGroup, l, h, w, mid, y, c, { radius, axis });
      else addBoard(saunaGroup, w, h, l, c, y, mid, { radius, axis });
    };
    const cut = holeAcross(k, a, b);
    const spans = cut && cut.at.map(c => [c, through(k, c)]).filter(v => v[1]);
    if (!spans || spans.every(([, [u, v]]) => v <= from || u >= to)) { plain(a, b); return; }
    plain(a, cut.lo); plain(cut.hi, b);                                    // beside the opening
    [[from, 0], [to, 1]].forEach(([end, side]) => {                        // before and after it
      const edge = spans.map(([c, v]) => [clamp(v[side], from, to), c]);
      if (edge.every(([l]) => Math.abs(l - end) < 0.006)) return;
      shapedBoard(axis, [[end, cut.lo], ...edge, [end, cut.hi]], h, y);
    });
  };
  const covered = benchRects.filter(r => r.x[1] - r.x[0] > 0.1 && r.z[1] - r.z[0] > 0.1);   // benches that were really built
  const cuts = [-halfW + floorIn, halfW - floorIn, ...covered.flatMap(r => r.x)]
    .map(x => clamp(x, -halfW + floorIn, halfW - floorIn)).sort((a, b) => a - b);
  const bays = [];                              // [x0, x1, z where the open floor starts]
  cuts.slice(1).forEach((x1, i) => {
    const x0 = cuts[i];
    if (x1 - x0 < 0.002) return;
    const mid = (x0 + x1) / 2;
    const z = Math.max(-halfD + floorIn, ...covered.filter(r => r.x[0] < mid && r.x[1] > mid).map(r => r.z[1]));
    const last = bays[bays.length - 1];
    if (last && Math.abs(last[2] - z) < 0.002) last[1] = x1; else bays.push([x0, x1, z]);
  });
  const borderD = 0.045, floorEnd = halfD - floorIn - borderD;
  bays.forEach(([x0, x1, z0]) => {
    if (x1 - x0 < 0.05 || floorEnd - z0 < 0.08) return;               // under a bench up to the front wall: no floor
    const piano = state.benchStyle === 'piano', gp = piano ? 0.012 : 0.015, sw = piano ? 0.028 : 0.072;   // as slatRow()
    const n = Math.max(1, Math.round((x1 - x0) / (sw + gp))), step = (x1 - x0) / n;
    const onBackRun = Math.abs(z0 - lowerFrontZ) < 0.002 || Math.abs(z0 - upperFrontZ) < 0.002;
    for (let i = 0; i < n; i++) {
      const x = x0 + step * (i + 0.5), start = z0 + 0.004 + (onBackRun ? waveOff(x) : 0);
      floorBoard('z', x - (step - gp) / 2, x + (step - gp) / 2, start, floorEnd, 0.018, boardY, 0.004);
    }
    floorBoard('x', floorEnd, floorEnd + borderD, x0, x1, 0.018, boardY, 0.004);
    [0.10, 0.55, 0.92].forEach(f => { const z = z0 + (floorEnd - z0) * f; floorBoard('x', z - 0.016, z + 0.016, x0, x1, bearerH, bearerY, 0.002); });
  });
  // Boards at the bottom of the opening (the heater stands on them), same outline, shaded; cut off at the edge of the floor
  if (hole) {
    const xs = hole.map(p => p[0]), x0 = Math.max(-floorX, Math.min(...xs)), x1 = Math.min(floorX, Math.max(...xs));
    const n = Math.max(1, Math.round((x1 - x0) / 0.08)), step = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const cut = holeAcross(1, x0 + step * i + 0.004, x0 + step * (i + 1) - 0.004);
      if (!cut) continue;
      const spans = cut.at.map(c => [c, through(1, c)]).filter(v => v[1]);
      const side = j => spans.map(([c, v]) => [clamp(v[j], -halfD + floorIn, floorZ), c]);
      const m = shapedBoard('z', [...side(0), ...side(1).reverse()], PIT_BOARD, SUB_TOP + PIT_BOARD / 2);
      m.material = shadedWood(m.material, 0.42);
    }
  }

  // -----------------------------------------------------------------------
  // I. CAD DIMENSION LINES & CLEARANCE OVERLAYS
  // -----------------------------------------------------------------------
  if (state.showDims) {
    buildCadDimensions(W + wallT * 2, D + wallT * 2, H + 0.07, 0.0, heaterX, heaterZ);   // exterior sizes
  }

  updateTelemetryUI(eng);
  if (typeof renderTopView === 'function') renderTopView(); if (typeof syncHeaterTab === 'function') syncHeaterTab();   // 2D top view, js/ui/top-view.js
}
