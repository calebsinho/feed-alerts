import React, { useEffect, useMemo, useState } from "react";
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  continueRender,
  delayRender,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { FUENTE, useFuente } from "./Find";
import { Persona, TipoPersona } from "./Personas";

// Estante que se arma bloque a bloque: bordes de neón, se pinta, se apaga, se prende
// y aparece el producto arriba. Estilo 3D de dibujo animado con brillo (bloom).
export type Estilo = "ciudad" | "pieza" | "tienda" | "liminal" | "atardecer";
export type BloquesProps = { mostrar_find?: boolean; hook: string; find_n: number; fotoArchivo?: string; estilo?: Estilo; acento?: string; persona?: TipoPersona; personaColor?: string; personaOjos?: boolean };

// Cada ambiente: fondo, niebla, piso y color de neón por defecto. El estante siempre es grafito.
const AMBIENTES: Record<Estilo, { fondo: string; niebla: [number, number]; piso: string; acento: string; luz: number; grilla?: [string, string] }> = {
  ciudad: { fondo: "#0a0618", niebla: [12, 34], piso: "#120a26", acento: "#b6ff3b", luz: 1, grilla: ["#ff4fd8", "#3a2a8a"] },
  pieza: { fondo: "#100a1c", niebla: [14, 30], piso: "#2a1d18", acento: "#b06bff", luz: 0.9 },
  tienda: { fondo: "#efe7dc", niebla: [16, 40], piso: "#d9c2a0", acento: "#ffffff", luz: 2.2 },
  liminal: { fondo: "#000000", niebla: [7, 17], piso: "#050505", acento: "#b6ff3b", luz: 0.7 },
  atardecer: { fondo: "#2a0d3a", niebla: [14, 38], piso: "#1d0a2c", acento: "#ff4fd8", luz: 1, grilla: ["#ff9a3d", "#7a2a8a"] },
};

const PASO = 2; // cuadros entre bloque y bloque (un "tic" por bloque)
const FIN_ARMADO = 50;
const PINTA = [52, 70];
const APAGON = 74;
const PRODUCTO = 88;
const NEON = ["#ff4fd8", "#ffd23f", "#4de1ff", "#8f7bff"];
const PASTEL = ["#ff7eb6", "#ffd66b", "#5fe3ff", "#a594ff"];

type Bloque = { pos: [number, number, number]; size: [number, number, number]; fila: number };

const armarEstante = (): Bloque[] => {
  const out: Bloque[] = [];
  const pisos = [0.15, 1.25, 2.35];
  const ancho = 6;
  const u = 0.55;
  pisos.forEach((y, fila) => {
    // parantes de cada lado hasta el piso siguiente
    if (fila > 0) {
      for (const x of [-1.65, 1.65]) out.push({ pos: [x, y - 0.55, 0], size: [0.22, 0.9, 1.0], fila });
    }
    for (let i = 0; i < ancho; i++) {
      out.push({ pos: [-1.375 + i * u, y, 0], size: [u - 0.03, 0.2, 1.0], fila });
    }
  });
  return out;
};

export const useTextura = (archivo: string) => {
  const [h] = useState(() => delayRender("textura"));
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    new THREE.TextureLoader().load(
      staticFile(archivo),
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        setTex(t);
        continueRender(h);
      },
      undefined,
      () => continueRender(h),
    );
  }, [archivo, h]);
  return tex;
};

const Camara: React.FC<{ conPersona?: boolean }> = ({ conPersona }) => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const a = interpolate(f, [0, 120], [-0.55, 0.35], { easing: Easing.inOut(Easing.sin) });
  const r = interpolate(f, [0, 120], [11.5, 9.8]);
  const h = interpolate(f, [0, 120], [2.9, 2.2]);
  camera.position.set(Math.sin(a) * r, h + Math.sin(f / 17) * 0.05, Math.cos(a) * r);
  const dx = conPersona ? 1.3 : 0;
  if (conPersona) camera.position.multiplyScalar(1.18);
  camera.position.x += dx;
  camera.lookAt(dx, 3.0 + Math.sin(f / 23) * 0.03, 0);
  return null;
};

const Ciudad: React.FC<{ luz: number }> = ({ luz }) => {
  const edificios = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => {
        const ang = -1.3 + (i / 13) * 2.6; // solo detrás del estante
        const d = 9 + (i % 4) * 2.2;
        return { x: Math.sin(ang) * d * 1.3, z: -Math.cos(ang) * d - 4, h: 3 + ((i * 37) % 9), w: 1.6 + (i % 3) * 0.6 };
      }),
    [],
  );
  return (
    <>
      {edificios.map((e, i) => (
        <group key={i} position={[e.x, e.h / 2 - 0.3, e.z]}>
          <mesh>
            <boxGeometry args={[e.w, e.h, e.w]} />
            <meshStandardMaterial color="#1a1238" emissive="#3b2a7a" emissiveIntensity={0.25 * luz} />
          </mesh>
          <lineSegments>
            <edgesGeometry args={[new THREE.BoxGeometry(e.w, e.h, e.w)]} />
            <lineBasicMaterial color={new THREE.Color(NEON[i % 4]).multiplyScalar(1.6)} transparent opacity={0.6 * luz} toneMapped={false} />
          </lineSegments>
        </group>
      ))}
    </>
  );
};


const hdr = (c: string, k: number) => new THREE.Color(c).multiplyScalar(k);

export const Caja: React.FC<{ pos: [number, number, number]; size: [number, number, number]; color: string; borde?: string; luz: number; rot?: [number, number, number] }> = ({ pos, size, color, borde, luz, rot }) => (
  <group position={pos} rotation={rot}>
    <mesh>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
    {borde && (
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(...size)]} />
        <lineBasicMaterial color={hdr(borde, 1.8)} toneMapped={false} transparent opacity={luz} />
      </lineSegments>
    )}
  </group>
);

// Pieza gamer: paredes oscuras, tiras LED, ventana de noche, escritorio con monitor.
const Pieza: React.FC<{ luz: number; acento: string }> = ({ luz, acento }) => (
  <>
    <Caja pos={[0, 4, -3.5]} size={[16, 8.4, 0.2]} color="#2c2250" luz={luz} />
    <Caja pos={[-6.5, 4, 1]} size={[0.2, 8.4, 9]} color="#160f28" luz={luz} />
    <Caja pos={[0, 0.06, -3.35]} size={[16, 0.08, 0.08]} color="#000" borde={acento} luz={luz} />
    <Caja pos={[0, 7.6, -3.35]} size={[16, 0.08, 0.08]} color="#000" borde="#4de1ff" luz={luz} />
    {/* ventana con la ciudad de noche */}
    <mesh position={[3.0, 3.0, -3.38]}>
      <planeGeometry args={[3, 2.2]} />
      <meshBasicMaterial color="#0b1838" />
    </mesh>
    {Array.from({ length: 24 }, (_, i) => (
      <mesh key={i} position={[1.8 + (i % 8) * 0.34, 2.2 + Math.floor(i / 8) * 0.5, -3.37]}>
        <planeGeometry args={[0.12, 0.16]} />
        <meshBasicMaterial color={hdr(i % 3 ? "#ffd27a" : "#7ad7ff", 1.4 * luz + 0.1)} toneMapped={false} />
      </mesh>
    ))}
    <Caja pos={[3.0, 3.0, -3.36]} size={[3.1, 2.3, 0.05]} color="#0b1838" borde="#ffffff" luz={luz * 0.6} />
    {/* pósters */}
    <Caja pos={[-2.8, 2.9, -3.36]} size={[1.3, 1.8, 0.05]} color="#ff4fd8" borde="#ff4fd8" luz={luz} />
    <Caja pos={[-4.4, 2.6, -3.36]} size={[1.1, 1.5, 0.05]} color="#2b6cff" borde="#4de1ff" luz={luz} />
    {/* escritorio con monitor */}
    <Caja pos={[4.6, 1.2, -1.8]} size={[3, 0.15, 1.4]} color="#2a2f3a" borde={acento} luz={luz} />
    <Caja pos={[4.6, 1.95, -2.3]} size={[1.8, 1.0, 0.08]} color="#111" borde="#4de1ff" luz={luz} />
    <mesh position={[4.6, 1.95, -2.25]}>
      <planeGeometry args={[1.65, 0.85]} />
      <meshBasicMaterial color={hdr("#3b7bff", 0.9 * luz + 0.05)} toneMapped={false} />
    </mesh>
  </>
);

// Tienda de zapas: luminosa, pared con nichos y cajas de colores, focos en el techo.
const Tienda: React.FC<{ luz: number }> = ({ luz }) => (
  <>
    <Caja pos={[0, 4, -3.5]} size={[18, 8.4, 0.2]} color="#f6f1ea" luz={luz} />
    {Array.from({ length: 18 }, (_, i) => {
      const x = -6 + (i % 6) * 2.4;
      const y = 1.4 + Math.floor(i / 6) * 1.6;
      const c = ["#ff7a3d", "#222222", "#ffffff", "#e9d8c4", "#ff4f6d", "#3d6bff"][i % 6];
      return (
        <group key={i}>
          <Caja pos={[x, y, -3.1]} size={[2.1, 1.3, 0.6]} color="#e8dfd2" luz={luz} />
          <Caja pos={[x, y - 0.25, -2.85]} size={[1.3, 0.55, 0.6]} color={c} luz={luz} />
        </group>
      );
    })}
    {[-4, 0, 4].map((x, i) => (
      <mesh key={i} position={[x, 7.9, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.35, 32]} />
        <meshBasicMaterial color={hdr("#fff6e0", 2.5 * luz + 0.2)} toneMapped={false} />
      </mesh>
    ))}
  </>
);

// Espacio liminal: negro total, un cono de luz arriba y cubos que flotan.
export const Liminal: React.FC<{ luz: number; acento: string }> = ({ luz, acento }) => {
  const f = useCurrentFrame();
  return (
    <>
      <mesh position={[0, 5.5, 0]}>
        <coneGeometry args={[3.2, 9, 48, 1, true]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.07 * luz} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <pointLight position={[0, 6, 0.5]} intensity={80 * luz} color="#ffffff" />
      {Array.from({ length: 7 }, (_, i) => (
        <Caja
          key={i}
          pos={[Math.sin(i * 2.1) * 5, 1.5 + (i % 3) * 1.6 + Math.sin(f / 30 + i) * 0.3, -2 - (i % 3) * 2]}
          size={[0.6, 0.6, 0.6]}
          rot={[f / 40 + i, f / 55 + i, 0]}
          color="#0c0c0c"
          borde={i % 2 ? acento : "#ffffff"}
          luz={luz}
        />
      ))}
    </>
  );
};

// Atardecer synthwave: sol naranja, montañas con borde neón, grilla rosa.
const Atardecer: React.FC<{ luz: number }> = ({ luz }) => (
  <>
    <mesh position={[0, 3.2, -24]}>
      <circleGeometry args={[6, 64]} />
      <meshBasicMaterial color={hdr("#ff7a3d", 1.3)} toneMapped={false} fog={false} />
    </mesh>
    {Array.from({ length: 5 }, (_, i) => (
      <mesh key={i} position={[0, 1.2 - i * 0.9, -23.9]}>
        <planeGeometry args={[13, 0.18 + i * 0.06]} />
        <meshBasicMaterial color="#2a0d3a" fog={false} />
      </mesh>
    ))}
    {[-9, -4, 3, 8].map((x, i) => (
      <group key={i} position={[x, 2, -16 - (i % 2) * 2]}>
        <mesh>
          <coneGeometry args={[3.5, 4.5, 4]} />
          <meshStandardMaterial color="#2c0f45" />
        </mesh>
        <lineSegments>
          <edgesGeometry args={[new THREE.ConeGeometry(3.5, 4.5, 4)]} />
          <lineBasicMaterial color={hdr("#ff4fd8", 1.6)} toneMapped={false} transparent opacity={luz} />
        </lineSegments>
      </group>
    ))}
  </>
);

export const Luces: React.FC = () => {
  const f = useCurrentFrame();
  const pts = useMemo(
    () =>
      Array.from({ length: 40 }, (_, i) => ({
        x: ((i * 7.31) % 16) - 8,
        y: ((i * 3.17) % 6) + 0.2,
        z: ((i * 5.77) % 10) - 7,
        c: NEON[i % 4],
        s: 0.03 + (i % 3) * 0.02,
      })),
    [],
  );
  return (
    <>
      {pts.map((p, i) => (
        <mesh key={i} position={[p.x, p.y + Math.sin(f / 20 + i) * 0.15, p.z]}>
          <sphereGeometry args={[p.s, 8, 8]} />
          <meshBasicMaterial color={new THREE.Color(p.c).multiplyScalar(2.2)} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
};

const Escena: React.FC<BloquesProps> = (p) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bloques = useMemo(armarEstante, []);
  const tex = useTextura(p.fotoArchivo ?? "producto.png");
  // apagón: se apaga, parpadea y vuelve
  const prendido = f < APAGON || f === APAGON + 6 || f >= APAGON + 9 ? 1 : f === APAGON + 7 || f === APAGON + 8 ? 0 : 0.04;
  const pinta = interpolate(f, PINTA, [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const prod = spring({ frame: f - PRODUCTO, fps, config: { damping: 9, mass: 0.6 } });
  const aspecto = tex && tex.image ? tex.image.width / tex.image.height : 2;
  const anchoProd = 2.1;
  const estilo = p.estilo ?? "ciudad";
  const amb = AMBIENTES[estilo];
  const acento = p.acento ?? amb.acento;
  return (
    <>
      <color attach="background" args={[amb.fondo]} />
      <fog attach="fog" args={[amb.fondo, amb.niebla[0], amb.niebla[1]]} />
      <ambientLight intensity={(0.35 * prendido + 0.05) * amb.luz} color={estilo === "tienda" ? "#fff4e6" : "#8a7cff"} />
      <pointLight position={[3, 5, 4]} intensity={60 * prendido * amb.luz} color={estilo === "tienda" ? "#fff1dc" : "#ffd9f2"} />
      <pointLight position={[-4, 3, 2]} intensity={40 * prendido * amb.luz} color={estilo === "tienda" ? "#ffe2c2" : "#9fb8ff"} />
      <Camara conPersona={!!p.persona} />
      {p.persona && <Persona tipo={p.persona} acento={p.personaColor ?? "#ffffff"} ojos={p.personaOjos ?? true} pos={[2.9, 0, 1.2]} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color={amb.piso} roughness={estilo === "liminal" ? 0.25 : 0.8} />
      </mesh>
      {amb.grilla && <gridHelper args={[40, 40, amb.grilla[0], amb.grilla[1]]} position={[0, -0.04, 0]} />}
      {estilo === "ciudad" && <Ciudad luz={prendido} />}
      {estilo === "pieza" && <Pieza luz={prendido} acento={acento} />}
      {estilo === "tienda" && <Tienda luz={prendido} />}
      {estilo === "liminal" && <Liminal luz={prendido} acento={acento} />}
      {estilo === "atardecer" && <Atardecer luz={prendido} />}
      {estilo !== "tienda" && <Luces />}
      {bloques.map((b, i) => {
        const t0 = i * PASO;
        const k = interpolate(f, [t0, t0 + 8], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.back(1.8)),
        });
        if (f < t0) return null;
        const base = new THREE.Color("#1c1e24");
        const col = base.clone().lerp(new THREE.Color("#3a3e48"), pinta);
        const borde = acento;
        const destello = interpolate(f, [t0, t0 + 6], [2.5, 1], { extrapolateRight: "clamp" });
        return (
          <group key={i} position={[b.pos[0], b.pos[1] + (1 - k) * 1.4, b.pos[2]]} scale={0.5 + k * 0.5}>
            <mesh castShadow>
              <boxGeometry args={b.size} />
              <meshStandardMaterial
                color={col}
                emissive="#000000"
                roughness={0.45}
              />
            </mesh>
            <lineSegments>
              <edgesGeometry args={[new THREE.BoxGeometry(...b.size)]} />
              <lineBasicMaterial color={new THREE.Color(borde).multiplyScalar(1.4 + destello)} toneMapped={false} transparent opacity={prendido} />
            </lineSegments>
          </group>
        );
      })}
      {/* producto: foto real recortada, flotando sobre el estante */}
      {tex && f >= PRODUCTO && (
        <group position={[0, 2.5 + anchoProd / aspecto / 2 + Math.sin(f / 12) * 0.06, 0.1]} scale={prod} rotation={[0, Math.sin(f / 25) * 0.25, 0]}>
          <mesh>
            <planeGeometry args={[anchoProd, anchoProd / aspecto]} />
            <meshBasicMaterial map={tex} color="#d9d9d9" transparent alphaTest={0.05} side={THREE.DoubleSide} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -anchoProd / aspecto / 2 - 0.05, 0]}>
            <torusGeometry args={[1.0, 0.03, 8, 64]} />
            <meshBasicMaterial color={new THREE.Color(acento).multiplyScalar(3)} toneMapped={false} />
          </mesh>
        </group>
      )}
      <EffectComposer>
        <Bloom intensity={estilo === "tienda" ? 0.5 : 1.6} luminanceThreshold={estilo === "tienda" ? 1.2 : 0.95} luminanceSmoothing={0.2} mipmapBlur />
      </EffectComposer>
    </>
  );
};

// Subtítulo tipo karaoke: la palabra que suena va en blanco dentro de un recuadro.
export const Karaoke: React.FC<{ texto: string }> = ({ texto }) => {
  const f = useCurrentFrame();
  const palabras = texto.split(" ");
  const actual = Math.min(palabras.length - 1, Math.floor(f / 7));
  return (
    <div
      style={{
        position: "absolute",
        left: 80,
        right: 140,
        top: 330,
        textAlign: "center",
        fontFamily: FUENTE,
        fontWeight: 800,
        fontSize: 70,
        lineHeight: 1.25,
        padding: "18px 10px",
        borderRadius: 28,
        background: "rgba(8,6,20,0.38)",
      }}
    >
      {palabras.map((w, i) => (
        <span
          key={i}
          style={{
            display: "inline-block",
            margin: "0 8px",
            padding: "0 10px",
            borderRadius: 10,
            color: i === actual ? "#fff" : i < actual ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.35)",
            background: i === actual ? "rgba(77,150,255,0.55)" : "transparent",
            outline: i === actual ? "3px solid rgba(160,200,255,0.9)" : "none",
            textShadow: "0 4px 18px rgba(0,0,0,0.6)",
            transform: `scale(${i === actual ? 1.06 : 1})`,
          }}
        >
          {w}
        </span>
      ))}
    </div>
  );
};

export const BloquesVideo: React.FC<BloquesProps> = (p) => {
  useFuente();
  const { width, height } = useVideoConfig();
  const n = armarEstante().length;
  return (
    <AbsoluteFill style={{ background: "#0a0618" }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 40, position: [0, 3, 10] }} gl={{ antialias: true }}>
        <Escena {...p} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(90% 65% at 50% 50%, transparent 60%, rgba(0,0,0,0.55) 100%)" }} />
      <Karaoke texto={p.hook} />
      {p.mostrar_find && (
        <div
        style={{
          position: "absolute",
          left: 56,
          top: 200,
          padding: "10px 22px",
          borderRadius: 18,
          border: "3px solid #4de1ff",
          background: "rgba(10,6,24,0.6)",
          fontFamily: FUENTE,
          fontWeight: 800,
          fontSize: 42,
          color: "#fff",
          boxShadow: "0 0 24px #4de1ff88",
        }}
      >
        FIND <span style={{ color: "#ffd23f" }}>#{p.find_n}</span>
      </div>
      )}
      {Array.from({ length: n }, (_, i) => (
        <Sequence key={i} from={i * PASO} layout="none">
          <Audio src={staticFile("sfx/tic.wav")} volume={0.55} />
        </Sequence>
      ))}
      <Sequence from={PINTA[0]} layout="none">
        <Audio src={staticFile("sfx/whoosh.wav")} volume={0.6} />
      </Sequence>
      <Sequence from={APAGON} layout="none">
        <Audio src={staticFile("sfx/apagon.wav")} />
      </Sequence>
      <Sequence from={APAGON + 9} layout="none">
        <Audio src={staticFile("sfx/encendido.wav")} />
      </Sequence>
      <Sequence from={PRODUCTO} layout="none">
        <Audio src={staticFile("sfx/brillo.wav")} />
      </Sequence>
      <Sequence from={FIN_ARMADO} layout="none">
        <Audio src={staticFile("sfx/golpe.wav")} volume={0.6} />
      </Sequence>
    </AbsoluteFill>
  );
};
