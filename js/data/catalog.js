/* js/data/catalog.js
 * DATA: wood species (3) and the SAWO heater catalog. Edit here to add a wood or heater.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 1. SAWO WOOD SPECIES (STRICTLY 3 SPECIES) & SAWO HEATER CATALOG
// =========================================================================
const WOOD_SPECIES = {
  aspen: {
    name: 'Aspen',
    baseHex: '#ebe0cb',
    grainHex: '#cfc0a4',
    highlightHex: '#f6efe0',
    roughness: 0.56,
  },
  cedar: {
    name: 'Western Red Cedar',
    baseHex: '#d9a46c',
    grainHex: '#b97e47',
    highlightHex: '#e8bb88',
    roughness: 0.66,
  },
  hemlock: {
    name: 'Hemlock',
    baseHex: '#e8c88c',
    grainHex: '#cfa763',
    highlightHex: '#f3dcab',
    roughness: 0.60,
  }
};

// Models per room style (sizes: exterior, cm). Glass Front 1414RS & Compact 1310MS taken from sawo.com.
const SAWO_PRESETS = {
  // bench layouts follow the SAWO top-view plans: 1214RS = straight2 (MX 3.0 kW), 1922MrL = llower (223 x 185), 2020RL = lshape
  '1214RS': { style: 'door',      label: '1214RS Small',    sub: 'Classic · 1–3 people', width: 136, depth: 116, height: 212, bench: 'straight2', heater: 'sawo30_nb' },
  'S1419RS':{ style: 'door',      label: '1419RS Medium',   sub: 'Classic',              width: 140, depth: 190, height: 212, bench: 'straight2', heater: 'sawo30_nb' },
  'S1815':  { style: 'door',      label: '1922RL Large',    sub: 'Classic · L-bench', width: 223, depth: 185, height: 212, bench: 'lshape', heater: 'sawo30_nb' },
  'S2020':  { style: 'door',      label: '2020RL Suite',    sub: 'Classic · L-bench',    width: 200, depth: 200, height: 212, bench: 'lshape',    heater: 'sawo30_nb' },
  'G1414RS':{ style: 'glasswall', label: '1414RS Glass',    sub: 'Best seller · 1–3 people', width: 136, depth: 137, height: 212, bench: 'straight2', heater: 'sawo30_nb' },
  'G1922':  { style: 'glasswall', label: '1922RL Glass',    sub: 'Glass · L lower bench', width: 223, depth: 185, height: 212, bench: 'llower', heater: 'sawo30_nb' },
  'G2020':  { style: 'glasswall', label: '2020RL Glass',    sub: 'Glass · Middle L',     width: 200, depth: 200, height: 212, bench: 'llower',    heater: 'sawo30_nb' },   // 2020MRL = Middle L (lower bench only on the side, user 2026-12-10)
  'G2022MD':{ style: 'glasswall', label: '2022MD Glass',    sub: 'Glass · wall heater, side benches', width: 223, depth: 206, height: 212, bench: 'sides', heater: 'sawo30_wall_nb' },   // SAWO 2022MD plan: 2.23 x 2.06 m, ext. H 2.12, 7.21 m3, TH4-WL 8.0 kW
  'C1310MS':{ style: 'compact',   label: '1310MS Compact',  sub: '1 person',             width: 95,  depth: 127, height: 210, bench: 'compact', heater: 'hes_mn' },   // SAWO plan: 0.95 x 1.27 m + 0.35 m step (0.79 wide), HES-MN 3.0 kW hidden
  'C1313MS':{ style: 'compact',   label: '1313MS Compact',  sub: '2 people',             width: 127, depth: 127, height: 210, bench: 'compact', heater: 'hes_mn' },   // plan: 1.27 x 1.27 m + 0.35 m step (1.09 wide)
};
const STYLE_DEFAULT_PRESET = { door: '1214RS', glasswall: 'G1922', compact: 'C1310MS' };
const STYLE_LABEL = { door: 'Standard Models', glasswall: 'Glass Front Models', compact: 'Compact Models' };

const HELIUS_NS = { W: 0.861, D: 0.19, H: 0.655 };   // Helius NS 861 W x 655 H mm (sawo.com spec table); depth 190 mm = top-frame depth measured on the user's side drawing at 655 mm high (the table says 230 mm)

const SAWO_HEATERS = [
  {
    id: 'sawo30_nb',
    name: 'SAWO30 Round NB',
    series: 'Tower',
    kwRange: [4.5, 6.0, 9.0],   // sawo.com/sawo30-round-nb: SW3-45NB, SW3-60NB (245 mm), SW6-90NB (345 mm)
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 70,               // without stone spacer; the 9 kW casing takes 160 kg
    stonesByKw: { 9: 160 },
    shape: 'tower_round_nb',
    desc: 'Tall round tower with a basket-weave casing and built-in control, in stainless or black'
  },
  {
    id: 'sawo30_corner_nb',
    name: 'SAWO30 Corner NB',
    series: 'Tower',
    kwRange: [4.5, 6.0, 9.0],   // TODO (ask the user): sizes, weight and stones copied from SAWO30 Round NB, NOT confirmed for the Corner NB
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 70,               // TODO unconfirmed
    shape: 'tower_corner_nb',
    desc: 'Quarter-circle tower that fills a room corner, basket-weave casing and built-in control, in stainless or black'
  },
  {
    id: 'sawo30_wall_nb',
    name: 'SAWO30 Wall NB',
    series: 'Wall',
    kwRange: [4.5, 6.0, 8.0],   // TODO (ask the user): kW steps / weight / stones NOT confirmed for the Wall NB; 8.0 kW is the one in the 2022MD plan (TH4-WL)
    minKw: 4.5,
    maxKw: 8.0,
    stonesKg: 70,               // TODO unconfirmed
    shape: 'wall_sawo30_nb',    // js/modules/heater-sawo30-wall-nb.js
    desc: 'Half-round tower hung flat on the wall, basket-weave casing and built-in control, in stainless or black'
  },
  {
    id: 'hes_mn',
    name: 'SAWO Helius Mini NS (HES-MN)',
    series: 'Special',
    kwRange: [2.0, 2.7, 3.0],   // sawo.com Helius Mini NS: HES-MN-20NS-Z / 27NS-Z / 30NS-Z; the user's 1310MS / 1313MS plans use the 3.0 kW (HES-MN), behind the back panel (480 x 200 x 600 mm, 750 with the hood)
    kwRooms: { 2.0: [1.5, 2.5], 2.7: [2.0, 3.5], 3.0: [2.0, 4.0] },   // sauna room volume (m3) min-max per size, from the sawo.com spec table
    minKw: 2.0,
    maxKw: 3.0,
    stonesKg: 17,               // 37 lb on the sawo.com spec table
    shape: 'wall_hidden',       // js/modules/heater-helius-mini-ns.js, placed by build-sauna.js behind the back panel
    compactOnly: true,          // offered only in the compact rooms (the picker shows the compact pair there, the other heaters elsewhere)
    desc: 'Small stainless heater with a stone hood, built in behind the back panel of the compact rooms'
  },
  {
    id: 'helius_ns',
    name: 'SAWO Helius NS',
    series: 'Special',
    kwRange: [4.5, 6.0, 7.5, 9.0],   // sawo.com Helius NS: HES-45NS-G-P-C / 60 / 75 / 90
    kwRooms: { 4.5: [3, 6], 6.0: [5, 9], 7.5: [7, 13], 9.0: [8, 14] },   // sauna room volume (m3) min-max per size, from the sawo.com spec table
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 17,               // 37 lb on the sawo.com spec table
    shape: 'wall_hidden',       // hidden behind the back panel like the Helius Mini NS; drawn as a plain stainless box (HELIUS_NS size), it cannot be seen
    compactOnly: true,
    desc: 'Slim stainless heater, hidden behind the benches / back panel; for the larger compact rooms'
  },
  {
    id: 'aries_corner_nb',
    name: 'Aries Corner NB',
    series: 'Tower',
    kwRange: [4.5, 6.0, 7.5, 9.0],   // TODO (ask the user / SAWO): kW steps copied from the older "Aries Round / Corner" entry, NOT confirmed
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 60,               // TODO (ask the user): copied from the older Aries entry, NOT confirmed
    shape: 'tower_corner_aries',   // js/modules/heater-aries-corner-nb.js (same model as concepts/aries-corner-nb-render.html)
    desc: 'Quarter-circle corner tower with a brick-pattern grille, wall plates at the back and built-in control, in stainless or black'
  },
  {
    id: 'sawo30',
    name: 'SAWO30 Round',
    series: 'Tower',
    kwRange: [6.3, 8.2, 10.8],
    minKw: 6.3,
    maxKw: 10.8,
    stonesKg: 73,
    shape: 'tower_round',
    desc: 'Tall black stainless tower with a geometric stone-pattern casing, for the middle of the room or between the benches'
  },
  {
    id: 'aries',
    name: 'Aries Round / Corner',
    series: 'Tower',
    kwRange: [4.5, 6.0, 7.5, 9.0],
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 60,
    shape: 'tower_aries',
    desc: 'Sleek vertical steel cage pillar with maximum stone exposure'
  },
  {
    id: 'cubos_nb',
    name: 'Cubos NB',
    series: 'Tower',
    kwRange: [4.5, 6.0, 7.5, 9.0],   // sawo.com/cubos-nb: CUB3-45NB to CUB3-90NB, all 290 x 290 x 930 mm
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 75,
    shape: 'tower_cubos_nb',
    desc: 'Square stainless tower with a brick-pattern casing and built-in control'
  },
  {
    id: 'towernb_round',
    name: 'Tower Round NB',
    series: 'Tower',
    kwRange: [3.0, 4.5, 6.0, 8.0, 9.0],   // sawo.com/tower-round-nb lists 3.0-9.0 kW over 260 / 315 / 365 mm footprints; the 315 mm models modelled here are TH4-60NB (6.0) and TH5-80NB (8.0). TODO (ask the user): which kW steps exist per footprint
    minKw: 3.0,
    maxKw: 9.0,
    stonesKg: 70,               // TODO (ask the user): stone weight not listed in the data we have; copied from SAWO30 Round NB, NOT confirmed
    shape: 'tower_nb_round',    // keep "round" in the name: build-sauna.js treats every shape matching /round/ as round (same footprint at any angle)
    desc: 'Tall round wire-ring tower on four flat posts, with built-in control and a heap of stones on top'
  },
  {
    id: 'phoenix_ns',
    name: 'Phoenix NS',
    series: 'Tower',
    kwRange: [3.0, 4.5, 6.0, 8.0, 9.0],   // TODO (ask the user): Phoenix NS kW range NOT known; COPIED from Tower Round NB so the heater can be picked
    minKw: 3.0,
    maxKw: 9.0,
    stonesKg: 70,               // TODO (ask the user): stone weight NOT known; copied from Tower Round NB
    shape: 'tower_phoenix_round', // keep "round" in the name: build-sauna.js treats every shape matching /round/ as round (same footprint at any angle)
    desc: 'Round rod cage with a slanted top, flat steel rings and a polished collar on a round base, filled with stones'
  },
  {
    id: 'towernb_corner',
    name: 'Tower Corner NB',
    series: 'Tower',
    kwRange: [3.0, 4.5, 6.0],   // sawo.com/tower-corner-nb: smallest models TH2-30NB to TH3-60NB (300 x 300 x 1380 mm), 3.0-6.0 kW. TODO (ask the user): the steps between 3.0 and 6.0
    minKw: 3.0,
    maxKw: 6.0,
    stonesKg: 70,               // TODO (ask the user): stone weight not confirmed; copied from SAWO30 Corner NB
    shape: 'tower_nb_corner',
    desc: 'Quarter-round wire-ring tower that fills a room corner, with built-in control and a heap of stones on top'
  },
  {
    id: 'cubos',
    name: 'Cubos Tower',
    series: 'Tower',
    kwRange: [4.5, 6.0, 7.5, 9.0],
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 75,
    shape: 'tower_cubos',
    desc: 'Modern square architectural stone-filled stainless steel tower'
  },
  {
    id: 'nordex',
    name: 'Nordex',
    series: 'Wall',
    kwRange: [4.5, 6.0, 8.0, 9.0],
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 22,
    shape: 'wall_nordex',
    desc: 'Classic compact brushed stainless steel wall-mounted heater'
  },
  {
    id: 'scandia',
    name: 'Scandia',
    series: 'Wall',
    kwRange: [4.5, 6.0, 8.0, 9.0],
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 22,
    shape: 'wall_scandia',
    desc: 'Wall-mounted heater with cool-to-touch anthracite fiber-coated shell'
  },
  {
    id: 'tower_wall_nb',
    name: 'Tower Wall NB',
    series: 'Tower',
    kwRange: [3.5, 4.5, 6.0],   // sawo.com/tower-wall-nb: the 230 x 385 x 1395 mm models (6-9 kW use wider casings)
    minKw: 3.5,
    maxKw: 6.0,
    stonesKg: 70,               // without stone spacer
    shape: 'wall_tower_nb',
    desc: 'Wall-mounted polished stainless tower heater with built-in control'
  },
  {
    id: 'nordex_floor',
    name: 'Nordex Floor',
    series: 'Floor',
    kwRange: [9.0, 10.5, 12.0],   // sawo.com/nordex-floor-black-ns: the 450 x 400 x 670 mm models (15-24 kW use wider casings)
    minKw: 9.0,
    maxKw: 12.0,
    stonesKg: 45,
    shape: 'floor_nordex',
    desc: 'Floor-standing steel heater with an open stone compartment, in black or stainless, separate control'
  },
  {
    id: 'floor_box',
    name: 'Floor Box Heater',
    series: 'Floor',
    kwRange: [3.0, 3.6, 4.5, 6.0, 8.0],
    minKw: 3.0,
    maxKw: 8.0,
    stonesKg: 20,
    shape: 'floor_box',
    desc: 'Black floor-standing steel cabinet with open stone tray on top'
  },
  {
    id: 'mini_x',
    name: 'Mini / Mini X',
    series: 'Wall',
    kwRange: [2.3, 3.0, 3.6],
    minKw: 2.3,
    maxKw: 3.6,
    stonesKg: 11,
    shape: 'wall_mini',
    desc: 'Space-saving compact heater for small 1214RS / 1414RS sauna rooms'
  },
  {
    id: 'cumulus',
    name: 'Cumulus Soapstone',
    series: 'Special',
    kwRange: [4.5, 6.0, 8.0, 9.0],
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 24,
    shape: 'wall_cumulus',
    desc: 'Stainless steel body clad with authentic Finnish soapstone panels'
  },
  {
    id: 'heaterking',
    name: 'Heaterking Round (Dragonfire)',
    series: 'Special',
    kwRange: [3.0, 4.5, 6.0, 9.0, 12.0],
    minKw: 3.0,
    maxKw: 12.0,
    stonesKg: 100,
    shape: 'fire_round',
    desc: 'Stefan Lindfors Dragonfire jungle-flame lasered dark steel cylinder'
  },
  {
    id: 'scandifire',
    name: 'Scandifire (Dragonfire)',
    series: 'Special',
    kwRange: [4.5, 6.0, 8.0, 9.0],
    minKw: 4.5,
    maxKw: 9.0,
    stonesKg: 22,
    shape: 'fire_wall',
    desc: 'Wall-mounted crimson & black Dragonfire lasered steel heater'
  }
];

const state = {
  preset: 'G1922',           // default = Glass Front 1922RL, centre door (user, 2026-12-08)
  width: 223,               // cm (X axis) - exterior
  depth: 185,               // cm (Z axis)
  height: 212,              // cm (Y axis - SAWO standard 212cm)
  frontStyle: 'glasswall',  // 'door' (Standard Sauna Room) | 'glasswall' (Glass Front Sauna)
  doorPos: 'center',        // 'left' | 'center' | 'right'
  orientation: 'horizontal',// 'horizontal' | 'vertical'
  sideWindow: 'none',       // 'none' | 'left' | 'right'
  stoneStyle: 'split',      // sauna stones: 'split' (default, user 2026-12-08) | 'rounded' (js/core/stones.js)
  species: 'hemlock',       // Strictly: 'aspen' | 'cedar' | 'hemlock'
  benchWood: 'aspen',       // Strictly: 'aspen' | 'cedar' | 'hemlock'
  benchStyle: 'classic',    // 'classic' | 'wave' | 'piano'
  benchLayout: 'llower',    // 'straight2' | 'straight1' | 'llower' | 'lshape' | 'ushape'
  ledOn: false,             // sauna light off by default (user, 2026-12-08)
  shadows: true,            // Fixtures "Shadows" switch: ON by default (user, 2026-12-09; was off)
  backLed: true,            // LED backlight behind the backrest (user, 2026-12-08)
  backLedLevel: 60,         // its brightness, 10..100 %
  backLedAura: 50,          // aura glow: how much it lights the room, 0..100 %
  lampShow: false,          // Light Position switch: no light fitting on the wall by default (user, 2026-12-08)
  ledIntensity: 85,
  lampWall: 'auto',         // sauna light wall: 'auto' (opposite the heater) | 'left' | 'back' | 'right'
  lampShift: 0,             // -100 .. 100 : slid from the default spot toward either end of that wall
  ventShow: false,          // air vent hidden by default (user, 2026-12-08)
  heaterGuard: false,       // SAWO30 Round: cedar Heater Guard Rail (optional)
  heaterFinish: 'steel',    // SAWO30 Round NB: 'steel' | 'black'
  nordexFinish: 'black',    // Nordex Floor: 'black' | 'steel'
  ventWall: 'auto',         // 'auto' (opposite the heater) | 'left' | 'back' | 'right'
  ventShift: 0,             // -100 .. 100 : slid from the default spot toward either end of that wall
  handleFinish: 'natural',  // door handle wood: 'natural' | 'white' | 'dark' (Fixtures menu)
  lampFinish: 'golden',     // sauna light shade: 'golden' | 'natural' | 'white' (js/modules/sauna-light.js)
  heaterId: 'sawo30_nb',   // default heater in every room (user, 2026-12-08)
  heaterSeriesFilter: 'all',
  heaterPos: 'auto',        // 'auto' | 'left' | 'right'
  planCode: null,           // version of the model on one door side (2020MRL: 'MIL' | 'MRL'); null = the one in the model's name
  cutaway: false,
  showDims: false,         // hidden after loading; the intro hand (main.js) or the Dimensions button turns them on (user 2026-12-10)
  cameraMode: 'orbit',
  accSet: 'none',           // default on load = no accessories (user, 2026-12-08); 'none' | 'basic' | 'essential' | 'traditional' | 'signature' | 'dragon'
  accVariant: 'natural',    // 'natural' | 'black' (Signature & Dragon only)
  accHidden: {},            // item key -> true when unticked in Module 04
  accMoved: {},             // item key -> {x,y,z} offset (m) from the default spot, set by dragging (accessories-move.js)
  accRot: {},               // item key -> extra turn (radians, around the vertical axis) from rotating a selected item (accessories-move.js)
  scenery: 'studio'         // default Studio (user, 2026-12-08); 'studio' | 'green' | 'autumn' (Module 05, 3D scenery; its tab is hidden)
};
