import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { FUENTE, useFuente } from "../Find";
import { Karaoke, Luces, useTextura } from "../Bloques";
import { BloqueCae, ProductoAro, Puntitos, SiluetaCamina, luzEscena } from "./comun";

// Calle: la silueta camina de noche por una calle cuyos edificios se arman bloque a bloque
// a su paso (tic por bloque); al fondo se arma una tienda con marco neón, se pinta, apagón,
// parpadeo y la cámara gira hasta la vidriera donde aparece el producto con su aro de luz.
// Dura 6 s (144 cuadros). Para "Si vas a comprar tu primera…, mirá esto" o el punto de vista del comprador.
export type CalleProps = { mostrar_find?: boolean; hook: string; find_n: number; fotoArchivo?: string; acento?: string };

export const CALLE_CUADROS = 144;
const PASO = 2;
const PINTA = [84, 94];
const APAGON = 100;
const PRODUCTO = 110;
const TIENDA_Z = -15;

type B = { pos: [number, number, number]; size: [number, number, number]; t0: number };

const azar = (i: number) => ((Math.sin(i * 91.7) * 43758.5453) % 1 + 1) % 1;

export const armarCalle = () => {
  const edificios: { x: number; z: number; pisos: number; lado: number }[] = [];
  for (let j = 0; j < 6; j++)
    for (const lado of [-1, 1]) edificios.push({ x: lado * 2.25, z: 1.5 - j * 2.6, pisos: 2 + Math.floor(azar(j * 2 + lado + 5) * 2), lado });
  const bloques: B[] = [];
  let t = 0;
  edificios.forEach((e) => {
    for (let p = 0; p < e.pisos; p++) {
      bloques.push({ pos: [e.x, 0.5 + p * 1.02, e.z], size: [1.5, 1.0, 2.2], t0: t });
      t += PASO;
    }
  });
  // tienda al fondo: dos columnas, dintel, mostrador
  const tienda: B[] = [
    { pos: [-1.5, 0.8, TIENDA_Z], size: [0.45, 1.6, 0.45], t0: t },
    { pos: [1.5, 0.8, TIENDA_Z], size: [0.45, 1.6, 0.45], t0: t + 2 },
    { pos: [-1.5, 2.4, TIENDA_Z], size: [0.45, 1.6, 0.45], t0: t + 4 },
    { pos: [1.5, 2.4, TIENDA_Z], size: [0.45, 1.6, 0.45], t0: t + 6 },
    { pos: [0, 3.45, TIENDA_Z], size: [3.45, 0.5, 0.6], t0: t + 8 },
    { pos: [0, 0.4, TIENDA_Z - 0.6], size: [1.6, 0.8, 0.9], t0: t + 10 },
  ];
  return { edificios, bloques, tienda };
};

// Ventanas de cada edificio (de cara a la calle); se prenden cuando se pinta.
const Ventanas: React.FC<{ x: number; z: number; pisos: number; lado: number; luz: number; pinta: number; acento: string; i: number }> = ({ x, z, pisos, lado, luz, pinta, acento, i }) => (
  <>
    {Array.from({ length: pisos * 2 }, (_, k) => {
      const piso = Math.floor(k / 2);
      const col = k % 2 ? 0.45 : -0.45;
      const esAcento = azar(i * 7 + k) > 0.8;
      const color = new THREE.Color(esAcento ? acento : "#fff4dd").multiplyScalar((esAcento ? 2.4 : 1.4) * pinta * luz);
      return (
        <mesh key={k} position={[x - lado * 0.76, 0.55 + piso * 1.02, z + col]} rotation={[0, -lado * Math.PI / 2, 0]}>
          <planeGeometry args={[0.42, 0.5]} />
          <meshBasicMaterial color={color} toneMapped={false} />
        </mesh>
      );
    })}
  </>
);

const caminoZ = (f: number) => interpolate(f, [0, 104], [3.2, -11.0], { extrapolateRight: "clamp", easing: Easing.out(Easing.quad) });

const Camara: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const z = caminoZ(f);
  const baja = Easing.inOut(Easing.cubic)(Math.min(f / 30, 1));
  const gira = Easing.inOut(Easing.cubic)(interpolate(f, [100, 136], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  // detrás de la silueta (bajando desde arriba al empezar) → frente a la vidriera
  const atras = new THREE.Vector3(0.25, 9 - baja * 5.4, z + 8);
  const frente = new THREE.Vector3(1.1, 2.2, TIENDA_Z + 4.8);
  camera.position.copy(atras.lerp(frente, gira));
  camera.position.y += Math.sin(f / 8) * 0.03;
  const mira = new THREE.Vector3(0, 1.4, z - 6).lerp(new THREE.Vector3(0, 1.4, TIENDA_Z - 0.6), gira);
  camera.lookAt(mira);
  return null;
};

const Escena: React.FC<CalleProps> = (p) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { edificios, bloques, tienda } = useMemo(armarCalle, []);
  const tex = useTextura(p.fotoArchivo ?? "producto.png");
  const acento = p.acento ?? "#b6ff3b";
  const luz = luzEscena(f, APAGON);
  const pinta = interpolate(f, PINTA, [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const prod = spring({ frame: f - PRODUCTO, fps, config: { damping: 9, mass: 0.6 } });
  const z = caminoZ(f);
  const caminando = interpolate(f, [92, 106], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  let n = 0;
  return (
    <>
      <color attach="background" args={["#000000"]} />
      <fog attach="fog" args={["#000000", 7, 24]} />
      <ambientLight intensity={0.22 * luz + 0.03} color="#8a7cff" />
      <pointLight position={[3, 5, z + 2]} intensity={30 * luz} color="#ffd9f2" />
      <pointLight position={[-3, 4, z - 3]} intensity={22 * luz} color="#9fb8ff" />
      <pointLight position={[0, 3, TIENDA_Z + 1.5]} intensity={18 * luz} color="#ffffff" distance={8} />
      <Camara />
      <Luces />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, -6]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#050505" roughness={0.35} />
      </mesh>
      {/* línea punteada de la calle */}
      {Array.from({ length: 9 }, (_, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 3 - i * 2]}>
          <planeGeometry args={[0.08, 0.9]} />
          <meshBasicMaterial color={new THREE.Color("#ffffff").multiplyScalar(0.6 * luz)} toneMapped={false} />
        </mesh>
      ))}
      <Puntitos caja={[8, 5, 22]} centro={[0, 0.5, -6]} luz={luz} />
      {[...bloques, ...tienda].map((b, i) => (
        <BloqueCae key={i} pos={b.pos} size={b.size} t0={b.t0} pinta={pinta} luz={luz} acento={i >= bloques.length ? acento : "#ffffff"} />
      ))}
      {edificios.map((e, i) => {
        const listo = bloques.filter((b) => b.pos[0] === e.x && b.pos[2] === e.z).every((b) => f >= b.t0 + 8);
        n++;
        return listo ? <Ventanas key={i} {...e} luz={luz} pinta={pinta} acento={acento} i={n} /> : null;
      })}
      <group position={[-0.55, 0, z]} rotation={[0, Math.PI, 0]} scale={0.8}>
        <SiluetaCamina paso={f * 0.38} caminando={caminando} mira={interpolate(f, [104, 120], [0, -0.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      </group>
      <group position={[0, 0.82, TIENDA_Z - 0.6]}>
        <ProductoAro tex={tex} t0={PRODUCTO} escala={prod} acento={acento} ancho={1.4} />
      </group>
      <EffectComposer>
        <Bloom intensity={1.6} luminanceThreshold={0.95} luminanceSmoothing={0.2} mipmapBlur />
      </EffectComposer>
    </>
  );
};

export const CalleVideo: React.FC<CalleProps> = (p) => {
  useFuente();
  const { width, height } = useVideoConfig();
  const { bloques, tienda } = armarCalle();
  const tics = [...bloques, ...tienda].map((b) => b.t0);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 40, position: [2, 8, 9] }} gl={{ antialias: true }}>
        <Escena {...p} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(90% 65% at 50% 50%, transparent 60%, rgba(0,0,0,0.55) 100%)" }} />
      <Karaoke texto={p.hook} />
      {p.mostrar_find && (
        <div style={{ position: "absolute", left: 56, top: 200, padding: "10px 22px", borderRadius: 18, border: "3px solid #4de1ff", background: "rgba(10,6,24,0.6)", fontFamily: FUENTE, fontWeight: 800, fontSize: 42, color: "#fff", boxShadow: "0 0 24px #4de1ff88" }}>
        FIND <span style={{ color: "#ffd23f" }}>#{p.find_n}</span>
      </div>
      )}
      {tics.map((t, i) => (
        <Sequence key={i} from={t} layout="none">
          <Audio src={staticFile("sfx/tic.wav")} volume={0.5} />
        </Sequence>
      ))}
      <Sequence from={0} layout="none"><Audio src={staticFile("sfx/whoosh.wav")} volume={0.45} /></Sequence>
      <Sequence from={PINTA[0]} layout="none"><Audio src={staticFile("sfx/golpe.wav")} volume={0.6} /></Sequence>
      <Sequence from={APAGON} layout="none"><Audio src={staticFile("sfx/apagon.wav")} /></Sequence>
      <Sequence from={APAGON + 9} layout="none"><Audio src={staticFile("sfx/encendido.wav")} /></Sequence>
      <Sequence from={PRODUCTO} layout="none"><Audio src={staticFile("sfx/brillo.wav")} /></Sequence>
    </AbsoluteFill>
  );
};
