/* js/core/scene.js
 * CORE: Three.js renderer, camera, lights, orbit controls, the global `state` object.
 * Plain script (not an ES module): shares globals with the other js/ files.
 * Load order is defined in index.html - do not reorder without checking it.
 */
'use strict';

// =========================================================================
// 2. THREE.JS SCENE SETUP
// =========================================================================
const canvas = document.getElementById('three-canvas');
const container = document.getElementById('viewport-container');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f5eee6');
scene.fog = new THREE.FogExp2('#f5eee6', 0.016);

const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.05, 150);
camera.position.set(0, 1.35, 4.98);   // opens facing the front of the room (user 2026-12-10); was (-3.1, 1.35, 3.9)

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.6;
controls.maxDistance = 9.5;
controls.maxPolarAngle = Math.PI * 0.495;
controls.target.set(0, 0.98, 0);

// Studio Architectural Ground Grid & Pedestal
const gridHelper = new THREE.GridHelper(10, 20, 0xd9c6b3, 0xe8dccf);
gridHelper.position.y = -0.002;
scene.add(gridHelper);

const floorShadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(12, 12),
  new THREE.ShadowMaterial({ opacity: 0.22 })
);
floorShadowPlane.rotation.x = -Math.PI / 2;
floorShadowPlane.receiveShadow = true;
scene.add(floorShadowPlane);

// Studio Lighting
const hemiLight = new THREE.HemisphereLight(0xffffff, 0xd9d1c4, 1.25);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xfff5e8, 2.0);
dirLight.position.set(-3.5, 5.5, 4.2);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 0.5;
dirLight.shadow.camera.far = 20;
const d = 5.5;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0xdfe8ff, 0.7);
rimLight.position.set(-4, 3, -3.5);
scene.add(rimLight);

// Root Groups
const saunaGroup = new THREE.Group();
const dimsGroup = new THREE.Group();
const ledLightsGroup = new THREE.Group();
scene.add(saunaGroup);
scene.add(dimsGroup);
scene.add(ledLightsGroup);
