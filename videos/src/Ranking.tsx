import React from "react";
import { AbsoluteFill, Audio, Img, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { FUENTE, useFuente } from "./Find";
import { pesos } from "./Radar";

// "Ranking": Top 3 ofertas de la semana con cuenta regresiva 3 -> 2 -> 1.
// Cinco partes que siguen a la voz: 0 intro, 1 puesto 3, 2 puesto 2, 3 puesto 1, 4 llamado a la acción.
// Los tiempos salen de radar-rank.mjs (se reescalan a la duración del WAV).
export type RankItem = { nombre: string; tienda: string; precio_ahora: number; precio_antes: number; pct: number; foto: string };
export type RankingProps = {
  id: string;
  categoria: string; // ej. "ZAPATILLAS"
  icono: string;
  items: RankItem[]; // 3 items: [puesto 1, puesto 2, puesto 3]
  fecha_precios: string;
  partes: { t0: number; t1: number }[];
  voz?: string;
  total_s: number;
};

const AMARILLO = "#FFD400";
const VERDE = "#19e07a";
const ROJO = "#ff3b4e";
const COLORES = ["#FFD400", "#cfd8e3", "#ff9a4d"]; // oro, plata, bronce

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

const useSalto = (lt: number, delay = 0, k = { damping: 9, stiffness: 140 }) => {
  const { fps } = useVideoConfig();
  return spring({ frame: Math.round((lt - delay) * fps), fps, config: k });
};

const Fondo: React.FC<{ f: number }> = ({ f }) => {
  const dx = Math.sin(f * 0.02) * 20;
  return (
    <AbsoluteFill>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920">
        <defs>
          <linearGradient id="rk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#6c3bff" />
            <stop offset="1" stopColor="#ff6fb5" />
          </linearGradient>
        </defs>
        <rect width={1080} height={1920} fill="url(#rk)" />
        {Array.from({ length: 14 }).map((_, i) => {
          const a = (i / 14) * Math.PI;
          return <polygon key={i} points={`540,1000 ${540 + Math.cos(a + f * 0.004) * 1800},${1000 - Math.sin(a + f * 0.004) * 1800} ${540 + Math.cos(a + f * 0.004 + 0.09) * 1800},${1000 - Math.sin(a + f * 0.004 + 0.09) * 1800}`} fill="#fff" opacity={0.07} />;
        })}
        {[[120, 260, 90], [930, 420, 70], [80, 1560, 80], [980, 1480, 100]].map(([x, y, r], i) => (
          <circle key={i} cx={x + dx * (i % 2 ? -1 : 1)} cy={y} r={r} fill="#fff" opacity={0.12} />
        ))}
      </svg>
    </AbsoluteFill>
  );
};

const Foto: React.FC<{ foto: string; w: number; rot?: number }> = ({ foto, w, rot = 0 }) => (
  <div style={{ width: w, height: w, background: "#fff", borderRadius: 48, border: "10px solid #000", boxShadow: "0 30px 50px rgba(0,0,0,.35)", transform: `rotate(${rot}deg)`, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
    <Img onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = "hidden"; }} src={foto.startsWith("http") ? foto : staticFile(foto)} style={{ width: "92%", height: "92%", objectFit: "contain" }} />
  </div>
);

const Intro: React.FC<{ p: RankingProps; lt: number }> = ({ p, lt }) => {
  const k = useSalto(lt, 0.1);
  const k2 = useSalto(lt, 0.5);
  return (
    <>
      <div style={{ position: "absolute", left: 540 - 250, top: 330, width: 500, height: 500, borderRadius: 250, background: "#fff", border: "10px solid #000", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 260, transform: `scale(${k}) rotate(${Math.sin(lt * 3) * 4}deg)`, boxShadow: "0 24px 40px rgba(0,0,0,.3)" }}>
        {p.icono}
      </div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 930, ...trazo, fontSize: 190, color: AMARILLO, transform: `scale(${Math.min(1, k2)})` }}>TOP 3</div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 1170, ...trazo, fontSize: 82, transform: `scale(${Math.min(1, k2)})` }}>{p.categoria}</div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 1330, ...trazo, fontSize: 56, color: VERDE, WebkitTextStroke: "10px #000" }}>de la semana</div>
    </>
  );
};

const Puesto: React.FC<{ item: RankItem; n: number; lt: number }> = ({ item, n, lt }) => {
  const k = useSalto(lt, 0.05);
  const kp = useSalto(lt, 0.55, { damping: 7, stiffness: 180 });
  const kd = useSalto(lt, 1.1, { damping: 6, stiffness: 200 });
  const col = COLORES[n - 1];
  return (
    <>
      <div style={{ position: "absolute", left: 60, top: 120, width: 300, height: 300, borderRadius: 150, background: col, border: "12px solid #000", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FUENTE, fontWeight: 800, fontSize: 220, color: "#000", transform: `scale(${k}) rotate(${-8 + Math.sin(lt * 4) * 3}deg)`, boxShadow: "0 20px 36px rgba(0,0,0,.35)" }}>
        {n}
      </div>
      <div style={{ position: "absolute", left: 540 - 300 + 60, top: 330, transform: `scale(${k})` }}>
        <Foto foto={item.foto} w={600} rot={n === 2 ? 3 : -3} />
      </div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 1000, ...trazo, fontSize: 60, WebkitTextStroke: "10px #000", transform: `scale(${Math.min(1, k)})` }}>{item.nombre}</div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 1130, ...trazo, fontSize: 50, color: "#e9e9ff", WebkitTextStroke: "8px #000" }}>en {item.tienda}</div>
      <div style={{ position: "absolute", left: 70, top: 1240, width: 940, display: "flex", justifyContent: "center", alignItems: "center", gap: 36, transform: `scale(${Math.max(0, kp)})` }}>
        <div style={{ fontFamily: FUENTE, fontWeight: 800, fontSize: 70, color: "#fff", textDecoration: "line-through", textDecorationColor: ROJO, textDecorationThickness: 10, textShadow: "5px 5px 0 #000" }}>{pesos(item.precio_antes)}</div>
        <div style={{ background: VERDE, border: "10px solid #000", borderRadius: 36, padding: "14px 34px", fontFamily: FUENTE, fontWeight: 800, fontSize: 96, color: "#fff", textShadow: "5px 5px 0 #000" }}>{pesos(item.precio_ahora)}</div>
      </div>
      <div style={{ position: "absolute", right: 50, top: 190, transform: `scale(${Math.max(0, kd)}) rotate(${10 + Math.sin(lt * 5) * 4}deg)`, background: ROJO, border: "10px solid #000", borderRadius: 120, width: 250, height: 250, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: FUENTE, fontWeight: 800, fontSize: 86, color: "#fff", textShadow: "5px 5px 0 #000" }}>
        -{item.pct}%
      </div>
    </>
  );
};

const Cierre: React.FC<{ lt: number; f: number }> = ({ lt, f }) => {
  const k = useSalto(lt, 0.1);
  const k2 = useSalto(lt, 0.6);
  const k3 = useSalto(lt, 1.1);
  const rebote = Math.sin(f * 0.3) * 16;
  return (
    <>
      <div style={{ position: "absolute", left: 540 - 220, top: 330, width: 440, height: 440, borderRadius: 220, background: "#fff", border: "10px solid #000", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 230, transform: `scale(${k})` }}>📡</div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 860, ...trazo, fontSize: 74, transform: `scale(${Math.min(1, k2)})` }}>Todas las ofertas en el Radar</div>
      <div style={{ position: "absolute", left: 40, width: 1000, top: 1090, ...trazo, fontSize: 104, color: AMARILLO, transform: `scale(${Math.min(1, k3)})` }}>Link en el perfil</div>
      <div style={{ position: "absolute", left: 540 - 60, top: 1330 + rebote, fontSize: 140 }}>👇</div>
    </>
  );
};

export const RankingVideo: React.FC<RankingProps> = (p) => {
  useFuente();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const i = Math.max(0, p.partes.findIndex((x) => t >= x.t0 && t < x.t1));
  const parte = p.partes[i] ?? p.partes[p.partes.length - 1];
  const lt = Math.max(0, t - parte.t0);
  const destello = p.partes.reduce((m, x) => Math.max(m, interpolate(t, [x.t0 - 0.02, x.t0 + 0.04, x.t0 + 0.22], [0, 0.9, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })), 0);
  return (
    <AbsoluteFill style={{ background: "#000", fontFamily: FUENTE, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${1 + Math.sin(f * 0.012) * 0.015})` }}>
        <Fondo f={f} />
        {i === 0 && <Intro p={p} lt={lt} />}
        {i === 1 && <Puesto item={p.items[2]} n={3} lt={lt} />}
        {i === 2 && <Puesto item={p.items[1]} n={2} lt={lt} />}
        {i === 3 && <Puesto item={p.items[0]} n={1} lt={lt} />}
        {i === 4 && <Cierre lt={lt} f={f} />}
      </AbsoluteFill>
      <div style={{ position: "absolute", bottom: 56, width: "100%", textAlign: "center", fontFamily: FUENTE, fontWeight: 600, fontSize: 30, color: "#fff", textShadow: "0 0 8px #000, 0 0 8px #000", opacity: 0.9 }}>
        Precios del {p.fecha_precios}
      </div>
      <AbsoluteFill style={{ background: "#fff", opacity: destello, pointerEvents: "none" }} />
      {p.partes.map((x, n) => (
        <Sequence key={n} from={Math.round(x.t0 * fps)} layout="none">
          <Audio src={staticFile(n === 0 ? "sfx/golpe.wav" : n === 3 ? "sfx/brillo.wav" : "sfx/whoosh.wav")} volume={0.7} />
        </Sequence>
      ))}
      {p.voz && <Audio src={staticFile(p.voz)} volume={1} />}
    </AbsoluteFill>
  );
};

export const duracionRanking = (p: RankingProps, fps: number) => Math.round((p.total_s + 0.4) * fps);
