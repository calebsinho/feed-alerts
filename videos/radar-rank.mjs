// Renderiza los videos de situación del Radar (composición "Ranking").
// Uso: node radar-rank.mjs ofertas/radar1/lista.json [--gl=angle] [--solo=nombre] [--sin-voz]
// Si existe public/voz-<nombre>.wav, ajusta los tiempos de cada parte a la duración real de la voz;
// si no, renderiza con los tiempos estimados y sin voz.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const valor = (n) => {
  const a = args.find((x) => x.startsWith(`${n}=`));
  return a ? a.slice(n.length + 1) : undefined;
};
const lista = args.find((a) => !a.startsWith("--"));
if (!lista) {
  console.error("Uso: node radar-rank.mjs ofertas/radar1/lista.json [--gl=angle] [--solo=nombre] [--sin-voz]");
  process.exit(1);
}
const dir = path.dirname(fileURLToPath(import.meta.url));
const gl = valor("--gl") || (process.platform === "win32" ? "angle" : "swangle");
const solo = valor("--solo");
const sinVoz = args.includes("--sin-voz");
const browserExecutable = process.env.REMOTION_CHROME || null;
const trabajos = JSON.parse(fs.readFileSync(lista, "utf8")).filter((t) => !solo || t.nombre === solo);
fs.mkdirSync(path.join(dir, "salida"), { recursive: true });

// Duración de un WAV leyendo la cabecera (busca los bloques "fmt " y "data").
const duracionWav = (archivo) => {
  const b = fs.readFileSync(archivo);
  let pos = 12, byteRate = 0, datos = 0;
  while (pos + 8 <= b.length) {
    const id = b.toString("ascii", pos, pos + 4);
    let tam = b.readUInt32LE(pos + 4);
    if (id === "fmt ") byteRate = b.readUInt32LE(pos + 16);
    if (id === "data") { datos = Math.min(tam, b.length - pos - 8); break; }
    pos += 8 + tam + (tam % 2);
  }
  return byteRate ? datos / byteRate : 0;
};

console.log(`Armando el proyecto (gl=${gl})...`);
const serveUrl = await bundle({ entryPoint: path.join(dir, "src", "index.ts") });

for (const t of trabajos) {
  console.log(`\n== ${t.nombre} ==`);
  const props = JSON.parse(fs.readFileSync(path.join(dir, t.json), "utf8"));
  const wav = path.join(dir, t.voz);
  if (!sinVoz && fs.existsSync(wav)) {
    const d = duracionWav(wav);
    const est = props.partes[props.partes.length - 1].t1 - props.partes[0].t0;
    const ini = 0.12; // aire al principio de la voz
    const k = Math.max(0.3, (d - ini - 0.05) / est);
    const t0 = props.partes[0].t0;
    props.partes = props.partes.map((p) => ({ ...p, t0: +(ini + (p.t0 - t0) * k).toFixed(3), t1: +(ini + (p.t1 - t0) * k).toFixed(3) }));
    props.partes[0].t0 = 0;
    props.total_s = +(d + 0.2).toFixed(2);
    props.voz = path.basename(t.voz);
    console.log(`  voz: ${d.toFixed(1)} s`);
  } else {
    props.voz = "";
    console.log("  sin voz (tiempos estimados)");
  }
  const composition = await selectComposition({ serveUrl, id: "Ranking", inputProps: props, chromiumOptions: { gl }, browserExecutable });
  const salida = path.join(dir, "salida", `${t.nombre}.mp4`);
  let ultimo = -1;
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: salida,
    inputProps: props,
    crf: 18,
    browserExecutable,
    chromiumOptions: { gl },
    onProgress: ({ progress }) => {
      const p = Math.round(progress * 100);
      if (p % 10 === 0 && p !== ultimo) { ultimo = p; process.stdout.write(`  ${p}%`); }
    },
  });
  process.stdout.write(`\nListo: ${salida}\n`);
}
