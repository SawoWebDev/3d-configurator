/* js/modules/heater-phoenix-ns.js
 * MODULE: SAWO Phoenix NS heater - round rod cage on a shallow cone, slanted top cut, flat steel rings, polished collar, round base.
 * GENERATED from the preview page's source (Temporary Files/phoenix-ns/template.html, `python build-module.py`): edit the template
 * and rebuild, so app and preview stay the same model (concepts/phoenix-ns-render.html, 2026-12-09).
 * Sizes are scaled from the user's photos (cage top ~340 mm across, ~1120 mm high at the back, base 250 mm): NOT confirmed by SAWO
 * (TODO ask the user). 20 rods, 3 flat rings, level inner cup, SAWO name plate on the middle ring, SAWO Finland badge on the base.
 * buildPhoenixNSHeater(stoneStyle) returns a group standing on y = 0, centred on the base; front (low side of the slant, badge) = local +Z.
 * Built once, then cloned. Stones = userData.stones. Plain script (not an ES module): needs the globals THREE and renderer.
 */
'use strict';

const buildPhoenixNSHeater = (() => {
  const BADGE = 'assets/heaters/shared/logo.png';
  const cache = {};
  let env = null;

  // Metres. Origin on the floor at the centre of the base, front = +Z (the low side of every slant), back = -Z (push button side).
  // All sizes measured on the side photo, scaled so the cage top is 340 mm across (SAWO's real sizes are not confirmed).
  const P = { R: 0.170, Rc: 0.138, Rb: 0.126, rod: 0.0039, ringW: 0.0032, N: 20,        // 20 rods: the top view drawing shows them 18 degrees apart; ~8 mm thick on the side photo

    s: 0.44,                // one slope for the top cut, both rings and the collar: high at the back, low at the front
    yTop: 1.043,            // top cut over the centre line (1.118 back, 0.968 front)
    ringY: [0.775, 0.508],  // the two wire rings over the centre line
    yCol: 0.2385, colH: 0.040, sCol: 0.39, // collar: top edge over the centre line, band height, its own slope (side photo: top 295 mm back, 182 mm front, band ~40 mm)
    feet: 0.018 };
  const topY = z => P.yTop - P.s * z;
  const ringYat = (y0, z) => y0 - P.s * z;
  const colY = z => P.yCol - P.sCol * z;          // top edge of the collar; the rods start here
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  function buildPhoenix() {
    const g = new THREE.Group(), stones = new THREE.Group(), inner = new THREE.Group();
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const steel = new THREE.MeshPhysicalMaterial({ color: 0xe9eaed, metalness: 1, roughness: 0.16, clearcoat: 0.5, clearcoatRoughness: 0.1, envMapIntensity: 1.15 });
    const brushed = canvasTex(512, 512, (c, w, h) => {      // fine vertical brushing for the base shell
      const r = rng(9); c.fillStyle = '#b9bbc0'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { const v = 150 + r() * 90 | 0; c.fillStyle = `rgba(${v},${v},${v + 4},${0.18 + r() * 0.25})`; c.fillRect(r() * w, 0, 0.6 + r() * 1.2, h); }
    });
    brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping; brushed.repeat.set(4, 1);
    const shell = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: brushed, roughnessMap: null, metalness: 1, roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.2, envMapIntensity: 1.0 });
    const black = new THREE.MeshStandardMaterial({ color: 0x131315, metalness: 0.25, roughness: 0.45 });
    const rodMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f2f4, metalness: 1, roughness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.05, envMapIntensity: 1.25 });
    const { R, Rb, N } = P;

    // ---- base: a plain round shell up to the collar ----
    const bgeo = new THREE.CylinderGeometry(Rb, Rb, 1, 96, 1, false);
    { const p = bgeo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setY(i, p.getY(i) > 0 ? colY(z) - P.colH + 0.002 : P.feet); } bgeo.computeVertexNormals(); }
    add(g, bgeo, shell);
    // polished collar (user's close-up): a plain mirror band, a little wider than the base, its top edge above the rod ends so the rods
    // go down inside it; both edges follow the slant; flat ledge underneath back to the base shell
    const thickRing = (r0, r1, yT, yB, mat, M = 192) => {      // a ring of wall thickness r1 - r0 between two height functions of z
      const pos = [], idx = [], sec = [];
      for (let k = 0; k <= M; k++) { const th = k / M * Math.PI * 2, sx = Math.sin(th), cz = Math.cos(th);
        sec.push([[sx * r1, yT(cz * r1), cz * r1], [sx * r1, yB(cz * r1), cz * r1], [sx * r0, yB(cz * r0), cz * r0], [sx * r0, yT(cz * r0), cz * r0]]); }
      [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([e0, e1]) => { const base = pos.length / 3; sec.forEach(c => pos.push(...c[e0], ...c[e1]));
        for (let k = 0; k < M; k++) { const a = base + k * 2, b2 = a + 2; idx.push(a, b2, a + 1, a + 1, b2, b2 + 1); } });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      return add(g, geo, mat);
    };
    const mirror = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3, side: THREE.DoubleSide });
    const colR0 = P.Rc + P.rod + 0.0005, colR1 = colR0 + 0.0025;
    thickRing(colR0, colR1, z => colY(z), z => colY(z) - P.colH, mirror);   // outer about 287 mm across, as on the side photo
    const ledge = (r0, r1, yf, mat) => { const geo = new THREE.RingGeometry(r0, r1, 128, 1); geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, yf(p.getZ(i))); geo.computeVertexNormals(); return add(g, geo, mat); };
    const ledgeMat = new THREE.MeshPhysicalMaterial({ color: 0xdfe1e5, metalness: 1, roughness: 0.2, envMapIntensity: 1.1, side: THREE.DoubleSide });
    ledge(Rb - 0.001, colR1, z => colY(z) - P.colH, ledgeMat);                 // underside of the collar
    ledge(0, colR0, z => colY(z) - 0.004, ledgeMat);                           // floor inside the collar
    // inner cup (the shiny stone tray seen through the rods above the collar): open polished cylinder with a level rim
    P.cupR = 0.118; P.cupTop = 0.256;   // LEVEL rim (user: the inner part is not slanted); side photo: shows above the collar at the front, hidden by it at the back
    thickRing(P.cupR - 0.002, P.cupR, () => P.cupTop, z => colY(z) - 0.005, mirror, 160);
    const slantCurve = (r, yf, n = 160) => new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, k) => { const th = k / n * Math.PI * 2, z = r * Math.cos(th); return new THREE.Vector3(r * Math.sin(th), yf(z), z); }), true);
    // feet
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => add(g, new THREE.CylinderGeometry(0.013, 0.015, P.feet, 24), black, sx * 0.078, P.feet / 2, sz * 0.078));
    // bottom plate (viewed from below): radial brushing, vent slots, rating plate, cable socket, four feet
    const bot = canvasTex(1024, 1024, (c, w, h) => {
      const r = rng(5), cx = w / 2, cy = h / 2;
      c.fillStyle = '#bfc1c6'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) { const a = r() * 7, v = 140 + r() * 100 | 0; c.strokeStyle = `rgba(${v},${v},${v + 4},${0.15 + r() * 0.25})`; c.lineWidth = 0.6 + r(); c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 520, cy + Math.sin(a) * 520); c.stroke(); }
      // vent slots (left)
      c.fillStyle = '#18181a'; for (let i = 0; i < 5; i++) { const x = 330 + i * 26; c.fillRect(x, 560, 12, 120); } for (let i = 0; i < 5; i++) { const x = 330 + i * 26; c.fillRect(x, 700, 12, 80); }
      // rating plate (lower right) with two screws
      c.fillStyle = '#c9cbd0'; c.strokeStyle = '#70737a'; c.lineWidth = 3; c.fillRect(560, 600, 250, 210); c.strokeRect(560, 600, 250, 210);
      c.fillStyle = '#555'; [[575, 615], [795, 615], [575, 795], [795, 795]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); });
      c.fillStyle = '#8a8d94'; for (let i = 0; i < 6; i++) c.fillRect(590, 640 + i * 24, 190 - (i % 2) * 70, 6);
      // cable socket (black round) and a small screw
      c.fillStyle = '#0c0c0d'; c.beginPath(); c.arc(790, 880, 46, 0, 7); c.fill(); c.strokeStyle = '#6f7278'; c.lineWidth = 6; c.stroke();
      c.fillStyle = '#d8dadf'; c.beginPath(); c.arc(870, 760, 14, 0, 7); c.fill();
      // four feet marks
      c.fillStyle = '#16161a'; [[310, 330], [714, 330], [310, 714], [714, 714]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 34, 0, 7); c.fill(); c.strokeStyle = '#555'; c.lineWidth = 4; c.stroke(); });
      c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, 500, 0, 7); c.stroke();
    });
    const disc = add(g, new THREE.CircleGeometry(Rb - 0.002, 96), new THREE.MeshStandardMaterial({ map: bot, metalness: 0.7, roughness: 0.4 }), 0, P.feet - 0.0005, 0);
    disc.rotation.x = Math.PI / 2; disc.rotation.z = 0;   // faces down; texture 'up' is the back of the heater
    disc.scale.set(1, 1, 1);

    // ---- cage: straight rods from the collar to the top cut, the cage widening slightly upward (a shallow cone) ----
    const rodSeg = (a, b, r, mat) => { const d = b.clone().sub(a), len = d.length(); const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
      m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    // a rod at angle th: from the collar circle (Rc) to the top circle (R); point where it crosses a slanted plane y = y0 - s*z
    const rodEnds = th => { const s = Math.sin(th), c = Math.cos(th); return [new THREE.Vector3(P.Rc * s, colY(P.Rc * c) - 0.015, P.Rc * c), new THREE.Vector3(P.R * s, topY(P.R * c), P.R * c)]; };
    const cross = (th, y0) => { const [A, C] = rodEnds(th); const f = t => A.y + (C.y - A.y) * t - (y0 - P.s * (A.z + (C.z - A.z) * t)); const t = -f(0) / (f(1) - f(0)); return A.clone().lerp(C, t); };
    const capGeo = new THREE.SphereGeometry(P.rod, 14, 10), UP = new THREE.Vector3(0, 0.030, 0);   // rods stand 30 mm above the rim ring (side photo), rounded ends
    for (let i = 0; i < N; i++) {
      const th = i / N * Math.PI * 2, [A, C] = rodEnds(th);     // a rod on the front, back and side centre lines, as in the top view drawing
      rodSeg(A, C.clone().add(UP), P.rod, rodMat);
      const k = new THREE.Mesh(capGeo, rodMat); k.position.copy(C).add(UP); k.castShadow = true; g.add(k);
    }
    // rim ring and the two lower rings: flat steel bars lying flat in the slanted plane, like thin washers
    // (front photo: only ~3 mm thick; close-up from above: ~12 mm wide), rods through the middle of its width
    const bandGeo = (y0, bw = 0.012, bt = 0.003, M = 240) => {
      const pos = [], idx = [], sec = [], yp = z => y0 - P.s * z;
      for (let k = 0; k <= M; k++) { const th = k / M * Math.PI * 2, p = cross(th, y0), h = Math.hypot(p.x, p.z), ux = p.x / h, uz = p.z / h, ro = h + bw / 2, ri = h - bw / 2;   // rods pass through the middle of the ring's width
        const yo = yp(uz * ro), yi = yp(uz * ri);
        sec.push([[ux * ro, yo + bt / 2, uz * ro], [ux * ro, yo - bt / 2, uz * ro], [ux * ri, yi - bt / 2, uz * ri], [ux * ri, yi + bt / 2, uz * ri]]); }
      [[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([e0, e1]) => {        // outer edge, underside, inner edge, top face: own vertices so the corners stay crisp
        const base = pos.length / 3;
        sec.forEach(c => { pos.push(...c[e0], ...c[e1]); });
        for (let k = 0; k < M; k++) { const a = base + k * 2, b2 = a + 2; idx.push(a, b2, a + 1, a + 1, b2, b2 + 1); }
      });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
    };
    const bandMat = new THREE.MeshPhysicalMaterial({ color: 0xeef0f3, metalness: 1, roughness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.25, side: THREE.DoubleSide });
    [P.yTop, ...P.ringY].forEach(y0 => add(g, bandGeo(y0), bandMat));
    const coneR = (y, z) => { const yb = colY(z), yt = topY(z); return P.Rc + (P.R - P.Rc) * THREE.MathUtils.clamp((y - yb) / (yt - yb), 0, 1); };
    // SAWO name plate at the front (user): a curved steel plate standing on the middle ring, in front of the rods;
    // the letters are cut-out holes (you see the stones through them), not printed
    const plateTex = canvasTex(1024, 250, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f4f5f7'); gr.addColorStop(0.45, '#d9dbe0'); gr.addColorStop(0.55, '#e8e9ec'); gr.addColorStop(1, '#bfc2c7');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      const r = rng(17); for (let i = 0; i < 900; i++) { const v = 170 + r() * 80 | 0; c.fillStyle = `rgba(${v},${v},${v + 3},0.25)`; c.fillRect(0, r() * h, w, 0.6 + r()); }
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.font = 'bold 168px "Times New Roman", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; if ('letterSpacing' in c) c.letterSpacing = '10px'; c.fillText('SAWO', w / 2, h / 2 + 10);
    });
    { const pc = cross(0, P.ringY[0]), pr = Math.hypot(pc.x, pc.z) + P.rod + 0.0012, pth = 2 * (2 * Math.PI / N) + 2 * P.rod / pr, ph = pth * pr * 250 / 1024;   // spans two rod gaps: its ends sit on the rods either side (photo)
      const pg = new THREE.CylinderGeometry(pr, pr, ph, 32, 1, true, -pth / 2, pth);
      const plate = add(g, pg, new THREE.MeshStandardMaterial({ map: plateTex, alphaTest: 0.5, metalness: 0.55, roughness: 0.28, envMapIntensity: 1.0, side: THREE.DoubleSide }), 0, pc.y + 0.0015 + ph / 2, 0);   // bottom edge on top of the 3 mm ring
      plate.castShadow = false; }
    // SAWO Finland badge on the base front: the same badge image the other heater pages use (Tower Round NB), on a patch curved to the base
    const badge = new THREE.TextureLoader().load(BADGE); badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 8;
    const bw = 0.050, bh = bw * 255 / 400, bth = bw / Rb;
    const bgeo2 = new THREE.CylinderGeometry(Rb + 0.0006, Rb + 0.0006, bh, 24, 1, true, -bth / 2, bth);
    const lg = new THREE.Mesh(bgeo2, new THREE.MeshBasicMaterial({ map: badge, toneMapped: false }));
    lg.position.set(0, 0.070, 0); g.add(lg);
    // push button on the back of the base, on the centre line, low down (shows in the back and side views)
    const bk = new THREE.Group();
    add(bk, new THREE.CylinderGeometry(0.0125, 0.0125, 0.006, 32), steel, 0, 0.003, 0).rotation.x = 0;
    add(bk, new THREE.CylinderGeometry(0.0095, 0.0095, 0.009, 32), black, 0, 0.0065, 0);
    bk.rotation.x = -Math.PI / 2; bk.position.set(0, 0.095, -Rb); bk.rotation.y = 0; g.add(bk);
    bk.rotation.set(-Math.PI / 2, 0, 0); // axis along -z: lay the cylinder on its side
    bk.rotation.x = -Math.PI / 2; bk.position.set(0, 0.052, -Rb - 0.0005);

    // ---- inside (seen with the stones off), from the user's drawing: three hairpin elements on the sides of a triangle,
    // each with two loops on top and one at the bottom, three triangular brackets, a mounting plate at the back ----
    const tube = new THREE.MeshStandardMaterial({ color: 0xa7aab0, metalness: 0.9, roughness: 0.3 });
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xc9cbd0, metalness: 0.8, roughness: 0.35, side: THREE.DoubleSide });
    const e0 = P.yCol - 0.01, e1 = 0.885, ri = 0.042, legs = [-0.045, -0.015, 0.015, 0.045], bend = 0.015;
    const hair = () => {                       // one element in its own plane (x across, y up): leg up, arch, down, U-bend, up, arch, leg down
      const pts = [], line = (x, y0, y1) => { for (let k = 0; k <= 12; k++) pts.push(new THREE.Vector3(x, y0 + (y1 - y0) * k / 12, 0)); };
      const arc = (cx, cy, up) => { for (let k = 1; k < 12; k++) { const a = Math.PI + (up ? -1 : 1) * Math.PI * k / 12; pts.push(new THREE.Vector3(cx + bend * Math.cos(a), cy + bend * Math.sin(a), 0)); } };
      const yTopB = e1 - bend, yLowB = e0 + 0.04 + bend;
      line(legs[0], e0, yTopB); arc(-0.030, yTopB, true); line(legs[1], yTopB, yLowB); arc(0.0, yLowB, false);
      line(legs[2], yLowB, yTopB); arc(0.030, yTopB, true); line(legs[3], yTopB, e0);
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 600, 0.0042, 10, false);
    };
    const hg = hair();
    [Math.PI, Math.PI / 3, -Math.PI / 3].forEach(th => { const m = add(inner, hg, tube, ri * Math.sin(th), 0, ri * Math.cos(th)); m.rotation.y = th; });
    // triangular brackets (flat bars) around the elements at three heights
    const tri = new THREE.Shape(), to = 0.058, ti = 0.052;
    const triPts = r => [0, 1, 2].map(k => { const a = Math.PI + k * 2 * Math.PI / 3 + Math.PI / 3; return [r * 2 * Math.sin(a), r * 2 * Math.cos(a)]; });
    triPts(to).forEach(([x, z], k) => k ? tri.lineTo(x, -z) : tri.moveTo(x, -z));
    const hole = new THREE.Path(); triPts(ti).forEach(([x, z], k) => k ? hole.lineTo(x, -z) : hole.moveTo(x, -z)); tri.holes.push(hole);
    const triGeo = new THREE.ExtrudeGeometry(tri, { depth: 0.012, bevelEnabled: false }); triGeo.rotateX(-Math.PI / 2);
    [0.39, 0.57, 0.76].forEach(y => add(inner, triGeo, plateMat, 0, y, 0));
    // mounting plate at the back with rivets, standing up from the collar floor
    add(inner, new THREE.BoxGeometry(0.075, 0.66, 0.003), plateMat, 0, P.yCol + 0.33, -0.062);
    [0.39, 0.57, 0.76].forEach(y => [-1, 1].forEach(sx => add(inner, new THREE.BoxGeometry(0.006, 0.006, 0.004), black, sx * 0.026, y + 0.03, -0.059)));
    // the triangle has a side at the back and a point to the front, as in the top view drawing
    // ---- stones: dark, smooth, egg-shaped pebbles, packed in layers and heaped over the slanted top ----
    const speck = canvasTex(512, 256, (c, w, h) => {
      const r = rng(3); c.fillStyle = '#7d7e83'; c.fillRect(0, 0, w, h);
      [['#5c5d62', 5000], ['#96979c', 4500], ['#b4b5ba', 900], ['#44454a', 1400]].forEach(([col, n]) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * h, 0.5 + r() * 1.7, 0, 7); c.fill(); } });
    });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xaaacb2, map: speck, bumpMap: speck, bumpScale: 1.4, roughness: 0.68, envMapIntensity: 0.75 });   // same stone as the Tower Wall NB
    const shapes = [1, 2, 3, 4, 5, 6, 7].map(seed => {
      const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, 5), p = geo.attributes.position, v = new THREE.Vector3(), nor = geo.attributes.normal;
      const waves = [[1.6, 0.13], [2.7, 0.07], [4.5, 0.03]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a]);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(1 + waves.reduce((s, [w, ph, a]) => s + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z); }
      return roughStone(geo, seed);
    });
    const r = rng(23), lists = shapes.map(() => []), dummy = new THREE.Object3D();
    const rMax = (y, z) => y < P.cupTop + 0.008 && colY(z) < P.cupTop ? Math.min(coneR(y, z), P.cupR - 0.004) : coneR(y, z);   // below the level cup rim the stones sit inside the cup
    const place = (x, y, z, s) => {
      const sx = s * (1.0 + r() * 0.3), sy = s * (0.62 + r() * 0.22), sz = s * (0.78 + r() * 0.25);
      const ext = Math.max(sx, sz) * 1.0;
      // stones stay inside the rods, and 10 mm further in at the flat rings
      for (let it = 0; it < 3; it++) { const rad = Math.hypot(x, z), mx = rMax(y, z) - P.rod - 0.002 - ext - ([P.yTop, ...P.ringY].some(y0 => Math.abs(y - (y0 - P.s * z)) < sy + 0.004) ? 0.010 : 0); if (rad > mx) { const k = Math.max(mx, 0) / rad; x *= k; z *= k; } }
      if (y - sy < colY(z) - 0.004) return;
      const over = y - topY(z); if (over > 0.0) { const k = Math.max(0.15, 1 - over / 0.16); x *= k; z *= k; }
      dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz);
      dummy.rotation.set((r() - .5) * 1.6, Math.atan2(x, z) + (r() - .5) * 2.4, (r() - .5) * 1.6); dummy.updateMatrix();
      lists[Math.floor(r() * lists.length)].push(dummy.matrix.clone());
    };
    for (let layer = 0, y = P.yCol - P.sCol * R + 0.012; y < P.yTop + 0.12; layer++, y += 0.040) {
      [[0.78, 9], [0.46, 5], [0.0, 1]].forEach(([f, n], k) => {
        for (let i = 0; i < n; i++) {
          const th = (i + (layer % 2) * 0.5 + k * 0.3 + (r() - .5) * 0.45) / n * Math.PI * 2;
          const rr = f * R, x = rr * Math.sin(th), z = rr * Math.cos(th);
          const yy = y + (r() - .5) * 0.03;
          if (yy > topY(z) + 0.075 * (1 - Math.min(1, rr / R))) continue;      // stop at the slanted top, with a heap in the middle
          place(x, yy, z, 0.034 + r() * 0.011);
        }
      });
    }
    lists.forEach((list, i) => { const m = new THREE.InstancedMesh(shapes[i], roughStoneMaterial(stoneMat), Math.max(1, list.length)); list.forEach((mx, j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar(0.55 + r() * 0.8)); }); m.count = list.length; m.castShadow = m.receiveShadow = true; stones.add(m); });
    g.add(inner, stones); g.userData.stones = stones; g.userData.inner = inner;
    return g;
  }

  function setup() {
    // studio reflections painted as one smooth panorama (same as the preview page)
    const pano = canvasTex(1024, 512, (c, w, h) => {
  const around = c.createLinearGradient(0, 0, w, 0);
  [[0, '#c9ccd2'], [0.10, '#6a6d73'], [0.22, '#e3e5ea'], [0.34, '#bfc2c8'], [0.46, '#5c5f65'], [0.56, '#ffffff'], [0.62, '#ffffff'], [0.69, '#9a9da3'],
   [0.755, '#e3e5ea'], [0.82, '#ffffff'], [0.86, '#ffffff'], [0.93, '#6d7076'], [1, '#c9ccd2']].forEach(([o, col]) => around.addColorStop(o, col));
  c.fillStyle = around; c.fillRect(0, 0, w, h);
  const up = c.createLinearGradient(0, 0, 0, h);
  up.addColorStop(0, 'rgba(255,255,255,1)'); up.addColorStop(0.3, 'rgba(255,255,255,0)'); up.addColorStop(0.72, 'rgba(60,60,66,0)'); up.addColorStop(1, 'rgba(60,60,66,.75)');
  c.fillStyle = up; c.fillRect(0, 0, w, h);
});
    pano.mapping = THREE.EquirectangularReflectionMapping;
    env = new THREE.PMREMGenerator(renderer).fromEquirectangular(pano).texture;
  }

  return stoneStyle => {
    if (!env) setup();
    if (!cache.m) {
      const model = buildPhoenix();
      model.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMap = env; });
      cache.m = new THREE.Group(); cache.m.name = 'phoenixNS'; cache.m.add(model);
    }
    return cache.m.clone(true);
  };
})();
