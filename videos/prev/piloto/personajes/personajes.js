// personajes.js - Elenco 3D del piloto (Kenney Blocky Characters, CC0)
// Uso:  const cast = await createCast(THREE, scene, {height:1.7});  ...  cast.update(t)
// Ver README al final del archivo (bloque de comentarios) para la API y los clips.

const MODEL_BASE = new URL('../../k/blocky-characters/Models/GLB format/', import.meta.url).href;
const NATIVE_H = 2.7;           // altura nativa del modelo (unidades del glb)
const CLIPS = ['static','idle','walk','sprint','sit','drive','die','pick-up','emote-yes','emote-no',
  'holding-right','holding-left','holding-both','holding-right-shoot','holding-left-shoot','holding-both-shoot',
  'attack-melee-right','attack-melee-left','attack-kick-right','attack-kick-left','interact-right','interact-left',
  'wheelchair-sit','wheelchair-move-forward','wheelchair-move-back','wheelchair-move-left','wheelchair-move-right'];

// ---------- pistas (tracks) numericas con claves ----------
class Track {
  constructor(init){ this.init = Array.isArray(init) ? init.slice() : [init]; this.keys = []; }
  set(t, v, dur = 0, ease = 'smooth'){
    v = Array.isArray(v) ? v.slice() : [v];
    this.keys.push({t, dur, v, ease}); this.keys.sort((a,b)=>a.t-b.t); return this;
  }
  last(){ return this.keys.length ? this.keys[this.keys.length-1].v : this.init; }
  at(t){
    let v = this.init;
    for (const k of this.keys){
      if (t < k.t) break;
      if (k.dur <= 0 || t >= k.t + k.dur){ v = k.v; continue; }
      let s = (t - k.t) / k.dur;
      if (k.ease === 'smooth') s = s*s*(3-2*s); else if (k.ease === 'out') s = 1-(1-s)*(1-s);
      return v.map((a,i)=>a + (k.v[i]-a)*s);
    }
    return v;
  }
}
const wrapPi = a => { while (a > Math.PI) a -= 2*Math.PI; while (a < -Math.PI) a += 2*Math.PI; return a; };

const MOODS = {           // lean = inclinacion del torso (+ adelante), head = cabeza (+ hacia abajo), sag = hombros caidos (rot z brazos)
  neutral:{lean:0,   head:0,    sag:0},
  sad:    {lean:.14, head:.38,  sag:.10},
  smug:   {lean:-.08,head:-.16, sag:-.03},
  proud:  {lean:-.05,head:-.10, sag:-.02},
  happy:  {lean:-.03,head:-.06, sag:0},
  scared: {lean:.05, head:.12,  sag:.05},
};

export async function createCast(THREE, scene, opts = {}){
  const H = opts.height ?? 1.7;
  const base = opts.modelBase ?? MODEL_BASE;
  let GLTFLoader = opts.GLTFLoader;
  if (!GLTFLoader) GLTFLoader = (await import('three/addons/loaders/GLTFLoader.js')).GLTFLoader;
  const loader = new GLTFLoader();
  const gltfCache = {};
  const loadGLB = l => gltfCache[l] ??= loader.loadAsync(base + 'character-' + l + '.glb');

  // ---------- helpers de geometria ----------
  const matCache = {};
  const stdMat = (c, o = {}) => { const k = c + JSON.stringify(o); return matCache[k] ??= new THREE.MeshStandardMaterial({color:c, roughness:.85, metalness:0, ...o}); };
  function box(parent, w, h, d, color, x, y, z, o = {}){
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), o.mat || stdMat(color));
    m.position.set(x,y,z); if (o.rx) m.rotation.x = o.rx; if (o.ry) m.rotation.y = o.ry; if (o.rz) m.rotation.z = o.rz;
    m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
  }
  function cyl(parent, rt, rb, h, color, x, y, z, o = {}){
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, o.seg || 20), o.mat || stdMat(color));
    m.position.set(x,y,z); if (o.rx) m.rotation.x = o.rx; if (o.rz) m.rotation.z = o.rz;
    m.castShadow = true; parent.add(m); return m;
  }
  function sph(parent, r, color, x, y, z, o = {}){
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14, 0, Math.PI*2, 0, o.theta ?? Math.PI), stdMat(color));
    m.position.set(x,y,z); if (o.sy) m.scale.y = o.sy; if (o.sx) m.scale.x = o.sx; if (o.sz) m.scale.z = o.sz;
    m.castShadow = true; parent.add(m); return m;
  }

  // ---------- gradacion (saturacion/brillo) por personaje ----------
  function gradeMaterial(mat){
    const u = {sat:{value:1}, bri:{value:1}};
    mat.onBeforeCompile = sh => {
      sh.uniforms.uSat = u.sat; sh.uniforms.uBri = u.bri;
      sh.fragmentShader = sh.fragmentShader
        .replace('void main() {', 'uniform float uSat;uniform float uBri;\nvoid main() {')
        .replace('#include <map_fragment>', '#include <map_fragment>\n float lm=dot(diffuseColor.rgb,vec3(.299,.587,.114)); diffuseColor.rgb=mix(vec3(lm),diffuseColor.rgb,uSat)*uBri;');
    };
    mat.customProgramCacheKey = () => 'cast-grade';
    return u;
  }

  // ---------- jacket ----------
  const JACKETS = {
    navy:   {body:0x14264a, sleeve:0x14264a, trim:0xf2f2f2, stripe:0xf2f2f2, zip:0xdadada, pocket:0x0d1a33},
    rojo:   {body:0xc0272d, sleeve:0xf1f1f1, trim:0x1b1b1b, stripe:0x1b1b1b, zip:0xe8e8e8, pocket:0x8e1a1f},
    celeste:{body:0x74b9ea, sleeve:0xf4f4f4, trim:0x1c3f6e, stripe:0x1c3f6e, zip:0xffffff, pocket:0x4e93c8},
    amarillo:{body:0xf2c200, sleeve:0x1f3f9a, trim:0x1f3f9a, stripe:0xf2c200, zip:0xffffff, pocket:0xc09c00},
    verde:  {body:0x1d7a3e, sleeve:0xf1f1f1, trim:0xf1f1f1, stripe:0x1d7a3e, zip:0xe8e8e8, pocket:0x14592c},
    negronaranja:{body:0x161616, sleeve:0xf0701a, trim:0xf0701a, stripe:0x161616, zip:0xdddddd, pocket:0x000000},
    violeta:{body:0x5c2d91, sleeve:0xeeeeee, trim:0xf4c542, stripe:0xf4c542, zip:0xffffff, pocket:0x40206a},
    granate:{body:0x6e1230, sleeve:0x6e1230, trim:0xf0d48a, stripe:0xf0d48a, zip:0xf0d48a, pocket:0x4a0c20},
  };

  function buildJacket(c, spec){
    const T = c.bones.torso, AL = c.bones.armL, AR = c.bones.armR;
    const s = spec;
    const root = {parts:[], mats:[]};
    const m = col => { const mm = new THREE.MeshStandardMaterial({color:col, roughness:.8, metalness:0, emissive:0xffffff, emissiveIntensity:0}); root.mats.push(mm); return mm; };
    // cuerpo (pivote en el centro del torso)
    const body = new THREE.Group(); body.position.set(0,.75,0); T.add(body);
    const B = (w,h,d,col,x,y,z,o={}) => box(body,w,h,d,0,x,y-.75,z,{mat:m(col),...o});
    B(.87,.92,.66,s.body, 0,.75,0);
    B(.89,.13,.68,s.trim, 0,.355,0);                 // elastico cintura
    B(.89,.09,.68,s.trim, 0,1.165,0);                // cuello/hombros
    B(.89,.025,.68,s.stripe, 0,.43,0);               // linea
    B(.035,.80,.02,s.zip, 0,.73,.335);               // cierre
    B(.2,.06,.02,s.pocket, -.24,.55,.335); B(.2,.06,.02,s.pocket, .24,.55,.335);  // bolsillos
    B(.2,.04,.02,s.trim, .24,1.0,.335);              // detalle pecho
    // espalda: franja
    B(.6,.05,.02,s.trim, 0,1.0,-.335);
    root.body = body;
    // mangas (pivote arriba, escala en y)
    const mk = (arm, sx) => {
      const g = new THREE.Group(); g.position.set(sx*.2,.12,0); arm.add(g);
      const S = (w,h,d,col,y) => box(g,w,h,d,0,0,y,0,{mat:m(col)});
      S(.47,.86,.47,s.sleeve,-.43);
      S(.485,.1,.485,s.trim,-.69);                 // puño
      S(.485,.035,.485,s.stripe,-.20); S(.485,.035,.485,s.stripe,-.30);   // rayas
      return g;
    };
    root.sleeves = [mk(AL,1), mk(AR,-1)];
    // prop: campera doblada (para el momento de ponersela)
    const prop = new THREE.Group(); prop.position.set(0,.58,.62); T.add(prop);
    box(prop,.5,.34,.16,0,0,0,0,{mat:stdMat(s.body)});
    box(prop,.5,.05,.17,0,0,.06,0,{mat:stdMat(s.trim)});
    box(prop,.5,.05,.17,0,0,-.08,0,{mat:stdMat(s.stripe)});
    root.prop = prop;
    return root;
  }
  const easeOutBack = x => { const c1 = 1.70158, c3 = c1+1; return 1 + c3*Math.pow(x-1,3) + c1*Math.pow(x-1,2); };
  const clamp01 = x => Math.max(0, Math.min(1, x));

  // estado de campera en tiempo t: ev = {at, dur, propFrom, mode}
  function applyJacket(c, t){
    const j = c.jacket; if (!j) return;
    let p = 1, propVis = 0, jacketVis = 1;
    const ev = c.jacketEv;
    if (ev){
      p = (t - ev.at) / ev.dur;
      if (p < 0){ jacketVis = 0; propVis = t >= ev.propFrom ? 1 : 0; }
      else if (p < 1){ jacketVis = 1; propVis = p < .3 ? 1 - clamp01((p-.1)/.2) : 0; }
    }
    const q = ev ? easeOutBack(clamp01((p - .12) / .35)) : 1;
    const qs = ev ? clamp01((p - .2) / .35) : 1;
    j.body.visible = jacketVis && (!ev || p >= .12);
    j.body.scale.set(.6 + .4*q, .5 + .5*q, .6 + .4*q);
    j.sleeves.forEach(s => { s.visible = j.body.visible; const k = ev ? easeOutBack(qs) : 1; s.scale.set(.7+.3*k, Math.max(.02,k), .7+.3*k); });
    j.prop.visible = !!propVis;
    if (propVis){ const a = ev && p >= 0 ? clamp01(p/.3) : 0; j.prop.scale.setScalar(1 - .6*a); j.prop.position.set(0,.58 + .35*a,.62 - .1*a); j.prop.rotation.x = -.5*a; }
    const flash = ev && p > .15 && p < .7 ? Math.max(0, 1 - (p - .15)/.4) : 0;
    j.mats.forEach(mm => mm.emissiveIntensity = flash * .45);
  }

  // ---------- construccion de un personaje ----------
  const ctxAll = [];
  async function makeChar(name, letter, o = {}){
    const g = await loadGLB(letter);
    const model = g.scene.clone(true);
    const bones = {};
    model.traverse(n => { if (n.name === 'torso') bones.torso = n; else if (n.name === 'head') bones.head = n; else if (n.name === 'arm-left') bones.armL = n; else if (n.name === 'arm-right') bones.armR = n; else if (n.name === 'leg-left') bones.legL = n; else if (n.name === 'leg-right') bones.legR = n; else if (n.name === 'root') bones.root = n; });
    const grade = [];
    model.traverse(n => { if (n.isMesh){ n.material = n.material.clone(); n.material.metalness = 0; n.material.roughness = Math.max(.7, n.material.roughness ?? 1); grade.push(gradeMaterial(n.material)); n.castShadow = n.receiveShadow = true; } });
    const group = new THREE.Group(); group.name = name; group.add(model);
    const h = (o.height ?? 1) * H; group.scale.setScalar(h / NATIVE_H);
    scene.add(group);
    const headAnchor = new THREE.Group(); headAnchor.scale.setScalar(10); bones.head.add(headAnchor);   // la cabeza tiene escala 0.1
    const bind = [];
    model.traverse(n => bind.push({n, p:n.position.clone(), q:n.quaternion.clone(), s:n.scale.clone()}));

    const c = {
      name, letter, group, model, bones, headAnchor, clips:g.animations, mixer:new THREE.AnimationMixer(model), actions:{}, grade, props:{},
      poses:[], cursor:0, jacket:null, jacketEv:null,
      tPos:new Track([0,0,0]), tYaw:new Track(0), tMood:{lean:new Track(0), head:new Track(0), sag:new Track(0)},
      tSat:new Track(1), tBri:new Track(1), tPoseExtra:null, tHeadYaw:new Track(0),
      expr:[], exprState:null, scaleH:h/NATIVE_H, speedK:1,
    };
    c.model.rotation.y = 0;
    c.action = clip => c.actions[clip] ??= (() => { const cl = THREE.AnimationClip.findByName(c.clips, clip); if (!cl) throw new Error('clip inexistente: ' + clip); const a = c.mixer.clipAction(cl); a.play(); a.enabled = false; return a; })();
    c.bind = bind;
    // medir velocidad natural de caminata (unidades de mundo / s)
    c.refSpeed = (clip) => measureSpeed(c, clip);
    const api = buildAPI(c);
    return api;
  }

  const speedCache = {};
  function measureSpeed(c, clip){
    const key = clip; if (speedCache[key]) return speedCache[key] * c.scaleH;
    const cl = THREE.AnimationClip.findByName(c.clips, clip);
    const tr = cl.tracks.find(t => t.name.startsWith('leg-left') && t.name.endsWith('quaternion'));
    let amp = .6;
    if (tr){
      const q = new THREE.Quaternion(), e = new THREE.Euler(); let mx = 0;
      for (let i = 0; i < tr.times.length; i++){ q.fromArray(tr.values, i*4); e.setFromQuaternion(q); mx = Math.max(mx, Math.abs(e.x)); }
      amp = mx || amp;
    }
    const v = (4 * 1.0 * Math.sin(Math.min(amp, 1.2))) / cl.duration * .8;   // unidades nativas/s (0.8: el pie no es totalmente rigido)
    speedCache[key] = v; return v * c.scaleH;
  }

  function buildAPI(c){
    const ch = {
      name:c.name, group:c.group, model:c.model, bones:c.bones, headAnchor:c.headAnchor, props:c.props, _c:c,
      get cursor(){ return c.cursor; },
      at(t){ c.cursor = t; return ch; },
      placeAt(pos, yaw){ const p = vec(pos); c.tPos.init = [p[0],p[1],p[2]]; c.tPos.keys.length = 0; if (yaw != null){ c.tYaw.init=[yaw]; c.tYaw.keys.length=0; } return ch; },
      get position(){ return c.group.position; },
      setPose(clip, o = {}){
        const t = o.at ?? c.cursor;
        c.poses.push({t, clip, loop:o.loop ?? true, ts:o.timeScale ?? 1, off:o.offset ?? 0, fade:o.fade ?? 0});
        c.poses.sort((a,b)=>a.t-b.t); c.action(clip); return ch;
      },
      crossFade(clip, dur = .25, o = {}){ return ch.setPose(clip, {...o, fade:dur}); },
      emoteSequence(list, o = {}){
        let t = o.at ?? c.cursor;
        for (const it of list){
          const e = typeof it === 'string' ? {clip:it} : it;
          const dur = e.dur ?? (THREE.AnimationClip.findByName(c.clips, e.clip).duration / (e.timeScale ?? 1));
          ch.setPose(e.clip, {at:t, loop:e.loop ?? false, timeScale:e.timeScale ?? 1, offset:e.offset ?? 0, fade:e.fade ?? .2});
          t += dur;
        }
        if (o.after !== false && o.after !== undefined) ch.setPose(o.after, {at:t, fade:.25});
        return t;
      },
      moveTo(pos, dur, o = {}){
        const t0 = o.at ?? c.cursor, to = vec(pos, c.tPos.last());
        const from = c.tPos.at(t0), dx = to[0]-from[0], dz = to[2]-from[2], d = Math.hypot(dx,dz);
        if (d > 1e-4 && o.face !== false) turn(c, t0, Math.atan2(dx, dz), o.turn ?? .2);
        c.tPos.set(t0, to, dur, o.ease ?? 'lin');
        if (o.clip !== false && d > 1e-4){
          const speed = d / dur, run = speed > measureSpeed(c,'walk') * 2.2;
          const clip = o.clip ?? (run ? 'sprint' : 'walk');
          ch.setPose(clip, {at:t0, timeScale:speed / measureSpeed(c, clip) * (o.stride ?? 1), fade:.2});
          if (o.after !== false) ch.setPose(o.after ?? 'idle', {at:t0+dur, fade:.25, timeScale:o.afterScale ?? 1});
        }
        return t0 + dur;
      },
      walkAlong(path, speed, o = {}){
        let t = o.at ?? c.cursor; let prev = c.tPos.at(t); const pts = path.map(p => vec(p, prev));
        const clip = o.clip ?? (speed > measureSpeed(c,'walk') * 2.2 ? 'sprint' : 'walk');
        ch.setPose(clip, {at:t, timeScale:speed / measureSpeed(c, clip) * (o.stride ?? 1), fade:.2});
        for (const p of pts){
          const dx = p[0]-prev[0], dz = p[2]-prev[2], d = Math.hypot(dx,dz); if (d < 1e-5) continue;
          turn(c, t, Math.atan2(dx,dz), .15);
          c.tPos.set(t, p, d/speed, 'lin'); t += d/speed; prev = p;
        }
        if (o.after !== false) ch.setPose(o.after ?? 'idle', {at:t, fade:.25});
        return t;
      },
      lookAt(target, o = {}){
        const t = o.at ?? c.cursor, p = c.tPos.at(t), v = vec(target, p);
        turn(c, t, Math.atan2(v[0]-p[0], v[2]-p[2]), o.dur ?? .3); return ch;
      },
      face(yaw, o = {}){ turn(c, o.at ?? c.cursor, yaw, o.dur ?? .3, true); return ch; },
      setMood(name, o = {}){
        const t = o.at ?? c.cursor, m = MOODS[name]; if (!m) throw new Error('mood: ' + Object.keys(MOODS));
        for (const k in m) c.tMood[k].set(t, m[k], o.dur ?? .4); return ch;
      },
      setGrade(o, oo = {}){
        const t = oo.at ?? c.cursor; if (o.sat != null) c.tSat.set(t, o.sat, oo.dur ?? .5); if (o.bri != null) c.tBri.set(t, o.bri, oo.dur ?? .5); return ch;
      },
      setExpression(name, o = {}){
        const t = o.at ?? c.cursor; c.expr.push({t, name}); c.expr.sort((a,b)=>a.t-b.t);
        if (!c.exprState) c.exprState = makeFace(c); return ch;
      },
      show(v = true){ c.group.visible = v; return ch; },
      _update(t){ update(c, t); },
    };
    c.api = ch;
    ctxAll.push(c);
    return ch;
  }

  function vec(p, def){ def = def || [0,0,0];
    if (Array.isArray(p)) return p.length === 2 ? [p[0], def[1], p[1]] : [p[0], p[1], p[2]];
    return [p.x ?? def[0], p.y ?? def[1], p.z ?? def[2]]; }
  function turn(c, t, yaw, dur, abs){
    const prev = c.tYaw.last()[0]; c.tYaw.set(t, prev + wrapPi(yaw - prev), dur, 'smooth');
  }

  // ---------- evaluacion en el tiempo t ----------
  function clipTime(a, p, t){
    const dur = a.getClip().duration; let x = p.off + (t - p.t) * p.ts;
    if (p.loop){ x = ((x % dur) + dur) % dur; } else x = Math.max(0, Math.min(dur - 1e-3, x));
    return x;
  }
  function update(c, t){
    for (const b of c.bind){ b.n.position.copy(b.p); b.n.quaternion.copy(b.q); b.n.scale.copy(b.s); }
    // poses
    let i = -1; for (let k = 0; k < c.poses.length; k++) if (c.poses[k].t <= t) i = k; else break;
    for (const k in c.actions){ c.actions[k].enabled = false; c.actions[k].weight = 0; }
    const setA = (p, w) => { const a = c.action(p.clip); a.enabled = true; a.weight = Math.max(a.weight, 0) + w; a.time = clipTime(a, p, t); };
    if (i < 0 && c.poses.length === 0) setA({clip:'idle', t:0, off:0, ts:1, loop:true}, 1);
    else if (i < 0) setA(c.poses[0], 1);
    else {
      const cur = c.poses[i], el = t - cur.t;
      if (cur.fade > 0 && el < cur.fade && i > 0){
        let w = el / cur.fade; w = w*w*(3-2*w);
        const prev = c.poses[i-1];
        if (prev.clip === cur.clip){ setA(cur, 1); }
        else { setA(prev, 1 - w); setA(cur, w); }
      } else setA(cur, 1);
    }
    c.mixer.update(0);
    // overlays posturales
    const lean = c.tMood.lean.at(t)[0], head = c.tMood.head.at(t)[0], sag = c.tMood.sag.at(t)[0];
    c.bones.torso.rotateX(lean); c.bones.head.rotateX(head);
    c.bones.armL.rotateZ(sag); c.bones.armR.rotateZ(-sag);
    const hy = c.tHeadYaw.at(t)[0]; if (hy) c.bones.head.rotateY(hy);
    // transform
    const p = c.tPos.at(t); c.group.position.set(p[0], p[1], p[2]);
    c.group.rotation.y = c.tYaw.at(t)[0];
    const sat = c.tSat.at(t)[0], bri = c.tBri.at(t)[0];
    for (const u of c.grade){ u.sat.value = sat; u.bri.value = bri; }
    applyJacket(c, t);
    if (c.exprState) applyFace(c, t);
  }

  // ---------- caras (overlay sobre la cara frontal de la cabeza) ----------
  function makeFace(c){
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2, toneMapped:false});
    const m = new THREE.Mesh(new THREE.PlaneGeometry(.78, .78), mat); m.position.set(0, .4, .4035);
    c.headAnchor.add(m);
    return {cv, tex, mat, mesh:m, cur:null};
  }
  function drawFace(fs, name){
    const g = fs.cv.getContext('2d'); g.clearRect(0,0,256,256);
    if (name === 'default') { fs.mesh.visible = false; return; }
    fs.mesh.visible = true;
    g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#2b1d16'; g.fillStyle = '#2b1d16';
    const ex = [78,178], ey = 118;
    const brow = (x, a) => { g.lineWidth = 9; g.beginPath(); g.moveTo(x-26, ey-32 + a); g.lineTo(x+26, ey-32 - a); g.stroke(); };
    if (name === 'sad'){
      brow(ex[0], 14); brow(ex[1], -14);
      g.lineWidth = 8; g.beginPath(); g.moveTo(100,196); g.quadraticCurveTo(128,172,156,196); g.stroke();
      g.fillStyle = '#6ec1ff'; g.beginPath(); g.ellipse(ex[0]-8, ey+34, 7, 12, 0, 0, 7); g.fill();
    } else if (name === 'happy'){
      g.lineWidth = 9; g.beginPath(); g.moveTo(98,176); g.quadraticCurveTo(128,214,158,176); g.stroke();
      g.fillStyle = '#ff8a8a66'; g.beginPath(); g.ellipse(52,168,18,10,0,0,7); g.ellipse(204,168,18,10,0,0,7); g.fill();
    } else if (name === 'surprised'){
      g.lineWidth = 8; brow(ex[0], -6); brow(ex[1], 6);
      g.beginPath(); g.ellipse(128,190,16,22,0,0,7); g.fill();
    } else if (name === 'angry'){
      brow(ex[0], -16); brow(ex[1], 16);
      g.lineWidth = 8; g.beginPath(); g.moveTo(98,198); g.lineTo(158,198); g.stroke();
    } else if (name === 'smug'){
      g.lineWidth = 8; g.beginPath(); g.moveTo(100,186); g.quadraticCurveTo(140,206,164,170); g.stroke();
      brow(ex[0], -4); brow(ex[1], 10);
    }
    fs.tex.needsUpdate = true;
  }
  function applyFace(c, t){
    let name = 'default'; for (const e of c.expr) if (e.t <= t) name = e.name; else break;
    if (c.exprState.cur !== name){ c.exprState.cur = name; drawFace(c.exprState, name); }
  }

  // ---------- campera publica ----------
  function equipJacket(ch, spec = 'navy', o = {}){
    const c = ch._c; const s = typeof spec === 'string' ? JACKETS[spec] : {...JACKETS.navy, ...spec};
    if (typeof spec === 'number') throw new Error('pasa un nombre o un objeto {body,sleeve,trim,stripe,zip}');
    if (c.jacket){ c.jacket.body.removeFromParent(); c.jacket.sleeves.forEach(x => x.removeFromParent()); c.jacket.prop.removeFromParent(); }
    c.jacket = buildJacket(c, s);
    if (o.at != null){
      const dur = o.dur ?? 1.2;
      c.jacketEv = {at:o.at, dur, propFrom:o.propFrom ?? (o.at - .8)};
      if (o.restore !== false){
        c.tSat.set(o.at + dur*.3, 1, dur*.6); c.tBri.set(o.at + dur*.3, 1, dur*.6);
        ch.setMood(o.mood ?? 'proud', {at:o.at + dur*.35, dur:dur*.6});
      }
    } else c.jacketEv = null;
    applyJacket(c, 0);
    return ch;
  }
  function removeJacket(ch){ const c = ch._c; if (!c.jacket) return; c.jacket.body.removeFromParent(); c.jacket.sleeves.forEach(x=>x.removeFromParent()); c.jacket.prop.removeFromParent(); c.jacket = null; c.jacketEv = null; }

  // ---------- accesorios ----------
  const A = {
    parches(c){      // hero: remiendos
      const T = c.bones.torso;
      box(T,.24,.22,.02,0xb8892f, -.16,.88,.305,{rz:.12});
      box(T,.2,.2,.02,0x7b3b34, .17,.55,.305,{rz:-.15});
      box(T,.14,.14,.02,0x3f6d75, -.22,.5,.305,{rz:.3});
      box(T,.2,.18,.02,0x8a6a3a, .2,.78,-.305,{rz:.1});
      for (const [leg,sx] of [[c.bones.legL,0],[c.bones.legR,0]]){
        box(leg,.25,.24,.02,leg===c.bones.legL?0x7b3b34:0xb8892f, 0,-.5,.205,{rz:leg===c.bones.legL?.1:-.12});
        box(leg,.12,.12,.02,0x3f6d75, .05,-.78,.205);
      }
      box(c.bones.armL,.24,.2,.02,0xb8892f, .2,-.42,.205,{rz:.1});
      box(c.bones.armR,.22,.2,.02,0x3f6d75, -.2,-.38,.205,{rz:-.1});
      box(c.bones.armR,.2,.12,.02,0x7b3b34, -.2,-.38,-.205);
      // hilos colgando / ruptura en el cuello
      box(T,.05,.18,.02,0x3b2f2a, .3,.36,.305,{rz:.2}); box(T,.04,.14,.02,0x3b2f2a, -.05,.33,.305,{rz:-.15});
      // cinturon de soga
      box(T,.84,.05,.64,0x8a7350, 0,.38,0);
    },
    doctor(c){
      const T = c.bones.torso, w = 0xf6f8fb;
      box(T,.88,.92,.66,w, 0,.75,0); box(T,.89,.1,.68,w, 0,1.165,0);
      box(T,.12,.78,.02,0x9ac4e8, 0,.8,.335);    // camisa celeste entre solapas
      box(T,.1,.2,.02,w, -.14,1.08,.336,{rz:.5}); box(T,.1,.2,.02,w, .14,1.08,.336,{rz:-.5});
      for (const [arm,sx] of [[c.bones.armL,1],[c.bones.armR,-1]]){ box(arm,.47,.84,.47,w, sx*.2,-.30,0); box(arm,.485,.07,.485,0xe3e8ee, sx*.2,-.70,0); }
      box(T,.18,.2,.02,w, -.26,.5,.337); box(T,.02,.14,.02,0x2d6ac8, -.22,.6,.34);  // bolsillo + lapicera
      // estetoscopio
      const tor = new THREE.Mesh(new THREE.TorusGeometry(.19,.03,8,20,Math.PI), stdMat(0x2a2a2e)); tor.rotation.z = Math.PI; tor.position.set(0,1.0,.345); T.add(tor);
      const tor2 = new THREE.Mesh(new THREE.TorusGeometry(.26,.028,8,24,Math.PI), stdMat(0x2a2a2e)); tor2.position.set(0,1.1,.0); tor2.rotation.set(.0,0,0); T.add(tor2);
      cyl(T,.07,.07,.04,0xc9ced6, 0,.82,.35,{rx:Math.PI/2});
      // cruz roja en el brazo
      box(c.bones.armL,.02,.2,.07,0xd8352b, .44,-.15,0); box(c.bones.armL,.02,.07,.2,0xd8352b, .44,-.15,0);
    },
    carpintero(c){
      const T = c.bones.torso, H = c.headAnchor;
      // casco (cajas, estilo bloque)
      box(H,.9,.3,.9,0xf2b400, 0,.74,0); box(H,.16,.07,.92,0xd89c00, 0,.92,0); box(H,.62,.05,.28,0xf2b400, 0,.6,.55);
      // delantal de cuero
      box(T,.62,.78,.03,0x7a4a24, 0,.78,.325); box(T,.5,.2,.035,0x5b3418, 0,.52,.34);
      box(T,.05,.5,.02,0x7a4a24, -.2,1.0,.33,{rz:-.3});
      box(T,.05,.5,.02,0x7a4a24, .2,1.0,.33,{rz:.3});
      box(T,.03,.3,.03,0xd9b25a, .12,.64,.355);   // regla en el bolsillo
      // martillo en mano derecha
      const hm = new THREE.Group(); hm.position.set(-.2,-.92,.22); hm.rotation.x = Math.PI/2; c.bones.armR.add(hm);
      box(hm,.06,.45,.06,0x8a5a2b, 0,.05,0); box(hm,.26,.12,.12,0x7d8590, 0,.3,0);
      c.props.hammer = hm;
      // lapiz atras de la oreja
      box(H,.04,.04,.18,0xf0b030,.42,.5,-.05);
    },
    cocinero(c){
      const T = c.bones.torso, H = c.headAnchor, w = 0xfbfbfb;
      // gorro
      cyl(H,.32,.34,.34,w, 0,.95,0); sph(H,.42,w, 0,1.2,0,{theta:Math.PI/2, sy:.7}); cyl(H,.4,.4,.08,w, 0,.82,0);
      // chaqueta cruzada
      box(T,.88,.92,.66,w, 0,.75,0); box(T,.89,.09,.68,w, 0,1.165,0);
      for (const [arm,sx] of [[c.bones.armL,1],[c.bones.armR,-1]]){ box(arm,.47,.84,.47,w, sx*.2,-.30,0); box(arm,.5,.08,.5,0xe6e6e6, sx*.2,-.70,0); }
      for (let i=0;i<3;i++){ box(T,.06,.06,.02,0x2a2a2a, -.12,.55+i*.2,.337); box(T,.06,.06,.02,0x2a2a2a, .12,.55+i*.2,.337); }
      box(T,.85,.14,.04,0xd8352b, 0,1.2,.31);    // panuelo rojo
      // pantalon a cuadros (blanco/gris)
      for (const leg of [c.bones.legL, c.bones.legR]){ box(leg,.43,.96,.43,0x4d4d55, 0,-.5,0); for (let k=0;k<4;k++) box(leg,.44,.08,.44,0xdcdce2, 0,-.12-k*.25,0); }
      // delantal
      box(T,.7,.5,.03,w, 0,.6,.335);
    },
    policia(c){
      const H = c.headAnchor;
      box(H,.9,.22,.9,0x14213d, 0,.74,0); box(H,.7,.04,.4,0x0b1426, 0,.67,.55); box(H,.18,.1,.02,0xe0b341, 0,.78,.46);
    },
    ejecutivo(c){
      const br = new THREE.Group(); br.position.set(-.2,-.98,.1); c.bones.armR.add(br);
      box(br,.5,.38,.12,0x3b2418, 0,-.2,0); box(br,.2,.05,.14,0xc9a84c, 0,-.04,0); box(br,.2,.06,.04,0x3b2418, 0,.0,0);
      c.props.maletin = br;
    },
    vecina(c){   // chal
      const T = c.bones.torso; box(T,.92,.18,.7,0xb44a4a, 0,1.1,0); box(T,.3,.5,.04,0xb44a4a, .15,.9,.34,{rz:.2});
    },
  };

  // ---------- armado del elenco ----------
  const cast = {characters:{}, list:[], presumidos:[], clips:CLIPS, height:H, JACKETS, MOODS, equipJacket, removeJacket};
  const add = (key, ch) => { cast[key] = ch; cast.characters[key] = ch; cast.list.push(ch); return ch; };

  // protagonista (el mas pobre)
  const hero = await makeChar('hero','c');
  A.parches(hero._c); hero.setGrade({sat:.45, bri:.64}, {at:0, dur:0}); hero.setMood('sad',{at:0,dur:0});
  hero.setPose('idle',{timeScale:.55});
  add('hero', hero);
  // amigo ninja
  add('ninja', await makeChar('ninja','r', {height:.9}));
  // presumidos con campera
  const pres = [['presumido1','b','rojo'],['presumido2','f','amarillo'],['presumido3','k','celeste'],['presumido4','p','verde'],['presumido5','e','negronaranja']];
  for (const [k,l,j] of pres){
    const ch = await makeChar(k,l,{height:1 + (k.length % 3 ? .02 : -.01)});
    equipJacket(ch, j); ch.setMood('smug',{at:0,dur:0}); ch.setPose('idle',{timeScale:.9});
    cast.presumidos.push(add(k, ch));
  }
  // oficios del pueblo
  const trades = [['doctor','i','doctor'],['carpintero','a','carpintero'],['cocinero','m','cocinero'],['policia','j','policia'],['ejecutivo','q','ejecutivo'],['vecina','n','vecina']];
  for (const [k,l,a] of trades){ const ch = await makeChar(k,l); A[a](ch._c); ch.setPose('idle'); add(k, ch); }

  // humor/postura por defecto: ninguno
  cast.update = t => { for (const c of ctxAll) c.api._update(t); };
  cast.makeCharacter = async (name, letter, o) => add(name, await makeChar(name, letter, o));
  cast.update(0);
  return cast;
}

/* ============================================================
   README (API)
   ------------------------------------------------------------
   const cast = await createCast(THREE, scene, {height:1.7, modelBase?, GLTFLoader?})
     height = altura (en unidades de la escena) del personaje base; el ninja mide ~60%.
     Requiere importmap con 'three' y 'three/addons/' (usa GLTFLoader). Los GLB se buscan en ../../k/blocky-characters/... relativo a este archivo.
   cast.hero, cast.ninja, cast.presumido1..5 (cast.presumidos[]), cast.doctor, cast.carpintero,
   cast.cocinero, cast.policia, cast.ejecutivo, cast.vecina. cast.list (todos), cast.characters{}.
   cast.update(t)  -> estado totalmente determinista en el instante t (segundos). Llamar antes de cada render.
   cast.makeCharacter(name, letraA-R, {height}) -> personaje extra.
   cast.equipJacket(ch, 'navy'|'rojo'|'celeste'|'amarillo'|'verde'|'negronaranja'|'violeta'|'granate'|{body,sleeve,trim,stripe,zip,pocket}, {at, dur=1.2, propFrom, restore, mood})
        sin 'at': campera puesta desde el inicio. Con 'at': animacion de ponerse la campera (aparece doblada en el pecho desde propFrom,
        se despliega y "pop" con destello entre at y at+dur, y restaura color/postura del hero).
   cast.removeJacket(ch)

   Los personajes son guionables por tiempo: cada llamada acepta {at:segundos} (si no, usa ch.at(t) / cursor=0). Devuelven ch (o el tiempo final).
   ch.setPose(clip,{at,loop=true,timeScale,offset,fade})   ch.crossFade(clip,dur,{at,...})
   ch.emoteSequence([{clip,dur?,timeScale?,loop?}|'clip',...],{at,after:'idle'}) -> t final
   ch.placeAt([x,y,z]|[x,z], yaw)  ch.moveTo(pos,dur,{at,clip?,ease,after,face}) -> t final  (camina/corre segun la velocidad)
   ch.walkAlong([[x,z],...], speed,{at,clip,after}) -> t final   ch.lookAt(pos,{at,dur})  ch.face(yaw,{at,dur})
   ch.setMood('neutral'|'sad'|'smug'|'proud'|'happy'|'scared',{at,dur})   (postura: torso/cabeza/hombros)
   ch.setGrade({sat,bri},{at,dur})   (desaturar/oscurecer, el hero arranca en sat .28)
   ch.setExpression('default'|'sad'|'happy'|'surprised'|'angry'|'smug',{at})  (overlay de cara)
   ch.show(bool). Acceso: ch.group (Object3D), ch.bones.{torso,head,armL,armR,legL,legR}, ch.headAnchor (hijo de la cabeza, escala 10: box de 0.8 de lado, y 0..0.8)
   Clips: static idle walk sprint sit drive die pick-up emote-yes emote-no holding-right holding-left holding-both
          holding-right-shoot holding-left-shoot holding-both-shoot attack-melee-right/left attack-kick-right/left
          interact-right/left wheelchair-sit wheelchair-move-forward/back/left/right
   ============================================================ */
