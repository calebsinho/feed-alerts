import React from "react";
import { Composition } from "remotion";
import { Find } from "./Find";
import type { Oferta } from "./tipos";
import ejemplo from "../ofertas/ejemplo-es.json";
import radarEjemplo from "../ofertas/radar1/radar-01-samsung.json";
import comp from "../ofertas/comparacion-es.json";
import { ComparacionVideo, T } from "./Comparacion";
import { BloquesVideo } from "./Bloques";
import { PodioVideo, PODIO_CUADROS } from "./escenas/Podio";
import { CalleVideo, CALLE_CUADROS } from "./escenas/Calle";
import { ContadorVideo, CONTADOR_CUADROS } from "./escenas/Contador";
import { AscensorVideo, ASCENSOR_CUADROS } from "./escenas/Ascensor";
import { RadarVideo, duracionRadar, type RadarProps } from "./Radar";
import { RankingVideo, duracionRanking, type RankingProps } from "./Ranking";
import rankEjemplo from "../ofertas/radar6/rank-01-zapas.json";
import { Completo, duracionCompleto, type CompletoProps } from "./Completo";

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
    id="Calle"
    component={CalleVideo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={CALLE_CUADROS}
    defaultProps={{ hook: "If you're buying your first hoodie, watch this first", find_n: 4 }}
  />
  <Composition
    id="Contador"
    component={ContadorVideo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={CONTADOR_CUADROS}
    defaultProps={{ hook: "How much are you overpaying for a tracksuit?", find_n: 5, precio: "8.19", moneda: "US$" }}
  />
  <Composition
    id="Ascensor"
    component={AscensorVideo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={ASCENSOR_CUADROS}
    defaultProps={{ hook: "¿Hasta qué piso subirías por una remera Chrome Hearts?", find_n: 5, precio: "19.16", moneda: "US$" }}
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
    id="Completo"
    component={Completo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={FPS * 20}
    defaultProps={{ intro: { comp: "Podio", props: { hook: "¿Sabías que…?", find_n: 1 } }, find: ejemplo } as unknown as Record<string, unknown>}
    calculateMetadata={({ props }) => ({ durationInFrames: duracionCompleto(props as unknown as CompletoProps, FPS) })}
  />
  <Composition
    id="Radar"
    component={RadarVideo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={FPS * 30}
    defaultProps={{ ...radarEjemplo, voz: "" } as unknown as Record<string, unknown>}
    calculateMetadata={({ props }) => ({ durationInFrames: duracionRadar(props as unknown as RadarProps, FPS) })}
  />
  <Composition
    id="Ranking"
    component={RankingVideo as unknown as React.FC<Record<string, unknown>>}
    width={1080}
    height={1920}
    fps={FPS}
    durationInFrames={FPS * 30}
    defaultProps={{ ...rankEjemplo, voz: "" } as unknown as Record<string, unknown>}
    calculateMetadata={({ props }) => ({ durationInFrames: duracionRanking(props as unknown as RankingProps, FPS) })}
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
