// Uso: node render.mjs ofertas/mi-oferta.json [salida.mp4] [--blur] [--voz voz.mp3]
// 1) recorta el fondo de la foto (recortar.py)  2) renderiza 1080x1920 a 24 fps.
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const valor = (n) => {
  const igual = args.find((a) => a.startsWith(`${n}=`));
  if (igual) return igual.slice(n.length + 1);
  return args.includes(n) ? args[args.indexOf(n) + 1] : undefined;
};
const sueltos = args.filter((a, i) => !a.startsWith("--") && !["--voz", "--gl"].includes(args[i - 1] || ""));
const [jsonPath, salidaArg] = sueltos;
if (!jsonPath) {
  console.error("Uso: node render.mjs ofertas/mi-oferta.json [salida.mp4] [--blur] [--voz voz.mp3]");
  process.exit(1);
}
const dir = path.dirname(fileURLToPath(import.meta.url));
const props = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const nombre = `${props.formato || "find"}-${props.find_n}-${props.idioma || "es"}`;
const salida = salidaArg || path.join(dir, "salida", `${nombre}.mp4`);
fs.mkdirSync(path.dirname(salida), { recursive: true });

// Foto: si es una ruta o un link, la recorto y la dejo en public/
const recortar = (obj, sufijo) => {
  if (!obj || !obj.foto || obj.fotoArchivo) return;
  const png = `producto-${props.find_n}${sufijo}.png`;
  const py = process.platform === "win32" ? "python" : "python3";
  const extra = obj.referer ? ["--referer", obj.referer] : [];
  execFileSync(py, [path.join(dir, "recortar.py"), obj.foto, path.join(dir, "public", png), ...extra], {
    stdio: "inherit",
  });
  obj.fotoArchivo = png;
};
recortar(props, "");
recortar(props.a, "a");
recortar(props.b, "b");
const compId = props.formato === "comparacion" ? "Comparacion" : props.formato === "bloques" ? "Bloques" : props.formato === "podio" ? "Podio" : props.formato === "calle" ? "Calle" : props.formato === "contador" ? "Contador" : props.formato === "ascensor" ? "Ascensor" : "Find";
// Las escenas 3D (three.js) usan la placa de video: "angle" en Windows; en un servidor sin placa, "swangle".
// Chrome propio (opcional): REMOTION_CHROME=/ruta/a/chrome. Si no está, Remotion baja el suyo.
const browserExecutable = process.env.REMOTION_CHROME || null;
const gl = valor("--gl") || (process.platform === "win32" ? "angle" : "swangle");
const voz = valor("--voz") || props.voz;
if (voz && fs.existsSync(voz)) {
  const dest = `voz-${props.find_n}-${props.idioma}${path.extname(voz)}`;
  fs.copyFileSync(voz, path.join(dir, "public", dest));
  props.voz = dest;
} else if (voz) {
  console.warn(`No encontré el audio de voz: ${voz} (sigo sin voz)`);
  delete props.voz;
}
props.motionBlur = flag("--blur") || props.motionBlur === true;

console.log("Armando el proyecto...");
const serveUrl = await bundle({ entryPoint: path.join(dir, "src", "index.ts") });
const composition = await selectComposition({ serveUrl, id: compId, inputProps: props, chromiumOptions: { gl }, browserExecutable });
console.log(`Renderizando ${composition.durationInFrames} cuadros...`);
await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  outputLocation: salida,
  inputProps: props,
  crf: 18,
  browserExecutable,
  chromiumOptions: { gl },
  onProgress: ({ progress }) => process.stdout.write(`\r${Math.round(progress * 100)}%   `),
});
console.log(`\nListo: ${salida}`);
