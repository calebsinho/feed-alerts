# Ficha de datos: "Mito vs realidad" (descuentos)

**Fuente:** `radar-perfumes/data/precios.db`. **Fechas:** una sola foto, 30/11/2026 (dos corridas del scraper entre las 07:46 y las 08:10 UTC). Cada producto tiene UNA fila de precio, así que **no hay historial**: no se puede decir si el precio de lista subió o bajó entre fechas.

## Límites
- "Descuento" = 1 − precio / precio_lista, donde precio_lista es el que informa cada tienda. No se infiere si ese precio de lista es "real" o "inflado".
- 847 productos figuran como no disponibles; están incluidos en los totales.
- Son 12 tiendas y 5 categorías, no el mercado completo. Los números valen para esta base, a esa fecha.

## Cifras (14.938 productos)
| Dato | Valor |
|---|---|
| Con descuento (lista > precio) | 6.022 (40,3 %) |
| A precio de lista (lista = precio) | 8.916 (59,7 %) |
| Descuento ≥ 30 % | 3.121 (20,9 % del total) |
| Descuento ≥ 40 % | 1.718 (11,5 %) |
| Descuento ≥ 50 % | 1.034 (6,9 %) |
| Descuento ≥ 60 % | 272 (1,8 %) |
| Descuento ≥ 70 % | 2 |
| Mediana del descuento (solo los que tienen) | 30,0 % |

## Por categoría (total / con descuento / mediana)
tecnología 1.721 / 1.392 (81 %) / 20,0 % · electro 870 / 656 (75 %) / 16,4 % · maquillaje 5.392 / 2.226 (41 %) / 35,0 % · ropa 5.017 / 1.266 (25 %) / 34,5 % · perfumes 1.938 / 482 (25 %) / 30,0 %

## Por tienda (total / con descuento / mediana)
sporting 3.520 / 797 / 30,0 % · simplicity 2.006 / 695 / 40,0 % · farmacity 1.850 / 866 / 40,0 % · pigmento 1.728 / 531 / 30,0 % · grid 1.497 / 469 / 40,0 % · oncity 1.340 / 1.118 / 16,5 % · rouge 1.100 / 448 / 15,0 % · carrefour 720 / 528 / 18,6 % · beauty24 403 / 84 / 50,0 % · cetrogar 268 / 209 / 16,8 % · naldo 263 / 193 / 28,0 % · juleriaque 243 / 84 / 10,0 %

## Consultas usadas
```sql
SELECT count(*) FROM productos;                         -- 14938
SELECT min(fecha),max(fecha),count(DISTINCT fecha) FROM precios;
SELECT count(*) FROM (SELECT producto_id FROM precios GROUP BY producto_id HAVING count(*)>1); -- 0 (sin historial)
-- base de todos los cálculos:
SELECT p.tienda,p.categoria,pr.precio,pr.precio_lista,p.disponible
FROM productos p JOIN precios pr ON pr.producto_id=p.id;
-- descuento = 100*(1-precio/precio_lista) si precio_lista>precio y precio>0; medianas y umbrales en Python (statistics.median)
```

## Guiones
`/tmp/r3/bN.txt` (4 guiones): 01 "todo en oferta" · 02 "todos al 50 %" · 03 "en tecnología nunca hay descuento" · 04 "descuentos de más del 70 %". Cada uno aclara "datos del 30 de noviembre" y no juzga si el precio es bueno.

## Cómo mostrarlo
Composición de cifra grande: número gigante animado (contador) en el centro con la etiqueta debajo; sello MITO tachado y REALIDAD en verde; barra de proporción (p. ej. 40 de cada 100) y pie "Datos del 30/11 · base del Radar". Reusar el contador/estilo de Ranking.tsx.
