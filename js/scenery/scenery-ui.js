/* js/modules/scenery-ui.js
 * MODULE 05 (3/3): applyScenery (swap sky, fog, lights) and the scenery tab UI.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

function applyScenery() {
  const cfg = SCENERIES[state.scenery];
  Object.values(scnGroups).forEach(gr => { gr.visible = false; });

  if (!cfg) {
    scene.background = SCN_STUDIO.bg.clone();
    scene.fog = SCN_STUDIO.fog;
    gridHelper.visible = true;
    floorShadowPlane.visible = true;
    hemiLight.color.copy(SCN_STUDIO.hemiSky);
    hemiLight.groundColor.copy(SCN_STUDIO.hemiGround);
    hemiLight.intensity = SCN_STUDIO.hemiI;
    dirLight.color.copy(SCN_STUDIO.sun);
    dirLight.intensity = SCN_STUDIO.sunI;
    return;
  }

  if (!scnGroups[state.scenery]) {
    scnGroups[state.scenery] = buildForestScenery(cfg);
    scene.add(scnGroups[state.scenery]);
  }
  scnGroups[state.scenery].visible = true;

  scene.background = new THREE.Color(cfg.skyHorizon);
  scene.fog = new THREE.Fog(cfg.fog, cfg.fogNear, cfg.fogFar);
  gridHelper.visible = false;
  floorShadowPlane.visible = false;
  hemiLight.color.set(cfg.hemiSky);
  hemiLight.groundColor.set(cfg.hemiGround);
  hemiLight.intensity = cfg.hemiI;
  dirLight.color.set(cfg.sun);
  dirLight.intensity = cfg.sunI;
}

function renderSceneryUI() {
  const sel = 'border-cedar-500/80 bg-cedar-500/10 text-white';
  const idle = 'border-studio-700 bg-studio-900 text-slate-300 hover:border-studio-600';
  const studioCard = `
    <button data-scn="studio" class="rounded-xl border p-2 text-left transition ${state.scenery === 'studio' ? sel : idle}">
      <div class="h-[72px] rounded-lg border border-studio-800" style="background:linear-gradient(#f1efea,#d9d5cc)"></div>
      <div class="mt-1.5 text-xs font-semibold">Studio</div>
    </button>`;
  const cards = Object.entries(SCENERIES).map(([key, s]) => `
    <button data-scn="${key}" class="rounded-xl border p-2 text-left transition ${state.scenery === key ? sel : idle}">
      <div class="h-[72px] rounded-lg border border-studio-800" style="background:${s.swatch}"></div>
      <div class="mt-1.5 text-xs font-semibold">${s.name}</div>
    </button>`).join('');
  document.getElementById('scn-list').innerHTML = studioCard + cards;
}

document.getElementById('tab-scenery').addEventListener('click', e => {
  const b = e.target.closest('[data-scn]');
  if (!b) return;
  state.scenery = b.dataset.scn;
  renderSceneryUI();
  applyScenery();
});
