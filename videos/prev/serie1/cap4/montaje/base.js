// base.js (Agente C) - arranque comun de los capitulos 4 y 5. NO modifica nada del piloto: importa escena.js y personajes.js tal cual.
// boot(THREE, cfg) -> ctx con escena, elenco, utilidades, efectos (lluvia, nieve, paraguas, mochila), UI de Radar generica, cartel y pantalla final.
import {buildScene} from '../../../piloto/escena/escena.js';
import {createCast} from '../../../piloto/personajes/personajes.js';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const L3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const sm = u => { u = clamp(u); return u * u * (3 - 2 * u); };
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const back = x => { x = clamp(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const fmt = n => '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const CSS = `
@font-face{font-family:'Archivo Black';src:url('../../../piloto/montaje/ArchivoBlack-Regular.ttf')}
html,body{margin:0;background:#000;overflow:hidden}
#wrap{position:relative;width:var(--W);height:var(--H);overflow:hidden;background:#000}
canvas{display:block}.layer{position:absolute;inset:0;pointer-events:none}
#ui{opacity:0;background:rgba(8,14,26,.62);backdrop-filter:blur(9px)}
#uiBox{position:absolute;left:50%;top:2.2%;width:70%;aspect-ratio:9/16;transform:translateX(-50%);border-radius:5.2%;overflow:hidden;background:#000;box-shadow:0 0 0 .9vw #0d1117,0 0 0 1.1vw #3a4252,0 2vw 6vw rgba(0,0,0,.6)}
#ru{position:absolute;left:0;top:0;width:390px;height:693.4px;transform-origin:0 0;overflow:hidden;font-family:system-ui,"Segoe UI",Roboto,"Inter",sans-serif;color:#1b1b1b;background:linear-gradient(180deg,#dcfce7 0,#f2fbf4 260px,#fbfdfb 100%)}
#ru .reloj{background:linear-gradient(90deg,#15803d,#22c55e);color:#fff;font-size:13.5px;text-align:center;padding:8px 12px}
#ru h1{margin:0;padding:14px 14px 2px;font-size:30px;font-weight:850;letter-spacing:-.5px;color:#15803d}
#ru .meta{padding:0 14px;font-size:13px;color:#444}
#ru .inp{margin:10px 14px;border:1px solid #cfe9d6;border-radius:10px;background:#fff;padding:10px 12px;font-size:15px;color:#111;height:20px}
#ru .cur{display:inline-block;width:2px;height:16px;background:#15803d;vertical-align:-3px;margin-left:1px}
#ru #lst{position:absolute;left:0;right:0;top:150px;padding:6px 12px;display:flex;flex-direction:column;gap:10px}
#ru .card{background:#fff;border:1px solid #d9f0df;border-radius:16px;overflow:hidden;display:flex;min-height:112px;flex:none;box-shadow:0 2px 8px rgba(21,128,61,.07)}
#ru .img{width:104px;flex:none;background:#fff;display:flex;align-items:center;justify-content:center;position:relative}
#ru .img img,#ru .img svg{max-width:88%;max-height:88%;object-fit:contain}
#ru .off{position:absolute;top:6px;left:6px;background:linear-gradient(135deg,#15803d,#22c55e);color:#fff;font-weight:700;font-size:12px;padding:2px 7px;border-radius:10px;z-index:2}
#ru .body{padding:8px 10px;display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
#ru .marca{font-size:11px;text-transform:uppercase;letter-spacing:.6px;color:#777}
#ru .nombre{font-size:13.5px;font-weight:600;line-height:1.3}
#ru .precio{font-size:18px;font-weight:750;color:#111}
#ru .lista{color:#777;text-decoration:line-through;font-size:12.5px;margin-left:6px;font-weight:400}
#ru .tienda{font-size:12px;color:#777}
#ru .ahorro{font-size:12.5px;color:#15803d;font-weight:700}
#ru .btn{align-self:flex-start;background:linear-gradient(90deg,#1d4ed8,#3b82f6);color:#fff;padding:5px 12px;border-radius:10px;font-weight:600;font-size:13px}
#ru .ghost .img{background:#f3f5f3}#ru .g{background:#e8ece8;border-radius:6px}#ru .ghost .body{gap:8px;padding:14px 12px}
#flash{background:#fff;opacity:0}#fade{background:#000;opacity:0}
#cartel{position:absolute;left:50%;top:4%;width:54%;transform:translateX(-50%);perspective:1400px;opacity:0}
#cartelIn{background:linear-gradient(160deg,#fff,#eaffef);border:.9vw solid #15803d;border-radius:5vw;padding:4.2vw 4.6vw 4vw;text-align:center;font-family:'Archivo Black','Inter',sans-serif;color:#0f3d22;box-shadow:0 3vw 7vw rgba(0,0,0,.45)}
#cartelIn .lg{display:flex;align-items:center;justify-content:center;gap:2vw;font-size:5.6vw}
#cartelIn .t1{font-size:6.6vw;line-height:1.05;margin-top:2.2vw;color:#111}
#cartelIn .t2{font-family:'Inter',sans-serif;font-weight:700;font-size:3.4vw;color:#4b5563;margin-top:2vw}
#cartelIn .t3{font-size:4.4vw;margin-top:2.4vw;background:linear-gradient(90deg,#15803d,#22c55e);color:#fff;border-radius:99px;padding:1.6vw 3vw;display:inline-block}
#endc{background:#000;opacity:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:'Archivo Black','Inter',sans-serif;color:#fff;text-align:center}
#endc .a{font-size:15vw;letter-spacing:.4vw;line-height:1}#endc .n{font-size:30vw;line-height:1;color:#ffe600;text-shadow:0 0 5vw rgba(255,230,0,.55)}
#endc .y{font-size:12.5vw;line-height:1.02;color:#ffe600;text-shadow:0 0 5vw rgba(255,230,0,.55)}#endc .b{font-size:11vw;line-height:1.1;margin-top:1vw}
#dbg{position:absolute;left:4px;top:4px;color:#0f0;font:14px monospace;z-index:9;display:none}`;

const SVG = {
  campera: c => `<svg viewBox="0 0 100 100"><path d="M30 18 L42 12 L58 12 L70 18 L92 40 L82 64 L72 56 L72 90 L28 90 L28 56 L18 64 L8 40 Z" fill="${c[0]}"/><path d="M42 12 L50 30 L58 12" fill="${c[1]}"/><rect x="48.5" y="30" width="3" height="60" fill="${c[1]}"/><rect x="28" y="52" width="44" height="5" fill="${c[1]}"/></svg>`,
  mochila: c => `<svg viewBox="0 0 100 100"><path d="M32 22 Q50 2 68 22" fill="none" stroke="${c[1]}" stroke-width="5"/><rect x="22" y="20" width="56" height="72" rx="16" fill="${c[0]}"/><rect x="32" y="52" width="36" height="26" rx="6" fill="${c[1]}" opacity=".9"/><rect x="34" y="30" width="32" height="6" rx="3" fill="${c[1]}"/></svg>`,
};

async function imgOk(src) { return new Promise(r => { const i = new Image(); i.onload = () => r(true); i.onerror = () => r(false); i.src = src; }); }

export async function boot(THREE, cfg) {
  const Q = new URLSearchParams(location.search);
  const W = +(Q.get('w') || 720), H = +(Q.get('h') || 1280);
  const SHADOW = +(Q.get('sr') || 2048);
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  document.documentElement.style.setProperty('--W', W + 'px'); document.documentElement.style.setProperty('--H', H + 'px');
  document.body.innerHTML = `<div id="wrap"><div class="layer" id="cv"></div>
  <div class="layer" id="ui"><div id="uiBox"><div id="ru"></div></div></div>
  <div id="cartel"><div id="cartelIn"><div class="lg"><svg width="9vw" height="9vw" viewBox="0 0 24 24" fill="none" stroke="#15803d" stroke-width="1.8"><circle cx="12" cy="12" r="10" opacity=".4"/><circle cx="12" cy="12" r="5.5" opacity=".6"/><path d="M12 12 L19 6" stroke-width="2.2"/><circle cx="12" cy="12" r="1.6" fill="#15803d"/></svg>RADAR</div>
  <div class="t1">VERIFICÁ EL PRECIO EN LA WEB</div><div class="t2">Precio del 26/12 · puede cambiar</div><div class="t3">LINK EN LA BIO &#8593;</div></div></div>
  <div class="layer" id="flash"></div><div class="layer" id="fade"></div>
  <div class="layer" id="endc">${cfg.endCard.map(([c, t]) => `<div class="${c}">${t}</div>`).join('')}</div><div id="dbg"></div></div>`;
  const $ = id => document.getElementById(id);

  window.DURATION = cfg.duration;
  const renderer = new THREE.WebGLRenderer({antialias: true}); renderer.setSize(W, H); renderer.setPixelRatio(1);
  $('cv').appendChild(renderer.domElement);
  const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(32, W / H, .1, 600); scene.add(camera);
  const S = await buildScene(THREE, scene, {renderer, camera, kenney: '../../../k/', width: W, height: H, preset: cfg.preset || 'dia', shadowRes: SHADOW});
  const cast = await createCast(THREE, scene, {height: 1.7});
  const grade = S.composer.passes[2], bloomP = S.composer.passes[1];
  const skyMesh = (() => { let m = null; scene.traverse(o => { if (o.material && o.material.uniforms && o.material.uniforms.a && o.material.side === THREE.BackSide) m = o; }); return m; })();

  const tp = (ch, t, pos, yaw) => { ch.moveTo(pos, .001, {at: t, clip: false, face: false, after: false}); if (yaw != null) ch.face(yaw, {at: t, dur: .001}); };
  const spot = (Sx, Sz, az, d, h, lookDy, fov, sr = .3) => { const r = [Math.cos(az), -Math.sin(az)];
    return {pos: [Sx + Math.sin(az) * d + r[0] * sr * .8, h, Sz + Math.cos(az) * d + r[1] * sr * .8], look: [Sx + r[0] * sr, lookDy, Sz + r[1] * sr], fov}; };

  // ---------- sprites base
  const sprTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const seeds = n => { let s = 4242; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) a[i] = r(); return a; };

  // ---------- lluvia (lineas, deterministica)
  const NR = 900, rseed = seeds(NR), rpos = new Float32Array(NR * 6);
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  const rainMat = new THREE.LineBasicMaterial({color: 0xbcd2ff, transparent: true, opacity: .38, depthWrite: false, fog: false});
  const rain = new THREE.LineSegments(rg, rainMat); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  let rainAmt = 0;
  function updateRain(t) {
    rain.visible = rainAmt > .01; if (!rain.visible) return;
    const f = new THREE.Vector3(); camera.getWorldDirection(f); const BX = 12, BY = 9, BZ = 12;
    for (let i = 0; i < NR; i++) {
      const a = rseed[i * 3], b = rseed[i * 3 + 1], c = rseed[i * 3 + 2];
      const y = ((b * BY * 7 - t * 14) % BY + BY) % BY, x = a * BX, z = c * BZ;
      const px = camera.position.x + f.x * 4.5 + (x - BX / 2), pz = camera.position.z + f.z * 4.5 + (z - BZ / 2), py = camera.position.y - 3 + y;
      rpos.set([px, py, pz, px + .05, py + .55, pz + .02], i * 6);
    }
    rg.attributes.position.needsUpdate = true; rg.setDrawRange(0, Math.floor(NR * 2 * rainAmt));
  }
  // ---------- nieve / polvillo dorado (puntos)
  const NF = 500, fseed = seeds(NF), fpos = new Float32Array(NF * 3);
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const dustMat = new THREE.PointsMaterial({map: sprTex, size: .06, sizeAttenuation: true, transparent: true, depthWrite: false, opacity: .7, fog: false, color: 0xffe2b0});
  const dust = new THREE.Points(fg, dustMat); dust.frustumCulled = false; scene.add(dust); let dustAmt = 0;
  function updateDust(t) {
    dust.visible = dustAmt > .01; if (!dust.visible) return;
    const f = new THREE.Vector3(); camera.getWorldDirection(f); const BX = 10, BY = 5, BZ = 10;
    for (let i = 0; i < NF; i++) { const a = fseed[i * 3], b = fseed[i * 3 + 1], c = fseed[i * 3 + 2];
      const y = ((b * BY + t * .08 * (1 + a)) % BY + BY) % BY, x = a * BX + Math.sin(t * .5 + c * 30) * .3, z = c * BZ + Math.cos(t * .4 + a * 30) * .3;
      fpos.set([camera.position.x + f.x * 4 + (x - BX / 2), camera.position.y - 1.5 + y, camera.position.z + f.z * 4 + (z - BZ / 2)], i * 3); }
    fg.attributes.position.needsUpdate = true; fg.setDrawRange(0, Math.floor(NF * dustAmt));
  }

  // ---------- accesorios
  const stdM = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .7, ...o});
  function makeUmbrella(ch, color, o = {}) {
    const g = new THREE.Group(); const h = o.h ?? 1.95;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .9, 8), stdM(0x222222)); pole.position.y = h - .45;
    const can = new THREE.Mesh(new THREE.ConeGeometry(.7, .3, 12, 1, true), stdM(color, {side: THREE.DoubleSide, roughness: .5})); can.position.y = h + .02;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 8), stdM(0x222222)); tip.position.y = h + .18;
    g.add(pole, can, tip); g.position.set(o.x ?? .18, 0, 0); g.rotation.z = o.tilt ?? -.12; g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    ch.group.add(g); return g;
  }
  function makeBackpack(ch, color, o = {}) {   // sobre el torso (hueso) - ver notas en cap5
    const g = new THREE.Group(); const T = ch.bones.torso;
    const body = new THREE.Mesh(new THREE.BoxGeometry(.62, .78, .3), stdM(color, {roughness: .55}));
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(.44, .3, .12), stdM(o.pocket ?? new THREE.Color(color).multiplyScalar(.55))); pocket.position.set(0, -.12, -.2);
    const strapMat = stdM(o.strap ?? 0x1b1b1b); [-.17, .17].forEach(x => { const s = new THREE.Mesh(new THREE.BoxGeometry(.07, .5, .03), strapMat); s.position.set(x, .02, .13); g.add(s); });
    g.add(body, pocket); g.position.set(0, o.y ?? .9, o.z ?? -.3); g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    T.add(g); return g;
  }

  // ---------- UI de Radar generica (producto real; foto local si existe)
  const P = cfg.producto; const ruScale = (.7 * W) / 390; $('ru').style.transform = `scale(${ruScale})`;
  const fotoOK = P.fotoLocal ? await imgOk(P.fotoLocal) : false;
  const imgHTML = fotoOK ? `<img src="${P.fotoLocal}">` : SVG[P.icono](P.colores);
  const ghost = `<article class="card ghost"><div class="img"></div><div class="body"><div class="g" style="height:10px;width:40%"></div><div class="g" style="height:12px;width:90%"></div><div class="g" style="height:16px;width:50%"></div></div></article>`;
  $('ru').innerHTML = `<div class="reloj">Precios actualizados el <b>26/12</b></div><h1>Radar de Ofertas</h1><div class="meta">Compará precios en tiendas argentinas</div>
  <div class="inp"><span id="q"></span><span class="cur"></span></div>
  <div id="lst">${ghost}<article class="card" id="rc"><div class="img"><span class="off" id="roff">-${P.pct}%</span>${imgHTML}</div><div class="body"><div class="marca">${P.marca}</div><div class="nombre">${P.nombre}</div><div class="precio"><span id="rp">${fmt(P.antes)}</span><span class="lista" id="rl">${fmt(P.antes)}</span></div><div class="tienda">en ${P.tienda}</div><div class="ahorro" id="rah" style="opacity:0">Ahorrás ${fmt(P.antes - P.ahora)}</div><div class="btn" id="rb" style="opacity:0">Ver en la tienda ↗</div></div></article>${ghost}${ghost}</div>`;
  function radarUI(rt) {   // rt = segundos desde que aparece la pantalla (0..~9)
    const n = Math.floor(P.busqueda.length * sm(seg(rt, .5, 2.0))); $('q').textContent = P.busqueda.slice(0, n);
    const lst = $('lst'); lst.style.opacity = sm(seg(rt, 1.8, 2.4));
    const card = $('rc'); const z = sm(seg(rt, 2.8, 3.8)) * (1 - sm(seg(rt, 9.0, 10.0)) * .85);
    lst.style.transformOrigin = '50% 30%'; lst.style.transform = `translateY(${-z * 24}px) scale(${1 + .1 * z})`;
    const k = sm(seg(rt, 5.5, 7.0)); const cur = lerp(P.antes, P.ahora, k);
    $('rp').textContent = fmt(cur); $('rl').style.opacity = 1 - .0; $('roff').style.transform = `scale(${1 + .5 * Math.sin(Math.PI * seg(rt, 6.8, 7.4))})`;
    $('rp').style.color = k > .99 ? '#15803d' : '#111';
    $('rah').style.opacity = sm(seg(rt, 7.1, 7.6)); $('rb').style.opacity = sm(seg(rt, 7.6, 8.0)); $('rb').style.transform = `scale(${1 + .06 * Math.sin(rt * 7) * seg(rt, 8, 8.1)})`;
    card.style.boxShadow = k > .99 ? '0 0 0 2px #22c55e, 0 6px 18px rgba(21,128,61,.35)' : '';
  }

  const dom = {flash: $('flash'), fade: $('fade'), ui: $('ui'), uiBox: $('uiBox'), cartel: $('cartel'), cartelIn: $('cartelIn'), endc: $('endc'), $};
  return {THREE, Q, W, H, renderer, scene, camera, S, cast, grade, bloomP, skyMesh, tp, spot, dom, $, radarUI, makeUmbrella, makeBackpack, sprTex,
    rain: v => { rainAmt = v; }, dust: v => { dustAmt = v; }, updateRain, updateDust, rainMat, dustMat, stdM, imgHTML, cfg};
}

// bucle comun: define window.setT / DONE. spec = {SHOTS, looks:{nombre:fn}, post(t), shadowFor(sh), extra(t), uiShot(sh,t)->rt|null, flash(t), cartel:[t0,t1], endAt, fadeAt, endIn(k,t)}
export function run(ctx, spec) {
  const {camera, S, dom, W, H, Q, THREE} = ctx; const SHIFT = .095;
  let curLook = null;
  const setLook = n => { if (curLook !== n) { spec.looks[n](); curLook = n; } };
  const shotAt = t => { for (const s of spec.SHOTS) if (t >= s.t0 && t < s.t1) return s; return spec.SHOTS[spec.SHOTS.length - 1]; };
  window.setT = async function (t) {
    t = clamp(t, 0, ctx.cfg.duration); const sh = shotAt(t); setLook(sh.look);
    ctx.cast.update(t); spec.post && spec.post(t, sh);
    const u = (t - sh.t0) / (sh.t1 - sh.t0); const c = sh.fn(clamp(u));
    const sw = sh.still ? 0 : 1;
    camera.position.set(c.pos[0] + Math.sin(t * 1.3) * .012 * sw, c.pos[1] + Math.sin(t * 1.9 + 1) * .01 * sw, c.pos[2]);
    camera.lookAt(...c.look); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.setViewOffset(W, H, 0, Math.round(SHIFT * H), W, H);
    spec.shadowFor && spec.shadowFor(sh); S.update(t); ctx.updateRain(t); ctx.updateDust(t); spec.extra && spec.extra(t, sh);
    // overlays
    const fl = spec.flash ? spec.flash(t) : 0; dom.flash.style.opacity = fl;
    if (sh.ui) { const pop = sm(seg(t, sh.t0, sh.t0 + .18)); dom.ui.style.opacity = pop; dom.uiBox.style.transform = `translateX(-50%) scale(${.94 + .06 * pop})`; ctx.radarUI(t - (sh.uiT0 ?? sh.t0)); } else dom.ui.style.opacity = 0;
    const [c0, c1] = spec.cartel; if (t >= c0 && t < c1) { const k = sm(seg(t, c0 + .1, c0 + .5)); dom.cartel.style.opacity = k * (1 - seg(t, c1 - .2, c1));
      dom.cartel.style.transform = `translateX(-50%) translateY(${(1 - k) * -8 + Math.sin(t * 2.6) * 1.1}vw) scale(${.7 + .3 * k})`;
      dom.cartelIn.style.transform = `rotateY(${Math.sin(t * 1.7) * 9}deg) rotateX(${Math.sin(t * 1.3) * 3}deg)`; } else dom.cartel.style.opacity = 0;
    const D = ctx.cfg.duration; dom.fade.style.opacity = t >= spec.fadeAt ? sm(seg(t, spec.fadeAt, spec.endAt)) : 0;
    if (t >= spec.endAt) { const k = seg(t, spec.endAt, spec.endAt + .18); dom.endc.style.opacity = 1; const e = dom.endc.children; const s = 1 + .35 * (1 - back(k));
      e[0].style.transform = `scale(${s})`; e[1].style.transform = `scale(${1 + (e[1].className === 'n' ? .8 : .35) * (1 - back(k))})`; if (e[2]) e[2].style.opacity = seg(t, spec.endAt + .25, spec.endAt + .45); } else dom.endc.style.opacity = 0;
    S.composer.render();
    if (Q.get('dbg')) { const d = ctx.$('dbg'); d.style.display = 'block'; d.textContent = `t=${t.toFixed(2)} shot=${sh.id}`; }
    return sh.id;
  };
}
export async function ready(tWarm = 12) { await window.setT(0); await window.setT(tWarm); }
