import React, { useEffect, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { CameraMotionBlur } from "@remotion/motion-blur";
import type { Escena, Oferta } from "./tipos";

export const FUENTE = "Montserrat";

// Carga la fuente local (public/) antes de dibujar el primer cuadro.
export const useFuente = () => {
  const [h] = useState(() => delayRender("fuente"));
  useEffect(() => {
    const pesos: [string, string][] = [
      ["800", "montserrat-latin-800-normal.woff2"],
      ["600", "montserrat-latin-600-normal.woff2"],
    ];
    Promise.all(
      pesos.map(([w, f]) => new FontFace(FUENTE, `url(${staticFile(f)})`, { weight: w }).load()),
    )
      .then((fs) => fs.forEach((f) => document.fonts.add(f)))
      .finally(() => continueRender(h));
  }, [h]);
};

// Vaivén de cámara en mano: suma de senos lentos (siempre igual para el mismo cuadro).
const mano = (f: number, k: number) =>
  Math.sin(f * 0.071 + k) * 0.6 + Math.sin(f * 0.143 + k * 2.1) * 0.3 + Math.sin(f * 0.31 + k * 3.7) * 0.1;

// Pulsos: un golpe de zoom con tic cada 0,75 s dentro de cada escena, para que haya
// un cambio con sonido cada 0,5 a 1 s (no cae a menos de 0,4 s de un corte de escena).
export const pulsos = (o: Oferta, fps: number, total: number): number[] => {
  const paso = Math.round(fps * 0.75);
  const cortes = o.escenas.map((e) => Math.round(e.desde_s * fps));
  const out: number[] = [];
  for (let p = paso; p < total - fps * 0.3; p += paso) {
    if (cortes.every((c) => Math.abs(p - c) > fps * 0.4)) out.push(p);
  }
  return out;
};

const escenaActual = (escenas: Escena[], t: number) =>
  escenas.find((e) => t >= e.desde_s && t < e.hasta_s) ?? escenas[escenas.length - 1];

// Encuadre de cada movimiento de cámara: escala, giro en Y, corrimiento X/Y.
const ENCUADRES: Record<string, { s: number; ry: number; x: number; y: number }> = {
  acercar: { s: 1.18, ry: -12, x: 0, y: 0 },
  alejar: { s: 0.92, ry: 10, x: 0, y: 20 },
  girar: { s: 1.0, ry: 24, x: 0, y: 0 },
  paneo: { s: 1.05, ry: -20, x: 60, y: -10 },
  detalle: { s: 1.65, ry: -6, x: -120, y: 80 },
  base: { s: 1.0, ry: -16, x: 0, y: 0 },
};

const Fondo: React.FC<{ acento: string }> = ({ acento }) => {
  const f = useCurrentFrame();
  const bokeh = Array.from({ length: 14 }, (_, i) => {
    const x = (i * 137) % 1080;
    const y = 200 + ((i * 263) % 1300);
    const r = 40 + ((i * 53) % 110);
    const dx = Math.sin(f / 90 + i) * 30;
    const dy = Math.cos(f / 110 + i * 1.3) * 25;
    const c = i % 3 === 0 ? acento : i % 3 === 1 ? "#ffd9a8" : "#9fc4ff";
    return (
      <div
        key={i}
        style={{
          position: "absolute",
          left: x + dx,
          top: y + dy,
          width: r * 2,
          height: r * 2,
          borderRadius: "50%",
          background: c,
          opacity: 0.1 + (i % 4) * 0.035,
          filter: "blur(28px)",
        }}
      />
    );
  });
  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(120% 70% at 30% 40%, #2b2622 0%, #15120f 45%, #070606 100%)",
      }}
    >
      {bokeh}
      {/* mesa: un piso oscuro con brillo suave donde se apoya el producto */}
      <div
        style={{
          position: "absolute",
          left: -200,
          right: -200,
          top: 1215,
          height: 900,
          background:
            "radial-gradient(60% 40% at 50% 0%, rgba(255,235,210,0.16) 0%, rgba(30,26,22,0.9) 55%, #050404 100%)",
          transform: "perspective(900px) rotateX(62deg)",
          transformOrigin: "top",
          filter: "blur(2px)",
        }}
      />
    </AbsoluteFill>
  );
};

const Producto: React.FC<{ o: Oferta }> = ({ o }) => {
  const f = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = f / fps;
  const esc = escenaActual(o.escenas, t);
  const idx = o.escenas.indexOf(esc);
  const prev = idx > 0 ? o.escenas[idx - 1] : undefined;
  const a = ENCUADRES[esc.camara ?? "base"] ?? ENCUADRES.base;
  const b = prev ? ENCUADRES[prev.camara ?? "base"] ?? ENCUADRES.base : ENCUADRES.base;
  // transición con resorte entre el encuadre anterior y el nuevo
  const k = spring({ frame: f - Math.round(esc.desde_s * fps), fps, config: { damping: 16, mass: 0.7 } });
  // final en loop: los últimos 0,6 s vuelven al encuadre del primer cuadro
  const vuelta = interpolate(f, [durationInFrames - fps * 0.6, durationInFrames - 1], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const inicio = ENCUADRES[o.escenas[0]?.camara ?? "base"] ?? ENCUADRES.base;
  const mix = (p: number, q: number) => p + (q - p) * k;
  const fin = (v: number, w: number) => v + (w - v) * vuelta;
  const golpe = pulsos(o, fps, durationInFrames)
    .map((p) => (f - p >= 0 && f - p < 8 ? (1 - (f - p) / 8) * 0.05 : 0))
    .reduce((p, q) => Math.max(p, q), 0);
  const s = fin(mix(b.s, a.s), inicio.s) * (1 + t * 0.006) * (1 + golpe);
  const ry = fin(mix(b.ry, a.ry), inicio.ry) + Math.sin(f / 40) * 6;
  const x = fin(mix(b.x, a.x), inicio.x) + mano(f, 1) * 6;
  const flota = Math.sin(f / 22) * 14;
  const y = fin(mix(b.y, a.y), inicio.y) + flota + mano(f, 4) * 5;
  const barrido = ((f % (fps * 4)) / (fps * 4)) * 260 - 80; // brillo que cruza cada 4 s
  const src = staticFile(o.fotoArchivo ?? "producto.png");
  const ancho = 900;
  return (
    <AbsoluteFill style={{ perspective: 1400 }}>
      {/* sombra suave en la mesa */}
      <div
        style={{
          position: "absolute",
          left: 540 - 330 * s + x,
          top: 1225,
          width: 660 * s,
          height: 70,
          borderRadius: "50%",
          background: "rgba(0,0,0,0.75)",
          filter: "blur(26px)",
          opacity: 0.85 - flota / 60,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 540 - ancho / 2,
          top: 780,
          width: ancho,
          transform: `translate(${x}px, ${y}px) scale(${s}) rotateY(${ry}deg) rotateX(4deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        <Img
          src={src}
          style={{
            width: "100%",
            display: "block",
            filter:
              "drop-shadow(0 0 18px rgba(255,214,150,0.22)) drop-shadow(0 30px 40px rgba(0,0,0,0.45)) contrast(1.08) saturate(1.08)",
          }}
        />
        {/* luz lateral: oscurece el lado derecho, como una luz principal desde la izquierda */}
        <Img
          src={src}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            filter: "brightness(0)",
            opacity: 0.45,
            WebkitMaskImage: "linear-gradient(100deg, transparent 35%, black 100%)",
            maskImage: "linear-gradient(100deg, transparent 35%, black 100%)",
          }}
        />
        {/* brillo que barre el producto */}
        <Img
          src={src}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            filter: "brightness(2.2) saturate(0.4)",
            mixBlendMode: "screen",
            opacity: 0.55,
            WebkitMaskImage: `linear-gradient(110deg, transparent ${barrido - 12}%, black ${barrido}%, transparent ${barrido + 12}%)`,
            maskImage: `linear-gradient(110deg, transparent ${barrido - 12}%, black ${barrido}%, transparent ${barrido + 12}%)`,
          }}
        />
      </div>
      {/* reflejo tenue en la mesa */}
      <div
        style={{
          position: "absolute",
          left: 540 - ancho / 2,
          top: 1235,
          width: ancho,
          transform: `translate(${x}px, ${-flota * 0.5}px) scale(${s}, ${-s}) rotateY(${ry}deg)`,
          transformOrigin: "top",
          opacity: 0.16,
          filter: "blur(6px)",
          WebkitMaskImage: "linear-gradient(to top, black 0%, transparent 45%)",
          maskImage: "linear-gradient(to top, black 0%, transparent 45%)",
        }}
      >
        <Img src={src} style={{ width: "100%", display: "block" }} />
      </div>
    </AbsoluteFill>
  );
};

const Texto: React.FC<{ texto: string; inicio: number; acento: string; grande?: boolean }> = ({
  texto,
  inicio,
  acento,
  grande,
}) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const palabras = texto.split(" ");
  return (
    <div
      style={{
        position: "absolute",
        left: 70,
        right: 150, // lejos de la columna de botones de la derecha
        top: grande ? 480 : 1360,
        textAlign: "center",
        fontFamily: FUENTE,
        fontWeight: 800,
        fontSize: grande ? (texto.length > 34 ? 76 : 90) : 72,
        lineHeight: 1.08,
        color: "white",
        textTransform: "uppercase",
        letterSpacing: -1,
      }}
    >
      {palabras.map((p, i) => {
        const pf = f - inicio - i * 3; // cada palabra entra 3 cuadros después de la anterior
        const sp = spring({ frame: pf, fps, config: { damping: 11, mass: 0.5 } });
        const marca = /[$€]|\d/.test(p);
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              margin: "0 12px",
              transform: `scale(${0.4 + sp * 0.6}) translateY(${(1 - sp) * 30}px)`,
              opacity: pf < 0 ? 0 : Math.min(1, sp * 1.4),
              color: marca ? acento : "white",
              WebkitTextStroke: "7px rgba(0,0,0,0.85)",
              paintOrder: "stroke fill",
              textShadow: "0 6px 24px rgba(0,0,0,0.7)",
            }}
          >
            {p}
          </span>
        );
      })}
    </div>
  );
};

const Precio: React.FC<{ o: Oferta; inicio: number; acento: string }> = ({ o, inicio, acento }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ahora = parseFloat(o.precio_ahora.replace(",", "."));
  const antes = o.precio_antes ? parseFloat(o.precio_antes.replace(",", ".")) : NaN;
  const desde = Number.isFinite(antes) ? antes : 0;
  const p = interpolate(f - inicio, [0, fps * 1.1], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const suave = 1 - Math.pow(1 - p, 3);
  const valor = desde + (ahora - desde) * suave;
  const golpe = spring({ frame: f - inicio - Math.round(fps * 1.1), fps, config: { damping: 8, mass: 0.6 } });
  const dec = Number.isInteger(ahora) ? 0 : 2;
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 1340, textAlign: "center", fontFamily: FUENTE }}>
      {Number.isFinite(antes) && (
        <div
          style={{
            fontSize: 64,
            fontWeight: 600,
            color: "rgba(255,255,255,0.75)",
            textDecoration: "line-through",
            textDecorationColor: "#ff4d4d",
            textDecorationThickness: 6,
          }}
        >
          {o.moneda} {antes.toFixed(dec)}
        </div>
      )}
      <div
        style={{
          fontSize: 190,
          fontWeight: 800,
          color: acento,
          WebkitTextStroke: "10px rgba(0,0,0,0.9)",
          paintOrder: "stroke fill",
          textShadow: `0 0 40px ${acento}55, 0 10px 30px rgba(0,0,0,0.8)`,
          transform: `scale(${1 + golpe * 0.12 - (p >= 1 ? 0.12 * golpe : 0)})`,
        }}
      >
        {o.moneda} {valor.toFixed(dec)}
      </div>
    </div>
  );
};

const Modelo: React.FC<{ texto: string }> = ({ texto }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = spring({ frame: f - 6, fps, config: { damping: 14 } });
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        top: 380,
        fontFamily: FUENTE,
        fontWeight: 600,
        fontSize: 40,
        color: "rgba(255,255,255,0.9)",
        letterSpacing: 2,
        textTransform: "uppercase",
        textShadow: "0 3px 12px rgba(0,0,0,0.8)",
        opacity: sp,
        transform: `translateX(${(1 - sp) * -30}px)`,
      }}
    >
      {texto}
    </div>
  );
};

const Etiqueta: React.FC<{ n: number; acento: string }> = ({ n, acento }) => (
  <div
    style={{
      position: "absolute",
      left: 60,
      top: 290, // debajo de la barra superior de TikTok
      padding: "14px 26px",
      borderRadius: 18,
      background: "rgba(0,0,0,0.55)",
      border: `3px solid ${acento}`,
      fontFamily: FUENTE,
      fontWeight: 800,
      fontSize: 46,
      color: "white",
      letterSpacing: 1,
    }}
  >
    FIND <span style={{ color: acento }}>#{n}</span>
  </div>
);

// Grano de película: ruido que cambia en cada cuadro.
const Grano: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ mixBlendMode: "overlay", opacity: 0.13, pointerEvents: "none" }}>
      <svg width="1080" height="1920">
        <filter id="g">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed={f % 97} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#g)" />
      </svg>
    </AbsoluteFill>
  );
};

const Escenas: React.FC<{ o: Oferta; acento: string }> = ({ o, acento }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {o.escenas.map((e, i) => {
        const desde = Math.round(e.desde_s * fps);
        const dur = Math.max(1, Math.round((e.hasta_s - e.desde_s) * fps));
        const texto = i === 0 && !e.texto ? o.hook : e.texto ?? "";
        return (
          <Sequence key={i} from={desde} durationInFrames={dur} layout="none">
            {e.tipo === "precio" ? (
              <>
                {texto && <Texto texto={texto} inicio={0} acento={acento} grande />}
                <Precio o={o} inicio={Math.round(fps * 0.2)} acento={acento} />
              </>
            ) : e.tipo === "cta" ? (
              <Texto texto={texto || o.cta} inicio={0} acento={acento} grande />
            ) : (
              <Texto texto={texto} inicio={0} acento={acento} grande={i === 0} />
            )}
          </Sequence>
        );
      })}
    </>
  );
};

const Sonidos: React.FC<{ o: Oferta }> = ({ o }) => {
  const { fps, durationInFrames } = useVideoConfig();
  return (
    <>
      {pulsos(o, fps, durationInFrames).map((p) => (
        <Sequence key={`p${p}`} from={p} layout="none">
          <Audio src={staticFile("sfx/tic.wav")} volume={0.32} />
        </Sequence>
      ))}
      {o.escenas.map((e, i) => {
        const sfx = e.sfx ?? (e.tipo === "precio" ? "caja" : i === 0 ? "golpe" : "whoosh");
        if (sfx === "ninguno") return null;
        const desde = Math.round(e.desde_s * fps) + (e.tipo === "precio" ? Math.round(fps * 1.3) : 0);
        return (
          <Sequence key={i} from={desde} layout="none">
            <Audio src={staticFile(`sfx/${sfx}.wav`)} volume={0.9} />
          </Sequence>
        );
      })}
      {o.voz && <Audio src={staticFile(o.voz)} volume={1} />}
    </>
  );
};

// Destello corto en cada corte (interrupción de patrón).
const Destellos: React.FC<{ o: Oferta }> = ({ o }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const op = o.escenas
    .slice(1)
    .map((e) => {
      const d = f - Math.round(e.desde_s * fps);
      return d >= 0 && d < 5 ? (1 - d / 5) * 0.18 : 0;
    })
    .reduce((p, q) => Math.max(p, q), 0);
  return <AbsoluteFill style={{ background: "#fff6e8", opacity: op, pointerEvents: "none" }} />;
};

const Escena3D: React.FC<{ o: Oferta; acento: string }> = ({ o, acento }) => (
  <AbsoluteFill>
    <Fondo acento={acento} />
    <Producto o={o} />
  </AbsoluteFill>
);

export const Find: React.FC<Oferta> = (o) => {
  useFuente();
  const acento = o.color_acento ?? "#FFD400";
  const escena = <Escena3D o={o} acento={acento} />;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* corrección de color: más contraste, un poco de calidez */}
      <AbsoluteFill style={{ filter: "contrast(1.12) saturate(1.06) brightness(1.02)" }}>
        {o.motionBlur ? (
          <CameraMotionBlur samples={6} shutterAngle={180}>
            {escena}
          </CameraMotionBlur>
        ) : (
          escena
        )}
        <AbsoluteFill
          style={{
            background: "linear-gradient(180deg, rgba(40,90,140,0.18) 0%, rgba(0,0,0,0) 40%, rgba(255,150,60,0.14) 100%)",
            mixBlendMode: "soft-light",
          }}
        />
      </AbsoluteFill>
      {/* viñeta */}
      <AbsoluteFill
        style={{ background: "radial-gradient(85% 60% at 50% 48%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.7) 100%)" }}
      />
      <Destellos o={o} />
      <Grano />
      <Escenas o={o} acento={acento} />
      {o.mostrar_find && <Etiqueta n={o.find_n} acento={acento} />}
      {o.mostrar_modelo && o.modelo && <Modelo texto={o.modelo} />}
      <Sonidos o={o} />
    </AbsoluteFill>
  );
};
