// Showroom surroundings, all procedural (canvas textures, no downloaded assets):
//  • "studio": polished tiled floor, turntable dais with LED ring, curved backdrop with light columns
//  • "luar":   open test pad (asphalt + painted 20 m grid), sky dome, distant hill line, fog
// plus a contact shadow, headlamp spotlights and tail/reverse glow that follow the car's yaw,
// and scroll(): the ground texture moves under the car while driving (the car stays at the origin).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createRoadScenes } from './drive-road.js';

function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const rnd = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
function grad(g, h, stops, w) { const l = g.createLinearGradient(0, 0, 0, h); for (const [p, c] of stops) l.addColorStop(p, c); g.fillStyle = l; g.fillRect(0, 0, w, h); }

export function createWorld(renderer, scene) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pmrem = new THREE.PMREMGenerator(renderer);
  const W = { env: 'studio', night: false, envScale: 1, yawGroup: new THREE.Group(), scrollTex: [] };
  scene.add(W.yawGroup);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(4, 8, 5); scene.add(sun);
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a4238, 0); scene.add(hemi);
  W.sun = sun; W.hemi = hemi;

  // ---------------- STUDIO
  const studio = new THREE.Group(); scene.add(studio);
  const tile = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#41454c'; g.fillRect(0, 0, w, h); const r = rnd(7);
    for (let i = 0; i < 7000; i++) { const v = 58 + r() * 16 | 0; g.fillStyle = `rgb(${v},${v + 2},${v + 6})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.strokeStyle = '#26292e'; g.lineWidth = 4; g.strokeRect(0, 0, w, h);
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(20, 20); tile.anisotropy = aniso;
  const sFloorMat = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.3, metalness: 0.2 });
  const sFloor = new THREE.Mesh(new THREE.CircleGeometry(14, 96), sFloorMat); sFloor.rotation.x = -Math.PI / 2; sFloor.position.y = -0.032; studio.add(sFloor);
  W.scrollTex.push({ tex: tile, perM: 20 / 28 });
  const daisMat = new THREE.MeshStandardMaterial({ color: 0x5a6069, roughness: 0.18, metalness: 0.55 });
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.46, 0.03, 128), daisMat); dais.position.y = -0.0165; studio.add(dais);
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xbfe2ff, emissiveIntensity: 2.2 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.43, 0.014, 8, 192), ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = -0.006; studio.add(ring);
  const backTex = canvasTex(4, 512, (g, w, h) => grad(g, h, [[0, '#08090b'], [0.45, '#191b20'], [0.8, '#2b2f36'], [1, '#353a42']], w));
  const backMat = new THREE.MeshBasicMaterial({ map: backTex, side: THREE.BackSide, fog: false });
  const back = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 9, 128, 1, true), backMat); back.position.y = 4.468; studio.add(back);
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdfeeff).multiplyScalar(1.6), fog: false });
  const columns=new THREE.InstancedMesh(new THREE.BoxGeometry(.09,5.2,.04),stripMat,16),dummy=new THREE.Object3D();
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2+.1;dummy.position.set(Math.sin(a)*13.85,3.1,Math.cos(a)*13.85);dummy.rotation.y=a;dummy.updateMatrix();columns.setMatrixAt(i,dummy.matrix);}columns.instanceMatrix.needsUpdate=true;studio.add(columns);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.05, 8, 160), stripMat); halo.rotation.x = Math.PI / 2; halo.position.y = 6.2; studio.add(halo);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(13.95, 13.95, 0.25, 128, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fc8ff, side: THREE.BackSide, transparent: true, opacity: 0.18 }));
  skirt.position.y = 0.09; studio.add(skirt);

  const room=new RoomEnvironment();const envStudio=pmrem.fromScene(room, .04).texture;room.dispose();
  let outdoor,ground,groundMat,roads,skyDay,skyNight,skyMat,hillMat,fogDay,fogNight,envOut,roadX=0,roadZ=0;
  W.road='pad';
  W.setRoad=kind=>{W.road=kind||'pad';if(roads){W.road=roads.set(kind);ground.visible=W.road==='pad';roads.setNight(W.night);}};
  W.setRoadPosition=(x,z)=>{roadX=x;roadZ=z;if(roads)roads.position(x,z);};
  W.resetRoad=()=>{for(const {tex} of W.scrollTex)tex.offset.set(0,0);W.setRoadPosition(0,0);};
  function ensureOutdoor(){if(outdoor)return;
  // ---------------- OUTDOOR test pad
  outdoor = new THREE.Group(); scene.add(outdoor);
  const asphalt = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#4a4d51'; g.fillRect(0, 0, w, h); const r = rnd(11);
    for (let i = 0; i < 18000; i++) { const v = 52 + r() * 40 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},0.55)`; g.fillRect(r() * w, r() * h, 2, 2); }
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(30,32,35,0.25)'; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + r() * 90, 12 + r() * 40, r() * 3, 0, 7); g.fill(); }
    g.fillStyle = '#e9e9e4';                               // one tile = 20 m → 51.2 px per metre
    g.fillRect(0, 0, w, 7); g.fillRect(0, 0, 7, h);        // grid edges (0.14 m)
    for (let y = 26; y < h; y += 102) g.fillRect(w / 2 - 4, y, 8, 52);   // dashed centre lines (1 m dash, 1 m gap)
    for (let x = 26; x < w; x += 102) g.fillRect(x, h / 2 - 4, 52, 8);
    g.fillStyle = '#e8c33a'; g.fillRect(w * 0.25 - 3, h * 0.25 - 40, 6, 80); g.fillRect(w * 0.25 - 40, h * 0.25 - 3, 80, 6);   // yellow cross marks
    g.fillRect(w * 0.75 - 3, h * 0.75 - 40, 6, 80); g.fillRect(w * 0.75 - 40, h * 0.75 - 3, 80, 6);
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping; asphalt.repeat.set(50, 50); asphalt.anisotropy = aniso;
  groundMat = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92, metalness: 0 });
  ground = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.003; outdoor.add(ground);
  W.scrollTex.push({ tex: asphalt, perM: 50 / 1000 });
  roads=createRoadScenes(outdoor);
  skyDay = canvasTex(16, 512, (g, w, h) => grad(g, h, [[0, '#2a64a8'], [0.3, '#5d97cf'], [0.47, '#b9d4ea'], [0.5, '#e3ebf1'], [0.52, '#b7bcbf'], [1, '#7c8186']], w));
  skyNight = canvasTex(1024, 512, (g, w, h) => {
    grad(g, h, [[0, '#03050b'], [0.4, '#0b1426'], [0.5, '#1c2638'], [0.52, '#121519'], [1, '#08090b']], w); const r = rnd(3);
    for (let i = 0; i < 900; i++) { const y = r() * h * 0.46; g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.7})`; g.fillRect(r() * w, y, r() < 0.1 ? 2 : 1, 1); }
  });
  skyMat = new THREE.MeshBasicMaterial({ map: skyDay, side: THREE.BackSide, fog: false, depthWrite: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(480, 48, 24), skyMat); outdoor.add(sky);
  const hills = canvasTex(2048, 256, (g, w, h) => {
    const r = rnd(21);
    const ridge = (base, amp, col, step) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); let y = base;
      for (let x = 0; x <= w; x += step) { y = Math.min(h - 8, Math.max(20, y + (r() - 0.5) * amp)); g.lineTo(x, y); } g.lineTo(w, h); g.fill(); };
    ridge(120, 26, 'rgba(126,146,170,0.9)', 16); ridge(165, 18, 'rgba(92,112,118,0.95)', 10); ridge(215, 9, 'rgba(58,78,62,1)', 5);
  });
  hills.wrapS = THREE.RepeatWrapping; hills.repeat.set(3, 1);
  hillMat = new THREE.MeshBasicMaterial({ map: hills, transparent: true, side: THREE.DoubleSide, fog: false, depthWrite: false });
  const hillRing = new THREE.Mesh(new THREE.CylinderGeometry(440, 440, 46, 96, 1, true), hillMat); hillRing.position.y = 14; outdoor.add(hillRing);
  sky.renderOrder = -2; hillRing.renderOrder = -1;
  fogDay = new THREE.Fog(0xd7e3ec, 80, 430); fogNight = new THREE.Fog(0x0b0f16, 40, 300);

  // ---------------- reflection maps
  const es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ map: skyDay, side: THREE.BackSide })));
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.97, 0.9).multiplyScalar(40) }));
  sunDisc.position.set(18, 36, 22); es.add(sunDisc);
  envOut = pmrem.fromScene(es, 0.02).texture;

  roads.set(W.road);ground.visible=W.road==='pad';roads.position(roadX,roadZ);
  es.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
  pmrem.dispose();
  }

  // ---------------- contact shadow + lamp lights (follow the car's yaw)
  const shTex = canvasTex(256, 512, (g) => {
    g.setTransform(1, 0, 0, 2, 0, 0); const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,0.78)'); r.addColorStop(0.55, 'rgba(0,0,0,0.5)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.5), new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.003; shadow.renderOrder = 1; W.yawGroup.add(shadow);
  const spot = (x) => { const s = new THREE.SpotLight(0xf1f5ff, 0, 70, 0.5, 0.55, 1.1); s.position.set(x, 0.72, 2.2); s.target.position.set(x * 2.2, 0, 16); W.yawGroup.add(s, s.target); return s; };
  W.heads = [spot(0.64), spot(-0.64)];
  // rear glow as spotlights aimed backwards: lights cast no shadows here, so a point light would shine through the body onto the floor in front
  const rearSpot = (col, y, dist, ang) => { const s = new THREE.SpotLight(col, 0, dist, ang, 0.7, 2); s.position.set(0, y, -2.4); s.target.position.set(0, 0, -6); W.yawGroup.add(s, s.target); return s; };
  W.tail = rearSpot(0xff1622, 0.9, 6, 0.95); W.rev = rearSpot(0xf4f7ff, 0.55, 8, 0.8);

  function apply() {
    const n=W.night,st=W.env==='studio';if(!st)ensureOutdoor();if(roads)roads.setNight(n);
    studio.visible=st;if(outdoor)outdoor.visible=!st;
    scene.environment = st ? envStudio : envOut;
    scene.fog = st ? null : (n ? fogNight : fogDay);
    scene.background = new THREE.Color(st ? 0x0a0b0d : (n ? 0x05070c : 0xb9d4ea));
    if(outdoor){const sky=n?skyNight:skyDay;if(skyMat.map!==sky){skyMat.map=sky;skyMat.needsUpdate=true;}hillMat.color.setScalar(n?.22:1);groundMat.color.setScalar(n?.5:1);}
    backMat.color.setScalar(n ? 0.35 : 1); sFloorMat.color.setScalar(n ? 0.45 : 1);
    stripMat.color.set(0xdfeeff).multiplyScalar(n ? 0.7 : 1.6);
    sun.intensity = st ? (n ? 0.15 : 1.6) : (n ? 0.45 : 2.6); hemi.intensity = st ? (n ? 0.08 : 0) : (n ? 0.35 : 0.7);   // night = moonlight
    sun.color.set(n ? 0xa9bbff : 0xffffff); hemi.color.set(n ? 0x6f86c8 : 0xcfe3ff);
    sun.position.set(st ? 4 : 18, st ? 8 : 36, st ? 5 : 22);
    W.envScale = n ? (st ? 0.18 : 0.3) : (st ? 1 : 0.9);
  }
  W.setEnv = (e) => { W.env = e === 'luar' ? 'luar' : 'studio'; apply(); };
  W.setNight = (on) => { W.night = !!on; apply(); };
  W.setYaw = (yaw) => { W.yawGroup.rotation.y = yaw; };
  W.scroll = (dx, dz) => {          // move the ground by (dx, dz) metres in world space
    for (const { tex, perM } of W.scrollTex) { tex.offset.x = (tex.offset.x - dx * perM) % 1; tex.offset.y = (tex.offset.y + dz * perM) % 1; }
  };
  W.offsets = () => W.scrollTex.map(s => [s.tex.offset.x, s.tex.offset.y]);
  W.setLamps = ({ head = 0, tail = 0, brake = 0, rev = 0 }) => {
    const k = W.night ? 1 : 0.35;
    for (const s of W.heads) s.intensity = head ? 90 * k : 0;
    W.tail.intensity = (brake ? 6 : tail ? 1.2 : 0) * k; W.rev.intensity = rev ? 5 * k : 0;
  };
  apply();
  return W;
}

