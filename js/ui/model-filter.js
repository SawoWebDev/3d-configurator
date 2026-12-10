/* js/ui/model-filter.js
 * UI: model filter (user, 2026-12-10). A funnel button in the models card opens an inline panel with toggle chips:
 *   Room type (Standard / Glass / Compact), Door (Left / Centre / Right),
 *   Bench layout (Straight / L-type / Middle L / Side benches / Compact) and People (1-3 / 4-6 / 6+).
 * Chips in one group are OR, groups are AND, so every chip narrows the list. Each chip shows how many models it would leave;
 * a chip that would leave none is greyed out. The panel lists the matching models (all room types); a click loads the model
 * (selectModel in events.js) and, when a door chip is on, turns the door to that side. The model dropdown of the current room
 * type follows the same filters except Room type (renderPresetGrid calls mfMatch).
 * Data: ROOM_MODELS (js/data/room-layouts.js): t type, c code, f plan family, cap capacity text, doors door codes (LS, RS, MIL...).
 * Plain script (not an ES module): shares globals with the other js/ files. Loaded after layout-pick.js, before events.js.
 */
'use strict';

// door side letter of a door code: LS / RS / MS / MD / MIL / LL ...; compact codes carry the model number first ("1310MS")
const mfDoorLetter = code => (String(code).replace(/^\d+/, '')[0] || 'M');
const mfCapOf = m => { const n = parseInt(m.cap, 10); return /\+/.test(m.cap) ? 'large' : n >= 4 ? 'medium' : 'small'; };

const MF_GROUPS = [
  { key: 'type', label: 'Room type', opts: [['standard', 'Standard'], ['glassfront', 'Glass'], ['compact', 'Compact']], get: m => [m.t] },
  { key: 'door', label: 'Door', opts: [['L', 'Left'], ['M', 'Centre'], ['R', 'Right']], get: m => [...new Set((m.doors || []).map(mfDoorLetter))] },
  { key: 'bench', label: 'Bench layout', opts: [['straight', 'Straight'], ['ltype', 'L-type'], ['middle-l', 'Middle L'], ['sides', 'Side benches'], ['compact', 'Compact']],
    get: m => [m.f || 'compact'] },
  { key: 'cap', label: 'People', opts: [['small', '1–3'], ['medium', '4–6'], ['large', '6+']], get: m => [mfCapOf(m)] },
];
const MF = {};
MF_GROUPS.forEach(g => { MF[g.key] = new Set(); });
let mfOpen = false;

const mfActive = () => MF_GROUPS.reduce((n, g) => n + MF[g.key].size, 0);
const mfSig = () => MF_GROUPS.map(g => [...MF[g.key]].sort().join(',')).join('|');
// does model m pass every active group (skip: group keys to ignore)?
function mfMatch(m, ...skip) {
  return MF_GROUPS.every(g => skip.includes(g.key) || !MF[g.key].size || g.get(m).some(v => MF[g.key].has(v)));
}
const mfPresetKey = m => Object.keys(RL_PRESET_MODEL).find(k => RL_PRESET_MODEL[k] === m.id);
const MF_TYPE_ORDER = { standard: 0, glassfront: 1, compact: 2 }, MF_TYPE_SHORT = { standard: 'Standard', glassfront: 'Glass', compact: 'Compact' };
const mfModels = () => ROOM_MODELS.filter(m => mfPresetKey(m))
  .sort((a, b) => MF_TYPE_ORDER[a.t] - MF_TYPE_ORDER[b.t] || a.w * a.d - b.w * b.d || a.c.localeCompare(b.c));
const mfDoorText = m => { const s = new Set((m.doors || []).map(mfDoorLetter)); return ['L', 'M', 'R'].filter(x => s.has(x)).map(x => ({ L: 'Left', M: 'Centre', R: 'Right' })[x]).join(' / '); };

// tile text: 'L/R' when the model has both hands, else the one side
const mfDoorShort = m => { const s = new Set((m.doors || []).map(mfDoorLetter)); return s.has('L') && s.has('R') ? 'L/R' : s.has('L') ? 'Left' : s.has('R') ? 'Right' : 'Centre'; };

function renderModelFilter() {
  const btn = document.getElementById('mf-btn'), panel = document.getElementById('mf-panel'), badge = document.getElementById('mf-badge');
  if (!btn || !panel) return;
  const n = mfActive();
  badge.textContent = n; badge.hidden = !n;
  btn.classList.toggle('on', mfOpen || n > 0);
  btn.setAttribute('aria-expanded', mfOpen);
  panel.hidden = !mfOpen;
  if (!mfOpen) return;
  const all = mfModels(), hits = all.filter(m => mfMatch(m)), curId = rlModelId();
  let html = MF_GROUPS.map(g => '<div class="mf-g"><div class="mf-gl">' + g.label + '</div><div class="mf-chips">' + g.opts.map(([v, label]) => {
    const on = MF[g.key].has(v), cnt = all.filter(m => mfMatch(m, g.key) && g.get(m).includes(v)).length;
    return `<button type="button" class="mf-chip${on ? ' on' : ''}" data-g="${g.key}" data-v="${v}" aria-pressed="${on}"${!cnt && !on ? ' disabled' : ''}>${label}<span class="mf-n">${cnt}</span></button>`;
  }).join('') + '</div></div>').join('');
  html += `<div class="mf-foot"><span><b>${hits.length}</b> of ${all.length} models</span>` + (n ? '<button type="button" class="mf-clear">Clear all</button>' : '') + '</div>';
  html += hits.length
    ? '<div class="mf-res">' + hits.map(m => `<button type="button" class="mf-hit${m.id === curId ? ' on' : ''}" data-id="${m.id}" title="${MF_TYPE_SHORT[m.t]} ${m.c} · ${m.cap} · door ${mfDoorText(m)}"><b>${m.c}</b><small>${({ standard: 'Std', glassfront: 'Glass', compact: 'Compact' })[m.t]} · ${mfDoorShort(m)}</small></button>`).join('') + '</div>'
    : '<div class="mf-none">No SAWO model has all of these. Turn a chip off.</div>';
  panel.innerHTML = html;
}

// loads a model from the results; with a door chip on, the door goes to that side (if the model has it)
function mfPick(id) {
  const m = RL_MODEL_BY_ID[id], key = m && mfPresetKey(m);
  if (!key) return;
  selectModel(key);
  if (MF.door.size) {
    const sides = (m.doors || []).map(mfDoorLetter), want = ['L', 'R', 'M'].find(x => MF.door.has(x) && sides.includes(x));
    const pos = { L: 'left', R: 'right', M: 'center' }[want];
    if (pos && state.doorPos !== pos) { const b = document.querySelector(`.doorpos-btn[data-doorpos="${pos}"]`); if (b) b.click(); }
  }
  renderModelFilter();
}

(function bindModelFilter() {
  const btn = document.getElementById('mf-btn'), panel = document.getElementById('mf-panel');
  if (!btn || !panel) return;
  btn.addEventListener('click', () => { mfOpen = !mfOpen; renderModelFilter(); });
  panel.addEventListener('click', e => {
    const chip = e.target.closest('.mf-chip'), hit = e.target.closest('.mf-hit');
    if (chip && !chip.disabled) {
      const set = MF[chip.dataset.g], v = chip.dataset.v;
      if (set.has(v)) set.delete(v); else set.add(v);
    } else if (e.target.closest('.mf-clear')) {
      MF_GROUPS.forEach(g => MF[g.key].clear());
    } else if (hit) { mfPick(hit.dataset.id); return; }
    else return;
    renderModelFilter();
    if (typeof renderPresetGrid === 'function') renderPresetGrid();   // the dropdown follows the filters
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && mfOpen && panel.contains(document.activeElement)) { mfOpen = false; renderModelFilter(); btn.focus(); } });
})();
