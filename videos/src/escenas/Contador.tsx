import React from "react";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { FUENTE, useFuente } from "../Find";
import { Karaoke, Luces, useTextura } from "../Bloques";
import { BloqueCae, ProductoAro, Puntitos, SiluetaCamina, luzEscena } from "./comun";

// Contador: en una pieza liminal se arma la pared bloque a bloque y al lado de la silueta crece
// una torre de billetes (un tic por billete) mientras el contador gira sin parar. Apagón,
// parpadeo: la torre se desarma, queda una pila chica, aparece el producto y el contador
// frena en el precio real de la oferta. Dura 5 s (120 cuadros). Para temas de plata:
// "¿Cuánto pagás de más por…?", "Lo que gastás vs lo que ahorrarías".
export type ContadorProps = { mostrar_find?: boolean; hook: string; find_n: number; fotoArchivo?: string; acento?: string; precio?: string; moneda?: string };

export const CONTADOR_CUADROS = 120;
const PASO = 2;
const PARED = 6;
const BILLETES = 16;
const PINTA = [44, 54];
const APAGON = 60;
const DESARMA = 69;
const PRODUCTO = 72;
const QUEDAN = 3;
const TORRE_X = -0.7;

const Camara: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const t = Easing.inOut(Easing.cubic)(Math.min(f / CONTADOR_CUADROS, 1));
  // arranca abajo mirando la torre crecer, sube y orbita hacia el producto
  const a = 0.55 - t * 0.75 + Math.sin(f / 9) * 0.01;
  const r = 8.2 - t * 1.8;
  const y = 1.2 + t * 1.6;
  camera.position.set(Math.sin(a) * r, y + Math.sin(f / 7) * 0.03, Math.cos(a) * r);
  const sube = interpolate(f, [12, 44, 70, 90], [0.8, 2.4, 2.4, 1.2], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  camera.lookAt(0.1 - t * 0.6, sube, 0);
  return null;
};

const Escena: React.FC<ContadorProps> = (p) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tex = useTextura(p.fotoArchivo ?? "producto.png");
  const acento = p.acento ?? "#b6ff3b";
  const luz = luzEscena(f, APAGON);
  const pinta = interpolate(f, PINTA, [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const prod = spring({ frame: f - PRODUCTO, fps, config: { damping: 9, mass: 0.6 } });
  const h = 0.16;
  return (
    <>
      <color attach="background" args={["#000000"]} />
      <fog attach="fog" args={["#000000", 6, 16]} />
      <ambientLight intensity={0.22 * luz + 0.03} color="#8a7cff" />
      <pointLight position={[3, 3, 4]} intensity={30 * luz} color="#ffd9f2" />
      <pointLight position={[-4, 2.5, 2]} intensity={22 * luz} color="#9fb8ff" />
      <pointLight position={[0, 3.6, 0.8]} intensity={14 * luz} color="#ffffff" distance={7} />
      <Camara />
      <Luces />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#050505" roughness={0.35} />
      </mesh>
      <Puntitos caja={[9, 4.5, 6]} centro={[0, 0.3, -0.5]} luz={luz} />
      {/* pared del fondo: 3x2 bloques grandes con borde blanco */}
      {Array.from({ length: PARED }, (_, i) => (
        <BloqueCae key={`p${i}`} pos={[(i % 3 - 1) * 2.05, 0.82 + Math.floor(i / 3) * 1.66, -2.6]} size={[2.0, 1.6, 0.3]} t0={i * PASO} pinta={pinta} luz={luz} acento="#ffffff" caida={2} />
      ))}
      {/* torre de billetes con borde neón */}
      {Array.from({ length: BILLETES }, (_, i) => {
        const fuera = i >= QUEDAN ? interpolate(f, [DESARMA + (BILLETES - i) * 0.4, DESARMA + 6 + (BILLETES - i) * 0.4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1;
        if (fuera <= 0) return null;
        return (
          <group key={`b${i}`} scale={fuera} position={[TORRE_X + (i % 2 ? 0.04 : -0.04), 0, (i % 3 - 1) * 0.03]}>
            <BloqueCae pos={[0, h / 2 + i * (h + 0.01), 0]} size={[1.15, h, 0.6]} t0={(PARED + i) * PASO} pinta={pinta} luz={luz} acento={acento} caida={1.2} />
          </group>
        );
      })}
      <group position={[TORRE_X, QUEDAN * (h + 0.01) + 0.02, 0]}>
        <ProductoAro tex={tex} t0={PRODUCTO} escala={prod} acento={acento} ancho={1.45} />
      </group>
      <group position={[0.95, 0, 0.3]} rotation={[0, -0.45, 0]} scale={0.85}>
        <SiluetaCamina paso={0} caminando={0} mira={interpolate(f, [10, 40], [0.2, -0.3], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      </group>
      <EffectComposer>
        <Bloom intensity={1.6} luminanceThreshold={0.95} luminanceSmoothing={0.2} mipmapBlur />
      </EffectComposer>
    </>
  );
};

const Display: React.FC<{ precio?: string; moneda?: string }> = ({ precio, moneda = "US$" }) => {
  const f = useCurrentFrame();
  const luz = luzEscena(f, APAGON);
  const final = precio ?? "?";
  const gira = f < PRODUCTO;
  const azar = (k: number) => Math.floor(((Math.sin(f * 13.1 + k * 7.7) * 43758.5) % 1 + 1) % 1 * 10);
  const texto = gira ? final.replace(/[0-9]/g, (_, k) => String(azar(k))) : final;
  const golpe = interpolate(f, [PRODUCTO, PRODUCTO + 6], [1.25, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 1560, display: "flex", justifyContent: "center", opacity: Math.max(luz, 0.08) }}>
      <div
        style={{
          padding: "14px 40px",
          borderRadius: 22,
          border: "4px solid #b6ff3b",
          background: "rgba(6,10,4,0.75)",
          boxShadow: "0 0 34px #b6ff3b99",
          fontFamily: FUENTE,
          fontWeight: 800,
          fontSize: 96,
          color: gira ? "rgba(255,255,255,0.9)" : "#b6ff3b",
          transform: `scale(${gira ? 1 : golpe})`,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {moneda} {texto}
      </div>
    </div>
  );
};

export const ContadorVideo: React.FC<ContadorProps> = (p) => {
  useFuente();
  const { width, height } = useVideoConfig();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 40, position: [3, 1.2, 5] }} gl={{ antialias: true }}>
        <Escena {...p} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(90% 65% at 50% 50%, transparent 60%, rgba(0,0,0,0.55) 100%)" }} />
      <Karaoke texto={p.hook} />
      <Display precio={p.precio} moneda={p.moneda} />
      {p.mostrar_find && (
        <div style={{ position: "absolute", left: 56, top: 200, padding: "10px 22px", borderRadius: 18, border: "3px solid #4de1ff", background: "rgba(10,6,24,0.6)", fontFamily: FUENTE, fontWeight: 800, fontSize: 42, color: "#fff", boxShadow: "0 0 24px #4de1ff88" }}>
        FIND <span style={{ color: "#ffd23f" }}>#{p.find_n}</span>
      </div>
      )}
      {Array.from({ length: PARED + BILLETES }, (_, i) => (
        <Sequence key={i} from={i * PASO} layout="none">
          <Audio src={staticFile("sfx/tic.wav")} volume={0.5} />
        </Sequence>
      ))}
      <Sequence from={0} layout="none"><Audio src={staticFile("sfx/whoosh.wav")} volume={0.45} /></Sequence>
      <Sequence from={PINTA[0]} layout="none"><Audio src={staticFile("sfx/golpe.wav")} volume={0.6} /></Sequence>
      <Sequence from={APAGON} layout="none"><Audio src={staticFile("sfx/apagon.wav")} /></Sequence>
      <Sequence from={APAGON + 9} layout="none"><Audio src={staticFile("sfx/encendido.wav")} /></Sequence>
      <Sequence from={DESARMA} layout="none"><Audio src={staticFile("sfx/pop.wav")} volume={0.6} /></Sequence>
      <Sequence from={PRODUCTO} layout="none"><Audio src={staticFile("sfx/caja.wav")} /></Sequence>
      <Sequence from={PRODUCTO + 2} layout="none"><Audio src={staticFile("sfx/brillo.wav")} volume={0.7} /></Sequence>
    </AbsoluteFill>
  );
};
