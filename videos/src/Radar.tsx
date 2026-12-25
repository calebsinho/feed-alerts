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

// "Radar": video de situación con personaje para Radar de Ofertas (dibujo animado 2D, sin placa de video).
// Seis partes que siguen a la voz: 1 contexto, 2 precio de lista, 3 el radar lo encuentra,
// 4 el descuento, 5 final feliz, 6 llamado a la acción. Los tiempos salen de radar.mjs.
export type RadarProps = {
  id: string;
  escena: "calle" | "oficina" | "regalo";
  personaje: { nombre: string; mujer: boolean; pelo: string; remera: string; piel: string };
  icono: string; // emoji de lo que necesita el personaje
  producto: { nombre: string; tienda: string; precio_ahora: number; precio_antes: number; pct: number; foto: string };
  fecha_precios: string; // ej. "30/11"
  partes: { t0: number; t1: number; textos: string[] }[];
  sello?: string; // ej. "¡BIENVENIDA!"
  voz?: string; // archivo dentro de public/
  total_s: number;
};

const AMARILLO = "#FFD400";
const VERDE = "#19e07a";
const ROJO = "#ff3b4e";

export const pesos = (n: number) => "$" + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

const trazo: React.CSSProperties = {
  fontFamily: FUENTE,
  fontWeight: 800,
  color: "#fff",
  WebkitTextStroke: "14px #000",
  paintOrder: "stroke fill",
  textAlign: "center",
  lineHeight: 1.05,
  textTransform: "uppercase",
};

const FONDOS: Record<string, [string, string, string]> = {
  calle: ["#4cc9ff", "#bdefff", "#3b4a6b"],
  oficina: ["#ffd9a8", "#fff1dc", "#6b4f3a"],
  regalo: ["#ff9fcf", "#ffe0ef", "#7a4a63"],
};

// ---------- fondo ----------
const Fondo: React.FC<{ escena: string; f: number }> = ({ escena, f }) => {
  const [a, b, suelo] = FONDOS[escena];
  const dx = Math.sin(f * 0.02) * 14;
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute" }}>
        <defs>
          <linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={a} />
            <stop offset="1" stopColor={b} />
          </linearGradient>
        </defs>
        <rect width="1080" height="1920" fill="url(#cielo)" />
        <g transform={`translate(${dx},0)`}>
          {escena === "calle" &&
            [0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <rect x={-40 + i * 250} y={720 - (i % 3) * 120} width={210} height={1200} fill={["#5a6a8a", "#6f7fa0", "#4b5a7a"][i % 3]} stroke="#1b2540" strokeWidth={8} />
                {[0, 1, 2, 3, 4].map((r) =>
                  [0, 1].map((c) => (
                    <rect key={r * 2 + c} x={-10 + i * 250 + c * 90} y={780 - (i % 3) * 120 + r * 110} width={60} height={70} fill="#ffe9a6" stroke="#1b2540" strokeWidth={5} />
                  )),
                )}
              </g>
            ))}
          {escena === "oficina" && (
            <g>
              <rect x={90} y={380} width={420} height={520} rx={18} fill="#aee6ff" stroke="#3a2a1c" strokeWidth={10} />
              <line x1={300} y1={380} x2={300} y2={900} stroke="#3a2a1c" strokeWidth={10} />
              <line x1={90} y1={640} x2={510} y2={640} stroke="#3a2a1c" strokeWidth={10} />
              <rect x={640} y={420} width={300} height={200} rx={12} fill="#fff" stroke="#3a2a1c" strokeWidth={10} />
              <polyline points="670,580 740,520 800,550 880,460" fill="none" stroke={VERDE} strokeWidth={14} />
              <rect x={90} y={1180} width={900} height={40} fill="#8a5d3b" stroke="#3a2a1c" strokeWidth={8} />
            </g>
          )}
          {escena === "regalo" && (
            <g>
              {[0, 1, 2, 3].map((i) => (
                <g key={i} transform={`translate(${120 + i * 270},${520 + Math.sin(f * 0.05 + i) * 18})`}>
                  <ellipse cx={0} cy={0} rx={70} ry={90} fill={["#ff4d6d", "#ffd400", "#4cc9ff", "#7cff6b"][i]} stroke="#3a1c2e" strokeWidth={7} />
                  <line x1={0} y1={90} x2={10} y2={220} stroke="#3a1c2e" strokeWidth={6} />
                </g>
              ))}
              <rect x={0} y={1180} width={1080} height={20} fill="#ffb3d6" />
            </g>
          )}
        </g>
        <rect x={0} y={1390} width={1080} height={530} fill={suelo} />
        <rect x={0} y={1390} width={1080} height={14} fill="#000" opacity={0.35} />
      </svg>
    </AbsoluteFill>
  );
};

// ---------- personaje ----------
type Estado = "triste" | "shock" | "feliz";
const Persona: React.FC<{ p: RadarProps["personaje"]; estado: Estado; f: number; escala?: number; x?: number; y?: number }> = ({
  p,
  estado,
  f,
  escala = 1,
  x = 540,
  y = 1470,
}) => {
  const bob = Math.sin(f * 0.18) * (estado === "feliz" ? 14 : 5);
  const parpadeo = f % 90 > 86;
  const brazos = estado === "feliz" ? -1 : estado === "shock" ? -0.35 : 0.2;
  const sacudida = estado === "shock" ? Math.sin(f * 1.8) * 6 : 0;
  return (
    <g transform={`translate(${x + sacudida},${y + bob}) scale(${escala})`}>
      <ellipse cx={0} cy={140} rx={190} ry={26} fill="#000" opacity={0.25} />
      {/* piernas */}
      <rect x={-80} y={20} width={64} height={130} rx={20} fill="#2b3350" stroke="#000" strokeWidth={8} />
      <rect x={16} y={20} width={64} height={130} rx={20} fill="#2b3350" stroke="#000" strokeWidth={8} />
      {/* cuerpo */}
      <rect x={-125} y={-290} width={250} height={330} rx={70} fill={p.remera} stroke="#000" strokeWidth={9} />
      {/* brazos */}
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * 128},-220) rotate(${s * (20 + brazos * 130)})`}>
          <rect x={-26} y={0} width={52} height={190} rx={26} fill={p.remera} stroke="#000" strokeWidth={8} />
          <circle cx={0} cy={196} r={34} fill={p.piel} stroke="#000" strokeWidth={8} />
        </g>
      ))}
      {/* cabeza */}
      <g transform={`translate(0,-420)`}>
        {p.mujer && <rect x={-135} y={-90} width={270} height={290} rx={110} fill={p.pelo} stroke="#000" strokeWidth={9} />}
        <circle cx={0} cy={0} r={125} fill={p.piel} stroke="#000" strokeWidth={9} />
        <path d={p.mujer ? "M-128 -30 Q-80 -150 40 -120 Q120 -100 128 -20 Q60 -80 -128 -30Z" : "M-125 -20 Q-110 -150 10 -135 Q125 -120 125 -20 Q70 -85 -125 -20Z"} fill={p.pelo} stroke="#000" strokeWidth={9} />
        {/* ojos */}
        {[-48, 48].map((ex) => (
          <g key={ex}>
            <ellipse cx={ex} cy={8} rx={estado === "shock" ? 24 : 18} ry={parpadeo ? 3 : estado === "shock" ? 30 : 24} fill="#fff" stroke="#000" strokeWidth={6} />
            {!parpadeo && <circle cx={ex + (estado === "triste" ? 0 : 2)} cy={estado === "triste" ? 16 : 8} r={9} fill="#000" />}
          </g>
        ))}
        {/* cejas */}
        <line x1={-80} y1={estado === "triste" ? -28 : -38} x2={-20} y2={estado === "triste" ? -44 : -34} stroke="#000" strokeWidth={9} strokeLinecap="round" />
        <line x1={80} y1={estado === "triste" ? -28 : -38} x2={20} y2={estado === "triste" ? -44 : -34} stroke="#000" strokeWidth={9} strokeLinecap="round" />
        {/* boca */}
        {estado === "feliz" && <path d="M-55 55 Q0 125 55 55 Z" fill="#7a1f2b" stroke="#000" strokeWidth={8} />}
        {estado === "triste" && <path d="M-45 85 Q0 45 45 85" fill="none" stroke="#000" strokeWidth={9} strokeLinecap="round" />}
        {estado === "shock" && <ellipse cx={0} cy={75} rx={26} ry={34} fill="#7a1f2b" stroke="#000" strokeWidth={8} />}
        {estado !== "feliz" && <path d="M110 -40 q18 34 0 52 q-18 -18 0 -52z" fill="#7fd6ff" stroke="#000" strokeWidth={5} transform={`translate(0,${(f % 40) * 1.2})`} opacity={0.9} />}
      </g>
    </g>
  );
};

// ---------- piezas ----------
const useSalto = (lt: number, delay = 0, k = { damping: 9, stiffness: 140 }) => {
  const { fps } = useVideoConfig();
  return spring({ frame: Math.round((lt - delay) * fps), fps, config: k });
};

const Tarjeta: React.FC<{ foto: string; w: number; rot?: number }> = ({ foto, w, rot = 0 }) => (
  <div
    style={{
      width: w,
      height: w,
      background: "#fff",
      borderRadius: 48,
      border: "10px solid #000",
      boxShadow: "0 30px 50px rgba(0,0,0,.35)",
      transform: `rotate(${rot}deg)`,
      overflow: "hidden",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <Img onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = "hidden"; }} src={foto.startsWith("http") ? foto : staticFile(foto)} style={{ width: "92%", height: "92%", objectFit: "contain" }} />
  </div>
);

const Etiqueta: React.FC<{ texto: string; color: string; escala: number; rot: number }> = ({ texto, color, escala, rot }) => (
  <div style={{ transform: `rotate(${rot}deg) scale(${escala})`, transformOrigin: "50% 0%" }}>
    <div style={{ width: 8, height: 90, background: "#000", margin: "0 auto" }} />
    <div
      style={{
        background: color,
        border: "10px solid #000",
        borderRadius: 40,
        padding: "26px 54px",
        fontFamily: FUENTE,
        fontWeight: 800,
        fontSize: 120,
        color: "#fff",
        WebkitTextStroke: "0px",
        textShadow: "6px 6px 0 #000",
        position: "relative",
      }}
    >
      <div style={{ position: "absolute", top: 18, left: "50%", marginLeft: -16, width: 32, height: 32, borderRadius: 16, background: "#fff", border: "6px solid #000" }} />
      <div style={{ marginTop: 34 }}>{texto}</div>
    </div>
  </div>
);

const Confeti: React.FC<{ lt: number }> = ({ lt }) => (
  <svg width={1080} height={1920} style={{ position: "absolute", pointerEvents: "none" }}>
    {Array.from({ length: 46 }).map((_, i) => {
      const a = (i / 46) * Math.PI * 2 + i;
      const v = 520 + ((i * 97) % 380);
      const x = 540 + Math.cos(a) * v * Math.min(1, lt * 1.6);
      const y = 760 + Math.sin(a) * v * 0.7 * Math.min(1, lt * 1.6) + lt * lt * 520;
      return <rect key={i} x={x} y={y} width={26} height={14} fill={["#ffd400", "#ff3b4e", "#4cc9ff", "#19e07a", "#fff"][i % 5]} stroke="#000" strokeWidth={3} transform={`rotate(${lt * 500 + i * 40},${x},${y})`} opacity={interpolate(lt, [0, 0.2, 1.8], [0, 1, 0], { extrapolateRight: "clamp" })} />;
    })}
  </svg>
);

// ---------- partes ----------
const Parte0: React.FC<{ p: RadarProps; lt: number }> = ({ p, lt }) => {
  const k = useSalto(lt, 0.2);
  return (
    <div style={{ position: "absolute", left: 540 - 280, top: 380, width: 560, transform: `scale(${k}) rotate(${Math.sin(lt * 3) * 3}deg)` }}>
      <div style={{ background: "#fff", border: "10px solid #000", borderRadius: 220, height: 440, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 230, boxShadow: "0 24px 40px rgba(0,0,0,.3)" }}>
        <span style={{ transform: `scale(${1 + Math.sin(lt * 7) * 0.06})` }}>{p.icono}</span>
      </div>
      {[0, 1].map((i) => (
        <div key={i} style={{ position: "absolute", bottom: -34 - i * 40, left: 120 - i * 70, width: 54 - i * 18, height: 54 - i * 18, borderRadius: "50%", background: "#fff", border: "8px solid #000" }} />
      ))}
      <div style={{ position: "absolute", top: -50, right: -30, fontFamily: FUENTE, fontWeight: 800, fontSize: 170, color: ROJO, WebkitTextStroke: "10px #000", paintOrder: "stroke fill" }}>?</div>
    </div>
  );
};

const Parte1: React.FC<{ p: RadarProps; lt: number }> = ({ p, lt }) => {
  const k = useSalto(lt, 0.15);
  const t = useSalto(lt, 0.9, { damping: 6, stiffness: 200 });
  const swing = Math.sin(lt * 5) * 6 * Math.exp(-lt * 0.6);
  return (
    <>
      <div style={{ position: "absolute", left: 540 - 270, top: 250, transform: `scale(${k})` }}>
        <Tarjeta foto={p.producto.foto} w={540} rot={-4} />
      </div>
      <div style={{ position: "absolute", left: 540 - 250, top: 700, width: 500, display: "flex", justifyContent: "center", transform: `scale(${Math.max(0, t)})` }}>
        <Etiqueta texto={pesos(p.producto.precio_antes)} color="#c0182b" escala={1} rot={swing} />
      </div>
      <div style={{ position: "absolute", left: 90, top: 640, ...trazo, fontSize: 130, color: AMARILLO, transform: `rotate(-12deg) scale(${Math.max(0, t)})` }}>¡Uf!</div>
    </>
  );
};

const Parte2: React.FC<{ p: RadarProps; lt: number; f: number }> = ({ p, lt, f }) => {
  const { fps } = useVideoConfig();
  const entra = useSalto(lt, 0, { damping: 12, stiffness: 120 });
  const ping = Math.max(0, lt - 0.9);
  const tarjeta = useSalto(lt, 1.3, { damping: 11, stiffness: 150 });
  const baja = interpolate(lt, [2.0, 3.4], [p.producto.precio_antes, p.producto.precio_ahora], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const barrido = (f * 5) % 360;
  return (
    <div style={{ position: "absolute", left: 540 - 350, top: 150 + (1 - entra) * 1200, width: 700, height: 1260, background: "#0b1220", border: "14px solid #000", borderRadius: 90, boxShadow: "0 40px 60px rgba(0,0,0,.4)", overflow: "hidden" }}>
      <div style={{ ...trazo, WebkitTextStroke: "0px", textShadow: "none", fontSize: 40, color: VERDE, marginTop: 36 }}>RADAR DE OFERTAS</div>
      <svg width={672} height={620} viewBox="0 0 672 620" style={{ marginTop: 10 }}>
        {[90, 170, 250, 300].map((r) => (
          <circle key={r} cx={336} cy={310} r={r} fill="none" stroke={VERDE} strokeWidth={3} opacity={0.5} />
        ))}
        <line x1={36} y1={310} x2={636} y2={310} stroke={VERDE} opacity={0.3} />
        <line x1={336} y1={10} x2={336} y2={610} stroke={VERDE} opacity={0.3} />
        <g transform={`rotate(${barrido},336,310)`}>
          <path d="M336 310 L636 310 A300 300 0 0 0 600 190Z" fill={VERDE} opacity={0.35} />
          <line x1={336} y1={310} x2={636} y2={310} stroke={VERDE} strokeWidth={6} />
        </g>
        {ping > 0 && <circle cx={470} cy={190} r={14 + ping * 90} fill="none" stroke={AMARILLO} strokeWidth={8} opacity={Math.max(0, 1 - ping * 0.9)} />}
        {lt > 0.9 && <circle cx={470} cy={190} r={22} fill={AMARILLO} stroke="#000" strokeWidth={5} />}
      </svg>
      <div style={{ position: "absolute", left: 28, right: 28, top: 700, transform: `translateY(${(1 - tarjeta) * 700}px)`, background: "#fff", border: "8px solid #000", borderRadius: 40, padding: 22, display: "flex", gap: 22, alignItems: "center" }}>
        <div style={{ width: 210, height: 210, flex: "none", border: "6px solid #000", borderRadius: 24, overflow: "hidden", background: "#fff" }}>
          <Img onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = "hidden"; }} src={p.producto.foto.startsWith("http") ? p.producto.foto : staticFile(p.producto.foto)} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        </div>
        <div style={{ fontFamily: FUENTE, fontWeight: 800, color: "#111", lineHeight: 1.1 }}>
          <div style={{ fontSize: 34 }}>{p.producto.nombre}</div>
          <div style={{ fontSize: 30, color: "#555", marginTop: 6 }}>{p.producto.tienda}</div>
          <div style={{ fontSize: 66, color: lt > 3.3 ? "#0c9a4a" : "#111", marginTop: 8 }}>{pesos(baja)}</div>
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 40, width: "100%", textAlign: "center", fontFamily: FUENTE, fontWeight: 600, fontSize: 28, color: "#9fb3c8" }}>
        {Math.round(fps) ? "Precio del " + p.fecha_precios : ""}
      </div>
    </div>
  );
};

const Parte3: React.FC<{ p: RadarProps; lt: number }> = ({ p, lt }) => {
  const k = useSalto(lt, 0.05, { damping: 7, stiffness: 170 });
  return (
    <>
      <Confeti lt={lt} />
      <div style={{ position: "absolute", left: 540 - 330, top: 330, transform: `scale(${k}) rotate(${-8 + Math.sin(lt * 6) * 3}deg)` }}>
        <div style={{ width: 660, height: 660, borderRadius: "50%", background: ROJO, border: "14px solid #000", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 30px 50px rgba(0,0,0,.4)" }}>
          <div style={{ ...trazo, fontSize: 250, WebkitTextStroke: "16px #000" }}>-{p.producto.pct}%</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, width: 1080, top: 1060, textAlign: "center", transform: `scale(${Math.min(1, k)})` }}>
        <div style={{ ...trazo, fontSize: 70, color: "#fff", textDecoration: "line-through", textDecorationThickness: 12, opacity: 0.85 }}>{pesos(p.producto.precio_antes)}</div>
        <div style={{ ...trazo, fontSize: 160, color: AMARILLO, marginTop: 6 }}>{pesos(p.producto.precio_ahora)}</div>
      </div>
    </>
  );
};

const Parte4: React.FC<{ p: RadarProps; lt: number }> = ({ p, lt }) => {
  const k = useSalto(lt, 0.2);
  const chip = useSalto(lt, 0.8, { damping: 8, stiffness: 180 });
  const ahorro = p.producto.precio_antes - p.producto.precio_ahora;
  const sel = useSalto(lt, 1.6, { damping: 6, stiffness: 220 });
  return (
    <>
      <div style={{ position: "absolute", left: 540 - 215, top: 160 + Math.sin(lt * 3) * 12, transform: `scale(${k}) rotate(${Math.sin(lt * 2) * 3}deg)` }}>
        <Tarjeta foto={p.producto.foto} w={430} />
      </div>
      <div style={{ position: "absolute", left: 0, width: 1080, top: 690, display: "flex", justifyContent: "center", transform: `scale(${Math.max(0, chip)})` }}>
        <div style={{ background: VERDE, border: "10px solid #000", borderRadius: 50, padding: "18px 50px", ...trazo, WebkitTextStroke: "0px", textShadow: "6px 6px 0 #000", fontSize: 76 }}>
          Ahorró {pesos(ahorro)}
        </div>
      </div>
      {p.sello && (
        <div style={{ position: "absolute", left: 540 - 340, top: 880, width: 680, textAlign: "center", ...trazo, fontSize: 100, color: ROJO, WebkitTextStroke: "0px", border: "14px solid " + ROJO, borderRadius: 30, padding: 14, background: "rgba(255,255,255,.85)", transform: `rotate(-8deg) scale(${Math.max(0, sel)})` }}>
          {p.sello}
        </div>
      )}
      <div style={{ position: "absolute", right: 60, top: 840, fontSize: 150, transform: `rotate(${Math.sin(lt * 4) * 12}deg)` }}>{p.escena === "regalo" ? "🎁" : p.escena === "oficina" ? "💼" : "🎉"}</div>
      <Confeti lt={Math.max(0, lt - 0.3)} />
    </>
  );
};

const Parte5: React.FC<{ lt: number; f: number }> = ({ lt, f }) => {
  const k = useSalto(lt, 0.05);
  const k2 = useSalto(lt, 0.3);
  const k3 = useSalto(lt, 0.7);
  return (
    <>
      <div style={{ position: "absolute", left: 540 - 250, top: 300, width: 500, height: 500, transform: `scale(${k})` }}>
        <svg width={500} height={500} viewBox="0 0 500 500">
          <circle cx={250} cy={250} r={236} fill="#0b1220" stroke="#000" strokeWidth={14} />
          {[70, 140, 200].map((r) => (
            <circle key={r} cx={250} cy={250} r={r} fill="none" stroke={VERDE} strokeWidth={4} opacity={0.6} />
          ))}
          <g transform={`rotate(${(f * 6) % 360},250,250)`}>
            <path d="M250 250 L486 250 A236 236 0 0 0 450 130Z" fill={VERDE} opacity={0.4} />
            <line x1={250} y1={250} x2={486} y2={250} stroke={VERDE} strokeWidth={7} />
          </g>
          <circle cx={340} cy={160} r={18} fill={AMARILLO} stroke="#000" strokeWidth={5} />
        </svg>
      </div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 860, ...trazo, fontSize: 74, transform: `scale(${Math.min(1, k2)})` }}>Todas las ofertas en el Radar</div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 1090, ...trazo, fontSize: 104, color: AMARILLO, transform: `scale(${Math.min(1, k3)})` }}>Link en el perfil</div>
    </>
  );
};

// ---------- subtítulos ----------
const Subtitulos: React.FC<{ p: RadarProps; t: number }> = ({ p, t }) => {
  const i = p.partes.findIndex((x) => t >= x.t0 && t < x.t1);
  if (i < 0) return null;
  const parte = p.partes[i];
  if (i === 2 || i === 3 || i === 5) return null; // esas partes ya tienen texto grande propio
  const n = parte.textos.length;
  if (n === 0) return null;
  const j = Math.min(n - 1, Math.floor(((t - parte.t0) / (parte.t1 - parte.t0)) * n));
  const lt = t - parte.t0 - (j * (parte.t1 - parte.t0)) / n;
  const k = Math.min(1, lt * 9);
  return (
    <div style={{ position: "absolute", left: 50, width: 980, top: 1000, ...trazo, fontSize: 72, transform: `scale(${0.8 + 0.2 * k})`, opacity: k }}>
      {parte.textos[j]}
    </div>
  );
};

// ---------- video ----------
export const RadarVideo: React.FC<RadarProps> = (p) => {
  useFuente();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const i = Math.max(0, p.partes.findIndex((x) => t >= x.t0 && t < x.t1));
  const parte = p.partes[i] ?? p.partes[p.partes.length - 1];
  const lt = Math.max(0, t - parte.t0);
  const estado: Estado = i === 1 || i === 2 ? "shock" : i >= 3 ? "feliz" : "triste";
  const zoom = 1 + Math.sin(f * 0.012) * 0.015 + (i === 4 ? 0.05 : 0);
  const cuerpoVisible = i !== 2 && i !== 5;
  const destello = p.partes.reduce((m, x) => Math.max(m, interpolate(t, [x.t0 - 0.02, x.t0 + 0.04, x.t0 + 0.22], [0, 0.9, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })), 0);
  return (
    <AbsoluteFill style={{ background: "#000", fontFamily: FUENTE, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <Fondo escena={p.escena} f={f} />
        {cuerpoVisible && (
          <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute" }}>
            <Persona p={p.personaje} estado={estado} f={f} y={i === 4 ? 1670 : 1640} escala={i === 4 ? 0.85 : 0.8} />
          </svg>
        )}
        {i === 0 && <Parte0 p={p} lt={lt} />}
        {i === 1 && <Parte1 p={p} lt={lt} />}
        {i === 2 && <Parte2 p={p} lt={lt} f={f} />}
        {i === 3 && <Parte3 p={p} lt={lt} />}
        {i === 4 && <Parte4 p={p} lt={lt} />}
        {i === 5 && <Parte5 lt={lt} f={f} />}
      </AbsoluteFill>
      <Subtitulos p={p} t={t} />
      <div style={{ position: "absolute", bottom: 56, width: "100%", textAlign: "center", fontFamily: FUENTE, fontWeight: 600, fontSize: 30, color: "#fff", textShadow: "0 0 8px #000, 0 0 8px #000", opacity: 0.9 }}>
        Precio del {p.fecha_precios}
      </div>
      <AbsoluteFill style={{ background: "#fff", opacity: destello, pointerEvents: "none" }} />
      {p.partes.map((x, n) => (
        <Sequence key={n} from={Math.round(x.t0 * fps)} layout="none">
          <Audio src={staticFile(n === 0 ? "sfx/golpe.wav" : n === 2 ? "sfx/brillo.wav" : n === 3 ? "sfx/caja.wav" : "sfx/whoosh.wav")} volume={0.7} />
        </Sequence>
      ))}
      <Sequence from={Math.round((p.partes[2].t0 + 0.9) * fps)} layout="none">
        <Audio src={staticFile("sfx/pop.wav")} volume={0.9} />
      </Sequence>
      {p.voz && <Audio src={staticFile(p.voz)} volume={1} />}
    </AbsoluteFill>
  );
};

export const duracionRadar = (p: RadarProps, fps: number) => Math.round((p.total_s + 0.4) * fps);
