import React, { useMemo } from "react";
import { AbsoluteFill, Audio, Easing, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import * as THREE from "three";
import { FUENTE, useFuente } from "../Find";
import { useTextura } from "../Bloques";
import { BloqueCae, GRAFITO, ProductoAro, Puntitos, SiluetaCamina, luzEscena } from "./comun";

// Ascensor de precios (Prompt 1). Mini historia de 25 s en tres escenas unidas con destello blanco:
//  A · Lobby (3 s): hall que se arma bloque a bloque, cartel neón "TIENDA OFICIAL · PISO 99",
//      la puerta giratoria escupe a la silueta (boing) y aprieta el botón 10 veces.
//  B · Ascensor (18 s): cabina de vidrio que sube por un hueco infinito; frena en un piso "???"
//      vacío, vuelve a subir girando la cámara 180°, apagón y parpadeo, llega al último piso:
//      el tablero frena en el precio real, se arma el pasillo y aparece el producto.
//  C · Azotea (4 s): la silueta con el producto en la terraza, abajo la ciudad y el cartel
//      "TIENDA OFICIAL" chiquito y apagado; se ríe.
// Gancho de plata: "¿Hasta qué piso subirías por…?". Solo se muestra el precio del aviso.

export type Frase = { desde: number; hasta: number; texto: string };
export type AscensorProps = {
  mostrar_find?: boolean;
  find_n: number;
  hook: string;
  fotoArchivo?: string;
  acento?: string;
  precio?: string;
  moneda?: string;
  modelo?: string;
  mostrar_modelo?: boolean;
  cartel?: string; // texto del cartel del lobby
  frases?: Frase[]; // subtítulos con tiempos en segundos (se ajustan a la voz)
  voz?: string;
};

const A = 72; // lobby
const B = 432; // ascensor
const C = 96; // azotea
export const ASCENSOR_CUADROS = A + B + C; // 600 = 25 s

const NEON = "#b6ff3b";
const CABINA = "#2a2d35";
const PISO = 4; // altura entre pisos (unidades three)

// ---------- piezas comunes ----------

const Bloque: React.FC<{ pos: [number, number, number]; size: [number, number, number]; color?: string; borde: string; luz: number; brillo?: number; opacidad?: number }> = ({
  pos,
  size,
  color = CABINA,
  borde,
  luz,
  brillo = 1.6,
  opacidad = 1,
}) => (
  <group position={pos}>
    <mesh>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} roughness={0.45} transparent={opacidad < 1} opacity={opacidad} />
    </mesh>
    <lineSegments>
      <edgesGeometry args={[new THREE.BoxGeometry(...size)]} />
      <lineBasicMaterial color={new THREE.Color(borde).multiplyScalar(brillo)} toneMapped={false} transparent opacity={Math.max(luz, 0.02)} />
    </lineSegments>
  </group>
);

// Cartel de texto dibujado en un canvas (tablero de pisos, carteles neón).
const useCartel = (texto: string, color: string, ancho = 1024, alto = 256, fondo = "rgba(6,10,4,0.85)") =>
  useMemo(() => {
    const c = document.createElement("canvas");
    c.width = ancho;
    c.height = alto;
    const x = c.getContext("2d")!;
    x.fillStyle = fondo;
    x.fillRect(0, 0, ancho, alto);
    x.strokeStyle = color;
    x.lineWidth = 10;
    x.strokeRect(8, 8, ancho - 16, alto - 16);
    x.fillStyle = color;
    x.textAlign = "center";
    x.textBaseline = "middle";
    let size = alto * 0.55;
    x.font = `800 ${size}px ${FUENTE}, sans-serif`;
    while (x.measureText(texto).width > ancho * 0.88 && size > 20) {
      size -= 4;
      x.font = `800 ${size}px ${FUENTE}, sans-serif`;
    }
    x.shadowColor = color;
    x.shadowBlur = 24;
    x.fillText(texto, ancho / 2, alto / 2 + 4);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [texto, color, ancho, alto, fondo]);

const Cartel: React.FC<{ texto: string; color: string; pos: [number, number, number]; ancho: number; alto: number; luz: number; rot?: [number, number, number] }> = ({ texto, color, pos, ancho, alto, luz, rot }) => {
  const tex = useCartel(texto, color, 1024, Math.round((1024 * alto) / ancho));
  return (
    <mesh position={pos} rotation={rot}>
      <planeGeometry args={[ancho, alto]} />
      <meshBasicMaterial map={tex} color={new THREE.Color("#ffffff").multiplyScalar(0.4 + 1.6 * luz)} toneMapped={false} transparent />
    </mesh>
  );
};

const Destello: React.FC<{ centro: number; ancho?: number }> = ({ centro, ancho = 3 }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [centro - ancho, centro, centro + ancho * 1.6], [0, 0.95, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  if (op <= 0) return null;
  return <AbsoluteFill style={{ background: "#ffffff", opacity: op, pointerEvents: "none" }} />;
};

const Piso: React.FC<{ luz: number }> = ({ luz }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
    <planeGeometry args={[80, 80]} />
    <meshStandardMaterial color="#050505" roughness={0.25} emissive="#000000" emissiveIntensity={luz} />
  </mesh>
);

// ---------- ESCENA A · LOBBY ----------

const CamaraLobby: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const t = Easing.inOut(Easing.cubic)(Math.min(f / A, 1));
  const a = -0.3 + t * 0.4 + Math.sin(f / 9) * 0.01;
  const r = 13.5 - t * 1.5 - interpolate(f, [0, 4], [0.8, 0], { extrapolateRight: "clamp" }); // golpe de cámara al arrancar
  camera.position.set(Math.sin(a) * r - 0.4, 3.2 - t * 0.5 + Math.sin(f / 7) * 0.03, Math.cos(a) * r);
  camera.lookAt(-0.4, 2.3, 0);
  return null;
};

const Lobby: React.FC<{ cartel: string; acento: string }> = ({ cartel, acento }) => {
  const f = useCurrentFrame();
  const luz = 1;
  // pared del fondo: 4x2 bloques que caen con tic (uno cada cuadro, rápido)
  const pared = Array.from({ length: 8 }, (_, i) => ({ pos: [(i % 4) * 2.05 - 3.08, 0.95 + Math.floor(i / 4) * 1.9, -2.6] as [number, number, number], t0: i }));
  // puerta giratoria a la izquierda: gira de más
  const giro = interpolate(f, [0, 30], [0, Math.PI * 3.2], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  // silueta: sale despedida de la puerta (boing en el 24) y camina al botón
  const salida = spring({ frame: f - 24, fps: 24, config: { damping: 10, mass: 0.5 } });
  const x = interpolate(f, [0, 24], [-3.2, -3.2], { extrapolateRight: "clamp" }) + salida * 2.6 + interpolate(f, [34, 44], [0, 1.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const vuela = f >= 24 && f < 32 ? Math.sin(((f - 24) / 8) * Math.PI) * 0.7 : 0;
  const camina = f >= 34 && f < 44 ? 1 : 0;
  const aprieta = f >= 46 ? Math.abs(Math.sin((f - 46) * 1.6)) : 0;
  return (
    <>
      <color attach="background" args={["#000000"]} />
      <fog attach="fog" args={["#000000", 8, 20]} />
      <ambientLight intensity={0.25} color="#8a7cff" />
      <pointLight position={[3, 4, 4]} intensity={40} color="#ffd9f2" />
      <pointLight position={[-4, 3, 2]} intensity={26} color="#9fb8ff" />
      <CamaraLobby />
      <Piso luz={luz} />
      <Puntitos caja={[12, 5, 8]} centro={[0, 0.3, -1]} luz={luz} />
      {pared.map((b, i) => (
        <BloqueCae key={i} pos={b.pos} size={[2.0, 1.85, 0.3]} t0={b.t0} pinta={interpolate(f, [10, 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} luz={luz} acento="#ffffff" caida={2} />
      ))}
      {/* puertas del ascensor (cerradas) y botonera */}
      <Bloque pos={[1.25, 1.3, -2.35]} size={[0.78, 2.6, 0.12]} color="#121318" borde={acento} luz={luz} brillo={2.2} />
      <Bloque pos={[2.05, 1.3, -2.35]} size={[0.78, 2.6, 0.12]} color="#121318" borde={acento} luz={luz} brillo={2.2} />
      <mesh position={[2.8, 1.35, -2.33]}>
        <circleGeometry args={[0.09, 24]} />
        <meshBasicMaterial color={new THREE.Color(acento).multiplyScalar(f >= 46 && Math.floor((f - 46) / 2) % 2 === 0 ? 4 : 1.2)} toneMapped={false} />
      </mesh>
      <Cartel texto={cartel} color={acento} pos={[0.2, 3.45, -2.35]} ancho={5.2} alto={0.8} luz={f < 12 ? (f % 3 === 0 ? 1 : 0.15) : 1} />
      {/* puerta giratoria: 4 hojas de vidrio con borde blanco */}
      <group position={[-3.2, 0, 0.4]} rotation={[0, giro, 0]}>
        {[0, 1, 2, 3].map((k) => (
          <group key={k} rotation={[0, (k * Math.PI) / 2, 0]}>
            <Bloque pos={[0.55, 1.2, 0]} size={[1.1, 2.4, 0.04]} color="#0b0d12" borde="#ffffff" luz={luz} brillo={2} opacidad={0.35} />
          </group>
        ))}
      </group>
      <Bloque pos={[-3.2, 2.5, 0.4]} size={[2.4, 0.2, 2.4]} color="#15171c" borde="#ffffff" luz={luz} brillo={1.8} />
      <group position={[x, vuela, 0.6]} rotation={[0, f < 44 ? Math.PI / 2 : 0.25, f >= 24 && f < 32 ? -0.4 : 0]} scale={0.82}>
        <SiluetaCamina paso={f * 0.9} caminando={camina} mira={f >= 44 ? -0.5 : 0} />
      </group>
      {/* brazo que aprieta el botón: pequeño destello en la punta */}
      {aprieta > 0.6 && (
        <mesh position={[2.75, 1.35, -2.2]}>
          <sphereGeometry args={[0.06, 12, 12]} />
          <meshBasicMaterial color={new THREE.Color("#ffffff").multiplyScalar(3)} toneMapped={false} />
        </mesh>
      )}
      <EffectComposer>
        <Bloom intensity={1.6} luminanceThreshold={0.95} luminanceSmoothing={0.2} mipmapBlur />
      </EffectComposer>
    </>
  );
};

// ---------- ESCENA B · ASCENSOR ----------

// Recorrido del ascensor (en unidades): sube, frena con rebote en "???", vuelve a subir, llega.
const PARADA1 = 60;
const ABRE1 = 64;
const CIERRA1 = 108;
const SALE2 = 120;
const APAGON = 216;
const LLEGA = 240;
const ABRE2 = 246;
const PASILLO = 252;
const PRODUCTO = 292;
const DOLLY = 336;
const SUBE = 408;
const S1 = 22;
const S2 = 66;

export const recorrido = (t: number) => {
  if (t < PARADA1) {
    const k = Easing.out(Easing.cubic)(t / PARADA1);
    return k * S1;
  }
  if (t < SALE2) {
    const r = spring({ frame: t - PARADA1, fps: 24, config: { damping: 8, mass: 0.4 } });
    return S1 + (1 - r) * 0.35 * Math.sin((t - PARADA1) * 0.9) * 0; // ya está quieto; el rebote va en la cabina
  }
  if (t < LLEGA) {
    const k = Easing.inOut(Easing.cubic)((t - SALE2) / (LLEGA - SALE2));
    return S1 + k * (S2 - S1);
  }
  if (t < SUBE) return S2;
  return S2 + Easing.in(Easing.cubic)(Math.min((t - SUBE) / (B - SUBE), 1)) * 34;
};
const velocidad = (t: number) => Math.abs(recorrido(t + 1) - recorrido(t));
const rebote = (t: number, desde: number) => (t >= desde && t < desde + 18 ? Math.sin((t - desde) * 0.9) * Math.exp(-(t - desde) / 5) * 0.18 : 0);

const CamaraAscensor: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const mano = Math.sin(f / 9) * 0.04 + Math.sin(f / 5.3) * 0.02;
  if (f < SALE2) {
    // frente a la cabina, a la altura de la silueta; golpe de cámara al arrancar
    const r = 7.2 - interpolate(f, [0, 5], [0.9, 0], { extrapolateRight: "clamp" });
    camera.position.set(Math.sin(0.25) * r + mano, 2.0 + mano, Math.cos(0.25) * r);
    camera.lookAt(0, 1.8 + interpolate(f, [0, PARADA1], [0.6, 0], { extrapolateRight: "clamp" }), 0);
  } else if (f < LLEGA) {
    // gira 180° alrededor de la cabina siguiendo la subida
    const a = 0.25 + Easing.inOut(Easing.cubic)(Math.min((f - SALE2) / (APAGON - SALE2), 1)) * (Math.PI - 0.25);
    camera.position.set(Math.sin(a) * 7.4 + mano, 2.2 + mano, Math.cos(a) * 7.4);
    camera.lookAt(0, 1.9, 0);
  } else if (f < DOLLY) {
    // se mete por las puertas de atrás: sube y pasa por encima hacia el pasillo
    const k = Easing.inOut(Easing.cubic)((f - LLEGA) / (DOLLY - LLEGA));
    const p0 = new THREE.Vector3(0, 2.2, -7.4);
    const p1 = new THREE.Vector3(1.9, 5.4, 0.6);
    const p = p0.clone().lerp(p1, k);
    p.y += Math.sin(k * Math.PI) * 1.2;
    camera.position.set(p.x + mano, p.y + mano, p.z);
    camera.lookAt(0, 1.4 - k * 0.2, -3 - k * 3.2);
  } else if (f < SUBE) {
    // dolly in lento hacia el producto
    const k = Easing.inOut(Easing.sin)((f - DOLLY) / (SUBE - DOLLY));
    camera.position.set(1.9 + mano - k * 0.8, 5.4 - k * 2.7 + mano, 0.6 - k * 3.6);
    camera.lookAt(0.1, 1.3, -6.2);
  } else {
    // sube rápido por el hueco (transición a la azotea)
    const k = Easing.inOut(Easing.cubic)(Math.min((f - SUBE) / 10, 1));
    const p0 = new THREE.Vector3(1.1, 2.7, -3.0);
    const p1 = new THREE.Vector3(Math.sin(0.25) * 7.2, 2.0, Math.cos(0.25) * 7.2);
    const pp = p0.clone().lerp(p1, k);
    camera.position.set(pp.x + mano, pp.y + mano, pp.z);
    camera.lookAt(0, 1.8 + k * 1.2, -6.2 * (1 - k));
  }
  return null;
};

const Puertas: React.FC<{ z: number; abre: number; cierra?: number; acento: string; luz: number }> = ({ z, abre, cierra = 1e9, acento, luz }) => {
  const f = useCurrentFrame();
  const k = interpolate(f, [abre, abre + 6, cierra, cierra + 4], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  return (
    <>
      <Bloque pos={[-0.45 - k * 0.85, 1.55, z]} size={[0.9, 2.9, 0.06]} color="#0d0f14" borde={acento} luz={luz} brillo={2.2} opacidad={0.55} />
      <Bloque pos={[0.45 + k * 0.85, 1.55, z]} size={[0.9, 2.9, 0.06]} color="#0d0f14" borde={acento} luz={luz} brillo={2.2} opacidad={0.55} />
    </>
  );
};

const Cabina: React.FC<{ acento: string; luz: number }> = ({ acento, luz }) => (
  <>
    <Bloque pos={[0, 0.06, 0]} size={[2.2, 0.12, 2.2]} borde={acento} luz={luz} brillo={2.4} />
    <Bloque pos={[0, 3.1, 0]} size={[2.2, 0.16, 2.2]} borde={acento} luz={luz} brillo={2.4} />
    {[
      [-1.05, -1.05],
      [1.05, -1.05],
      [-1.05, 1.05],
      [1.05, 1.05],
    ].map(([x, z], i) => (
      <Bloque key={i} pos={[x, 1.58, z]} size={[0.12, 2.9, 0.12]} borde={acento} luz={luz} brillo={2.4} />
    ))}
    {/* vidrios laterales */}
    {[-1.05, 1.05].map((x) => (
      <mesh key={x} position={[x, 1.58, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[2.0, 2.9]} />
        <meshStandardMaterial color="#9fd7ff" transparent opacity={0.08} roughness={0.05} side={THREE.DoubleSide} />
      </mesh>
    ))}
    <pointLight position={[0, 2.9, 0]} intensity={8 * luz} color="#ffffff" distance={5} />
  </>
);

// Tablero gigante al costado: muestra el piso, "???" en la parada falsa y el precio al llegar.
const Tablero: React.FC<{ texto: string; color: string; luz: number; golpe: number }> = ({ texto, color, luz, golpe }) => {
  const tex = useCartel(texto, color, 1024, 400);
  const { camera } = useThree();
  const giro = Math.atan2(camera.position.x, camera.position.z);
  return (
    <group position={[0, 4.05, 0]} rotation={[0, giro, 0]} scale={golpe}>
      <mesh>
        <planeGeometry args={[2.3, 0.9]} />
        <meshBasicMaterial map={tex} color={new THREE.Color("#ffffff").multiplyScalar(0.3 + 1.5 * luz)} toneMapped={false} transparent />
      </mesh>
    </group>
  );
};

const Hueco: React.FC<{ s: number; acento: string; luz: number; f: number }> = ({ s, acento, luz, f }) => {
  const vel = velocidad(f);
  // líneas verticales del hueco que se estiran con la velocidad
  const lineas = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ x: (i % 2 ? 1 : -1) * (2.4 + (i % 5) * 0.35), z: ((i * 1.7) % 7) - 3.5, y: (i * 2.3) % 14, c: i % 3 === 0 ? acento : "#ffffff" })), [acento]);
  return (
    <>
      {lineas.map((l, i) => {
        const largo = 0.4 + vel * 5;
        const y = ((((l.y - s * 1.3) % 14) + 14) % 14) - 4;
        return (
          <mesh key={i} position={[l.x, y, l.z]}>
            <boxGeometry args={[0.025, largo, 0.025]} />
            <meshBasicMaterial color={new THREE.Color(l.c).multiplyScalar((1.2 + vel * 3) * luz)} toneMapped={false} transparent opacity={0.85} />
          </mesh>
        );
      })}
      {/* losas de cada piso: se arman al entrar por arriba, destellan al pasar por la cabina */}
      {Array.from({ length: 22 }, (_, k) => {
        const y = k * PISO - s;
        if (y < -9 || y > 12) return null;
        const arma = interpolate(y, [7, 11], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const pasa = Math.max(0, 1 - Math.abs(y) / 1.4);
        return (
          <group key={k} position={[0, y, 0]}>
            {[-1, 1].map((lado) => (
              <group key={lado} position={[lado * 2.9, (1 - arma) * 1.4, 0]} scale={0.5 + arma * 0.5}>
                <Bloque pos={[0, 0, 0]} size={[1.4, 0.22, 6.4]} color={new THREE.Color(GRAFITO[0]).lerp(new THREE.Color(GRAFITO[1]), pasa).getStyle()} borde={pasa > 0.3 ? acento : "#ffffff"} luz={luz * (0.4 + arma * 0.6)} brillo={1.4 + pasa * 2.5} />
              </group>
            ))}
          </group>
        );
      })}
    </>
  );
};

const Ascensor: React.FC<{ tex: THREE.Texture | null; precio: string; moneda: string; acento: string }> = ({ tex, precio, moneda, acento }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = recorrido(f);
  const luz = luzEscena(f, APAGON);
  const bounce = rebote(f, PARADA1) + rebote(f, LLEGA);
  const pisoN = Math.floor(s / PISO) + 1;
  const enParada1 = f >= PARADA1 - 2 && f < SALE2;
  const llego = f >= LLEGA;
  const texto = llego ? `${moneda} ${precio}` : enParada1 ? "???" : `PISO ${pisoN}`;
  const golpe = llego ? interpolate(f, [LLEGA, LLEGA + 6], [1.25, 1], { extrapolateRight: "clamp" }) : 1;
  // silueta: mira arriba, niega con la cabeza en la parada falsa, sale caminando al llegar
  const niega = f >= ABRE1 + 6 && f < CIERRA1 ? Math.sin((f - ABRE1) * 0.8) * 0.6 : 0;
  const sale = interpolate(f, [ABRE2 + 8, PRODUCTO + 20], [0, 3.4], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const caminando = f > ABRE2 + 8 && f < PRODUCTO + 20 ? 1 : 0;
  const mira = f < SALE2 ? niega + 0.15 : f < LLEGA ? Math.PI + 0.2 : Math.PI;
  const prod = spring({ frame: f - PRODUCTO, fps, config: { damping: 9, mass: 0.6 } });
  // signos de pregunta neón que giran en la parada falsa
  const preguntas = enParada1 ? Math.min(1, (f - PARADA1 + 2) / 6) : 0;
  return (
    <>
      <color attach="background" args={["#000000"]} />
      <fog attach="fog" args={["#000000", 7, 18]} />
      <ambientLight intensity={0.22 * luz + 0.02} color="#8a7cff" />
      <pointLight position={[3, 4, 4]} intensity={30 * luz} color="#ffd9f2" />
      <pointLight position={[-4, 3, -3]} intensity={22 * luz} color="#9fb8ff" />
      <CamaraAscensor />
      <Hueco s={s} acento={acento} luz={luz} f={f} />
      <group position={[0, bounce, 0]}>
        <Cabina acento={acento} luz={luz} />
        <Puertas z={1.08} abre={ABRE1} cierra={CIERRA1} acento={acento} luz={luz} />
        <Puertas z={-1.08} abre={ABRE2} acento={acento} luz={luz} />
        <group position={[-Math.min(sale, 1.2) * 0.55, 0.12, -sale]} rotation={[0, mira, 0]} scale={0.78}>
          <SiluetaCamina paso={f * 0.8} caminando={caminando} mira={f < LLEGA ? (f < PARADA1 ? 0 : 0) : 0} ojos />
        </group>
        <Tablero texto={texto} color={llego ? acento : "#ffffff"} luz={luz} golpe={golpe} />
      </group>
      {/* pasillo vacío de la parada falsa (adelante) */}
      {f >= ABRE1 && f < SALE2 + 6 &&
        Array.from({ length: 4 }, (_, i) => <BloqueCae key={`v${i}`} pos={[(i % 2 ? 1 : -1) * 1.35, 1.4, 1.9 + Math.floor(i / 2) * 1.05]} size={[0.25, 2.8, 1.0]} t0={ABRE1 + i} pinta={0.2} luz={luz} acento="#ffffff" />)}
      {preguntas > 0 &&
        [-1.6, 0, 1.6].map((x, i) => (
          <group key={i} position={[x, 3.9 + Math.sin(f / 5 + i) * 0.12, 0.6]} rotation={[0, f / 6 + i, 0]} scale={preguntas}>
            <Cartel texto="?" color={acento} pos={[0, 0, 0]} ancho={0.6} alto={0.6} luz={luz} />
          </group>
        ))}
      {/* pasillo del último piso: se arma bloque a bloque hacia la cámara (atrás) */}
      {f >= PASILLO && f < SUBE + 4 &&
        Array.from({ length: 12 }, (_, i) => {
          const lado = i % 2 ? 1 : -1;
          const fila = Math.floor(i / 2);
          return <BloqueCae key={`p${i}`} pos={[lado * 1.5, 1.4, -1.9 - fila * 1.05]} size={[0.3, 2.8, 1.0]} t0={PASILLO + i * 2} pinta={interpolate(f, [PASILLO + 26, PASILLO + 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} luz={luz} acento={acento} />;
        })}
      {f >= PASILLO && f < SUBE + 4 && (
        <group position={[0, 0.02, -6.2]}>
          <BloqueCae pos={[0, 0.3, 0]} size={[1.6, 0.6, 1.2]} t0={PASILLO + 24} pinta={1} luz={luz} acento={acento} />
          <group position={[0, 0.62, 0]}>
            <ProductoAro tex={tex} t0={PRODUCTO} escala={prod} acento={acento} ancho={1.7} />
          </group>
        </group>
      )}
      <Puntitos caja={[10, 12, 8]} centro={[0, -4 + ((f * 0.06) % 2), 0]} luz={luz} />
      <EffectComposer>
        <Bloom intensity={1.7} luminanceThreshold={0.95} luminanceSmoothing={0.2} mipmapBlur />
      </EffectComposer>
    </>
  );
};

// ---------- ESCENA C · AZOTEA ----------

const CamaraAzotea: React.FC = () => {
  const f = useCurrentFrame();
  const { camera } = useThree();
  const t = Easing.out(Easing.cubic)(Math.min(f / C, 1));
  // arranca mirando la ciudad hacia abajo y gira a la silueta con el producto
  const a = 2.6 - t * 2.2 + Math.sin(f / 9) * 0.01;
  camera.position.set(Math.sin(a) * 7.2, 3.6 - t * 1.2 + Math.sin(f / 7) * 0.03, Math.cos(a) * 7.2);
  camera.lookAt(interpolate(t, [0, 1], [2.5, 0.1]), interpolate(t, [0, 1], [-4, 1.4]), interpolate(t, [0, 1], [-9, 0]));
  return null;
};

const Azotea: React.FC<{ tex: THREE.Texture | null; acento: string }> = ({ tex, acento }) => {
  const f = useCurrentFrame();
  const luz = 1;
  const ciudad = useMemo(() => Array.from({ length: 70 }, (_, i) => ({ x: ((i * 3.7) % 30) - 15, z: -6 - ((i * 5.3) % 24), h: 1 + ((i * 7.1) % 6), w: 0.8 + ((i * 1.3) % 1.4) })), []);
  const risa = f > 30 ? Math.abs(Math.sin(f * 0.9)) * 0.08 : 0;
  return (
    <>
      <color attach="background" args={["#02010a"]} />
      <fog attach="fog" args={["#02010a", 8, 34]} />
      <ambientLight intensity={0.28} color="#8a7cff" />
      <pointLight position={[2, 4, 3]} intensity={34} color="#ffd9f2" />
      <pointLight position={[-3, 3, -2]} intensity={20} color="#9fb8ff" />
      <CamaraAzotea />
      {/* terraza */}
      <Bloque pos={[0, -0.1, 0]} size={[7, 0.2, 5]} color="#15171c" borde="#ffffff" luz={luz} brillo={1.6} />
      {Array.from({ length: 7 }, (_, i) => (
        <Bloque key={i} pos={[-3 + i, 0.35, -2.4]} size={[0.95, 0.7, 0.2]} color={GRAFITO[1]} borde={acento} luz={luz} brillo={2} />
      ))}
      {/* ciudad abajo, con ventanas */}
      <group position={[0, -9, 0]}>
        {ciudad.map((e, i) => (
          <Bloque key={i} pos={[e.x, e.h / 2, e.z]} size={[e.w, e.h, e.w]} color="#0d0e13" borde={i % 5 === 0 ? acento : "#ffffff"} luz={1} brillo={i % 5 === 0 ? 2.4 : 1.8} />
        ))}
        <Cartel texto="TIENDA OFICIAL" color="#5a5a5a" pos={[3, 4.2, -9]} ancho={2.2} alto={0.4} luz={0.05} />
      </group>
      <Bloque pos={[0.9, 0.3, 0.2]} size={[1.3, 0.6, 1.0]} color={GRAFITO[1]} borde={acento} luz={luz} brillo={2.2} />
      <group position={[0.9, 0.62, 0.2]}>
        <ProductoAro tex={tex} t0={0} escala={1} acento={acento} ancho={1.5} />
      </group>
      <group position={[-0.8, 0.02 + risa, 0.3]} rotation={[0, 0.6, 0]} scale={0.8}>
        <SiluetaCamina paso={0} caminando={0} mira={f > 30 ? -0.4 : 0.6} />
      </group>
      <Puntitos caja={[10, 5, 8]} centro={[0, 0.3, -1]} luz={luz} />
      <EffectComposer>
        <Bloom intensity={1.6} luminanceThreshold={0.95} luminanceSmoothing={0.2} mipmapBlur />
      </EffectComposer>
    </>
  );
};

// ---------- textos, sonidos y video completo ----------

const Subtitulo: React.FC<{ frases: Frase[] }> = ({ frases }) => {
  const f = useCurrentFrame();
  const s = f / 24;
  const fr = frases.find((x) => s >= x.desde && s < x.hasta);
  if (!fr) return null;
  const palabras = fr.texto.split(" ");
  const k = (s - fr.desde) / Math.max(fr.hasta - fr.desde, 0.1);
  const actual = Math.min(palabras.length - 1, Math.floor(k * palabras.length));
  return (
    <div style={{ position: "absolute", left: 80, right: 140, top: 1180, textAlign: "center", fontFamily: FUENTE, fontWeight: 800, fontSize: 66, lineHeight: 1.25, padding: "18px 10px", borderRadius: 28, background: "rgba(8,6,20,0.38)" }}>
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
          }}
        >
          {w}
        </span>
      ))}
    </div>
  );
};

const PrecioGrande: React.FC<{ precio: string; moneda: string; modelo?: string; desde: number; hasta: number }> = ({ precio, moneda, modelo, desde, hasta }) => {
  const f = useCurrentFrame();
  if (f < desde || f >= hasta) return null;
  const golpe = interpolate(f, [desde, desde + 6], [1.3, 1], { extrapolateRight: "clamp" });
  const op = interpolate(f, [hasta - 6, hasta], [1, 0], { extrapolateLeft: "clamp" });
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 1500, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: op }}>
      {modelo && (
        <div style={{ fontFamily: FUENTE, fontWeight: 800, fontSize: 44, color: "#fff", textShadow: "0 4px 18px rgba(0,0,0,0.8)", textAlign: "center", padding: "0 60px" }}>{modelo}</div>
      )}
      <div style={{ padding: "14px 40px", borderRadius: 22, border: `4px solid ${NEON}`, background: "rgba(6,10,4,0.78)", boxShadow: `0 0 34px ${NEON}99`, fontFamily: FUENTE, fontWeight: 800, fontSize: 100, color: NEON, transform: `scale(${golpe})` }}>
        {moneda} {precio}
      </div>
    </div>
  );
};

const sfx = (archivo: string, desde: number, volumen = 1) => (
  <Sequence key={`${archivo}-${desde}`} from={Math.round(desde)} layout="none">
    <Audio src={staticFile(`sfx/${archivo}`)} volume={volumen} />
  </Sequence>
);

// cuadros (dentro del ascensor) en los que se cruza un piso: un tic por piso
const ticsDePiso = () => {
  const out: number[] = [];
  let prev = 0;
  for (let t = 0; t < LLEGA; t++) {
    const n = Math.floor(recorrido(t) / PISO);
    if (n !== prev) out.push(t);
    prev = n;
  }
  return out;
};

export const AscensorVideo: React.FC<AscensorProps> = (p) => {
  useFuente();
  const { width, height } = useVideoConfig();
  const acento = p.acento ?? NEON;
  const tex = useTextura(p.fotoArchivo ?? "producto.png");
  const precio = p.precio ?? "?";
  const moneda = p.moneda ?? "US$";
  const frases = p.frases ?? [{ desde: 0, hasta: 3, texto: p.hook }];
  const tics = useMemo(ticsDePiso, []);
  const canvas = (hijo: React.ReactNode) => (
    <ThreeCanvas width={width} height={height} camera={{ fov: 40, position: [0, 2, 8] }} gl={{ antialias: true }}>
      {hijo}
    </ThreeCanvas>
  );
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={0} durationInFrames={A}>
        {canvas(<Lobby cartel={p.cartel ?? "TIENDA OFICIAL · PISO 99"} acento={acento} />)}
      </Sequence>
      <Sequence from={A} durationInFrames={B}>
        {canvas(<Ascensor tex={tex} precio={precio} moneda={moneda} acento={acento} />)}
      </Sequence>
      <Sequence from={A + B} durationInFrames={C}>
        {canvas(<Azotea tex={tex} acento={acento} />)}
      </Sequence>
      <AbsoluteFill style={{ background: "radial-gradient(90% 65% at 50% 50%, transparent 60%, rgba(0,0,0,0.55) 100%)" }} />
      <Destello centro={A} />
      <Destello centro={A + B} />
      <Subtitulo frases={frases} />
      <PrecioGrande precio={precio} moneda={moneda} modelo={p.mostrar_modelo ? p.modelo : undefined} desde={A + LLEGA} hasta={A + SUBE} />
      {p.mostrar_find && (
        <div style={{ position: "absolute", left: 56, top: 200, padding: "10px 22px", borderRadius: 18, border: "3px solid #4de1ff", background: "rgba(10,6,24,0.6)", fontFamily: FUENTE, fontWeight: 800, fontSize: 42, color: "#fff", boxShadow: "0 0 24px #4de1ff88" }}>
          FIND <span style={{ color: "#ffd23f" }}>#{p.find_n}</span>
        </div>
      )}
      {/* A · lobby */}
      {sfx("whoosh.wav", 0, 0.5)}
      {Array.from({ length: 8 }, (_, i) => sfx("tic.wav", i, 0.45))}
      {sfx("boing.wav", 24, 0.8)}
      {Array.from({ length: 10 }, (_, i) => sfx("pop.wav", 46 + i * 2.4, 0.35))}
      {sfx("whoosh.wav", A - 3, 0.6)}
      {/* B · ascensor */}
      {sfx("whoosh.wav", A, 0.5)}
      {tics.map((t) => sfx("tic.wav", A + t, 0.5))}
      {sfx("ding.wav", A + PARADA1, 0.8)}
      {sfx("golpe.wav", A + CIERRA1 + 3, 0.7)}
      {sfx("apagon.wav", A + APAGON)}
      {sfx("encendido.wav", A + APAGON + 9)}
      {sfx("ding.wav", A + LLEGA, 0.8)}
      {sfx("caja.wav", A + LLEGA + 2)}
      {Array.from({ length: 12 }, (_, i) => sfx("tic.wav", A + PASILLO + i * 2, 0.4))}
      {sfx("brillo.wav", A + PRODUCTO, 0.8)}
      {sfx("whoosh.wav", A + SUBE, 0.7)}
      {/* C · azotea */}
      {sfx("viento.wav", A + B, 0.35)}
      {sfx("boing.wav", A + B + 32, 0.4)}
      {p.voz && <Audio src={staticFile(p.voz)} volume={1} />}
    </AbsoluteFill>
  );
};
