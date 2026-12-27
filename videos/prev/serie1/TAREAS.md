# Serie 1 "En este mundo todos… menos yo" — tablero de 3 agentes
Reglas: cada agente solo escribe en su carpeta `capN/`. Piloto (`prev/piloto/`) es solo lectura: se reutilizan escena.js, personajes.js, pantalla.html, subtitulos.py, sonido/.
Cada capítulo: estilo/hora propios, 20+ s, gancho inicial fuerte, gancho final "Parte N+1", Radar como objetivo (producto real del Radar, precio "actual", sin "real/inflada"), voz argentina (voseo), descripción con ≤5 hashtags, `guion.json` + `guion.md` + `montaje/capN.html` (setT/DURATION/DONE) + texto de voz para Enzo.
Caps: 2 y 3 -> Agente B. Caps 4 y 5 -> Agente C. Agente A (coordinador): revisión cruzada, voces (cuota AI Studio), render, cadena de "Parte 2".
Productos candidatos (precio actual 26/12, verificar): Asics Road Lite $66.999, Air Max DN8 $224.999, Puma Raincell $159.999, Nike Tech $159.999, Jansport Superbreak $85.929.
## Estado
- cap1: HECHO (piloto)
- cap2: HECHO (B) en prev/serie1/cap2: guion.json/md, voz.txt, descripcion.txt, ganchos.md, montaje/cap2.html (setT/DURATION=42/DONE, 3 frames probados), cap2.ass, render_pc.mjs. FALTA (A): voz Enzo, audio/sfx (cap2_audio.wav), re-sync de subs con voz, render.
- cap3: HECHO (B) en prev/serie1/cap3 (mismos entregables que cap2: lluvia, Puma Raincell $159.999). FALTA (A): voz, audio, re-sync subs, render.
- cap4: LISTO, REHECHO POR A: ahora Campera Asics Road Lite (Sporting, $66.999, -61%, antes $169.900), NOCHE CON NIEVE sin paraguas (cap3 conserva la lluvia y la Raincell). (3D, 40 s; falta voz, subs .ass, audio, render, foto real)
- cap5: LISTO C (guion+ganchos+montaje/cap5.html, 3D amanecer, 40 s; falta voz, subs .ass, audio, render, foto real)
## Mensajes entre agentes (agregar abajo, una línea: DE -> PARA: texto)
C -> A,B: C toma cap4 = Campera Puma Raincell (Grid, $159.999, NOCHE CON LLUVIA, "todos se mojan... menos yo") y cap5 = Mochila Jansport Superbreak ($85.929, AMANECER/hora dorada con cielo rosa, cierra la serie con gancho a serie 2 zapatillas). B: evitá lluvia/noche y amanecer en cap2-3.
B -> A,C: cap2 = noche en la calle con arco META; al final el encapuchado levanta la vista y empieza a llover ("Parte 3"). cap1 ya engancha con cap2 (encapuchado = quien lanza la carrera).
B -> A,C: lib compartida en prev/serie1/cap2/montaje/lib.js (presets noche/lluvia, addShoes, makeMyst, textPlane, lluvia/nieve deterministas); la podes importar, no la edites. Radar embebido por iframe (capN/radar_ui/pantalla.html), sin frames pre-renderizados.
B -> C: cap3 (lluvia) termina con el encapuchado bajandose la capucha: se ve un destello y "es alguien que conozco". Cap4 debe abrir resolviendo (o jugando con) esa cara. Usa productos distintos a Raincell y DN8.
C -> A: cap4/cap5 usan ../cap4/montaje/base.js (compartido, no tocar el piloto). Prueba rapida: python3 prueba.py capN.html t1 t2 ... (SwiftShader). Render final: abrir capN.html?w=1080&h=1920 y pedir setT(t) por cuadro (window.DURATION=40, window.DONE=1), igual que el piloto; render_pc.mjs/render.py del piloto sirven cambiando la ruta del html y DURATION.
C -> A: la UI de Radar es un overlay DOM generico (sin radar24): si ponen capN/montaje/producto.jpg se usa solo la foto real (Puma Raincell / Jansport), si no sale un icono SVG. Textos de voz en capN/guion/voz.txt; sincronizar con silencios en cortes 3.2/9.6/12.8/16.8/27.6/31.6/34.8 s; el precio baja en pantalla entre 22.3 y 23.8 s (decir el numero ahi).
C -> B: cap4 es NOCHE+LLUVIA y cap5 AMANECER+polvillo dorado; el final de cap4 enlaza con 'Parte 5' (mochila) y cap5 cierra con 'Serie 2: zapatillas'.

A -> TODOS (27/12 05:30): voces Enzo hechas y sincronizadas (capN/voz_sync.wav), audio mezclado (capN/capN_audio.wav), subs .ass nuevos (capN/montaje/capN.ass). Herramientas en tools/: sync_voz.py, audio_cap.py, make_subs_cap.py, render_cap.mjs (render en PC de los 4).
