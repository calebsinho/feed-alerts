import React from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";
import * as THREE from "three";

// Piezas compartidas por las escenas de la biblioteca (mismo estilo que Bloques y Podio).
export const GRAFITO = ["#1c1e24", "#3a3e48"];

// Luz general: 1 prendido, 0.04 en el apagón, parpadeo de 2 cuadros al volver.
export const luzEscena = (f: number, apagon: number) => {
  const prende = apagon + 6;
  if (f < apagon || f === prende || f >= prende + 3) return 1;
  if (f === prende + 1 || f === prende + 2) return 0;
  return 0.04;
};

// Bloque grafito con borde neón que cae con rebote desde arriba (8 cuadros) y destella al llegar.
export const BloqueCae: React.FC<{
  pos: [number, number, number];
  size: [number, number, number];
  t0: number;
  pinta: number;
  luz: number;
  acento: string;
  caida?: number;
}> = ({ pos, size, t0, pinta, luz, acento, caida = 1.4 }) => {
  const f = useCurrentFrame();
  if (f < t0) return null;
  const k = interpolate(f, [t0, t0 + 8], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.back(1.8)) });
  const col = new THREE.Color(GRAFITO[0]).lerp(new THREE.Color(GRAFITO[1]), pinta);
  const destello = interpolate(f, [t0, t0 + 6], [2.5, 1], { extrapolateRight: "clamp" });
  return (
    <group position={[pos[0], pos[1] + (1 - k) * caida, pos[2]]} scale={0.5 + k * 0.5}>
      <mesh>
        <boxGeometry args={size} />
        <meshStandardMaterial color={col} roughness={0.45} />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(...size)]} />
        <lineBasicMaterial color={new THREE.Color(acento).multiplyScalar(1.4 + destello)} toneMapped={false} transparent opacity={luz} />
      </lineSegments>
    </group>
  );
};

// Puntitos de colores flotando en el aire (firma de la cuenta).
const COLORES = ["#ff4fd8", "#4de1ff", "#ffd23f", "#b6ff3b", "#9b7bff", "#ffffff"];
export const Puntitos: React.FC<{ n?: number; caja: [number, number, number]; centro?: [number, number, number]; luz: number }> = ({ n = 40, caja, centro = [0, 0, 0], luz }) => {
  const f = useCurrentFrame();
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const r = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
        const x = centro[0] + (r(1) - 0.5) * caja[0];
        const y = centro[1] + r(2) * caja[1] + Math.sin(f / 20 + i) * 0.15;
        const z = centro[2] + (r(3) - 0.5) * caja[2];
        return (
          <mesh key={i} position={[x, y, z]}>
            <sphereGeometry args={[0.025 + r(4) * 0.03, 8, 8]} />
            <meshBasicMaterial color={new THREE.Color(COLORES[i % COLORES.length]).multiplyScalar(2 * Math.max(luz, 0.15))} toneMapped={false} />
          </mesh>
        );
      })}
    </>
  );
};

// Silueta negra con aura blanca y ojitos que camina (piernas y brazos con vaivén).
export const SiluetaCamina: React.FC<{ paso: number; caminando: number; ojos?: boolean; mira?: number }> = ({ paso, caminando, ojos = true, mira = 0 }) => {
  const borde = new THREE.Color("#ffffff").multiplyScalar(2.2);
  const s = Math.sin(paso) * 0.55 * caminando;
  const rebote = Math.abs(Math.cos(paso)) * 0.06 * caminando;
  const parte = (geo: React.ReactNode, piv: [number, number, number], off: number, rot: number, k: string) => (
    <group key={k} position={piv} rotation={[rot, 0, 0]}>
      <group position={[0, off, 0]}>
        <mesh>
          {geo}
          <meshBasicMaterial color="#050505" />
        </mesh>
        <mesh scale={1.08}>
          {geo}
          <meshBasicMaterial color={borde} side={THREE.BackSide} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
  return (
    <group position={[0, rebote, 0]}>
      <group rotation={[0, mira, 0]}>
        {parte(<sphereGeometry args={[0.28, 24, 24]} />, [0, 2.8, 0], 0, 0, "c")}
        {ojos &&
          [0.1, -0.1].map((x) => (
            <mesh key={x} position={[x, 2.84, 0.25]} scale={[1, 1.5, 0.6]}>
              <sphereGeometry args={[0.045, 16, 16]} />
              <meshBasicMaterial color={new THREE.Color("#ffffff").multiplyScalar(2.5)} toneMapped={false} />
            </mesh>
          ))}
      </group>
      {parte(<capsuleGeometry args={[0.32, 0.6, 8, 16]} />, [0, 1.95, 0], 0, 0, "t")}
      {parte(<capsuleGeometry args={[0.09, 0.75, 8, 12]} />, [-0.46, 2.4, 0], -0.45, -s, "bd")}
      {parte(<capsuleGeometry args={[0.09, 0.75, 8, 12]} />, [0.46, 2.4, 0], -0.45, s, "bi")}
      {parte(<capsuleGeometry args={[0.12, 0.9, 8, 12]} />, [0.16, 1.35, 0], -0.5, s, "pd")}
      {parte(<capsuleGeometry args={[0.12, 0.9, 8, 12]} />, [-0.16, 1.35, 0], -0.5, -s, "pi")}
    </group>
  );
};

// Mancha de luz radial (para debajo del producto)
export const manchaTex = (() => {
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

// Producto (foto recortada) flotando con aro neón, aro blanco, onda y brillo debajo.
export const ProductoAro: React.FC<{ tex: THREE.Texture | null; t0: number; escala: number; acento: string; ancho?: number }> = ({ tex, t0, escala, acento, ancho = 1.55 }) => {
  const f = useCurrentFrame();
  if (!tex || f < t0) return null;
  const aspecto = tex.image ? tex.image.width / tex.image.height : 2;
  const alto = ancho / aspecto;
  const pulso = 1 + Math.sin(f / 4) * 0.12;
  const onda = interpolate(f, [t0, t0 + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const y0 = -alto / 2 - 0.08;
  return (
    <group position={[0, alto / 2 + Math.sin(f / 10) * 0.05, 0]} scale={escala}>
      <group rotation={[0, Math.sin(f / 14) * 0.3 + 0.35, 0]}>
        <mesh>
          <planeGeometry args={[ancho, alto]} />
          <meshBasicMaterial map={tex} color="#d9d9d9" transparent alphaTest={0.05} side={THREE.DoubleSide} />
        </mesh>
      </group>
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
    </group>
  );
};
