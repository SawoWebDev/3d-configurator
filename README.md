# SAWO 3D Sauna Room Configurator (production)

A browser app: pick a SAWO cabin, timber, benches, heater, accessory set, and see it live in 3D with a cut list.
Static files only: no backend, no build step. Serve the folder with any web server (opening `index.html` by double-click does not work,
browsers block images as 3D textures from `file://`). Needs internet for Three.js and the fonts (CDN).

```
python -m http.server 8080      # then open http://localhost:8080/
```

## Loads on demand
At start only the defaults load: the core code, the default heater model and the Hemlock timber image. Everything else is fetched the
first time the UI needs it, with a small "Loading..." note over the 3D view (`js/core/lazy.js`).

```
index.html            page + the list of core scripts
css/                  tailwind.css (compiled), app.css
js/
  data/               catalog (rooms, heaters, state), heater footprint sizes
  core/               scene, textures, engineering, stones, lazy loader
  sauna/              room builder (walls, benches, door, compact room, edges)
  fixtures/           control panel, sauna light, vent, backrest LED, sign, move heater
  ui/                 panels, events, camera, dimensions, door
  heaters/            ONE FILE PER HEATER MODEL, loaded when that heater is chosen
  accessories/        accessory sets (3D models + picture data), loaded with the Accessories tab / a chosen set
  scenery/            3D sceneries, loaded when one is chosen
assets/
  timbers/            timber textures (Hemlock), loaded while Hemlock is selected
  controls/           control panel picture
  heaters/<model>/    pictures and 3D file of a heater model
  accessories/        pictures of the accessory items; sets/ = product photos
  scenery/
```

## Adding something
* New heater: add it to `js/data/catalog.js`, put its model in `js/heaters/<name>.js`, and map its `shape` to that file in `HEATER_FILES` in `js/core/lazy.js` and to the build call in `js/sauna/build-sauna.js`. If the room layout needs its footprint before the model loads, put the size in `js/data/heater-dims.js`.
* Anything else lazy: add a group in `js/core/lazy.js` and its key to `needed()`.
