// Renderiza una tanda de videos completos (composición "Completo"): intro 3D + parte "Find"
// unidas con un destello blanco (sin corte en negro) y la voz del narrador encima.
// Uso: node tanda.mjs ofertas/tanda1/tanda.json [--gl=angle] [--solo=nombre]
// En Windows usa la placa (angle) por defecto; en un servidor sin placa, swangle.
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
  console.error("Uso: node tanda.mjs ofertas/tanda1/tanda.json [--gl=angle] [--solo=nombre]");
  process.exit(1);
}
const dir = path.dirname(fileURLToPath(import.meta.url));
const gl = valor("--gl") || (process.platform === "win32" ? "angle" : "swangle");
const solo = valor("--solo");
const browserExecutable = process.env.REMOTION_CHROME || null;
const trabajos = JSON.parse(fs.readFileSync(lista, "utf8")).filter((t) => !solo || t.nombre === solo);
fs.mkdirSync(path.join(dir, "salida"), { recursive: true });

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
  const find = JSON.parse(fs.readFileSync(path.join(dir, t.find), "utf8"));
  const props = { intro: t.intro, find, voz: t.voz.replace(/^public\//, ""), cruce: t.cruce ?? 0.3 };
  const salida = path.join(dir, "salida", `${t.nombre}.mp4`);
  await render("Completo", props, salida);
  console.log(`Listo: ${salida}`);
}
