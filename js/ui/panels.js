/* js/ui/panels.js
 * UI: heater list, telemetry card, BOM and SAWO spec sheet.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 8. UI SYNCHRONIZATION, HEATER LIST & SAWO SPEC SHEET
// =========================================================================
// Heater switch in the Fixtures menu (the Heaters menu is hidden). Kept in step by renderHeaterList().
const FX_HEATER_ON = ['active', 'bg-studio-800', 'border-cedar-500/70', 'text-white'], FX_HEATER_OFF = ['bg-studio-900', 'border-studio-700', 'text-slate-400'];
document.getElementById('chk-heaterguard').addEventListener('change', e => {
  state.heaterGuard = e.target.checked;
  buildSauna();
});
document.querySelectorAll('.fxheater-btn').forEach(btn => btn.addEventListener('click', () => {
  state.heaterId = btn.dataset.fxheater;
  if (['sawo30_corner_nb', 'towernb_corner'].includes(state.heaterId) && state.heaterPos !== 'right') {      // the default camera sees the right back corner, not the left one
    const right = document.querySelector('.hpos-btn[data-hpos=right]');
    if (right && !right.disabled) right.click();
  }
  renderHeaterList();
  buildSauna();
}));

document.querySelectorAll('.fxfinish-btn').forEach(btn => btn.addEventListener('click', () => {
  state[finishKey()] = btn.dataset.fxfinish;
  renderHeaterList();
  buildSauna();
}));

const finishKey = () => state.heaterId === 'nordex_floor' ? 'nordexFinish' : 'heaterFinish';

// Compact rooms come with their own heater: the Heaters menu is disabled for them (user, 2026-12-09)
function syncHeaterTab() {
  const compact = state.frontStyle === 'compact', tab = document.querySelector('.rail-tab[data-tab="interior"]');
  if (!tab) return;
  tab.disabled = compact;
  tab.classList.toggle('rail-disabled', compact);
  tab.title = compact ? 'Heaters (compact rooms come with their own heater)' : 'Heaters';
  if (compact && flyTab === 'interior' && !document.getElementById('flyout').classList.contains('hidden')) document.querySelector('.rail-tab[data-tab="shell"]').click();
}

const FX_BLACK_PHOTO = ['nordex_floor', 'sawo30_nb', 'sawo30_wall_nb', 'sawo30_corner_nb', 'aries_corner_nb'];   // heaters with a black-finish photo in assets/images/heaters/

function renderHeaterList() {
  const eng = computeEngineering();
  document.querySelectorAll('.fxheater-btn').forEach(btn => {
    const on = btn.dataset.fxheater === state.heaterId;
    btn.classList.remove(...(on ? FX_HEATER_OFF : FX_HEATER_ON));
    btn.classList.add(...(on ? FX_HEATER_ON : FX_HEATER_OFF));
  });
  document.getElementById('fx-finish-row').classList.toggle('hidden', !['sawo30_nb', 'sawo30_corner_nb', 'sawo30_wall_nb', 'aries_corner_nb', 'nordex_floor'].includes(state.heaterId));   // two finishes
  document.querySelectorAll('.fxfinish-btn').forEach(btn => {
    btn.setAttribute('aria-pressed', btn.dataset.fxfinish === state[finishKey()]);
  });
  const onBtn = document.querySelector(`.fxheater-btn[data-fxheater="${state.heaterId}"]`);
  document.getElementById('fx-finish-for').textContent = onBtn ? onBtn.textContent.trim() : '';
  // big photo of the selected heater (black photo when the Black finish is chosen and one exists)
  const prevImg = document.getElementById('heater-preview');
  if (prevImg) {
    const black = state[finishKey()] === 'black' && FX_BLACK_PHOTO.includes(state.heaterId);
    const src = `assets/images/heaters/${state.heaterId}${black ? '-black' : ''}.webp`;
    if (!prevImg.src.endsWith(src)) prevImg.src = src;
    document.getElementById('heater-preview-name').textContent = (onBtn ? onBtn.textContent.trim() : '') + (black ? ' · Black' : '');
  }
  const guardRow = document.getElementById('fx-guard-row');      // Heater Guard Rail: SAWO30 Round only
  if (guardRow) {
    guardRow.classList.toggle('hidden', state.heaterId !== 'sawo30');
    document.getElementById('chk-heaterguard').checked = !!state.heaterGuard;
  }
  const containerEl = document.getElementById('sawo-heater-list');
  document.getElementById('rec-kw-pill').textContent = `Rec: ${eng.recommendedKw.toFixed(1)} kW`;

  const filtered = SAWO_HEATERS.filter(h =>
    state.heaterSeriesFilter === 'all' || h.series === state.heaterSeriesFilter
  );

  containerEl.innerHTML = filtered.map(h => {
    const isSelected = h.id === state.heaterId;
    const isCompatible = h.maxKw >= eng.recommendedKw - 0.5 && h.minKw <= eng.recommendedKw + 1.5;
    return `
      <button data-hid="${h.id}" class="heater-item-btn w-full p-2.5 rounded-xl border text-left transition ${
        isSelected
          ? 'border-cedar-500/80 bg-cedar-500/10'
          : 'border-studio-700 bg-studio-900/60 hover:border-studio-600'
      }">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-1.5 min-w-0">
            <span class="text-xs font-semibold text-white truncate">${h.name}</span>
            <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-studio-800 text-slate-300 border border-studio-700 shrink-0">${h.series}</span>
          </div>
          <span class="text-[10px] font-mono shrink-0 ${isCompatible ? 'text-emerald-400' : 'text-amber-400'}">
            ${h.minKw}–${h.maxKw} kW
          </span>
        </div>
      </button>
    `;
  }).join('');

  containerEl.querySelectorAll('.heater-item-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      state.heaterId = btn.dataset.hid;
      renderHeaterList();
      buildSauna();
    });
  });
}

function cmToFeetInches(cm) {
  const totalInches = Math.round(cm / 2.54);
  const ft = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${ft}'${inches}"`;
}

function updateTelemetryUI(eng) {
  if (typeof syncDimInputs === 'function') syncDimInputs();
  document.getElementById('dim-imperial-badge').textContent =
    `${cmToFeetInches(state.width)} × ${cmToFeetInches(state.depth)} × ${cmToFeetInches(state.height)}`;

  document.getElementById('stat-eff-vol').textContent = `${eng.effectiveVolume.toFixed(1)} m³`;
  document.getElementById('stat-heater-kw').textContent = `${eng.activeHeaterKw.toFixed(1)} kW`;
  document.getElementById('stat-capacity').textContent = eng.capacityLabel;

  const badge = document.getElementById('safety-badge');
  if (eng.kwMatched) {
    badge.className = 'inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30';
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>Matched (${eng.activeHeaterKw.toFixed(1)} kW)`;
  } else {
    badge.className = 'inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30';
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>Need ~${eng.recommendedKw.toFixed(1)} kW`;
  }

  document.getElementById('telem-species').textContent = WOOD_SPECIES[state.species].name;
  document.getElementById('telem-heater-name').textContent = `${eng.selectedHeater.name} (${eng.activeHeaterKw}kW)`;
  document.getElementById('telem-raw-vol').textContent = `${eng.rawVolume.toFixed(2)} m³`;
  document.getElementById('telem-glass-pen').textContent = `+${eng.glassPenalty.toFixed(2)} m³`;
  document.getElementById('telem-heatup').textContent = `~${eng.heatUpMins} mins`;
}

function generateBomData() {
  const eng = computeEngineering();
  const { W, D, H, glassArea, activeHeaterKw, selectedHeater, benchLinearM, resolvedHeaterSide } = eng;
  const speciesName = WOOD_SPECIES[state.species].name;
  const benchWoodName = WOOD_SPECIES[state.benchWood].name;

  const grossWallCeilingArea = (2 * W * H) + (2 * D * H) + (W * D);
  const netCladdingArea = Math.max(4, grossWallCeilingArea - glassArea) * 1.12;
  const claddingLinearMeters = Math.ceil(netCladdingArea * 10.5);
  const benchLinearTotal = Math.ceil(benchLinearM * (state.benchLayout === 'straight1' ? 6 : 11) * 1.10);
  const framingMeters = Math.ceil(((W + D) * 4 + ((W + D) * 2 / 0.6) * H) * 1.10);
  const insulationArea = Math.ceil(netCladdingArea);

  return {
    summary: {
      roomType: state.frontStyle === 'glasswall' ? 'SAWO Glass Front Sauna Room' : 'SAWO Standard Sauna Room',
      dimensionsCm: `${state.width} × ${state.depth} × ${state.height} cm`,
      wallTimber: speciesName,
      benchTimber: `${benchWoodName} (${state.benchStyle.toUpperCase()} Design)`,
      heaterSpec: `SAWO ${selectedHeater.name} — ${activeHeaterKw.toFixed(1)} kW (${resolvedHeaterSide.toUpperCase()})`,
      effectiveVolumeM3: Number(eng.effectiveVolume.toFixed(2)),
    },
    items: [
      {
        category: 'SAWO Wall & Ceiling Panels',
        item: `SAWO ${speciesName} Tongue & Groove Cladding (${state.orientation})`,
        qty: `${claddingLinearMeters} lin. m`,
        notes: `Covers ${netCladdingArea.toFixed(1)} m² net interior walls & ceiling (+12% cut allowance)`
      },
      {
        category: 'SAWO Bench & Backrest Set',
        item: `SAWO ${benchWoodName} ${state.benchStyle.toUpperCase()} Benches + 3-Slat Backrest + Duckboard`,
        qty: `${benchLinearTotal} lin. m`,
        notes: `${state.benchLayout.toUpperCase()} layout · Includes matching wooden heater guardrail`
      },
      {
        category: 'Sauna Room Wall Structure',
        item: 'Kiln-Dried Spruce Framing (45×70 mm) + 50mm Sauna Insulation & Aluminum Foil',
        qty: `${insulationArea} m²`,
        notes: `${framingMeters} lin. m framing studs with sealed vapor barrier`
      },
      {
        category: 'Tempered Safety Glazing',
        item: state.frontStyle === 'glasswall'
          ? `SAWO 8mm Clear Tempered Glass Front Wall + Hinged Door (${state.width}×${state.height} cm)`
          : `SAWO 8mm Clear Tempered Glass Door (68×${Math.min(192, state.height - 12)} cm) + Wooden Handle`,
        qty: `${glassArea.toFixed(2)} m²`,
        notes: state.sideWindow !== 'none' ? `Includes ${state.sideWindow} side window panel` : 'Includes magnetic door catch & hinges'
      },
      {
        category: 'SAWO Electric Heater',
        item: `SAWO ${selectedHeater.name} (${selectedHeater.series} Series) — ${activeHeaterKw.toFixed(1)} kW`,
        qty: '1 Unit',
        notes: `${selectedHeater.desc} · Placed Front-${resolvedHeaterSide.toUpperCase()}`
      },
      {
        category: 'SAWO Kivistone Mass',
        item: 'SAWO Olivine Diabase Sauna Stones (5–10 cm)',
        qty: `${selectedHeater.stonesKg} kg`,
        notes: `${Math.ceil(selectedHeater.stonesKg / 20)} boxes × 20 kg`
      },
      {
        category: 'Controls & Accessories',
        item: 'SAWO Saunova 2.0 Digital Control + Sauna Light with Wooden Shade',
        qty: '1 Set',
        notes: `Slatted wall light shade, ${SAUNA_LIGHT_FINISHES[state.lampFinish].name} finish`
      },
      ...(typeof ACC_SETS !== 'undefined' && ACC_SETS[state.accSet] ? [{
        category: 'SAWO Accessory Set',
        item: `${ACC_SETS[state.accSet].name}${state.accVariant === 'black' && ACC_SETS[state.accSet].img.black ? ' — Black finish' : ''}`,
        qty: '1 Set',
        notes: accItemList().join(', ') || 'No items selected'
      }] : [])
    ]
  };
}

function openBomModal() {
  const bom = generateBomData();
  const body = document.getElementById('bom-body');

  body.innerHTML = `
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-studio-950 p-3 rounded-xl border border-studio-800">
      <div>
        <div class="text-[10px] text-slate-400">SAWO Sauna Room</div>
        <div class="font-mono font-semibold text-white mt-0.5">${bom.summary.dimensionsCm}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400">SAWO Timber</div>
        <div class="font-semibold text-cedar-400 mt-0.5">${bom.summary.wallTimber} / ${WOOD_SPECIES[state.benchWood].name}</div>
      </div>
      <div>
        <div class="text-[10px] text-slate-400">SAWO Heater</div>
        <div class="font-mono font-semibold text-white mt-0.5">${bom.summary.heaterSpec}</div>
      </div>
    </div>

    <div class="overflow-x-auto border border-studio-800 rounded-xl">
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="bg-studio-950/90 text-slate-400 border-b border-studio-800 text-[11px]">
            <th class="py-2.5 px-3 font-medium">SAWO Component</th>
            <th class="py-2.5 px-3 font-medium">Specification</th>
            <th class="py-2.5 px-3 font-medium text-right">Quantity</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-studio-800/70">
          ${bom.items.map(row => `
            <tr class="hover:bg-studio-850/60">
              <td class="py-2.5 px-3 font-medium text-slate-200 align-top whitespace-nowrap">${row.category}</td>
              <td class="py-2.5 px-3 align-top">
                <div class="text-slate-200">${row.item}</div>
                <div class="text-[11px] text-slate-400 mt-0.5">${row.notes}</div>
              </td>
              <td class="py-2.5 px-3 font-mono font-semibold text-cedar-400 text-right align-top whitespace-nowrap">${row.qty}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  const modal = document.getElementById('bom-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}
