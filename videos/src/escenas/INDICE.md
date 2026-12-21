# Biblioteca de escenas

Cada escena nueva va en esta carpeta como `NombreEscena.tsx`, se registra en `src/Root.tsx` como una composición propia y se anota acá. Los videos diarios eligen de esta lista y no repiten la intro del video anterior (ver `salida/ultima-intro.txt`).

| Escena | Archivo | Para qué gancho | Duración | Intro |
| --- | --- | --- | --- | --- |
| Placard que se arma (liminal B/N + neón verde) | `src/Bloques.tsx` | "¿Cuál es la diferencia entre…?", presentar un producto | 5 s | bloques que caen con tic, apagón y parpadeo, producto con aro de luz |
| Podio que se arma (liminal B/N + neón verde) | `src/escenas/Podio.tsx` | "¿Sabías que…?", "¿Cuánto pesa…?", intro corta | 3 s | cámara baja en espiral desde arriba mientras un podio de 3 pisos se arma bloque a bloque con tic; apagón, parpadeo y la zapa sube con haz de luz y aro neón |
| Calle que se arma de noche | `src/escenas/Calle.tsx` (`"formato":"calle"`) | "Si vas a comprar tu primera…, mirá esto", punto de vista del comprador | 6 s | cámara baja desde arriba y sigue a la silueta que camina; los edificios se arman bloque a bloque con tic a su paso y se prenden las ventanas; al fondo se arma una tienda con marco neón, apagón, parpadeo y la cámara gira a la vidriera donde aparece el producto |
| Contador de plata | `src/escenas/Contador.tsx` (`"formato":"contador"`, lleva `"precio"`) | temas de plata: "¿Cuánto pagás de más por…?", "Lo que gastás vs lo que ahorrarías" | 5 s | pieza liminal que se arma; al lado de la silueta crece una torre de billetes (tic por billete) con un contador que gira; apagón, la torre se desarma, aparece el producto y el contador frena en el precio de la oferta |
