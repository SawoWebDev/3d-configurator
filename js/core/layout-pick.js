/* js/core/layout-pick.js
 * CORE: ties every real SAWO model (ROOM_MODELS) to its fixed plan(s) (ROOM_LAYOUTS, js/data/room-layouts.js), so the model
 * dropdown, the heater side (3D) and the 2D top view all come from the same plan instead of being placed freely.
 * Plain script (not an ES module): shares globals with the other js/ files. Loaded after js/data/catalog.js and room-layouts.js.
 *
 * Bench layout button -> plan family (study of the 93 plans, 2026-12-09):
 *   straight2 / straight1 -> 'straight' (56 plans)   lshape -> 'ltype' (26)   llower -> 'middle-l' (6)   sides -> 'sides' (5)
 * Door code first letter = where the door is: L left, R right, M middle (MS, MD, MIL, MRL).
 */
'use strict';

const RL_FAMILY = { straight2: 'straight', straight1: 'straight', lshape: 'ltype', llower: 'middle-l', sides: 'sides', ushape: 'ltype' };
const RL_BENCH_OF_FAMILY = { straight: 'straight2', ltype: 'lshape', 'middle-l': 'llower', sides: 'sides' };
const RL_FAMILY_NAME = { straight: 'Straight 2-Tier', ltype: 'L-Type', 'middle-l': 'Middle L', sides: 'Side Benches' };
const RL_FAMILY_COUNT = (() => {
  const c = {};
  Object.values(ROOM_LAYOUTS).forEach(e => { c[e.f] = (c[e.f] || 0) + 1; });
  return c;
})();

// ---- models <-> presets -------------------------------------------------------------------------------------------
// The 10 hand-made presets in catalog.js keep their keys (other code uses them); every other real model is registered as
// a preset with its model id as key. RL_PRESET_MODEL: preset key -> model id.
const RL_LEGACY = {
  'standard-1214': '1214RS', 'standard-1419': 'S1419RS', 'standard-1922L': 'S1815', 'standard-2020L': 'S2020',
  'glassfront-1414': 'G1414RS', 'glassfront-1922MRL': 'G1922', 'glassfront-2020MRL': 'G2020', 'glassfront-2022MD': 'G2022MD',
  'compact-1310MS': 'C1310MS', 'compact-1313MS': 'C1313MS'
};
const RL_PRESET_MODEL = {};
const RL_MODEL_BY_ID = {};
ROOM_MODELS.forEach(m => { RL_MODEL_BY_ID[m.id] = m; });
(function registerModelPresets() {
  ROOM_MODELS.forEach(m => {
    const legacy = RL_LEGACY[m.id];
    if (legacy && SAWO_PRESETS[legacy]) {
      RL_PRESET_MODEL[legacy] = m.id;
      SAWO_PRESETS[legacy].label = m.c + (m.t === 'glassfront' ? ' Glass' : m.t === 'compact' ? ' Compact' : '');   // same code as the dropdown
      if (m.t !== 'compact') { SAWO_PRESETS[legacy].width = m.w; SAWO_PRESETS[legacy].depth = m.d; }   // sizes of the SAWO model (S1419RS was 140 x 190, SAWO 1419 is 185 x 136)
      return;
    }
    RL_PRESET_MODEL[m.id] = m.id;
    SAWO_PRESETS[m.id] = {
      style: m.t === 'standard' ? 'door' : m.t === 'glassfront' ? 'glasswall' : 'compact',
      label: m.c + (m.t === 'glassfront' ? ' Glass' : ''), sub: m.cap,
      width: m.w, depth: m.d, height: m.h,
      bench: RL_BENCH_OF_FAMILY[m.f] || 'straight2', heater: m.f === 'sides' ? 'sawo30_wall_nb' : 'sawo30_nb'
    };
  });
})();

// Key of the set-up a Move Heater choice was made in (js/modules/heater-move.js); the saved side is used only while it is unchanged
function heaterMoveKey() { return [state.preset, state.benchLayout, state.doorPos, state.width, state.depth, state.heaterId, state.frontStyle].join('|'); }

function rlModelId() { return state.preset ? (RL_PRESET_MODEL[state.preset] || null) : null; }

// Door positions ('left' | 'center' | 'right') a model has a plan for.
function rlModelDoorSides(m) {
  const s = new Set();
  (m.doors || []).forEach(c => s.add(c[0] === 'L' ? 'left' : c[0] === 'R' ? 'right' : 'center'));
  return s;
}

// ---- picking the plan ---------------------------------------------------------------------------------------------
function rlDoorSide(key) { return key.split('-').pop()[0]; }   // 'L' | 'R' | 'M'

function rlMirror(layout) {
  const w = layout.w, fx = (a, b) => [+(w - b).toFixed(3), +(w - a).toFixed(3)];
  const m = Object.assign({}, layout);
  m.r = layout.r.map(([t, x0, x1, z0, z1]) => { const [a, b] = fx(x0, x1); return [t, a, b, z0, z1]; });
  m.h = layout.h ? Object.assign({}, layout.h, { x: fx(layout.h.x[0], layout.h.x[1]) }) : null;
  m.door = layout.door ? { x: fx(layout.door.x[0], layout.door.x[1]), hinge: layout.door.hinge === 'right' ? 'left' : 'right' } : null;
  return m;
}

// Plan for the current choices. With a chosen model (and its own bench layout) only that model's plans are used; otherwise
// (custom size, or another bench layout picked by hand) the nearest plan of the bench family. Then the door on the wanted
// side (mirrored L <-> R when only the other hand exists).
let rlCache = {};
function rlPick(benchLayout, frontStyle, doorPos, widthCm, depthCm, modelId, planCode) {
  const fam = RL_FAMILY[benchLayout];
  if (!fam || frontStyle === 'compact') return null;
  const model = modelId && RL_MODEL_BY_ID[modelId];
  if (!model || model.f !== fam) modelId = null;   // another bench layout was picked: the model's plans no longer apply
  // Version of the model to draw when it has several plans on the same door side (2020MRL: MIL = heater right, MRL = heater left):
  // the one picked in the Version row, else the one in the model's own name (2020MRL -> MRL).
  const pref = modelId ? (planCode || model.c.replace(/^\d+/, '')) : null;
  const ck = [fam, frontStyle, doorPos, widthCm, depthCm, modelId, pref].join('|');
  if (rlCache[ck] !== undefined) return rlCache[ck];
  const type = frontStyle === 'glasswall' ? 'glassfront' : 'standard';
  const want = doorPos === 'left' ? 'L' : doorPos === 'right' ? 'R' : 'M';
  const W = widthCm / 100, D = depthCm / 100;
  let best = null;
  Object.entries(ROOM_LAYOUTS).forEach(([key, e]) => {
    if (modelId ? !key.startsWith(modelId + '-') : e.f !== fam) return;
    const side = rlDoorSide(key);
    let mirror = false, doorPen = 0;
    if (side === want) doorPen = 0;
    else if (want !== 'M' && side !== 'M') { mirror = true; doorPen = 0.25; }   // L <-> R: mirror the plan
    else doorPen = 1.0;                                                         // centre door asked, side door found (or the reverse)
    const prefBonus = pref && key === modelId + '-' + pref ? -0.5 : 0;   // beats a tie between plans of one door side
    const score = prefBonus + (modelId ? 0 : Math.abs(Math.log(W / e.w)) + Math.abs(Math.log(D / e.d)) + (e.t === type ? 0 : 3)) + doorPen;
    if (!best || score < best.score) best = { score, key, mirror };
  });
  const out = best ? { key: best.key + (best.mirror ? ' (mirrored)' : ''), planKey: best.key, mirror: best.mirror,
                       layout: best.mirror ? rlMirror(ROOM_LAYOUTS[best.key]) : ROOM_LAYOUTS[best.key] } : null;
  rlCache[ck] = out;
  return out;
}

function rlPickForState() { return rlPick(state.benchLayout, state.frontStyle, state.doorPos, state.width, state.depth, rlModelId(), state.planCode); }

// Heater side ('left' | 'right') the plan puts the heater on, or null when there is no plan (compact rooms keep the old rule).
function rlHeaterSide() {
  const p = rlPickForState();
  if (!p || !p.layout.h) return null;
  const cx = (p.layout.h.x[0] + p.layout.h.x[1]) / 2;
  return cx < p.layout.w / 2 ? 'left' : 'right';
}
