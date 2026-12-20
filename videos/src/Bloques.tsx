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

// Estante que se arma bloque a bloque: bordes de neón, se pinta, se apaga, se prende
// y aparece el producto arriba. Estilo 3D de dibujo animado con brillo (bloom).
export type BloquesProps = { hook: string; find_n: number; fotoArchivo?: string };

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

const useTextura = (archivo: string) => {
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

const Camara: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const a = interpolate(f, [0, 120], [-0.55, 0.35], { easing: Easing.inOut(Easing.sin) });
  const r = interpolate(f, [0, 120], [11.5, 9.8]);
  const h = interpolate(f, [0, 120], [2.9, 2.2]);
  camera.position.set(Math.sin(a) * r, h + Math.sin(f / 17) * 0.05, Math.cos(a) * r);
  camera.lookAt(0, 2.55 + Math.sin(f / 23) * 0.03, 0);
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

const Luces: React.FC = () => {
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
  const anchoProd = 2.6;
  return (
    <>
      <color attach="background" args={["#0a0618"]} />
      <fog attach="fog" args={["#0a0618", 12, 34]} />
      <ambientLight intensity={0.35 * prendido + 0.05} color="#8a7cff" />
      <pointLight position={[3, 5, 4]} intensity={60 * prendido} color="#ffd9f2" />
      <pointLight position={[-4, 3, 2]} intensity={40 * prendido} color="#4de1ff" />
      <Camara />
      {/* piso con grilla neón */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#120a26" />
      </mesh>
      <gridHelper args={[40, 40, "#ff4fd8", "#3a2a8a"]} position={[0, -0.04, 0]} />
      <Ciudad luz={prendido} />
      <Luces />
      {bloques.map((b, i) => {
        const t0 = i * PASO;
        const k = interpolate(f, [t0, t0 + 8], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: Easing.out(Easing.back(1.8)),
        });
        if (f < t0) return null;
        const base = new THREE.Color("#211a45");
        const col = base.clone().lerp(new THREE.Color(PASTEL[b.fila % 4]), pinta);
        const borde = NEON[b.fila % 4];
        const destello = interpolate(f, [t0, t0 + 6], [2.5, 1], { extrapolateRight: "clamp" });
        return (
          <group key={i} position={[b.pos[0], b.pos[1] + (1 - k) * 1.4, b.pos[2]]} scale={0.5 + k * 0.5}>
            <mesh castShadow>
              <boxGeometry args={b.size} />
              <meshStandardMaterial
                color={col}
                emissive={PASTEL[b.fila % 4]}
                emissiveIntensity={(0.05 + pinta * 0.18) * prendido}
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
            <meshBasicMaterial color={new THREE.Color("#ffd23f").multiplyScalar(3)} toneMapped={false} />
          </mesh>
        </group>
      )}
      <EffectComposer>
        <Bloom intensity={1.6} luminanceThreshold={0.95} luminanceSmoothing={0.2} mipmapBlur />
      </EffectComposer>
    </>
  );
};

// Subtítulo tipo karaoke: la palabra que suena va en blanco dentro de un recuadro.
const Karaoke: React.FC<{ texto: string }> = ({ texto }) => {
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
