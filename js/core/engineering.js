/* js/core/engineering.js
 * CORE: volume / kW sizing and heater matching (computeEngineering).
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 4. ENGINEERING CALCULATIONS & SAWO HEATER MATCHING
// =========================================================================
function computeEngineering() {
  const W = state.width / 100;
  const D = state.depth / 100;
  const H = state.height / 100;

  const rawVolume = W * D * H;

  const doorW = 0.68;
  const doorH = Math.min(1.92, H - 0.12);
  let glassArea = 0;

  if (state.frontStyle === 'glasswall') {
    glassArea += W * H;
  } else {
    glassArea += doorW * doorH;
  }

  if (state.sideWindow !== 'none') {
    const winW = Math.min(0.88, D * 0.52);
    const winH = 1.12;
    glassArea += winW * winH;
  }

  // SAWO thermal rule: +1.2 m³ per m² of uninsulated glass
  const glassPenalty = glassArea * 1.2;
  const effectiveVolume = rawVolume + glassPenalty;

  // Recommended SAWO kW bracket
  let recommendedKw = 3.6;
  if (effectiveVolume > 13.0) recommendedKw = 12.0;
  else if (effectiveVolume > 9.5) recommendedKw = 9.0;
  else if (effectiveVolume > 7.5) recommendedKw = 8.0;
  else if (effectiveVolume > 5.0) recommendedKw = 6.0;
  else if (effectiveVolume > 3.2) recommendedKw = 4.5;
  else recommendedKw = 3.6;

  let selectedHeater = SAWO_HEATERS.find(h => h.id === state.heaterId) || SAWO_HEATERS[0];
  // Pick closest supported kW on the selected heater model
  const activeHeaterKw = selectedHeater.kwRange.reduce((prev, curr) =>
    Math.abs(curr - recommendedKw) < Math.abs(prev - recommendedKw) ? curr : prev
  );

  const byKw = selectedHeater.stonesByKw && selectedHeater.stonesByKw[activeHeaterKw];   // stone weight that depends on the size
  if (byKw) selectedHeater = { ...selectedHeater, stonesKg: byKw };

  const kwMatched = selectedHeater.maxKw >= recommendedKw - 0.5 && selectedHeater.minKw <= recommendedKw + 1.5;

  // Resolve heater corner ('left' or 'right'). Never in the doorway (user, 2026-12-08): with a left or right door the
  // heater takes the other front corner, also when the corner was picked by hand. Centre door: the picked side, else left.
  let resolvedHeaterSide = state.heaterPos === 'auto' ? 'left' : state.heaterPos;
  if (state.doorPos !== 'center') resolvedHeaterSide = state.doorPos === 'left' ? 'right' : 'left';
  // The fixed SAWO plan decides (js/core/layout-pick.js): L-type plans put the heater beside the door, straight ones opposite it, etc.
  { const planSide = typeof rlHeaterSide === 'function' ? rlHeaterSide() : null; if (planSide) resolvedHeaterSide = planSide; }
  // Move Heater (user 2026-12-10): the heater was moved to the other side of the door, so it takes that side
  { const hm = state.heaterMove; if (hm && hm.side && typeof heaterMoveKey === 'function' && hm.key === heaterMoveKey()) resolvedHeaterSide = hm.side; }

  // Capacity estimation
  const benchDepthM = 0.55;
  let benchLinearM = W;
  if (state.benchLayout === 'lshape' || state.benchLayout === 'llower') benchLinearM = W + (D - benchDepthM);
  if (state.benchLayout === 'ushape') benchLinearM = W + 2 * (D - benchDepthM);
  const minPers = Math.max(1, Math.floor(benchLinearM / 0.60));
  const maxPers = minPers + 1;

  const heatUpMins = Math.round(22 + (effectiveVolume / activeHeaterKw) * 8.5);

  return {
    W, D, H,
    rawVolume,
    glassArea,
    glassPenalty,
    effectiveVolume,
    recommendedKw,
    selectedHeater,
    activeHeaterKw,
    kwMatched,
    resolvedHeaterSide,
    capacityLabel: `${minPers}–${maxPers} Pers`,
    heatUpMins,
    benchLinearM
  };
}
