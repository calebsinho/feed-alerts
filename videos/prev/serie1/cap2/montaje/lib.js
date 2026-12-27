// Utilidades compartidas por cap2 y cap3 (Agente B). Reusa escena.js / personajes.js del piloto SIN modificarlos.
import * as THREE from 'three';
import {buildScene, PRESETS} from '../../../piloto/escena/escena.js';
import {createCast} from '../../../piloto/personajes/personajes.js';
export {THREE, PRESETS};
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const sm = u => { u = clamp(u); return u * u * (3 - 2 * u); };
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const back = x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const $ = id => document.getElementById(id);
export const dir = y => [Math.sin(y), Math.cos(y)];

// ---- presets nuevos (se agregan en runtime; el modulo del piloto no se toca)
PRESETS.noche = {
  sky: [0x03060f, 0x0e1a3c, 0x26386a], fog: 0x0c1430, fd: 0.0048,
  sun: 0x7f9cff, si: .55, sp: [-30, 46, 24],
  hemi: [0x3a4f94, 0x10151f, 0.22], env: 0.1, exp: 0.82,
  bloom: [0.32, 0.6, 0.86], tint: [0.9, 0.96, 1.12], vig: 0.78,
  ground: 0x2f4838, cloud: 0x1d2850, cloudOp: 0.35,
  sunDisc: [-60, 70, -230], sunDiscCol: 0xdfe8ff, sunDiscR: 8,
  lamps: .5, lampEm: 2.4, fill: [0x6a86ff, 0.18], rim: [0xa8bcff, 0.5],
};
PRESETS.lluvia = {
  sky: [0x56606e, 0x8c97a4, 0xaeb7c0], fog: 0x9aa4af, fd: 0.0085,
  sun: 0xdfe6ee, si: 1.35, sp: [-20, 52, 22],
  hemi: [0xb7c3d0, 0x59634f, 0.8], env: 0.3, exp: 0.98,
  bloom: [0.1, 0.5, 0.9], tint: [0.93, 0.99, 1.04], vig: 0.66,
  ground: 0x5e7a52, cloud: 0x7d8895, cloudOp: 1,
  sunDisc: [-70, 95, -230], sunDiscCol: 0xcfd6de, sunDiscR: 4,
  lamps: 0.45, lampEm: 1.2, fill: [0xaebfd4, 0.4], rim: [0xe6eef7, 0.3],
};

export async function initWorld(o) {
  const Q = new URLSearchParams(location.search);
  const W = +(Q.get('w') || 720), H = +(Q.get('h') || 1280), SHADOW = +(Q.get('sr') || 2048);
  document.documentElement.style.setProperty('--W', W + 'px'); document.documentElement.style.setProperty('--H', H + 'px');
  const renderer = new THREE.WebGLRenderer({antialias: true}); renderer.setSize(W, H); renderer.setPixelRatio(1);
  $('cv').appendChild(renderer.domElement);
  const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(32, W / H, 0.1, 600); scene.add(camera);
  const S = await buildScene(THREE, scene, {renderer, camera, kenney: '../../../k/', width: W, height: H, preset: o.preset || 'dia', shadowRes: SHADOW});
  const cast = await createCast(THREE, scene, {height: 1.7});
  const grade = S.composer.passes[2], bloomP = S.composer.passes[1];
  const skyMesh = (() => { let m = null; scene.traverse(x => { if (x.material && x.material.uniforms && x.material.uniforms.a && x.material.side === THREE.BackSide) m = x; }); return m; })();
  const tp = (ch, t, pos, yaw) => { ch.moveTo(pos, 0.001, {at: t, clip: false, face: false, after: false}); if (yaw != null) ch.face(yaw, {at: t, dur: 0.001}); };
  return {Q, W, H, renderer, scene, camera, S, cast, grade, bloomP, skyMesh, tp, THREE};
}

// ---- lluvia / nieve deterministica (caja delante de la camara)
export function makeParticles(W, scene, camera, {n = 1400, rain = true}) {
  const geo = new THREE.BufferGeometry(); const pos = new Float32Array(n * (rain ? 6 : 3)); const seed = new Float32Array(n * 3);
  { let s = 987; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n * 3; i++) seed[i] = r(); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = rain ? new THREE.LineBasicMaterial({color: 0xcfe0f2, transparent: true, opacity: .55, fog: false, depthWrite: false})
                   : new THREE.PointsMaterial({size: .07, color: 0xffffff, transparent: true, depthWrite: false, fog: false});
  const obj = rain ? new THREE.LineSegments(geo, mat) : new THREE.Points(geo, mat); obj.frustumCulled = false; scene.add(obj);
  let amt = 0;
  const f = new THREE.Vector3();
  return {set amount(v) { amt = v; obj.visible = v > .01; geo.setDrawRange(0, Math.floor(n * v) * (rain ? 2 : 1)); }, get amount() { return amt; },
    update(t) {
      camera.getWorldDirection(f); const BX = 12, BY = 8, BZ = 12;
      for (let i = 0; i < n; i++) {
        const a = seed[i * 3], b = seed[i * 3 + 1], c = seed[i * 3 + 2]; const sp = rain ? 14 + b * 5 : .9 + b * .9;
        const y = ((b * BY * 3 - t * sp) % BY + BY) % BY, x = ((a * BX * 4 + (rain ? 0 : Math.sin(t + a * 20) * .35)) % BX + BX) % BX, z = ((c * BZ * 5) % BZ + BZ) % BZ;
        const px = camera.position.x + f.x * 5 + (x - BX / 2), pz = camera.position.z + f.z * 5 + (z - BZ / 2), py = camera.position.y - 2 + y;
        if (rain) { const k = i * 6; pos[k] = px; pos[k + 1] = py; pos[k + 2] = pz; pos[k + 3] = px - .07; pos[k + 4] = py + .55; pos[k + 5] = pz; }
        else { pos[i * 3] = px; pos[i * 3 + 1] = py; pos[i * 3 + 2] = pz; }
      }
      geo.attributes.position.needsUpdate = true;
    }};
}

// ---- pantalla de Radar embebida (iframe de pantalla.html del capitulo, con setT). Escalada al cuadro #uiBox
export function radarFrame(frameEl, boxEl, t) { try { frameEl.contentWindow.setT(t); } catch (e) { } }
export function waitFrame(frameEl) { return new Promise(res => { if (frameEl.contentWindow && frameEl.contentWindow.setT) return res(); frameEl.onload = () => res(); setTimeout(res, 4000); }); }
export function fitFrame(frameEl, boxEl) { const w = boxEl.clientWidth; frameEl.style.transform = `scale(${w / 1080})`; frameEl.style.transformOrigin = '0 0'; }

// ---- zapatillas: caja sobre el pie de cada pierna (se mide en mundo y se pasa al espacio local del hueso)
export function addShoes(ch, {color = 0xffffff, glow = null, sole = 0x1b1f2a, flat = false, height = null} = {}) {
  ch.group.updateMatrixWorld(true);
  const out = [];
  for (const side of ['legL', 'legR']) {
    const bone = ch.bones[side]; const bb = new THREE.Box3().setFromObject(bone);
    const sc = bone.getWorldScale(new THREE.Vector3()).x;
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const w = (bb.max.x - bb.min.x) / sc, d = (bb.max.z - bb.min.z) / sc;
    const hh = (height || (flat ? .07 : .2)) ;
    const g = new THREE.Group();
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.22, hh, d * 2.1), new THREE.MeshStandardMaterial({color: flat ? sole : color, roughness: .55}));
    m1.position.set(0, hh / 2, d * .45); g.add(m1);
    if (!flat) {
      const m2 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.26, hh * .3, d * 2.14), new THREE.MeshStandardMaterial({color: sole, roughness: .8})); m2.position.set(0, hh * .15, d * .45); g.add(m2);
      if (glow != null) { const m3 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.28, hh * .1, d * 2.16), new THREE.MeshBasicMaterial({color: glow, toneMapped: false})); m3.position.set(0, hh * .34, d * .45); g.add(m3); g.userData.glow = m3; }
    }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const loc = bone.worldToLocal(new THREE.Vector3(cx, bb.min.y, cz)); g.position.copy(loc); g.position.y -= .02 / sc;
    g.scale.setScalar(1);   // el hueso ya aplica su escala
    bone.add(g); out.push(g);
  }
  const api = {groups: out, show(v) { out.forEach(g => g.visible = v); }, setScale(s) { out.forEach(g => g.scale.setScalar(s)); }};
  return api;
}

// ---- encapuchado (misma construccion que el piloto cap1)
export function makeMyst(cast, THREE_, height = 1.08) {
  return cast.makeCharacter('misterioso', 'g', {height}).then(myst => {
    const H_ = myst.headAnchor, T_ = myst.bones.torso;
    const hoodMat = new THREE.MeshStandardMaterial({color: 0x090a0f, roughness: 1});
    const mk = (p, s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(...s), hoodMat); m.position.set(...p); m.castShadow = true; return m; };
    const hood = new THREE.Group(); hood.add(mk([0, .5, -.02], [.98, .98, .98]), mk([0, .94, -.12], [.8, .3, .8]), mk([0, .15, -.46], [.7, 1.15, .22])); H_.add(hood);
    const eyeM = new THREE.MeshBasicMaterial({color: 0xbafff2, toneMapped: false}); const eyes = [-.17, .17].map(x => { const e = new THREE.Mesh(new THREE.BoxGeometry(.16, .045, .02), eyeM); e.position.set(x, .46, .5); H_.add(e); return e; });
    cast.equipJacket(myst, {body: 0x1a0a2e, sleeve: 0x1a0a2e, trim: 0x2a1450, stripe: 0xff3df0, zip: 0x7fffd4, pocket: 0x120622});
    const glowMat = new THREE.MeshBasicMaterial({color: 0xff4df0, toneMapped: false}), glow2 = new THREE.MeshBasicMaterial({color: 0x45ffe0, toneMapped: false});
    for (let i = 0; i < 7; i++) { const g = new THREE.Mesh(new THREE.BoxGeometry(.5 - i * .04, .035, .02), i % 2 ? glow2 : glowMat); g.position.set((i % 3 - 1) * .08, .55 + i * .09, .345); g.rotation.z = (i % 2 ? .35 : -.3); T_.add(g); }
    for (let i = 0; i < 5; i++) { const g = new THREE.Mesh(new THREE.BoxGeometry(.08, .55, .02), i % 2 ? glowMat : glow2); g.position.set(-.32 + i * .16, .9, -.345); T_.add(g); }
    myst._glow = [glowMat, glow2]; myst._hood = hood; myst._eyes = eyes;
    myst.setGrade({sat: 0, bri: .14}, {at: 0, dur: 0});
    return myst;
  });
}
export function glowPulse(myst, t) { myst._glow && myst._glow.forEach((m, i) => m.color.setScalar(1).multiplyScalar(.8 + .3 * Math.sin(t * 5 + i)).multiply(new THREE.Color(i ? 0x45ffe0 : 0xff4df0))); }

// ---- texto en canvas -> plano 3D (carteles META / SALIDA)
export function textPlane(txt, {w = 6, h = 1.2, bg = '#0b1020', fg = '#ffffff', font = '900 120px "Archivo Black", Arial Black, sans-serif', glow = null}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.font = font.replace('120px', Math.round(c.height * .62) + 'px'); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (glow) { g.shadowColor = glow; g.shadowBlur = 24; } g.fillText(txt, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: tex, toneMapped: false}));
}
