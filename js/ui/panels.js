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
function pickHeater(id) {
  state.heaterId = id;
  if (['sawo30_corner_nb', 'towernb_corner'].includes(state.heaterId) && state.heaterPos !== 'right') {      // the default camera sees the right back corner, not the left one
    const right = document.querySelector('.hpos-btn[data-hpos=right]');
    if (right && !right.disabled) right.click();
  }
  renderHeaterList();
  buildSauna();
}
document.querySelectorAll('.fxheater-btn').forEach(btn => btn.addEventListener('click', () => pickHeater(btn.dataset.fxheater)));
document.getElementById('heater-see-all').addEventListener('click', () => {      // Room tab -> Heaters tab (every heater with its fit note)
  const tab = document.querySelector('.rail-tab[data-tab="interior"]'); if (tab) tab.click();
});
document.getElementById('heater-all-list').addEventListener('click', e => {      // Heaters tab: every heater of the room kind, fitting or not
  const b = e.target.closest('.fxall-btn'); if (b) pickHeater(b.dataset.allheater);
});

document.querySelectorAll('.fxfinish-btn').forEach(btn => btn.addEventListener('click', () => {
  state[finishKey()] = btn.dataset.fxfinish;
  renderHeaterList();
  buildSauna();
}));

const finishKey = () => state.heaterId === 'nordex_floor' ? 'nordexFinish' : 'heaterFinish';

// The Heaters menu used to be disabled for the compact rooms (user, 2026-12-09); since 2026-12-10 they have their own pair of heaters
// (Helius Mini NS / Helius NS, picked under Room Dimensions) and the menu shows the photo of the one in use, so it stays enabled.
function syncHeaterTab() {
  const tab = document.querySelector('.rail-tab[data-tab="interior"]');
  if (!tab) return;
  tab.disabled = false;
  tab.classList.remove('rail-disabled');
  tab.title = 'Heaters';
}

const FX_BLACK_PHOTO = ['nordex_floor', 'sawo30_nb', 'sawo30_wall_nb', 'sawo30_corner_nb', 'aries_corner_nb'];   // heaters with a black-finish photo in assets/images/heaters/

// SAWO sauna calculator (user 2026-12-10). Room tab, under Room Dimensions: only the heaters that FIT the room (like the website calculator).
// Heaters tab: EVERY heater of the room kind, the fitting ones first, each with a note, all selectable so any of them can be previewed.
// "Fits" = sawoHeaterFit (js/core/engineering.js). Compact rooms offer only the compact pair (hes_mn / helius_ns), the other rooms never do.
function renderHeaterFit(eng) {
  const v = eng.effectiveVolume.toFixed(1), raw = eng.rawVolume.toFixed(1), compact = state.frontStyle === 'compact';
  const vol = sawoRound1(eng.effectiveVolume);
  let fitting = 0, total = 0, selInfo = null;
  const info = h => {
    const f = sawoHeaterFit(h, eng.effectiveVolume, eng.recommendedKw, compact);
    const big = !f.fits && vol > Math.max(...h.kwRange.map(k => sawoKwRange(k, h).max));     // room above every size's range: the heater is too small
    // Say it is the HEATER's power that does not match (user 2026-12-10: "Too small for room" read as "the room is too small")
    const kwMax = Math.max(...h.kwRange), kwMin = Math.min(...h.kwRange), need = eng.recommendedKw.toFixed(1);
    const text = f.fits ? `✓ Fits · ${f.kw.toFixed(1)} kW` : big ? `Too weak · max ${kwMax} kW` : `Too strong · min ${kwMin} kW`;
    const tip = f.fits ? `Fits this room: ${f.sizes.map(k => k.toFixed(1)).join(' / ')} kW`
      : big ? `Not powerful enough: its biggest size is ${kwMax} kW, this room (${v} m³) needs about ${need} kW` : `Too powerful: its smallest size is ${kwMin} kW, too much for this room (${v} m³, about ${need} kW)`;
    return { f, big, text, tip };
  };
  // ---- Room tab: only the fitting heaters (the chosen one stays, marked, so the room never shows an empty selection)
  document.querySelectorAll('.fxheater-btn').forEach(btn => {
    const h = SAWO_HEATERS.find(x => x.id === btn.dataset.fxheater);
    let badge = btn.querySelector('.fx-fit');
    if (!h) { if (badge) badge.remove(); return; }
    if (!badge) { badge = document.createElement('em'); badge.className = 'fx-fit'; btn.appendChild(badge); }
    const i = info(h), sel = btn.dataset.fxheater === state.heaterId, otherKind = !!h.compactOnly !== compact;
    if (!otherKind) { total++; if (i.f.fits) fitting++; }
    btn.hidden = otherKind || (!i.f.fits && !sel);
    btn.style.order = i.f.fits ? 0 : 1;
    btn.classList.toggle('nofit', !i.f.fits);
    badge.textContent = i.text; badge.classList.toggle('ok', i.f.fits); btn.title = i.tip;
  });
  // ---- Heaters tab: all heaters of the room kind
  const list = document.getElementById('heater-all-list');
  const kind = compact ? 'compact' : 'std';
  if (list.dataset.kind !== kind) {             // build the tiles once per room kind; later calls only update them (no image flicker on every slider tick)
    list.dataset.kind = kind;
    list.innerHTML = SAWO_HEATERS.filter(h => !!h.compactOnly === compact && document.querySelector(`.fxheater-btn[data-fxheater="${h.id}"]`)).map(h =>
      `<button type="button" class="fxall-btn" data-allheater="${h.id}"><img src="assets/images/heaters/${h.id}.webp" alt="" loading="lazy" /><span>${h.name.replace(/^SAWO /, '').replace(/ \(HES-MN\)/, '')}</span><em class="fx-fit"></em></button>`).join('');
  }
  list.querySelectorAll('.fxall-btn').forEach(btn => {
    const h = SAWO_HEATERS.find(x => x.id === btn.dataset.allheater), i = info(h), sel = h.id === state.heaterId;
    if (sel) selInfo = { h, f: i.f, big: i.big };
    btn.style.order = i.f.fits ? 0 : 1;
    btn.classList.toggle('nofit', !i.f.fits);
    btn.classList.toggle('sel', sel);
    btn.setAttribute('aria-pressed', sel);
    btn.title = i.tip;
    const em = btn.querySelector('.fx-fit'); em.textContent = i.text; em.classList.toggle('ok', i.f.fits);
  });
  // note about the chosen heater when it does not suit the room (it can still be previewed)
  const sNote = document.getElementById('heater-sel-note');
  if (sNote) {
    const bad = selInfo && !selInfo.f.fits;
    sNote.hidden = !bad;
    if (bad) sNote.innerHTML = `<b>${selInfo.h.name}</b> is <b>${selInfo.big ? 'not powerful enough' : 'too powerful'}</b> for this room (${v} m³): its sizes ${selInfo.h.kwRange.map(k => k.toFixed(1)).join(' / ')} kW cover ${Math.min(...selInfo.h.kwRange.map(k => sawoKwRange(k, selInfo.h).min))}–${Math.max(...selInfo.h.kwRange.map(k => sawoKwRange(k, selInfo.h).max))} m³. It is shown so you can see how it looks.`;
  }
  const cNote = document.getElementById('heater-compact-note');
  if (cNote) cNote.hidden = !compact;
  const roomText = compact
    ? `Room <b>${raw} m³</b>`
    : `Room <b>${raw} m³</b>${eng.glassPenalty > 0.05 ? `, <b>${v} m³</b> with glass` : ''}`;
  const note = document.getElementById('heater-fit-note');
  if (note) note.innerHTML = !compact && eng.roomTooBig
    ? `Room <b>${v} m³</b> (incl. glass) is larger than one SAWO heater covers (max 18 m³). Ask SAWO about two heaters.`
    : `${roomText}${compact ? '' : `: SAWO recommends <b>${eng.recommendedKw.toFixed(1)} kW</b>`}. Showing the <b>${fitting}</b> of ${total} heaters that fit.`;
  const allNote = document.getElementById('heater-all-note');
  if (allNote) allNote.innerHTML = `${roomText}${compact ? '' : `, SAWO recommends <b>${eng.recommendedKw.toFixed(1)} kW</b>`}. <b>${fitting}</b> of ${total} heaters fit this room (shown first). Pick any to see how it looks.`;
}
// Compact rooms use one of two hidden heaters by room size (user 2026-12-10): keep the chosen one while it fits, else take the first that does
// (Helius Mini NS before Helius NS). Called first in renderHeaterList, so the sliders / presets that call it rebuild with the right heater.
let autoPickKey = '';
function autoPickCompactHeater() {
  if (state.frontStyle !== 'compact') { autoPickKey = ''; return; }
  const key = [state.width, state.depth, state.height].join('|');
  if (key === autoPickKey) return;       // same room size: leave a heater the user picked by hand alone (it may not fit, to see how it looks)
  autoPickKey = key;
  const e = computeEngineering();
  const pair = SAWO_HEATERS.filter(h => h.compactOnly);
  const fits = h => sawoHeaterFit(h, e.effectiveVolume, e.recommendedKw, true).fits;
  const cur = pair.find(h => h.id === state.heaterId);
  if (cur && fits(cur)) return;
  const next = pair.find(fits);
  if (next) state.heaterId = next.id;
}
function renderHeaterList() {
  autoPickCompactHeater();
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
  document.getElementById('fx-finish-for').textContent = onBtn ? (onBtn.querySelector('span') || onBtn).textContent.trim() : '';
  // big photo of the selected heater (black photo when the Black finish is chosen and one exists)
  const prevImg = document.getElementById('heater-preview');
  if (prevImg) {
    const black = state[finishKey()] === 'black' && FX_BLACK_PHOTO.includes(state.heaterId);
    const src = `assets/images/heaters/${state.heaterId}${black ? '-black' : ''}.webp`;
    if (!prevImg.src.endsWith(src)) prevImg.src = src;
    document.getElementById('heater-preview-name').textContent = (onBtn ? (onBtn.querySelector('span') || onBtn).textContent.trim() : '') + (black ? ' · Black' : '');
  }
  const guardRow = document.getElementById('fx-guard-row');      // Heater Guard Rail: SAWO30 Round only
  if (guardRow) {
    guardRow.classList.toggle('hidden', state.heaterId !== 'sawo30');
    document.getElementById('chk-heaterguard').checked = !!state.heaterGuard;
  }
  renderHeaterFit(eng);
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
    badge.className = 'ic-badge ok';
    badge.innerHTML = `<i></i>Matched (${eng.activeHeaterKw.toFixed(1)} kW)`;
  } else {
    badge.className = 'ic-badge warn';
    badge.innerHTML = `<i></i>Need ~${eng.recommendedKw.toFixed(1)} kW`;
  }

  document.getElementById('telem-species').textContent = WOOD_SPECIES[state.species].name;
  document.getElementById('telem-heater-name').textContent = eng.selectedHeater.name.replace(/^SAWO /, '');
  const timg = document.getElementById('telem-heater-img'), tsrc = `assets/images/heaters/${state.heaterId}.webp`;
  if (timg && !timg.src.endsWith(tsrc)) timg.src = tsrc;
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
