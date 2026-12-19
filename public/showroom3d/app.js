// Faris Proton · Showroom 3D (e.MAS 7 PHEV: Prime / Premium / Premium Plus)
// One viewer for every variant. Capabilities come from each model's *.controls.json (baked clips, light switches, cameras)
// and from catalog.json (prices, paints, labels). three.js r180 is vendored locally; nothing is sent anywhere.
// URL: ?v=prime|premium|premiumplus|0|1|2 &colour=Galena%20Grey &cam=driver|engine|wheel|cargo|<camera name>
//      &otr=&dp=&loan=&mo=&months=  (values computed by the calculator, shown as-is)   &back=<calculator url>
// Every control is a simulation of the 3D model; screens are DEMO art; not OEM CAD.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld } from './world.js?v=20261219speed3';
import { createDrive, driveStep } from './drive.js?v=20261219drive2';
import { createAudio } from './audio.js?v=20261219speed3';
import { createRenderQuality } from './render-quality.js?v=20261219orbit4';
import { createEnergy, stepEnergy, energyLimits, PROFILES, REGEN } from './drive-energy.js';
import { ROADS, roadInfo } from './drive-road.js';

const Q = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const view = $('view'), errEl = $('errors');
const S = THREE.PropertyBinding.sanitizeNodeName;
const api = window.__sr = { ready: false, loading: false, errors: [], values: {}, variant: null, colour: null, page: 0, mode: 'ext', follow: null, memory: 0, entry: null, camera: null };
const fail = (m) => { api.errors.push(String(m)); errEl.textContent = api.errors.join('\n'); console.error(m); };
addEventListener('error', e => fail(e.message)); addEventListener('unhandledrejection', e => fail(e.reason));
const rm = (n) => Math.round(n).toLocaleString('en-MY');

// ---------- renderer & scene
let dirty = true, worldDirty = true, poseDirty = false, lightDirty = false, contextLost = false, cameraMotion = null, lastFrame = 0;
let frameRequest=0,wakeTimer=0,inFrame=false,loopStarted=false,idleAudioTimer=0;
function stopFrames(){if(frameRequest)cancelAnimationFrame(frameRequest);clearTimeout(wakeTimer);frameRequest=wakeTimer=0;lastFrame=0;}
function requestFrame(){if(!loopStarted||!api.ready||contextLost||document.hidden||inFrame||frameRequest)return;clearTimeout(wakeTimer);wakeTimer=0;frameRequest=requestAnimationFrame(loop);}
function wakeLater(ms){if(!wakeTimer&&!frameRequest&&!document.hidden&&api.ready)wakeTimer=setTimeout(()=>{wakeTimer=0;requestFrame();},ms);}
const invalidateView = () => { dirty=true;requestFrame(); };
const invalidate = () => { worldDirty=true;invalidateView(); };
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: !(matchMedia('(pointer: coarse)').matches && ((navigator.deviceMemory||8)<=4 || (navigator.hardwareConcurrency||8)<=4)), powerPreference: 'high-performance', preserveDrawingBuffer: false }); }
catch (e) {
  // Some integrated GPUs reject the antialias/high-performance context. Retry once with simpler settings.
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'default', preserveDrawingBuffer: false }); }
  catch { $('loadname').textContent = 'Grafik 3D tidak tersedia'; $('progtxt').textContent = 'Cuba pelayar atau peranti yang menyokong WebGL 2.'; $('loadback').hidden = false; throw e; }
}
const quality = createRenderQuality(renderer, view, invalidateView);
renderer.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); contextLost = true; stopFrames(); AU.suspend(); $('panel').inert = true; $('loader').hidden = false; $('loader').style.opacity = 1; $('loadname').textContent = 'Grafik 3D terhenti'; $('progtxt').textContent = 'Tekan muat semula untuk pulihkan paparan.'; $('retry').hidden = false; $('retry').onclick = () => location.reload(); $('loadback').hidden = false; });
renderer.domElement.addEventListener('webglcontextrestored', () => { location.reload(); });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.9;
renderer.domElement.tabIndex=0;renderer.domElement.setAttribute('aria-label','Paparan model 3D interaktif');view.prepend(renderer.domElement);
const scene = new THREE.Scene();
// World matrices are cached while only the camera moves. Actual vehicle/road changes mark them dirty.
scene.matrixWorldAutoUpdate=false;
function updateWorld(force=false){if(force||worldDirty){scene.updateMatrixWorld(true);worldDirty=false;}}
const W = createWorld(renderer, scene);   // studio / outdoor surroundings, contact shadow, lamp lights
const D = createDrive();
let E = null, roadMode = 'city';                  // driving simulator state
const AU = createAudio();                 // synthesised horn / motor / engine (starts on the first tap or key)
const ENV_OUT = 0.8, ENV_IN = 0.3; let night = false;
const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 1500);
const orbit = new OrbitControls(cam, renderer.domElement); orbit.enableDamping = true; orbit.dampingFactor = 0.23; orbit.maxPolarAngle = Math.PI * 0.495;
orbit.rotateSpeed = matchMedia('(pointer: coarse)').matches ? 1.18 : 1.12; orbit.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
orbit.zoomToCursor = true; orbit.screenSpacePanning = true; orbit.autoRotateSpeed = 1.2;   // free orbit: drag = rotate, wheel/pinch = zoom toward the pointer, right-drag/two fingers = pan
let viewW = 0, viewH = 0, orbitStamp=-Infinity, draggingOrbit=false, pendingHover=null;
function resize() { const w = Math.max(1, view.clientWidth), h = Math.max(1, view.clientHeight);
  quality.resize(); if (w === viewW && h === viewH) return;
  viewW = w; viewH = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); invalidateView();
}
orbit.addEventListener('change',()=>{orbitStamp=performance.now();invalidateView();});
orbit.addEventListener('start',()=>{draggingOrbit=true;orbit.dampingFactor=.34;orbitStamp=performance.now();invalidateView();});
orbit.addEventListener('end',()=>{draggingOrbit=false;orbit.dampingFactor=.23;orbitStamp=performance.now();invalidateView();});
$('quality').addEventListener('change', e => { quality.setMode(e.target.value); invalidate(); });
addEventListener('resize', resize); new ResizeObserver(resize).observe(view);
const draco = new DRACOLoader().setDecoderPath('./vendor/three/jsm/libs/draco/gltf/').setWorkerLimit(2);
const loader = new GLTFLoader().setDRACOLoader(draco);
const tl = new THREE.TextureLoader();

// ---------- per-variant state
let CATALL, CAT, V, man, rig = null, root, mixer, gltf, actions = {}, mats = {}, I0 = {}, rolling = false, tweens = {}, pageTex = [], screenMats = [], overlays = [], paintMats = [], paint0 = [];

let lightControls = new Set(), visibilityNodes = [];
const HOME = { pos: new THREE.Vector3(5.8, 2.2, 7.0), tgt: new THREE.Vector3(0, 0.75, 0) };   // glTF: front = +Z, left = +X
const LABEL = { door_fr: 'Pintu depan kanan (pemandu)', door_fl: 'Pintu depan kiri', door_rr: 'Pintu belakang kanan', door_rl: 'Pintu belakang kiri', bonnet: 'Bonet',
  tailgate: 'Pintu but', fuel_door: 'Penutup minyak (kiri)', charge_door: 'Penutup cas (kanan)', mirror_fold: 'Lipat cermin sisi', steer: 'Stereng (+kiri / −kanan)', wheel_roll: 'Putar roda',
  seat_dr: 'Kerusi pemandu (gelongsor)', seat_ps: 'Kerusi penumpang (gelongsor)', seat_dr_recline: 'Sandaran pemandu', seat_ps_recline: 'Sandaran penumpang', rear_fold_l: 'Lipat belakang 40 (kiri)',
  rear_fold_r: 'Lipat belakang 60 (kanan)', rear_armrest: 'Tempat letak tangan belakang', cargo_cover: 'Penutup kargo', fan: 'Kipas', temp: 'Suhu', vent: 'Bilah vent', knob: 'Tombol putar', orbit: 'Kamera orbit',
  console_lid: 'Penutup konsol tengah', roof_slide: 'Kaca bumbung (gelongsor)', roof_tilt: 'Kaca bumbung (condong)', roof_shade: 'Sunshade dibuka', cabin_entry: 'Laluan masuk kabin' };
const SWLABEL = { drl: 'DRL', light_bar: 'Light bar', headlights: 'Lampu utama', rear_lights: 'Lampu belakang', brake: 'Brek', turn_l: 'Signal kiri', turn_r: 'Signal kanan',
  hazard: 'Hazard', reverse: 'Gear undur', boot_light: 'Lampu but', ambient: 'Ambient', dash_illum: 'Lampu papan pemuka', screen_on: 'Skrin', cluster_on: 'Kluster', hud_on: 'HUD',
  ac: 'A/C', recirc: 'Edaran semula', map_light: 'Lampu peta', massage_dr: 'Urut (pemandu)', massage_ps: 'Urut (penumpang)' };
const CAMLABEL = [[/Exterior orbit/, 'Luaran (orbit)'], [/Front three-quarter/, 'Depan 3/4'], [/Rear three-quarter/, 'Belakang 3/4'], [/Driver POV|POV driver/, 'Pemandu'],
  [/passenger POV|POV front passenger/, 'Penumpang depan'], [/Rear left|rear left/, 'Belakang kiri'], [/Rear right|rear right/, 'Belakang kanan'], [/Dashboard|Cockpit/, 'Papan pemuka'],
  [/Steering/, 'Stereng'], [/Infotainment/, 'Skrin infotainmen'], [/Front climate|Front console/, 'Kawalan iklim depan'], [/Rear climate|Rear vent/, 'Vent & USB belakang'],
  [/Rear console/, 'Konsol belakang'], [/Engine bay|Bonnet bay/, 'Ruang enjin'], [/Wheel/, 'Roda'], [/Cargo|Boot inspection/, 'Ruang kargo'], [/roof \(cabin\)/, 'Bumbung (dalam)'],
  [/roof \(Exterior\)/, 'Bumbung (luar)'], [/Front storage/, 'Storan & port depan'], [/Driver display/, 'Paparan pemandu 10.2"'], [/Frunk/, 'Frunk depan']];
const camLabel = (n) => (CAMLABEL.find(([re]) => re.test(n)) || [0, n.replace(/^(P|V4|E) \| (\d+\w? )?/, '')])[1];
const camFind = (re) => man.cameras.find(n => re.test(n));
const CAMKEY = { driver: /Driver POV|POV driver/, engine: /Engine bay|Bonnet bay|Frunk/, wheel: /Wheel/, cargo: /Cargo|Boot inspection/, screen: /Infotainment/, roof: /roof \(cabin\)/ };
const EXTCAM = /chase|Exterior|three-quarter|Engine|Bonnet bay|Frunk|Wheel|Cargo|Boot inspection|roof \(Exterior\)/;
const fmt = (k, v) => k === 'temp' ? v.toFixed(1) + '°' : k === 'orbit' ? Math.round(v) + '°' : k === 'fan' ? Math.round(v) : (+v).toFixed(2);
const has = (k) => !!(man && man.controls[k]);
const hasSw = (k) => !!(man && man.switches && k in man.switches);

// ---------- baked clips
function setControl(k, v) {
  const c = man.controls[k]; if (!c) return;
  v = Math.min(c.hi, Math.max(c.lo, +v)); api.values[k] = v;
  let u = (v - c.lo) / (c.hi - c.lo); if (k === 'wheel_roll') u = ((v % 1) + 1) % 1;
  const a = actions[k]; if (!a) return; a.time = Math.min(u * c.duration, c.duration - 1e-6); poseDirty = true; if (lightControls.has(k)) lightDirty = true; invalidate();
  const el = $('in_' + k); if (el && +el.value !== v) el.value = v; const o = $('out_' + k); if (o) o.textContent = fmt(k, v);
}
function tween(k, to, dur = 1.4) { if (!has(k)) return; invalidate(); tweens[k] = { from: api.values[k] ?? man.controls[k].default, to, t0: performance.now(), dur }; }
const toggleOpen = (k) => tween(k, (api.values[k] ?? 0) > 0.5 ? 0 : 1, k === 'tailgate' ? 2.2 : k === 'cargo_cover' ? 1.6 : 1.2);

// ---------- switches: material emission, ambient colour, visibility, screen overlays
const hsv = (h) => { const f = (n) => { const k = (n + h * 6) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
function strengthOf(terms) { let s = 0; for (const [key, w] of Object.entries(terms)) s += key === 'base' ? w : w * key.split('*').reduce((p, c) => p * (api.values[c] ?? 0), 1); return s; }
function applyLights(blink = true) {
  if (!man || !root) return; lightDirty = false; invalidate();
  for (const [name, e] of Object.entries(man.emission.materials)) for (const m of (mats[name] || [])) m.emissiveIntensity = I0[name] * strengthOf(e.terms) / (e.export_strength || 1);
  if (man.ambient) { const rgb = hsv(api.values.ambient_hue ?? 0.58); for (const m of (mats[man.ambient.material] || [])) m.emissive.setRGB(...rgb); }
  for (const { o, v } of visibilityNodes) {
    if (!o) continue;
    const on = v.controls.some(k => (api.values[k] ?? 0) >= 0.5); const blinker = v.controls.includes('hazard'); o.visible = on && (!blinker || blink);
  }
  for (const o of overlays) o.visible = (api.values.screen_on ?? 1) >= 0.5;
  const on = (k) => (api.values[k] ?? 0) >= 0.5;
  W.setLamps({ head: on('headlights'), tail: on('rear_lights') || on('drl'), brake: on('brake'), rev: on('reverse') });
}
function updVent() { for (const k of ['vent_dr', 'vent_ps']) { const b = $('sw_' + k); if (b) { const l = Math.round(api.values[k] ?? 0); b.textContent = (k === 'vent_dr' ? 'Pengudaraan pemandu ' : 'Pengudaraan penumpang ') + l + '/3'; b.setAttribute('aria-pressed', l > 0); } } }
function setSwitch(k, v) {
  if (!hasSw(k)) return; api.values[k] = +v; if(+v>=.5 && ['turn_l','turn_r','hazard'].includes(k))AU.init(); if (k === 'vent_dr' || k === 'vent_ps') updVent(); const b = $('sw_' + k); if (b) b.setAttribute('aria-pressed', +v >= 0.5);
  if (k === 'ambient_hue') { $('hue').value = v; $('hueidx').textContent = Math.round(v * 255) + ' / 255'; } if (k === 'ui_page') setPage(v); applyLights(blinkPhase());
}
function setPage(i) {
  if (!pageTex.length) return; invalidate(); const n = pageTex.length; i = ((Math.round(i) % n) + n) % n; api.page = i; api.values.ui_page = i;
  for (const m of screenMats) { if (m.userData.slotMap) m.map = pageTex[i] || m.userData.originalMap; if (m.userData.slotEm) m.emissiveMap = pageTex[i] || m.userData.originalEm; }
  document.querySelectorAll('#pages button').forEach((b, j) => b.setAttribute('aria-pressed', j === i));
}
const blinkPhase = () => (performance.now() * .0015) % 1 < 0.55;

// ---------- paint colour (one paint material in every variant)
function setColour(name) {
  if (!CAT || !root) return; invalidate();
  const p = CAT.paints.list.find(x => x.name === name) || CAT.paints.list.find(x => x.name === CAT.paints.default);
  api.colour = p.name; paintMats.forEach((m, i) => { if (p.paint) m.color.set(p.paint); else m.color.copy(paint0[i]); });
  document.querySelectorAll('#paints button').forEach(b => b.setAttribute('aria-pressed', b.dataset.name === p.name));
  $('colourname').textContent = p.name; syncUrl();
}

// ---------- cameras & modes
function cancelCameraMotion() { cameraMotion = null; orbit.enabled = !api.follow; invalidateView(); }
function useCamera(name) {
  if (!root || !man) return;
  cancelCameraMotion(); const fromMode = api.camera ? (api.camera === 'free' || EXTCAM.test(api.camera) ? 'ext' : 'int') : api.mode, from = cam.position.clone(), target = orbit.target.clone(), fov = cam.fov;
  const damping = orbit.enableDamping; orbit.enableDamping = false; orbit.update();
  applyCamera(name); orbit.enableDamping = damping; invalidate();
  if (!api.ready || D.on || fromMode !== 'ext' || api.mode !== 'ext' || matchMedia('(prefers-reduced-motion: reduce)').matches || /Engine|Bonnet|Frunk|Wheel|Cargo|Boot|roof/.test(api.camera || '')) return;
  if (from.distanceToSquared(cam.position) < .002 && target.distanceToSquared(orbit.target) < .002) return;
  const start = new THREE.Spherical().setFromVector3(from.clone().sub(target));
  const end = new THREE.Spherical().setFromVector3(cam.position.clone().sub(orbit.target));
  end.theta = start.theta + Math.atan2(Math.sin(end.theta - start.theta), Math.cos(end.theta - start.theta));
  cameraMotion = { start, end, target, dest: orbit.target.clone(), fov, endFov: cam.fov, time: performance.now() };
  cam.position.copy(from); orbit.target.copy(target); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(target);
}
function applyCamera(name) {
  api.follow = null;
  if (name === 'chase') {
    const axis=new THREE.Vector3(0,1,0), distance=cam.aspect<.85?8.5:7.2;
    cam.position.set(0,2.8,-distance).applyAxisAngle(axis,D.yaw);
    orbit.target.set(0,.95,1.4).applyAxisAngle(axis,D.yaw);
    cam.fov=52;cam.near=.05;cam.updateProjectionMatrix();orbit.minDistance=2;orbit.maxDistance=22;orbit.enabled=true;orbit.update();
    api.camera='chase';setMode('ext',false);markCams('chase');return;
  }
  if (name === 'free') {
    const k = cam.aspect < 1.2 ? Math.min(2.4, Math.pow(1.2 / cam.aspect, 0.85)) : 1;
    orbit.enabled = true; cam.position.copy(HOME.tgt).addScaledVector(HOME.pos.clone().sub(HOME.tgt), k); orbit.target.copy(HOME.tgt); cam.fov = 35; cam.near = 0.05; cam.updateProjectionMatrix();
    orbit.minDistance = 1.2; orbit.maxDistance = 45; orbit.update(); api.camera = name; setMode('ext', false); markCams(name); return;
  }
  if (CAMKEY[name]) name = camFind(CAMKEY[name]) || 'free';
  if (name === 'free') return applyCamera('free');
  const P = man.camPoses && man.camPoses[name];
  if (P) {
    const base = gltf.scene; base.updateWorldMatrix(true, false); const inside = !EXTCAM.test(name);
    const p = new THREE.Vector3(...P.pos).applyMatrix4(base.matrixWorld), t = new THREE.Vector3(...P.look).applyMatrix4(base.matrixWorld);
    if (!inside && cam.aspect < 1.2) p.sub(t).multiplyScalar(Math.min(2.4, Math.pow(1.2 / cam.aspect, 0.85))).add(t);   // narrow screens: step back like the free orbit
    cam.position.copy(p); cam.fov = P.fov || 40; cam.near = inside ? 0.01 : 0.05; cam.updateProjectionMatrix(); cam.lookAt(t);
    orbit.minDistance = inside ? 0.02 : 0.6; orbit.maxDistance = inside ? 2.5 : 45; orbit.enabled = true;
    orbit.target.copy(inside ? p.clone().addScaledVector(t.clone().sub(p).normalize(), 0.25) : t); orbit.update(); api.camera = name;
    setMode(inside ? 'int' : 'ext', false); markCams(name); return;
  }
  const c = root.getObjectByName(S(name)); if (!c) return fail('kamera tiada: ' + name);
  const cc = c.isCamera ? c : c.children.find(x => x.isCamera) || c;
  cc.updateWorldMatrix(true, false); const p = new THREE.Vector3(), q = new THREE.Quaternion(); cc.getWorldPosition(p); cc.getWorldQuaternion(q);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q); const inside = !EXTCAM.test(name);
  cam.position.copy(p); cam.quaternion.copy(q); cam.fov = cc.isPerspectiveCamera ? cc.fov : 40; cam.near = inside ? 0.01 : 0.05; cam.updateProjectionMatrix();
  orbit.minDistance = inside ? 0.02 : 0.6; orbit.maxDistance = inside ? 2.5 : 45; orbit.enabled = true;
  orbit.target.copy(p.clone().add(fwd.multiplyScalar(inside ? 0.25 : 2.5))); orbit.update(); api.camera = name;
  setMode(inside ? 'int' : 'ext', false); markCams(name);
}
const markCams = (name) => {
  document.querySelectorAll('#cams button[data-cam]').forEach(b => b.setAttribute('aria-pressed', b.dataset.cam === name));
  for(const b of document.querySelectorAll('#drive-cams button')) b.setAttribute('aria-pressed',b.dataset.view==='driver'?CAMKEY.driver.test(name):b.dataset.view===name);
};
function setDriveCamera(name){
  if(!api.ready)return;
  setAutoRotate(false); if (name==='driver'&&!camFind(CAMKEY.driver)){toast('Kamera pemandu tidak tersedia untuk model ini');return;}
  D.follow=true;$('followbtn').setAttribute('aria-pressed','true');useCamera(name);
}
function followCam() {
  const c = root.getObjectByName(S(api.follow)); if (!c) return; const cc = c.isCamera ? c : c.children.find(x => x.isCamera) || c;
  cc.updateWorldMatrix(true, false); cc.getWorldPosition(cam.position); cc.getWorldQuaternion(cam.quaternion);
  if (cc.isPerspectiveCamera && Math.abs(cam.fov - cc.fov) > 1e-3) { cam.fov = cc.fov; cam.updateProjectionMatrix(); }
}
function enterCabin() {
  if (!man?.cabin_entry) return; cancelCameraMotion(); const E = man.cabin_entry.camera;
  useCamera(E); cameraMotion = null; setControl('cabin_entry', 0); api.follow = E; orbit.enabled = false; cam.near = 0.01; cam.updateProjectionMatrix();
  api.entry = 'door'; tween('door_fr', 1, 1.2); const token = api.variant;
  setTimeout(() => { if (api.follow !== E || api.variant !== token) return; api.entry = 'path'; tween('cabin_entry', 1, 4.0);
    setTimeout(() => { if (api.follow !== E || api.variant !== token) return; api.entry = 'done'; useCamera('driver'); orbit.enabled = true; }, 4200); }, 1300);
}
function recallMemory(slot) {
  const p = man.seat_memory?.[String(slot)]; if (!p) return; api.memory = +slot;
  for (const [k, v] of Object.entries(p)) tween(k, v, 1.6);
  document.querySelectorAll('#mem button').forEach(b => b.setAttribute('aria-pressed', b.dataset.slot === String(slot))); toast('Memori kerusi pemandu ' + slot + ' (simulasi)');
}
function roofToggle(which) {
  const v = api.values; if (!has('roof_slide') && !has('roof_shade')) return;
  if (which === 'slide') { const open = (v.roof_slide ?? 0) < .5; if ((v.roof_tilt ?? 0) > 0) tween('roof_tilt', 0, .8); if (open && (v.roof_shade ?? 0) < .5) tween('roof_shade', 1, 2.2); tween('roof_slide', open ? 1 : 0, 3.0); }
  if (which === 'tilt') { if ((v.roof_slide ?? 0) > 0) tween('roof_slide', 0, 2.0); tween('roof_tilt', (v.roof_tilt ?? 0) > .5 ? 0 : 1, 1.2); }
  if (which === 'shade') tween('roof_shade', (v.roof_shade ?? 0) > .5 ? 0 : 1, 2.4);
}
function setMode(m, moveCam = true) {
  invalidate(); api.mode = m; $('m_ext').setAttribute('aria-pressed', m === 'ext'); $('m_int').setAttribute('aria-pressed', m === 'int');
  scene.environmentIntensity = (m === 'int' ? ENV_IN : ENV_OUT) * W.envScale;
  if (moveCam) useCamera(m === 'ext' ? 'free' : 'driver');
}
function setNight(on) { night = !!on; $('night').setAttribute('aria-pressed', night); W.setNight(night); applyLights(blinkPhase()); setMode(api.mode, false); }
function setEnv(e) { if(e==='studio'&&D.on)setDrive(false); W.setEnv(e); document.querySelectorAll('#envseg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.env === W.env)); setMode(api.mode, false); syncUrl(); }
function zoom(f) {   // dolly toward / away from the orbit target, inside the current limits
  if (api.follow) return; cancelCameraMotion(); const off = cam.position.clone().sub(orbit.target);
  cam.position.copy(orbit.target).add(off.setLength(THREE.MathUtils.clamp(off.length() * f, orbit.minDistance, orbit.maxDistance))); orbit.update();
}
function setAutoRotate(on) { cancelCameraMotion(); orbit.autoRotate = !!on; invalidate(); $('autorot').setAttribute('aria-pressed', !!on); }
// "Ikut kursor" mode: click the view once → the car follows the mouse (no button held); click again → it lets go and stays put.
// Dragging still rotates 1:1 and the mouse wheel zooms toward the cursor in every mode. Touch keeps the normal one-finger rotate.
let hoverRot = false, hoverOn = false, hoverRef = null, downAt = null;
function hoverUI() {
  renderer.domElement.style.cursor = hoverRot ? (hoverOn ? 'grabbing' : 'grab') : '';
  const el = $('hoverstate'); el.hidden = !hoverRot;
  el.textContent = hoverOn ? '🖱 Kereta ikut kursor · klik untuk lepas' : '🖱 Klik pada paparan untuk kereta ikut kursor · roda = zoom';
  el.classList.toggle('on', hoverOn);
}
function setHoverRot(on) { hoverRot = !!on; hoverOn = false; hoverRef = null; pendingHover=null; $('hoverrot').setAttribute('aria-pressed', hoverRot); if (hoverRot) setAutoRotate(false); hoverUI(); }
function setHoverEngaged(on) { hoverOn = !!on && hoverRot; hoverRef = null; pendingHover=null; hoverUI(); }
function setOrbitAngles(az, pol) {
  cancelCameraMotion(); const off = cam.position.clone().sub(orbit.target), sph = new THREE.Spherical().setFromVector3(off);
  sph.theta = az; sph.phi = THREE.MathUtils.clamp(pol, 0.12, orbit.maxPolarAngle); off.setFromSpherical(sph); cam.position.copy(orbit.target).add(off); orbit.update();
}
function onHoverMove(e) {
  if (!hoverRot || !hoverOn || e.buttons || api.follow || e.pointerType === 'touch') return;
  const r = renderer.domElement.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (!hoverRef) { hoverRef = { x, y, az: orbit.getAzimuthalAngle(), pol: orbit.getPolarAngle() }; return; }
  pendingHover={az:hoverRef.az-(x-hoverRef.x)*Math.PI*1.6,pol:hoverRef.pol+(y-hoverRef.y)*Math.PI*.5};orbitStamp=performance.now();invalidateView();
}

// ---------- all lights
const LIGHT_KEYS = ['drl', 'light_bar', 'headlights', 'rear_lights', 'brake', 'hazard', 'reverse', 'boot_light', 'ambient', 'dash_illum', 'map_light', 'screen_on', 'cluster_on', 'hud_on'];
let allOn = false;
function allLights(on = !allOn) {
  allOn = !!on; for (const k of LIGHT_KEYS) if (hasSw(k)) setSwitch(k, allOn ? 1 : man.switches[k].default);
  $('alllights').setAttribute('aria-pressed', allOn); toast(allOn ? 'Semua lampu & skrin dihidupkan' : 'Lampu kembali ke tetapan asal');
}

// ---------- driving simulator (arcade physics in drive.js; the car stays at the origin and the ground scrolls)
const OPENINGS = ['door_fr', 'door_fl', 'door_rr', 'door_rl', 'bonnet', 'tailgate', 'fuel_door', 'charge_door', 'mirror_fold', 'cargo_cover'];
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
const hornHeld = { key: false, btn: false }; const hornOn = () => hornHeld.key || hornHeld.btn;
const qa = new THREE.Quaternion();
function setupRig() {
  rig = null; const R = man.rig; if (!R) return;
  const get = (n) => { const o = root.getObjectByName(S(n)); if (!o) { fail('pivot tiada: ' + n); return null; } return { o, q: o.quaternion.clone() }; };
  rig = { spin: R.spin.map(get).filter(Boolean), knuckle: (R.knuckle || []).map(get).filter(Boolean), wheel: R.steeringWheel ? get(R.steeringWheel) : null,
    sa: new THREE.Vector3(...R.spinAxis), ka: new THREE.Vector3(...R.knuckleAxis), wa: new THREE.Vector3(...R.steeringAxis),
    road: R.roadWheelDeg * Math.PI / 180, lock: R.steeringWheelDeg * Math.PI / 180, angle: 0, steer: 0 };
}
function poseRig() {   // angle: wheel roll (rad, + = rolling forward); steer: -1..1, + = left (same sign as the PHEV steer clip)
  if (!rig) return; invalidate();
  for (const p of rig.spin) p.o.quaternion.copy(p.q).multiply(qa.setFromAxisAngle(rig.sa, rig.angle));
  for (const p of rig.knuckle) p.o.quaternion.copy(p.q).multiply(qa.setFromAxisAngle(rig.ka, rig.steer * rig.road));
  if (rig.wheel) rig.wheel.o.quaternion.copy(rig.wheel.q).multiply(qa.setFromAxisAngle(rig.wa, rig.steer * rig.lock));
}
const setText=(id,value)=>{const el=$(id); if(el&&el.textContent!==String(value))el.textContent=value;};
function releaseDriveControls(){
  for(const k in D.input)D.input[k]=false;
  D.reverseHold=0;hornHeld.key=hornHeld.btn=false;D.rev=0;requestFrame();
  document.querySelectorAll('#hud button.on,#horn.on,#revbtn.on').forEach(el=>el.classList.remove('on'));
}
function updateDriveHUD(){
  if(!E)return;
  const speed=Math.round(Math.abs(D.v)*3.6), info=roadInfo(roadMode,D.x,D.z), minutes=Math.floor(E.seconds/60),seconds=Math.floor(E.seconds%60);
  const flow=E.battery<=.000001&&E.fuel<=.000001?'HABIS':E.flow==='HIBRID'&&E.fuel<=0?'EV':E.flow;
  setText('spd',speed);setText('gear',D.gear);setText('src',flow);
  setText('rpm',D.engine?Math.round(D.rpm/50)*50+' rpm':'motor elektrik');
  setText('soc',E.soc.toFixed(1)+'%');setText('trip-km',(E.distance/1000).toFixed(2)+' km');setText('trip-time',minutes+':'+String(seconds).padStart(2,'0'));
  setText('trip-distance-detail',(E.distance/1000).toFixed(2)+' km');setText('trip-time-detail',minutes+':'+String(seconds).padStart(2,'0'));setText('trip-soc-detail',E.soc.toFixed(1)+'%');
  setText('power-kw',Math.abs(E.kw).toFixed(1)+' kW');setText('power-label',E.kw<0?'Dicas semula':'Kuasa bateri');
  setText('fuel-left',E.fuel.toFixed(2)+' L');setText('trip-used',E.used.toFixed(3)+' kWh');setText('trip-regen',E.recovered.toFixed(3)+' kWh');
  setText('trip-fuel',E.fuelUsed.toFixed(3)+' L');
  setText('flow-battery',E.soc.toFixed(1)+'%');setText('flow-fuel',E.fuel.toFixed(2)+' L');
  setText('flow-arrow',E.kw<-.01?'←':'→');setText('flow-wheels',flow==='REGEN'?'REGEN':flow==='READY'?'Sedia':'Pacu');
  $('energy-flow').dataset.battery=E.kw<-.01?'regen':E.kw>.01?'draw':'idle';
  $('energy-flow').dataset.petrol=E.fuelRate>.01?'draw':'idle';
  setText('trip-consumption',E.distance>=100?((E.used-E.recovered)/Math.max(.001,E.distance/1000)*100).toFixed(1)+' kWh/100 km':'—');
  setText('trip-capacity',E.nominal.toFixed(2).replace(/0$/,'').replace(/\.$/,'')+' kWh nominal');
  setText('drive-note',!info.onRoad?'KELUAR JALAN · KUASA DIKURANGKAN':E.notice||'SIMULASI · '+ROADS[roadMode].name.toUpperCase());
  $('soc-fill').style.width=E.soc+'%';$('soc-fill').style.background=E.soc<=15?'#ef6455':'#70ebaa';
  $('drive-flow').dataset.flow=flow;$('speed-limit').hidden=!info.displayLimit;setText('speed-limit',info.displayLimit);
  $('speed-limit').classList.toggle('over',speed>info.displayLimit&&info.displayLimit>0);
}
function resetTrip(){
  if(!V||!CAT)return;
  releaseDriveControls();D.v=D.thr=D.brk=D.steer=0;D.x=D.odo=0;D.z=roadMode==='city'?14:0;
  D.gear=D.on?'D':'P';D.engine=false;D.engineForced=false;D.rpm=0;D.offRoad=false;
  if(has('steer'))setControl('steer',0);
  if(rig){rig.steer=0;rig.angle=0;poseRig();}
  if(hasSw('brake'))setSwitch('brake',0);if(hasSw('reverse'))setSwitch('reverse',0);
  $('engbtn').setAttribute('aria-pressed','false');setText('engbtn','Hidupkan enjin petrol');
  E=createEnergy(V.key,CAT.model.powertrain,+$('start-soc').value,+$('start-fuel').value);
  $('fuel-settings').hidden=!E.phev;$('fuel-live').hidden=!E.phev;$('fuel-metrics').hidden=!E.phev;$('power-quick').hidden=!E.phev;$('flow-petrol').hidden=!E.phev;
  D.speedLimit=ROADS[roadMode].limit;W.resetRoad();W.setRoadPosition(D.x,D.z);resetYaw();
  if(D.on){W.setRoad(roadMode);W.setRoadPosition(D.x,D.z);if(api.mode==='int')setDriveCamera('driver');else setDriveCamera('chase');}
  updateDriveHUD();invalidate();
}
function setRoad(kind){
  if(!ROADS[kind])return;roadMode=kind;$('road-mode').value=kind;$('road-quick').value=kind;
  if(V){resetTrip();if(W.env==='luar'){W.setRoad(kind);W.setRoadPosition(D.x,D.z);}}
}
function setProfile(profile){
  if(!PROFILES[profile])return;D.profile=profile;$('drive-profile').value=profile;$('profile-quick').value=profile;
}
function setRegen(level){
  if(!REGEN[level])return;D.regen=level;$('regen-level').value=level;$('regen-quick').value=level;
}
function setDrive(on) {
  if (on && !api.ready) return; cancelCameraMotion(); invalidate();
  D.on = !!on; for (const id of ['drivebtn', 'drive2']) $(id).setAttribute('aria-pressed', D.on);
  $('drive2').textContent = D.on ? '■ Berhenti pandu' : '🚗 Mula pandu'; $('hud').hidden = $('drivebar').hidden = !D.on; $('badge').hidden = D.on;
  $('view').classList.toggle('driving',D.on);
  if (D.on) {
    AU.init(); if(!E)resetTrip(); if (W.env === 'studio') setEnv('luar'); W.setRoad(roadMode);W.setRoadPosition(D.x,D.z); for (const k of OPENINGS) if ((api.values[k] ?? 0) > 0.01) tween(k, 0, 1.0);
    D.gear = 'D'; D.reverseHold = 0; setDriveCamera(api.mode==='int'?'driver':'chase'); updateDriveHUD();
    if(innerWidth<=820&&$('panel').classList.contains('open'))$('drawer').click();
    renderer.domElement.focus({preventScroll:true});toast('Pandu: W/↑ minyak · S/↓ brek (tahan = undur) · A D/← → stereng · H hon');
  } else {
    releaseDriveControls(); D.v = D.thr = D.brk = D.steer = 0; D.gear = 'P'; D.reverseHold = 0;
    if (has('steer')) setControl('steer', 0); if (rig) { rig.steer = 0; poseRig(); } if (hasSw('brake')) setSwitch('brake', 0); if (hasSw('reverse')) setSwitch('reverse', 0);
    if(E){E.kw=E.regenKw=E.fuelRate=0;E.flow='READY';updateDriveHUD();}
  }
}
function resetYaw() { invalidate(); D.yaw = 0; if (root) root.rotation.y = 0; W.setYaw(0); }
function toggleEngine(on = !D.engineForced) {
  if(on&&E&&(!E.phev||E.fuel<=0)){toast('Enjin petrol tidak tersedia');return;}
  if(on&&D.mode==='ev')setPower('hibrid');
  if(on)AU.init(); requestFrame(); const was = D.engine; D.engineForced = !!on; if (D.engineForced && !was) AU.crank();
  $('engbtn').setAttribute('aria-pressed', D.engineForced); $('engbtn').textContent = D.engineForced ? 'Matikan enjin petrol' : 'Hidupkan enjin petrol';
}
function setPower(mode) { if(mode==='ev'&&D.engineForced)toggleEngine(false); D.mode = mode === 'ev' ? 'ev' : 'hibrid'; $('power-quick').value=D.mode; document.querySelectorAll('#pwrseg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === D.mode)); }
function holdBtn(el, on, off) {
  const down = (e) => { e.preventDefault(); AU.init(); try { el.setPointerCapture(e.pointerId); } catch {} el.classList.add('on'); on(); requestFrame(); };
  const up = () => { if (!el.classList.contains('on')) return; el.classList.remove('on'); off(); requestFrame(); };
  el.addEventListener('pointerdown', down); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, up);
  el.addEventListener('contextmenu', e => e.preventDefault());
}
const tyreCirc = () => 2 * Math.PI * (V?.tyreRadius || 0.355);
let lastBlink = false, lastHud = 0;
function simStep(dt) {
  const oldV=D.v;
  if(E){const limits=energyLimits(E,D.mode);D.powerAvailable=limits.available;D.engineAllowed=limits.engineAllowed;D.forceHybrid=limits.forceHybrid;D.hasFuel=limits.hasFuel;}
  D.offRoad=D.on&&!roadInfo(roadMode,D.x,D.z).onRoad;
  const r = driveStep(D, dt);
  if(D.on&&E)stepEnergy(E,{dt,oldV,v:D.v,distance:r.distance,engine:D.engine,throttle:D.thr,regen:D.regen,ac:$('drive-ac').checked,regenerating:!D.input.up||D.input.down});
  if (r.dist || r.dyaw) {
    invalidate();
    root.rotation.y = D.yaw; W.setYaw(D.yaw); W.scroll(-r.dx, -r.dz); W.setRoadPosition(D.x,D.z);
    if (r.dyaw && !api.follow && (D.follow || api.mode === 'int')) {   // keep the view locked to the car while it turns
      const c = Math.cos(r.dyaw), s = Math.sin(r.dyaw);
      for (const p of [cam.position, orbit.target]) { const x = p.x, z = p.z; p.x = x * c + z * s; p.z = -x * s + z * c; }
    }
    if (has('wheel_roll')) { let w = ((api.values.wheel_roll ?? 0) + r.dist / tyreCirc()) % 1; if (w < 0) w += 1; setControl('wheel_roll', w); }
  }
  if (has('steer') && D.on && Math.abs((api.values.steer ?? 0) - D.steer) > 1e-4) setControl('steer', D.steer);
  if (rig && (r.dist || (D.on && rig.steer !== D.steer))) { rig.angle = (rig.angle + r.dist / (V?.tyreRadius || 0.355)) % (2 * Math.PI); if (D.on) rig.steer = D.steer; poseRig(); }
  if (D.on) {
    if (hasSw('brake') && ((api.values.brake ?? 0) >= .5) !== r.braking) setSwitch('brake', r.braking ? 1 : 0);
    if (hasSw('reverse') && ((api.values.reverse ?? 0) >= .5) !== r.reversing) setSwitch('reverse', r.reversing ? 1 : 0);
    const now = performance.now();
    if (now - lastHud >= 50) {
      lastHud = now;
      updateDriveHUD();
    }
  }
}

// ---------- hotspots: shown only when the node AND the control/switch exist in the loaded variant
const tag = (k) => V.tags?.[k] || '';
const HS = () => [
  ['ext', 'Bonet · frunk depan', 'PIVOT_HOOD', 'bonnet', () => { const open = (api.values.bonnet ?? 0) < .5; tween('bonnet', open ? 1 : 0, 1.4); if (open) { const token = root; setTimeout(() => { if (api.ready && root === token) useCamera('engine'); }, 900); } }],
  ['ext', 'Pintu but elektrik', 'PIVOT_TAILGATE', 'tailgate', () => toggleOpen('tailgate')],
  ['ext', 'Port cas CCS2 (DC ' + tag('dc') + ')', 'ChargePort_Shutline_R', null, () => toast('Port cas CCS2 di sisi kanan depan · AC 11 kW / DC ' + tag('dc') + ' (penutup tidak dianimasikan)')],
  ['ext', 'Pintu pemandu', 'Handle_Front_R', 'door_fr', () => toggleOpen('door_fr')],
  ['ext', tag('wheel'), 'PIVOT_SPIN_FL', null, () => useCamera('wheel')],
  ['ext', 'Lampu belakang penuh lebar', 'High_Brake_Lamp', 'sw:rear_lights', () => setSwitch('rear_lights', api.values.rear_lights >= .5 ? 0 : 1)],
  ['int', 'Tirai bumbung panoramik', 'PIVOT_ROOF_SHADE', 'roof_shade', () => roofToggle('shade')],
  ['int', 'Penutup konsol tengah', 'CONSOLE_LID', 'console_lid', () => toggleOpen('console_lid')],
  ['int', 'Lampu bumbung', 'Overhead_Lamp_L', 'sw:map_light', () => setSwitch('map_light', api.values.map_light >= .5 ? 0 : 1)],
  ['int', 'Port USB belakang', 'REAR_USB_C', null, () => toast('Port USB-A dan USB-C untuk penumpang belakang')],
  ['int', 'Penutup kargo', 'Cover_Cassette', 'cargo_cover', () => toggleOpen('cargo_cover')],
  ['ext', 'Light bar penuh lebar', 'Badan | Full-width front light bar (Premium, illuminated)', 'sw:light_bar', () => setSwitch('light_bar', api.values.light_bar >= .5 ? 0 : 1)],
  ['ext', 'Bonet · ruang enjin PHEV', 'Bonet', 'bonnet', () => { const open = (api.values.bonnet ?? 0) < .5; tween('bonnet', open ? 1 : 0, 1.4); if (open) { const token = root; setTimeout(() => { if (api.ready && root === token) useCamera('engine'); }, 900); } }],
  ['ext', has('charge_door') ? 'Pintu but berkuasa' : 'Pintu but', 'Pintu but', 'tailgate', () => toggleOpen('tailgate')],
  ['ext', 'Port cas (CCS2, DC ' + tag('dc') + ')', 'P3 | charge flap', 'charge_door', () => toggleOpen('charge_door')],
  ['ext', 'Bumbung kaca panoramik', 'PP | Panoramic roof front glass (slide / tilt)', 'roof_slide', () => roofToggle('slide')],
  ['ext', 'Sensor parkir depan', 'PP | Parking sensor front L inner', null, () => toast('Sensor parkir depan x4 + belakang x4')],
  ['ext', 'Penutup minyak', 'P3 | fuel flap', 'fuel_door', () => toggleOpen('fuel_door')],
  ['ext', 'Cermin sisi lipat auto', 'P3 | Mirror head R (Pintu depan kanan)', 'mirror_fold', () => toggleOpen('mirror_fold')],
  ['ext', 'Pintu pemandu', 'Pintu depan kanan', 'door_fr', () => toggleOpen('door_fr')],
  ['ext', tag('wheel'), 'Roda Depan Kiri', null, () => camFind(CAMKEY.wheel) ? useCamera('wheel') : toast(tag('wheel'))],
  ['ext', 'Kamera 360°', 'P3 | 360 camera (front bumper)', null, () => { setPage(4); toast('Kamera 360°: lihat halaman DEMO pada skrin'); }],
  ['ext', 'Penutup kargo boleh tarik', 'P4 | Cargo cover cassette', 'cargo_cover', () => toggleOpen('cargo_cover')],
  ['int', 'Head-up display', 'P4 | HUD projector aperture', 'sw:hud_on', () => setSwitch('hud_on', api.values.hud_on >= .5 ? 0 : 1)],
  ['int', 'Skrin infotainmen (halaman seterusnya)', 'CENTER_SCREEN_SURFACE', null, () => pageTex.length ? setPage(api.page + 1) : toast('Skrin DEMO, bukan perisian Proton')],
  ['int', 'Pengecas tanpa wayar', 'P4 | Wireless charger pad icon (Premium)', null, () => toast('Pengecas telefon tanpa wayar di konsol tengah')],
  ['int', 'Kerusi berkuasa & berventilasi', 'P4 | Power seat switches L', 'seat_ps_recline', () => { setPage(2); tween('seat_ps_recline', (api.values.seat_ps_recline ?? 0) > .3 ? 0 : .6); }],
  ['int', 'Warna lampu ambient', 'Dash_Ambient_L', 'sw:ambient_hue', () => setSwitch('ambient_hue', ((api.values.ambient_hue ?? .58) + 0.17) % 1)],
  ['int', 'Cermin pandang belakang', 'Muka cermin', null, () => toast(hasSw('hud_on') ? 'Cermin pandang belakang auto-malap' : 'Cermin pandang belakang')],
  ['int', 'Pembesar suara sandaran kepala', 'P4 | Headrest speakers L (Flyme Sound)', null, () => setPage(3)],
  ['int', 'Tempat letak tangan belakang', 'P4 | Rear centre armrest', 'rear_armrest', () => toggleOpen('rear_armrest')],
  ['int', 'Sunshade (buka / tutup)', 'PP | Headliner aperture bezel', 'roof_shade', () => roofToggle('shade')],
  ['int', 'Konsol atas · lampu peta', 'PP | Overhead console: sunroof + shade switches, SOS', 'sw:map_light', () => setSwitch('map_light', api.values.map_light >= .5 ? 0 : 1)],
  ['int', 'Urut & pengudaraan kerusi (CKD)', 'PP | Seat massage + ventilation buttons R', 'sw:massage_dr', () => { setPage(6); setSwitch('massage_dr', api.values.massage_dr >= .5 ? 0 : 1); }],
  ['int', 'Memori kerusi pemandu 1-2-3', 'PP | Driver seat memory buttons (SET 1 2 3)', 'mem', () => recallMemory((api.memory % 3) + 1)],
];
let hsEls = [];
function buildHotspots() {
  for (const h of hsEls) h.el.remove(); hsEls = [];
  for (const [mode, label, node, need, fn] of HS()) {
    const ok = !need || (need === 'mem' ? Object.keys(man.seat_memory || {}).length : need.startsWith('sw:') ? hasSw(need.slice(3)) : has(need));
    const o = root.getObjectByName(S(node)); if (!o || !ok || !label) continue;
    const el = document.createElement('div'); el.className = 'hs'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', label);
    el.innerHTML = `<span class="dot">+</span><span class="lbl"></span>`; el.querySelector('.lbl').textContent = label;
    el.onclick = fn; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } };
    o.updateWorldMatrix(true, true);
    const center = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
    const anchor = o.worldToLocal(center);
    view.appendChild(el); hsEls.push({ el, o, mode, label, anchor, p: new THREE.Vector3(), last: '' });
  }
}
let showHs = true;
function placeHotspots() {
  for (const h of hsEls) {
    if (!showHs || D.on || h.mode !== api.mode) { h.el.hidden = true; continue; }
    h.p.copy(h.anchor).applyMatrix4(h.o.matrixWorld);
    const d = h.p.distanceTo(cam.position), v = h.p.project(cam);
    const ok = v.z >= -1 && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && d > 0.15;
    if (h.el.hidden === ok) h.el.hidden = !ok;
    if (ok) { const xy = 'translate3d(' + Math.round((v.x + 1) / 2 * viewW) + 'px,' + Math.round((1 - v.y) / 2 * viewH) + 'px,0) translate(-50%,-50%)';
      if (xy !== h.last) { h.el.style.transform = xy; h.last = xy; } }
  }
}
let toastT; function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2600); }

// ---------- UI builders (rebuilt for every variant)
function slider(group, k) {
  if (!has(k)) return; const c = man.controls[k], step = k === 'fan' ? 1 : k === 'temp' ? 0.5 : k === 'orbit' ? 1 : 0.01;
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = `<label for="in_${k}">${LABEL[k] || k}</label><input id="in_${k}" type="range" min="${c.lo}" max="${c.hi}" step="${step}" value="${c.default}"><output id="out_${k}">${fmt(k, c.default)}</output>`;
  $(group).appendChild(row); row.querySelector('input').addEventListener('input', e => { delete tweens[k]; setControl(k, +e.target.value); });
}
function button(group, text, fn, id) { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; if (id) b.id = id; $(group).appendChild(b); return b; }
function swButton(group, k) { if (!hasSw(k)) return; const b = button(group, SWLABEL[k] || k, () => setSwitch(k, (api.values[k] ?? 0) >= .5 ? 0 : 1), 'sw_' + k); b.setAttribute('aria-pressed', man.switches[k].default >= .5); }
const GROUPS = ['cams', 'g_open', 'b_open', 'g_roof', 'b_roof', 'b_lights', 'g_drive', 'g_seats', 'b_seatplus', 'mem', 'g_cabin', 'b_cabin', 'pages', 'g_misc'];
function buildUI() {
  for (const g of GROUPS) $(g).replaceChildren();
  // views
  button('cams', 'Orbit bebas', () => useCamera('free')).dataset.cam = 'free';
  if (man.cabin_entry) button('cams', '▶ Masuk kabin (pintu pemandu)', enterCabin, 'entry');
  for (const n of man.cameras) { if (man.cabin_entry && n === man.cabin_entry.camera) continue; button('cams', camLabel(n), () => useCamera(n)).dataset.cam = n; }
  // openings
  for (const k of ['door_fr', 'door_fl', 'door_rr', 'door_rl', 'bonnet', 'tailgate', 'fuel_door', 'charge_door', 'mirror_fold']) slider('g_open', k);
  button('b_open', '⇄ Semua pintu', () => { const to = (api.values.door_fr ?? 0) > .5 ? 0 : 1; for (const d of ['door_fr', 'door_fl', 'door_rr', 'door_rl']) tween(d, to); });
  for (const k of ['bonnet', 'tailgate', 'charge_door', 'fuel_door', 'mirror_fold', 'console_lid']) if (has(k)) button('b_open', '⇄ ' + LABEL[k], () => toggleOpen(k));
  // roof
  $('sec_roof').hidden = !has('roof_slide') && !has('roof_shade');
  for (const k of ['roof_slide', 'roof_tilt', 'roof_shade']) slider('g_roof', k);
  for (const [t, w, k] of [['⇄ Buka / tutup kaca', 'slide', 'roof_slide'], ['⇄ Condong (vent)', 'tilt', 'roof_tilt'], ['⇄ Sunshade', 'shade', 'roof_shade']]) if (has(k)) button('b_roof', t, () => roofToggle(w));
  if (!$('sec_roof').hidden) swButton('b_roof', 'map_light');
  // lights
  for (const k of ['drl', 'light_bar', 'headlights', 'rear_lights', 'brake', 'turn_l', 'turn_r', 'hazard', 'reverse', 'boot_light', 'ambient', 'dash_illum']) swButton('b_lights', k);
  $('sec_lights').hidden = !$('b_lights').children.length;
  // drive
  for (const k of ['steer', 'wheel_roll']) slider('g_drive', k);
  // seats
  for (const k of ['seat_dr', 'seat_ps', 'seat_dr_recline', 'seat_ps_recline', 'rear_fold_l', 'rear_fold_r', 'rear_armrest', 'cargo_cover', 'console_lid']) slider('g_seats', k);
  for (const k of ['massage_dr', 'massage_ps']) swButton('b_seatplus', k);
  for (const k of ['vent_dr', 'vent_ps']) if (hasSw(k)) button('b_seatplus', '', () => setSwitch(k, (Math.round(api.values[k] ?? 0) + 1) % 4), 'sw_' + k);
  $('h_seatplus').hidden = !$('b_seatplus').children.length;
  for (const s_ of Object.keys(man.seat_memory || {})) button('mem', 'Memori ' + s_, () => recallMemory(s_)).dataset.slot = s_;
  $('h_mem').hidden = !$('mem').children.length;
  // cabin
  for (const k of ['fan', 'temp', 'vent', 'knob']) slider('g_cabin', k);
  for (const k of ['screen_on', 'cluster_on', 'hud_on', 'ac', 'recirc']) swButton('b_cabin', k);
  const names = ['Kenderaan', 'Tenaga', 'Iklim', 'Bunyi', 'Paparan 360°', 'Tetapan', 'Kerusi'];
  pageTex.forEach((_, i) => button('pages', names[i] || 'Halaman ' + (i + 1), () => setPage(i)));
  $('h_pages').hidden = !pageTex.length; $('h_hue').hidden = $('hue').hidden = !man.ambient;
  slider('g_misc', 'orbit');
  $('camcount').textContent = man.cameras.length - (man.cabin_entry ? 1 : 0) + ' kamera' + (man.cabin_entry ? ' + masuk kabin' : '');
}
function buildSpec() {
  $('vname').textContent = CAT.model.name + ' ' + (V.label || V.name);
  $('title').textContent = CAT.model.short + ' ' + (V.label || V.name);
  const dl = $('spec'); dl.replaceChildren();
  for (const [k, v] of V.summary) { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; dl.append(dt, dd); }
  document.querySelectorAll('#variants button').forEach(b => b.setAttribute('aria-pressed', b.dataset.key === V.key));
}

// ---------- finance panel: values from the calculator are shown as-is; local edits recompute with the calculator's flat-rate rule
const F = { fromCalc: false };
function finance() {
  const fd = CAT.finance_defaults;
  const otrMode = $('f_mode').value, dpSel = $('f_dp').value, years = +$('f_years').value, rate = +$('f_rate').value;
  const otr = otrMode === 'dengan' ? V.otr : V.otr - V.ins;
  const dp = dpSel.startsWith('rm') ? +dpSel.slice(2) : Math.round(otr * (+dpSel) / 100);
  const loan = Math.max(0, otr - dp), months = years * 12, mo = months ? loan * (1 + rate / 100 * years) / months : 0;
  return { otr, dp, loan, months, mo, fd };
}
function showFinance() {
  let r = finance(); let src = 'Anggaran kiraan (kadar rata, sama formula seperti kalkulator)';
  if (F.fromCalc && F.calc && F.calc.v === V.key) { r = { ...r, ...F.calc }; src = 'Nilai dihantar dari kalkulator'; }
  $('f_otr').textContent = 'RM ' + rm(r.otr); $('f_dpv').textContent = 'RM ' + rm(r.dp); $('f_loan').textContent = 'RM ' + rm(r.loan);
  $('f_mo').textContent = 'RM ' + (+r.mo).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); $('f_months').textContent = r.months + ' bulan'; $('f_src').textContent = src;
  api.finance = r;
}
function initFinance() {
  const fd = CAT.finance_defaults;
  const addOpt = (id, val, label) => { if (val != null && ![...$(id).options].some(o => o.value === val) && /^(rm)?\d{1,7}$/.test(val)) $(id).add(new Option(label, val)); };   // calculator offers more deposit / tenure choices
  const qd = Q.get('dpsel'); addOpt('f_dp', qd, qd && (qd.startsWith('rm') ? 'RM ' + (+qd.slice(2)).toLocaleString('en-MY') : qd === '0' ? 'Full loan' : qd + '%'));
  addOpt('f_years', Q.get('years'), Q.get('years'));
  $('f_rate').value = Q.get('rate') ?? fd.interestPct; $('f_years').value = Q.get('years') ?? fd.years;
  $('f_dp').value = Q.get('dpsel') ?? String(fd.depositPct); $('f_mode').value = Q.get('mode') ?? fd.otrMode;
  if (Q.has('mo')) { F.fromCalc = true; F.calc = { v: null, otr: +Q.get('otr'), dp: +Q.get('dp'), loan: +Q.get('loan'), mo: +Q.get('mo'), months: +(Q.get('months') || 108) }; }
  for (const id of ['f_mode', 'f_dp', 'f_years', 'f_rate']) $(id).addEventListener('input', () => { F.fromCalc = false; showFinance(); });
}

// ---------- share / snapshot / back link
function syncUrl() {
  if (!V) return; const u = new URL(location.href); u.searchParams.set('model', CAT.model.id); u.searchParams.set('v', V.key); if (api.colour) u.searchParams.set('colour', api.colour); if (W.env === 'luar') u.searchParams.set('env', 'luar'); else u.searchParams.delete('env');
  history.replaceState(null, '', u);
}
function snapshot() {
  quality.finish();frame(); renderer.domElement.toBlob(b => { if (!b) { toast('Gambar tidak dapat disimpan. Cuba lagi.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${CAT.model.id}-${V.key}-${(api.colour || '').replace(/\s/g, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png');
}

// ---------- reset
function reset() {
  tweens = {}; cameraMotion = null; api.follow = null; api.entry = null; api.memory = 0; orbit.enabled = true;
  for (const k of Object.keys(man.controls)) setControl(k, man.controls[k].default);
  for (const [k, s] of Object.entries(man.switches || {})) api.values[k] = s.default;
  if (!('screen_on' in api.values)) api.values.screen_on = 1;
  for (const k of Object.keys(man.switches || {})) { const b = $('sw_' + k); if (b) b.setAttribute('aria-pressed', api.values[k] >= .5); }
  if (man.ambient) $('hue').value = api.values.ambient_hue ?? .58; updVent(); document.querySelectorAll('#mem button').forEach(b => b.setAttribute('aria-pressed', false));
  allOn = false; const al = $('alllights'); if (al) al.setAttribute('aria-pressed', false);
  if (rig) { rig.angle = 0; rig.steer = 0; poseRig(); }
  setPage(0); applyLights(true); rolling = false; $('roll').setAttribute('aria-pressed', false);
}

// ---------- load a variant (dispose the previous one)
function disposeRoot() {
  if (!root) return; scene.remove(root); mixer?.stopAllAction(); mixer?.uncacheRoot(root);
  const geometries = new Set(), materials = new Set(), textures = new Set(pageTex.filter(Boolean));
  root.traverse(o => { if (o.isMesh) { if (o.geometry) geometries.add(o.geometry); for (const m of [].concat(o.material || [])) materials.add(m); } });
  for (const m of materials) { for (const t of Object.values(m)) if (t?.isTexture) textures.add(t); for (const t of [m.userData.originalMap, m.userData.originalEm]) if (t?.isTexture) textures.add(t); m.dispose(); }
  for (const g of geometries) g.dispose(); for (const t of textures) t.dispose();
  renderer.renderLists.dispose(); root = null; mixer = null; gltf = null; rig = null; poseDirty = false;
}
async function loadVariant(key, opts = {}) {
  const nv = CAT.variants.find(v => v.key === key || String(v.calcIndex) === String(key)) || CAT.variants[CAT.variants.length - 1];
  if (api.loading || contextLost || (api.ready && V === nv)) return;
  // Both EV variants share the same GLB and manifest; reuse the loaded GPU resources.
  if (api.ready && root && V?.glb === nv.glb && V?.manifest === nv.manifest && V?.pagesDir === nv.pagesDir && V?.yawFix === nv.yawFix) {
    if(D.on)setDrive(false);V = nv; api.variant = nv.key; buildSpec(); buildHotspots(); showFinance();resetTrip();syncUrl(); invalidate(); return;
  }
  if (D.on) setDrive(false); cancelCameraMotion(); api.loading = true; api.ready = false;
  $('panel').inert = true; $('retry').hidden = true; $('loadback').hidden = true; $('progtxt').textContent = 'Menyambung…';
  const keepCam = opts.keepCam && api.camera; const prevCam = api.camera;
  $('loader').hidden = false; $('loader').style.opacity = 1; $('loadname').textContent = 'Memuatkan ' + CAT.model.name + ' ' + (nv.label || nv.name) + '…'; $('prog').style.width = '0%';
  try {
    const manifestTask = fetch(nv.manifest).then(async response=>{if(!response.ok)throw new Error('Fail konfigurasi tidak tersedia ('+response.status+')');const nman=await response.json();let ptex=[];if(nman.ui_pages&&nv.pagesDir)ptex=await Promise.all(nman.ui_pages.images.map(src=>tl.loadAsync(nv.pagesDir+src).then(t=>{t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}).catch(()=>null)));return {nman,ptex};});
    const modelTask = loader.loadAsync(nv.glb, e => { const p = e.total ? e.loaded / e.total : 0; $('prog').style.width = (100 * p).toFixed(0) + '%'; $('progtxt').textContent = e.total ? `${Math.round(100 * p)}% daripada ${(e.total / 1048576).toFixed(1)} MB` : `${(e.loaded / 1048576).toFixed(1)} MB`; });
    const [mRes,gRes]=await Promise.allSettled([manifestTask,modelTask]);
    if(mRes.status==='rejected'||gRes.status==='rejected'){
      if(mRes.status==='fulfilled')for(const t of mRes.value.ptex)t?.dispose();
      if(gRes.status==='fulfilled'){const gs=new Set(),ms=new Set(),ts=new Set();gRes.value.scene.traverse(o=>{if(o.isMesh){gs.add(o.geometry);for(const m of [].concat(o.material||[]))ms.add(m);}});for(const m of ms){for(const t of Object.values(m))if(t?.isTexture)ts.add(t);m.dispose();}for(const g of gs)g?.dispose();for(const t of ts)t.dispose();}
      throw (mRes.status==='rejected'?mRes.reason:gRes.reason);
    }
    const {nman,ptex}=mRes.value,g=gRes.value;
    $('loadname').textContent = 'Menyediakan model & bahan 3D…'; $('prog').style.width = '100%'; $('progtxt').textContent = 'Hampir siap';
    disposeRoot(); tweens = {}; api.values = {}; actions = {}; mats = {}; I0 = {};
    V = nv; man = nman; gltf = g;
    if (nv.yawFix) { root = new THREE.Group(); root.name = 'showroom_yaw'; g.scene.rotation.y = nv.yawFix; root.add(g.scene); } else root = g.scene;   // EV export faces +X; the showroom frame faces +Z
    scene.add(root); root.rotation.y = D.yaw; pageTex = ptex; api.variant = V.key;
    root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) (mats[m.name] = mats[m.name] || new Set()).add(m); });
    for (const k in mats) mats[k] = [...mats[k]];
    for (const [name, p] of Object.entries(V.lightPatch || {})) {   // drive lamp materials the export left without switches (Prime)
      if (!mats[name]) { fail('bahan lampu tiada: ' + name); continue; }
      man.emission.materials[name] = { terms: p.terms, export_strength: p.export_strength };
      for (const m of mats[name]) { m.emissive.set('#' + p.color); m.emissiveIntensity = p.intensity; }
      for (const k of Object.keys(p.terms)) if (k !== 'base' && !(k in man.switches)) man.switches[k] = { default: p.defaults?.[k] ?? 0, lo: 0, hi: 1, description: 'lampu (viewer)' };
    }
    for (const name of Object.keys(man.emission.materials)) { if (!mats[name]) fail('material tiada dalam GLB: ' + name); I0[name] = mats[name] ? mats[name][0].emissiveIntensity : 1; }
    lightControls = new Set(Object.values(man.emission.materials).flatMap(e => Object.keys(e.terms).flatMap(k => k.split('*'))));
    visibilityNodes = Object.entries(man.visibility || {}).map(([node,v]) => ({ o: root.getObjectByName(S(node)), v }));
    for (const {v} of visibilityNodes) for (const k of v.controls) lightControls.add(k);
    screenMats = man.ui_pages ? (mats[man.ui_pages.material] || []) : []; for (const m of screenMats) { m.userData.slotMap = !!m.map; m.userData.slotEm = !!m.emissiveMap; m.userData.originalMap = m.map; m.userData.originalEm = m.emissiveMap; }
    overlays = []; if (V.screenOverlayPrefix) root.traverse(o => { if (o.name.startsWith(S(V.screenOverlayPrefix))) overlays.push(o); });
    paintMats = mats[CAT.paints.material] || []; paint0 = paintMats.map(m => m.color.clone()); if (!paintMats.length) fail('material cat tiada: ' + CAT.paints.material);
    mixer = new THREE.AnimationMixer(root);
    for (const k of Object.keys(man.controls)) {
      const clip = gltf.animations.find(a => a.name === man.controls[k].clip); if (!clip) { fail('klip tiada: ' + k); continue; }
      const a = mixer.clipAction(clip); a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; a.play(); a.paused = true; actions[k] = a;
    }
    setupRig();
    if (F.calc && F.calc.v === null) F.calc.v = V.key;
    buildUI(); buildSpec(); buildHotspots(); reset(); resetTrip(); setColour(opts.colour || api.colour || CAT.paints.default); showFinance(); setNight(night);
    if (keepCam && prevCam !== 'free' && prevCam !== 'chase' && !man.cameras.includes(prevCam)) useCamera(api.mode === 'int' ? 'driver' : 'free');
    else useCamera(keepCam ? prevCam : (opts.cam || 'free'));
    if (poseDirty) { mixer.update(0); poseDirty = false; }
    updateWorld(true);
    // Let the progress message paint before the initial GPU shader compilation.
    await new Promise(resolve => setTimeout(resolve, 0));
    if (renderer.compileAsync) { let timer; try { await Promise.race([renderer.compileAsync(scene, cam), new Promise(resolve => { timer = setTimeout(resolve, 1800); })]); } catch {} finally { clearTimeout(timer); } }
    if (contextLost) return; api.ready = true; syncUrl(); invalidate(); frame();
  } catch (e) {
    fail(e.message || e); $('loadname').textContent = 'Model 3D belum dapat dimuatkan'; $('progtxt').textContent = 'Semak sambungan internet dan cuba lagi.';
    $('retry').hidden = false; $('retry').onclick = () => loadVariant(nv.key, opts); $('loadback').hidden = false;
  } finally {
    api.loading = false;
    if (api.ready && !contextLost) { $('panel').inert = false; $('loader').style.opacity = 0; setTimeout(() => { if (api.ready && !api.loading && !contextLost) $('loader').hidden = true; }, 400); }
  }
}

function frame() { if (!mixer || contextLost) return 0; if (poseDirty) { mixer.update(0); poseDirty = false; } if (lightDirty) applyLights(blinkPhase()); if (api.follow) followCam(); else if (!cameraMotion) orbit.update(0); cam.updateMatrixWorld(); updateWorld(true); view.classList.remove('orbit-moving'); placeHotspots(); renderer.render(scene, cam); return renderer.info.render.triangles; }

function useModel(id) {
  const m = CATALL.models.find(x => x.id === id) || CATALL.models[0];
  CAT = { ...CATALL, model: { id: m.id, name: m.name, short: m.short, calculatorId: m.calculatorId, powertrain: m.powertrain }, paints: m.paints, variants: m.variants, defaultVariant: m.defaultVariant };
  $('variants').replaceChildren(); $('paints').replaceChildren(); $('variants').style.gridTemplateColumns = `repeat(${m.variants.length},1fr)`;
  for (const v of CAT.variants) { const b = button('variants', v.label || v.name, () => loadVariant(v.key, { keepCam: true })); b.dataset.key = v.key; }
  for (const p of CAT.paints.list) { const b = document.createElement('button'); b.className = 'paint'; b.dataset.name = p.name; b.title = p.name; b.setAttribute('aria-label', p.name); b.style.background = p.swatch; b.onclick = () => setColour(p.name); $('paints').appendChild(b); }
  document.querySelectorAll('#modelseg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.model === m.id));
  const ev = m.powertrain === 'ev'; for (const id of ['h_pwr', 'pwrseg', 'engbtn', 'revbtn']) $(id).style.display = ev ? 'none' : '';
  if (ev) { toggleEngine(false); setPower('ev'); } else setPower('hibrid');
  $('modelnote').textContent = m.modelNote || ''; $('modelnote').hidden = !m.modelNote; document.title = 'Faris Proton | Showroom 3D ' + m.short;
}
async function switchModel(id) {
  if (api.loading || (CAT && CAT.model.id === id)) return;
  if (D.on) setDrive(false); resetYaw(); useModel(id); api.colour = null; F.fromCalc = false;
  await loadVariant(CAT.defaultVariant, { keepCam: true });
}
async function main() {
  resize();
  CATALL = await (await fetch('catalog.json')).json();
  const qm = Q.get('model'), qv = Q.get('v');
  useModel((CATALL.models.find(m => m.id === qm) || CATALL.models.find(m => m.variants.some(v => v.key === qv)) || CATALL.models[0]).id);
  document.querySelectorAll('#modelseg button').forEach(b => b.onclick = () => switchModel(b.dataset.model));
  $('disclaimer').textContent = CAT.disclaimer;
  initFinance();
  const back = Q.get('back'); if (back && /^(\/(?![\/\\])|https:\/\/(www\.)?farisprotonapp\.com\/|\.\.?\/)/.test(back)) $('back').href = back;
  $('hue').addEventListener('input', e => setSwitch('ambient_hue', +e.target.value));
  $('roll').onclick = e => { rolling = !rolling; invalidate(); e.target.setAttribute('aria-pressed', rolling); };
  $('reset').onclick = $('reset2').onclick = () => { setDrive(false); resetTrip(); W.setRoad('pad'); resetYaw(); toggleEngine(false); setAutoRotate(false); reset(); setNight(false); useCamera('free'); };
  document.querySelectorAll('#envseg button').forEach(b => b.onclick = () => setEnv(b.dataset.env));
  document.querySelectorAll('#pwrseg button').forEach(b => b.onclick = () => setPower(b.dataset.mode));
  $('zin').onclick = () => zoom(0.75); $('zout').onclick = () => zoom(1.33);
  $('autorot').onclick = () => setAutoRotate(!orbit.autoRotate); $('home').onclick = () => useCamera('free');
  $('hoverrot').onclick = () => setHoverRot(!hoverRot);
  orbit.addEventListener('start', () => { cancelCameraMotion(); if (orbit.autoRotate) setAutoRotate(false); hoverRef = null; });   // a touch or click takes over at once
  renderer.domElement.addEventListener('pointermove', onHoverMove);
  renderer.domElement.addEventListener('pointerdown', e => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  renderer.domElement.addEventListener('pointerup', e => {   // a short click (not a drag) toggles follow / let go in 🖱 mode
    hoverRef = null; if (!hoverRot || !downAt || e.pointerType === 'touch' || e.button !== 0) return;
    const moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y), quick = performance.now() - downAt.t < 450; downAt = null;
    if (moved < 6 && quick) setHoverEngaged(!hoverOn);
  });
  renderer.domElement.addEventListener('pointerleave', () => { hoverRef = null; pendingHover=null; });
  addEventListener('keydown', e => { if (e.code === 'Escape' && hoverOn) setHoverEngaged(false); });
  $('alllights').onclick = () => allLights();
  $('drivebtn').onclick = $('drive2').onclick = () => setDrive(!D.on);
  $('power-quick').addEventListener('change',e=>setPower(e.target.value));
  for(const id of ['road-mode','road-quick'])$(id).addEventListener('change',e=>setRoad(e.target.value));
  for(const id of ['drive-profile','profile-quick'])$(id).addEventListener('change',e=>setProfile(e.target.value));
  for(const id of ['regen-level','regen-quick'])$(id).addEventListener('change',e=>setRegen(e.target.value));
  for(const id of ['start-soc','start-fuel'])$(id).addEventListener('change',()=>resetTrip());
  for(const b of document.querySelectorAll('#drive-cams button'))b.onclick=()=>setDriveCamera(b.dataset.view);
  $('trip-reset').onclick=$('trip-reset-quick').onclick=()=>{resetTrip();toast('Trip simulasi ditetapkan semula');};
  $('followbtn').onclick = e => { D.follow = !D.follow; e.currentTarget.setAttribute('aria-pressed', D.follow); };
  $('engbtn').onclick = () => toggleEngine();
  $('soundbtn').onclick = e => { AU.init(); AU.setOn(!AU.on);requestFrame(); e.currentTarget.setAttribute('aria-pressed', AU.on); e.currentTarget.textContent = AU.on ? '🔊' : '🔇'; };
  $('vol').addEventListener('input', e => { AU.init(); AU.setVol(+e.target.value);requestFrame(); $('volout').textContent = Math.round(e.target.value * 100) + '%'; });
  for (const [id, k] of [['p_left', 'left'], ['p_right', 'right'], ['p_brake', 'down'], ['p_gas', 'up']]) holdBtn($(id), () => { D.input[k] = true; }, () => { D.input[k] = false; });
  for (const id of ['p_horn', 'horn']) holdBtn($(id), () => { hornHeld.btn = true; }, () => { hornHeld.btn = false; });
  holdBtn($('revbtn'), () => { if (!D.engineForced) toggleEngine(true); D.rev = 1; }, () => { D.rev = 0; });
  addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input,select,textarea')) return;
    const k = KEYMAP[e.code]; if (k && D.on) { AU.init(); D.input[k] = true; requestFrame(); e.preventDefault(); }
    if (e.code === 'KeyH') {AU.init();hornHeld.key = true;requestFrame();}
  });
  addEventListener('keyup', e => { const k = KEYMAP[e.code]; if (k) D.input[k] = false; if (e.code === 'KeyH') hornHeld.key = false; if(k||e.code==='KeyH')requestFrame(); });
  const releaseInputs = releaseDriveControls;
  addEventListener('blur', releaseInputs);
  document.addEventListener('visibilitychange', () => { releaseInputs(); stopFrames();draggingOrbit=false;pendingHover=null;orbit.dampingFactor=.23;quality.sample(performance.now(),false);if(document.hidden){AU.update({ready:false,v:0,thr:0,engine:false,rpm:0,horn:false});AU.suspend();}else{if(D.on||D.engineForced||['turn_l','turn_r','hazard'].some(k=>(api.values[k]??0)>=.5))AU.init();invalidate();} });
  if (Q.get('env') === 'luar') setEnv('luar');
  $('m_ext').onclick = () => setMode('ext'); $('m_int').onclick = () => setMode('int');
  $('night').onclick = () => setNight(!night);
  $('hsbtn').onclick = e => { showHs = !showHs; invalidate(); e.target.setAttribute('aria-pressed', showHs); };
  $('snap').onclick = snapshot;
  $('share').onclick = async () => { syncUrl(); try { await navigator.clipboard.writeText(location.href); toast('Pautan disalin'); } catch { toast(location.href); } };
  $('fs').onclick = () => document.fullscreenElement ? document.exitFullscreen() : (document.documentElement.requestFullscreen?.() || fail('skrin penuh tidak disokong'));
  $('drawer').onclick = () => { const p = $('panel'); p.classList.toggle('open'); $('drawer').setAttribute('aria-expanded', p.classList.contains('open')); $('drawer').textContent = p.classList.contains('open') ? '▼ Kawalan' : '▲ Kawalan & harga'; };
  for (const [k, f] of Object.entries({ man: () => man, root: () => root, mats: () => mats, actions: () => actions, V: () => V, hotspots: () => hsEls, pages: () => pageTex.length, hoverRot: () => hoverRot, hoverOn: () => hoverOn, autoRotate: () => orbit.autoRotate, rig: () => rig, model: () => CAT.model.id, CAT: () => CAT, gltf: () => gltf }))
    Object.defineProperty(api, k, { get: f, enumerable: true });
  Object.assign(api, { energy:()=>E?{...E}:null, setRoad, setProfile, setRegen, resetTrip, setDriveCamera, set: setControl, setSwitch, setPage, tween, reset, useCamera, setMode, setNight, enterCabin, recallMemory, roofToggle, setColour, loadVariant, switchModel, frame, THREE, cam, S,
    zoom, setAutoRotate, setHoverRot, setHoverEngaged, setEnv, allLights, setDrive, resetYaw, toggleEngine, setPower, orbit, scene, D, W, AU, horn: (on) => { if(on)AU.init(); hornHeld.btn = !!on;requestFrame(); },
    busy() { return Object.keys(tweens).length > 0 || api.loading; },
    world(name) { const o = root.getObjectByName(S(name)); o.updateWorldMatrix(true, false); return o.matrixWorld.toArray(); },
    emissive(name) { return (mats[name] || []).map(m => m.emissiveIntensity); },
    visible(name) { const o = root.getObjectByName(S(name)); return o ? o.visible : null; },
    paintHex() { return paintMats.map(m => m.color.getHexString()); },
    stats() { let tris = 0, meshes = 0; root.traverse(o => { if (o.isMesh) { meshes++; tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; } });
      return { meshes, tris, pixelRatio: quality.ratio, quality: quality.mode, renderedFrames: renderCount, clips: gltf.animations.length, cameras: man.cameras.length, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries, calls: renderer.info.render.calls }; } });
  await loadVariant(qv ?? CAT.defaultVariant, { colour: Q.get('colour'), cam: Q.get('cam') || 'free' });
}
let renderCount = 0;
const camOffset = new THREE.Vector3(), camSphere = new THREE.Spherical();
function loop(now) {
  frameRequest=0;
  if(document.hidden||contextLost||!api.ready){lastFrame=0;return;}
  inFrame=true;
  const dt=lastFrame?Math.min((now-lastFrame)/1000,.1):1/60;lastFrame=now;
  let active=false;
  const signals=['turn_l','turn_r','hazard'].some(k=>(api.values[k]??0)>=.5);
  try {
    for (const [k,t] of Object.entries(tweens)){t.t=Math.min(1,(now-t.t0)/1000/t.dur);const e=t.t*t.t*(3-2*t.t);setControl(k,t.from+(t.to-t.from)*e);active=true;if(t.t>=1)delete tweens[k];}
    if(rolling){active=true;setControl('wheel_roll',((api.values.wheel_roll||0)+dt*.8)%1);if(rig){rig.angle=(rig.angle+dt*.8*2*Math.PI)%(2*Math.PI);poseRig();}}
    if(D.on||D.engineForced||D.rpm>1)simStep(dt);
    const b=blinkPhase();if(b!==lastBlink){lastBlink=b;if(signals){applyLights(b);if(b)AU.tick();}}
    if(poseDirty){mixer.update(0);poseDirty=false;}
    if(lightDirty)applyLights(b);
    AU.update({ready:D.on,v:D.v,thr:D.thr,engine:D.engine,rpm:D.rpm,horn:hornOn()});
    if(pendingHover){const p=pendingHover;pendingHover=null;setOrbitAngles(p.az,p.pol);active=true;}
    if(api.follow&&root){if(dirty||active)followCam();}
    else if(cameraMotion){const m=cameraMotion,t=Math.min(1,Math.max(0,(now-m.time)/420)),e=t*t*(3-2*t);orbit.target.copy(m.target).lerp(m.dest,e);camSphere.set(THREE.MathUtils.lerp(m.start.radius,m.end.radius,e),THREE.MathUtils.lerp(m.start.phi,m.end.phi,e),THREE.MathUtils.lerp(m.start.theta,m.end.theta,e));cam.position.copy(orbit.target).add(camOffset.setFromSpherical(camSphere));cam.fov=THREE.MathUtils.lerp(m.fov,m.endFov,e);cam.updateProjectionMatrix();cam.lookAt(orbit.target);active=true;if(t>=1)cameraMotion=null;}
    else active=orbit.update(dt)||active;
    if(dirty||active){
      const cameraMoving=active||orbit.autoRotate||now-orbitStamp<85||Math.abs(D.v)>.02;
      quality.sample(now,cameraMoving);cam.updateMatrixWorld();updateWorld();
      // Do not project and reposition every DOM hotspot on every drag frame.
      const hideHotspots=quality.moving&&(draggingOrbit||!orbit.autoRotate||D.on);
      view.classList.toggle('orbit-moving',hideHotspots);
      if(!hideHotspots)placeHotspots();
      renderer.render(scene,cam);renderCount++;dirty=false;
    }else quality.sample(now,false);
  }finally{inFrame=false;}
  const moving=D.on&&(Math.abs(D.v)>.02||Object.values(D.input).some(Boolean)||Math.abs(D.steer)>.002);
  const soundActive=D.on||D.engineForced||D.rpm>1||hornOn()||signals;
  if(soundActive){clearTimeout(idleAudioTimer);idleAudioTimer=0;}else if(!idleAudioTimer&&AU.ctx?.state==='running'){idleAudioTimer=setTimeout(()=>{idleAudioTimer=0;if(!D.on&&!D.engineForced&&D.rpm<=1&&!hornOn()&&!['turn_l','turn_r','hazard'].some(k=>(api.values[k]??0)>=.5))AU.suspend();},420);}
  if(active||moving||Object.keys(tweens).length||rolling||cameraMotion||orbit.autoRotate||dirty)requestFrame();
  else if(soundActive)wakeLater(D.on||D.engineForced||D.rpm>1||hornOn()?40:100);
  else lastFrame=0;
}
loopStarted=true;
main().catch(e => { fail(e); $('loadname').textContent = 'Showroom 3D belum tersedia'; $('progtxt').textContent = 'Cuba muat semula halaman.'; $('retry').hidden = false; $('retry').onclick = () => location.reload(); $('loadback').hidden = false; });
