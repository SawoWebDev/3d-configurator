/* js/core/lazy.js
 * PRODUCTION: on-demand loader. Only the defaults are fetched at start (core code, the default heater, the Hemlock timber image);
 * everything else is fetched the first time the UI needs it, with a small "Loading..." note over the 3D view:
 *   js/heaters/<model>.js      one file per heater model      (assets/heaters/<model>/ for its images / 3D file)
 *   js/accessories/*.js        accessory sets (Accessories tab or a chosen set) (assets/accessories/)
 *   js/scenery/*.js            3D sceneries                    (assets/scenery/)
 *   assets/timbers/            timber textures (Hemlock)
 * buildSauna() is wrapped: if something the current choice needs is not loaded yet, it loads it and then builds.
 * Plain script (not an ES module): shares globals with the other js/ files. Loaded after build-sauna.js.
 */
'use strict';

const LAZY = (() => {
  // heater shape (catalog.js) -> file in js/heaters/. Shapes that are not listed are drawn by build-sauna.js itself.
  const HEATER_FILES = {
    tower_round_nb: 'sawo30-round-nb', tower_corner_nb: 'sawo30-corner-nb', wall_sawo30_nb: 'sawo30-wall-nb', tower_round: 'sawo30-round',
    tower_corner_aries: 'aries-corner-nb', tower_cubos_nb: 'cubos-nb', tower_phoenix_round: 'phoenix-ns', tower_nb_round: 'tower-round-nb',
    tower_nb_corner: 'tower-corner-nb', wall_tower_nb: 'tower-wall-nb', wall_hidden: 'helius-mini-ns', floor_nordex: 'nordex-floor'
  };
  const groups = {
    accessories: { label: 'accessories', files: ['js/accessories/plaque-img.js', 'js/accessories/thermo-img.js', 'js/accessories/hygro-img.js', 'js/accessories/timer-img.js', 'js/accessories/accessories.js', 'js/accessories/accessories-move.js'] },
    scenery: { label: 'scenery', files: ['js/scenery/scenery-data.js', 'js/scenery/scenery-forest.js', 'js/scenery/scenery-ui.js'] },
    'timber-hemlock': { label: 'Hemlock timber', run: () => loadHemlockWall() }
  };
  Object.entries(HEATER_FILES).forEach(([shape, file]) => { groups['heater:' + shape] = { label: null, files: ['js/heaters/' + file + '.js'], shape }; });

  const loadScripts = files => Promise.all(files.map(src => new Promise((ok, fail) => {
    const el = document.createElement('script');
    el.src = src; el.async = false;                      // async = false keeps the listed order
    el.onload = ok; el.onerror = () => fail(new Error('Could not load ' + src));
    document.body.appendChild(el);
  })));

  // ---- the "Loading..." note over the 3D view ----
  let toast = null, busy = 0, showTimer = 0;
  function note(text, isError) {
    if (!toast) { toast = document.createElement('div'); toast.id = 'lazy-toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast); }
    toast.innerHTML = (isError ? '' : '<span class="lz-spin"></span>') + '<span></span>';
    toast.lastChild.textContent = text;
    toast.classList.toggle('err', !!isError);
    toast.classList.add('show');
  }
  function hideNote() { clearTimeout(showTimer); if (toast) toast.classList.remove('show'); }

  function labelOf(key) {
    const g = groups[key];
    if (g.label) return g.label;
    const h = (typeof SAWO_HEATERS !== 'undefined' ? SAWO_HEATERS : []).find(x => x.shape === g.shape);
    return (h ? h.name : 'heater') + ' heater';
  }
  function loadGroup(key) {
    const g = groups[key];
    if (g.done) return Promise.resolve();
    if (!g.p) g.p = (g.run ? g.run() : loadScripts(g.files)).then(() => { g.done = true; }, err => { g.p = null; throw err; });
    return g.p;
  }
  // Loads the groups; the note appears only if it takes longer than 120 ms (cached files never flash it).
  function ensure(keys, silent) {
    keys = keys.filter(k => !groups[k].done);
    if (!keys.length) return Promise.resolve();
    const text = 'Loading ' + keys.map(labelOf).join(', ') + '…';
    busy++;
    if (!silent) showTimer = setTimeout(() => { if (busy) note(text); }, 120);
    return Promise.all(keys.map(loadGroup)).then(() => { if (!--busy) hideNote(); }, err => {
      busy = 0; clearTimeout(showTimer); if (!silent) { note('Could not load ' + keys.map(labelOf).join(', ') + '. Check the connection and try again.', true); setTimeout(hideNote, 5000); }
      throw err;
    });
  }

  // What the current choices need that is not loaded yet.
  function needed() {
    const k = [];
    if (state.species === 'hemlock' && !hemlockLoaded) k.push('timber-hemlock');
    let shape = null;
    try { shape = computeEngineering().selectedHeater.shape; } catch (e) { /* engineering not ready: nothing to load yet */ }
    if (shape && groups['heater:' + shape]) k.push('heater:' + shape);
    if (state.accSet !== 'none') k.push('accessories');
    if (state.scenery !== 'studio') k.push('scenery');
    return k.filter(x => !groups[x].done);
  }

  // buildSauna(): same call as before; if a needed file is missing it loads first (note over the view), then builds.
  const buildNow = buildSauna;
  let seq = 0;
  buildSauna = function () {
    const k = needed();
    if (!k.length) { seq++; return buildNow(); }
    const mine = ++seq;
    ensure(k).then(() => { if (mine === seq) buildSauna(); }).catch(err => console.error(err));
  };

  // The Accessories tab loads its code the first time it is opened.
  const accTab = document.querySelector('.rail-tab[data-tab="accessories"]');
  if (accTab) accTab.addEventListener('click', () => ensure(['accessories']).then(() => renderAccessoryUI()).catch(err => console.error(err)));

  return { ensure, needed, groups };
})();
