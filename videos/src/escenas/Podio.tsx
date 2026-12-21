import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { FUENTE, useFuente } from "../Find";
import { Karaoke, Luces, useTextura } from "../Bloques";

// Podio: 3 pisos que se arman bloque a bloque en espiral mientras la cámara baja girando
// desde arriba; apagón, parpadeo y la zapa sube con resorte, haz de luz y aro de neón.
// Dura 3 s (72 cuadros). Sirve de intro corta para "¿Sabías que…?" / "Si tuviera que empezar de 0…".
export type PodioProps = { mostrar_find?: boolean; hook: string; find_n: number; fotoArchivo?: string; acento?: string };

export const PODIO_CUADROS = 72;
const PASO = 2;
const PINTA = [30, 40];
const APAGON = 42; // 6 cuadros apagado
const PRENDE = APAGON + 6; // 48
const PRODUCTO = 52;
const GRAFITO = ["#1c1e24", "#3a3e48"];

type Bloque = { pos: [number, number, number]; size: [number, number, number] };

// piso 1: 3x3, piso 2: 2x2, piso 3: 1; cada piso en espiral desde afuera
export const armarPodio = (): Bloque[] => {
  const out: Bloque[] = [];
  const h = 0.36;
  const orden3 = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [0, 0]];
  orden3.forEach(([i, j]) => out.push({ pos: [i * 0.92, h / 2, j * 0.92], size: [0.88, h, 0.88] }));
  [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(([i, j]) =>
    out.push({ pos: [i * 0.82, h * 1.5, j * 0.82], size: [0.78, h, 0.78] }),
  );
  out.push({ pos: [0, h * 2.5, 0], size: [1.1, h, 1.1] });
  return out;
};
const TOPE = 0.36 * 3;

// Formas que flotan alrededor: estrella, rombo y hexágono, de grafito con borde neón.
const estrella = (() => {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.14 : 0.32;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false });
  g.center();
  return g;
})();
const FORMAS = [estrella, new THREE.OctahedronGeometry(0.3), new THREE.CylinderGeometry(0.28, 0.28, 0.14, 6)];

const Forma: React.FC<{ i: number; pos: [number, number, number]; rot: [number, number, number]; borde: string; luz: number }> = ({ i, pos, rot, borde, luz }) => {
  const g = FORMAS[i % 3];
  const bordes = useMemo(() => new THREE.EdgesGeometry(g, 20), [g]);
  return (
    <group position={pos} rotation={rot}>
      <mesh geometry={g}>
        <meshStandardMaterial color="#14161b" roughness={0.5} />
      </mesh>
      <lineSegments geometry={bordes}>
        <lineBasicMaterial color={new THREE.Color(borde).multiplyScalar(1.8)} toneMapped={false} transparent opacity={luz} />
      </lineSegments>
    </group>
  );
};

// Mancha de luz suave (degradé radial) para el piso del podio
const manchaTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

const Camara: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const t = Easing.inOut(Easing.cubic)(Math.min(f / PODIO_CUADROS, 1));
  const a = -1.9 + t * 1.75 + Math.sin(f / 9) * 0.01; // giro de ~100°
  const r = 4.0 + t * 5.2;
  const y = 8.5 - t * 5.4;
  camera.position.set(Math.sin(a) * r, y + Math.sin(f / 7) * 0.03, Math.cos(a) * r);
  camera.lookAt(0, 0.6 + t * 0.6, 0);
  return null;
};

const Escena: React.FC<PodioProps> = (p) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bloques = useMemo(armarPodio, []);
  const tex = useTextura(p.fotoArchivo ?? "producto.png");
  const acento = p.acento ?? "#b6ff3b";
  const prendido = f < APAGON || f === PRENDE || f >= PRENDE + 3 ? 1 : f === PRENDE + 1 || f === PRENDE + 2 ? 0 : 0.04;
  const pinta = interpolate(f, PINTA, [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const prod = spring({ frame: f - PRODUCTO, fps, config: { damping: 9, mass: 0.6 } });
  const aspecto = tex && tex.image ? tex.image.width / tex.image.height : 2;
  const ancho = 1.55;
  const alto = ancho / aspecto;
  const haz = interpolate(f, [PRODUCTO - 2, PRODUCTO + 4, PODIO_CUADROS], [0, 1, 0.55], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <>
      <color attach="background" args={["#000000"]} />
      <fog attach="fog" args={["#000000", 6, 16]} />
      <ambientLight intensity={0.22 * prendido + 0.03} color="#8a7cff" />
      <pointLight position={[3, 3, 4]} intensity={30 * prendido} color="#ffd9f2" />
      <pointLight position={[-4, 2.5, 2]} intensity={22 * prendido} color="#9fb8ff" />
      <Camara />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color="#050505" roughness={0.35} />
      </mesh>
      {/* cubos flotando con borde (sin el cono del liminal: la cámara arranca arriba) */}
      {Array.from({ length: 7 }, (_, i) => (
        <Forma
          key={i}
          i={i}
          pos={[Math.sin(i * 2.1) * 4.5, 1.2 + (i % 3) * 1.3 + Math.sin(f / 14 + i) * 0.25, -1.5 - (i % 3) * 1.8]}
          rot={[f / 30 + i, f / 18 + i, 0]}
          borde={i % 2 ? acento : "#ffffff"}
          luz={prendido}
        />
      ))}
      <pointLight position={[0, 3.2, 0.6]} intensity={14 * prendido} color="#ffffff" distance={7} />
      <Luces />
      {bloques.map((b, i) => {
        const t0 = i * PASO;
        if (f < t0) return null;
        const k = interpolate(f, [t0, t0 + 8], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.8)) });
        const col = new THREE.Color(GRAFITO[0]).lerp(new THREE.Color(GRAFITO[1]), pinta);
        const destello = interpolate(f, [t0, t0 + 6], [2.5, 1], { extrapolateRight: "clamp" });
        return (
          <group key={i} position={[b.pos[0], b.pos[1] + (1 - k) * 1.4, b.pos[2]]} scale={0.5 + k * 0.5}>
            <mesh>
              <boxGeometry args={b.size} />
              <meshStandardMaterial color={col} roughness={0.45} />
            </mesh>
            <lineSegments>
              <edgesGeometry args={[new THREE.BoxGeometry(...b.size)]} />
              <lineBasicMaterial color={new THREE.Color(acento).multiplyScalar(1.4 + destello)} toneMapped={false} transparent opacity={prendido} />
            </lineSegments>
          </group>
        );
      })}
      {/* haz de luz vertical sobre el podio */}
      <mesh position={[0, TOPE + 3, -0.25]}>
        <cylinderGeometry args={[0.45, 0.8, 6, 40, 1, true]} />
        <meshBasicMaterial color={new THREE.Color(acento).multiplyScalar(1.2)} transparent opacity={0.07 * haz * prendido} side={THREE.DoubleSide} depthWrite={false} toneMapped={false} />
      </mesh>
      {tex && f >= PRODUCTO && (
        <group position={[0, TOPE + 0.15 + alto / 2 + Math.sin(f / 10) * 0.05, 0]} scale={prod}>
          <group rotation={[0, Math.sin(f / 14) * 0.3 + 0.35, 0]}>
            <mesh>
              <planeGeometry args={[ancho, alto]} />
              <meshBasicMaterial map={tex} color="#d9d9d9" transparent alphaTest={0.05} side={THREE.DoubleSide} />
            </mesh>
          </group>
          {(() => {
            const pulso = 1 + Math.sin(f / 4) * 0.12;
            const onda = interpolate(f, [PRODUCTO, PRODUCTO + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
            const y0 = -alto / 2 - 0.08;
            return (
              <>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y0 - 0.02, 0]}>
                  <planeGeometry args={[2.6, 2.6]} />
                  <meshBasicMaterial map={manchaTex} color={new THREE.Color(acento).multiplyScalar(1.6 * pulso)} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y0, 0]}>
                  <torusGeometry args={[0.8, 0.035, 8, 96]} />
                  <meshBasicMaterial color={new THREE.Color(acento).multiplyScalar(3.2 * pulso)} toneMapped={false} />
                </mesh>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y0 + 0.01, 0]}>
                  <torusGeometry args={[0.55, 0.015, 8, 96]} />
                  <meshBasicMaterial color={new THREE.Color("#ffffff").multiplyScalar(2.2)} toneMapped={false} />
                </mesh>
                {onda < 1 && (
                  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y0, 0]} scale={0.8 + onda * 2.4}>
                    <torusGeometry args={[0.8, 0.02, 8, 96]} />
                    <meshBasicMaterial color={new THREE.Color(acento).multiplyScalar(3)} transparent opacity={1 - onda} toneMapped={false} />
                  </mesh>
                )}
                <pointLight position={[0, y0 + 0.25, 0.3]} intensity={6 * pulso} color={acento} distance={3} />
              </>
            );
          })()}
        </group>
      )}
      <EffectComposer>
        <Bloom intensity={1.6} luminanceThreshold={0.95} luminanceSmoothing={0.2} mipmapBlur />
      </EffectComposer>
    </>
  );
};

export const PodioVideo: React.FC<PodioProps> = (p) => {
  useFuente();
  const { width, height } = useVideoConfig();
  const n = armarPodio().length;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <ThreeCanvas width={width} height={height} camera={{ fov: 40, position: [0, 8, 4] }} gl={{ antialias: true }}>
        <Escena {...p} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(90% 65% at 50% 50%, transparent 60%, rgba(0,0,0,0.55) 100%)" }} />
      <Karaoke texto={p.hook} />
      {p.mostrar_find && (
        <div style={{ position: "absolute", left: 56, top: 200, padding: "10px 22px", borderRadius: 18, border: "3px solid #4de1ff", background: "rgba(10,6,24,0.6)", fontFamily: FUENTE, fontWeight: 800, fontSize: 42, color: "#fff", boxShadow: "0 0 24px #4de1ff88" }}>
        FIND <span style={{ color: "#ffd23f" }}>#{p.find_n}</span>
      </div>
      )}
      {Array.from({ length: n }, (_, i) => (
        <Sequence key={i} from={i * PASO} layout="none">
          <Audio src={staticFile("sfx/tic.wav")} volume={0.55} />
        </Sequence>
      ))}
      <Sequence from={0} layout="none"><Audio src={staticFile("sfx/whoosh.wav")} volume={0.45} /></Sequence>
      <Sequence from={PINTA[0]} layout="none"><Audio src={staticFile("sfx/golpe.wav")} volume={0.6} /></Sequence>
      <Sequence from={APAGON} layout="none"><Audio src={staticFile("sfx/apagon.wav")} /></Sequence>
      <Sequence from={PRENDE + 3} layout="none"><Audio src={staticFile("sfx/encendido.wav")} /></Sequence>
      <Sequence from={PRODUCTO} layout="none"><Audio src={staticFile("sfx/brillo.wav")} /></Sequence>
    </AbsoluteFill>
  );
};
