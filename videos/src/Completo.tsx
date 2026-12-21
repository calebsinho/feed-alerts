import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Find } from "./Find";
import type { Oferta } from "./tipos";
import { BloquesVideo } from "./Bloques";
import { PodioVideo, PODIO_CUADROS } from "./escenas/Podio";
import { CalleVideo, CALLE_CUADROS } from "./escenas/Calle";
import { ContadorVideo, CONTADOR_CUADROS } from "./escenas/Contador";

// Video completo: intro 3D + parte "Find" (producto, precio, CTA) unidas con un destello
// blanco (nunca un corte en negro) + la voz del narrador de punta a punta.
export type CompletoProps = {
  intro: { comp: "Podio" | "Bloques" | "Calle" | "Contador"; props: Record<string, unknown> };
  find: Oferta;
  voz?: string; // archivo dentro de public/
  cruce?: number; // segundos de superposición en la unión (por defecto 0,3)
};

const INTROS: Record<string, { C: React.FC<any>; cuadros: number }> = {
  Podio: { C: PodioVideo, cuadros: PODIO_CUADROS },
  Bloques: { C: BloquesVideo, cuadros: 120 },
  Calle: { C: CalleVideo, cuadros: CALLE_CUADROS },
  Contador: { C: ContadorVideo, cuadros: CONTADOR_CUADROS },
};

export const duracionCompleto = (p: CompletoProps, fps: number) => {
  const ti = INTROS[p.intro.comp].cuadros;
  const c = Math.round((p.cruce ?? 0.3) * fps);
  const fin = Math.max(...p.find.escenas.map((e) => e.hasta_s), 6);
  return ti - c + Math.round(fin * fps);
};

const Destello: React.FC<{ centro: number; ancho: number }> = ({ centro, ancho }) => {
  const f = useCurrentFrame();
  const op = interpolate(f, [centro - ancho, centro, centro + ancho * 1.6], [0, 0.95, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  if (op <= 0) return null;
  return <AbsoluteFill style={{ background: "#ffffff", opacity: op, pointerEvents: "none" }} />;
};

export const Completo: React.FC<CompletoProps> = (p) => {
  const { fps, durationInFrames } = useVideoConfig();
  const { C, cuadros } = INTROS[p.intro.comp];
  const c = Math.round((p.cruce ?? 0.3) * fps);
  const desde = cuadros - c;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={0} durationInFrames={cuadros}>
        <C {...p.intro.props} />
      </Sequence>
      <Sequence from={desde} durationInFrames={durationInFrames - desde}>
        <Find {...p.find} />
      </Sequence>
      <Destello centro={desde + Math.round(c / 2)} ancho={Math.max(3, Math.round(c / 2))} />
      {p.voz && <Audio src={staticFile(p.voz)} volume={1} />}
    </AbsoluteFill>
  );
};
