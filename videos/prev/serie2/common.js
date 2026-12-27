// Serie 2 (zapatillas) - constructor comun de capitulos. Reusa serie1/cap4/montaje/base.js (boot/run/UI Radar/cartel/pantalla final)
// y serie1/cap2/montaje/lib.js (addShoes, makeMyst, textPlane, presets noche/lluvia) SIN modificarlos.
import * as THREE from 'three';
import {boot, run, ready, clamp, lerp, L3, sm, seg, back} from '../serie1/cap4/montaje/base.js';
import {addShoes, makeMyst, glowPulse, textPlane} from '../serie1/cap2/montaje/lib.js';

const SHOE_SVG = (c) => `<svg viewBox="0 0 100 100"><path d="M8 62 L8 44 Q30 40 40 28 L52 36 Q66 46 86 52 Q94 56 94 66 L94 74 L8 74 Z" fill="${c[0]}"/><path d="M8 66 L94 66 L94 76 L8 76 Z" fill="${c[1]}"/><path d="M46 38 L62 50 M40 44 L56 56" stroke="${c[1]}" stroke-width="3" fill="none"/></svg>`;

export async function buildCap(cfg) {
  const DUR = 42;
  const ctx = await boot(THREE, {duration: DUR, preset: cfg.preset, endCard: cfg.endCard,
    producto: {marca: cfg.producto.marca, nombre: cfg.producto.nombre, tienda: cfg.producto.tienda, ahora: cfg.producto.ahora, antes: cfg.producto.antes, pct: cfg.producto.pct,
      busqueda: cfg.producto.busqueda, icono: 'campera', colores: cfg.producto.colores, fotoLocal: 'producto.jpg'}});
  const {scene, camera, S, cast, grade, bloomP, skyMesh, tp, spot, $} = ctx;
  // icono de zapatilla (base.js solo trae campera/mochila) + fecha 27/12
  { const sv = document.querySelector('#rc .img svg'); if (sv) sv.outerHTML = SHOE_SVG(cfg.producto.colores);
    const rj = document.querySelector('#ru .reloj b'); if (rj) rj.textContent = '27/12'; const t2 = document.querySelector('#cartelIn .t2'); if (t2) t2.textContent = 'Precio del 27/12 · puede cambiar'; }
  const {hero, ninja, cocinero: chef, doctor: doc, policia: cop, presumido1: p1, presumido2: p2, presumido3: p3, presumido4: p4, presumido5: p5, carpintero, ejecutivo, vecina} = cast;
  const myst = await makeMyst(cast);
  const W_ = cfg.world === 'plaza' ? {x: -.7, z: -50} : {x: -.7, z: -12.2};
  const OFF = W_.z + 12.2;                               // todas las coordenadas del diseno van relativas a la calle de serie1/cap2
  const Z = z => z + OFF;
  const Z_START = Z(-12.5), Z_META = Z(-31);
  const HP = [W_.x, 0, Z(-12.2)];
  const worldPos = (ch, o = [0, 1, 0]) => { ch.group.updateMatrixWorld(true); const p = new THREE.Vector3(...o); ch.group.localToWorld(p); return p; };

  // ---- mundo: autos fuera (solo calle), arco con cartel, linea de salida
  if (cfg.world !== 'plaza') S.root.children.filter(o => o.isGroup && ((Math.abs(o.position.x - 2.1) < .3 && Math.abs(o.position.z + 8) < .5) || (Math.abs(o.position.x + 2.1) < .3 && Math.abs(o.position.z + 22) < .5))).forEach(o => o.visible = false);
  const race = new THREE.Group(); scene.add(race);
  { const postM = new THREE.MeshStandardMaterial({color: 0xe8e8ee, roughness: .5});
    [-3.4, 3.4].forEach(x => { const m = new THREE.Mesh(new THREE.BoxGeometry(.28, 4.2, .28), postM); m.position.set(x, 2.1, Z_META); m.castShadow = true; race.add(m); });
    const g = cfg.goal; const ban = textPlane(g.text, {w: 7, h: 1.25, bg: g.bg, fg: g.fg, glow: g.glow}); ban.position.set(0, 4.2, Z_META + .2); race.add(ban);
    const ban2 = ban.clone(); ban2.rotation.y = Math.PI; ban2.position.z = Z_META - .2; race.add(ban2);
    const tapeM = new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false});
    race.userData.tape = new THREE.Mesh(new THREE.BoxGeometry(6.8, .09, .03), tapeM); race.userData.tape.position.set(0, 1.0, Z_META); race.add(race.userData.tape);
    race.userData.tapeL = new THREE.Mesh(new THREE.BoxGeometry(3.4, .09, .03), tapeM); race.userData.tapeL.position.set(-1.8, 1.0, Z_META); race.userData.tapeL.visible = false; race.add(race.userData.tapeL);
    race.userData.tapeR = race.userData.tapeL.clone(); race.userData.tapeR.position.x = 1.8; race.add(race.userData.tapeR);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(6, .35), new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false})); line.rotation.x = -Math.PI / 2; line.position.set(0, .03, Z_START); race.add(line);
    const sal = textPlane(cfg.goal.start || 'SALIDA', {w: 3.6, h: .8, bg: g.bg, fg: '#ffffff', glow: g.glow}); sal.position.set(-3.1, 1.2, Z_START + .1); race.add(sal); }
  // objeto del gancho final
  let prop = null;
  if (cfg.hook === 'ball') { prop = new THREE.Mesh(new THREE.SphereGeometry(1.15, 24, 18), new THREE.MeshStandardMaterial({color: 0xff7a1a, roughness: .6})); prop.castShadow = true; scene.add(prop); }
  if (cfg.hook === 'perfume') { prop = new THREE.Group(); const m = new THREE.MeshBasicMaterial({color: 0xff8ae8, toneMapped: false}); const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .7, .3), m); const c = new THREE.Mesh(new THREE.BoxGeometry(.2, .22, .2), new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false})); c.position.y = .46; prop.add(b, c); prop.scale.setScalar(1.6); scene.add(prop); }

  // ---- zapatillas
  const SH = {};
  const crowd = [[chef, 0xff4a4a, 0xff2d2d], [doc, 0x7dffb5, 0x20ff8f], [cop, 0x6aa8ff, 0x2f7bff], [p1, 0xfff25a, 0xffe600], [p2, 0xff78e8, 0xff3df0], [p3, 0x7ffcff, 0x00e5ff], [p4, 0xffffff, 0x9dff00], [p5, 0xffb35a, 0xff8a00]];
  crowd.forEach(([c, col, gl]) => { SH[c.group.id] = addShoes(c, {color: col, glow: gl}); });
  const heroOjotas = addShoes(hero, {flat: true, sole: 0x6b4a2e, height: .05});
  const heroShoes = addShoes(hero, {color: cfg.shoe.color, glow: cfg.shoe.glow, sole: cfg.shoe.sole ?? 0x1b1f2a}); heroShoes.show(false);
  const patches = []; hero.group.traverse(o => { if (o.isMesh && o.material && o.material.color) { const h = o.material.color.getHex(); if ([0xb8892f, 0x7b3b34, 0x3f6d75, 0x8a6a3a, 0x3b2f2a, 0x8a7350].includes(h)) patches.push(o); } });
  patches.forEach(o => o.visible = false);
  const legMeshes = []; [hero.bones.legL, hero.bones.legR].forEach(l => l.traverse(o => { if (o.isMesh && o.material && o.material.color && !patches.includes(o) && !heroOjotas.groups.some(g => g === o.parent) && !heroShoes.groups.some(g => g.children.includes(o))) legMeshes.push(o); }));
  legMeshes.forEach(m => m.material.color.set(cfg.pants ?? 0x5b86d6));

  // ---- guion (T en segundos; mismas marcas de plano que serie1/cap2)
  const T_SHOE = 30.15;
  const heroEdge = (Sx, Sz, az, off = 1.15, bk = .5) => { const r = [Math.cos(az), -Math.sin(az)], f = [-Math.sin(az), -Math.cos(az)]; return {pos: [Sx + r[0] * off + f[0] * bk, 0, Sz + r[1] * off + f[1] * bk], yaw: az - .8}; };
  const par = cfg.parade;                                           // 3 presumidos [{who:'chef'|..., jacket}]
  const who = {chef, doc, cop, p1, p2, p3, p4, p5};
  const PARADE = [{who: who[par[0]], t0: 5.2, t1: 7.2, S: [2.4, Z(-15.5)], az: -.8}, {who: who[par[1]], t0: 7.2, t1: 9.2, S: [-2.6, Z(-15.5)], az: .8}];
  {
    cast.equipJacket(hero, 'navy'); cast.equipJacket(chef, 'rojo'); cast.equipJacket(doc, 'celeste');
    cast.equipJacket(cop, {body: 0x2a3340, sleeve: 0x2a3340, trim: 0x111418, stripe: 0x5d6f8a, zip: 0xcfd6df, pocket: 0x1b2129});
    hero.setGrade({sat: 1, bri: 1}, {at: 0, dur: 0});
    hero.placeAt(HP, 0); hero.setMood('sad', {at: 0, dur: 0}); hero.setExpression('sad', {at: 0}); hero.setPose('idle', {timeScale: .6});
    const run0 = [[chef, -2.4, -15.8], [doc, 2.2, -16.0], [cop, -.2, -17.4], [p1, 4.2, -14.6], [p2, -4.4, -14.8], [p3, 1.2, -19.0], [p4, -2.6, -20.2], [p5, 3.6, -19.4]];
    run0.forEach(([c, x, z], i) => { c.placeAt([x, 0, Z(z)], Math.PI + (i % 3 - 1) * .15); c.setPose('idle', {timeScale: 1.1 + .1 * (i % 3)}); c.setMood('proud', {at: 0, dur: 0}); c.setExpression('smug', {at: 0});
      c.emoteSequence([{clip: i % 2 ? 'emote-yes' : 'interact-left', timeScale: 1.2}], {at: .4 + i * .25, after: 'idle'}); });
    [carpintero, ejecutivo, vecina].forEach((c, i) => { c.placeAt([[-7, 0, Z(-13)], [7.6, 0, Z(-16)], [-7.4, 0, Z(-24)]][i], i % 2 ? -1 : 1); });
    ninja.placeAt([30, 0, Z(-12)], -1.57); myst.placeAt([0, 0, Z_META - 4.0], 0);
    myst.setPose('idle', {timeScale: .25}); myst.setMood('proud', {at: 0, dur: 0});
    hero.face(.35, {at: 3.2, dur: .1});
    PARADE.forEach((P, i) => { tp(P.who, P.t0 - .02, [P.S[0], 0, P.S[1]], P.az); const he = heroEdge(P.S[0], P.S[1], P.az); tp(hero, P.t0 - .02, he.pos, he.yaw);
      hero.setExpression('sad', {at: P.t0}); P.who.setMood('proud', {at: P.t0, dur: .3}); P.who.setExpression('smug', {at: P.t0}); });
    PARADE[0].who.emoteSequence([{clip: 'emote-yes', timeScale: .8}, {clip: 'interact-right', timeScale: .9}], {at: 5.4, after: 'idle'});
    PARADE[1].who.emoteSequence([{clip: 'emote-yes', timeScale: .7}], {at: 7.5, after: 'idle'});
    const used = new Set(PARADE.map(P => P.who));
    [[p1, -9, -26], [p2, 9, -27], [p3, -8, -30], [p4, 9, -33], [p5, 6, -22], [cop, -10, -22], [chef, -11, -20], [doc, 11, -24], [carpintero, 8, -35], [ejecutivo, -6, -28], [vecina, 5, -29]].filter(([c]) => !used.has(c)).forEach(([c, x, z], i) => tp(c, 5.16, [x, 0, Z(z)], i % 2 ? -.9 : .9));
    tp(hero, 9.18, [.2, 0, Z(-12.6)], .1); hero.setExpression('sad', {at: 9.2});
    tp(hero, 10.98, HP, .15); hero.setPose('idle', {at: 11, timeScale: .4}); hero.face(.5, {at: 12.2, dur: .8});
    tp(ninja, 13.98, [9.5, 0, Z(-12.4)], -1.57);
    ninja.moveTo([.5, 0, Z(-12.2)], 1.45, {at: 14.0, clip: 'sprint', ease: 'out', after: false}); ninja.setPose('idle', {at: 15.5, fade: .2});
    hero.lookAt([4, 0, Z(-12.2)], {at: 14.5, dur: .5}); hero.setExpression('surprised', {at: 15.8}); ninja.face(-.85, {at: 15.5, dur: .3});
    ninja.emoteSequence([{clip: 'interact-right', timeScale: 1.1}], {at: 15.55, after: false}); ninja.setPose('holding-left', {at: 16.3, fade: .3});
    hero.face(.85, {at: 15.55, dur: .3}); hero.setMood('scared', {at: 15.6, dur: .3});
    tp(hero, 17.98, HP, 0); tp(ninja, 17.98, [1.4, 0, Z(-11.2)], -.6);
    hero.setPose('idle', {at: 23.3, fade: .1, timeScale: .9}); hero.setMood('happy', {at: 23.35, dur: .2}); hero.setExpression('happy', {at: 23.3}); hero.setExpression('happy', {at: 29.0}); hero.face(.55, {at: 23.3, dur: .1}); hero.face(0, {at: 29.0, dur: .1});
    tp(hero, 30.0, [0, 0, Z_START + .3], Math.PI);
    hero.setPose('idle', {at: 30.0, timeScale: 1}); hero.setMood('proud', {at: 30.0, dur: .2}); hero.setExpression('smug', {at: 30.2});
    hero.moveTo([0, 0, Z_META - 1.3], 3.7, {at: 30.45, clip: 'sprint', ease: 'inout', face: true, after: 'idle'}); hero.setExpression('happy', {at: 33.0});
    [[chef, -1.9, -18], [doc, 1.9, -19], [cop, 0, -22], [p1, 3, -20], [p2, -3.3, -21], [p3, 1.3, -24], [p4, -1.6, -25], [p5, 3.2, -26]].forEach(([c, x, z], i) => {
      tp(c, 30.0, [x, 0, Z_START - 1.2 - (i % 3) * .8 + (i < 3 ? 0 : .4)], Math.PI); c.setPose('idle', {at: 30.0, timeScale: 1.1});
      c.moveTo([x, 0, Z(z)], 4.4 + i * .08, {at: 30.7 + i * .04, clip: 'sprint', ease: 'inout', after: 'idle'}); });
    tp(ninja, 29.98, [6, 0, Z(-14)], -1.0); ninja.setPose('holding-left', {at: 29.98, timeScale: .6});
    tp(hero, 34.48, [-1.3, 0, Z_META + 1.2], .4); hero.setExpression('happy', {at: 34.5}); hero.setMood('proud', {at: 34.5, dur: .1});
    hero.emoteSequence([{clip: 'interact-right', timeScale: .8}], {at: 34.9, after: 'idle'}); hero.face(.7, {at: 34.9, dur: .3});
    [[chef, -4.4, Z_META + 3.2], [doc, 4.5, Z_META + 3.4], [cop, 6, Z_META + 5], [p1, -6.2, Z_META + 4.4], [p2, 3.4, Z_META + 6.2], [p3, -3.6, Z_META + 6.5], [p4, 5.8, Z_META + 7.2], [p5, -6.5, Z_META + 8]].forEach(([c, x, z], i) => { tp(c, 34.48, [x, 0, z], Math.PI + .3 * (i % 3 - 1)); c.setExpression('surprised', {at: 34.5}); c.setMood('scared', {at: 34.5, dur: .3}); c.setPose('idle', {at: 34.48, timeScale: 1.3}); });
    tp(ninja, 34.48, [2.6, 0, Z_META + 2.4], 3.5);
    tp(hero, 37.48, [-.6, 0, Z_META + 4.2], 0.1);
    [chef, doc, cop, p1, p2, p3, p4, p5, ninja].forEach((c, i) => tp(c, 37.48, [[-3.2, 4, -5.8, -2.4, 2.6, -4.6, 5.2, 1.2, -6.5][i], 0, Z_META + [4.4, 4.8, 6.4, 7.6, 8.2, 9.4, 9.6, 11, 5.6][i]], 0));
    tp(myst, 37.48, [0, 0, Z_META - 4.0], 0); myst.setMood('proud', {at: 37.5, dur: .1});
    if (cfg.hook === 'walk') { myst.walkAlong([[0, Z_META - 1.4]], 3.6, {at: 37.7, clip: 'walk', after: 'idle'}); }
    else myst.emoteSequence([{clip: 'emote-yes', timeScale: .5}], {at: 38.4, after: 'idle'});
    if (cfg.hook === 'turn') { myst.face(Math.PI, {at: 37.5, dur: 0.01}); myst.face(0, {at: 39.0, dur: 1.2}); }
  }

  // ---- camaras (relativas a la calle de cap2)
  const SHOTS = []; const add = (t0, t1, id, look, fn, o = {}) => SHOTS.push({t0, t1, id, look, fn, ...o});
  const L = 'main';
  add(0, 1.6, '1a', L, u => ({pos: [.2, 1.25, Z(lerp(-6.3, -7.4, u))], look: [-.6, 1.05, Z(-12.2)], fov: 31}));
  add(1.6, 3.2, '1b', L, u => ({pos: [lerp(1.4, .8, u), .35, Z(lerp(-8.4, -9.4, u))], look: [-.2, .3, Z(-14.5)], fov: 36}));
  add(3.2, 5.2, '1c', L, u => ({pos: [0, lerp(1.2, 1.5, u), Z(lerp(-5.5, -7.5, u))], look: [0, 1.8, Z_META], fov: lerp(34, 28, u)}));
  PARADE.forEach((P, i) => add(P.t0, P.t1, '2' + 'ab'[i], L, u => spot(P.S[0], P.S[1], P.az + lerp(.06, -.06, u), lerp(6.0, 5.2, u), 1.4, .95, 32, .28)));
  add(9.2, 11.0, '2c', L, u => ({pos: [lerp(2.6, 2.2, u), .6, Z(lerp(-8.2, -8.6, u))], look: [.2, .5, Z(-12.6)], fov: 40}));
  add(11, 14, '3', L, u => ({pos: [lerp(1.2, .8, u), 1.45, Z(lerp(-8.0, -6.0, sm(u)))], look: [-.3, 1.0, Z(-12.2)], fov: lerp(31, 35, u)}));
  add(14, 18, '4', L, u => { const pp = worldPos(ninja, [.5, .95, .5]); const k = sm(seg(u, .5, .97)); const a = [-.4, 1.4, Z(-6.6)], b = [pp.x + .2, pp.y + .05, pp.z + 1.5];
    return {pos: L3(a, b, k), look: [lerp(.2, pp.x, k), lerp(1.0, pp.y, k), lerp(Z(-12.2), pp.z, k)], fov: lerp(42, 30, k)}; });
  add(18, 30.0, '5', L, u => ({pos: [0, 1.4, Z(-8.8)], look: [0, 1.2, Z(-12.2)], fov: 30}), {ui: true, uiT0: 18, still: true});
  add(30.0, 30.45, '6a', L, u => ({pos: [.6, .35, Z_START + 2.1], look: [0, .12, Z_START - .2], fov: 34}));
  add(30.45, 34.5, '6b', L, u => { const h = worldPos(hero, [0, .9, 0]); const k = sm(u); return {pos: [lerp(1.0, .5, k), lerp(.95, 1.0, k), Math.max(h.z - lerp(4.6, 3.8, k), Z_META - 3.6)], look: [0, lerp(1.0, 1.15, k), h.z], fov: lerp(38, 42, k)}; });
  add(34.5, 37.5, '7', L, u => ({pos: [lerp(-.6, -.3, u), 1.5, Z_META + lerp(6.4, 5.3, u)], look: [-1.0, 1.75, Z_META], fov: lerp(34, 31, u)}));
  add(37.5, 42.01, '8', L, u => ({pos: [0, lerp(.95, 1.1, u), Z_META + lerp(4.4, 2.0, u)], look: [0, lerp(1.1, cfg.hook === 'flash' ? 3.0 : 1.5, sm(seg(u, .35, .8))), Z_META - 4.0], fov: lerp(40, 34, u)}));

  // ---- look
  const looks = {main: () => { S.setPreset(cfg.preset); if (cfg.look) cfg.look(ctx); ctx.rain(cfg.rain || 0); ctx.dust(cfg.dust || 0); }};

  // ---- post-animacion por tiempo
  const hp = new THREE.Vector3();
  function post(t) {
    const showN = t >= T_SHOE; heroOjotas.show(!showN); heroShoes.show(showN);
    if (t >= T_SHOE && t < T_SHOE + .5) heroShoes.setScale(1 + .9 * (1 - back(seg(t, T_SHOE, T_SHOE + .5)))); else heroShoes.setScale(1);
    heroShoes.groups.forEach(g => g.userData.glow && g.userData.glow.material.color.setHex(cfg.shoe.glow).multiplyScalar(.9 + .4 * Math.sin(t * 9)));
    let sh = 0; if (t < 3.2) sh = .012; else if (t < 14) sh = .018; else if (t < 18) sh = .01; else if (t < 30) sh = .004;
    const g = hero.group; if (sh) { g.rotation.z += Math.sin(t * 70) * sh; hero.bones.torso.rotateZ(Math.sin(t * 57) * sh * .8); }
    const su = Math.sin(Math.PI * seg(t, 12.0, 13.2)); if (su > 0) { hero.bones.head.rotateX(-.12 * su); hero.bones.torso.rotateX(-.06 * su); }
    if (t >= 29 && t < 30) { g.position.y += Math.abs(Math.sin((t - 29) * Math.PI * 2)) * .2; hero.bones.armL.rotateZ(-.9); hero.bones.armR.rotateZ(.9); }
    const tape = t < 33.9; race.userData.tape.visible = tape; race.userData.tapeL.visible = race.userData.tapeR.visible = !tape && t < 37.5;
    if (!tape) { const k = seg(t, 33.9, 34.5); race.userData.tapeL.position.set(-1.8 - k * 1.2, 1.0 - k * .7, Z_META); race.userData.tapeL.rotation.z = -k * .9; race.userData.tapeR.position.set(1.8 + k * 1.2, 1.0 - k * .7, Z_META); race.userData.tapeR.rotation.z = k * .9; }
    if (t >= 37.5) { myst.bones.torso.rotateZ(Math.sin(t * 2.2) * .03); if (cfg.hook === 'flash') myst.bones.head.rotateX(.55 * sm(seg(t, 38.6, 39.6))); }
    if (prop) { const k = seg(t, 37.6, 41.2);
      if (cfg.hook === 'ball') { prop.visible = t >= 37.5; prop.position.set(0, 1.15, lerp(Z_META - 12, Z_META + 2.6, sm(k))); prop.rotation.x = -k * 14; }
      if (cfg.hook === 'perfume') { prop.visible = t >= 37.5; prop.position.set(0, 2.55 + .08 * Math.sin(t * 3), Z_META - 3.9); prop.rotation.y = t * 2.4; } }
    glowPulse(myst, t);
  }
  function flash(t) { let f = 0; if (t >= 29.95 && t < 30.7) f = t < 30.12 ? seg(t, 29.95, 30.12) : 1 - sm(seg(t, 30.12, 30.7));
    if (t >= 14.0 && t < 14.14) f = Math.max(f, .35 * (1 - seg(t, 14.0, 14.14)));
    if (cfg.hook === 'flash') { if (t >= 39.0 && t < 39.12) f = Math.max(f, .5); if (t >= 39.4 && t < 39.8) f = Math.max(f, .25 * (1 - seg(t, 39.4, 39.8))); }
    if (cfg.hook === 'perfume' && t >= 39.6 && t < 39.9) f = Math.max(f, .35 * (1 - seg(t, 39.6, 39.9)));
    return f; }
  run(ctx, {SHOTS, looks, post, flash, cartel: [34.5, 37.5], fadeAt: 40.6, endAt: 41.0,
    shadowFor: sh => { S.setShadowCenter(0, sh.t0 >= 30 ? Z(-22) : Z(-14)); const c = S.sun.shadow.camera; c.left = -34; c.right = 34; c.top = 34; c.bottom = -34; c.updateProjectionMatrix(); }});
  await ready(30);
  await window.setT(+(ctx.Q.get('t') || 0)); window.DONE = 1;
  window.DBG = {hero, ninja, cast, myst, camera, S, THREE, ctx};
}
