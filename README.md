# Bot de ofertas de reps 🔥

Revisa cada ~10 minutos los posts nuevos de 161 subreddits de reps y te avisa por Telegram cuando encuentra ofertas.

| Emoji | Qué significa |
|---|---|
| 🐛 | Error de precio |
| 🌊 | Inundado / con fallas |
| 💸 | Precio bajo detectado |
| 🏷️ | Liquidación |
| 🔥 | Oferta / ganga |
| 🇨🇳 | Palabras en chino (特价, 清仓…) |
| ⏰ | Urgencia / restock |

Si el post menciona el precio anterior (`was ¥99 now ¥6.8`, `~~¥180~~ ¥45`, `retail $120 -> $15`, `¥299 → ¥9.9`), el aviso muestra:

> 💰 Antes: ~~¥99~~ → Ahora: **¥6.8** (-93%)

Una rebaja del 50% o más cuenta como oferta aunque el precio final no sea tan bajo. Los precios en otras monedas muestran su equivalente en dólares, con la tasa del día.

### Confianza de cada oferta
Cada aviso trae un porcentaje de confianza con los motivos:

| Emoji | Confianza |
|---|---|
| ⭐️ | 80% o más |
| 😁 | 70–79% |
| 😀 | 60–69% |
| 🙂 | menos de 60% |

Arranca en 50% y cada señal suma o resta 10%. Se calcula según:
- **El subreddit:** grande y moderado suma; compra-venta directa (BST) resta.
- **El autor:** una cuenta de menos de 30 días o con poco karma resta; una cuenta veterana suma.
- **Los links:** tiendas conocidas (Weidian, 1688, agentes) suman; dominios raros restan.
- **Señales de estafa:** "DM me", WhatsApp, PayPal F&F, cripto, etc. restan mucho.
- **Upvotes:** 10 o más suman.

Si la misma oferta aparece en varios subreddits, te avisa una sola vez.
Para no recibir las de baja confianza, subí `MIN_TRUST_PCT` en `config.py` (por ejemplo, `60` para recibir solo ⭐️, 😁 y 😀).

### Cómo se ve un aviso
```
[foto del producto]
🎯 LISTA DE DESEOS · lv skate
🌊💸 Flood LV Skate was ¥99 now ¥6.8
🌊 inundado o con fallas · 💸 precio bajo
r/FashionReps
💰 Antes: ¥99 (~US$13.94) → Ahora: ¥6.8 (~US$0.96) (-93%)
⭐️ Confianza 90% (muy alta)
   ↳ sub grande · link de tienda conocida · 25 upvotes
[🛒 CSSBuy] [🛒 KakoBuy] [🏪 Weidian]
[🔗 Ver post en Reddit]
```
Cada aviso explica sus emojis en la línea de abajo, en cursiva.

### Funciones
- **🎯 Lista de deseos:** si la oferta menciona algo de `WISHLIST` (en `config.py`) o lo que sumes con `/buscar`, llega marcada como prioridad.
- **🛒 Botones a tus agentes:** si el post tiene link de Weidian, Taobao, 1688 o CSSBuy, aparecen botones para abrirlo directo en CSSBuy y KakoBuy (`AGENTS` en `config.py`).
- **🖼️ Foto:** si el post tiene imagen, el aviso llega con la foto.
- **💵 Precio máximo:** `MAX_PRICE_USD` en `config.py` o `/max 20` desde Telegram. Las ofertas sin precio llegan igual.
- **📋 Resumen diario:** a partir de las 22 h (Argentina) te llega un resumen con las mejores ofertas del día, ordenadas por confianza y descuento.
- **💬 Comandos desde Telegram:** escribí `/` en el chat con el bot y te aparece el menú. El bot responde en su próxima vuelta (hasta ~10 minutos).

| Comando | Qué hace |
|---|---|
| `/ayuda` | Lista de comandos |
| `/emojis` | Qué significa cada emoji |
| `/pausa` · `/seguir` | Pausar o reanudar los avisos |
| `/buscar hoodie` · `/borrar hoodie` | Sumar o sacar de la lista de deseos |
| `/lista` | Ver la lista de deseos |
| `/max 20` | Solo ofertas de hasta US$20 (`/max 0` = sin límite) |
| `/confianza 60` | Solo ofertas con 60% de confianza o más |
| `/resumen` | Resumen del día ahora |
| `/estado` | Ver la configuración actual |

## 1. Crear el bot de Telegram (2 min)
1. En Telegram, abrí **@BotFather** → `/newbot` → elegí nombre y usuario.
2. Copiá el **token** que te da.
3. Mandale cualquier mensaje a tu bot nuevo.
4. Abrí en el navegador: `https://api.telegram.org/bot<TOKEN>/getUpdates`
   y copiá el número de `"chat":{"id": ...}` → ese es tu **chat id**.

## 2. Crear la app de Reddit (recomendado)
Reddit suele bloquear a GitHub Actions si no tenés credenciales.
1. Entrá a https://www.reddit.com/prefs/apps → **create app** → tipo **script**.
2. Redirect uri: `http://localhost:8080`.
3. Copiá el **client id** (debajo del nombre) y el **secret**.

> Si Reddit te pide aprobación para usar la API, el bot igual intenta sin credenciales, pero puede fallar con error 403/429.

## 3. Subirlo a GitHub
1. Creá un repo nuevo **público** (en privado, cada 10 minutos te pasás de los minutos gratis de Actions; si lo querés privado, cambiá el cron a `*/30 * * * *`) y subí todos estos archivos, incluida la carpeta `.github`.
2. En el repo: **Settings → Secrets and variables → Actions → New repository secret** y cargá:
   - `TELEGRAM_TOKEN`
   - `TELEGRAM_CHAT_ID`
   - `REDDIT_CLIENT_ID`
   - `REDDIT_SECRET`
3. **Settings → Actions → General → Workflow permissions** → marcá **Read and write**.
4. Pestaña **Actions** → *Bot de ofertas de reps* → **Run workflow** para probarlo.

La **primera corrida solo memoriza** los posts existentes (para no mandarte cientos de avisos viejos). Desde la segunda, te avisa de los nuevos.

## Personalizar
Todo está en `config.py`:
- `SUBREDDITS`: agregá o sacá subreddits.
- `CATEGORIES`: palabras **fuertes** (cuentan solas) y **débiles** (solo cuentan si hay un precio o un link de tienda).
- `STORES` / `PRODUCTS`: el post tiene que mencionar al menos una tienda, un producto o un link de tienda.
- `EXCLUDE`: si el **título** tiene alguna de estas, no avisa (W2C, help, etc.).

## Probar en tu compu
```bash
pip install requests
DRY_RUN=1 python bot.py
```
Con `DRY_RUN=1` imprime los avisos en vez de mandarlos.
