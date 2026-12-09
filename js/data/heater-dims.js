/* js/data/heater-dims.js
 * Footprint sizes of the heater models that build-sauna.js needs to lay the room out before (or without) loading the model itself.
 * Moved here from the heater files in js/heaters/ so those can be loaded on demand. Plain script; loaded before build-sauna.js.
 */
'use strict';

const ARIES_CORNER_FP = 0.355;   // room corner to the casing's far point along each wall (41 mm gap + 314 mm)
const HELIUS_MINI = { W: 0.48, D: 0.20, BODY_H: 0.60, TOTAL_H: 0.75, HOOD_H: 0.15 };
const SAWO30_CORNER_R = 0.31;       // TODO unconfirmed radius of the quarter circle (m)
const sawo30NBDiameter = kw => (kw > 7 ? 0.345 : 0.245);
const SAWO30_GUARD = { r: 0.296, h: 0.098, t: 0.022, y: 0.98 };    // guard rail: outer radius, height, wall, bottom edge height
function sawo30Diameter(kw) { return 0.286; }
const TOWERNB_CORNER_R = 0.285;     // arc radius of the casing (m), estimated from the photo (see header)
const TOWERNB_CORNER_FP = 0.30;     // footprint in the corner: 300 x 300 mm (sawo.com)
