#!/usr/bin/env python3
"""Genera serie4/capN (voz, guion, descripcion, html). Uso: python3 gen.py"""
import json, os
T=[0,3.2,9.6,12.8,16.8,27.6,31.6,34.8,40]
SE=['Hook: protagonista solo, nube gris de lag/sin tecnologia sobre la cabeza','Desfile: tres personajes con aura posan uno por uno','Gesto del heroe con su problema','El amigo ninja llega con el celu','Pantalla de Radar: busqueda, tarjeta, precio actual, % y tienda','Se pone/usa el producto; flash y aura; todos se dan vuelta','Cartel Radar: verificar precio, link en la bio','Gancho final: aparece el misterioso; cartel de PARTE o SERIE']
m=lambda v:f'{v:,}'.replace(',','.')
CK='Chequeá el precio en Radar, link en la bio.'
CAPS=[
 dict(n=1,amb='cuarto gamer de noche',titulo='Todos juegan en línea... menos yo',
  prod=dict(nombre='Auriculares Gamer Rapoo VH310 7.1 RGB USB con micrófono',tienda='OnCity',ahora=47422,antes=175002,pct=73,marca='RAPOO',busq='auriculares gamer rapoo',icon='headset',col=['#16181f','#7c5cff']),
  nar=['Todos juegan en línea... menos yo.','El gamer, headset nuevo. La streamer, también. Y el del fondo, ni hablar.','Yo escucho... por el parlante de la tele.','Hasta que mi amigo me dice: esperá, mirá esto.','Entro a Radar de Ofertas. Auriculares gamer Rapoo, siete punto uno, en OnCity. Precio actual: cuarenta y siete mil cuatrocientos veintidós pesos. Menos setenta y tres por ciento.','Me los pongo... y escucho hasta los pasos del vecino.',CK,'Pero en la pantalla... aparece un jugador encapuchado. Parte dos, mañana.'],
  end=[['a','PARTE'],['n','2'],['b','MAÑANA']]),
 dict(n=2,amb='oficina de día',titulo='Todos escriben rápido... menos yo',
  prod=dict(nombre='Teclado Gamer Mecánico Rapoo V500Pro-87 TKL retroiluminado',tienda='OnCity',ahora=48330,antes=138002,pct=65,marca='RAPOO',busq='teclado mecanico rapoo',icon='keyboard',col=['#20242b','#5cd1ff']),
  nar=['Todos escriben rápido... menos yo.','La doctora, teclado mecánico. El ejecutivo, también. Y el policía, ni hablar.','Yo escribo... con dos dedos.','Hasta que mi amigo me frena: pará, mirá esto.','Entro a Radar de Ofertas. Teclado mecánico Rapoo, retroiluminado, en OnCity. Precio actual: cuarenta y ocho mil trescientos treinta pesos. Menos sesenta y cinco por ciento.','Lo conecto... y escribo como un rayo.',CK,'Pero en la pantalla... aparece un mensaje sin firma. Parte tres, mañana.'],
  end=[['a','PARTE'],['n','3'],['b','MAÑANA']]),
 dict(n=3,amb='café con wifi',titulo='Todos tienen música... menos yo',
  prod=dict(nombre='Parlante Bluetooth 3W Philips BT60BK/77',tienda='Provincia Compras',ahora=47999,antes=159998,pct=70,marca='PHILIPS',busq='parlante bluetooth philips',icon='speaker',col=['#1b1d22','#e8e8ea']),
  nar=['Todos tienen música... menos yo.','La de la barra, parlante nuevo. El del rincón, también. Y el cocinero, ni hablar.','Yo pongo música... con el celular.','Hasta que mi amigo me muestra el celu: dale, mirá esto.','Entro a Radar de Ofertas. Parlante Bluetooth Philips, en Provincia Compras. Precio actual: cuarenta y siete mil novecientos noventa y nueve pesos. Menos setenta por ciento.','Lo conecto... y el café entero baila.',CK,'Pero la música se apaga... y suena una voz sin dueño. Parte cuatro, mañana.'],
  end=[['a','PARTE'],['n','4'],['b','MAÑANA']]),
 dict(n=4,amb='terraza de fiesta de noche',titulo='Todos hacen fiesta... menos yo',
  prod=dict(nombre='Parlante Tronsmart T6 Mini',tienda='OnCity',ahora=53005,antes=151442,pct=65,marca='TRONSMART',busq='parlante tronsmart t6',icon='speaker',col=['#b4232a','#ffd2d2']),
  nar=['Todos hacen fiesta... menos yo.','La de rojo, parlante grande. El de verde, también. Y el DJ, ni hablar.','Yo tengo... un parlante de juguete.','Hasta que mi amigo llega con el celu: ¡mirá esto!','Entro a Radar de Ofertas. Parlante Tronsmart T seis Mini, en OnCity. Precio actual: cincuenta y tres mil cinco pesos. Menos sesenta y cinco por ciento.','Lo prendo... y la terraza entera salta.',CK,'Pero a lo lejos... se enciende una luz blanca. Parte cinco, mañana.'],
  end=[['a','PARTE'],['n','5'],['b','MAÑANA']]),
 dict(n=5,amb='living con amigos de noche',titulo='Todos ven cine en casa... menos yo',
  prod=dict(nombre='Proyector portátil gamer X2 con Android TV + 2 joysticks',tienda='OnCity',ahora=189999,antes=499999,pct=62,marca='PROYECTOR X2',busq='proyector gamer android tv',icon='projector',col=['#2b2f3a','#ffcf5c']),
  nar=['Todos ven cine en casa... menos yo.','La doctora, pantalla gigante. El cocinero, también. Y el policía, ni hablar.','Yo veo... la tele rota.','Hasta que mi amigo me grita desde el sillón: ¡mirá esto!','Entro a Radar de Ofertas. Proyector portátil gamer X dos, con Android TV y dos joysticks, en OnCity. Precio actual: ciento ochenta y nueve mil novecientos noventa y nueve pesos. Menos sesenta y dos por ciento.','Lo prendo... y el living se vuelve cine.',CK,'Pero el encapuchado deja una caja en la puerta... Serie cinco: electrodomésticos. Mañana.'],
  end=[['a','SERIE 5'],['y','ELECTRO'],['b','MAÑANA']]),
]
HD='<!doctype html><meta charset="utf-8"><title>Serie 4 Cap %d - %s</title>\n<script type="importmap">{"imports":{"three":"../../../../node_modules/three/build/three.module.js","three/addons/":"../../../../node_modules/three/examples/jsm/"}}</script>\n<script type="module">\nimport {makeCap, box, light, THREE} from \'../../engine.js\';\nimport {textPlane} from \'../../../serie1/cap2/montaje/lib.js\';\n'
CFG={
1:"""let rgb=[];
await makeCap({n:1, preset:'noche', dust:.3, icon:'headset', frasco:['#16181f','#7c5cff'], dev:{s:[.22,.2,.1]}, aura:[0x7c5cff,0x38d6ff,0xff4fa8], heroAura:0xb18cff,
  trio:['presumido1','presumido2','presumido3'], extras:[['presumido4',-3.6,-4.2,.4],['vecina',3.8,-4.6,-.4]],
  set:{zc:-50, hero:[0,-50], stations:[[-1.8,-1.4],[1.8,-1.8],[0,1.5]], camD:5.4, camH:1.35},
  endCard:ENDCARD, producto:PROD,
  look: c=>{ c.S.setPreset('noche'); c.S.sun.intensity=.18; c.scene.fog.color.set(0x0a0820); c.scene.fog.density=.011; c.grade.uniforms.t.value.set(.98,.96,1.18); c.bloomP.strength=.6; c.renderer.toneMappingExposure=1.1; },
  buildSet:(c,T)=>{ const s=c.scene;
    box(s,0,-.05,-53,16,.1,14,0x14122a); box(s,0,3,-60,16,6,.3,0x0d0b1f); box(s,-8,3,-53,.3,6,14,0x0d0b1f); box(s,8,3,-53,.3,6,14,0x0d0b1f);
    [-5.5,-2.7,2.7,5.5].forEach((x,i)=>{ box(s,x,.75,-57,2.2,.08,1.1,0x24223a); box(s,x,.35,-57,.1,.7,.1,0x111); const col=[0x7c5cff,0x38d6ff,0xff4fa8,0x7cff5c][i]; box(s,x,1.25,-57.3,1.3,.75,.06,0x08080f); box(s,x,1.25,-57.26,1.18,.63,.02,0,{emissive:col}); box(s,x,.82,-56.8,.8,.04,.28,0,{emissive:col}); });
    for(let i=0;i<8;i++) box(s,-7.7,.3+i*.7,-53,.04,.08,12,0,{emissive:[0x7c5cff,0x38d6ff,0xff4fa8][i%3]});
    box(s,0,5.6,-59.8,12,.1,.05,0,{emissive:0x7c5cff}); const sign=textPlane('GAME ON',{w:4,h:.9,bg:'#0d0b1f',fg:'#38d6ff',glow:'#38d6ff'}); sign.position.set(0,4.3,-59.6); s.add(sign);
    light(s,0x7c5cff,5,-4,2.2,-55,12); light(s,0x38d6ff,5,4,2.2,-55,12); box(s,0,-.1,-45,40,.08,30,0x0a0918,{noShadow:true}); } });
""",
2:"""await makeCap({n:2, preset:'dia', dust:0, icon:'keyboard', frasco:['#20242b','#5cd1ff'], dev:{s:[.34,.04,.12]}, aura:[0x9ad0ff,0xffe08a,0xff9ad0], heroAura:0x9ad0ff,
  trio:['doctor','ejecutivo','policia'], extras:[['carpintero',-3.8,-4.4,.3],['vecina',3.9,-4.8,-.3]],
  set:{zc:-50, hero:[0,-50], stations:[[-1.7,-1.2],[1.7,-1.6],[0,1.4]], camD:5.4, camH:1.35},
  endCard:ENDCARD, producto:PROD,
  look: c=>{ c.S.setPreset('dia'); c.S.sun.intensity=2.0; c.scene.fog.color.set(0xe3eaf1); c.scene.fog.density=.003; c.grade.uniforms.t.value.set(.98,1.02,1.08); c.bloomP.strength=.18; c.renderer.toneMappingExposure=1.0; },
  buildSet:(c,T)=>{ const s=c.scene;
    box(s,0,-.05,-53,16,.1,14,0xa7aeb6); box(s,0,2.6,-60,16,5.2,.3,0xf0f3f6); box(s,0,2.3,-59.8,12,2.2,.06,0xc7e0f5,{emissive:0xb6d6ee});
    [-5.4,-2.7,2.7,5.4].forEach(x=>{ box(s,x,.38,-56.4,2.1,.76,1.0,0x8a6a46); box(s,x,1.12,-56.8,1.0,.62,.06,0x101318); box(s,x,1.12,-56.76,.88,.5,.02,0,{emissive:0x8fd0ff}); box(s,x,.8,-56.1,.8,.04,.26,0x30343c); box(s,x,.76,-55.9,.1,.1,.1,0x20242b); });
    box(s,-7.7,1.6,-52,.2,3.2,12,0xe3e8ed); box(s,7.7,1.6,-52,.2,3.2,12,0xe3e8ed);
    [-6.3,6.3].forEach(x=>{ box(s,x,.4,-54,.8,.8,.8,0x6b4a2a); box(s,x,1.1,-54,.6,.7,.6,0x2e8b3e); });
    box(s,0,2.6,-58.2,3.2,.6,.1,0x20242b); box(s,0,2.6,-58.14,2.8,.4,.02,0,{emissive:0xffffff}); box(s,0,-.1,-45,40,.08,30,0x757b83,{noShadow:true}); } });
""",
3:"""await makeCap({n:3, preset:'dia', dust:.4, icon:'speaker', frasco:['#1b1d22','#e8e8ea'], dev:{s:[.12,.22,.12]}, aura:[0xffb86b,0xff8aa8,0x8ad0ff], heroAura:0xffd966,
  trio:['cocinero','presumido4','carpintero'], extras:[['vecina',-3.8,-4.4,.3],['ejecutivo',3.9,-4.6,-.3]],
  set:{zc:-50, hero:[0,-50], stations:[[-1.8,-1.3],[1.8,-1.7],[0,1.5]], camD:5.4, camH:1.35},
  endCard:ENDCARD, producto:PROD,
  look: c=>{ c.S.setPreset('dia'); c.S.sun.intensity=1.6; c.S.sun.color.set(0xffe2b8); c.scene.fog.color.set(0xf0e2cf); c.scene.fog.density=.0045; c.grade.uniforms.t.value.set(1.1,1.0,.9); c.bloomP.strength=.26; c.renderer.toneMappingExposure=1.0; },
  buildSet:(c,T)=>{ const s=c.scene;
    box(s,0,-.05,-53,16,.1,14,0x8a6a4a); box(s,0,2.6,-60,16,5.2,.3,0xe7d8c2); box(s,-8,2.6,-53,.3,5.2,14,0xe7d8c2); box(s,8,2.6,-53,.3,5.2,14,0xe7d8c2);
    box(s,0,.55,-57.6,8,1.1,.9,0x5a3a22); box(s,0,1.12,-57.6,8.2,.06,1.0,0xcaa670); box(s,-2,1.6,-57.7,.7,.9,.7,0x888); box(s,2.5,1.5,-57.7,.5,.7,.5,0x3a3a40);
    [[-5,-53.2],[5,-53.6],[-5.4,-55.6],[5.4,-56],[0,-55]].forEach(([x,z])=>{ box(s,x,.72,z,1.0,.06,.9,0xcaa670); box(s,x,.36,z,.12,.72,.12,0x3a2a1a); box(s,x-.6,.4,z+.1,.4,.8,.4,0x4a3a2a); });
    box(s,0,3.7,-59.8,5,.9,.05,0x2a2018); const sign=textPlane('WIFI GRATIS',{w:4.2,h:.8,bg:'#2a2018',fg:'#ffd98a',glow:'#ffcf5c'}); sign.position.set(0,3.7,-59.72); s.add(sign);
    for(let i=0;i<6;i++) box(s,-6+i*2.4,3.1,-59.6,.3,.5,.3,0,{emissive:0xffd98a}); light(s,0xffcf8a,3,0,3,-54,14); box(s,0,-.1,-45,40,.08,30,0x5e4630,{noShadow:true}); } });
""",
4:"""await makeCap({n:4, preset:'noche', dust:.6, icon:'speaker', frasco:['#b4232a','#ffd2d2'], dev:{s:[.14,.2,.14]}, aura:[0xff4f6e,0x7cff5c,0xffd24f], heroAura:0xff9ad0,
  trio:['presumido1','presumido2','presumido3'], extras:[['vecina',-3.8,-4.2,.4],['carpintero',3.9,-4.6,-.4],['presumido5',0,-6.2,0]],
  set:{zc:-50, hero:[0,-50], stations:[[-1.9,-1.4],[1.9,-1.8],[0,1.6]], camD:5.6, camH:1.35},
  endCard:ENDCARD, producto:PROD,
  look: c=>{ c.S.setPreset('noche'); c.S.sun.intensity=.2; c.scene.fog.color.set(0x10142e); c.scene.fog.density=.007; c.grade.uniforms.t.value.set(1.06,.98,1.1); c.bloomP.strength=.55; c.renderer.toneMappingExposure=1.1; },
  buildSet:(c,T)=>{ const s=c.scene;
    box(s,0,-.05,-53,16,.1,14,0x3c3a46); box(s,0,.55,-59.2,16,1.1,.2,0x2a2833); box(s,-8,.55,-53,.2,1.1,14,0x2a2833); box(s,8,.55,-53,.2,1.1,14,0x2a2833);
    [[-6,-58],[0,-58.5],[6,-58]].forEach(([x,z],i)=>{ box(s,x,3.4,z-.5,.3,6.8,.3,0x20202a); });
    for(let i=0;i<14;i++){ const x=-7.5+i*1.15; box(s,x,3.3+Math.sin(i)*.2,-58.5,.12,.12,.12,0,{emissive:[0xffd24f,0xff4f6e,0x7cff5c,0x4fd2ff][i%4]}); }
    const sk=[[-6,5],[-3.5,7],[-1,4],[2,8],[4.5,5.5],[7,9]]; sk.forEach(([x,h],i)=>{ box(s,x*1.6,h/2-.4,-66,2.1,h+.8,1.2,0x15152a); for(let j=0;j<4;j++) box(s,x*1.6-.5+j*.4,1.4+j*1.2,-65.3,.18,.22,.04,0,{emissive:0xffe08a}); });
    box(s,0,.5,-55,3.4,.5,1.1,0x15151a); box(s,0,.85,-55,3.0,.06,.8,0,{emissive:0xff4f6e}); box(s,-4.8,.7,-55.6,.9,1.4,.9,0x1b1b22); box(s,4.8,.7,-55.6,.9,1.4,.9,0x1b1b22);
    light(s,0xff4f6e,5,-3,2.4,-54,12); light(s,0x4fd2ff,5,3,2.4,-54,12); box(s,0,-.1,-45,40,.08,30,0x16161f,{noShadow:true}); } });
""",
5:"""await makeCap({n:5, preset:'noche', dust:.3, icon:'projector', frasco:['#2b2f3a','#ffcf5c'], dev:{s:[.26,.12,.14]}, aura:[0xffcf5c,0x7cd1ff,0xff8aa8], heroAura:0xffe08a,
  trio:['doctor','cocinero','policia'], extras:[['vecina',-3.8,-4.2,.4],['carpintero',3.9,-4.6,-.4]],
  set:{zc:-50, hero:[0,-50], stations:[[-1.8,-1.4],[1.8,-1.8],[0,1.5]], camD:5.4, camH:1.35},
  endCard:ENDCARD, producto:PROD, mystOff:[0,5.8], mystMove:[0,3.6],
  look: c=>{ c.S.setPreset('noche'); c.S.sun.intensity=.2; c.scene.fog.color.set(0x1a1220); c.scene.fog.density=.008; c.grade.uniforms.t.value.set(1.1,.98,.96); c.bloomP.strength=.5; c.renderer.toneMappingExposure=1.12; },
  buildSet:(c,T)=>{ const s=c.scene;
    box(s,0,-.05,-53,16,.1,14,0x5a4636); box(s,0,2.6,-60,16,5.2,.3,0x3a2a30); box(s,-8,2.6,-53,.3,5.2,14,0x3a2a30); box(s,8,2.6,-53,.3,5.2,14,0x3a2a30);
    box(s,0,2.5,-59.7,7.0,3.9,.06,0xf2f2f2); box(s,0,2.5,-59.64,6.8,3.7,.02,0,{emissive:0x9fb4ff});
    box(s,0,.45,-57.2,5,.9,1.3,0x3a3f55); box(s,0,1.0,-57.8,5,.8,.3,0x3a3f55); box(s,-3.4,.4,-57.2,1.1,.8,1.1,0x3a3f55); box(s,3.4,.4,-57.2,1.1,.8,1.1,0x3a3f55);
    box(s,0,.28,-54.6,2.2,.3,1.2,0x7a5a3a); box(s,0,.5,-54.6,.5,.2,.3,0x20242b); box(s,0,.62,-54.6,.18,.1,.18,0,{emissive:0xffcf5c});
    box(s,-6.5,.8,-57.5,.6,1.6,.6,0x2e8b3e); box(s,6.5,.8,-57.5,.6,1.6,.6,0x2e8b3e);
    light(s,0x9fb4ff,5,0,2.6,-57.5,12); light(s,0xffa860,2.4,0,3,-53,14); box(s,0,-.1,-45,40,.08,30,0x2a201a,{noShadow:true}); } });
""",
}
for C in CAPS:
    n=C['n'];d=f'cap{n}';os.makedirs(f'{d}/montaje',exist_ok=True)
    p=C['prod'];nar=C['nar'];voz=' '.join(nar)
    open(f'{d}/voz.txt','w',encoding='utf8').write(voz)
    shots=[{'id':i+1,'t0':T[i],'t1':T[i+1],'se_ve':SE[i],'narracion':nar[i]} for i in range(8)]
    json.dump({'titulo':f"Serie 4 Cap {n}: {C['titulo']} ({C['amb']})",'duracion_s':40,'estilo':C['amb'],'producto':{'nombre':p['nombre'],'tienda':p['tienda'],'precio_actual':p['ahora'],'precio_lista':p['antes'],'pct':p['pct'],'fecha':'27/12','fuente':'data/tecnologia.json de Radar'},'shots':shots},open(f'{d}/guion.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
    open(f'{d}/guion.md','w',encoding='utf8').write(f"# Serie 4 · Cap {n}: {C['titulo']}\nAmbiente: {C['amb']} · 40 s · Producto: {p['nombre']} ({p['tienda']}) ${m(p['ahora'])} (lista ${m(p['antes'])}, -{p['pct']}%) al 27/12 -> VERIFICAR antes de publicar\n\n"+'\n'.join(f"- {s['t0']}-{s['t1']} s: {s['se_ve']} — «{s['narracion']}»" for s in shots)+'\n')
    sig=nar[-1].split('. ')[-1].rstrip('.')
    tags='#RadarDeOfertas #Tecnologia #Roblox #Argentina #Ofertas'
    open(f'{d}/descripcion.txt','w',encoding='utf8').write(f"TIKTOK / INSTAGRAM (descripcion, 5 hashtags):\n{C['titulo']} 🎧 {sig}. Precio del 27/12, verificalo en Radar antes de comprar. {tags}\n\nLink: va en el primer comentario (Instagram) o en la bio (TikTok). Precio actual de {p['nombre']} en {p['tienda']}: ${m(p['ahora'])} (-{p['pct']}%, antes ${m(p['antes'])}) al 27/12 -> VERIFICAR antes de publicar.\n")
    prod=f"{{marca:{json.dumps(p['marca'])}, nombre:{json.dumps(p['nombre'])}, tienda:{json.dumps(p['tienda'])}, ahora:{p['ahora']}, antes:{p['antes']}, pct:{p['pct']}, busqueda:{json.dumps(p['busq'])}}}"
    body=CFG[n].replace('ENDCARD',json.dumps(C['end'],ensure_ascii=False)).replace('PROD',prod)
    open(f'{d}/montaje/cap{n}.html','w',encoding='utf8').write(HD%(n,C['amb'].capitalize())+body+'</script>\n')
    print(n,len(voz.split()),'palabras')
