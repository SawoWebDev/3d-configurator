/* js/modules/accessories-thermo-img.js
 * DATA: the user's render of the SAWO thermometer 220-TD (Traditional set), straightened to face-on
 * (Temporary Files/thermo/make.py). Outlines and dial are in picture units: 0..1, y downward.
 */
'use strict';

const THERMO_IMG = {
  outer: [[.124,0],[.875,0],[1,.131],[1,.874],[.873,1],[.147,1],[0,.853],[0,.131]],
  inner: [[.194,.094],[.879,.09],[.958,.177],[.955,.864],[.878,.943],[.196,.946],[.118,.866],[.118,.181]],
  dial: [.518,.512,.329],   // centre x, centre y, radius
  face: 'assets/accessories/thermometer-face.jpg',
};
