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
function renderPresetGrid() {
  document.getElementById('preset-heading').textContent = STYLE_LABEL[state.frontStyle] || 'Models';
  const grid = document.getElementById('preset-grid');
  grid.innerHTML = '';
  Object.entries(SAWO_PRESETS).filter(([, p]) => p.style === state.frontStyle).forEach(([key, p]) => {
    const b = document.createElement('button');
    b.dataset.preset = key;
    b.className = key === state.preset ? PRESET_ON : PRESET_OFF;
    b.innerHTML = `<div class="text-xs font-semibold text-white">${p.label}</div><div class="text-[10px] font-mono text-slate-400">${p.width} × ${p.depth} × ${p.height} cm</div>`;
    b.addEventListener('click', () => applyPreset(key));
    grid.appendChild(b);
  });
}
function applyPreset(key) {
  const p = SAWO_PRESETS[key];
  if (!p) return;
  state.preset = key;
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
let dimUnit = 'mm';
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
    applyPreset(STYLE_DEFAULT_PRESET[btn.dataset.front]);
  });
});

// Door alignment
document.querySelectorAll('.doorpos-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.doorpos-btn', btn, ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-400']);
    state.doorPos = btn.dataset.doorpos;
    buildSauna();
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
    setActiveGroup('.bench-btn', btn, ['active', 'bg-cedar-500/10', 'border-cedar-500/80', 'text-white'], ['bg-studio-900', 'border-studio-700', 'text-slate-300']);
    state.benchLayout = btn.dataset.bench;
    buildSauna();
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
// Backrest LED backlight: on / off rebuilds; brightness is live (no rebuild)
document.getElementById('inp-backled-toggle').addEventListener('change', e => {
  state.backLed = e.target.checked;
  buildSauna();
});
document.getElementById('inp-backled-dim').addEventListener('input', e => {
  state.backLedLevel = Number(e.target.value);
  document.getElementById('val-backled').textContent = state.backLedLevel;
  applyBackLed();
});
document.getElementById('inp-backled-aura').addEventListener('input', e => {
  state.backLedAura = Number(e.target.value);
  document.getElementById('val-backled-aura').textContent = state.backLedAura;
  applyBackLed();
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
document.querySelectorAll('.handle-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    setActiveGroup('.handle-btn', btn, LAMP_ON, LAMP_OFF);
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
applyShadows();                                   // start with the default (off)
document.getElementById('chk-dims').addEventListener('change', e => {
  state.showDims = e.target.checked;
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
    shadows: false, ledOn: false, lampShow: false, backLed: true, backLedLevel: 70, backLedAura: 60, ledIntensity: 85, lampFinish: 'golden', lampWall: 'auto', lampShift: 0, ventShow: false, ventWall: 'auto', ventShift: 0, handleFinish: 'natural', heaterId: 'sawo30_nb', heaterSeriesFilter: 'all', heaterPos: 'auto',
    cutaway: false, showDims: true, cameraMode: 'orbit',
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
  document.getElementById('inp-backled-dim').value = 70;
  document.getElementById('val-backled').textContent = 70;
  document.getElementById('inp-backled-aura').value = 60;
  document.getElementById('val-backled-aura').textContent = 60;
  setActiveGroup('.handle-btn', document.querySelector('.handle-btn[data-handle="natural"]'), LAMP_ON, LAMP_OFF);
  document.getElementById('inp-lamp-shift').value = 0;
  document.getElementById('chk-cutaway').checked = false;
  document.getElementById('chk-dims').checked = true;
  document.getElementById('chk-shadows').checked = false;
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
