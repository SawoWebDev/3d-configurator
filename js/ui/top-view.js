/* js/ui/top-view.js
 * UI: 2D top view (plan) of the selected sauna room, upper right of the 3D viewport.
 * Draws the FIXED SAWO layout (js/data/room-layouts.js, read from the SAWO top-view images): upper bench, lower bench,
 * floor, heater and door. The layout never depends on the free heater / bench placement of the 3D model.
 * Plain script (not an ES module): shares globals with the other js/ files. Called at the end of buildSauna().
 */
'use strict';

const TV_TONE = { U: '#cdb5a2', L: '#be9d84', F: '#83654d' };
// Compact rooms (1310MS / 1313MS): schematic from the SAWO plan, x / z as fractions of the room (hidden heater strip, bench, door on the right)
const TV_COMPACT = {
  regions: [['F', 0, 1, 0, 0.145], ['U', 0, 1, 0.145, 0.62], ['L', 0, 1, 0.62, 1]],
  heater: { x: [0.30, 0.74], z: [0.03, 0.125] }, door: { x: [0.42, 0.93], hinge: 'right' }
};
let tvLastPreset = null, tvCollapsed = false;

function tvHeaterSvg(h, x0, y0, x1, y1) {
  const w = x1 - x0, hh = y1 - y0, pad = Math.min(w, hh) * 0.16;
  const fill = '#8b9096', stroke = '#2b2e31', core = '#2c2f33';
  if (h.s === 'half') {
    const r = w / 2, zm = Math.max(y0, y1 - r);
    const d = `M${x0} ${y0} L${x1} ${y0} L${x1} ${zm} A${r} ${r} 0 0 1 ${x0} ${zm} Z`;
    return `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="1"/><path d="M${(x0 + x1) / 2 - r * 0.62} ${zm} A${r * 0.62} ${r * 0.62} 0 0 0 ${(x0 + x1) / 2 + r * 0.62} ${zm} Z" fill="${core}"/>`;
  }
  const rx = h.s === 'round' ? Math.min(w, hh) * 0.3 : 1.5;
  return `<rect x="${x0}" y="${y0}" width="${w}" height="${hh}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>` +
         `<rect x="${x0 + pad}" y="${y0 + pad}" width="${w - 2 * pad}" height="${hh - 2 * pad}" rx="${rx * 0.6}" fill="${core}"/>`;
}

function renderTopView() {
  const card = document.getElementById('topview-card');
  if (!card) return;
  if (state.preset) tvLastPreset = state.preset;
  const svg = document.getElementById('topview-svg'), title = document.getElementById('topview-title'), note = document.getElementById('topview-note');
  const preset = SAWO_PRESETS[tvLastPreset];
  const compact = state.frontStyle === 'compact' || (preset && preset.style === 'compact');
  let L = null, planKey = '';
  if (compact) {
    L = { w: state.width / 100, d: state.depth / 100, wall: 0.06, r: TV_COMPACT.regions.map(([t, a, b, c, d]) => [t, a * state.width / 100, b * state.width / 100, c * state.depth / 100, d * state.depth / 100]),
          h: null, door: { x: TV_COMPACT.door.x.map(v => v * state.width / 100), hinge: TV_COMPACT.door.hinge } };
    planKey = 'compact (schematic)';
  } else {
    const pick = rlPickForState();          // js/core/layout-pick.js: same plan the 3D heater side comes from
    if (pick) { L = pick.layout; planKey = pick.key; }
  }
  title.textContent = (state.preset ? (preset ? preset.label : '') : 'Custom size') || 'Room';
  if (!L) { svg.innerHTML = ''; note.textContent = 'No fixed layout for this size'; return; }

  // size: the app size when its shape matches the SAWO plan, otherwise the plan's own size
  const sw = state.width / 100, sd = state.depth / 100;
  const ratioApp = sw / sd, ratioPlan = L.w / L.d;
  // a custom size (W / D sliders) always wins; a chosen model whose app size has another shape than the plan shows the plan's size
  const useApp = true;   // the size is always the one typed / chosen; the plan is stretched to it
  const Wm = useApp ? sw : L.w, Dm = useApp ? sd : L.d;
  const VW = 240, VH = 196, padL = 26, padT = 22, padR = 10, padB = 36;
  const s = Math.min((VW - padL - padR) / Wm, (VH - padT - padB) / Dm);
  const ow = Wm * s, oh = Dm * s, ox = padL + ((VW - padL - padR) - ow) / 2, oy = padT;
  const X = x => ox + (x / L.w) * ow, Y = z => oy + (z / L.d) * oh;
  const wp = Math.max(2.5, L.wall / L.w * ow);
  const edge = (v, max) => (v <= 0.06 ? 0 : v >= max - 0.06 ? max : v);   // snap to the wall faces

  let g = `<defs><clipPath id="tv-in"><rect x="${ox + wp}" y="${oy + wp}" width="${ow - 2 * wp}" height="${oh - 2 * wp}"/></clipPath>`;
  const dr = L.door;
  const dx0 = dr ? X(dr.x[0]) : 0, dx1 = dr ? X(dr.x[1]) : 0, fy = oy + oh;
  if (dr) g += `<mask id="tv-door"><rect x="0" y="0" width="${VW}" height="${VH}" fill="#fff"/><rect x="${dx0}" y="${fy - wp - 0.5}" width="${dx1 - dx0}" height="${wp + 1}" fill="#000"/></mask>`;
  g += '</defs>';
  g += `<rect x="${ox}" y="${oy}" width="${ow}" height="${oh}" fill="#a97d5d"${dr ? ' mask="url(#tv-door)"' : ''}/>`;
  g += '<g clip-path="url(#tv-in)">';
  L.r.forEach(([t, x0, x1, z0, z1]) => {
    const a = X(edge(x0, L.w)), b = X(edge(x1, L.w)), c = Y(edge(z0, L.d)), d = Y(edge(z1, L.d));
    g += `<rect x="${a}" y="${c}" width="${b - a + 0.4}" height="${d - c + 0.4}" fill="${TV_TONE[t]}"/>`;
  });
  g += '</g>';
  const hb = L.h ? L.h : (compact ? { x: TV_COMPACT.heater.x.map(v => v * state.width / 100), z: TV_COMPACT.heater.z.map(v => v * state.depth / 100), s: 'rect' } : null);
  if (hb) g += tvHeaterSvg(hb, X(hb.x[0]), Y(hb.z[0]), X(hb.x[1]), Y(hb.z[1]));
  if (dr) {
    const wdoor = dx1 - dx0, ang = 50 * Math.PI / 180, right = dr.hinge === 'right';
    const hx = right ? dx1 : dx0, sg = right ? -1 : 1;
    const tx = hx + sg * wdoor * Math.cos(ang), ty = fy + wdoor * Math.sin(ang), ex = right ? dx0 : dx1;
    g += `<line x1="${hx}" y1="${fy}" x2="${tx}" y2="${ty}" stroke="#a97d5d" stroke-width="2.2" stroke-linecap="round"/>`;
    g += `<path d="M${ex} ${fy} A${wdoor} ${wdoor} 0 0 ${right ? 0 : 1} ${tx} ${ty}" fill="none" stroke="currentColor" stroke-opacity="0.6" stroke-width="0.8" stroke-dasharray="2 2"/>`;
  }
  const cm = v => Math.round(v * 100);
  g += `<g stroke="currentColor" stroke-opacity="0.55" stroke-width="0.8" fill="none"><line x1="${ox}" y1="${oy - 9}" x2="${ox + ow}" y2="${oy - 9}"/><line x1="${ox}" y1="${oy - 12}" x2="${ox}" y2="${oy - 6}"/><line x1="${ox + ow}" y1="${oy - 12}" x2="${ox + ow}" y2="${oy - 6}"/>` +
       `<line x1="${ox - 9}" y1="${oy}" x2="${ox - 9}" y2="${oy + oh}"/><line x1="${ox - 12}" y1="${oy}" x2="${ox - 6}" y2="${oy}"/><line x1="${ox - 12}" y1="${oy + oh}" x2="${ox - 6}" y2="${oy + oh}"/></g>`;
  g += `<text x="${ox + ow / 2}" y="${oy - 12}" text-anchor="middle" font-size="9" fill="currentColor" font-family="ui-monospace,monospace">${cm(Wm)} cm</text>`;
  g += `<text transform="translate(${ox - 12} ${oy + oh / 2}) rotate(-90)" text-anchor="middle" font-size="9" fill="currentColor" font-family="ui-monospace,monospace">${cm(Dm)} cm</text>`;
  svg.innerHTML = g;
  note.textContent = (useApp ? '' : 'Size from the SAWO plan · ') + planKey;
  tvLastInfo = { title: `${title.textContent} · ${cm(Wm)} × ${cm(Dm)} cm`, note: note.textContent };
  tvSyncModal();
}

// ---- click the card to enlarge it (same drawing, bigger) ----
let tvLastInfo = { title: '', note: '' };
function tvModalOpen() { const m = document.getElementById('topview-modal'); return !!m && !m.classList.contains('hidden'); }
function tvSyncModal() {
  if (!tvModalOpen()) return;
  document.getElementById('topview-big').innerHTML = document.getElementById('topview-svg').innerHTML;
  document.getElementById('topview-modal-title').textContent = 'Top view · ' + tvLastInfo.title;
  document.getElementById('topview-modal-note').textContent = tvLastInfo.note;
}
function tvSetModal(open) {
  const m = document.getElementById('topview-modal');
  if (!m) return;
  m.classList.toggle('hidden', !open); m.classList.toggle('flex', open);
  if (open) tvSyncModal();
}

(function initTopViewToggle() {
  const btn = document.getElementById('topview-toggle'), body = document.getElementById('topview-body');
  if (!btn || !body) return;
  const open = () => tvSetModal(true);
  body.addEventListener('click', open);
  body.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
  const modal = document.getElementById('topview-modal');
  if (modal) {
    modal.addEventListener('click', e => { if (e.target === modal) tvSetModal(false); });
    document.getElementById('topview-modal-close').addEventListener('click', () => tvSetModal(false));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && tvModalOpen()) tvSetModal(false); });
  }
  btn.addEventListener('click', e => {
    e.stopPropagation();
    tvCollapsed = !tvCollapsed;
    body.classList.toggle('hidden', tvCollapsed);
    btn.textContent = tvCollapsed ? '+' : '–';
    btn.setAttribute('aria-expanded', String(!tvCollapsed));
  });
})();
