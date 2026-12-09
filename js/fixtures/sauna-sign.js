/* js/fixtures/sauna-sign.js
 * The oval "SAUNA" sign above the door (149 x 79 x 8 mm, SAWO price list 950-H). Always on the cabin, so it lives in the core and not
 * in the accessories files. Faces +Z. buildSaunaSign() returns a THREE.Group.
 */
'use strict';

let saunaSignTex = null;
function saunaSignTexture() {
  if (saunaSignTex) return saunaSignTex;
  const w = 596, h = 316, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#e3bd8a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) {                                           // soft wood grain
    const y = (i * 97) % h;
    g.strokeStyle = i % 3 ? 'rgba(170,118,62,0.16)' : 'rgba(255,232,196,0.3)'; g.lineWidth = 1 + (i % 4);
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + Math.sin(i) * 9, w * 0.7, y - Math.cos(i) * 9, w, y); g.stroke();
  }
  const ring = (inset, width, style) => { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); g.ellipse(w / 2, h / 2, w / 2 - inset, h / 2 - inset, 0, 0, Math.PI * 2); g.stroke(); };
  ring(5, 10, '#a8743f'); ring(15, 4, 'rgba(255,238,208,0.75)');
  g.fillStyle = '#7a4a22'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 112px Arial, Helvetica, sans-serif';
  g.fillText('SAUNA', w / 2, h / 2 + 6, w * 0.68);
  [48, w - 48].forEach(x => { g.beginPath(); g.arc(x, h / 2, 13, 0, Math.PI * 2); g.fill(); });
  saunaSignTex = new THREE.CanvasTexture(c);
  saunaSignTex.colorSpace = THREE.SRGBColorSpace; saunaSignTex.anisotropy = 8;
  return saunaSignTex;
}

function buildSaunaSign() {
  const g = new THREE.Group(), w = 0.149, h = 0.079, t = 0.008, b = 0.0018;
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, w / 2 - b, h / 2 - b, 0, Math.PI * 2, false, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: t - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 3, curveSegments: 64 });
  geo.translate(0, 0, -(t - 2 * b) / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  const map = saunaSignTexture();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, color: 0xa8a8a8, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22, roughness: 0.55 }));
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}
