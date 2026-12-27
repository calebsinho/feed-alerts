#!/usr/bin/env python3
"""Genera guion.json/md, voz.txt, descripcion.txt y montaje/capN.html de la serie 2 (zapatillas)."""
import json, os
H = os.path.dirname(os.path.abspath(__file__))
HASH = "#RadarDeOfertas #Zapatillas #Roblox #Argentina #Ofertas"
SH7 = "Chequeá el precio en Radar, link en la bio."
CAPS = {
 1: dict(preset='dia', world='calle', goal=("LLEGADA", '#0b3d2e', '#ffffff', '#3cff9a', 'INICIO'), hook='walk', rain=0, dust=0, parade=['chef', 'doc'],
   shoe=(0xf2f2f2, 0x4da3ff, 0x1a3a8a), pants=0x5b86d6, end=[('a', 'PARTE'), ('n', '2'), ('b', 'MAÑANA')],
   prod=dict(marca='ASICS', nombre='Zapatillas Urbanas Asics Japan S Unisex', tienda='Sporting', ahora=73999, antes=179899, pct=59, busqueda='zapatillas asics japan s', colores=['#f1efe6', '#1d3a8a']),
   ambiente="DÍA, plaza soleada", amb_dia="plaza de día",
   hablado="setenta y tres mil novecientos noventa y nueve", pcth="cincuenta y nueve", prod_voz="Zapatillas Asics Japan S",
   s=["Todos pisan firme por la plaza... menos yo. Hoy, tengo que cruzarla.",
      "El chef, zapatillas nuevas. La doctora, también. Y yo, en ojotas rotas.",
      "Así no cruzo ni hasta el banco.",
      "Hasta que mi amigo me dice: dale, mirá esto.",
      None,
      "Me las pongo... y cruzo la plaza volando. Primero en llegar.",
      SH7,
      "Pero el encapuchado camina hacia mí... Parte dos, mañana."],
   desc="Cruzar la plaza en ojotas rotas... y el giro 👟☀️ El encapuchado se acerca. Parte 2 mañana. Precio del 27/12, verificalo en Radar antes de comprar."),
 2: dict(preset='atardecer', world='calle', goal=("PRIMERO", '#3a1408', '#ffe600', '#ff8a00', 'LARGADA'), hook='turn', rain=0, dust=.35, parade=['cop', 'p1'],
   shoe=(0xe8e8e8, 0xff9a2e, 0x2a2a2a), pants=0x4a5a8a, end=[('a', 'PARTE'), ('n', '3'), ('b', 'MAÑANA')],
   prod=dict(marca='ASICS', nombre='Zapatillas Urbanas Asics Ex89 de Hombre', tienda='Sporting', ahora=82999, antes=264900, pct=69, busqueda='zapatillas asics ex89', colores=['#cfd3d6', '#e25b1c']),
   hablado="ochenta y dos mil novecientos noventa y nueve", pcth="sesenta y nueve", prod_voz="Zapatillas Asics Ex ochenta y nueve",
   s=["Todos llegan primero... menos yo. Hoy, la carrera del atardecer.",
      "El policía, zapatillas nuevas. El de la campera roja, también. Y yo, en ojotas.",
      "Con estas ojotas, me quedo en la largada.",
      "Hasta que mi amigo llega corriendo: esperá, mirá esto.",
      None,
      "Me las pongo... y salgo disparado. Ahora sí, primero.",
      SH7,
      "Pero el encapuchado se da vuelta... y sonríe. Parte tres, mañana."],
   desc="Carrera al atardecer y yo en ojotas 🌇👟 El encapuchado sonríe... Parte 3 mañana. Precio del 27/12, verificalo en Radar antes de comprar."),
 3: dict(preset='noche', world='calle', goal=("CANCHA", '#0a1226', '#ffffff', '#4da3ff', 'SALIDA'), hook='flash', rain=0, dust=0, parade=['p2', 'p3'],
   shoe=(0x222a36, 0x35ff8a, 0xffffff), pants=0x39507a, end=[('a', 'PARTE'), ('n', '4'), ('b', 'MAÑANA')],
   prod=dict(marca='TOPPER', nombre='Zapatillas Umpire', tienda='Topper', ahora=49900, antes=109900, pct=55, busqueda='zapatillas topper umpire', colores=['#1f2a44', '#ffffff']),
   hablado="cuarenta y nueve mil novecientos", pcth="cincuenta y cinco", prod_voz="Zapatillas Topper Umpire",
   s=["Todos entrenan de noche... menos yo. Esta noche, hay cancha.",
      "El de amarillo, zapatillas nuevas. El de celeste, también. Y yo, en ojotas.",
      "Así no piso ni la línea.",
      "Hasta que mi amigo me frena: pará, mirá esto.",
      None,
      "Me las pongo... y cruzo la cancha como un rayo.",
      SH7,
      "Pero cae un rayo... y el encapuchado me mira. Parte cuatro, mañana."],
   desc="Entrenar de noche en ojotas 🌙⚡ Cae un rayo y el encapuchado me mira. Parte 4 mañana. Precio del 27/12, verificalo en Radar antes de comprar."),
 4: dict(preset='lluvia', world='calle', goal=("SKATE", '#101820', '#ffffff', '#ff3df0', 'SALIDA'), hook='ball', rain=1, dust=0, parade=['p4', 'p5'],
   shoe=(0x2b2b2b, 0xff3df0, 0xe8e8e8), pants=0x3a4a6a, end=[('a', 'PARTE'), ('n', '5'), ('b', 'MAÑANA')],
   prod=dict(marca='DC SHOES', nombre='Zapatillas Dc Stag Rs', tienda='Vaypol', ahora=75199, antes=159998, pct=53, busqueda='zapatillas dc stag rs', colores=['#222222', '#e8e8e8']),
   hablado="setenta y cinco mil ciento noventa y nueve", pcth="cincuenta y tres", prod_voz="Zapatillas DC Stag RS",
   s=["Todos salen aunque llueva... menos yo. Hoy, ni paraguas tengo.",
      "El de verde, zapatillas nuevas. El de negro y naranja, también. Y yo, en ojotas.",
      "Con este charco, me hundo hasta los tobillos.",
      "Hasta que mi amigo llega empapado: esperá, mirá esto.",
      None,
      "Me las pongo... y paso por los charcos sin parar.",
      SH7,
      "Pero algo gigante rueda hacia mí... Parte cinco, mañana."],
   desc="Lluvia, charcos y yo en ojotas 🌧️👟 Algo gigante viene rodando... Parte 5 mañana. Precio del 27/12, verificalo en Radar antes de comprar."),
 5: dict(preset='atardecer', world='calle', goal=("CANASTA", '#2a1a05', '#ffd23f', '#ff9a00', 'SALIDA'), hook='perfume', rain=0, dust=.6, parade=['doc', 'cop'],
   shoe=(0x1a3fb5, 0xffd23f, 0x101a3a), pants=0x4a5a8a, end=[('y', 'SERIE TRES:'), ('y', 'PERFUMES'), ('b', 'MAÑANA')],
   prod=dict(marca='UNDER ARMOUR', nombre='Zapatillas de Basketball Curry Splash 25 Unisex', tienda='Under Armour', ahora=79999.6, antes=199999, pct=60, busqueda='zapatillas curry splash 25', colores=['#1a3fb5', '#ffd23f']),
   hablado="ochenta mil", pcth="sesenta", prod_voz="Zapatillas de básquet Curry Splash veinticinco",
   s=["Todos encestan... menos yo. Hoy, el partido final de la serie.",
      "La doctora, zapatillas nuevas. El policía, también. Y yo, en ojotas.",
      "Así no salto ni un escalón.",
      "Hasta que mi amigo me dice: no te rindas, mirá esto.",
      None,
      "Me las pongo... y vuelo hasta la canasta. Doble.",
      SH7,
      "Pero el encapuchado levanta algo que brilla... Serie tres: perfumes. Mañana."],
   desc="El partido final de la serie 2 🏀👟 Y el encapuchado levanta algo que brilla... Serie 3: perfumes, mañana. Precio del 27/12, verificalo en Radar antes de comprar."),
}
T = [(0, 5.2), (5.2, 11.0), (11.0, 14.0), (14.0, 18.0), (18.0, 30.0), (30.0, 34.5), (34.5, 37.5), (37.5, 42.0)]
SEE = ["Plano cerrado del protagonista (campera navy, ojotas) mientras los demás calientan; corte al arco de meta.",
       "Desfile: dos personajes posan con zapatillas brillantes; plano a los pies del protagonista en ojotas.",
       "Protagonista solo, mira al piso y suspira.", "Llega el amigo ninja con el celular y se lo muestra.",
       "Pantalla de Radar con el producto, precio actual y descuento; inserto del protagonista con ojos brillantes.",
       "Flash: aparecen las zapatillas nuevas; sprint hasta la meta, rompe la cinta.",
       "Protagonista en la meta; cartel Radar: verificá el precio en la web.", "Gancho final con el encapuchado; fundido y cartel de la siguiente parte."]
for n, c in CAPS.items():
    d = os.path.join(H, f'cap{n}'); os.makedirs(os.path.join(d, 'montaje'), exist_ok=True); p = c['prod']
    pr = f"{p['ahora']:,.0f}".replace(',', '.')
    s = list(c['s']); s[4] = f"Entro a Radar de Ofertas. {c['prod_voz']}, en {p['tienda']}. Precio actual: {c['hablado']} pesos. Menos {c['pcth']} por ciento."
    voz = ' '.join(s)
    shots = []
    for i, ((a, b), nar) in enumerate(zip(T, s)):
        shots.append({"id": i + 1, "t0": a, "t1": b, "se_ve": SEE[i], "narracion": nar, "subtitulo": nar.upper().replace('...', '...')})
    g = {"titulo": f"Serie 2 Cap {n}: {s[0]}", "duracion_s": 42, "estilo": c.get('ambiente', c['preset']),
         "producto": {"nombre": p['nombre'], "tienda": p['tienda'], "precio_actual": p['ahora'], "precio_antes": p['antes'], "pct": p['pct'], "fecha": "27/12", "fuente": "Radar (data/ropa.json) 27/12"},
         "gancho_inicial": s[0], "gancho_final": s[7], "shots": shots}
    json.dump(g, open(os.path.join(d, 'guion.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    open(os.path.join(d, 'voz.txt'), 'w', encoding='utf8').write(voz)
    open(os.path.join(d, 'guion.md'), 'w', encoding='utf8').write(f"# Serie 2 · Cap {n} — {p['nombre']} ({p['tienda']}, ${pr}, -{p['pct']}%, antes ${p['antes']:,.0f})\nPreset: {c['preset']} · mundo: {c['world']} · gancho final: {c['hook']}\n\n" + '\n'.join(f"{t0:>4}-{t1:<4} {x}" for (t0, t1), x in zip(T, s)) + "\n")
    open(os.path.join(d, 'descripcion.txt'), 'w', encoding='utf8').write(f"TIKTOK / INSTAGRAM (descripcion, 5 hashtags):\n{c['desc']} {HASH}\n\nLink: va en el primer comentario (Instagram) o en la bio (TikTok). Precio actual de {p['nombre']} en {p['tienda']}: ${pr} (-{p['pct']}%, antes ${p['antes']:,.0f}) al 27/12 -> VERIFICAR antes de publicar.\n".replace('$79.999.6', '$80.000'))
    sh = c['shoe']; gl = c['goal']
    js = f"""{{preset: '{c['preset']}', world: '{c['world']}', hook: '{c['hook']}', rain: {c['rain']}, dust: {c['dust']}, pants: 0x{c['pants']:06x},
  goal: {{text: '{gl[0]}', bg: '{gl[1]}', fg: '{gl[2]}', glow: '{gl[3]}', start: '{gl[4]}'}}, shoe: {{color: 0x{sh[0]:06x}, glow: 0x{sh[1]:06x}, sole: 0x{sh[2]:06x}}},
  parade: {json.dumps(c['parade'])}, endCard: {json.dumps([list(x) for x in c['end']], ensure_ascii=False)},
  producto: {json.dumps(p, ensure_ascii=False)}}}"""
    open(os.path.join(d, 'montaje', f'cap{n}.html'), 'w', encoding='utf8').write(f"""<!doctype html><meta charset="utf-8"><title>Serie 2 Cap {n} - {p['nombre']}</title>
<script type="importmap">{{"imports":{{"three":"../../../../node_modules/three/build/three.module.js","three/addons/":"../../../../node_modules/three/examples/jsm/"}}}}</script>
<script type="module">
import {{buildCap}} from '../../common.js';
await buildCap({js});
</script>
""")
    print(n, len(voz.split()), 'palabras')
