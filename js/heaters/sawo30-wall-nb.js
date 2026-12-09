/* js/modules/heater-sawo30-wall-nb.js
 * MODULE: SAWO30 Wall NB - the wall version of the SAWO30 NB tower: a half-round (semicircle) tower whose flat back stands against
 * the wall, same basket-weave slot casing (two halves of 7 rows, 11 mm bars, 7 tiles of ~77 mm across the half circle) and the same
 * built-in control (two knobs + badge) as the Round NB. Two finishes: 'steel' and 'black'.
 * Shape read from the user's photo + line drawing: a half cylinder of the Round NB diameter (345 mm for the big one, 245 mm small
 * - sawo30NBDiameter() of heater-sawo30-round-nb.js), a flat back plate a little higher than the stone rim, height 1305 mm.
 * SIZES ARE UNCONFIRMED (TODO ask the user / sawo.com): diameter and height are taken from the Round NB family; the drawing
 * only gives 100 mm side distance, Max. 500 / Max. 900 and 20 mm.
 * Local frame: origin = the middle of the back plate on the wall surface, +Z points out into the room (badge side),
 * the wall runs along X. Group stands on y = 0; stones = child named 'stones'.
 * buildSawo30WallNBHeater(stoneStyle, kw, finish). Needs the globals THREE, renderer, roughStone, roughStoneMaterial
 * (js/core/stone-rough.js) and sawo30NBDiameter (js/modules/heater-sawo30-round-nb.js, loaded before). Built once per variant, then cloned.
 * Preview page: concepts/sawo30-wall-nb-render.html (uses this file).
 * Plain script (not an ES module): shares globals with the other js/ files.
 */
'use strict';


const buildSawo30WallNBHeater = (() => {
  const BADGE = 'assets/heaters/shared/badge.png';
  const WORD = 'assets/heaters/shared/word.png';
  const cache = {};
  let env = null, shared = null;

  // Heights in metres, measured on the photo
  const H = 1.305, BAR = 0.011, HOLE = 0.063;
  const DRUM = [0.010, 0.194], CASE = [0.192, H];
  const BANDS = { bottom: [0.192, 0.238], middle: [0.738, 0.784], top: [1.280, H] };
  const HALVES = [                                        // top edge of each row of slots, and which way every 2nd row shifts
    { tops: [0, 1, 2, 3, 4, 5, 6].map(i => 1.280 - 0.0739 * i), clip: [BANDS.middle[1], BANDS.top[0]], shift: -0.75 },
    { tops: [0, 1, 2, 3, 4, 5, 6].map(i => 0.751 - 0.0750 * i), clip: [BANDS.bottom[1], BANDS.middle[0]], shift: 0.75 },
  ];
  const LIP_OFF = 0.020;                                      // top guard: how far in front of the wall plate it stands
  const ARC = Math.PI / 2, KNOB_A = 27 * Math.PI / 180;      // half circle = +-90 degrees about +Z

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
  function imageTex(url) { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

  // ---- Casing sheet as real steel: curved plates (angle x height) with thickness, merged into one geometry
  function plateBuilder(R, T) {
    const pos = [], nor = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3();
    const tri = (p, q, s, np, nq, ns) => {
      a.subVectors(q, p); b.subVectors(s, p); n.crossVectors(a, b);
      if (n.dot(np) < 0) { [q, s] = [s, q]; [nq, ns] = [ns, nq]; }
      [[p, np], [q, nq], [s, ns]].forEach(([v, m]) => { pos.push(v.x, v.y, v.z); nor.push(m.x, m.y, m.z); });
    };
    const quad = (p, np) => { tri(p[0], p[1], p[2], np[0], np[1], np[2]); tri(p[0], p[2], p[3], np[0], np[2], np[3]); };
    const at = (th, r, y) => new THREE.Vector3(r * Math.sin(th), y, r * Math.cos(th));
    const rad = (th, s) => new THREE.Vector3(s * Math.sin(th), 0, s * Math.cos(th));
    const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0);
    return {
      add(th0, th1, y0, y1) {
        th0 = Math.max(th0, -ARC); th1 = Math.min(th1, ARC);
        if (y1 - y0 < 1e-4 || th1 - th0 < 1e-5) return;
        const n0 = Math.max(1, Math.ceil((th1 - th0) / 0.05)), Ri = R - T;
        for (let i = 0; i < n0; i++) {
          const u = th0 + (th1 - th0) * i / n0, v = th0 + (th1 - th0) * (i + 1) / n0;
          quad([at(u, R, y0), at(v, R, y0), at(v, R, y1), at(u, R, y1)], [rad(u, 1), rad(v, 1), rad(v, 1), rad(u, 1)]);
          quad([at(u, Ri, y0), at(v, Ri, y0), at(v, Ri, y1), at(u, Ri, y1)], [rad(u, -1), rad(v, -1), rad(v, -1), rad(u, -1)]);
          quad([at(u, Ri, y1), at(v, Ri, y1), at(v, R, y1), at(u, R, y1)], [up, up, up, up]);
          quad([at(u, Ri, y0), at(v, Ri, y0), at(v, R, y0), at(u, R, y0)], [down, down, down, down]);
        }
        [[th0, -1], [th1, 1]].forEach(([th, s]) => {
          const m = new THREE.Vector3(s * Math.cos(th), 0, -s * Math.sin(th));
          quad([at(th, Ri, y0), at(th, R, y0), at(th, R, y1), at(th, Ri, y1)], [m, m, m, m]);
        });
      },
      geometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
        return g;
      },
    };
  }

  function casing(R) {
    const tiles = 7, step = 2 * ARC / tiles, half = BAR / 2 / R;      // 7 tiles across the half circle (about 77 mm each)
    const P = plateBuilder(R, 0.0022), full = (y0, y1) => P.add(-ARC, ARC, y0, y1);
    Object.values(BANDS).forEach(([y0, y1]) => full(y0, y1));
    const edge = 2.2 * BAR / R;                                           // solid frame strip where the back plate meets the arc
    P.add(-ARC, -ARC + edge, BANDS.bottom[1], BANDS.top[0]); P.add(ARC - edge, ARC, BANDS.bottom[1], BANDS.top[0]);
    HALVES.forEach(({ tops, clip, shift }) => {
      const lo = y => Math.max(y, clip[0]), hi = y => Math.min(y, clip[1]);
      tops.forEach((T, row) => {
        const y0 = lo(T - HOLE), y1 = hi(T), off = (row % 2 ? shift : 0) * step;
        if (row < tops.length - 1) full(lo(tops[row + 1]), y0);          // ring bar under this row
        for (let k = -2; k <= tiles + 2; k++) {
          const c = -ARC + step / 2 + (k - 1) * step + off;               // centre of tile k (k = 1 is the first tile)
          P.add(c + step / 2 - half, c + step / 2 + half, y0, y1);       // upright bar between two tiles
          if (((k % 2) + 2) % 2) P.add(c - half, c + half, y0, y1);       // upright pair of slots
          else {                                                          // lying pair of slots
            const mid = T - HOLE / 2;
            P.add(c - step / 2 + half, c + step / 2 - half, lo(mid - BAR / 2), hi(mid + BAR / 2));
            // tile 4 of the top row: the plate with the SAWO name is built apart in buildTower (the letters are cut through it)
          }
        }
      });
    });
    return P.geometry();
  }

  // ---- the flat back plate against the wall: full width, a little higher than the stone rim, slanted cover on top (as in the photo)
  function wallPlates(g, R, mat) {
    const T = 0.0022, dark = new THREE.MeshStandardMaterial({ color: 0x232326, roughness: 0.8, metalness: 0.2 });
    const y0 = BANDS.bottom[0], top = H + 0.048;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2 * R, H - y0, T), [mat, mat, mat, mat, dark, mat]);   // inside the casing: face to the room (+Z) is the dark inside
    back.position.set(0, (y0 + H) / 2, T / 2); back.castShadow = back.receiveShadow = true; g.add(back);
    // the guard stands a little in front of the wall plate (LIP_OFF), rising from inside the casing; its width fits the rim there
    const yIn = H - 0.040, wIn = 2 * Math.sqrt(R * R - (LIP_OFF + T) * (LIP_OFF + T)) - 0.004;
    const up = new THREE.Mesh(new THREE.BoxGeometry(wIn, top - yIn, T), mat);                                 // plain steel on both faces
    up.position.set(0, (yIn + top) / 2, LIP_OFF + T / 2); up.castShadow = up.receiveShadow = true; g.add(up);
    // rolled top edge (as on the drawing): the plate goes straight up, then bends forward into a short lip
    // then a flat lip runs on slanted up and forward over the stones (about 45 degrees)
    const rc = 0.013, a0 = Math.PI, a1 = Math.PI * 3 / 4, L = 0.042, sh = new THREE.Shape();
    const pt = (a, r) => [LIP_OFF + rc + r * Math.cos(a), top + r * Math.sin(a)], dir = [Math.sin(a1), -Math.cos(a1)];   // tangent at the arc end
    sh.moveTo(...pt(a0, rc));
    for (let i = 1; i <= 24; i++) sh.lineTo(...pt(a0 + (a1 - a0) * i / 24, rc));
    { const [z, y] = pt(a1, rc); sh.lineTo(z + L * dir[0], y + L * dir[1]); }
    { const [z, y] = pt(a1, rc - T); sh.lineTo(z + L * dir[0], y + L * dir[1]); }
    for (let i = 24; i >= 0; i--) sh.lineTo(...pt(a0 + (a1 - a0) * i / 24, rc - T));
    const curl = new THREE.ExtrudeGeometry(sh, { depth: wIn, bevelEnabled: false, curveSegments: 1 });
    curl.rotateY(-Math.PI / 2); curl.translate(wIn / 2, 0, 0);               // profile in (z, y), extruded along the wall (X)
    const lip = new THREE.Mesh(curl, mat); lip.castShadow = lip.receiveShadow = true; g.add(lip);
  }

  // ---- quarter-circle solid (base drum, dark core): radius r, from y0 to y1, apex = the room corner
  function sectorSolid(r, y0, y1, arcFrac = 1) {
    const sh = new THREE.Shape(), a = ARC * arcFrac;
    sh.moveTo(0, 0); sh.lineTo(r * Math.sin(-a), -r * Math.cos(-a));
    for (let i = 1; i <= 48; i++) { const th = -a + 2 * a * i / 48; sh.lineTo(r * Math.sin(th), -r * Math.cos(th)); }
    sh.lineTo(0, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, y0, 0);
    return geo;
  }

  // ---- Knob with its dial plate. red = thermostat / power knob with the red dots, otherwise the numbered timer
  function knob(red, M) {
    const d = new THREE.Group();
    const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; d.add(m); return m; };
    const face = canvasTex(256, 256, c => {
      c.fillStyle = '#141416'; c.beginPath(); c.arc(128, 128, 127, 0, 7); c.fill();
      c.strokeStyle = '#3a3b40'; c.lineWidth = 4; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.stroke();
      if (red) {
        c.fillStyle = '#d23b36';
        for (let i = 0; i < 7; i++) { const a = 0.15 + i * 0.38; c.beginPath(); c.arc(128 + 94 * Math.cos(a), 128 + 94 * Math.sin(a), 17 - i * 1.4, 0, 7); c.fill(); }
        c.fillStyle = '#d9dadd'; [[-2.75, 5], [-0.35, 5]].forEach(([a, r]) => { c.beginPath(); c.arc(128 + 98 * Math.cos(a), 128 + 98 * Math.sin(a), r, 0, 7); c.fill(); });
      } else {
        c.fillStyle = '#9b9da3'; c.font = 'bold 24px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
        ['0', '1', '2', '3', '4', '2', '4', '6', '8'].forEach((s, i) => { const a = -1.9 + i * 0.52; c.fillText(s, 128 + 96 * Math.cos(a), 128 + 96 * Math.sin(a)); });
      }
    });
    const lie = m => { m.rotation.x = Math.PI / 2; return m; };
    lie(add(new THREE.CylinderGeometry(0.032, 0.033, 0.010, 48), M.knob, 0, 0, 0.004));
    add(new THREE.TorusGeometry(0.0315, 0.0018, 8, 48), M.knob, 0, 0, 0.009);
    add(new THREE.CircleGeometry(0.0305, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 }), 0, 0, 0.0092);
    lie(add(new THREE.CylinderGeometry(0.017, 0.019, 0.014, 40), M.knob, 0, 0, 0.016));
    const grip = add(new THREE.CapsuleGeometry(0.0055, 0.027, 4, 12), M.knob, 0, 0, 0.025);
    grip.rotation.z = red ? 1.05 : -0.9;
    return d;
  }

  function buildTower(R, black, split) {
    const g = new THREE.Group(), stones = new THREE.Group(), inner = new THREE.Group();
    stones.name = 'stones';
    const M = black ? {
      case: new THREE.MeshStandardMaterial({ color: 0x1a1a1c, metalness: 0.35, roughness: 0.46, envMapIntensity: 0.75 }),
      drum: new THREE.MeshPhysicalMaterial({ color: 0x101012, metalness: 0.3, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.95 }),
    } : {
      case: new THREE.MeshStandardMaterial({ color: 0xeeece9, metalness: 1, roughness: 0.3, envMapIntensity: 1.3 }),
      drum: new THREE.MeshStandardMaterial({ color: 0xe6e4e1, metalness: 1, roughness: 0.27, envMapIntensity: 1.28 }),
    };
    M.knob = new THREE.MeshStandardMaterial({ color: 0x161618, metalness: 0.55, roughness: 0.24 });
    M.screw = new THREE.MeshStandardMaterial({ color: black ? 0x2c2c30 : 0x9b9ea4, metalness: 0.9, roughness: 0.35 });
    const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const bead = (r, tube, y, mat = M.case) => {
      const geo = new THREE.TorusGeometry(r, tube, 10, 60, 2 * ARC); geo.rotateZ(Math.PI / 2 - ARC); geo.rotateX(Math.PI / 2);
      add(g, geo, mat, 0, y, 0);
    };

    // ---- casing in two halves, with the rolled edges
    add(g, casing(R), M.case);
    bead(R - 0.0011, 0.0017, H - 0.0017);
    { const lip = new THREE.RingGeometry(R - 0.013, R - 0.0005, 48, 1, 0, Math.PI); lip.rotateX(Math.PI / 2);   // flat rolled-in lip, seen from above
      add(g, lip, new THREE.MeshStandardMaterial({ color: M.case.color, metalness: M.case.metalness, roughness: M.case.roughness, envMapIntensity: M.case.envMapIntensity, side: THREE.DoubleSide }), 0, H - 0.0022, 0); }                     // top lip (stays inside the 1305 mm)
    bead(R - 0.0005, 0.0032, 0.7665); bead(R - 0.0005, 0.0028, 0.7555);     // joint of the removable upper half
    bead(R - 0.0012, 0.0012, 0.761, M.knob);
    bead(R - 0.0006, 0.0030, 0.1925);

    // ---- base drum, trims, screws, feet
    const Rd = R - 0.0045;
    add(g, sectorSolid(Rd, DRUM[0], DRUM[1]), M.drum);
    wallPlates(g, R, M.case);
    bead(Rd, 0.0022, 0.192); bead(Rd, 0.0007, 0.176, M.screw); bead(Rd - 0.0012, 0.0018, DRUM[0] + 0.001, M.drum);
    [-0.9, 0, 0.9].forEach(th => [0.050, 0.165].forEach(y => add(g, new THREE.SphereGeometry(0.0026, 10, 8), M.screw, Math.sin(th) * Rd, y, Math.cos(th) * Rd)));
    [[-1.0, R - 0.035], [1.0, R - 0.035], [0, R - 0.035]].forEach(([th, rr]) => {
      add(g, new THREE.CylinderGeometry(0.013, 0.015, DRUM[0], 24), M.knob, Math.sin(th) * rr, DRUM[0] / 2, Math.cos(th) * rr);
    });

    // ---- two knobs with a pilot lamp under each
    const lamp = new THREE.MeshStandardMaterial({ color: black ? 0x3a1a08 : 0xfff2dc, emissive: black ? 0xff7a22 : 0xffd9a8, emissiveIntensity: black ? 1.0 : 0.8, roughness: 0.3 });
    [-KNOB_A, KNOB_A].forEach((th, i) => {
      const k = knob(i === 0, M);
      k.position.set(Math.sin(th) * Rd, 0.100, Math.cos(th) * Rd); k.rotation.y = th; g.add(k);
      add(g, new THREE.SphereGeometry(0.0052, 16, 12), lamp, Math.sin(th) * Rd, 0.052, Math.cos(th) * Rd);
    });

    // ---- logo sticker on the drum, from SAWO_logo.png
    const curved = (w, h, y, r, mat, c = 0) => { const a = w / r; add(g, new THREE.CylinderGeometry(r, r, h, 32, 1, true, c - a / 2, a), mat, 0, y, 0).castShadow = false; };
    curved(0.058, 0.0375, 0.104, Rd + 0.0006, M.screw);
    curved(0.055, 0.0344, 0.104, Rd + 0.0012, new THREE.MeshBasicMaterial({ map: shared.badge, color: black ? 0xdddddd : 0xf2f2f2, toneMapped: false }));
    // SAWO name on the top band: the letters are holes cut through the plate tile in the middle (tile 4 of 7), the stones show through
    { const step = 2 * ARC / 7, half = BAR / 2 / R, a = step - 2 * half;
      const y0 = HALVES[0].tops[0] - HOLE / 2 + BAR / 2, y1 = Math.min(HALVES[0].tops[0], BANDS.top[0]), w = a * R;
      const holed = new THREE.MeshStandardMaterial({ color: M.case.color, metalness: M.case.metalness, roughness: M.case.roughness, envMapIntensity: M.case.envMapIntensity,
        alphaMap: wordMask(w, y1 - y0, 0.064, 0.0213, (y0 + y1) / 2 - 1.2668), alphaTest: 0.5, side: THREE.DoubleSide });
      [R, R - 0.0022].forEach(rr => add(g, new THREE.CylinderGeometry(rr, rr, y1 - y0, 24, 1, true, -a / 2, a), holed, 0, (y0 + y1) / 2, 0)); }

    // ---- inside: heating elements and the stone spacer (seen with the stones off, as on the drawing)
    const tube = new THREE.MeshStandardMaterial({ color: 0xa9acb2, metalness: 0.9, roughness: 0.35 });
    for (let i = 0; i < 3; i++) {
      const th = (i - 1) * 0.85, rr = R * 0.56, dth = 0.20;
      const p = (t, y) => new THREE.Vector3(Math.sin(t) * rr, y, Math.cos(t) * rr);
      const u = new THREE.CatmullRomCurve3([p(th - dth, DRUM[1]), p(th - dth, 1.14), p(th - dth * 0.6, 1.175), p(th, 1.185), p(th + dth * 0.6, 1.175), p(th + dth, 1.14), p(th + dth, DRUM[1])], false, 'catmullrom', 0.1);
      add(inner, new THREE.TubeGeometry(u, 90, 0.0058, 8, false), tube);
    }

    // ---- stones: grey pebbles packed in layers, heaped above the top rim
    const shapes = [1, 2, 3, 4, 5, 6].map(seed => {
      const r = rng(seed * 91), geo = new THREE.IcosahedronGeometry(1, 5), p = geo.attributes.position, v = new THREE.Vector3(), nor = geo.attributes.normal;
      const waves = [[1.6, 0.14], [2.7, 0.08], [4.5, 0.035]].map(([f, a]) => [new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(f), r() * 7, a]);
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize(); nor.setXYZ(i, v.x, v.y, v.z);
        v.multiplyScalar(1 + waves.reduce((s, [w, ph, a]) => s + a * Math.sin(v.dot(w) + ph), 0)); p.setXYZ(i, v.x, v.y, v.z);
      }
      for (let k = 0; split && k < 7; k++) {                     // split stones: a few flat broken faces
        const n = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(), d = 0.6 + r() * 0.25;
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const o = v.dot(n) - d; if (o > 0) { v.addScaledVector(n, -o * 0.9); p.setXYZ(i, v.x, v.y, v.z); } }
      }
      return roughStone(geo, seed);
    });
    const r = rng(41), lists = shapes.map(() => []), dummy = new THREE.Object3D();
    const place = (x, y, z, s) => {
      const sx = s * (1.05 + r() * 0.35), sy = s * (0.62 + r() * 0.22), sz = s * (0.78 + r() * 0.22);
      const max = R - 0.005 - Math.max(sx, sz) * 1.06, d = Math.hypot(x, z);   // nothing pokes through the casing
      if (y < H + 0.020 && d > max) { x *= max / d; z *= max / d; }
      if (y < H + 0.020) z = Math.max(z, Math.max(sx, sz) * 0.95 + 0.004 + (y > H - 0.075 ? LIP_OFF : 0));   // and nothing pokes through the back plate / the guard
      dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz);
      dummy.rotation.set((r() - .5) * 1.6, Math.atan2(x, z) + Math.PI / 2 + (r() - .5) * 2.6, (r() - .5) * 1.6); dummy.updateMatrix();
      const deep = y < H - 0.02 ? Math.min(1, Math.max(0, (R - Math.hypot(x, z) - 0.032) / 0.05)) : 0;
      lists[Math.floor(r() * lists.length)].push([dummy.matrix.clone(), 1 - 0.6 * deep]);
    };
    const ringOf = (rad, y, size, jy, turn) => {                 // stones along an arc of the wedge, kept clear of the two wall plates
      const lim = rad > size * 0.9 ? ARC - Math.asin(Math.min(1, size * 0.9 / rad)) : 0;
      if (lim <= 0.01) return;
      const n = Math.max(1, Math.round(rad * 2 * lim / (size * 2.0)));
      for (let i = 0; i < n; i++) {
        const u = Math.min(0.98, Math.max(0.02, (i + 0.5 + (turn % 1 - 0.5) * 0.5 + (r() - .5) * 0.35) / n)), th = -lim + 2 * lim * u;
        place(rad * Math.sin(th), y + (r() - .5) * jy, rad * Math.cos(th), size * (0.85 + r() * 0.3));
      }
    };
    for (let layer = 0, y = DRUM[1] + 0.03; y < H - 0.05; layer++, y += 0.0305) {
      for (let rad = R - 0.034, k = 0; rad > 0.05 && k < 5; rad -= 0.040, k++) ringOf(rad, y, 0.0232, 0.034, (layer % 2) * 0.5 + k * 0.3);
    }
    // top heap
    // wall model: the slanted cover sits right above the rim, so the stones stay level with the rim (no heap poking through)
    [[H - 0.034, 1.0]].forEach(([y, f], layer) => {
      for (let rad = (R - 0.034) * f; rad > 0.05; rad -= 0.040) ringOf(rad, y, 0.0215, 0.012, layer * 0.5);
    });
    lists.forEach((list, i) => {
      const m = new THREE.InstancedMesh(shapes[i], roughStoneMaterial(shared.stone), list.length);
      list.forEach(([mx, shade], j) => { m.setMatrixAt(j, mx); m.setColorAt(j, new THREE.Color().setScalar((0.70 + r() * 0.60) * shade)); });
      m.castShadow = m.receiveShadow = true; stones.add(m);
    });
    // dark core, so nothing shows right through the tower
    add(stones, sectorSolid(R - 0.04, DRUM[1], H - 0.04, 0.985), new THREE.MeshStandardMaterial({ color: 0x1c1c1e, roughness: 1 }));

    g.add(inner, stones);
    return g;
  }

  // ---- mask for the plate with the SAWO name: white = steel, black = the cut-out letters (alphaMap reads the green channel)
  // plate w x h metres, word ww x wh metres, word centre dy below the plate centre
  function wordMask(w, h, ww, wh, dy) {
    const px = 2048, c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
    const ctx = c.getContext('2d'), t = new THREE.CanvasTexture(c);
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    const img = new Image();
    img.onload = () => {
      const k = px / w, iw = ww * k, ih = wh * k, x0 = (c.width - iw) / 2, y0 = (c.height - ih) / 2 + dy * k;
      const tmp = document.createElement('canvas'); tmp.width = c.width; tmp.height = c.height;
      const tc = tmp.getContext('2d'); tc.drawImage(img, x0, y0, iw, ih);
      const src = tc.getImageData(0, 0, c.width, c.height), out = ctx.getImageData(0, 0, c.width, c.height);
      for (let i = 0; i < src.data.length; i += 4) { const v = 255 - src.data[i + 3]; out.data[i] = out.data[i + 1] = out.data[i + 2] = v; }
      ctx.putImageData(out, 0, 0); t.needsUpdate = true;
    };
    img.src = WORD;
    t.anisotropy = 8;
    return t;
  }

  function setup() {
    // Studio reflections as one smooth panorama (same idea as the Tower Wall NB): soft bright and dark upright bands
    const pano = canvasTex(1024, 512, (c, w, h) => {
      const around = c.createLinearGradient(0, 0, w, 0);       // u = 0.75 is straight in front of the heater
      [[0, '#c4c7cc'], [0.10, '#66696f'], [0.22, '#d5d8dd'], [0.34, '#b9bcc2'], [0.46, '#56595f'], [0.56, '#f4f5f7'], [0.63, '#ffffff'], [0.70, '#85888e'],
       [0.755, '#c9ccd1'], [0.81, '#ffffff'], [0.86, '#e8eaed'], [0.93, '#63666c'], [1, '#c4c7cc']].forEach(([o, col]) => around.addColorStop(o, col));
      c.fillStyle = around; c.fillRect(0, 0, w, h);
      const up = c.createLinearGradient(0, 0, 0, h);
      up.addColorStop(0, 'rgba(255,255,255,1)'); up.addColorStop(0.3, 'rgba(255,255,255,0)'); up.addColorStop(0.72, 'rgba(60,60,66,0)'); up.addColorStop(1, 'rgba(60,60,66,.75)');
      c.fillStyle = up; c.fillRect(0, 0, w, h);
    });
    pano.mapping = THREE.EquirectangularReflectionMapping;
    env = new THREE.PMREMGenerator(renderer).fromEquirectangular(pano).texture;

    const speck = canvasTex(512, 256, (c, w, h) => {
      const r = rng(3); c.fillStyle = '#77787c'; c.fillRect(0, 0, w, h);
      [['#5a5b5f', 5000], ['#929398', 4500], ['#c2c3c8', 900], ['#404145', 1500]].forEach(([col, n]) => { c.fillStyle = col; for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * w, r() * h, 0.5 + r() * 1.7, 0, 7); c.fill(); } });
    });
    shared = {
      badge: imageTex(BADGE), word: imageTex(WORD),
      stone: new THREE.MeshStandardMaterial({ color: 0xbab8b7, map: speck, bumpMap: speck, bumpScale: 2.4, roughness: 0.66, envMapIntensity: 0.42 }),
    };
  }

  return (stoneStyle, kw, finish) => {
    if (!env) setup();
    const R = sawo30NBDiameter(kw === undefined ? 9 : kw) / 2, black = finish === 'black', split = stoneStyle === 'split';
    const key = [R, black, split].join('|');
    if (!cache[key]) {
      cache[key] = buildTower(R, black, split);
      cache[key].traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) o.material.envMap = env; });
    }
    return cache[key].clone(true);
  };
})();
