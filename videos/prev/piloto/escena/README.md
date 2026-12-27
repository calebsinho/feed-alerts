# Escenario del piloto (pueblito)

Archivos: `escena.js` (módulo ES), `prueba.html` (demo), este README.

## Uso
Necesita un importmap con `three` y `three/addons/` (ver `prueba.html`) y el symlink `prev/k` -> /home/claude/kenney.

```js
import * as THREE from 'three';
import {buildScene, getAnchors} from './escena.js';
const S = await buildScene(THREE, scene, {renderer, camera, kenney:'../../k/', width:720, height:1280, preset:'dia'});
S.setPreset('atardecer');          // 'dia' | 'atardecer'
S.setCam('calle_frente', t);       // calle_frente, calle_alta, plaza, plaza_alta, vereda_tienda, aerea (o poné tu propia cámara)
S.render(t);                       // actualiza nubes/fuente y dibuja con bloom + viñeta + tono
const A = S.getAnchors();          // = getAnchors(); {x,y,z,ry,pos:Vector3}
```
`helpers`: `renderer`, `camera`, `kenney` (URL a la carpeta de packs, default `../../k/`), `width/height`, `preset`, `shadowRes` (4096), `shopName` ('TIENDA'), `seed`.
Retorna: `{root, anchors, getAnchors, setPreset, setCam, cams, update(t), render(t), composer, sun, hemi, setShadowCenter(x,z), houses}`.
Si usás tu propio render, llamá `S.update(t)` y renderizá con `S.composer.render()`.
Escala: U=6 (personajes Kenney a `0.15*6`). Al ser un solo `Group` (`S.root`) podés moverlo/ocultarlo.

## Layout (x derecha, z hacia la cámara de calle_frente)
Calle principal en x=0 de z=+38 a z=-44 (calzada x ±3, veredas x ±3..8.6). Plaza circular centrada en z=-60 (radio 16) con fuente, 6 bancos, farolas y canteros. 8 casas sobre la calle (x ±17.5), 2 en la plaza y 1 de fondo. Tienda con toldo y letrero en la casa derecha de z=-18. 4 autos estáticos procedurales, farolas del kit, cercas, canteros, árboles, colinas, nubes que se mueven y sol.

## Anchors (ry = rotación Y para que el personaje mire hacia la calle/centro; 0 mira a +z)
calle_inicio, calle_medio, calle_fin, cruce_centro, vereda_izq/der, vereda_izq_cerca/der_cerca, esquina_plaza_izq/der,
vereda_tienda (+_izq/_der), puerta_tienda, casa1..8_puerta, plaza_centro, plaza_frente, plaza_izq, plaza_der, plaza_fondo, fuente, banco_1..N (con y de asiento), auto_rojo.

## Notas
- Sombras de sol 4096 (cubre ±68 m); para tomas cercanas usá `setShadowCenter(x,z)`.
- Colores rotos de nature-kit se arreglan por material en `fixMat`. Evitá arbustos que no sean `plant_bushLarge`.
- Atardecer prende farolas (emisivo + PointLights) y sol bajo a contraluz.
