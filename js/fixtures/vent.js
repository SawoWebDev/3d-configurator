/* js/modules/vent.js
 * SAWO sliding wooden ventilation, modelled on the user's product render (2026-12-08).
 * buildSawoVent() returns a group: back on the wall (z = 0), front toward +z, centred on the frame.
 * Frame 215 x 170 mm (user: 8.46 x 6.69 in); shown half open, the slide sticking out to the left.
 * The other measures come from a camera fit on the render (Temporary Files/vent/fit.py).
 * Plain script (not an ES module): shares globals with the other js/ files.
 */
'use strict';

const SAWO_VENT = {
  w: 215, h: 170,                          // frame, outer
  t: 15.6, c: 3, b: 14.6,                  // frame depth, chamfer depth, chamfer width
  rail: 25.4, stile: 24.2,                 // top/bottom rail height, right stile width
  slideL: -174.7, slideR: 24.8,            // slide: left / right end (x)
  slideH: 60, slideZ: 15.4, slideC: 2.5, slideCW: 14.7,   // half height, front, end chamfer depth / width
  tongueH: 68.7, tongueZ0: 4.1, tongueZ1: 10.9,
  gripX: -127, gripW: 19.9, gripH: 59, gripD: 4,
  linerZ: 9, openR: 62.8, openH: 56.6,     // rear liner seen inside the opening
};

let sawoVentTex = null;
function sawoVentWood() {
  if (sawoVentTex) return sawoVentTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 512;
  const g = cv.getContext('2d');
  g.fillStyle = '#e6cb9c'; g.fillRect(0, 0, 512, 512);
  let seed = 4711; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 45; i++) {            // soft, wavy horizontal grain
    const y = rnd() * 512, amp = 3 + rnd() * 10, ph = rnd() * 7;
    g.strokeStyle = rnd() < 0.55 ? `rgba(222,180,92,${0.07 + rnd() * 0.15})` : `rgba(246,229,194,${0.10 + rnd() * 0.2})`;
    g.lineWidth = 1 + rnd() * 7; g.beginPath();
    for (let x = 0; x <= 512; x += 16) { const yy = y + Math.sin(x / 90 + ph) * amp; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); }
    g.stroke();
  }
  sawoVentTex = new THREE.CanvasTexture(cv);
  sawoVentTex.colorSpace = THREE.SRGBColorSpace;
  sawoVentTex.wrapS = sawoVentTex.wrapT = THREE.RepeatWrapping;
  sawoVentTex.anisotropy = 8;
  return sawoVentTex;
}

// opening = false leaves out the dark hole behind (used to compare with the render on a white page)
function buildSawoVent(opening = true) {
  const V = SAWO_VENT, MM = 0.001, g = new THREE.Group();
  const map = sawoVentWood();
  const wood = (color = 0xffffff) => new THREE.MeshStandardMaterial({ map, color, roughness: 0.65, metalness: 0, side: THREE.DoubleSide });
  const face = wood(0xe9e6e0), bevel = wood(0xdfdacf), side = wood(0xc6bdaa), shade = wood(0xa89d87), deep = wood(0x8f8068);

  // flat polygon from [x, y, z] corners (mm); UVs follow x / y so the grain runs horizontally
  const poly = (pts, mat) => {
    const pos = [], uv = [];
    for (let i = 1; i < pts.length - 1; i++) [pts[0], pts[i], pts[i + 1]].forEach(([x, y, z]) => {
      pos.push(x * MM, y * MM, z * MM); uv.push((x + z) / 260, (y + z) / 260);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m);
  };
  // solid with the outline `pts` ([x, y]) from z0 to z1
  const prism = (pts, z0, z1, front, edge) => {
    poly(pts.map(([x, y]) => [x, y, z1]), front);
    pts.forEach(([x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; poly([[x, y, z0], [x2, y2, z0], [x2, y2, z1], [x, y, z1]], edge); });
  };
  const box = (x0, x1, y0, y1, z0, z1, front = face, edge = side) => prism([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, front, edge);

  // ---- frame: two rails + right stile (open to the left), outer edges chamfered, mitred corners ----
  const a = V.w / 2, h = V.h / 2, { t, c, b, rail, stile } = V, low = t - c;
  [1, -1].forEach(s => {                                                   // s = 1 top rail, -1 bottom rail
    const Y = y => s * y;
    poly([[-a, Y(h), low], [a, Y(h), low], [a - b, Y(h - b), t], [-a + b, Y(h - b), t]], bevel);                 // outer chamfer
    poly([[-a + b, Y(h - b), t], [a - b, Y(h - b), t], [a - stile, Y(h - rail), t], [-a + b, Y(h - rail), t]], face);   // flat face
    poly([[-a, Y(h), low], [-a + b, Y(h - b), t], [-a + b, Y(h - rail), t], [-a, Y(h - rail), low]], bevel);     // chamfered left end
    poly([[-a, Y(h), 0], [-a, Y(h), low], [-a, Y(h - rail), low], [-a, Y(h - rail), 0]], shade);                 // left end grain
    poly([[-a, Y(h), 0], [a, Y(h), 0], [a, Y(h), low], [-a, Y(h), low]], side);                                  // outer edge
    poly([[-a, Y(h - rail), 0], [a - stile, Y(h - rail), 0], [a - stile, Y(h - rail), t], [-a + b, Y(h - rail), t], [-a, Y(h - rail), low]], shade);   // inner edge
  });
  poly([[a, h, low], [a, -h, low], [a - b, -h + b, t], [a - b, h - b, t]], bevel);                               // stile chamfer
  poly([[a - b, h - b, t], [a - b, -h + b, t], [a - stile, -h + rail, t], [a - stile, h - rail, t]], face);      // stile face
  poly([[a, h, 0], [a, -h, 0], [a, -h, low], [a, h, low]], side);
  poly([[a - stile, h - rail, 0], [a - stile, -h + rail, 0], [a - stile, -h + rail, t], [a - stile, h - rail, t]], shade);

  // ---- rear liner inside the opening ----
  box(V.openR, a - stile, -V.slideH, V.slideH, 0, V.linerZ, shade, shade);
  [[V.openH, V.slideH], [-V.slideH, -V.openH]].forEach(([y0, y1]) => box(-a, V.openR, y0, y1, 0, V.linerZ, side, shade));

  // ---- slide: tongue in the rail grooves + thicker front with a chamfered left end and a finger grip ----
  const { slideL: L, slideR: R, slideH: sh, slideZ: sz, slideC: sc, slideCW: cw, tongueZ0: z0 } = V;
  box(L, R, -V.tongueH, V.tongueH, z0, V.tongueZ1);
  poly([[L, -sh, sz - sc], [L + cw, -sh, sz], [L + cw, sh, sz], [L, sh, sz - sc]], bevel);
  poly([[L, -sh, z0], [L, -sh, sz - sc], [L, sh, sz - sc], [L, sh, z0]], shade);
  [sh, -sh].forEach(y => poly([[L, y, z0], [L + cw, y, z0], [L + cw, y, sz], [L, y, sz - sc]], side));

  const r = V.gripW / 2, straight = V.gripH / 2 - r;
  const stadium = path => {
    path.moveTo((V.gripX + r) * MM, -straight * MM);
    path.lineTo((V.gripX + r) * MM, straight * MM);
    path.absarc(V.gripX * MM, straight * MM, r * MM, 0, Math.PI, false);
    path.lineTo((V.gripX - r) * MM, -straight * MM);
    path.absarc(V.gripX * MM, -straight * MM, r * MM, Math.PI, Math.PI * 2, false);
    return path;
  };
  const front = new THREE.Shape([[L + cw, -sh], [R, -sh], [R, sh], [L + cw, sh]].map(([x, y]) => new THREE.Vector2(x * MM, y * MM)));
  front.holes.push(stadium(new THREE.Path()));
  const geo = new THREE.ExtrudeGeometry(front, { depth: (sz - z0) * MM, bevelEnabled: false, curveSegments: 24 });
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 0.26, uv.getY(i) / 0.26);
  const slide = new THREE.Mesh(geo, [face, deep]); slide.position.z = z0 * MM; slide.castShadow = slide.receiveShadow = true; g.add(slide);
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(stadium(new THREE.Shape()), 24), shade);
  floor.position.z = (sz - V.gripD) * MM; g.add(floor);

  if (opening) {                                                           // the duct through the wall
    const hole = new THREE.Mesh(new THREE.PlaneGeometry((V.openR + a) * MM, V.openH * 2 * MM), new THREE.MeshBasicMaterial({ color: 0x140d07 }));
    hole.position.set((V.openR - a) / 2 * MM, 0, 0.0004); g.add(hole);
  }
  return g;
}
