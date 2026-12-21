// Renderiza una tanda de videos completos: intro 3D + parte "Find" unidas con un destello
// blanco (sin corte en negro) y la voz del narrador encima.
// Uso: node tanda.mjs ofertas/tanda1/tanda.json [--gl=angle] [--solo=nombre]
// En Windows usa la placa (angle) por defecto; en un servidor sin placa, swangle.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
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
  console.error("Uso: node tanda.mjs ofertas/tanda1/tanda.json [--gl=angle] [--solo=nombre]");
  process.exit(1);
}
const dir = path.dirname(fileURLToPath(import.meta.url));
const gl = valor("--gl") || (process.platform === "win32" ? "angle" : "swangle");
const solo = valor("--solo");
const browserExecutable = process.env.REMOTION_CHROME || null;
const trabajos = JSON.parse(fs.readFileSync(lista, "utf8")).filter((t) => !solo || t.nombre === solo);
const tmp = path.join(dir, "salida", "partes");
fs.mkdirSync(tmp, { recursive: true });

// ffmpeg que trae Remotion (funciona igual en Windows y Linux)
const npx = process.platform === "win32" ? "npx.cmd" : "npx";
const ffmpeg = (a) => execFileSync(npx, ["remotion", "ffmpeg", "-y", "-loglevel", "error", ...a], { cwd: dir, stdio: "inherit", shell: process.platform === "win32" });

console.log(`Armando el proyecto (gl=${gl})...`);
const serveUrl = await bundle({ entryPoint: path.join(dir, "src", "index.ts") });

const render = async (id, props, salida) => {
  const composition = await selectComposition({ serveUrl, id, inputProps: props, chromiumOptions: { gl }, browserExecutable });
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: salida,
    inputProps: props,
    crf: 16,
    browserExecutable,
    chromiumOptions: { gl },
    onProgress: ({ progress }) => process.stdout.write(`\r  ${id}: ${Math.round(progress * 100)}%   `),
  });
  process.stdout.write("\n");
  return composition.durationInFrames / composition.fps;
};

for (const t of trabajos) {
  console.log(`\n== ${t.nombre} ==`);
  const intro = path.join(tmp, `${t.nombre}-intro.mp4`);
  const find = path.join(tmp, `${t.nombre}-find.mp4`);
  const ti = await render(t.intro.comp, t.intro.props, intro);
  const props = JSON.parse(fs.readFileSync(path.join(dir, t.find), "utf8"));
  await render("Find", props, find);
  const c = t.cruce ?? 0.3;
  const salida = path.join(dir, "salida", `${t.nombre}.mp4`);
  ffmpeg([
    "-i", intro, "-i", find, "-i", path.join(dir, t.voz),
    "-filter_complex",
    `[0:v][1:v]xfade=transition=fadewhite:duration=${c}:offset=${(ti - c).toFixed(3)},format=yuv420p[v];` +
      `[0:a][1:a]acrossfade=d=${c}[s];[s]volume=0.55[s2];[2:a]aresample=48000,volume=1.0[vz];` +
      `[s2][vz]amix=inputs=2:duration=first:normalize=0[a]`,
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-c:a", "aac", "-b:a", "192k",
    "-movflags", "+faststart", salida,
  ]);
  console.log(`Listo: ${salida}`);
}
