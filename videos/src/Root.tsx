import React from "react";
import { Composition } from "remotion";
import { Find } from "./Find";
import type { Oferta } from "./tipos";
import ejemplo from "../ofertas/ejemplo-es.json";
import comp from "../ofertas/comparacion-es.json";
import { ComparacionVideo, T } from "./Comparacion";
import { BloquesVideo } from "./Bloques";
import { PodioVideo, PODIO_CUADROS } from "./escenas/Podio";

export const FPS = 24;

export const Root: React.FC = () => (
  <>
  <Composition
    id="Bloques"
    component={BloquesVideo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={120}
    defaultProps={{ hook: "¿Qué tiene este estante que no tiene tu placard?", find_n: 3 }}
  />
  <Composition
    id="Podio"
    component={PodioVideo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={PODIO_CUADROS}
    defaultProps={{ hook: "¿Sabías que esta suela tiene truco?", find_n: 3 }}
  />
  <Composition
    id="Comparacion"
    component={ComparacionVideo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={Math.round(T.fin * FPS)}
    defaultProps={comp as unknown as Record<string, unknown>}
  />
  <Composition
    id="Find"
    component={Find as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={FPS * 18}
    defaultProps={ejemplo as unknown as Record<string, unknown>}
    calculateMetadata={({ props }) => {
      const o = props as unknown as Oferta;
      const fin = Math.max(...o.escenas.map((e) => e.hasta_s), 6);
      return { durationInFrames: Math.round(fin * FPS) };
    }}
  />
  </>
);
