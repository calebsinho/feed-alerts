import React from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FUENTE, useFuente } from "./Find";

// Estilo dibujo animado: colores vivos, contornos oscuros, cámara siempre en movimiento.
export type Producto = { nombre: string; precio: string; foto?: string; fotoArchivo?: string; cantidad?: number };
export type Comparacion = {
  formato: "comparacion";
  idioma: "es" | "en";
  find_n: number;
  mostrar_find?: boolean; // etiqueta "FIND #N": oculta salvo true
  hook: string;
  moneda: string;
  a: Producto;
  b: Producto;
  desarrollo: string[]; // 2 frases cortas para la mitad del video
  respuesta: string;
  cta: string;
  voz?: string;
};

// Tiempos de cada escena, en segundos.
export const T = { cielo: 0, liminal: 3, compara: 7, respuesta: 10.5, cta: 13, fin: 15.5 };

const TINTA = "#1b2440";
const COLORES = ["#ff5d73", "#ffd23f", "#3ddc97", "#4d96ff", "#b980ff", "#ff9f43"];

const ease = (f: number, a: number, b: number, fps: number, e = Easing.inOut(Easing.cubic)) =>
  interpolate(f, [a * fps, b * fps], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: e });

const num = (s: string) => parseFloat(s.replace(",", "."));
const plata = (v: number, o: Comparacion) => {
  const t = v.toFixed(2);
  return `${o.moneda} ${o.idioma === "es" ? t.replace(".", ",") : t}`;
};

// Contorno blanco grueso + sombra: hace que una foto recortada encaje en un mundo dibujado.
const CONTORNO =
  "drop-shadow(5px 0 0 #fff) drop-shadow(-5px 0 0 #fff) drop-shadow(0 5px 0 #fff) drop-shadow(0 -5px 0 #fff) drop-shadow(0 0 2px #1b2440) drop-shadow(0 22px 18px rgba(0,0,0,0.45)) saturate(1.25)";

const Titulo: React.FC<{ texto: string; desde: number; top: number; size?: number; color?: string }> = ({
  texto,
  desde,
  top,
  size = 88,
  color = "#fff",
}) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div
      style={{
        position: "absolute",
        left: 60,
        right: 140,
        top,
        textAlign: "center",
        fontFamily: FUENTE,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 1.05,
        textTransform: "uppercase",
      }}
    >
      {texto.split(" ").map((p, i) => {
        const pf = f - desde - i * 2;
        const sp = spring({ frame: pf, fps, config: { damping: 9, mass: 0.5 } });
        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              margin: "0 10px",
              color: /\d|\$|\?|¿/.test(p) ? "#ffd23f" : color,
              WebkitTextStroke: `12px ${TINTA}`,
              paintOrder: "stroke fill",
              textShadow: `0 8px 0 ${TINTA}`,
              opacity: pf < 0 ? 0 : 1,
              transform: `scale(${0.3 + sp * 0.7}) rotate(${(1 - sp) * (i % 2 ? 8 : -8)}deg)`,
            }}
          >
            {p}
          </span>
        );
      })}
    </div>
  );
};

const Nube: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <div style={{ position: "absolute", left: x, top: y, transform: `scale(${s})`, transformOrigin: "center" }}>
    {[
      [0, 40, 120],
      [70, 0, 150],
      [160, 30, 120],
    ].map(([dx, dy, d], i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          left: dx,
          top: dy,
          width: d,
          height: d,
          borderRadius: "50%",
          background: "#fff",
          border: `6px solid ${TINTA}`,
        }}
      />
    ))}
    <div style={{ position: "absolute", left: 30, top: 90, width: 230, height: 70, background: "#fff", borderRadius: 40 }} />
  </div>
);

// Escena 1: la cámara baja del cielo a una ciudad dibujada; al final se mete por una ventana.
const Cielo: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const baja = ease(f, 0, 2.4, fps); // descenso
  const entra = ease(f, 2.3, 3.1, fps, Easing.in(Easing.cubic)); // zoom a la ventana
  const nubes = [
    [60, 300, 1.0, 1.6],
    [620, 520, 0.8, 1.2],
    [250, 900, 1.2, 2.0],
    [700, 1200, 0.9, 1.5],
    [-40, 1500, 1.1, 1.8],
  ];
  const edificios = Array.from({ length: 7 }, (_, i) => ({
    x: -40 + i * 165,
    w: 150,
    h: 520 + ((i * 197) % 420),
    c: COLORES[i % COLORES.length],
  }));
  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(180deg, #3aa8ff 0%, #7fd3ff 55%, #c8f1ff 100%)",
        transform: `scale(${1 + entra * 7})`,
        transformOrigin: "548px 1330px",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 760,
          top: 220 - baja * 300,
          width: 180,
          height: 180,
          borderRadius: "50%",
          background: "#ffd23f",
          border: `8px solid ${TINTA}`,
          boxShadow: "0 0 80px #fff3a0",
        }}
      />
      {nubes.map(([x, y, s, k], i) => (
        <Nube key={i} x={x + Math.sin(f / 30 + i) * 20} y={y - baja * 1500 * k} s={s} />
      ))}
      {edificios.map((e, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: e.x,
            top: 1920 - e.h + (1 - baja) * 1300,
            width: e.w,
            height: e.h + 40,
            background: e.c,
            border: `7px solid ${TINTA}`,
            borderRadius: "14px 14px 0 0",
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 14,
            padding: 18,
            alignContent: "start",
          }}
        >
          {Array.from({ length: Math.floor(e.h / 90) * 2 }, (_, j) => (
            <div
              key={j}
              style={{
                height: 46,
                background: i === 3 && j === 4 ? "#fff6a8" : (j + i) % 3 ? "#bfe9ff" : "#fff6a8",
                border: `4px solid ${TINTA}`,
                borderRadius: 6,
              }}
            />
          ))}
        </div>
      ))}
    </AbsoluteFill>
  );
};

const Particulas: React.FC<{ n?: number; colores?: string[] }> = ({ n = 26, colores = COLORES }) => {
  const f = useCurrentFrame();
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const x = (i * 211) % 1080;
        const y = (((i * 389) % 1920) - f * (1.5 + (i % 5) * 0.6) + 1920 * 4) % 1920;
        const d = 10 + (i % 4) * 8;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + Math.sin(f / 20 + i) * 25,
              top: y,
              width: d,
              height: d,
              borderRadius: i % 3 ? "50%" : 4,
              background: colores[i % colores.length],
              opacity: 0.8,
              transform: `rotate(${f * 3 + i * 40}deg)`,
              boxShadow: `0 0 18px ${colores[i % colores.length]}`,
            }}
          />
        );
      })}
    </>
  );
};

const Pedestal: React.FC<{ x: number; s: number; color: string }> = ({ x, s, color }) => (
  <div style={{ position: "absolute", left: x - 170 * s, top: 1180, width: 340 * s, transformOrigin: "top" }}>
    <div
      style={{
        height: 70 * s,
        borderRadius: "50%",
        background: color,
        border: `6px solid ${TINTA}`,
        boxShadow: `0 0 60px ${color}`,
        position: "relative",
        zIndex: 2,
      }}
    />
    <div
      style={{
        height: 260 * s,
        marginTop: -36 * s,
        background: `linear-gradient(90deg, #2a2f55, #444b85 50%, #2a2f55)`,
        borderLeft: `6px solid ${TINTA}`,
        borderRight: `6px solid ${TINTA}`,
      }}
    />
  </div>
);

const Etiqueta: React.FC<{ x: number; texto: string; sub: string; desde: number; color: string }> = ({
  x,
  texto,
  sub,
  desde,
  color,
}) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const sp = spring({ frame: f - desde, fps, config: { damping: 10 } });
  return (
    <div
      style={{
        position: "absolute",
        left: x - 200,
        width: 400,
        top: 1290,
        textAlign: "center",
        transform: `scale(${sp}) translateY(${(1 - sp) * 40}px)`,
        fontFamily: FUENTE,
      }}
    >
      <div
        style={{
          display: "inline-block",
          background: color,
          border: `6px solid ${TINTA}`,
          borderRadius: 28,
          padding: "10px 26px",
          boxShadow: `0 8px 0 ${TINTA}`,
        }}
      >
        <div style={{ fontSize: 34, fontWeight: 800, color: TINTA, textTransform: "uppercase" }}>{texto}</div>
        <div style={{ fontSize: 54, fontWeight: 800, color: "#fff", WebkitTextStroke: `8px ${TINTA}`, paintOrder: "stroke fill" }}>
          {sub}
        </div>
      </div>
    </div>
  );
};

// Escenas 2 a 4: espacio liminal negro, dos productos, la cámara gira entre ellos.
const Liminal: React.FC<{ o: Comparacion }> = ({ o }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const abre = ease(f, T.liminal - 0.2, T.liminal + 0.5, fps, Easing.out(Easing.cubic)); // círculo que se abre
  const th = interpolate(t, [T.liminal, T.cta], [-0.6, 0.6]) + Math.sin(t * 1.3) * 0.12; // órbita
  const xa = 540 - 260 * Math.cos(th);
  const xb = 540 + 260 * Math.cos(th);
  const sa = 1 - 0.12 * Math.sin(th);
  const sb = 1 + 0.12 * Math.sin(th);
  const flota = (k: number) => Math.sin(t * 2.2 + k) * 18;
  const popA = spring({ frame: f - Math.round((T.liminal + 0.3) * fps), fps, config: { damping: 8 } });
  const popB = spring({ frame: f - Math.round((T.liminal + 0.8) * fps), fps, config: { damping: 8 } });
  const cant = o.b.cantidad ?? 2;
  const multi = ease(f, T.compara, T.compara + 0.8, fps, Easing.out(Easing.back(1.6))); // B se multiplica
  const sube = ease(f, T.cta, T.fin - 0.3, fps); // al final la cámara sube al cielo (loop)
  const sa_b = interpolate(multi, [0, 1], [1, 0.62]);
  const pa = num(o.a.precio);
  const pb = num(o.b.precio);
  const cuenta = ease(f, T.compara + 0.4, T.compara + 1.6, fps, Easing.out(Easing.cubic));
  const zoom = 1 + ease(f, T.respuesta - 0.15, T.respuesta + 0.15, fps) * 0.08 - ease(f, T.respuesta + 0.15, T.respuesta + 0.6, fps) * 0.08;
  return (
    <AbsoluteFill
      style={{
        clipPath: `circle(${abre * 150}% at 50% 69%)`,
        transform: `translateY(${sube * 1920}px) scale(${zoom})`,
      }}
    >
      <AbsoluteFill style={{ background: "radial-gradient(70% 50% at 50% 55%, #1d1240 0%, #07051a 60%, #000 100%)" }} />
      {/* piso de grilla neón */}
      <div
        style={{
          position: "absolute",
          left: -600,
          right: -600,
          top: 1240,
          height: 1400,
          backgroundImage:
            "linear-gradient(#ff5dd2 3px, transparent 3px), linear-gradient(90deg, #4de1ff 3px, transparent 3px)",
          backgroundSize: "120px 120px",
          backgroundPosition: `${th * 300}px ${t * 80}px`,
          transform: "perspective(700px) rotateX(70deg)",
          transformOrigin: "top",
          opacity: 0.55,
          WebkitMaskImage: "linear-gradient(to bottom, black 0%, transparent 70%)",
          maskImage: "linear-gradient(to bottom, black 0%, transparent 70%)",
        }}
      />
      {/* conos de luz */}
      {[xa, xb].map((x, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x - 260,
            top: 0,
            width: 520,
            height: 1260,
            background: `linear-gradient(180deg, transparent, ${i ? "#4de1ff" : "#ff5dd2"}33 70%, ${i ? "#4de1ff" : "#ff5dd2"}66)`,
            clipPath: "polygon(42% 0, 58% 0, 100% 100%, 0 100%)",
          }}
        />
      ))}
      <Particulas />
      <Pedestal x={xa} s={sa} color="#ff5dd2" />
      <Pedestal x={xb} s={sb} color="#4de1ff" />
      {/* producto A */}
      <div
        style={{
          position: "absolute",
          left: xa - 230 * sa,
          top: 900 + flota(0) - 60 * (1 - popA),
          width: 460 * sa,
          transform: `scale(${popA}) rotate(${Math.sin(t * 1.7) * 6}deg)`,
          transformOrigin: "bottom center",
        }}
      >
        <Img src={staticFile(o.a.fotoArchivo ?? "producto.png")} style={{ width: "100%", filter: CONTORNO }} />
      </div>
      {/* producto B (se multiplica en la comparación) */}
      {Array.from({ length: cant }, (_, i) => {
        const off = (i - (cant - 1) / 2) * 150 * multi;
        const visible = i === 0 ? 1 : multi;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: xb - 160 * sb * sa_b + off,
              top: 860 + flota(i + 2) + (1 - sa_b) * 200 - 60 * (1 - popB),
              width: 320 * sb * sa_b,
              opacity: visible,
              transform: `scale(${popB * (i === 0 ? 1 : multi)}) rotate(${Math.sin(t * 1.9 + i) * 7}deg)`,
              transformOrigin: "bottom center",
            }}
          >
            <Img src={staticFile(o.b.fotoArchivo ?? "conjunto.png")} style={{ width: "100%", filter: CONTORNO }} />
          </div>
        );
      })}
      <Etiqueta x={xa} texto={o.a.nombre} sub={plata(pa, o)} desde={Math.round((T.liminal + 1.2) * fps)} color="#ff5dd2" />
      <Etiqueta
        x={xb}
        texto={multi > 0.5 ? `${cant} × ${o.b.nombre}` : o.b.nombre}
        sub={multi > 0.01 ? plata(pb * (1 + (cant - 1) * cuenta), o) : plata(pb, o)}
        desde={Math.round((T.liminal + 1.5) * fps)}
        color="#4de1ff"
      />
      {/* "VS" que late en el medio */}
      <div
        style={{
          position: "absolute",
          left: 440,
          top: 1010,
          width: 200,
          textAlign: "center",
          fontFamily: FUENTE,
          fontWeight: 800,
          fontSize: 96,
          color: "#ffd23f",
          WebkitTextStroke: `12px ${TINTA}`,
          paintOrder: "stroke fill",
          transform: `scale(${popB * (1 + Math.sin(t * 6) * 0.06)}) rotate(-8deg)`,
        }}
      >
        VS
      </div>
    </AbsoluteFill>
  );
};

// Confeti y monedas en la respuesta.
const Festejo: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: 40 }, (_, i) => {
        const ang = (i / 40) * Math.PI * 2;
        const v = 18 + (i % 7) * 4;
        const tt = f / fps;
        const x = 540 + Math.cos(ang) * v * f;
        const y = 900 + Math.sin(ang) * v * f + 0.9 * tt * tt * 900;
        const moneda = i % 4 === 0;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: moneda ? 54 : 22,
              height: moneda ? 54 : 34,
              borderRadius: moneda ? "50%" : 4,
              background: moneda ? "#ffd23f" : COLORES[i % COLORES.length],
              border: `4px solid ${TINTA}`,
              transform: `rotate(${f * 12 + i * 20}deg)`,
              fontFamily: FUENTE,
              fontWeight: 800,
              fontSize: 30,
              color: TINTA,
              textAlign: "center",
              lineHeight: "46px",
            }}
          >
            {moneda ? "$" : ""}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

const Badge: React.FC<{ n: number }> = ({ n }) => (
  <div
    style={{
      position: "absolute",
      left: 56,
      top: 280,
      padding: "10px 24px",
      background: "#ffd23f",
      border: `6px solid ${TINTA}`,
      borderRadius: 22,
      boxShadow: `0 7px 0 ${TINTA}`,
      fontFamily: FUENTE,
      fontWeight: 800,
      fontSize: 44,
      color: TINTA,
    }}
  >
    FIND #{n}
  </div>
);

const Sfx: React.FC<{ s: number; f: string; v?: number }> = ({ s, f, v = 0.9 }) => {
  const { fps } = useVideoConfig();
  return (
    <Sequence from={Math.round(s * fps)} layout="none">
      <Audio src={staticFile(`sfx/${f}.wav`)} volume={v} />
    </Sequence>
  );
};

export const ComparacionVideo: React.FC<Comparacion> = (o) => {
  useFuente();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enCielo = f < (T.liminal + 0.6) * fps;
  const vuelve = f >= T.cta * fps;
  const s = (x: number) => Math.round(x * fps);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {(enCielo || vuelve) && (
        <AbsoluteFill style={vuelve ? { transform: `translateY(${(1 - ease(f, T.cta, T.fin - 0.3, fps)) * -1920}px)` } : {}}>
          <Sequence from={vuelve ? f : 0} layout="none">
            <Cielo />
          </Sequence>
        </AbsoluteFill>
      )}
      {f >= (T.liminal - 0.2) * fps && <Liminal o={o} />}
      {f >= s(T.respuesta) && f < s(T.cta) && (
        <Sequence from={s(T.respuesta)} layout="none">
          <Festejo />
        </Sequence>
      )}
      {/* textos */}
      <Sequence from={s(0.15)} durationInFrames={s(T.liminal - 0.15)} layout="none">
        <Titulo texto={o.hook} desde={0} top={470} size={92} />
      </Sequence>
      <Sequence from={s(T.liminal + 1.9)} durationInFrames={s(T.compara - T.liminal - 1.9)} layout="none">
        <Titulo texto={o.desarrollo[0] ?? ""} desde={0} top={480} size={72} />
      </Sequence>
      <Sequence from={s(T.compara)} durationInFrames={s(T.respuesta - T.compara)} layout="none">
        <Titulo texto={o.desarrollo[1] ?? ""} desde={0} top={480} size={72} />
      </Sequence>
      <Sequence from={s(T.respuesta)} durationInFrames={s(T.cta - T.respuesta)} layout="none">
        <Titulo texto={o.respuesta} desde={0} top={430} size={84} />
      </Sequence>
      <Sequence from={s(T.cta + 0.2)} layout="none">
        <Titulo texto={o.cta} desde={0} top={560} size={70} />
      </Sequence>
      {o.mostrar_find && <Badge n={o.find_n} />}
      {/* sonido */}
      <Sfx s={0} f="viento" v={0.6} />
      <Sfx s={0.15} f="golpe" />
      <Sfx s={2.4} f="whoosh" />
      <Sfx s={T.liminal + 0.3} f="boing" />
      <Sfx s={T.liminal + 0.8} f="boing" />
      <Sfx s={T.liminal + 1.2} f="pop" />
      <Sfx s={T.compara} f="whoosh" v={0.7} />
      <Sfx s={T.compara + 1.6} f="caja" />
      <Sfx s={T.respuesta} f="brillo" />
      <Sfx s={T.cta} f="whoosh" />
      {o.voz && <Audio src={staticFile(o.voz)} />}
    </AbsoluteFill>
  );
};
