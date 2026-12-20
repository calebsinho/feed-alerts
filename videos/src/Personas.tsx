import React from "react";
import { useCurrentFrame } from "remotion";
import * as THREE from "three";

// Personajes 3D simples, hechos con formas básicas para que se puedan animar con three.js.
export type TipoPersona = "bloques" | "lowpoly" | "maniqui" | "silueta" | "caricatura";

type Parte = { pos: [number, number, number]; rot?: [number, number, number] };

// Pose base: parado, el brazo derecho señala el placard.
const usePose = () => {
  const f = useCurrentFrame();
  const resp = Math.sin(f / 18) * 0.03; // respiración
  const brazo = 1.1 + Math.sin(f / 14) * 0.08; // brazo izquierdo señalando el placard
  return { resp, brazo, giro: Math.sin(f / 40) * 0.12 };
};

const Bloques: React.FC<{ acento: string }> = ({ acento }) => {
  const { resp, brazo } = usePose();
  const caja = (size: [number, number, number], p: Parte, color: string, k: string) => (
    <group key={k} position={p.pos} rotation={p.rot}>
      <mesh>
        <boxGeometry args={size} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(...size)]} />
        <lineBasicMaterial color={new THREE.Color(acento).multiplyScalar(1.6)} toneMapped={false} />
      </lineSegments>
    </group>
  );
  return (
    <group position={[0, resp, 0]}>
      {caja([0.55, 0.55, 0.55], { pos: [0, 2.75, 0] }, "#f1c7a3", "cabeza")}
      {caja([0.8, 1.0, 0.45], { pos: [0, 1.95, 0] }, "#2b2e36", "torso")}
      {caja([0.3, 0.95, 0.3], { pos: [-0.55, 2.05, 0], rot: [0, 0, brazo] }, "#2b2e36", "brazoD")}
      {caja([0.3, 0.95, 0.3], { pos: [0.55, 1.95, 0] }, "#2b2e36", "brazoI")}
      {caja([0.34, 1.0, 0.36], { pos: [0.2, 0.95, 0] }, "#4a4f5c", "piernaD")}
      {caja([0.34, 1.0, 0.36], { pos: [-0.2, 0.95, 0] }, "#4a4f5c", "piernaI")}
      {caja([0.4, 0.2, 0.55], { pos: [0.2, 0.35, 0.08] }, "#f2f2f2", "zapaD")}
      {caja([0.4, 0.2, 0.55], { pos: [-0.2, 0.35, 0.08] }, "#f2f2f2", "zapaI")}
    </group>
  );
};

const LowPoly: React.FC = () => {
  const { resp, brazo } = usePose();
  const mat = (c: string) => <meshStandardMaterial color={c} flatShading roughness={0.7} />;
  return (
    <group position={[0, resp, 0]}>
      <mesh position={[0, 2.8, 0]}>
        <icosahedronGeometry args={[0.32, 0]} />
        {mat("#e0b08a")}
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <cylinderGeometry args={[0.42, 0.3, 1.1, 6]} />
        {mat("#7a8cff")}
      </mesh>
      <mesh position={[-0.5, 2.1, 0]} rotation={[0, 0, brazo]}>
        <cylinderGeometry args={[0.11, 0.08, 0.95, 5]} />
        {mat("#7a8cff")}
      </mesh>
      <mesh position={[0.48, 1.95, 0]} rotation={[0, 0, -0.1]}>
        <cylinderGeometry args={[0.11, 0.08, 0.95, 5]} />
        {mat("#7a8cff")}
      </mesh>
      {[0.18, -0.18].map((x) => (
        <mesh key={x} position={[x, 0.85, 0]}>
          <cylinderGeometry args={[0.15, 0.11, 1.1, 5]} />
          {mat("#2b2e36")}
        </mesh>
      ))}
    </group>
  );
};

const Maniqui: React.FC = () => {
  const { resp, brazo } = usePose();
  const mat = <meshToonMaterial color="#b9bcc4" />;
  return (
    <group position={[0, resp, 0]}>
      <mesh position={[0, 2.8, 0]} scale={[1, 1.2, 1]}>
        <sphereGeometry args={[0.28, 32, 32]} />
        {mat}
      </mesh>
      <mesh position={[0, 1.95, 0]}>
        <capsuleGeometry args={[0.32, 0.6, 8, 16]} />
        {mat}
      </mesh>
      <mesh position={[-0.48, 2.05, 0]} rotation={[0, 0, brazo]}>
        <capsuleGeometry args={[0.09, 0.75, 8, 12]} />
        {mat}
      </mesh>
      <mesh position={[0.46, 1.9, 0]} rotation={[0, 0, -0.12]}>
        <capsuleGeometry args={[0.09, 0.75, 8, 12]} />
        {mat}
      </mesh>
      {[0.16, -0.16].map((x) => (
        <mesh key={x} position={[x, 0.85, 0]}>
          <capsuleGeometry args={[0.12, 0.9, 8, 12]} />
          {mat}
        </mesh>
      ))}
    </group>
  );
};

// Silueta negra con contorno de neón (malla del lado de atrás, un poco más grande).
const Silueta: React.FC<{ acento: string; ojos?: boolean }> = ({ acento, ojos }) => {
  const { resp, brazo } = usePose();
  const borde = new THREE.Color(acento).multiplyScalar(2.2);
  const parte = (geo: React.ReactNode, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], k: string) => (
    <group key={k} position={pos} rotation={rot}>
      <mesh>
        {geo}
        <meshBasicMaterial color="#050505" />
      </mesh>
      <mesh scale={1.08}>
        {geo}
        <meshBasicMaterial color={borde} side={THREE.BackSide} toneMapped={false} />
      </mesh>
    </group>
  );
  return (
    <group position={[0, resp, 0]}>
      {parte(<sphereGeometry args={[0.28, 24, 24]} />, [0, 2.8, 0], undefined, "c")}
      {ojos &&
        [0.1, -0.1].map((x) => (
          <mesh key={x} position={[x, 2.84, 0.25]} scale={[1, 1.5, 0.6]}>
            <sphereGeometry args={[0.045, 16, 16]} />
            <meshBasicMaterial color={new THREE.Color("#ffffff").multiplyScalar(2.5)} toneMapped={false} />
          </mesh>
        ))}
      {parte(<capsuleGeometry args={[0.32, 0.6, 8, 16]} />, [0, 1.95, 0], undefined, "t")}
      {parte(<capsuleGeometry args={[0.09, 0.75, 8, 12]} />, [-0.48, 2.05, 0], [0, 0, brazo], "bd")}
      {parte(<capsuleGeometry args={[0.09, 0.75, 8, 12]} />, [0.46, 1.9, 0], [0, 0, -0.12], "bi")}
      {parte(<capsuleGeometry args={[0.12, 0.9, 8, 12]} />, [0.16, 0.85, 0], undefined, "pd")}
      {parte(<capsuleGeometry args={[0.12, 0.9, 8, 12]} />, [-0.16, 0.85, 0], undefined, "pi")}
    </group>
  );
};

// Caricatura redondeada: cabeza grande con ojitos, cuerpo de píldora (como los del reel de referencia).
const Caricatura: React.FC = () => {
  const { resp, brazo } = usePose();
  const f = useCurrentFrame();
  const parpadeo = f % 60 < 3 ? 0.15 : 1;
  const color = "#ffb547";
  return (
    <group position={[0, resp, 0]}>
      <mesh position={[0, 2.55, 0]}>
        <sphereGeometry args={[0.48, 32, 32]} />
        <meshStandardMaterial color={color} roughness={0.5} />
      </mesh>
      {[0.16, -0.16].map((x) => (
        <mesh key={x} position={[x, 2.6, 0.43]} scale={[1, parpadeo, 1]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshBasicMaterial color="#1b1b1b" />
        </mesh>
      ))}
      <mesh position={[0, 1.6, 0]}>
        <capsuleGeometry args={[0.38, 0.55, 8, 16]} />
        <meshStandardMaterial color="#3d7bff" roughness={0.5} />
      </mesh>
      <mesh position={[-0.5, 1.75, 0]} rotation={[0, 0, brazo]}>
        <capsuleGeometry args={[0.11, 0.5, 8, 12]} />
        <meshStandardMaterial color="#3d7bff" roughness={0.5} />
      </mesh>
      <mesh position={[0.48, 1.6, 0]} rotation={[0, 0, -0.2]}>
        <capsuleGeometry args={[0.11, 0.5, 8, 12]} />
        <meshStandardMaterial color="#3d7bff" roughness={0.5} />
      </mesh>
      {[0.18, -0.18].map((x) => (
        <mesh key={x} position={[x, 0.65, 0]}>
          <capsuleGeometry args={[0.14, 0.55, 8, 12]} />
          <meshStandardMaterial color="#2b2e36" roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
};

export const Persona: React.FC<{ tipo: TipoPersona; acento: string; pos: [number, number, number]; ojos?: boolean }> = ({ tipo, acento, pos, ojos }) => {
  const { giro } = usePose();
  return (
    <group position={pos} rotation={[0, -0.35 + giro, 0]}>
      {tipo === "bloques" && <Bloques acento={acento} />}
      {tipo === "lowpoly" && <LowPoly />}
      {tipo === "maniqui" && <Maniqui />}
      {tipo === "silueta" && <Silueta acento={acento} ojos={ojos} />}
      {tipo === "caricatura" && <Caricatura />}
    </group>
  );
};
