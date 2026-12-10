/* js/ui/events.js
 * UI: all click / slider / tab event wiring and presets.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 9. EVENT LISTENERS & UI WIRING
// =========================================================================
function setActiveGroup(selector, activeEl, activeClasses = ['active', 'border-cedar-500/80', 'bg-cedar-500/10', 'text-white'], inactiveClasses = ['border-studio-700', 'bg-studio-900/60', 'text-slate-400']) {
  document.querySelectorAll(selector).forEach(el => {
    el.classList.remove(...activeClasses);
    el.classList.add(...inactiveClasses);
  });
  activeEl.classList.remove(...inactiveClasses);
  activeEl.classList.add(...activeClasses);
}

// Icon rail + flyout: click an icon to open its panel; click the active icon again to hide the panel.
const FLY_TITLES = { shell: 'SAWO Sauna Room', wood: 'Timber & Benches', interior: 'SAWO Heaters', light: 'Fixtures', accessories: 'Accessories', scenery: 'Scenery' };
let flyTab = 'shell';
function setFlyout(open) {
  document.getElementById('flyout').classList.toggle('hidden', !open);
  document.getElementById('side-panel').classList.toggle('hidden', !open);   // nothing left in the panel: drop its border too (the pill menu stays)
  document.querySelectorAll('.rail-tab').forEach(b => b.classList.toggle('active', open && b.dataset.tab === flyTab));
  if (typeof onResize === 'function') onResize();   // the 3D view got wider / narrower
}
document.querySelectorAll('.rail-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    const isOpen = !document.getElementById('flyout').classList.contains('hidden');
    if (isOpen && btn.dataset.tab === flyTab) { setFlyout(false); return; }
    flyTab = btn.dataset.tab;
    document.querySelectorAll('.tab-content').forEach(tc => tc.classList.add('hidden'));
    document.getElementById(`tab-${flyTab}`).classList.remove('hidden');
    document.getElementById('fly-title').textContent = FLY_TITLES[flyTab];
    setFlyout(true);
  });
});
document.getElementById('fly-close').addEventListener('click', () => setFlyout(false));

// SAWO model presets — one list per room style
const PRESET_ON = 'preset-btn active py-2 px-2.5 rounded-lg text-left bg-cedar-500/10 border border-cedar-500/80 text-white transition';
const PRESET_OFF = 'preset-btn py-2 px-2.5 rounded-lg text-left bg-studio-900 border border-studio-700 text-slate-300 hover:border-studio-500 transition';
// Left / right version of the chosen model (user 2026-12-10): one pill per door side the model has a plan for (LS / RS, LL / RL, MS ...).
// Several: buttons that switch the door (the plan, heater side and 3D follow); one: a note. Lives under the model picker (#preset-grid).
function renderVariantRow() {
  const grid = document.getElementById('preset-grid'); if (!grid) return;
  let row = document.getElementById('mdd-ver');
  const m = RL_MODEL_BY_ID[rlModelId()];
  // One pill per door side; a side with several plans (2020MRL: MIL = heater right, MRL = heater left, both centre doors) gets one pill per plan.
  const NAME = { L: 'Left door', R: 'Right door', M: 'Centre door' }, SIDE = { L: 'left', R: 'right', M: 'center' };
  const bySide = {};
  (m && m.doors ? m.doors : []).forEach(c => { const k = mfDoorLetter(c); (bySide[k] = bySide[k] || []).push(c.replace(/^\d+/, '')); });
  const pills = [];
  ['L', 'M', 'R'].filter(k => bySide[k]).forEach(k => {
    const cs = bySide[k];
    if (cs.length < 2) { pills.push({ side: SIDE[k], code: null, name: NAME[k], sub: cs.map(x => m.t === 'compact' ? m.c : m.c + x).join(' / ') }); return; }
    cs.forEach(c => {
      const lay = ROOM_LAYOUTS[m.id + '-' + c], hx = lay && lay.h ? (lay.h.x[0] + lay.h.x[1]) / 2 : null;
      pills.push({ side: SIDE[k], code: c, name: NAME[k] + ' · ' + c, sub: hx === null ? c : (hx < lay.w / 2 ? 'Heater left' : 'Heater right') });
    });
  });
  if (typeof renderModelFilter === 'function') renderModelFilter();   // the filter results mark the chosen model
  if (!pills.length) { if (row) row.remove(); renderBenchRow(); return; }
  if (!row) { row = document.createElement('div'); row.id = 'mdd-ver'; row.className = 'mdd-ver'; grid.appendChild(row); }
  const pk = typeof rlPickForState === 'function' ? rlPickForState() : null, curCode = pk ? pk.planKey.split('-').pop() : null;
  row.innerHTML = '<div class="mdd-ver-title">' + (pills.length > 1 ? 'Version' : 'Version (only one)') + '</div><div class="mdd-ver-btns">'
    + pills.map(p => `<button type="button" class="mdd-ver-btn${state.doorPos === p.side && (!p.code || p.code === curCode) ? ' on' : ''}" data-side="${p.side}"${p.code ? ` data-code="${p.code}"` : ''}${pills.length < 2 ? ' disabled' : ''}>${p.name}<small>${p.sub}</small></button>`).join('') + '</div>';
  row.querySelectorAll('.mdd-ver-btn').forEach(b => b.addEventListener('click', () => {
    state.planCode = b.dataset.code || null;   // set before the door click, which rebuilds the room
    const d = document.querySelector(`.doorpos-btn[data-doorpos="${b.dataset.side}"]`); if (d) d.click();
  }));
  renderBenchRow();
}
// Bench layout of the chosen room, changed live (user 2026-12-10): one pill per bench family under the Version row.
// A real SAWO model of the same room type and size with that layout (1919 -> 1919L) is loaded with selectModel, so door,
// heater and top view follow its plan. With none, the benches are re-laid in the same size (build-sauna.js fits them around
// the heater) and the room becomes 'Custom size'. A layout is greyed out below the smallest SAWO room that has it.
const BENCH_FAMS = [['straight', 'Straight'], ['ltype', 'L-type'], ['middle-l', 'Middle L'], ['sides', 'Side benches']];
const BENCH_FAM_MIN = (() => {   // smallest SAWO room (w, d in cm) per bench family
  const o = {};
  ROOM_MODELS.forEach(m => { if (!m.f) return; const c = o[m.f] || (o[m.f] = { w: Infinity, d: Infinity }); c.w = Math.min(c.w, m.w); c.d = Math.min(c.d, m.d); });
  return o;
})();
const benchPresetOf = m => Object.keys(RL_PRESET_MODEL).find(k => RL_PRESET_MODEL[k] === m.id);
// the real model of this room type and size (3 cm tolerance: 1920 = 204 cm, 1920MS = 206 cm) with bench family fam
function benchSibling(fam) {
  const cur = RL_MODEL_BY_ID[rlModelId()];
  if (cur && cur.f === fam) return cur;
  const type = state.frontStyle === 'door' ? 'standard' : state.frontStyle === 'glasswall' ? 'glassfront' : 'compact';
  return ROOM_MODELS.find(m => m.t === type && m.f === fam && Math.abs(m.w - state.width) <= 3 && Math.abs(m.d - state.depth) <= 3 && benchPresetOf(m)) || null;
}
function setBenchFamily(fam) {
  if (RL_FAMILY[state.benchLayout] === fam) return;
  const sib = benchSibling(fam);
  if (sib) { selectModel(benchPresetOf(sib)); return; }
  const bench = RL_BENCH_OF_FAMILY[fam];
  const btn = document.querySelector(`.bench-btn[data-bench="${bench}"]`);
  if (btn) setActiveGroup('.bench-btn', btn, ['active', 'bg-cedar-500/10', 'border-cedar-500/80', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-300']);
  state.benchLayout = bench;
  state.preset = null;   // no SAWO model has this layout in this size: say so instead of keeping the old model code
  document.getElementById('preset-active-label').textContent = 'Custom Size';
  renderPresetGrid();
  renderHeaterList();
  buildSauna();
}
// L-type = upper AND lower bench on the side leg (user 2026-12-10). It is offered only where both levels fit: deep enough for the back benches
// plus a floor in front (inner depth >= 1.35 m; SAWO's smallest L room 1515L is 1.37 m inside), and with a centre door a leg >= 44 cm wide
// beside the door (40 cm upper + the lower step, same rule as build-sauna.js). Re-checked on every size change, so it lights up again.
function ltypeFitsRoom() {
  if (state.frontStyle === 'compact') return { ok: false, why: 'Not in compact rooms' };
  const wallT = 0.085, halfW = state.width / 200 - wallT, inD = state.depth / 100 - 2 * wallT;
  if (inD < 1.35) return { ok: false, why: 'Too shallow' };
  if (state.doorPos !== 'center') return halfW * 2 >= 1.30 ? { ok: true } : { ok: false, why: 'Too narrow' };
  const dW = state.frontStyle === 'glasswall' ? Math.min(0.66, state.width / 100 - 0.28) : 0.66;
  return halfW - dW / 2 - 0.06 >= 0.44 ? { ok: true } : { ok: false, why: 'Too narrow' };
}
function renderBenchRow() {
  const grid = document.getElementById('preset-grid'); if (!grid) return;
  let row = document.getElementById('mdd-bench');
  if (state.frontStyle === 'compact') { if (row) row.remove(); return; }
  if (!row) { row = document.createElement('div'); row.id = 'mdd-bench'; row.className = 'mdd-ver mdd-bench'; }
  grid.appendChild(row);   // always after the Version row
  const curFam = RL_FAMILY[state.benchLayout];
  let note = '';
  row.innerHTML = '<div class="mdd-ver-title">Bench layout</div><div class="mdd-ver-btns mdd-bench-btns">' + BENCH_FAMS.map(([f, name]) => {
    const sib = benchSibling(f), min = BENCH_FAM_MIN[f], on = f === curFam;
    const lt = f === 'ltype' && !sib ? ltypeFitsRoom() : { ok: true };
    const fits = !!sib || (min && state.width >= min.w && state.depth >= min.d && lt.ok);
    const sub = sib ? sib.c : fits ? 'Custom' : (lt.why || 'Too small');
    const tip = sib ? `SAWO model ${sib.c}` : fits ? 'No SAWO model with this layout in this size: the benches are fitted to your room (custom)'
      : !lt.ok ? `${lt.why}: the L-type needs room for an upper AND a lower bench on the side (make the room bigger to enable it)`
      : `Needs a room of at least ${min.w} × ${min.d} cm`;
    if (on && !sib) note = 'Custom layout: no SAWO model has these benches in this size.';
    return `<button type="button" class="mdd-ver-btn${on ? ' on' : ''}" data-fam="${f}" title="${tip}"${fits || on ? '' : ' disabled'}>${name}<small>${sub}</small></button>`;
  }).join('') + '</div>' + (note ? `<div class="mdd-bench-note">${note}</div>` : '');
  row.querySelectorAll('.mdd-ver-btn').forEach(b => b.addEventListener('click', () => setBenchFamily(b.dataset.fam)));
}
function renderPresetGrid() {
  document.getElementById('preset-heading').textContent = STYLE_LABEL[state.frontStyle] || 'Models';
  // Dropdown of every real SAWO model of this room style (ROOM_MODELS, matched with its plan: js/core/layout-pick.js)
  const grid = document.getElementById('preset-grid');
  grid.className = '';
  // The picker is re-drawn on every pick; remember if it was open (and its scroll) so it stays open for browsing
  const prevPanel = grid.querySelector('.mdd.open .mdd-panel');
  const keepOpen = !!prevPanel, keepScroll = prevPanel ? prevPanel.scrollTop : 0;
  const type = state.frontStyle === 'door' ? 'standard' : state.frontStyle === 'glasswall' ? 'glassfront' : 'compact';
  const presetOf = m => Object.keys(RL_PRESET_MODEL).find(k => RL_PRESET_MODEL[k] === m.id);
  // Model picker (user, 2026-12-09: minimal). Closed: "1922MRL · 6+ people". Open: popover of code-only tiles,
  // grouped by how many people fit. Styles: .mdd* in css/app.css. The panel uses the [hidden] attribute, so it stays shut even without app.css.
  const groups = [['small', '1–3 people'], ['medium', '4–6 people'], ['large', '6+ people'], ['compact', 'Compact']];
  const models = ROOM_MODELS.filter(m => m.t === type);
  const cur = RL_MODEL_BY_ID[rlModelId()];
  const catLabel = c => (groups.find(g => g[0] === c) || [, ''])[1];
  const sub = cur ? catLabel(cur.cat) : 'Choose a model';
  // Same room style and same list: update the picker in place (no re-draw), so an open list does not hide and re-show or jump (user 2026-12-10)
  const liveRoot = grid.querySelector('.mdd');
  const mfKey = state.frontStyle + '|' + (typeof mfSig === 'function' ? mfSig() : '');
  if (liveRoot && grid.dataset.mddStyle === mfKey) {
    liveRoot.querySelector('.mdd-code').textContent = cur ? cur.c : 'Custom size';
    const subEl = liveRoot.querySelector('.mdd-sub'), dotEl = liveRoot.querySelector('.mdd-dot');
    if (subEl) subEl.textContent = sub; if (dotEl) dotEl.hidden = !sub;
    liveRoot.querySelectorAll('.mdd-opt').forEach(o => { const on = o.dataset.key === state.preset; o.classList.toggle('on', on); o.setAttribute('aria-selected', on); });
    renderVariantRow();
    return;
  }
  grid.dataset.mddStyle = mfKey;
  let html = '<div class="mdd">'
    + '<button type="button" class="mdd-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="mdd-panel">'
    + `<span class="mdd-code">${cur ? cur.c : 'Custom size'}</span>`
    + (sub ? `<span class="mdd-dot" aria-hidden="true">·</span><span class="mdd-sub">${sub}</span>` : '')
    + '<svg class="mdd-chev" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8l4 4 4-4"/></svg></button>'
    + `<div class="mdd-panel" id="mdd-panel" role="listbox" aria-label="${STYLE_LABEL[state.frontStyle] || 'Models'}" hidden>`;
  groups.forEach(([cat, label]) => {
    const ms = models.filter(m => m.cat === cat && presetOf(m) && (typeof mfMatch !== 'function' || mfMatch(m, 'type')));
    if (!ms.length) return;
    html += `<div class="mdd-sec" role="group" aria-label="${label}"><div class="mdd-group" aria-hidden="true">${label}</div><div class="mdd-grid">`
      + ms.map(m => { const k = presetOf(m), on = k === state.preset;
        return `<button type="button" role="option" aria-selected="${on}" tabindex="-1" class="mdd-opt${on ? ' on' : ''}" data-key="${k}">${m.c}</button>`; }).join('')
      + '</div></div>';
  });
  const shown = models.filter(m => presetOf(m) && (typeof mfMatch !== 'function' || mfMatch(m, 'type'))).length, total = models.filter(m => presetOf(m)).length;
  if (shown < total) html += `<div class="mdd-filtered">${shown ? `Filtered: ${shown} of ${total} shown` : 'No model of this room type matches the filters'}</div>`;
  html += '</div></div>';
  grid.innerHTML = html;
  renderVariantRow();
  const root = grid.querySelector('.mdd'), trig = root.querySelector('.mdd-trigger'), panel = root.querySelector('.mdd-panel');
  const opts = [...panel.querySelectorAll('.mdd-opt')];
  const setOpen = (o, focusTrig) => {
    panel.hidden = !o; trig.setAttribute('aria-expanded', o); root.classList.toggle('open', o);
    if (o) { const t = panel.querySelector('.mdd-opt.on') || opts[0]; if (t) { t.focus({ preventScroll: true }); panel.scrollTop = t.offsetTop - (panel.clientHeight - t.offsetHeight) / 2; } panel.scrollIntoView({ block: 'nearest' }); }
    else if (focusTrig) trig.focus();
  };
  root._mddClose = focusTrig => setOpen(false, focusTrig);
  root._mddOpen = () => setOpen(true);
  if (keepOpen) { setOpen(true); panel.scrollTop = keepScroll; }
  trig.addEventListener('click', () => setOpen(panel.hidden));
  trig.addEventListener('keydown', e => { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && panel.hidden) { e.preventDefault(); setOpen(true); } });
  panel.addEventListener('click', e => {
    const b = e.target.closest('.mdd-opt'); if (!b) return;
    e._mddInside = true;   // the tile is replaced by the re-draw, so the outside-click handler must not treat this click as outside
    // selectModel can click other buttons (door side, bench layout ...) from code: those synthetic clicks bubble to the document
    // handler below as "outside" clicks and used to close the list for some models. Lock the closing while the pick is applied.
    window._mddPicking = true;
    try { selectModel(b.dataset.key); }   // re-draws the picker; it re-opens itself (keepOpen) and stays open until a click outside / Esc
    finally { window._mddPicking = false; }
    const live = document.querySelector('#preset-grid .mdd');   // safety net: if a re-draw still shut it, open it again
    if (live) { const pn = live.querySelector('.mdd-panel'); if (pn && pn.hidden && live._mddOpen) live._mddOpen(); }
  });
  // Arrow keys move through the tiles (3 per row), Home/End jump; Enter/Space pick (native button)
  panel.addEventListener('keydown', e => {
    const i = opts.indexOf(document.activeElement); if (i < 0) return;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
    let j = null;
    if (step) j = Math.max(0, Math.min(opts.length - 1, i + step));
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = opts.length - 1;
    else if (e.key === 'Tab') { setOpen(false); return; }
    if (j === null) return;
    e.preventDefault(); opts[j].focus(); opts[j].scrollIntoView({ block: 'nearest' });
  });
  if (!window._mddBound) {
    window._mddBound = true;
    document.addEventListener('click', e => { if (e._mddInside || window._mddPicking) return; document.querySelectorAll('.mdd.open').forEach(r => { if (!r.contains(e.target)) r._mddClose(false); }); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.mdd.open').forEach(r => r._mddClose(true)); });
  }
}
// Picks a model from the dropdown: size, bench layout and heater come from the model; the door goes to a side it has a plan for
function selectModel(key) {
  applyPreset(key);
  const m = RL_MODEL_BY_ID[RL_PRESET_MODEL[key]];
  if (!m) return;
  const sides = rlModelDoorSides(m);
  if (sides.size && !sides.has(state.doorPos)) {
    const to = ['right', 'left', 'center'].find(s => sides.has(s));
    const b = document.querySelector(`.doorpos-btn[data-doorpos="${to}"]`);
    if (b) b.click();
  }
}
function applyPreset(key) {
  const p = SAWO_PRESETS[key];
  if (!p) return;
  state.preset = key;
  state.planCode = null;   // a new model starts on the version in its own name (2020MRL -> MRL)
  state.frontStyle = p.style;
  state.width = p.width;
  state.depth = p.depth;
  state.height = p.height;
  state.benchLayout = p.bench;
  state.heaterId = p.heater;
  document.getElementById('inp-width').value = p.width;
  document.getElementById('inp-depth').value = p.depth;
  document.getElementById('inp-height').value = p.height;
  document.getElementById('preset-active-label').textContent = p.label;
  const frontBtn = document.querySelector(`.front-btn[data-front="${p.style}"]`);
  if (frontBtn) setActiveGroup('.front-btn', frontBtn);
  const targetBenchBtn = document.querySelector(`.bench-btn[data-bench="${p.bench}"]`);
  if (targetBenchBtn) {
    setActiveGroup('.bench-btn', targetBenchBtn, ['active', 'bg-cedar-500/10', 'border-cedar-500/80', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-300']);
  }
  renderPresetGrid();
  renderHeaterList();
  buildSauna();
}

// Sliders
document.getElementById('inp-width').addEventListener('input', e => {
  state.width = Number(e.target.value);
  document.getElementById('preset-active-label').textContent = 'Custom Size'; state.preset = null; renderPresetGrid();
  renderHeaterList();
  buildSauna();
});
document.getElementById('inp-depth').addEventListener('input', e => {
  state.depth = Number(e.target.value);
  document.getElementById('preset-active-label').textContent = 'Custom Size'; state.preset = null; renderPresetGrid();
  renderHeaterList();
  buildSauna();
});
document.getElementById('inp-height').addEventListener('input', e => {
  state.height = Number(e.target.value);
  document.getElementById('preset-active-label').textContent = 'Custom Size'; state.preset = null; renderPresetGrid();
  renderHeaterList();
  buildSauna();
});

// Dimension number inputs (mm or m). State and sliders stay in cm.
const DIM_KEYS = ['width', 'depth', 'height'];
let dimUnit = 'm';   // metres by default (user 2026-12-10); the 3D labels follow it (cad-dimensions.js)
function cmToUnit(cm) { return dimUnit === 'mm' ? String(Math.round(cm * 10)) : (cm / 100).toFixed(2); }
function unitToCm(v) { return dimUnit === 'mm' ? v / 10 : v * 100; }
function syncDimInputs() {
  DIM_KEYS.forEach(k => {
    const num = document.getElementById('num-' + k);
    const sl = document.getElementById('inp-' + k);
    if (document.activeElement !== num) num.value = cmToUnit(state[k]);
    document.getElementById('range-' + k).textContent =
      `Allowed: ${cmToUnit(Number(sl.min))} – ${cmToUnit(Number(sl.max))} ${dimUnit}`;
  });
  document.querySelectorAll('.dim-unit-label').forEach(el => { el.textContent = dimUnit; });
}
function commitDim(k, cm) {
  const sl = document.getElementById('inp-' + k);
  cm = Math.min(Number(sl.max), Math.max(Number(sl.min), Math.round(cm)));
  sl.value = cm;
  sl.dispatchEvent(new Event('input', { bubbles: true }));
  syncDimInputs();
}
DIM_KEYS.forEach(k => {
  const num = document.getElementById('num-' + k);
  const apply = () => {
    const v = parseFloat(num.value.replace(',', '.'));
    if (isFinite(v)) commitDim(k, unitToCm(v)); else syncDimInputs();
    num.value = cmToUnit(state[k]);
  };
  num.addEventListener('change', apply);
  num.addEventListener('keydown', ev => { if (ev.key === 'Enter') { apply(); num.select(); } });
  num.addEventListener('focus', () => num.select());
});
document.querySelectorAll('.dim-step').forEach(b => {
  b.addEventListener('click', () => {
    const k = b.dataset.dimstep;
    commitDim(k, state[k] + Number(b.dataset.dir) * (dimUnit === 'mm' ? 1 : 1)); // 1 cm per click
  });
});
document.querySelectorAll('.unit-btn').forEach(b => {
  b.addEventListener('click', () => {
    dimUnit = b.dataset.unit;
    setActiveGroup('.unit-btn', b, ['active', 'bg-studio-800', 'text-white'], ['bg-studio-900', 'text-slate-400']);
    DIM_KEYS.forEach(k => { document.getElementById('num-' + k).value = cmToUnit(state[k]); });
    syncDimInputs();
  });
});

// Front style
document.querySelectorAll('.front-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    // picking a room style loads that style's default model (size, bench, heater)
    selectModel(STYLE_DEFAULT_PRESET[btn.dataset.front]);   // selectModel also moves the door to a side the model's plan has (else the door and heater overlapped, 2026-12-10)
  });
});

// Door alignment
document.querySelectorAll('.doorpos-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.doorpos-btn', btn, ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
    state.doorPos = btn.dataset.doorpos;
    buildSauna();
    renderVariantRow();
  });
});

// Wall wood species (Aspen, Western Red Cedar, Hemlock)
document.querySelectorAll('.species-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.species-btn', btn);
    state.species = btn.dataset.species;
    buildSauna();
  });
});

// Bench wood species (Aspen, Western Red Cedar, Hemlock)
document.querySelectorAll('.benchwood-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.benchwood-btn', btn, ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
    state.benchWood = btn.dataset.benchwood;
    buildSauna();
  });
});

// SAWO Bench interior style (Classic, Wave, Piano)
document.querySelectorAll('.bstyle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.bstyle-btn', btn);
    state.benchStyle = btn.dataset.bstyle;
    buildSauna();
  });
});

// Bench layout
document.querySelectorAll('.bench-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setBenchFamily(RL_FAMILY[btn.dataset.bench]);   // same as the Bench layout row in the Room tab: real SAWO model if one exists, else custom
  });
});

// Air vent: shown, wall and spot on that wall
document.querySelectorAll('.ventwall-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.ventwall-btn', btn, ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
    state.ventWall = btn.dataset.ventwall;
    state.ventShift = 0;
    document.getElementById('inp-vent-shift').value = 0;
    buildSauna();
  });
});
document.getElementById('inp-vent-shift').addEventListener('input', e => {
  state.ventShift = Number(e.target.value);
  buildSauna();
});
document.getElementById('inp-vent-toggle').addEventListener('change', e => {
  state.ventShow = e.target.checked;
  buildSauna();
});

// Sauna light: wall and spot on that wall
document.querySelectorAll('.lampwall-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.lampwall-btn', btn, ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
    state.lampWall = btn.dataset.lampwall;
    state.lampShift = 0;
    document.getElementById('inp-lamp-shift').value = 0;
    buildSauna();
  });
});
// Backrest LED backlight: on / off rebuilds (brightness / aura are fixed: state.backLedLevel 60, backLedAura 50)
document.getElementById('inp-backled-toggle').addEventListener('change', e => {
  state.backLed = e.target.checked;
  buildSauna();
});
document.getElementById('inp-lamp-toggle').addEventListener('change', e => {   // Light Position switch: light fitting on the wall or not
  state.lampShow = e.target.checked;
  buildSauna();
});
document.getElementById('inp-lamp-shift').addEventListener('input', e => {
  state.lampShift = Number(e.target.value);
  buildSauna();
});

// Sauna light: shade finish, on / off, brightness
const LAMP_ON = ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], LAMP_OFF = ['bg-studio-900', 'border-studio-700', 'text-slate-400'];
document.querySelectorAll('.lamp-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.lamp-btn', btn, LAMP_ON, LAMP_OFF);
    state.lampFinish = btn.dataset.lamp;
    buildSauna();
  });
});
document.getElementById('inp-led-toggle').addEventListener('change', e => {
  state.ledOn = e.target.checked;
  buildSauna();
});
document.getElementById('inp-led-dim').addEventListener('input', e => {
  state.ledIntensity = Number(e.target.value);
  document.getElementById('val-led').textContent = state.ledIntensity;
  buildSauna();
});

// Door handle finish
const setHandleSwatch = key => document.querySelectorAll('.hfin-btn').forEach(b => b.setAttribute('aria-pressed', b.dataset.handle === key));
document.querySelectorAll('.hfin-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setHandleSwatch(btn.dataset.handle);
    state.handleFinish = btn.dataset.handle;
    buildSauna();
  });
});

// Sauna stone style (rounded default / split)
document.querySelectorAll('.stone-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.stone-btn', btn, ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
    state.stoneStyle = btn.dataset.stone;
    buildSauna();
  });
});

// SAWO Heater series filter & position
document.querySelectorAll('.hseries-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.hseries-btn', btn, ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
    state.heaterSeriesFilter = btn.dataset.hseries;
    renderHeaterList();
  });
});

document.querySelectorAll('.hpos-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.hpos-btn', btn, ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
    state.heaterPos = btn.dataset.hpos;
    buildSauna();
  });
});

// Viewport overlays & cameras
document.getElementById('chk-cutaway').addEventListener('change', e => {
  state.cutaway = e.target.checked;
  buildSauna();
});
// Shadows on / off (viewport switch). Only the studio key light casts shadows; materials are recompiled so the change shows at once.
function applyShadows() {
  const on = state.shadows !== false;
  renderer.shadowMap.enabled = on;
  dirLight.castShadow = on;
  scene.traverse(o => {
    if (!o.material) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.needsUpdate = true; });
  });
}
document.getElementById('chk-shadows').addEventListener('change', e => {
  state.shadows = e.target.checked;
  applyShadows();
});
applyShadows();                                   // start with the default (on)
// CAD dimensions: off after loading (user 2026-12-10); turning them on replays the grow-in animation (cad-dimensions.js)
document.getElementById('chk-dims').addEventListener('change', e => {
  state.showDims = e.target.checked;
  if (state.showDims && typeof dimReplayIntro === 'function') dimReplayIntro();
  buildSauna();
});
document.querySelectorAll('.cam-btn').forEach(btn => {
  btn.addEventListener('click', () => setCameraPreset(btn.dataset.cam));
});

// Reset button
document.getElementById('btn-reset').addEventListener('click', () => {
  Object.assign(state, {
    preset: 'G1922', width: 223, depth: 185, height: 212,
    frontStyle: 'glasswall', doorPos: 'center', orientation: 'horizontal', sideWindow: 'none', stoneStyle: 'split',
    species: 'hemlock', benchWood: 'aspen', benchStyle: 'classic', benchLayout: 'llower',
    shadows: true, ledOn: false, lampShow: false, backLed: true, backLedLevel: 60, backLedAura: 50, ledIntensity: 85, lampFinish: 'golden', lampWall: 'auto', lampShift: 0, ventShow: false, ventWall: 'auto', ventShift: 0, handleFinish: 'natural', heaterId: 'sawo30_nb', heaterSeriesFilter: 'all', heaterPos: 'auto',
    cutaway: false, showDims: false, cameraMode: 'orbit', planCode: null,
    accSet: 'none', accVariant: 'natural', accHidden: {}, accMoved: {}, accRot: {}, heaterMove: null, heaterGuard: false, heaterFinish: 'steel', nordexFinish: 'black',
    scenery: 'studio', doorOpen: false
  });
  document.getElementById('inp-width').value = 223;
  document.getElementById('inp-depth').value = 185;
  document.getElementById('inp-height').value = 212;
  document.getElementById('preset-active-label').textContent = '1922RL Glass';
  document.getElementById('inp-led-toggle').checked = true;
  document.getElementById('inp-led-dim').value = 85;
  document.getElementById('val-led').textContent = 85;
  setActiveGroup('.lamp-btn', document.querySelector('.lamp-btn[data-lamp="golden"]'), LAMP_ON, LAMP_OFF);
  setActiveGroup('.lampwall-btn', document.querySelector('.lampwall-btn[data-lampwall="auto"]'), LAMP_ON, LAMP_OFF);
  setActiveGroup('.ventwall-btn', document.querySelector('.ventwall-btn[data-ventwall="auto"]'), LAMP_ON, LAMP_OFF);
  document.getElementById('inp-vent-shift').value = 0;
  document.getElementById('inp-vent-toggle').checked = false;
  document.getElementById('inp-led-toggle').checked = false;
  document.getElementById('inp-lamp-toggle').checked = false;
  document.getElementById('inp-backled-toggle').checked = true;
  syncFixtureSubs();
  setHandleSwatch('natural');
  document.getElementById('inp-lamp-shift').value = 0;
  document.getElementById('chk-cutaway').checked = false;
  document.getElementById('chk-dims').checked = false;
  document.getElementById('chk-shadows').checked = true;
  applyShadows();
  setActiveGroup('.stone-btn', document.querySelector('.stone-btn[data-stone="split"]'), ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
  setActiveGroup('.doorpos-btn', document.querySelector('.doorpos-btn[data-doorpos="center"]'), ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
  applyPreset('G1922');
  if (typeof renderAccessoryUI === 'function') renderAccessoryUI();
  if (typeof applyScenery === 'function') { renderSceneryUI(); applyScenery(); }
  setCameraPreset('orbit');
});

// BOM Modal actions
document.getElementById('btn-open-bom').addEventListener('click', openBomModal);
document.getElementById('btn-close-bom').addEventListener('click', () => {
  document.getElementById('bom-modal').classList.add('hidden');
  document.getElementById('bom-modal').classList.remove('flex');
});
document.getElementById('bom-modal').addEventListener('click', e => {
  if (e.target.id === 'bom-modal') {
    document.getElementById('bom-modal').classList.add('hidden');
    document.getElementById('bom-modal').classList.remove('flex');
  }
});

document.getElementById('btn-copy-spec').addEventListener('click', () => {
  const bom = generateBomData();
  const text = [
    `SAWO SAUNA ROOM SPECIFICATION`,
    `Sauna Room Type: ${bom.summary.roomType} (${bom.summary.dimensionsCm})`,
    `Wall Timber: ${bom.summary.wallTimber} | Bench Timber: ${bom.summary.benchTimber}`,
    `Heater: ${bom.summary.heaterSpec}`,
    `Effective Thermal Volume: ${bom.summary.effectiveVolumeM3} m³`,
    `--- SAWO BILL OF MATERIALS ---`,
    ...bom.items.map(i => `• ${i.category}: ${i.item} — ${i.qty}`)
  ].join('\n');

  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);

  const fb = document.getElementById('copy-feedback');
  fb.style.opacity = '1';
  setTimeout(() => { fb.style.opacity = '0'; }, 2400);
});

document.getElementById('btn-download-json').addEventListener('click', () => {
  const bom = generateBomData();
  const blob = new Blob([JSON.stringify(bom, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sawo-sauna-spec-${state.width}x${state.depth}x${state.height}.json`;
  a.click();
  URL.revokeObjectURL(url);
});

// Fixtures tab: a switch's sliders / buttons show only while that switch is on (Backrest LED, Sauna Light, Light Position + Shade Finish, Air Vent)
function syncFixtureSubs() {
  document.querySelectorAll('[data-fx-sub]').forEach(el => {
    const t = document.getElementById(el.dataset.fxSub);
    el.classList.toggle('hidden', !(t && t.checked));
  });
}
document.querySelectorAll('[data-fx-sub]').forEach(el => {
  const t = document.getElementById(el.dataset.fxSub);
  if (t) t.addEventListener('change', syncFixtureSubs);
});
syncFixtureSubs();


// Telemetry minimize / maximize (toolbar button) and Copy details (info card)
(function initInfoCardActions() {
  const card = document.getElementById('info-card'), tog = document.getElementById('btn-info-toggle');
  if (card && tog) tog.addEventListener('click', () => {
    const min = !card.classList.contains('is-min');
    card.classList.toggle('is-min', min);
    tog.setAttribute('aria-pressed', String(!min));
  });
  const copy = document.getElementById('btn-copy-details');
  if (copy) copy.addEventListener('click', async () => {
    const t = id => (document.getElementById(id) || {}).textContent || '';
    const lines = [
      'SAWO Sauna Room - ' + t('topview-title').trim(),
      'Heater: ' + t('telem-heater-name').trim() + ' (' + t('safety-badge').trim() + ')',
      'Interior volume: ' + t('telem-raw-vol').trim(),
      'Glass thermal penalty: ' + t('telem-glass-pen').trim(),
      'Effective volume: ' + t('stat-eff-vol').trim(),
      'Heater output: ' + t('stat-heater-kw').trim(),
      'Capacity: ' + t('stat-capacity').trim(),
      'Est. heat-up (80C): ' + t('telem-heatup').trim(),
    ].join('\n');
    const label = copy.querySelector('span'), old = label.textContent;
    try { await navigator.clipboard.writeText(lines); label.textContent = 'Copied'; }
    catch (e) {
      const ta = document.createElement('textarea'); ta.value = lines; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); label.textContent = 'Copied'; } catch (_) { label.textContent = 'Copy failed'; }
      ta.remove();
    }
    setTimeout(() => { label.textContent = old; }, 1400);
  });
})();
