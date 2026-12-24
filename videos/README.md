# Videos de reps finds

Plantilla de Remotion que arma un video vertical (1080x1920, 24 fps) a partir de una oferta: producto flotando en una escena oscura con luz lateral, brillo que barre, sombra y reflejo, fondo desenfocado, cámara con vaivén, grano, viñeta, color con contraste, textos con resorte, contador de precio, "Find #N", llamado al canal y final en loop. Trae efectos de sonido propios (generados, sin derechos) y lugar para tu voz.

## Instalar en la notebook (Windows)

1. Instalá [Node.js](https://nodejs.org) (versión LTS) y [Python](https://www.python.org) (tildá "Add to PATH").
2. Abrí una terminal en esta carpeta (`feed-alerts\videos`) y corré:
   ```
   npm install
   pip install pillow numpy requests
   ```
3. Opcional, para recortar cualquier fondo con IA local (la primera vez baja un modelo de ~170 MB):
   ```
   pip install rembg
   ```

## Hacer un video

1. Armá el JSON de la oferta (ver abajo) y guardalo en `ofertas\`, por ejemplo `ofertas\find-2-es.json`.
2. Renderizá:
   ```
   node render.mjs ofertas\find-2-es.json
   ```
   El video queda en `salida\find-2-es.mp4`. Un video de 16 s tarda unos minutos.
3. Opciones:
   - `--voz voz.mp3`: agrega tu voz (grabada o de texto a voz).
   - `--blur`: desenfoque de movimiento real. Se ve más de cine pero tarda unas 6 veces más.
4. Para ver y retocar en vivo: `npm run estudio` (abre el navegador).

La música no va en el video: agregala al subirlo en TikTok, desde la librería comercial (Commercial Music Library).

## Estilo dibujo animado: comparación

`ofertas/comparacion-es.json` arma un video de 15,5 s en estilo dibujo animado: la cámara baja del cielo a una ciudad con el gancho, se mete por una ventana a un espacio negro con dos productos en pedestales (VS), el segundo se multiplica con contador de precio, la respuesta sale con confeti y vuelve al cielo para el loop.

```
node render.mjs ofertas\comparacion-es.json
```

Para probar solo un pedazo (por ejemplo los primeros 3 segundos):

```
npx remotion render src/index.ts Comparacion salida\prueba.mp4 --frames=0-79 --props=ofertas\comparacion-es.json
```

## Estilo 3D por bloques (estante que se arma)

Escena 3D real (three.js) con bordes de neón y brillo: un estante se arma bloque a bloque con un "tic" por bloque, se pinta, se apaga, parpadea, se prende y aparece el producto arriba, con una ciudad de fondo y subtítulo tipo karaoke. Dura 5 s.

```
npx remotion render src/index.ts Bloques salida\estante.mp4 --gl=angle --props="{\"hook\":\"Tu pregunta\",\"find_n\":3,\"fotoArchivo\":\"producto-3.png\"}"
```

`--gl=angle` usa tu placa (RTX 4050). En la nube sin placa tardó 6,7 min para 5 s; en tu notebook tendría que ser mucho más rápido.

## Usarla con el otro Claude

1. Pegale el prompt maestro del doc "Reps Finds: prompt maestro para videos" y abajo el aviso del canal (título, precio, link de la foto).
2. Pedile: "Devolveme solo el JSON para Remotion, uno en español y uno en inglés". Tiene que tener esta forma:

```json
{
  "idioma": "es",
  "find_n": 2,
  "hook": "¿Cuánto pagarías por esto?",
  "hook_b": "Esto bajó hoy",
  "precio_antes": "",
  "precio_ahora": "18.50",
  "moneda": "US$",
  "producto": "Buzo oversize gris",
  "modelo": "Jordan 4 Bin23",
  "mostrar_modelo": false,
  "foto": "https://TIENDA.x.yupoo.com/albums/123456?uid=1",
  "voz_texto": "Texto que va a decir la voz",
  "escenas": [
    { "desde_s": 0, "hasta_s": 2.6, "tipo": "3d", "texto": "¿Cuánto pagarías por esto?", "camara": "base", "sfx": "golpe" },
    { "desde_s": 2.6, "hasta_s": 5, "tipo": "3d", "texto": "Tela pesada", "camara": "acercar", "sfx": "whoosh" },
    { "desde_s": 5, "hasta_s": 8, "tipo": "precio", "texto": "Salió solo", "camara": "alejar" },
    { "desde_s": 8, "hasta_s": 11, "tipo": "cta", "texto": "Todas las ofertas en el canal: link en el perfil", "camara": "paneo", "sfx": "pop" }
  ],
  "cta": "Todas las ofertas en el canal: link en el perfil",
  "color_acento": "#FFD400"
}
```

- `tipo`: `3d` (producto con texto), `precio` (contador de precio; si hay `precio_antes` lo tacha y baja hasta `precio_ahora`, si no sube desde 0) y `cta` (llamado al canal).
- `camara`: `base`, `acercar`, `alejar`, `girar`, `paneo`, `detalle`.
- `sfx`: `whoosh`, `pop`, `caja`, `golpe`, `ninguno`.
- `foto`: lo mejor es pegar el link del álbum de Yupoo del aviso (botón "Ver álbum en Yupoo"): la plantilla baja sola la primera foto, igual que el bot, y le saca el fondo. También sirve una foto guardada en tu compu (`"C:\\Users\\vos\\Downloads\\foto.jpg"`) o el link directo a una foto (si es de Yupoo, agregá `"referer": "https://TIENDA.x.yupoo.com/"`). Usá la foto real del álbum, no fotos oficiales de la marca: así se ve lo que de verdad llega.
- `modelo` y `mostrar_modelo`: con `true` muestra el nombre del modelo debajo de "Find #N". Con `false` no aparece. Mostrar marcas sube el riesgo de que TikTok borre el video: decidís vos.
- **Regla actual (dic 2026): se muestran los modelos con logo.** Usá `"mostrar_modelo": true` con el nombre del modelo (ej. "Jordan 4 Black Cat", "Balenciaga Track LED", "LV Trainer") y la foto del álbum tal como viene, sin tapar el logo. Modelos prioritarios: Jordan 3, 4, 5 y 11; Balenciaga Track y Track LED; Nike Air Force 1 y TN; LV Trainer y LV Skate; prendas de diseñador (Rick Owens, Maison Margiela). Si llega un aviso o bajan un video, se vuelve a `false` y se dejan de mostrar logos.
- La duración del video sale del `hasta_s` más alto.

3. Guardá cada JSON en `ofertas\` y corré `node render.mjs` con cada uno.

## Archivos

- `src/Find.tsx`: la escena y la animación.
- `recortar.py`: saca el fondo de la foto.
- `render.mjs`: recorta, renderiza y guarda.
- `public/sfx/`: efectos de sonido.
- `ofertas/ejemplo-es.json` y `ejemplo-en.json`: ejemplo con la oferta de unas zapatillas (US$ 20,32) del bot. La foto de ejemplo es un dibujo de muestra.

## Tanda de videos completos (intro + precio + voz)

`tanda.mjs` renderiza varios videos de una: la intro 3D (Podio, Bloques, Calle o Contador), la parte del precio y el CTA, los une con un destello blanco (sin corte en negro) y mezcla la voz del narrador.

```
git pull
npm install
node tanda.mjs ofertas/tanda1/tanda.json
```

En Windows usa la placa (`--gl=angle`) por defecto. Los videos quedan en `salida\`. Para uno solo: `--solo=af1-podio-en`.

La etiqueta "FIND #N" ya no aparece: solo se muestra si el JSON tiene `"mostrar_find": true`. La parte del precio tiene un golpe de zoom con tic cada 0,75 s para que haya un cambio con sonido cada 0,5 a 1 s.

## Videos de situación del Radar de Ofertas (composición "Radar")

Dibujo animado 2D (no necesita placa): un personaje con un problema, el radar encuentra la oferta, cae el descuento y final feliz con llamado al perfil. Seis partes que siguen a la voz: contexto, precio de lista, el radar lo encuentra, el descuento, final y CTA.

1. `git pull` y `npm install`.
2. Generá la voz (Enzo, Google AI Studio) con los textos de `ofertas/radar1/voces.txt`: un audio por video, guardado como `public/voz-<nombre>.wav` (ej. `public/voz-radar-01-samsung.wav`).
3. Renderizá la tanda:
   ```
   node radar.mjs ofertas/radar1/lista.json
   ```
   Para uno solo: `--solo=radar-01-samsung`. Sin voz renderiza igual, con tiempos estimados. Con voz, `radar.mjs` estira o achica cada parte a la duración real del audio.
4. Los videos quedan en `salida\`. Las descripciones están en `ofertas/radar1/descripciones.txt`.

Los precios son del 30/11 (se ven en pantalla como "Precio del 30/11"): verificalos en la web antes de publicar. Para armar otro video copiá un JSON de `ofertas/radar1/`, cambiá los datos y la foto (`public/radar/`) y agregalo a `lista.json`.
