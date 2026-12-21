export type Escena = {
  desde_s: number;
  hasta_s: number;
  tipo: string; // "3d" | "foto" | "ia" | "texto" | "precio" | "cta"
  texto?: string;
  camara?: string; // "acercar" | "alejar" | "girar" | "paneo" | "detalle"
  animacion?: string;
  sfx?: string; // "whoosh" | "pop" | "caja" | "golpe" | "ninguno"
};

export type Oferta = {
  idioma: "es" | "en";
  find_n: number;
  mostrar_find?: boolean; // etiqueta "FIND #N" arriba a la izquierda: oculta salvo true
  hook: string;
  hook_b?: string;
  precio_antes?: string;
  precio_ahora: string;
  moneda: string;
  producto: string;
  modelo?: string; // ej. "Jordan 4 Bin23": se muestra solo si mostrar_modelo es true
  mostrar_modelo?: boolean;
  foto?: string;
  fotoArchivo?: string; // la pone render.mjs: PNG recortado dentro de public/
  voz?: string; // archivo de audio dentro de public/ (opcional)
  voz_texto?: string;
  musica_estilo?: string;
  escenas: Escena[];
  cta: string;
  color_acento?: string;
  motionBlur?: boolean;
};
