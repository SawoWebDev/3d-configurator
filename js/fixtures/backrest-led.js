/* js/modules/backrest-led.js
 * MODULE: LED backlight behind the bench backrest (user, 2026-12-08: "since no more light, add an LED backlight on the backrest,
 * users can adjust the brightness, the room must be seen clearly").
 *  - The LED itself is NEVER seen (user, 2026-12-08, screenshot: "still visible, make it hidden - only the light from behind"):
 *    no strip mesh at all; glow and lights stay behind the boards, so only the wood and the glow on the wall above, below and
 *    between the boards show - no line across the wood. Warm (2700 K look), along every backrest (back wall and,
 *    in L / U layouts, the side walls).
 *  - LINEAR light, not spots (user, 2026-12-08): long RectAreaLights per backrest run, behind the boards, light the wall above
 *    and the bench below; a soft additive glow washes the wall. No point lights along it.
 *    (RectAreaLight needs RectAreaLightUniformsLib: loaded once below; the sauna is rebuilt when it is ready.)
 *  - Soft warm fills inside the room (down, up, side walls), tied to the aura slider, so the whole room is clearly visible. Only spotlights aimed
 *    into the room with a cone and range that stop at the walls: nothing lights the outside of the sauna.
 *  - state.backLed (on / off), state.backLedLevel (strip brightness, 10..100 %) and state.backLedAura (aura glow: how much it
 *    lights the room, 0..100 %; user, 2026-12-08: "make the aura adjustable and visible, it barely lights the room").
 *    Both sliders change the lights live (applyBackLed), without rebuilding the sauna.
 * buildBackrestLed(runs, room) is called by buildSauna(); runs = [{ axis: 'x' | 'z', from, to, y, sg }] (y = top board centre).
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

const BACKLED_COLOR = 0xffb066;                 // warm white
const BACKLED_SLOT = 0xff9a3c;                  // added over the wall glow in the gap: matches the bright edges, not white
let backLedRig = null;                          // { strips: [mat], glows: [mat], lights: [[light, base]], aura: [[light, base]] }
let backLedAreaReady = false;                   // RectAreaLight support loaded
import('three/addons/lights/RectAreaLightUniformsLib.js').then(({ RectAreaLightUniformsLib }) => {
  RectAreaLightUniformsLib.init();
  backLedAreaReady = true;
  if (typeof buildSauna === 'function' && state.backLed) buildSauna();
}).catch(err => console.warn('Backrest LED: linear light not available', err));

// soft vertical glow texture: bright at the bottom (the strip), fading upward / to the ends
const backLedGlowTex = (() => {
  let tex = null;
  return () => {
    if (tex) return tex;
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 128, 0, 0);                 // up: soft, no hard band
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.6)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 128);
    // fade out at both ends, so the glow has no hard vertical edges
    c.globalCompositeOperation = 'destination-in';
    const e = c.createLinearGradient(0, 0, 64, 0);
    e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.06, 'rgba(0,0,0,1)'); e.addColorStop(0.94, 'rgba(0,0,0,1)'); e.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = e; c.fillRect(0, 0, 64, 128);
    tex = new THREE.CanvasTexture(cv);
    return tex;
  };
})();

function buildBackrestLed(runs, room) {
  backLedRig = null;
  if (!state.backLed || !runs.length) return;
  const { halfW, halfD, W, D, H } = room;
  const rig = { strips: [], glows: [], lights: [], aura: [] };
  const glowMat = new THREE.MeshBasicMaterial({ color: BACKLED_COLOR, map: backLedGlowTex(), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 });
  rig.glows.push(glowMat);
  const slotMat = new THREE.MeshBasicMaterial({ color: BACKLED_SLOT, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  rig.slots = [slotMat];

  runs.forEach(r => {
    const len = Math.abs(r.to - r.from), mid = (r.from + r.to) / 2;
    // position on the wall (p) and the direction into the room (n)
    const at = (u, off) => r.axis === 'x' ? new THREE.Vector3(u, 0, -halfD + off + (r.off || 0)) : new THREE.Vector3(r.sg * (halfW - off), 0, u);
    const n = r.axis === 'x' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(-r.sg, 0, 0);
    const rotY = Math.atan2(n.x, n.z);

    // Everything that glows sits BETWEEN the wall cladding (14 mm out) and the backs of the boards (22 mm out), so only the wood
    // and the light behind it are seen. A light in front of or inside a board cuts off at its own plane and draws a line on it.
    const gapY = r.y - 0.0675;                                // middle of the gap between the two backrest boards
    // soft glow on the wall, brightest behind the gap; the two halves meet edge to edge (an overlap shows as a bright band)
    const up = new THREE.Mesh(new THREE.PlaneGeometry(len + 0.10, 0.75), glowMat);
    up.position.copy(at(mid, 0.0165)).setY(gapY + 0.375); up.rotation.y = rotY;
    saunaGroup.add(up);
    const downGeo = new THREE.PlaneGeometry(len + 0.10, 0.34); downGeo.rotateZ(Math.PI);   // upside down: fades downward
    const down = new THREE.Mesh(downGeo, glowMat);
    down.position.copy(at(mid, 0.0165)).setY(gapY - 0.17); down.rotation.y = rotY;
    saunaGroup.add(down);
    // the open gap between the boards glows as brightly as the top and bottom edges (user, 2026-12-08)
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(len + 0.01, 0.10), slotMat);   // taller than the gap; the boards hide the rest
    slot.position.copy(at(mid, 0.018)).setY(gapY); slot.rotation.y = rotY;
    saunaGroup.add(slot);
    // two linear lights as long as the run, hidden: one just above the top board shining up the wall, one just below the
    // bottom board shining down onto the bench
    if (backLedAreaReady) {
      [[r.y + 0.058, 1, 28], [r.y - 0.195, -1, 40]].forEach(([y, dir, power]) => {
        const light = new THREE.RectAreaLight(BACKLED_COLOR, 0, len, 0.012);
        light.position.copy(at(mid, 0.021)).setY(y);
        light.lookAt(at(mid, 0.021).setY(y + dir));
        if (r.axis === 'z') light.rotateZ(Math.PI / 2);      // aimed straight up / down: turn its long side along the side wall
        ledLightsGroup.add(light); rig.lights.push([light, power]);
      });
    }
  });
  // Room light that stays INSIDE (user, 2026-12-08: "the LED is very visible outside, hide it"). These lights cast no shadows,
  // so walls do not stop them: no all-round point lights any more. Spotlights aimed into the room, a cone no wider than the room
  // and a hard range limit (distance) just past what they must reach, so the ground and walls outside stay unlit.
  const spot = (color, from, to, angle, reach, base) => {
    const l = new THREE.SpotLight(color, 0, reach, angle, 0.85, 1.0);
    l.position.copy(from); l.target.position.copy(to);
    ledLightsGroup.add(l, l.target); rig.aura.push([l, base]);
  };
  const ceilY = H - 0.06, rIn = Math.min(halfW, halfD) + 0.04;          // the cone's foot stays inside the walls
  // 1. soft warm fill from the ceiling, straight down
  spot(0xffc48a, new THREE.Vector3(0, ceilY, 0), new THREE.Vector3(0, 0, 0), Math.atan(rIn / ceilY), ceilY * 1.6, 26.0);
  // 2. from the front, high, onto the benches and backrests
  {
    const from = new THREE.Vector3(0, ceilY - 0.05, halfD - 0.15), to = new THREE.Vector3(0, H * 0.42, -halfD + 0.3);
    spot(0xffd2a0, from, to, Math.atan(Math.min(halfW, H * 0.45) / from.distanceTo(to)), from.distanceTo(to) * 1.4, 13.0);
  }
  // 4. ceiling and upper walls (nothing lit them with the Shadows switch on): up from the middle of the room
  spot(0xffc794, new THREE.Vector3(0, H * 0.38, halfD * 0.25), new THREE.Vector3(0, H, -halfD * 0.35), 1.25, H * 1.5, 9.0);
  // 5. one onto each side wall, from near the other side
  [-1, 1].forEach(sg => {
    const from = new THREE.Vector3(-sg * (halfW - 0.2), H * 0.7, halfD * 0.3), to = new THREE.Vector3(sg * halfW, H * 0.45, -halfD * 0.25);
    spot(0xffc794, from, to, 0.85, from.distanceTo(to) * 1.35, 7.0);
  });
  // 3. warm bounce off each backrest wall into the room (the "aura" in front of the backrest)
  runs.forEach(r => {
    const mid = (r.from + r.to) / 2, len = Math.abs(r.to - r.from);
    const from = r.axis === 'x' ? new THREE.Vector3(mid, r.y + 0.25, -halfD + 0.12) : new THREE.Vector3(r.sg * (halfW - 0.12), r.y + 0.25, mid);
    const to = r.axis === 'x' ? new THREE.Vector3(mid, 0.45, -halfD + Math.min(1.1, halfD)) : new THREE.Vector3(r.sg * (halfW - Math.min(1.1, halfW)), 0.45, mid);
    const reach = from.distanceTo(to) * 1.35;
    spot(BACKLED_COLOR, from, to, Math.min(1.1, Math.atan(len / 2 / from.distanceTo(to))), reach, 5.0 + len * 2.4);
  });

  backLedRig = rig;
  applyBackLed();
}

// live update from the two sliders: brightness (strip, wall glow, linear lights) and aura (how much it lights the room)
function applyBackLed() {
  if (!backLedRig) return;
  const k = Math.max(0.1, Math.min(1, (state.backLedLevel ?? 70) / 100));
  const a = Math.max(0, Math.min(1, (state.backLedAura ?? 60) / 100));
  const c = new THREE.Color(BACKLED_COLOR);
  backLedRig.strips.forEach(m => m.color.copy(c).multiplyScalar(0.5 + 1.5 * k));            // > 1: the strip reads as glowing
  backLedRig.glows.forEach(m => { m.opacity = Math.min(1, (0.35 + 0.65 * k) * (0.4 + 0.9 * a)) * 0.6; m.color.copy(c); });
  backLedRig.slots.forEach(m => { m.opacity = 0.16 + 0.30 * k; });
  backLedRig.lights.forEach(([l, base]) => { l.intensity = base * k; });
  backLedRig.aura.forEach(([l, base]) => { l.intensity = base * a * (0.4 + 0.6 * k); });
}
function applyBackLedLevel() { applyBackLed(); }          // older name
