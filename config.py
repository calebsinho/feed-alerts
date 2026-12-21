# -*- coding: utf-8 -*-
"""Configuración del bot: subreddits, palabras clave y emojis.
Editá este archivo para sumar o sacar palabras sin tocar bot.py."""

# ---------------------------------------------------------------- fuentes
# Los canales de Telegram que lee el bot están en canales.txt (uno por línea).
# Para sumar uno, agregalo ahí: no hace falta tocar este archivo.
from pathlib import Path as _Path

_canales = _Path(__file__).with_name("canales.txt")
TELEGRAM_CHANNELS = list(dict.fromkeys(
    ln.strip().lstrip("@") for ln in _canales.read_text(encoding="utf-8").splitlines()
    if ln.strip() and not ln.strip().startswith("#")
)) if _canales.exists() else []

# Reddit dejó de permitir bots sin aprobación en 2026, así que ya no se usa.
# La lista queda por si algún día se consiguen credenciales.
SUBREDDITS = [
    "FashionReps", "fashionreps2", "fashionrepsv2", "DesignerReps", "Flexicas",
    "RepDesignersQC", "CoutureReps", "RepLadiesDesigner", "RepLadiesWorld",
    "Repladiesfam", "repchicks", "dhgaterepladies", "Repsneakers", "RepBudgetSneakers",
    "RepsneakersDogs", "repweidiansneakers", "RepSneakerFans", "SneakerReps",
    "weidianwarriors", "1688Reps", "FashionRepsBST", "QualityReps", "DhGate",
    "DhGateReps", "DecorReps", "RepTime", "ChinaTime", "AirReps", "fashionrepsit",
    "frenchreps", "FashionRepsPolska", "CSSBuy", "kakobuy", "Hipobuy", "sugargoo",
    "Superbuy", "Hoobuy", "cnfans", "Mulebuy", "allchinabuy", "oopbuy", "litbuy",
    "acbuy", "joyabuy", "Joyagoo", "usfans", "basetao", "lovegobuy", "orientdig",
    "ponybuy", "fishgoo", "eastmallbuy", "gtbuy", "lolobuy", "BuyCN", "cnshopper",
    "hagobuy", "itaobuy", "loongbuy", "hubbuycn", "kameymall", "wegobuy", "Pandabuy",
    "agentsben", "Reps", "Rep", "RepBudgetFashion", "Weidian", "RepFinds",
    "RepFashion", "CloseToRetail", "WorldOfReps", "MadReps", "DesignReps",
    "FashionRepsHub", "SuperReps", "TrapstarReps", "BigBoiRepFashion", "SiReps",
    "AutonomousReps", "1to1Reps", "RepHub", "CuratedReps", "RepCenter", "RepFinders",
    "RepsAid", "Replica", "ReplicaDesigner", "ReplicaWorld", "WechatReps", "RepKids",
    "DesignerGu", "RepFashionBST", "BSTReps", "QualityRepsBST", "QualityRepsBST2",
    "QRBST", "ReplicaReselling", "UKRepBST", "RepLadiesBST", "RepLadiesClub",
    "RepLadiesRehomes", "RepShoeLadies", "WagoonLadies", "LuxuryReps",
    "LuxuryRepsBags", "RepBag", "RealRepLadies", "KobeReps", "TheWorldOfRepSneakers",
    "BudgetRepSneakers", "RepSneakerBST", "ReplicaSneakers", "ReplicaShoes",
    "BigFeetReps", "FootballBootReps", "SneakerRepsBase", "ShoesRep", "EricSneakers",
    "MonicaSneaker", "WillsKicks", "CocoSneakers", "Kickspub", "CoolKicks",
    "RepSneakerDogs", "Taobao", "1688", "TaobaoFinds", "BBDBuyOfficial", "86deal",
    "DHgateRepSquad", "AliexpressHiddenLink", "RepForwarding", "OneByOneMall",
    "CNFansSub", "FrenchyReps", "SpainReps", "FashionRepsRo", "FashionRepsEurope",
    "StockholmReps", "RepFamIndia", "BhartiyaReplicaParty", "RepsInIndia", "RepTimeQC",
    "RepWatch", "ChineseWatches", "ReplicaWatch", "MechanicalRepWatch",
    "ModdedReplicaWatch", "UKRepWatchBuildsBST", "UKRepWatchBST", "RepTimeClassifides",
    "RepStore_Watch", "JewelryReps", "JewelryRepsClub", "IcedOutReps", "RepDecor",
    "Reptronics", "SunglassesReps", "EyewearReps", "DesignerRepGlasses",
]

# Cuántas horas atrás mirar como máximo (evita avisos de posts viejos).
MAX_AGE_HOURS = 6

# Si otro canal sube la misma oferta (mismo producto, o mismo título y precio)
# dentro de estos minutos, no te la vuelvo a mandar.
DEDUP_MINUTES = 60

# Fuente que inunda: si un canal de Telegram o una tienda de Yupoo sube más de
# estos posts en el mismo día (hora Córdoba), no se avisa nada más de ahí hasta
# la medianoche.
FLOOD_LIMIT_TELEGRAM = 25
FLOOD_LIMIT_YUPOO = 15

# ------------------------------------------------------------- categorías
# Cada categoría: emoji, palabras "fuertes" (cuentan solas) y "débiles"
# (solo cuentan si además hay un precio detectado o un link de tienda).
# El orden define el orden de los emojis en el aviso (más urgente primero).
CATEGORIES = {
    "price_error": {
        "emoji": "🐛",
        "strong": [
            "price error", "pricing error", "mispriced", "glitch", "price glitch",
            "bug price", "wrong price", "too cheap",
        ],
        "weak": ["typo", "bug"],
    },
    "damaged": {
        "emoji": "🌊",
        "strong": [
            "flood", "flooded", "flood edition", "flood survivor", "water damage",
            "damaged", "b-grade", "b grade", "defect", "defective", "flawed",
            "factory reject", "qc fail", "qc failed",
        ],
        "weak": ["flaw", "imperfect", "seconds", "reject"],
    },
    "price_threshold": {
        "emoji": "💸",
        "strong": [
            "under $5", "under $10", "under $15", "under $20", "under $25",
            "under $30", "under $50", "under $100", "under $150",
            "under ¥10", "under ¥20", "under ¥50", "under ¥100", "under ¥150",
            "under 100", "under 150", "below $", "less than $", "sub $",
            "<$", "<¥", "1 yuan", "1 dollar", "1 usd",
        ],
        "weak": [],
    },
    "clearance": {
        "emoji": "🏷️",
        "strong": [
            "clearance", "flash sale", "price drop", "price cut", "liquidation",
            "closeout", "factory sale", "warehouse sale", "stock clearance",
            "last stock", "overstock", "markdown",
        ],
        "weak": [
            "sale", "on sale", "discount", "% off", "off", "reduced", "leftover",
            "sold out soon", "limited stock", "while it lasts",
        ],
    },
    "deal": {
        "emoji": "🔥",
        "strong": [
            "steal", "hot deal", "insane deal", "crazy deal", "best deal",
            "budget find", "budget pick", "bargain", "dirt cheap", "cheapest",
            "lowest price", "giveaway", "freebie",
        ],
        "weak": [
            "deal", "deals", "cheap", "budget", "value", "best value", "worth it",
            "affordable", "low price", "free", "bonus", "coupon", "promo",
            "promo code", "code",
        ],
    },
    "chinese": {
        "emoji": "🇨🇳",
        "strong": ["特价", "清仓", "泡水", "捡漏", "福利", "秒杀", "亏本", "甩卖"],
        "weak": ["瑕疵", "处理"],
    },
    "urgency": {
        "emoji": "⏰",
        "strong": ["ends soon", "limited time", "today only", "back in stock", "restock"],
        "weak": ["hurry", "act fast", "quick"],
    },
}

# ------------------------------------------------------------- contexto
# Al menos una de estas (o un link de tienda) tiene que aparecer.
STORES = [
    "weidian", "1688", "taobao", "yupoo", "cssbuy", "kakobuy", "cssb.uy",
    "ikako", "sugargoo", "superbuy", "hoobuy", "allchinabuy", "acbuy", "mulebuy",
    "hacoo", "saramart", "aliexpress", "dhgate", "link", "enlace",
]
PRODUCTS = [
    # Calzado
    "sneakers", "shoes", "trainers", "slides", "sandals", "boots", "loafers",
    "lv skate", "dunk", "jordan", "air force", "yeezy", "samba", "new balance",
    # Remeras y partes de arriba
    "t-shirt", "tshirt", "tee", "tees", "shirt", "polo", "tank top", "longsleeve",
    "long sleeve", "jersey", "retro jersey", "kit",
    # Buzos y abrigos
    "hoodie", "hoodies", "sweater", "sweatshirt", "crewneck", "zip up", "zip-up",
    "jacket", "puffer", "windbreaker", "coat", "vest", "gilet", "fleece",
    "tracksuit", "track jacket", "cardigan", "knit",
    # Pantalones y shorts
    "jeans", "denim", "pants", "trousers", "cargo", "cargos", "joggers",
    "sweatpants", "trackpants", "shorts", "swim shorts", "swimwear",
    # Accesorios
    "cap", "hat", "beanie", "bag", "backpack", "wallet", "belt", "socks",
    "sunglasses", "glasses", "scarf", "jewelry", "necklace", "bracelet", "ring",
    "watch", "g-shock", "ga-2100", "perfume", "cologne", "fragrance",
    # Ropa en general
    "clothes", "clothing", "fit", "outfit", "streetwear", "apparel",
    # Marcas frecuentes
    "lv", "louis vuitton", "gucci", "dior", "prada", "balenciaga", "chrome hearts",
    "stussy", "supreme", "essentials", "fear of god", "ralph lauren", "lacoste",
    "stone island", "cp company", "moncler", "arcteryx", "arc'teryx", "north face",
    "nike", "adidas", "carhartt", "denim tears", "corteiz", "trapstar", "bape",
    # Chino
    "鞋", "短袖", "T恤", "卫衣", "外套", "夹克", "裤", "牛仔裤", "短裤", "帽", "包",
]

# ------------------------------------------------------------- exclusiones
# Si el TÍTULO tiene alguna de estas, no se avisa.
EXCLUDE = [
    "w2c", "wtb", "lc", "legit check", "help", "question", "scam", "review",
]

# ------------------------------------------------------------- otros idiomas
# Español, francés, italiano, polaco, alemán, rumano, sueco, portugués, hinglish.
# Los acentos se ignoran al comparar (liquidación = liquidacion).
MULTILANG = {
    "price_error": {
        "strong": [
            "error de precio", "precio equivocado", "erreur de prix", "prix errone",
            "errore di prezzo", "prezzo sbagliato", "blad cenowy", "bledna cena",
            "preisfehler", "falscher preis", "eroare de pret", "prisfel",
            "erro de preco", "galat price",
        ],
        "weak": [],
    },
    "damaged": {
        "strong": [
            "inundado", "inundacion", "danado", "defectuoso", "con fallas", "taras",
            "inonde", "inondation", "endommage", "defectueux", "abime",
            "alluvionato", "alluvione", "danneggiato", "difettoso",
            "zalany", "powodz", "uszkodzony", "wadliwy", "z wada",
            "uberschwemmt", "hochwasser", "beschadigt", "defekt", "fehlerhaft",
            "inundat", "deteriorat", "defect", "oversvamning", "skadad", "defekt",
            "danificado", "defeituoso", "alagado",
        ],
        "weak": ["falla", "fallas", "tache", "difetto", "wada", "fehler"],
    },
    "price_threshold": {
        "strong": [
            "menos de $", "por debajo de", "moins de", "sous les", "meno di",
            "sotto i", "ponizej", "mniej niz", "unter ", "sub ", "under kr",
            "abaixo de", "menos de r$", "rs ", "₹",
        ],
        "weak": [],
    },
    "clearance": {
        "strong": [
            "liquidacion", "remate", "rebajas", "saldo", "outlet", "ultimas unidades",
            "liquidation", "destockage", "soldes", "fin de serie",
            "liquidazione", "svendita", "saldi", "ultimi pezzi",
            "wyprzedaz", "likwidacja", "promocja", "ostatnie sztuki",
            "ausverkauf", "rausverkauf", "schlussverkauf", "restposten",
            "lichidare", "reduceri", "rea", "utforsaljning", "queima de estoque",
            "liquidacao", "clearance sale",
        ],
        "weak": [
            "oferta", "ofertas", "descuento", "rebaja", "rebajado", "promo",
            "promotion", "remise", "reduction", "sconto", "scontato", "offerta",
            "promocja", "znizka", "rabat", "angebot", "reduziert", "rabatt",
            "reducere", "oferta", "desconto", "promocao", "rea", "sale",
        ],
    },
    "deal": {
        "strong": [
            "ganga", "chollo", "regalado", "precio de regalo", "bonne affaire",
            "bon plan", "affaire", "affare", "affarone", "occasione", "okazja",
            "super cena", "schnappchen", "super preis", "chilipreis", "chilli",
            "chilipreis", "pret mic", "fynd", "fyndpris", "pechincha", "achado",
            "sasta", "bahut sasta", "loot deal", "loot",
        ],
        "weak": [
            "barato", "barata", "baratisimo", "economico", "pas cher", "bon prix",
            "economico", "conveniente", "tani", "tanio", "tania", "billig",
            "gunstig", "ieftin", "billigt", "barato", "sasta",
        ],
    },
    "urgency": {
        "strong": [
            "ultimas horas", "solo hoy", "derniere chance", "aujourd'hui seulement",
            "solo oggi", "ultime ore", "tylko dzis", "ostatnia szansa", "nur heute",
            "letzte chance", "doar azi", "bara idag", "so hoje", "ultima chance",
            "de vuelta en stock", "di nuovo disponibile", "znow dostepne",
            "wieder verfugbar", "de volta ao estoque",
        ],
        "weak": ["rapido", "vite", "presto", "szybko", "schnell", "repede", "snabbt"],
    },
}
for _cat, _words in MULTILANG.items():
    CATEGORIES[_cat]["strong"] += _words["strong"]
    CATEGORIES[_cat]["weak"] += _words["weak"]

PRODUCTS += [
    # Español
    "zapatillas", "tenis", "zapatos", "remera", "remeras", "camiseta", "playera",
    "buzo", "sudadera", "campera", "chaqueta", "abrigo", "pantalon", "pantalones",
    "vaqueros", "short", "bermuda", "gorra", "bolso", "cartera", "mochila", "reloj",
    "ropa", "conjunto",
    # Francés
    "baskets", "chaussures", "t-shirt", "maillot", "sweat", "veste", "doudoune",
    "manteau", "pantalon", "jean", "casquette", "sac", "montre", "vetements",
    # Italiano
    "scarpe", "maglia", "maglietta", "felpa", "giacca", "giubbotto", "piumino",
    "pantaloni", "pantaloncini", "cappello", "borsa", "zaino", "orologio", "vestiti",
    # Polaco
    "buty", "koszulka", "bluza", "kurtka", "spodnie", "spodenki", "czapka",
    "torba", "plecak", "zegarek", "ubrania", "dresy",
    # Alemán
    "schuhe", "turnschuhe", "hemd", "pullover", "jacke", "hose", "kappe", "tasche",
    "rucksack", "uhr", "kleidung",
    # Rumano
    "adidasi", "pantofi", "tricou", "hanorac", "geaca", "pantaloni", "sapca",
    "geanta", "ceas", "haine",
    # Sueco
    "skor", "trojor", "jacka", "byxor", "keps", "vaska", "klocka", "klader",
    # Portugués
    "tenis", "sapatos", "camisa", "camiseta", "moletom", "jaqueta", "calca",
    "bermuda", "bone", "bolsa", "relogio", "roupas",
]

EXCLUDE += [
    "ayuda", "pregunta", "estafa", "aide", "estce", "arnaque", "aiuto", "domanda",
    "truffa", "pomocy", "pomoc", "pytanie", "oszustwo", "hilfe", "frage", "betrug",
    "ajutor", "intrebare", "teapa", "hjalp", "fraga", "bedrageri", "ajuda",
    "pergunta", "golpe", "busco", "cherche", "cerco", "szukam", "suche",
]

# ------------------------------------------------------------- conversión a USD
# El bot baja las tasas reales en cada corrida. Estas son solo de respaldo
# (aproximadas) por si la API de tasas no responde: cuántas unidades = 1 USD.
FALLBACK_RATES = {
    "CNY": 7.1, "EUR": 0.9, "PLN": 3.9, "RON": 4.6, "SEK": 10.5,
    "BRL": 5.5, "INR": 85.0, "USD": 1.0,
}

# ------------------------------------------------------------- confianza
# Canales con muchos suscriptores (suman confianza).
TRUSTED_CHANNELS = ["kakobuyfinds", "mulebuyfind", "replandfinds", "repcn"]
# Vistas a partir de las cuales un post suma confianza.
VIEWS_TRUSTED = 1000

# (Reddit, sin uso por ahora) Subreddits grandes y moderados.
TRUSTED_SUBS = [
    "FashionReps", "Repsneakers", "DesignerReps", "RepBudgetSneakers",
    "RepsneakersDogs", "weidianwarriors", "1688Reps", "RepTime", "fashionreps2",
    "fashionrepsv2", "repweidiansneakers", "QualityReps", "Flexicas", "CoutureReps",
    "sugargoo", "cnfans", "kakobuy", "CSSBuy", "Superbuy",
]
# Palabras que indican compra-venta directa entre personas (más riesgo).
BST_MARKERS = ["bst", "reselling", "rehomes", "classifides", "classifieds"]

# Señales típicas de estafa en el texto del post.
SCAM_SIGNS = [
    "dm me", "dm for", "pm me", "inbox me", "message me", "contact me",
    "whatsapp", "telegram", "wechat me", "add me on", "paypal f&f", "paypal ff",
    "friends and family", "friends & family", "western union", "zelle",
    "cashapp", "cash app", "crypto", "usdt", "bitcoin", "gift card",
    "escribime", "mandame dm", "contactame", "ecris-moi", "scrivimi", "napisz",
]
# Dominios conocidos y seguros para links.
SAFE_DOMAINS = [
    "reddit.com", "redd.it", "imgur.com", "weidian.com", "1688.com", "taobao.com",
    "tmall.com", "yupoo.com", "cssbuy.com", "cssb.uy", "kakobuy.com", "ikako.vip",
    "sugargoo.com", "superbuy.com", "hoobuy.com", "cnfans.com", "mulebuy.com",
    "allchinabuy.com", "acbuy.com", "oopbuy.com", "litbuy.com", "hipobuy.com",
    "joyabuy.com", "basetao.com", "jadeship.com", "dhgate.com", "aliexpress.com",
    "t.me", "telegram.me", "docs.google.com", "geidian.com", "orientdig.com",
    "usfans.com", "loongbuy.com", "joyagoo.com", "hacoo.com", "hacoo.app",
    "saramart.com", "s.click.aliexpress.com",
]

# Confianza mínima para avisarte (0 = te avisa de todo).
# ⭐️ 80% o más · 😁 70-79% · 😀 60-69% · 🙂 menos de 60%
# Ejemplo: 60 = solo ⭐️, 😁 y 😀.
MIN_TRUST_PCT = 0

# ------------------------------------------------------------- 🎯 lista de deseos
# Si una oferta menciona alguna de estas, llega marcada como prioridad.
# También podés sumar o sacar palabras desde Telegram con /buscar y /borrar.
WISHLIST = ["lv skate", "psg retro", "psg", "brasil 2002", "man city", "ga-2100", "g-shock"]

# ------------------------------------------------------------- 💵 precio máximo
# Solo te avisa si la oferta cuesta como mucho esto en dólares.
# None = sin límite. Si el post no tiene precio, te avisa igual.
# También se cambia desde Telegram con /max 20  (o /max 0 para quitarlo).
MAX_PRICE_USD = None

# ------------------------------------------------------------- 🛒 botones de agentes
# Qué agentes aparecen como botón cuando hay un link de Weidian, Taobao o 1688.
AGENTS = ["cssbuy", "kakobuy"]
# Tu código de promoción de CSSBuy: va en el botón de CSSBuy de cada aviso.
CSSBUY_PROMO = "4b87fd84ddc14263"
# Tu link de invitación de CSSBuy: botón "Registrarse en CSSBuy" al final de cada aviso.
CSSBUY_INVITE = "https://cssb.uy/2Ot4"
# Tu código de afiliado de KakoBuy: va en el botón de KakoBuy de cada producto y en "Registro KakoBuy".
KAKOBUY_AFFCODE = "ja7md"
KAKOBUY_INVITE = "https://www.kakobuy.com/register?affcode=ja7md"

# ------------------------------------------------------------- 📋 resumen diario
SUMMARY_HOUR = 22      # hora (de Argentina) a partir de la cual se manda el resumen
TZ_OFFSET = -3         # Argentina = UTC-3
SUMMARY_TOP = 10       # cuántas ofertas entran en el resumen

# ------------------------------------------------------------- leyenda de emojis
EMOJI_MEANING = {
    "🐛": "error de precio",
    "🌊": "inundado o con fallas",
    "💸": "precio bajo",
    "🏷️": "liquidación",
    "🔥": "ganga",
    "🇨🇳": "aviso en chino",
    "⏰": "urgente o restock",
    "🎯": "está en tu lista de deseos",
    "⭐️": "confianza muy alta (80%+)",
    "😁": "confianza alta (70-79%)",
    "😀": "confianza media (60-69%)",
    "🙂": "confianza baja (menos de 60%)",
}
# Lo mismo en inglés (para los avisos bilingües).
EMOJI_MEANING_EN = {
    "🐛": "price error",
    "🌊": "flooded or glitchy",
    "💸": "low price",
    "🏷️": "clearance",
    "🔥": "steal",
    "🇨🇳": "post in Chinese",
    "⏰": "urgent or restock",
    "🎯": "on your wishlist",
    "⭐️": "very high trust (80%+)",
    "😁": "high trust (70-79%)",
    "😀": "medium trust (60-69%)",
    "🙂": "low trust (under 60%)",
}

# Idioma de los avisos: "es" (español), "en" (inglés) o "es+en" (los dos: "español / english").
# Los títulos en chino u otro alfabeto se traducen al inglés (traductor web de Google, sin clave).
LANG = "es+en"

# ------------------------------------------------------------- texto de relleno
# Líneas publicitarias que los canales repiten en TODOS los posts
# (cupones, spreadsheets, "sign up"...). Se ignoran al buscar ofertas,
# para que no parezca que cada post es una oferta.
BOILERPLATE = [
    "sign up", "signup", "coupon", "use code", "promo code", "spreadsheet",
    "discount", "shipping", "get 20%", "how to buy", "discord", "collab",
    "join", "giveaway", "for informational purposes", "don't buy", "dont buy",
    "linktr.ee", "remove warning", "other services", "contact @",
]

# ------------------------------------------------------------- 📊 precio normal
# Precio típico (en US$) de cada tipo de prenda en reps. Si una publicación
# cuesta la mitad o menos (DEAL_RATIO), cuenta como ✅ oferta real aunque no
# diga "rebaja". Son estimaciones: cambialas si ves que no cuadran.
# El orden importa: se usa el primer tipo que aparezca en el texto.
DEAL_RATIO = 0.5
PRICE_REF = [
    ("camperón/puffer", 60, ["puffer", "down jacket", "doudoune", "piumino", "羽绒", "parka", "chaleco", "gilet", "vest"]),
    ("zapatillas", 45, ["sneakers", "shoes", "trainers", "boots", "loafers", "lv skate", "dunk",
                         "jordan", "air force", "yeezy", "samba", "new balance", "zapatillas",
                         "zapatos", "tenis", "baskets", "chaussures", "scarpe", "buty", "schuhe",
                         "adidasi", "skor", "sapatos", "鞋", "slides", "ojotas", "zueco",
                         "borcego", "mocasin", "sandalia", "sandals", "clog", "zapatilla"]),
    ("reloj", 40, ["watch", "g-shock", "ga-2100", "reloj", "montre", "orologio", "zegarek", "uhr"]),
    ("bolso/mochila", 40, ["bag", "backpack", "bolso", "cartera", "mochila", "sac", "borsa",
                           "zaino", "torba", "plecak", "tasche", "rucksack", "包"]),
    ("campera", 40, ["jacket", "coat", "windbreaker", "campera", "chaqueta", "abrigo", "veste",
                      "manteau", "giacca", "giubbotto", "kurtka", "jacke", "geaca", "jacka",
                      "jaqueta", "外套", "夹克"]),
    ("camiseta de fútbol", 15, ["jersey", "retro jersey", "kit", "maillot", "maglia", "camiseta de futbol"]),
    ("conjunto", 25, ["tracksuit", "suit", "suits", "set", "conjunto"]),
    ("buzo", 25, ["hoodie", "hoodies", "sweater", "sweatshirt", "crewneck", "zip up", "zip-up",
                   "fleece", "cardigan", "knit", "buzo", "sudadera", "sweat", "felpa", "bluza",
                   "pullover", "hanorac", "trojor", "moletom", "卫衣"]),
    ("jean", 25, ["jeans", "denim", "vaqueros", "jean", "牛仔裤"]),
    ("pantalón", 20, ["pants", "trousers", "cargo", "cargos", "joggers", "sweatpants", "trackpants",
                       "pantalon", "pantalones", "pantaloni", "spodnie", "hose", "byxor", "calca", "裤"]),
    ("perfume", 20, ["perfume", "cologne", "fragrance"]),
    ("anteojos", 12, ["sunglasses", "glasses", "anteojos", "lentes"]),
    ("remera", 12, ["t-shirt", "tshirt", "tee", "tees", "shirt", "polo", "tank top", "longsleeve",
                     "long sleeve", "remera", "remeras", "camiseta", "playera", "tricou", "koszulka",
                     "maglietta", "hemd", "camisa", "短袖", "t恤"]),
    ("short", 12, ["shorts", "swim shorts", "short", "bermuda", "pantaloncini", "spodenki", "短裤"]),
    ("cinturón/billetera", 15, ["belt", "wallet", "cinturon", "billetera", "bufanda", "scarf"]),
    ("gorra", 10, ["cap", "hat", "beanie", "gorra", "casquette", "cappello", "czapka", "kappe",
                    "sapca", "keps", "bone", "帽", "gorro", "bucket", "pasamontanas", "balaclava"]),
    ("joyas", 10, ["jewelry", "necklace", "bracelet", "ring"]),
    ("medias", 5, ["socks", "medias"]),
]

# Tabla de precios por marca y modelo (precios_reps.csv). Si el post nombra
# una marca de la tabla, se usa ese precio en vez del general de arriba, y
# es oferta si cuesta igual o menos que "oferta_usd" (60% del precio medio).
import csv as _csv
_tabla = _Path(__file__).with_name("precios_reps.csv")
PRICE_TABLE = list(_csv.DictReader(_tabla.open(encoding="utf-8"))) if _tabla.exists() else []
