/* js/modules/scenery-data.js
 * MODULE 05 (1/3): SCENERIES settings, sky / ground / terrain / scatter helpers.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 5c. MODULE 05 — 3D SCENERIES (procedural, rendered in Three.js)
//     Each scenery is a real 3D environment around the cabin: sky dome,
//     ground, terrain and trees. Built once on first use, then shown/hidden.
// =========================================================================
const SCN_STUDIO = {
  bg: scene.background ? scene.background.clone() : new THREE.Color('#e8e5df'),
  fog: scene.fog,
  hemiSky: hemiLight.color.clone(), hemiGround: hemiLight.groundColor.clone(), hemiI: hemiLight.intensity,
  sun: dirLight.color.clone(), sunI: dirLight.intensity
};

const SCENERIES = {
  green: {
    name: 'Green Forest', blurb: 'Leafy trees, birches & a stone path',
    swatch: 'linear-gradient(#5b8fd0 0%,#dbe9f2 35%,#2f6b2a 45%,#4a8a34 58%,#3d6b2c 70%,#4f7d32 100%)',
    skyTop: 0x5b8fd0, skyHorizon: 0xdbe9f2, fog: 0xcfe0e6, fogNear: 25, fogFar: 140,
    hemiSky: 0xd8ecff, hemiGround: 0x3e5a2a, hemiI: 1.0, sun: 0xfff4e0, sunI: 2.3,
    pal: {
      seed: 31,
      ground: 0x4f7d32, speckles: [[0x5f8c39, 500, 2], [0x46702c, 500, 2], [0x7a9a3c, 220, 2], [0xf2f2e0, 60, 1]],
      hills: [0x2f5a26, 0x3d6b2c, 0x26482a, 0x4a7a32, 0x355f2a, 0x2a5230],
      maple: [0x2f6b2a, 0x3f7d30, 0x285a24, 0x4a8a34, 0x356f2c],
      birch: [0x6a9a3a, 0x7fae44, 0x5c8c32, 0x88b04a],
      shrubs: [0x3d6b2c, 0x4f7d32, 0x2f5a26, 0x5e8a38]
    }
  },
  autumn: {
    name: 'Autumn Forest', blurb: 'Maples, birches & a stone path',
    swatch: 'linear-gradient(#86a9d2 0%,#f4dcae 35%,#c4471f 45%,#e8b33a 58%,#7a6a32 70%,#6b7a35 100%)',
    skyTop: 0x86a9d2, skyHorizon: 0xf4dcae, fog: 0xead2a6, fogNear: 22, fogFar: 125,
    hemiSky: 0xffe8c4, hemiGround: 0x5a4a2a, hemiI: 1.0, sun: 0xffd9a0, sunI: 2.1,
    pal: {
      seed: 19,
      ground: 0x66753a, speckles: [[0xd9822b, 260, 2], [0xc4471f, 180, 2], [0xe8b33a, 260, 2], [0x8a6a33, 260, 2]],
      hills: [0xb5651d, 0xc98a2e, 0x8c4a1e, 0x6f6a2e, 0xa8792a, 0x5e5a2c],
      maple: [0xd9822b, 0xc4471f, 0xb5651d, 0x9c3b1a, 0xe0962f],
      birch: [0xe8b33a, 0xf0c75e, 0xd9a32a, 0xc9b03a],
      shrubs: [0x6f6a2e, 0x8a7a34, 0x9c6b2a, 0x5e6a2c]
    }
  }
};

const scnGroups = {};   // key -> THREE.Group (built lazily)

function scnRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function scnCanvasTex(w, h, draw, repeat = null) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
  }
  return t;
}

const hex = c => '#' + new THREE.Color(c).getHexString();

function scnSkyDome(top, horizon) {
  const tex = scnCanvasTex(4, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, hex(top));
    g.addColorStop(0.47, hex(horizon));
    g.addColorStop(1, hex(horizon));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return new THREE.Mesh(
    new THREE.SphereGeometry(130, 40, 20),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })
  );
}

function scnGround(cfg, base, speckles, seed) {
  const rng = scnRng(seed);
  const tex = scnCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = hex(base);
    ctx.fillRect(0, 0, w, h);
    const b = new THREE.Color(base);
    for (let i = 0; i < 9000; i++) {
      const k = 0.88 + rng() * 0.24;
      ctx.fillStyle = `rgb(${Math.min(255, b.r * 255 * k)},${Math.min(255, b.g * 255 * k)},${Math.min(255, b.b * 255 * k)})`;
      ctx.fillRect(rng() * w, rng() * h, 1 + rng() * 2, 2 + rng() * 5);
    }
    speckles.forEach(([color, count, size]) => {
      ctx.fillStyle = hex(color);
      for (let i = 0; i < count; i++) {
        ctx.beginPath();
        ctx.ellipse(rng() * w, rng() * h, size * (0.6 + rng()), size * (0.35 + rng() * 0.5), rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }, 64);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(128, 96),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.003;
  ground.receiveShadow = true;
  return ground;
}

// Ring of terrain around the scene (mountains or rolling hills), coloured by height.
function scnTerrainRing(seed, o) {
  const rng = scnRng(seed);
  const segA = 240, segR = 16;
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  const ph = [rng() * 6, rng() * 6, rng() * 6, rng() * 6];
  for (let i = 0; i <= segA; i++) {
    const th = (i / segA) * Math.PI * 2;
    const n = 0.5 * Math.sin(th * 3 + ph[0]) + 0.28 * Math.sin(th * 7 + ph[1]) + 0.15 * Math.sin(th * 13 + ph[2]) + 0.07 * Math.sin(th * 31 + ph[3]);
    const ridge = Math.max(0, 0.5 + 0.6 * n);
    for (let j = 0; j <= segR; j++) {
      const t = j / segR;
      const r = o.rIn + (o.rOut - o.rIn) * t;
      const rise = Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5);
      let h = (o.base + o.peak * ridge) * rise;
      if (j > 0 && j < segR) h += (rng() - 0.5) * o.rough * rise;
      h = Math.max(0, h);
      pos.push(Math.sin(th) * r, h - 0.05, Math.cos(th) * r);
      o.colorAt(c, h, rng);
      col.push(c.r, c.g, c.b);
    }
  }
  const row = segR + 1;
  for (let i = 0; i < segA; i++) {
    for (let j = 0; j < segR; j++) {
      const a = i * row + j, b = (i + 1) * row + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, side: THREE.DoubleSide }));
}

// Scatter points on a ring, skipping a test region.
function scnScatter(rng, count, rMin, rMax, skip = () => false) {
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard++ < count * 30) {
    const th = rng() * Math.PI * 2;
    const r = rMin + Math.sqrt(rng()) * (rMax - rMin);
    const x = Math.sin(th) * r, z = Math.cos(th) * r;
    if (!skip(x, z)) pts.push([x, z]);
  }
  return pts;
}

function scnInstanced(geo, mat, items, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  const d = new THREE.Object3D();
  const c = new THREE.Color();
  items.forEach((it, i) => {
    d.position.set(it.x, it.y, it.z);
    d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    d.scale.set(it.sx, it.sy, it.sz);
    d.updateMatrix();
    m.setMatrixAt(i, d.matrix);
    if (it.color !== undefined) m.setColorAt(i, c.set(it.color));
  });
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
