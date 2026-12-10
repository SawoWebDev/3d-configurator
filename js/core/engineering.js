/* js/core/engineering.js
 * CORE: volume / kW sizing and heater matching (computeEngineering).
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// SAWO SAUNA CALCULATOR (same data and rule as sawo.com /support/sauna-calculator, file
// Rafael/REACT_SITE/saworepo1/sawo-main/frontend/src/pages/Support/SaunaCalculator.jsx, user 2026-12-10):
// effective volume = room volume + 1.2 m3 per m2 of uninsulated surface (glass, tile, stone, concrete);
// the heater is the smallest kW whose room-volume range covers the effective volume.
// =========================================================================
const SAWO_RANGE_TABLE = [   // kW -> min / max room volume (m3) it heats, from the SAWO heater spec sheets
  { kw: 2.3, min: 1, max: 3 },
  { kw: 3.0, min: 2, max: 4 },
  { kw: 3.6, min: 3, max: 5 },
  { kw: 4.5, min: 3, max: 6 },
  { kw: 6.0, min: 5, max: 9 },
  { kw: 8.0, min: 7, max: 13 },
  { kw: 9.0, min: 8, max: 14 },
  { kw: 12.0, min: 11, max: 18 },
];
const sawoRound1 = n => Math.round(n * 10) / 10;   // the calculator rounds the volume to 0.1 m3 before matching
// Calculator's pick (sawoHcClosestKw): smallest range that covers the volume; above every range: the largest, flagged oversized
function sawoRecommendKw(effectiveVolume) {
  const v = sawoRound1(effectiveVolume);
  const fits = SAWO_RANGE_TABLE.filter(e => v >= e.min && v <= e.max);
  if (fits.length) return { match: fits.reduce((a, b) => (a.max < b.max ? a : b)).kw, oversized: false };
  const byKw = SAWO_RANGE_TABLE.slice().sort((a, b) => a.kw - b.kw);
  const nextUp = byKw.find(e => e.min >= v);
  if (nextUp) return { match: nextUp.kw, oversized: false };
  return { match: byKw[byKw.length - 1].kw, oversized: true };
}
// Volume range of one heater size: the heater's own spec table (kwRooms in catalog.js) when it has one, else the calculator table.
// Sizes not in the table (3.5, 6.3, 7.5, 10.8 kW) use the nearest table size (assumption).
function sawoKwRange(kw, heater) {
  const own = heater && heater.kwRooms && heater.kwRooms[kw];
  if (own) return { min: own[0], max: own[1] };
  return SAWO_RANGE_TABLE.reduce((a, b) => (Math.abs(b.kw - kw) < Math.abs(a.kw - kw) ? b : a));
}
function sawoKwFits(kw, effectiveVolume, heater) {
  const v = sawoRound1(effectiveVolume), r = sawoKwRange(kw, heater);
  return v >= r.min && v <= r.max;
}
// Does a heater model fit the room? kw = its size to use: the fitting size closest to the recommendation (a bigger one first);
// largest = take the biggest fitting size (compact rooms: SAWO's plans pair 1310MS / 1313MS with the 3.0 kW HES-MN);
// no fitting size: the size closest to the recommendation (fits false).
function sawoHeaterFit(heater, effectiveVolume, recommendedKw, largest) {
  const sizes = heater.kwRange.slice().sort((a, b) => a - b);
  const ok = sizes.filter(k => sawoKwFits(k, effectiveVolume, heater));
  if (ok.length) return { fits: true, kw: largest ? ok[ok.length - 1] : (ok.find(k => k >= recommendedKw - 0.05) ?? ok[ok.length - 1]), sizes: ok };
  return { fits: false, kw: sizes.reduce((p, c) => (Math.abs(c - recommendedKw) < Math.abs(p - recommendedKw) ? c : p)), sizes: [] };
}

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
  } else if (state.frontStyle !== 'compact') {
    glassArea += doorW * doorH;     // compact rooms: no allowance, SAWO's own plans (1310MS / 1313MS) pair them with the 3.0 kW Helius Mini NS (2-4 m3)
  }

  if (state.sideWindow !== 'none') {
    const winW = Math.min(0.88, D * 0.52);
    const winH = 1.12;
    glassArea += winW * winH;
  }

  // SAWO thermal rule: +1.2 m³ per m² of uninsulated glass
  const glassPenalty = glassArea * 1.2;
  const effectiveVolume = rawVolume + glassPenalty;

  // Recommended kW: SAWO sauna calculator rule (sawo.com /support/sauna-calculator, SaunaCalculator.jsx), see SAWO_RANGE_TABLE
  const { match: recommendedKw, oversized: roomTooBig } = sawoRecommendKw(effectiveVolume);

  let selectedHeater = SAWO_HEATERS.find(h => h.id === state.heaterId) || SAWO_HEATERS[0];
  // kW of the selected model: its size that fits the room (as close to the recommendation as possible), else the closest size
  const fit = sawoHeaterFit(selectedHeater, effectiveVolume, recommendedKw, state.frontStyle === 'compact');
  const activeHeaterKw = fit.kw;

  const byKw = selectedHeater.stonesByKw && selectedHeater.stonesByKw[activeHeaterKw];   // stone weight that depends on the size
  if (byKw) selectedHeater = { ...selectedHeater, stonesKg: byKw };

  const kwMatched = fit.fits && !roomTooBig;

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
    roomTooBig,
    resolvedHeaterSide,
    capacityLabel: `${minPers}–${maxPers} Pers`,
    heatUpMins,
    benchLinearM
  };
}
