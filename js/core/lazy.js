/* js/core/lazy.js
 * PRODUCTION: on-demand loader. Only the defaults are fetched at start (core code, the default heater, the Hemlock timber image);
 * everything else is fetched the first time the UI needs it, with a thin progress bar along the top edge and a pulse on the clicked button (nothing is blurred):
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
    tower_nb_corner: 'tower-corner-nb', wall_tower_nb: 'tower-wall-nb', wall_hidden: ['helius-mini-ns', 'helius-ns'], floor_nordex: 'nordex-floor'
  };
  const groups = {
    accessories: { label: 'accessories', files: ['js/accessories/plaque-img.js', 'js/accessories/sign-trace.js', 'js/accessories/thermo-img.js', 'js/accessories/hygro-img.js', 'js/accessories/timer-img.js', 'js/accessories/accessories.js', 'js/accessories/accessories-move.js'] },
    scenery: { label: 'scenery', files: ['js/scenery/scenery-data.js', 'js/scenery/scenery-forest.js', 'js/scenery/scenery-ui.js'] },
    'timber-hemlock': { label: 'Hemlock timber', run: () => loadHemlockWall() }
  };
  Object.entries(HEATER_FILES).forEach(([shape, file]) => { groups['heater:' + shape] = { label: null, files: [].concat(file).map(f => 'js/heaters/' + f + '.js'), shape }; });

  // ---- progress: a thin bar along the top edge (left to right) + a pulse on the button that was clicked; nothing is dimmed or blurred ----
  let bar = null, toast = null, busy = 0, width = 0, trickle = 0, hideT = 0, units = 0, doneUnits = 0, lastBtn = null, lastBtnAt = 0, busyBtn = null, busyKey = null;
  document.addEventListener('pointerdown', e => { lastBtn = e.target.closest ? e.target.closest('button, [data-heater], [data-accset], .rail-tab, label') : null; lastBtnAt = performance.now(); }, true);
  const keyOf = el => { for (const a of el.attributes) if (a.name.startsWith('data-')) return '[' + a.name + '="' + a.value + '"]'; return null; };
  function pulse() {                                       // the clicked button may be redrawn by the UI: follow it
    if (!busyKey) return;
    const el = (busyBtn && busyBtn.isConnected) ? busyBtn : document.querySelector(busyKey);
    if (el && el !== busyBtn) { if (busyBtn) busyBtn.classList.remove('lz-busy'); busyBtn = el; }
    if (busyBtn) busyBtn.classList.add('lz-busy');
  }
  function setBar(w, quick) {
    if (!bar) { bar = document.createElement('div'); bar.id = 'lazy-bar'; bar.setAttribute('role', 'progressbar'); document.body.appendChild(bar); }
    width = Math.max(width, w);
    bar.style.transition = quick ? 'none' : '';
    bar.style.width = width + '%';
  }
  function startBar() {
    clearTimeout(hideT);
    if (!bar) setBar(0, true);
    bar.classList.remove('err'); bar.style.transition = 'none'; width = 0; bar.style.width = '0%'; bar.style.opacity = '1';
    void bar.offsetWidth;                                 // restart the transition from the left
    setBar(12);
    clearInterval(trickle);
    trickle = setInterval(() => { pulse(); const real = 12 + 78 * (units ? doneUnits / units : 0); setBar(Math.max(real, Math.min(90, width + (90 - width) * 0.07))); }, 160);
    document.documentElement.classList.add('lz-loading');
    if (lastBtn && performance.now() - lastBtnAt < 1500) { busyBtn = lastBtn; busyKey = keyOf(lastBtn) || null; if (!busyKey && !busyBtn.isConnected) busyBtn = null; else { busyKey = busyKey || '#__none__'; pulse(); } }
  }
  function endBar(ok) {
    clearInterval(trickle);
    document.documentElement.classList.remove('lz-loading');
    document.querySelectorAll('.lz-busy').forEach(el => el.classList.remove('lz-busy')); busyBtn = null; busyKey = null;
    if (!bar) return;
    if (!ok) bar.classList.add('err');
    setBar(100);
    hideT = setTimeout(() => { bar.style.opacity = '0'; hideT = setTimeout(() => { bar.style.transition = 'none'; width = 0; bar.style.width = '0%'; }, 350); }, ok ? 250 : 1400);
  }
  function note(text) {                                    // only used when a file could not be loaded
    if (!toast) { toast = document.createElement('div'); toast.id = 'lazy-toast'; toast.setAttribute('role', 'alert'); document.body.appendChild(toast); }
    toast.textContent = text; toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 5000);
  }

  const loadScripts = files => Promise.all(files.map(src => new Promise((ok, fail) => {
    const el = document.createElement('script');
    el.src = src + '?v=20261210-48'; el.async = false;                      // async = false keeps the listed order
    el.onload = () => { doneUnits++; ok(); }; el.onerror = () => fail(new Error('Could not load ' + src));
    document.body.appendChild(el);
  })));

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
  // Loads the groups. The top bar starts at once (also when `silent`, the start-up load, which has its own loading screen: no bar then).
  function ensure(keys, silent) {
    keys = keys.filter(k => !groups[k].done);
    if (!keys.length) return Promise.resolve();
    if (!silent) { if (!busy) { units = 0; doneUnits = 0; startBar(); } units += keys.reduce((n, k) => n + (groups[k].files ? groups[k].files.length : 1), 0); }
    busy++;
    const finish = ok => { if (!--busy && !silent) endBar(ok); };
    return Promise.all(keys.map(k => loadGroup(k).then(() => { if (groups[k].run) doneUnits++; }))).then(() => finish(true), err => {
      finish(false); if (!silent) note('Could not load ' + keys.map(labelOf).join(', ') + '. Check the connection and try again.');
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
