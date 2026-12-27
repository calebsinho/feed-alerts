// Motor comun de la Serie 4 (tecnologia), adaptado de serie3/engine.js. Usa serie1/cap4/montaje/base.js SIN modificarlo (boot + run). Cada capN.html solo define el set, el elenco y los textos.
import * as THREE from 'three';
import {boot, run, ready, clamp, lerp, L3, sm, seg, back} from '../serie1/cap4/montaje/base.js';
import '../serie1/cap2/montaje/lib.js';   // registra los presets 'noche' y 'lluvia'
export {THREE};

const ICON = cfg => { const c = cfg.frasco, k = cfg.icon || 'speaker';
  const S = {
   headset: `<svg viewBox="0 0 100 100"><path d="M22 60V48a28 28 0 0 1 56 0v12" fill="none" stroke="${c[0]}" stroke-width="7"/><rect x="14" y="52" width="16" height="28" rx="6" fill="${c[0]}"/><rect x="70" y="52" width="16" height="28" rx="6" fill="${c[0]}"/><rect x="18" y="58" width="8" height="16" rx="3" fill="${c[1]}"/><rect x="74" y="58" width="8" height="16" rx="3" fill="${c[1]}"/></svg>`,
   keyboard: `<svg viewBox="0 0 100 100"><rect x="8" y="30" width="84" height="42" rx="6" fill="${c[0]}"/>${[0,1,2].map(r=>[0,1,2,3,4,5,6,7].map(q=>`<rect x="${13+q*10}" y="${36+r*11}" width="8" height="8" rx="2" fill="${c[1]}"/>`).join('')).join('')}</svg>`,
   speaker: `<svg viewBox="0 0 100 100"><rect x="26" y="14" width="48" height="72" rx="12" fill="${c[0]}"/><circle cx="50" cy="38" r="12" fill="${c[1]}"/><circle cx="50" cy="66" r="9" fill="${c[1]}"/></svg>`,
   projector: `<svg viewBox="0 0 100 100"><rect x="10" y="34" width="80" height="34" rx="8" fill="${c[0]}"/><circle cx="64" cy="51" r="12" fill="${c[1]}"/><circle cx="64" cy="51" r="6" fill="#fff" opacity=".6"/><rect x="18" y="44" width="22" height="5" rx="2" fill="${c[1]}"/></svg>`};
  return S[k]; };
export function box(scene, x, y, z, w, h, d, color, o = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), o.emissive != null ? new THREE.MeshBasicMaterial({color: o.emissive, toneMapped: false}) : new THREE.MeshStandardMaterial({color, roughness: o.rough ?? .75, metalness: o.metal ?? 0}));
  m.position.set(x, y, z); m.castShadow = !o.noShadow; m.receiveShadow = true; scene.add(m); return m;
}
export function light(scene, color, inten, x, y, z, dist = 14) { const l = new THREE.PointLight(color, inten, dist, 1.6); l.position.set(x, y, z); scene.add(l); return l; }

export async function makeCap(cfg) {
  // cfg: {n, set:{...}, preset, look(fn ctx), cast:[3 roles], aura:[3 colors], producto, endCard, buildSet(ctx,THREE)}
  const ctx = await boot(THREE, {duration: 40, preset: cfg.preset, endCard: cfg.endCard,
    producto: {...cfg.producto, icono: 'mochila', colores: cfg.frasco, fotoLocal: 'producto.jpg'}});
  const {scene, camera, S, cast, grade, bloomP, skyMesh, tp} = ctx;
  // icono de frasco + fecha 27/12 (base.js solo trae campera/mochila)
  { const im = ctx.$('rc').querySelector('.img'); if (!im.querySelector('img')) { const old = im.querySelector('svg'); if (old) old.outerHTML = ICON(cfg); }
    const b = document.querySelector('#ru .reloj b'); if (b) b.textContent = '27/12'; const t2 = document.querySelector('#cartelIn .t2'); if (t2) t2.textContent = 'Precio del 27/12 · puede cambiar'; }
  const R = cast;
  const hero = R.hero, ninja = R.ninja;
  const trio = cfg.trio.map(k => R[k]);
  const myst = await cast.makeCharacter('misterioso', 'g', {height: 1.08});
  const sp = {...cfg.set}; const Zc = sp.zc; const [hx, hz] = sp.hero;
  const setInfo = cfg.buildSet(ctx, THREE) || {};
  ctx.cfg2 = cfg;
  // looks
  const looks = {main: () => { cfg.look(ctx); ctx.rain(0); ctx.dust(cfg.dust ?? 0); }, oro: () => { cfg.look(ctx); ctx.rain(0); ctx.dust(cfg.dust ?? 0); bloomP.strength = Math.max(bloomP.strength, .42); S.sun.intensity *= 1.1; }};

  // celular del ninja (idem cap5)
  const pc = document.createElement('canvas'); pc.width = 180; pc.height = 320; { const g = pc.getContext('2d');
    g.fillStyle = '#dcfce7'; g.fillRect(0, 0, 180, 320); g.fillStyle = '#15803d'; g.fillRect(0, 0, 180, 26); g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.fillText('RADAR', 10, 18);
    [50, 116, 182].forEach(y => { g.fillStyle = '#fff'; g.fillRect(10, y, 160, 56); g.fillStyle = '#22c55e'; g.fillRect(14, y + 4, 40, 48); g.fillStyle = '#e8ece8'; g.fillRect(60, y + 12, 90, 8); g.fillRect(60, y + 28, 60, 8); }); }
  const phoneTex = new THREE.CanvasTexture(pc); phoneTex.colorSpace = THREE.SRGBColorSpace;
  const phone = (() => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(.46, .82, .05), new THREE.MeshStandardMaterial({color: 0x15181f, roughness: .4})));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.4, .72), new THREE.MeshBasicMaterial({map: phoneTex, toneMapped: false})); scr.position.z = .027; g.add(scr);
    g.position.set(.2, -.82, .38); g.rotation.set(Math.PI / 2, 0, 0); ninja.bones.armL.add(g); g.visible = false; return g; })();

  // auras de perfume (sprites aditivos) + nube de olor del heroe
  const mkSpr = (col, sc, op, add = true) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: ctx.sprTex, color: col, transparent: true, opacity: op, depthWrite: false, fog: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending})); s.scale.setScalar(sc); return s; };
  const auras = trio.map((c, i) => { const s = mkSpr(cfg.aura[i], 2.0, .0); s.position.set(0, 1.0, .2); c.group.add(s); return s; });
  const stink = mkSpr(cfg.stink ?? 0x3a4a6e, 1.9, .55, false); stink.position.set(0, 1.0, .0); hero.group.add(stink);
  const heroAura = mkSpr(cfg.heroAura || 0xffd966, 2.4, 0); heroAura.position.set(0, 1.0, .15); hero.group.add(heroAura);
  const mist = []; for (let i = 0; i < 7; i++) { const s = mkSpr(0xffffff, .5, 0); scene.add(s); mist.push(s); }
  const bottle = new THREE.Mesh(new THREE.BoxGeometry(...(cfg.dev?.s ?? [.1, .24, .1])), new THREE.MeshStandardMaterial({color: cfg.frasco[0], roughness: .3})); bottle.position.set(.05, -.78, .38); bottle.visible = false; hero.bones.armR.add(bottle);
  myst.placeAt([hx + 40, 0, hz], 0);

  // ----------------------------------------------------------- elenco
  const T_B = 28.1; const Zs = hz;
  const PAR = [0, 1, 2].map(i => ({who: trio[i], t0: [3.2, 5.3, 7.5][i], t1: [5.3, 7.5, 9.6][i], S: [hx + sp.stations[i][0], hz + sp.stations[i][1]]}));
  const HP = [hx, 0, hz];
  hero.placeAt(HP, 0); hero.setMood('sad', {at: 0, dur: 0}); hero.setExpression('sad', {at: 0}); hero.setPose('idle', {timeScale: .5});
  (cfg.extras || []).forEach(([k, x, z, yaw], i) => { const c = R[k]; c.placeAt([hx + x, 0, hz + z], yaw ?? 0); c.setPose('idle', {timeScale: .8 + .05 * i}); c.setMood('proud', {at: 0, dur: 0}); c.setExpression('smug', {at: 0}); });
  trio.forEach((c, i) => c.placeAt([hx + 30 + i * 3, 0, hz], 0)); ninja.placeAt([hx + 40, 0, hz + 3], -1.57);
  PAR.forEach(P => { const [x, z] = P.S; tp(P.who, P.t0 - .02, [x, 0, z], 0); P.who.setMood('proud', {at: P.t0, dur: .2}); P.who.setExpression('smug', {at: P.t0}); P.who.setPose('idle', {at: P.t0, timeScale: .9});
    P.who.emoteSequence([{clip: 'emote-yes', timeScale: .7}, {clip: 'interact-right', timeScale: .9}], {at: P.t0 + .5, after: 'idle'}); });
  tp(hero, 3.16, [hx + 40, 0, hz], 0); trio.forEach((c, i) => tp(c, 9.58, [hx + 30 + i * 3, 0, hz], 0));
  // plano 3: heroe se huele la axila
  tp(hero, 9.58, HP, 0); hero.setExpression('sad', {at: 9.6}); hero.setPose('holding-both', {at: 10.4, fade: .3, timeScale: .5}); hero.setExpression('surprised', {at: 11.2}); hero.setExpression('sad', {at: 12.2}); hero.setPose('idle', {at: 12.4, fade: .2});
  // plano 4: ninja llega
  tp(ninja, 12.78, [hx + 9.5, 0, hz + .4], -1.57); ninja.moveTo([hx + 1.15, 0, hz + .2], 1.4, {at: 12.8, clip: 'sprint', ease: 'out', after: false});
  ninja.setPose('idle', {at: 14.3, fade: .2}); hero.lookAt([hx + 4, 0, hz + .2], {at: 13.3, dur: .5}); hero.setExpression('surprised', {at: 14.6});
  ninja.face(-.85, {at: 14.3, dur: .3}); ninja.emoteSequence([{clip: 'interact-right', timeScale: 1.1}], {at: 14.35, after: false}); ninja.setPose('holding-left', {at: 15.1, fade: .3});
  hero.face(.85, {at: 14.35, dur: .3}); hero.setMood('scared', {at: 14.4, dur: .3});
  hero.setExpression('happy', {at: 24.5}); hero.setMood('happy', {at: 24.5, dur: .3});
  // plano 6: transformacion
  tp(hero, 27.58, [hx, 0, hz - .6], 0); tp(ninja, 27.58, [hx - 2.6, 0, hz - .4], .9);
  hero.setPose('idle', {at: 27.58, timeScale: .7}); hero.setPose('holding-left', {at: 27.8, fade: .2, timeScale: .7}); hero.setPose('idle', {at: 29.0, fade: .3}); hero.setMood('proud', {at: T_B, dur: .3}); hero.setExpression('happy', {at: 27.6}); hero.setExpression('smug', {at: 29.6});
  hero.emoteSequence([{clip: 'emote-yes', timeScale: .75}], {at: 29.4, after: 'idle'});
  trio.forEach((c, i) => { tp(c, 27.58, [hx + [-3.1, 3.0, -2.2][i], 0, hz + [-2.6, -2.8, 1.6][i]], [1.1, -1.1, .9][i]); c.setPose('idle', {at: 27.58, timeScale: .9}); c.setExpression('surprised', {at: 28.2}); c.setMood('scared', {at: 28.2, dur: .3}); });
  trio[0].emoteSequence([{clip: 'emote-no', timeScale: .8}], {at: 28.3, after: 'idle'}); trio[1].emoteSequence([{clip: 'emote-no', timeScale: .7}], {at: 28.5, after: 'idle'});
  // plano 7: cartel
  tp(hero, 31.58, [hx - 1.2, 0, hz - .5], .25); trio.forEach((c, i) => tp(c, 31.58, [hx + 30 + i * 3, 0, hz - 2], 0)); tp(ninja, 31.58, [hx + 30, 0, hz + 3], 0);
  hero.setExpression('happy', {at: 31.6}); hero.emoteSequence([{clip: 'interact-right', timeScale: .8}], {at: 32.0, after: 'idle'}); hero.face(.5, {at: 32.0, dur: .3});
  // plano 8: gancho final (heroe con aura, aparece el misterioso)
  tp(hero, 34.78, [hx, 0, hz], 0); hero.setPose('idle', {at: 34.78, timeScale: .5}); hero.setMood('proud', {at: 34.8, dur: .1}); hero.setExpression('smug', {at: 34.8}); hero.setExpression('surprised', {at: 37.4});
  tp(myst, 34.78, [hx + (cfg.mystOff?.[0] ?? 0), 0, hz - (cfg.mystOff?.[1] ?? 5.6)], 0); myst.setPose('idle', {at: 34.8, timeScale: .3});
  if (cfg.mystMove) myst.moveTo([hx + cfg.mystMove[0], 0, hz - cfg.mystMove[1]], 2.4, {at: 35.4, clip: 'walk', after: 'idle'});
  trio.forEach((c, i) => tp(c, 34.78, [hx + [-2.4, 2.5, -1.2][i], 0, hz - [1.3, 1.6, 2.7][i]], [.8, -.8, .3][i]));
  trio.forEach(c => c.setExpression('surprised', {at: 37.0}));

  // ----------------------------------------------------------- camaras
  const SHOTS = []; const add = (t0, t1, id, look, fn, o = {}) => SHOTS.push({t0, t1, id, look, fn, ...o});
  const cd = sp.camD ?? 6.2, ch_ = sp.camH ?? 1.3;
  add(0, 1.7, '1a', 'main', u => ({pos: [hx + .4, ch_, hz + lerp(4.1, 3.4, u)], look: [hx, 1.1, hz], fov: 32}));
  add(1.7, 3.2, '1b', 'main', u => ({pos: [hx + lerp(-.7, -.3, u), 1.5, hz + lerp(2.6, 3.4, u)], look: [hx, 1.0, hz - .3], fov: 34}));
  PAR.forEach((P, i) => add(P.t0, P.t1, '2' + 'abc'[i], 'main', u => ({pos: [P.S[0] + lerp(-.5, .3, u), 1.3, P.S[1] + lerp(cd, cd - .8, u)], look: [P.S[0], 1.1, P.S[1]], fov: 33})));
  add(9.6, 12.8, '3', 'main', u => ({pos: [hx + lerp(.5, 0, u), lerp(1.3, 1.0, u), hz + lerp(4.4, 3.2, u)], look: [hx, lerp(1.1, .8, sm(seg(u, .3, .8))), hz], fov: lerp(30, 34, u)}));
  add(12.8, 16.8, '4', 'main', u => { const pp = new THREE.Vector3(); phone.getWorldPosition(pp); const nn = new THREE.Vector3(0, 0, 1).transformDirection(phone.matrixWorld);
    const k = sm(seg(u, .5, .97)); return {pos: L3([hx - .9, 1.4, hz + 4.0], [pp.x + nn.x * 1.5, pp.y + .05, pp.z + nn.z * 1.5], k), look: [lerp(hx + .6, pp.x, k), lerp(1.0, pp.y, k), lerp(hz, pp.z, k)], fov: lerp(42, 30, k)}; });
  add(16.8, 27.6, '5', 'main', u => ({pos: [hx, 1.4, hz + 3.2], look: [hx, 1.2, hz], fov: 30}), {ui: true, uiT0: 16.8, still: true});
  add(27.6, 31.6, '6', 'oro', u => { const az = lerp(-.9, .9, sm(u)), r = lerp(4.0, 3.4, u); return {pos: [hx + Math.sin(az) * r, lerp(.8, 1.1, u), hz - .6 + Math.cos(az) * r], look: [hx, lerp(1.25, 1.3, u), hz - .6], fov: 38}; });
  add(31.6, 34.8, '7', 'oro', u => ({pos: [hx + lerp(-.7, -.35, u), 1.5, hz + lerp(3.6, 2.8, u)], look: [hx - 1.15, 1.8, hz - 1.0], fov: lerp(35, 31, u)}));
  add(34.8, 37.4, '8a', 'oro', u => ({pos: [hx + lerp(-.8, -.4, u), 1.25, hz + lerp(4.2, 3.6, u)], look: [hx, 1.1, hz - 1.5], fov: 36}), {still: true});
  add(37.4, 40.1, '8b', 'oro', u => ({pos: [hx + lerp(-.3, .2, u), lerp(1.0, .9, u), hz + lerp(2.4, 1.8, u)], look: [hx + (cfg.mystOff?.[0] ?? 0), lerp(1.2, 1.5, sm(u)), hz - 5], fov: lerp(36, 32, u)}), {still: true});

  function post(t) {
    stink.material.opacity = t < T_B ? .5 + .08 * Math.sin(t * 3) : Math.max(0, .5 - (t - T_B) * 3); stink.position.y = 1.0 + .06 * Math.sin(t * 2);
    heroAura.material.opacity = t >= T_B ? Math.min(.22, (t - T_B) * .5) * (.85 + .15 * Math.sin(t * 4)) : 0;
    auras.forEach((a, i) => { const on = (t >= PAR[i].t0 && t < 9.7) || (t >= 27.5 && t < 31.6) || t >= 34.7; a.material.opacity = on ? .15 + .04 * Math.sin(t * 3 + i) : 0; });
    bottle.visible = t >= 27.7 && t < 29.2;
    mist.forEach((s, i) => { const d = t - (28.0 + i * .07); const v = d > 0 && d < 1.4; s.material.opacity = v ? .5 * (1 - d / 1.4) : 0; if (v) { const hp = hero.group.position; s.position.set(hp.x + .3 + d * (.7 + i * .06), hp.y + 1.2 + d * .25 + Math.sin(i) * .1, hp.z + .45 + d * .55); s.scale.setScalar(.4 + d * 1.1); } });
    const g = hero.group; if (t < 12.8) g.rotation.z += Math.sin(t * 40) * .004;
    const sg = Math.sin(Math.PI * seg(t, 1.9, 2.9)); if (sg > 0) { hero.bones.head.rotateZ(.2 * sg); hero.bones.torso.rotateX(-.06 * sg); }
    phone.visible = t >= 15.0 && t < 16.85;
    if (cfg.post) cfg.post(t, ctx);
  }
  run(ctx, {SHOTS, looks, post,
    shadowFor: sh => { S.setShadowCenter(hx, hz - 3); const c = S.sun.shadow.camera; c.left = -34; c.right = 34; c.top = 34; c.bottom = -34; c.updateProjectionMatrix(); },
    flash: t => { let f = 0; if (t >= 27.55 && t < 28.3) f = t < 27.7 ? seg(t, 27.55, 27.7) : 1 - sm(seg(t, 27.7, 28.3)); if (t >= 12.8 && t < 12.94) f = Math.max(f, .35 * (1 - seg(t, 12.8, 12.94))); return f; },
    cartel: [31.6, 34.8], fadeAt: 39.0, endAt: 39.5});
  await ready(30);
  await window.setT(+(ctx.Q.get('t') || 0)); window.DONE = 1;
  return ctx;
}
