import React from "react";
import { Composition } from "remotion";
import { Find } from "./Find";
import type { Oferta } from "./tipos";
import ejemplo from "../ofertas/ejemplo-es.json";

export const FPS = 24;

export const Root: React.FC = () => (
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
);
