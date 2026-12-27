#!/usr/bin/env python3
"""Subtitulos estilo TikTok (palabra por palabra, resaltado) -> .ass + PNG de prueba.
Uso: python3 subtitulos.py entrada.json [salida_base]   (default: salida_base = entrada sin .json)
Entrada: [{"t0":0.0,"t1":1.8,"texto":"Mirá esta campera"}, ...]   (segundos)
Salida : <base>.ass  y  <base>_test.png (1080x1920, fondo de prueba con zonas seguras dibujadas)
Opciones: --fuente "Archivo Black"  --color-resalte FFE600  --sin-png  --estricto (falla si hay avisos)
Valida ortografia/tildes (rioplatense) y que ninguna palabra quede cortada; si hay ERRORES no genera nada.
"""
import sys, json, re, subprocess, os, unicodedata

W, H = 1080, 1920
# Zonas seguras TikTok (px sobre 1080x1920): abajo ~ 480 (descripcion/botones), derecha ~ 150 (iconos), arriba ~ 160
SAFE = dict(top=160, bottom=500, left=70, right=150)
FONT = "Archivo Black"; SIZE = 124; HILITE = "FFE600"   # hex RGB
MAX_CHARS_LINEA = 14; MAX_PALABRAS_PAGINA = 3

# ---------- Verificacion ortografica (espanol argentino) ----------
# Palabras SIN tilde que casi siempre deben llevarla (no ambiguas). Clave sin tilde -> correcta
TILDES = {w: c for w, c in [
 ("tambien","también"),("ademas","además"),("aqui","aquí"),("ahi","ahí"),("alli","allí"),("asi","así"),("despues","después"),
 ("rapido","rápido"),("rapida","rápida"),("facil","fácil"),("dificil","difícil"),("ultimo","último"),("ultima","última"),
 ("unico","único"),("unica","única"),("dia","día"),("dias","días"),("camara","cámara"),("telefono","teléfono"),
 ("energia","energía"),("categoria","categoría"),("descripcion","descripción"),("informacion","información"),
 ("atencion","atención"),("promocion","promoción"),("promociones","promociones"),("comision","comisión"),("direccion","dirección"),
 ("ubicacion","ubicación"),("opcion","opción"),("seccion","sección"),("tecnologia","tecnología"),("ropa","ropa"),
 ("mas","más*"),("cuanto","cuánto*"),("cuantos","cuántos*"),("donde","dónde*"),("cuando","cuándo*"),
 
 ("quien","quién*"),("precio","precio"),("ahorras","ahorrás"),("tenes","tenés"),
 ("queres","querés"),("podes","podés"),("sos","sos"),("fijate","fijate"),
 ("segui","seguí"),("segui","seguí"),("vos","vos"),
 ("descubri","descubrí"),("hoy","hoy"),
 ("util","útil"),("movil","móvil"),("musica","música"),("pagina","página"),("numero","número"),("codigo","código"),
 ("limite","límite"),("minimo","mínimo"),("maximo","máximo"),("ultimos","últimos"),("pais","país"),("ingles","inglés"),
 ("espanol","español"),("anos","años"),("nino","niño"),("diseno","diseño"),
 ("segun","según"),("tendria","tendría"),("habia","había"),("pense","pensé"),("pelicula","película"),("exito","éxito"),
 ("pelicula","película"),("basico","básico"),("economico","económico"),("electronico","electrónico"),
]}
# '*' = ambigua: solo AVISO (puede ser correcta sin tilde segun contexto). Sin '*' = ERROR si aparece sin tilde.
OK_SIN_TILDE = {"ropa","precio","sos","vos","hoy","fijate","tendria"}  # palabras correctas tal cual (por si estan en la lista)
TUTEO = {"tienes":"tenés","quieres":"querés","puedes":"podés","eres":"sos","haces":"hacés","ahorras":"ahorrás",
         "mira":"mirá","compra":"comprá","entra":"entrá","corre":"corré","aprovecha":"aprovechá","fijate":"fijate",
         "ven":"vení","pon":"poné","dime":"decime","tu":"tu (voseo: vos/tu ok)"}
PRODUCTO = {  # datos del piloto: si aparecen, deben escribirse EXACTO
 "yankees":"Yankees","grid":"Grid","mlb":"MLB"}

def sin_tilde(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')

def validar(items):
    errs, avisos = [], []
    prev_end = 0
    for i, it in enumerate(items):
        ref = f"[{i}] «{it.get('texto','')}»"
        for k in ('t0', 't1', 'texto'):
            if k not in it: errs.append(f"{ref}: falta '{k}'")
        if errs and any(f"[{i}]" in e for e in errs): continue
        t0, t1, tx = float(it['t0']), float(it['t1']), it['texto']
        if t1 <= t0: errs.append(f"{ref}: t1 <= t0")
        if t0 < prev_end - 1e-6: avisos.append(f"{ref}: se superpone con el subtitulo anterior")
        prev_end = max(prev_end, t1)
        if '  ' in tx or tx != tx.strip(): errs.append(f"{ref}: espacios dobles o sobrantes")
        if tx.count('¿') != tx.count('?') : errs.append(f"{ref}: ¿ ? desbalanceados")
        if tx.count('¡') != tx.count('!') : errs.append(f"{ref}: ¡ ! desbalanceados")
        if re.search(r'[^\w\sáéíóúüñÁÉÍÓÚÜÑ¿?¡!.,:;%$()\-–—+/"\'…↗0-9]', tx): avisos.append(f"{ref}: caracter raro (puede no verse en la fuente)")
        if re.search(r'\b(\w+)\s+\1\b', tx, re.I): avisos.append(f"{ref}: palabra repetida seguida")
        nfc = unicodedata.normalize('NFC', tx)
        if nfc != tx: errs.append(f"{ref}: tildes en forma descompuesta (NFD); usar caracteres normales")
        dur = t1 - t0; npal = len(tx.split())
        if npal / dur > 4.2: avisos.append(f"{ref}: muy rapido ({npal} palabras en {dur:.1f}s), cuesta leerlo")
        for w in re.findall(r"[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+", tx):
            lw = w.lower()
            if lw in OK_SIN_TILDE: continue
            if lw in TILDES and TILDES[lw] != lw:
                cor = TILDES[lw]
                if cor.endswith('*'): avisos.append(f"{ref}: '{w}' ¿falta tilde? ({cor[:-1]}) revisar contexto")
                else: errs.append(f"{ref}: '{w}' deberia ser '{cor}'")
            if lw in TUTEO and TUTEO[lw] != lw and lw not in ('tu',):
                avisos.append(f"{ref}: '{w}' es tuteo; en rioplatense: '{TUTEO[lw]}'")
            if lw in PRODUCTO and w != PRODUCTO[lw] and not (w.isupper() and len(w) > 3):
                errs.append(f"{ref}: '{w}' deberia escribirse '{PRODUCTO[lw]}'")
        # precios: formato $82.499 (punto de miles)
        for m in re.findall(r'\$\s?\d[\d.,]*', tx):
            if not re.fullmatch(r'\$\d{1,3}(\.\d{3})*', m): errs.append(f"{ref}: precio mal formateado '{m}' (usar $82.499)")
    return errs, avisos

# ---------- Armado de paginas (nunca parte una palabra) ----------
def paginas(palabras):
    """Agrupa palabras en paginas de <=3 palabras y <=2 lineas de <=MAX_CHARS_LINEA."""
    pags, cur = [], []
    def lineas(ws):
        ls, l = [], ''
        for w in ws:
            if l and len(l) + 1 + len(w) > MAX_CHARS_LINEA: ls.append(l); l = w
            else: l = (l + ' ' + w).strip()
        ls.append(l); return ls
    for w in palabras:
        t = cur + [w]
        if len(t) > MAX_PALABRAS_PAGINA or len(lineas(t)) > 2:
            pags.append(cur); cur = [w]
        else: cur = t
        if re.search(r'[.!?]$', w): pags.append(cur); cur = []
    if cur: pags.append(cur)
    return [p for p in pags if p]

def ass_t(s):
    cs = int(round(s * 100)); h, r = divmod(cs, 360000); m, r = divmod(r, 6000); sec, c = divmod(r, 100)
    return f"{h}:{m:02d}:{sec:02d}.{c:02d}"

def esc(w): return w.replace('\\', '').replace('{', '(').replace('}', ')')

def generar_ass(items, fuente=FONT, hl=HILITE):
    bgr = lambda rgb: rgb[4:6] + rgb[2:4] + rgb[0:2]
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: TikTok,{fuente},{SIZE},&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,1,0,1,10,5,2,{SAFE['left']},{SAFE['right']},{SAFE['bottom']+110},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ev = []
    for it in items:
        t0, t1 = float(it['t0']), float(it['t1'])
        palabras = it['texto'].split()
        pags = paginas(palabras)
        pesos = [max(len(re.sub(r'\W', '', w)), 2) for w in palabras]
        tot = sum(pesos); t = t0; idx = 0; tiempos = []
        for w, p in zip(palabras, pesos):
            d = (t1 - t0) * p / tot; tiempos.append((t, t + d)); t += d
        for pg in pags:
            ws = [esc(w) for w in pg]
            # saltos de linea: mismo criterio que paginas()
            for j, w in enumerate(pg):
                a, b = tiempos[idx + j]
                if j == len(pg) - 1: b = tiempos[idx + len(pg) - 1][1]
                partes, lin = [], 0
                lens = 0; rendered = ''
                l = ''
                for k, ww in enumerate(ws):
                    token = ww
                    col = hl if k == j else 'FFFFFF'
                    sz = r'\fscx112\fscy112' if k == j else r'\fscx100\fscy100'
                    seg = '{\\1c&H%s&%s}%s' % (bgr(col), sz, token)
                    if l and len(l) + 1 + len(ww) > MAX_CHARS_LINEA:
                        rendered += r'\N'; l = ww
                    else:
                        if rendered and not rendered.endswith(r'\N'): rendered += ' '
                        l = (l + ' ' + ww).strip()
                    rendered += seg
                # ultima palabra de la pagina se queda hasta que arranca la siguiente pagina
                ev.append(f"Dialogue: 0,{ass_t(a)},{ass_t(b)},TikTok,,0,0,0,,{{\\an2\\fad(0,0)}}{rendered}")
            idx += len(pg)
    return hdr + '\n'.join(ev) + '\n'

def verificar_corte(items):
    """Cada palabra del texto original debe aparecer completa y en orden dentro de las paginas."""
    errs = []
    for i, it in enumerate(items):
        pal = it['texto'].split()
        rec = [w for pg in paginas(pal) for w in pg]
        if rec != pal: errs.append(f"[{i}] paginado altero palabras: {pal} vs {rec}")
        if any(len(w) > MAX_CHARS_LINEA for w in pal): errs.append(f"[{i}] palabra mas larga que la linea ({MAX_CHARS_LINEA}): {[w for w in pal if len(w)>MAX_CHARS_LINEA]}")
    return errs

def png_prueba(items, ass, out_png):
    """Renderiza con libass sobre fondo gris con guias de zona segura, en el instante medio del 1er subtitulo."""
    from PIL import Image, ImageDraw
    bg = Image.new('RGB', (W, H), (70, 78, 90)); d = ImageDraw.Draw(bg)
    d.rectangle([SAFE['left'], SAFE['top'], W - SAFE['right'], H - SAFE['bottom']], outline=(0, 255, 0), width=4)
    d.rectangle([0, H - SAFE['bottom'], W, H], fill=(120, 40, 40))   # zona de UI de TikTok
    d.rectangle([W - SAFE['right'], 0, W, H], fill=(120, 40, 40))
    base = os.path.splitext(out_png)[0]; bg.save(base + '_bg.png')
    it = items[0]; t = (float(it['t0']) + float(it['t1'])) / 2
    # elegir el momento del evento con mas palabras visibles
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{t:.2f}', '-f', 'lavfi', '-i', f'color=c=0x464e5a:s={W}x{H}:r=25:d={t+1:.2f}',
           '-i', base + '_bg.png', '-filter_complex', f"[1:v]format=rgba[b];[0:v][b]overlay,ass='{ass}'", '-frames:v', '1', out_png]
    # simplificado: overlay del fondo y luego ass
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-t', f'{t+1:.2f}', '-r', '25', '-i', base + '_bg.png',
           '-vf', f"ass='{ass}'", '-ss', f'{t:.2f}', '-frames:v', '1', out_png]
    subprocess.run(cmd, check=True); os.remove(base + '_bg.png')

def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if not a: print(__doc__); sys.exit(1)
    fuente = FONT; hl = HILITE
    if '--fuente' in sys.argv: fuente = sys.argv[sys.argv.index('--fuente') + 1]; a.remove(fuente)
    if '--color-resalte' in sys.argv: hl = sys.argv[sys.argv.index('--color-resalte') + 1]; a.remove(hl)
    src = a[0]; base = a[1] if len(a) > 1 else os.path.splitext(src)[0]
    items = json.load(open(src, encoding='utf-8'))
    errs, avisos = validar(items); errs += verificar_corte(items)
    for e in errs: print('ERROR  ', e)
    for v in avisos: print('AVISO  ', v)
    if errs or ('--estricto' in sys.argv and avisos): print(f'\n{len(errs)} errores, {len(avisos)} avisos: NO se genero nada.'); sys.exit(2)
    ass = generar_ass(items, fuente, hl); open(base + '.ass', 'w', encoding='utf-8').write(ass)
    print(f'OK {len(items)} subtitulos, {len(avisos)} avisos -> {base}.ass')
    if '--sin-png' not in sys.argv:
        png_prueba(items, base + '.ass', base + '_test.png'); print('PNG:', base + '_test.png')

if __name__ == '__main__': main()
