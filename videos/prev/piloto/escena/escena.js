// Módulo de escenario del piloto: pueblito vivo para videos verticales 1080x1920.
// Uso: import {buildScene} from './escena.js';  const S = await buildScene(THREE, scene, {renderer, camera, kenney:'../../k/'});
// Requiere un importmap con 'three' y 'three/addons/'. Ver README.md.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export const U = 6; // escala global: 1 unidad Kenney = 6 unidades de mundo (1 unidad ~ 1 m aprox.)

// ---------------------------------------------------------------- presets de luz
export const PRESETS = {
  dia: {
    sky: [0x5fa8f0, 0xcfeaff, 0xeaf6ff], // cenit, medio, horizonte
    fog: 0xcfe6fa, fd: 0.0017,
    sun: 0xfff1d6, si: 3.3, sp: [-32, 58, 30],
    hemi: [0xdcecff, 0x7f9a58, 0.7], env: 0.38, exp: 0.95,
    bloom: [0.12, 0.55, 0.92], tint: [1.04, 1.02, 0.97], vig: 0.62,
    ground: 0x88c05f, cloud: 0xffffff, cloudOp: 0.95,
    sunDisc: [-70, 85, -230], sunDiscCol: 0xfff3c4, sunDiscR: 11,
    lamps: 0, lampEm: 0.0, fill: [0xbcd4ff, 0.45], rim: [0xfff0dd, 0.55],
  },
  atardecer: {
    sky: [0x3f6fc4, 0xffb27a, 0xffe2b0],
    fog: 0xffcf9c, fd: 0.0028,
    sun: 0xff9d4d, si: 4.6, sp: [-46, 20, -26],
    hemi: [0xffd9b0, 0x6b5a48, 0.6], env: 0.42, exp: 1.0,
    bloom: [0.34, 0.6, 0.85], tint: [1.08, 1.0, 0.9], vig: 0.58,
    ground: 0x84a553, cloud: 0xffc79a, cloudOp: 0.92,
    sunDisc: [-60, 24, -220], sunDiscCol: 0xfff0b8, sunDiscR: 15,
    lamps: 1, lampEm: 2.2, fill: [0xffcfa0, 0.55], rim: [0xffe0b8, 0.7],
  },
};

// ---------------------------------------------------------------- utilidades
function mulberry(seed) { let s = seed >>> 0; return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export async function buildScene(THREE, scene, helpers = {}) {
  const {renderer, camera} = helpers;
  const KB = helpers.kenney || '../../k/';
  const W = helpers.width || 720, H = helpers.height || 1280;
  const rand = mulberry(helpers.seed || 11);
  const shopName = helpers.shopName || 'TIENDA';
  const P = {
    su: KB + 'city-kit-suburban/Models/GLB format/',
    ro: KB + 'city-kit-roads/Models/GLB format/',
    na: KB + 'nature-kit/Models/GLTF format/',
  };
  const root = new THREE.Group(); root.name = 'escena'; scene.add(root);
  const loader = new GLTFLoader(); const cache = {};
  async function get(p, n) { const k = p + n; if (!cache[k]) cache[k] = loader.loadAsync(p + n + '.glb').then(g => g.scene); return (await cache[k]).clone(true); }

  // colores de material rotos en nature-kit
  const doneMat = new Set();
  function fixMat(mt, nature) {
    if (doneMat.has(mt)) return; doneMat.add(mt);
    const n = (mt.name || '').toLowerCase(); const h = {}; mt.color.getHSL(h);
    if (n.includes('bark') || (n.includes('wood') && nature)) mt.color.setHSL(0.07, 0.42, n.includes('dark') ? 0.17 : 0.26);
    else if (n.includes('green') || n === 'grass' || (nature && h.h > 0.38 && h.h < 0.55)) mt.color.setHSL(0.27, 0.58, 0.32);
    else if (n.includes('fall') || n.includes('orange')) mt.color.setHSL(0.07, 0.75, 0.45);
    else if (n === 'dirt') mt.color.setHSL(0.08, 0.4, 0.3);
  }
  function prep(o, nature) {
    o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material) { m.material.roughness = Math.max(0.6, m.material.roughness ?? 1); m.material.metalness = 0; fixMat(m.material, nature); } } });
    return o;
  }
  // coloca un modelo; apoya la base en y=0 y devuelve el objeto
  async function put(pack, name, x, z, ry = 0, s = 1, opt = {}) {
    const o = prep(await get(pack, name), pack === P.na);
    o.scale.setScalar(s * U); o.rotation.y = ry; o.position.set(x, 0, z);
    if (opt.tint) o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.multiply(new THREE.Color(opt.tint)); } });
    o.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(o); o.position.y = (opt.y || 0) - b.min.y;
    (opt.parent || root).add(o); return o;
  }
  const std = (c, r = 0.85, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({color: c, roughness: r, metalness: 0}, extra));
  function box(w, h, d, mat, x, y, z, parent = root, shadow = true) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; }
  function cyl(rt, rb, h, mat, x, y, z, seg = 24, parent = root) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }

  // ---------------------------------------------------------------- geometría general
  const ROAD_X = 3;            // medio ancho de calzada
  const SW_X0 = 3, SW_X1 = 8.6; // veredas
  const Z_NEAR = 38, Z_END = -44; // calle
  const PZ = -60, PR = 16;     // plaza (centro z, radio)
  const CTRL_ROAD_Z = [];
  const promises = [];
  const lamps = []; const lampLights = [];
  const anchors = {};
  const A = (name, x, z, ry = 0, y = 0) => { anchors[name] = {x, y, z, ry}; };

  // texturas procedurales
  function canvasTex(w, h, draw, repeat) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 4; return t; }
  const grassTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6aae46'; g.fillRect(0, 0, w, h);
    const r = mulberry(3);
    for (let i = 0; i < 900; i++) { const l = 52 + r() * 22; g.fillStyle = `hsla(${85 + r() * 22},${50 + r() * 20}%,${l - 12}%,.35)`; const s = 3 + r() * 14; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * .7, r() * 3, 0, 7); g.fill(); }
  }, [60, 60]);
  const paveTex = canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#d4cdc0'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,110,100,.55)'; g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2);
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.strokeStyle = 'rgba(120,110,100,.25)'; g.lineWidth = 2; g.stroke();
  });
  const paveMat = (rx, ry) => { const t = paveTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return std(0xffffff, 0.9, {map: t}); };

  // ---------------------------------------------------------------- piso
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), std(0xffffff, 1, {map: grassTex}));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; root.add(ground);
  const groundMat = ground.material;

  // calzada con tiles del kit
  for (let z = Z_NEAR - 3; z > Z_END - 1; z -= U) promises.push(put(P.ro, 'road-straight', 0, z, Math.PI / 2, 1));
  // veredas (con cordón)
  const swLen = Z_NEAR - Z_END + 3, swZ = (Z_NEAR + Z_END) / 2 + 1.5;
  for (const sd of [-1, 1]) {
    const w = SW_X1 - SW_X0; const m = paveMat(w / 2.4, swLen / 2.4);
    box(w, 0.22, swLen, m, sd * (SW_X0 + w / 2), 0.11, swZ);
    box(0.3, 0.26, swLen, std(0xa9a498), sd * (SW_X0 + 0.15), 0.13, swZ);
  }

  // ---------------------------------------------------------------- casas
  const houseSpec = [ // [lado, z, tipo, tinte]
    [-1, 24, 'h', 0xffffff], [-1, 10, 'a', 0xfff0e0], [-1, -4, 'k', 0xffffff], [-1, -18, 'm', 0xf6ecff],
    [1, 24, 'n', 0xfff6e8], [1, 10, 'd', 0xffffff], [1, -4, 'g', 0xeef6ff], [1, -18, 'u', 0xffffff],
  ];
  const HX = 17.5, FENCE_X = 11.6;
  const houses = [];
  async function house(type, x, z, face, tint, s = 1.3) {
    const ry = Math.atan2(face[0] - x, face[1] - z);
    const o = await put(P.su, 'building-type-' + type, x, z, ry, s, {tint}); houses.push(o); return o;
  }
  houseSpec.forEach(([sd, z, t, tint], i) => {
    promises.push(house(t, sd * HX, z, [0, z], tint));
    // cerca frontal con hueco para el camino
    const segW = 0.48 * U * 1.0; // ancho de un tramo (2.88)
    const gapZ = z, hw = 5;
    const isShop = (sd > 0 && z === -18);
    if (isShop) { const fm = paveMat(2.2, 1.6); box(HX - 4 - SW_X1 + 0.3, 0.14, 9.6, fm, sd * ((HX - 4 + SW_X1) / 2 - 0.1), 0.07, z); }
    for (let k = -2; k <= 2; k++) { if (isShop) break; const zz = z + k * segW; if (Math.abs(k) === 0) continue; promises.push(put(P.su, 'fence', sd * FENCE_X, zz, Math.PI / 2, 1)); }
    // postes de la puerta
    // camino a la puerta
    const pm = paveMat(1.6, 1.4); pm.color.set(0xd8c9b0);
    box(SW_X1 - 0 > 0 ? (HX - 4 - SW_X1 + 0.4) : 3, 0.12, 2.2, pm, sd * ((HX - 4 + SW_X1) / 2 - 0.2), 0.06, z);
    A('casa' + (i + 1) + '_puerta', sd * (HX - 4.6), z, sd < 0 ? Math.PI / 2 : -Math.PI / 2);
    // canteros con flores junto a la cerca
    if (!isShop) for (const dz of [-3.4, 3.4]) planter(sd * (FENCE_X - 1.3), z + dz, rand);
    // arbusto junto a la casa
    promises.push(put(P.na, 'plant_bushLarge', sd * (FENCE_X + 2.2), z + (i % 2 ? 4.6 : -4.6), rand() * 6, 1.0));
  });

  // casas de la plaza
  promises.push(house('s', -28, PZ + 2, [0, PZ], 0xffffff, 1.35));
  promises.push(house('q', 28, PZ + 2, [0, PZ], 0xfff1e6, 1.35));
  // casa de fondo (cierra la vista)
  promises.push(house('e', 0, PZ - 30, [0, PZ], 0xffffff, 1.5));

  // ---------------------------------------------------------------- canteros
  function planter(x, z, r) {
    const g = new THREE.Group(); g.position.set(x, 0, z); root.add(g);
    box(2.6, 0.55, 1.5, std(0x8a5a33, 0.9), 0, 0.28, 0, g);
    box(2.3, 0.1, 1.2, std(0x4a3020, 1), 0, 0.57, 0, g, false);
    const fl = ['flower_redA', 'flower_yellowB', 'flower_purpleA', 'flower_redB', 'flower_yellowA', 'flower_purpleC'];
    for (let i = 0; i < 4; i++) promises.push(put(P.na, fl[Math.floor(r() * fl.length)], -0.85 + i * 0.57, 0, r() * 6, 0.62, {parent: g, y: 0.58}).then(o => { o.position.z = (r() - 0.5) * 0.5; }));
  }
  const sidewalkPlanters = [[-8.1, 17], [8.1, 17], [-8.1, -11], [8.1, -11], [-8.1, 31], [8.1, 31]];
  sidewalkPlanters.forEach(([x, z]) => { const g = new THREE.Group(); planter(x, z, rand); });

  // ---------------------------------------------------------------- tienda (casa der. mas cercana a la plaza)
  {
    const sx = HX - 4.05, sz = -18; // frente de la casa
    const aw = new THREE.Group(); aw.position.set(sx - 0.1, 3.4, sz); root.add(aw);
    const stripes = canvasTex(128, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff6e6' : '#e0453a'; g.fillRect(i * w / 8, 0, w / 8, h); } }, [1, 1]);
    const awm = std(0xffffff, 0.8, {map: stripes, side: THREE.DoubleSide});
    const geo = new THREE.BoxGeometry(2.6, 0.12, 8.4);
    const a = new THREE.Mesh(geo, awm); a.position.set(-1.2, -0.35, 0); a.rotation.z = 0.32; a.castShadow = true; a.receiveShadow = true; aw.add(a);
    // postes
    for (const dz of [-3.9, 3.9]) cyl(0.09, 0.09, 3.2, std(0x5a4a3a), -2.3, -1.7, dz, 8, aw);
    // letrero
    const sign = canvasTex(512, 128, (g, w, h) => { g.fillStyle = '#2d4a7a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2d27a'; g.lineWidth = 8; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#fff3cf'; g.font = 'bold 74px Arial Black, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(shopName, w / 2, h / 2 + 4); }, [1, 1]);
    const sm = box(0.2, 1.4, 5.2, std(0xffffff, .6, {map: sign}), 0, 0, 0, aw); sm.position.set(-0.25, 1.25, 0);
    // cajones de fruta / mercadería
    for (let i = 0; i < 3; i++) { const cr = box(1.1, 0.9, 1.1, std([0xb07a42, 0x9a6a38, 0xc48a50][i], 0.9), sx - 3.1, 0.55 + 0.22, sz - 2.2 + i * 2.2); cr.rotation.y = (i - 1) * 0.2; cr.position.y = 0.67; box(0.9, 0.12, 0.9, std([0xe05a3a, 0xf2c030, 0x6cc04a][i], 0.7), sx - 3.1, 1.17, sz - 2.2 + i * 2.2).rotation.y = cr.rotation.y; }
    A('vereda_tienda', SW_X0 + 4.4, sz, Math.PI / 2); A('puerta_tienda', sx - 3.2, sz, Math.PI / 2 + Math.PI);
    A('vereda_tienda_izq', SW_X0 + 4.4, sz + 3.2, Math.PI / 2); A('vereda_tienda_der', SW_X0 + 4.4, sz - 3.2, Math.PI / 2);
  }

  // ---------------------------------------------------------------- farolas de calle (kit)
  for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) {
    const z = 31 - i * 12 - (sd > 0 ? 6 : 0);
    promises.push(put(P.ro, 'light-curved', sd * (ROAD_X + 0.55), z, sd < 0 ? -Math.PI / 2 : Math.PI / 2, 1.05, {y: 0.2}).then(o => {
      const tip = new THREE.Vector3(-sd * 0, 0, 0); o.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(o);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshStandardMaterial({color: 0xfff2c0, emissive: 0xffd88a, emissiveIntensity: 0}));
      head.position.set(sd < 0 ? bb.max.x - 0.25 : bb.min.x + 0.25, bb.max.y - 0.28, z); root.add(head); lamps.push(head);
      const pl = new THREE.PointLight(0xffd29a, 0, 20, 2); pl.position.copy(head.position).add(new THREE.Vector3(0, -0.4, 0)); root.add(pl); lampLights.push(pl);
    }));
  }

  // ---------------------------------------------------------------- plaza
  const plaza = new THREE.Group(); plaza.position.set(0, 0, PZ); root.add(plaza);
  {
    const pave = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR, 0.24, 64), paveMat(10, 10)); pave.position.y = 0.12; pave.receiveShadow = true; plaza.add(pave);
    pave.material.map.repeat.set(1, 1); pave.material.map = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#d8d0c2'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(130,118,104,.5)'; g.lineWidth = 2;
      for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * w / 16, 0); g.lineTo(i * w / 16, h); g.moveTo(0, i * h / 16); g.lineTo(w, i * h / 16); g.stroke(); }
      g.strokeStyle = 'rgba(190,120,80,.55)'; g.lineWidth = 14; for (const rr of [150, 220]) { g.beginPath(); g.arc(w / 2, h / 2, rr, 0, 7); g.stroke(); }
    }); pave.material.map.rotation = 0;
    // fix UV of cylinder top: ok
    const rimm = new THREE.Mesh(new THREE.TorusGeometry(PR, 0.2, 8, 64), std(0xaaa497)); rimm.rotation.x = Math.PI / 2; rimm.position.y = 0.2; plaza.add(rimm);
    // fuente
    const stone = std(0xc4beb2, 0.7), stone2 = std(0xa8a296, 0.7);
    const water = new THREE.MeshStandardMaterial({color: 0x4fb8ff, roughness: 0.15, metalness: 0.1, emissive: 0x1a6fb0, emissiveIntensity: 0.35, transparent: true, opacity: 0.92});
    cyl(4.4, 4.6, 1.1, stone, 0, 0.8, 0, 48, plaza); cyl(3.9, 3.9, 0.1, water, 0, 1.4, 0, 48, plaza).castShadow = false;
    const rimF = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.22, 8, 48), stone); rimF.rotation.x = Math.PI / 2; rimF.position.y = 1.38; rimF.castShadow = true; plaza.add(rimF);
    cyl(0.55, 0.8, 2.2, stone, 0, 2.2, 0, 20, plaza);
    cyl(2.2, 0.9, 0.5, stone, 0, 3.1, 0, 32, plaza); cyl(1.9, 1.9, 0.08, water, 0, 3.38, 0, 32, plaza).castShadow = false;
    cyl(0.3, 0.45, 1.2, stone, 0, 3.9, 0, 16, plaza); cyl(1.1, 0.4, 0.35, stone, 0, 4.4, 0, 24, plaza); cyl(0.9, 0.9, 0.06, water, 0, 4.6, 0, 24, plaza).castShadow = false;
    // chorros
    const drop = new THREE.MeshStandardMaterial({color: 0xbfe8ff, emissive: 0x7fc8ff, emissiveIntensity: 0.5, transparent: true, opacity: 0.85});
    const jet = []; for (let i = 0; i < 26; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), drop); plaza.add(d); jet.push({d, a: (i / 26) * 6.283 * 3, ph: i / 26}); }
    plaza.userData.jet = jet; plaza.userData.water = water;
    A('fuente', 0, PZ, 0);
    // bancos alrededor
    const wood = std(0x9a6a3c, 0.85), metal = std(0x2c3036, 0.5, {metalness: 0.4});
    const benchN = 6;
    for (let i = 0; i < benchN; i++) {
      const a = (i / benchN) * Math.PI * 2 + Math.PI / benchN * 0.0 + 0.5; const r = 8.8;
      if (Math.abs(Math.sin(a - Math.PI / 2)) < 0.0) continue;
      const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      if (bz > 5.5 && Math.abs(bx) < 4.5) continue; // no tapar la entrada de la calle
      const b = new THREE.Group(); b.position.set(bx, 0.24, bz); b.rotation.y = -a + Math.PI / 2 + Math.PI; plaza.add(b);
      box(2.8, 0.14, 0.8, wood, 0, 0.78, 0, b); box(2.8, 0.7, 0.12, wood, 0, 1.2, -0.38, b).rotation.x = -0.12;
      for (const dx of [-1.2, 1.2]) { box(0.12, 0.8, 0.8, metal, dx, 0.4, 0, b); box(0.12, 0.7, 0.12, metal, dx, 1.1, -0.38, b); }
      A('banco_' + (i + 1), bx + Math.cos(a) * -0.0, PZ + bz, Math.atan2(-bx, -bz), 0.95 + 0.24);
    }
    // farolas de plaza
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52; const lx = Math.cos(a) * 12.5, lz = Math.sin(a) * 12.5;
      if (lz > 6 && Math.abs(lx) < 6) continue;
      const g = new THREE.Group(); g.position.set(lx, 0.24, lz); plaza.add(g);
      cyl(0.28, 0.35, 0.5, metal, 0, 0.25, 0, 10, g); cyl(0.09, 0.14, 4.2, metal, 0, 2.5, 0, 10, g);
      const gl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshStandardMaterial({color: 0xfff5d8, emissive: 0xffd88a, emissiveIntensity: 0})); gl.position.y = 4.9; g.add(gl); lamps.push(gl);
      cyl(0.55, 0.3, 0.2, metal, 0, 4.45, 0, 10, g);
      const pl = new THREE.PointLight(0xffd29a, 0, 22, 2); pl.position.set(lx, 5, PZ + lz); root.add(pl); lampLights.push(pl);
    }
    // canteros circulares con flores
    const ringR = 12.6; const fl = ['flower_redA', 'flower_yellowB', 'flower_purpleA', 'flower_redC', 'flower_yellowC', 'flower_purpleB'];
    const nb = 16;
    for (let i = 0; i < nb; i++) {
      const a = (i + 0.5) / nb * Math.PI * 2; const bx = Math.cos(a) * 14.4, bz = Math.sin(a) * 14.4;
      if (bz > 7 && Math.abs(bx) < 5) continue;
      const g = new THREE.Group(); g.position.set(bx, 0.2, bz); g.rotation.y = -a + Math.PI / 2; plaza.add(g);
      box(4.6, 0.5, 1.5, std(0x8c8a80, 0.9), 0, 0.25, 0, g); box(4.3, 0.12, 1.2, std(0x4a3020, 1), 0, 0.52, 0, g, false);
      for (let k = 0; k < 7; k++) promises.push(put(P.na, fl[(i + k) % fl.length], -1.8 + k * 0.6, (rand() - 0.5) * 0.45, rand() * 6, 0.62, {parent: g, y: 0.52}));
    }
    A('plaza_centro', 0, PZ + 8, 0); A('plaza_frente', 0, PZ + 10.5, 0); A('plaza_izq', -9, PZ + 3, Math.PI / 2); A('plaza_der', 9, PZ + 3, -Math.PI / 2); A('plaza_fondo', 0, PZ - 9, Math.PI);
  }
  // camino de piedra plaza -> casa del fondo
  for (let i = 0; i < 4; i++) promises.push(put(P.su, 'path-stones-long', 0, PZ - 20 - i * 2.4, 0, 1.2).catch(() => {}));

  // ---------------------------------------------------------------- autos (procedurales)
  function car(x, z, ry, col) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; root.add(g);
    const body = std(col, 0.35, {metalness: 0.35}), glass = std(0x1d2b3c, 0.15, {metalness: 0.5}), dark = std(0x16181c, 0.8);
    box(2.0, 0.65, 4.4, body, 0, 0.78, 0, g);
    const cab = box(1.8, 0.6, 2.3, glass, 0, 1.4, -0.2, g); cab.scale.set(1, 1, 1);
    box(1.85, 0.08, 2.3, body, 0, 1.74, -0.2, g);
    box(1.9, 0.1, 0.5, std(0xfff0c0, 0.3, {emissive: 0xfff0c0, emissiveIntensity: 0.25}), 0, 0.92, 2.15, g, false);
    box(1.9, 0.1, 0.35, std(0xff3a2a, 0.3, {emissive: 0xff2a1a, emissiveIntensity: 0.3}), 0, 0.92, -2.2, g, false);
    for (const [wx, wz] of [[-1.02, 1.4], [1.02, 1.4], [-1.02, -1.4], [1.02, -1.4]]) { const w = cyl(0.42, 0.42, 0.34, dark, wx, 0.42, wz, 16, g); w.rotation.z = Math.PI / 2; }
    return g;
  }
  car(-2.0, 12, 0.0, 0xd8392f); car(2.1, -8, Math.PI, 0x2f6fd8); car(-2.1, -22, 0, 0xf2c230); car(2.0, -34, Math.PI, 0xf4f4f0);
  A('auto_rojo', -2.0, 12, 0); A('calle_inicio', 0, 34, 0); A('calle_medio', 0, 0, 0); A('calle_fin', 0, -38, 0);
  A('vereda_izq', -5.8, 10, Math.PI / 2); A('vereda_der', 5.8, 10, -Math.PI / 2);
  A('vereda_izq_cerca', -5.8, 26, Math.PI / 2); A('vereda_der_cerca', 5.8, 26, -Math.PI / 2);
  A('cruce_centro', 0, -2, 0); A('esquina_plaza_izq', -5.8, -38, 0); A('esquina_plaza_der', 5.8, -38, 0);

  // ---------------------------------------------------------------- arboles, arbustos, cercas, fondo
  const TN = ['tree_oak', 'tree_default', 'tree_fat', 'tree_detailed', 'tree_oak'];
  const treeAt = (x, z, s) => promises.push(put(P.na, TN[Math.floor(rand() * TN.length)], x, z, rand() * 6.28, s));
  // arboles de calle en vereda entre casas
  for (const sd of [-1, 1]) for (const z of [31, 17, 3, -11, -25, -38]) treeAt(sd * 7.4, z + (sd > 0 ? 0 : 0) + 0, 0.62 + rand() * 0.12);
  // arboles entre casas y detras
  for (const sd of [-1, 1]) {
    for (const z of [31, 17, 3, -11, -25]) { treeAt(sd * (HX + 0.6 + rand() * 3), z + (rand() - 0.5) * 2.2, 0.95 + rand() * 0.35); }
    for (let k = 0; k < 9; k++) treeAt(sd * (HX + 9 + rand() * 20), 36 - k * 10 + rand() * 4, 1.0 + rand() * 0.55);
    for (let k = 0; k < 6; k++) treeAt(sd * (40 + rand() * 25), -k * 14 - 8 + rand() * 6, 1.1 + rand() * 0.6);
  }
  // arboles alrededor de la plaza
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.2; const r = 20 + rand() * 3; const x = Math.cos(a) * r, z = PZ + Math.sin(a) * r; if (Math.abs(x) < 6 && z > PZ + 8) continue; treeAt(x, z, 1.0 + rand() * 0.3); }
  for (let k = 0; k < 14; k++) treeAt(-45 + k * 7 + rand() * 3, PZ - 48 - rand() * 14, 1.3 + rand() * 0.5);
  for (let k = 0; k < 10; k++) treeAt(-40 + k * 9, 52 + rand() * 12, 1.2 + rand() * 0.4);
  // arbustos (solo los que andan bien) en la cabecera y en esquinas de plaza
  for (const [x, z] of [[-6.8, 34], [6.8, 34], [-6.8, -41], [6.8, -41], [-11, PZ + 14], [11, PZ + 14]]) promises.push(put(P.na, 'plant_bushLarge', x, z, rand() * 6, 1.1));
  // cerca de fondo detras de las casas
  for (const sd of [-1, 1]) for (let k = 0; k < 14; k++) promises.push(put(P.na, 'fence_simple', sd * (HX + 8.5), 33 - k * 6, Math.PI / 2, 1.0));
  // rocas / piedras decoracion
  for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1; promises.push(put(P.na, ['rock_smallA', 'stone_smallB', 'rock_smallG'][i % 3], sd * (HX + 5 + rand() * 12), -8 - i * 9, rand() * 6, 1.2)); }
  // cartel de calle
  promises.push(put(P.ro, 'road-sign-street', -ROAD_X - 1.2, -40, Math.PI / 2, 1.2, {y: 0.2}));

  await Promise.all(promises);

  // colinas lejanas (cierran el horizonte)
  const hillMat = std(0x6da35a, 1); const hillMat2 = std(0x5d9560, 1);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2; const rr = 150 + rand() * 40;
    const hm = new THREE.Mesh(new THREE.SphereGeometry(24 + rand() * 22, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), i % 2 ? hillMat : hillMat2);
    hm.scale.set(1.8, 0.7 + rand() * 0.5, 1.2); hm.position.set(Math.cos(a) * rr, -2, PZ + Math.sin(a) * rr); root.add(hm);
  }

  // ---------------------------------------------------------------- cielo
  const skyU = {a: {value: new THREE.Color()}, b: {value: new THREE.Color()}, c: {value: new THREE.Color()}};
  const dome = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 a,b,c;varying vec3 p;void main(){float h=normalize(p).y;vec3 col=mix(c,b,smoothstep(-.02,.18,h));col=mix(col,a,smoothstep(.15,.8,h));gl_FragColor=vec4(col,1.);}',
  }));
  scene.add(dome);
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({color: 0xfff3c4, fog: false}));
  const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(1.9, 24, 16), new THREE.MeshBasicMaterial({color: 0xfff3c4, fog: false, transparent: true, opacity: 0.22, depthWrite: false}));
  scene.add(sunDisc, sunGlow);
  const cloudMat = new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.95, fog: false});
  const clouds = [];
  for (let i = 0; i < 20; i++) {
    const g = new THREE.Group(); const n = 4 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(4 + rand() * 5, 12, 8), cloudMat); b.position.set(k * 6 - n * 3, rand() * 2.5, rand() * 4); b.scale.y = 0.62; g.add(b); }
    g.position.set(-190 + rand() * 380, 38 + rand() * 60, -150 - rand() * 120);
    g.userData.v = 0.5 + rand() * 0.9; scene.add(g); clouds.push(g);
  }

  // ---------------------------------------------------------------- luces
  const hemi = new THREE.HemisphereLight(0xffffff, 0x88aa66, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(helpers.shadowRes || 4096, helpers.shadowRes || 4096);
  const sc = sun.shadow.camera; sc.left = -68; sc.right = 68; sc.top = 68; sc.bottom = -68; sc.near = 1; sc.far = 260; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.06; sun.shadow.radius = 3;
  const SHADOW_CENTER = new THREE.Vector3(0, 0, -22); sun.target.position.copy(SHADOW_CENTER); scene.add(sun, sun.target);
  const rim = new THREE.DirectionalLight(0xffffff, 0.5); rim.position.set(24, 14, -40); scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 0.4); fill.position.set(-15, 10, 45); scene.add(fill);
  let pmrem = null;
  if (renderer) { pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; }
  scene.fog = new THREE.FogExp2(0xffffff, 0.004);

  // ---------------------------------------------------------------- postproceso
  let composer = null, bloom = null, grade = null;
  if (renderer) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
    composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.12, 0.5, 0.95); composer.addPass(bloom);
    grade = new ShaderPass({uniforms: {tDiffuse: {value: null}, t: {value: new THREE.Vector3(1, 1, 1)}, vig: {value: 0.6}},
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse;uniform vec3 t;uniform float vig;varying vec2 u;void main(){vec4 c=texture2D(tDiffuse,u);c.rgb*=t;float v=smoothstep(.98,.35,distance(u,vec2(.5)));c.rgb*=mix(vig,1.,v);gl_FragColor=c;}'});
    composer.addPass(grade); composer.addPass(new OutputPass());
  }

  // ---------------------------------------------------------------- presets
  let current = 'dia';
  function setPreset(name) {
    const p = PRESETS[name]; if (!p) throw new Error('preset desconocido: ' + name); current = name;
    skyU.a.value.set(p.sky[0]); skyU.b.value.set(p.sky[1]); skyU.c.value.set(p.sky[2]);
    scene.fog.color.set(p.fog); scene.fog.density = p.fd;
    sun.color.set(p.sun); sun.intensity = p.si; sun.position.set(SHADOW_CENTER.x + p.sp[0], p.sp[1], SHADOW_CENTER.z + p.sp[2]);
    hemi.color.set(p.hemi[0]); hemi.groundColor.set(p.hemi[1]); hemi.intensity = p.hemi[2];
    scene.environmentIntensity = p.env;
    rim.color.set(p.rim[0]); rim.intensity = p.rim[1]; fill.color.set(p.fill[0]); fill.intensity = p.fill[1];
    groundMat.color.set(0xffffff); groundMat.color.lerp(new THREE.Color(p.ground), 0.2);
    cloudMat.color.set(p.cloud); cloudMat.opacity = p.cloudOp;
    sunDisc.position.set(...p.sunDisc); sunDisc.scale.setScalar(p.sunDiscR); sunDisc.material.color.set(p.sunDiscCol);
    sunGlow.position.copy(sunDisc.position); sunGlow.scale.setScalar(p.sunDiscR); sunGlow.material.color.set(p.sunDiscCol);
    lamps.forEach(l => l.material.emissiveIntensity = p.lampEm); lampLights.forEach(l => l.intensity = p.lamps * 38);
    if (renderer) { renderer.toneMappingExposure = p.exp; bloom.strength = p.bloom[0]; bloom.radius = p.bloom[1]; bloom.threshold = p.bloom[2]; grade.uniforms.t.value.set(...p.tint); grade.uniforms.vig.value = p.vig; }
  }
  setPreset(helpers.preset || 'dia');

  // ---------------------------------------------------------------- camaras de referencia
  const CAMS = {
    calle_frente: t => ({pos: [Math.sin(t * 0.3) * 0.6, 3.4, 34], look: [0, 3.6, -36], fov: 44}),
    calle_alta:   t => ({pos: [0, 11, 42 - Math.min(t, 10) * 0.2], look: [0, 1.5, -40], fov: 40}),
    plaza:        t => ({pos: [Math.sin(t * 0.25) * 4, 7.2, -30 - t * 0.1], look: [0, 2.4, -62], fov: 46}),
    plaza_alta:   t => ({pos: [12, 15, -33], look: [0, 1.0, -62], fov: 42}),
    vereda_tienda: t => ({pos: [-5.5, 2.4, -8 + t * 0.15], look: [13, 2.6, -18], fov: 52}),
    aerea:        t => ({pos: [36 + Math.sin(t * 0.2) * 3, 34, 48], look: [0, 1, -26], fov: 40}),
  };
  function setCam(name, t = 0, cam = camera) {
    const c = (CAMS[name] || CAMS.calle_frente)(t); cam.fov = c.fov; cam.position.set(...c.pos); cam.lookAt(...c.look); cam.updateProjectionMatrix(); return c;
  }

  // ---------------------------------------------------------------- animación ambiente
  const jet = plaza.userData.jet, waterMat = plaza.userData.water;
  function update(t) {
    clouds.forEach(c => { c.position.x = ((c.userData.base ??= c.position.x) + t * c.userData.v + 220) % 440 - 220; });
    jet.forEach(j => { const p = (j.ph + t * 0.55) % 1; const h = Math.sin(p * Math.PI); const r = 0.15 + p * 1.5; const a = j.a;
      j.d.position.set(Math.cos(a) * r, 4.65 + h * 1.6, Math.sin(a) * r); j.d.visible = true; });
    waterMat.emissiveIntensity = 0.3 + Math.sin(t * 2) * 0.05;
  }
  update(0);
  function render(t) { if (t !== undefined) update(t); composer ? composer.render() : renderer.render(scene, camera); }
  // mueve el centro de la sombra (para seguir a los personajes)
  function setShadowCenter(x, z) { const d = sun.position.clone().sub(sun.target.position); sun.target.position.set(x, 0, z); sun.position.copy(sun.target.position).add(d); }

  const api = {root, anchors, getAnchors: () => getAnchorsImpl(), setPreset, getPreset: () => current, setCam, cams: Object.keys(CAMS), update, render, composer, sun, hemi, setShadowCenter, houses, THREE_U: U};
  const getAnchorsImpl = () => { const o = {}; for (const k in anchors) { const a = anchors[k]; o[k] = {x: a.x, y: a.y, z: a.z, ry: a.ry, pos: new THREE.Vector3(a.x, a.y, a.z)}; } return o; };
  _last = api;
  return api;
}
let _last = null;
// getAnchors() global: devuelve las posiciones nombradas de la última escena construida
export function getAnchors() { if (!_last) throw new Error('llamá primero a buildScene'); return _last.getAnchors(); }
