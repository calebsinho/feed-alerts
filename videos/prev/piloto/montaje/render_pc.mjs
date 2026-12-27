// Render del piloto en la PC con GPU (Windows/Mac/Linux): 1080x1920 a 24 fps, frame por frame (determinista).
// REQUISITOS: Node 18+, Google Chrome instalado, ffmpeg en el PATH (o usar el de Remotion: `npx remotion ffmpeg` en videos/), y
//   cd videos && npm i playwright-core        (solo usa tu Chrome, no baja navegadores)
// CARPETAS NECESARIAS dentro de videos/prev/: piloto/ (todo, con montaje/radar24/*.jpg) y k/ (los packs Kenney: en el servidor es un symlink
//   a /home/claude/kenney; en Windows copia esa carpeta como videos/prev/k con blocky-characters, city-kit-suburban, city-kit-roads, nature-kit).
// FUENTE: instalar "Archivo Black" (Google Fonts) para que los subtitulos se vean igual.
// AUDIO: se mezcla con python (usa numpy/scipy): `python montaje/audio.py [--voz voz.wav]` genera montaje/piloto_audio.wav. Si no lo corres, sale sin audio.
// USO (desde videos/): node prev/piloto/montaje/render_pc.mjs [--w 1080] [--h 1920] [--fps 24] [--out piloto_1080.mp4] [--desde 0] [--hasta 41]
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > -1 ? process.argv[i + 1] : d; };
const W = +arg("--w", 1080), H = +arg("--h", 1920), FPS = +arg("--fps", 24), DESDE = +arg("--desde", 0), HASTA = +arg("--hasta", 41);
const here = path.dirname(fileURLToPath(import.meta.url));            // .../videos/prev/piloto/montaje
const root = path.resolve(here, "../../..");                           // .../videos
const out = arg("--out", path.join(here, `piloto_${W}x${H}.mp4`));
const frames = path.join(os.tmpdir(), "piloto_frames_pc"); fs.mkdirSync(frames, { recursive: true });

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".bin": "application/octet-stream" };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); res.end(d); });
}).listen(8765);

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--use-angle=d3d11"] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on("pageerror", (e) => console.log("PAGEERROR", e));
await page.goto(`http://localhost:8765/prev/piloto/montaje/piloto.html?w=${W}&h=${H}&sr=4096`);
await page.waitForFunction("window.DONE===1", null, { timeout: 600000 });
const N = Math.round(41 * FPS); const t0 = Date.now(); let n = 0;
for (let i = 0; i < N; i++) {
  if (i < DESDE * FPS || i >= HASTA * FPS) continue;
  await page.evaluate((t) => window.setT(t), i / FPS);
  await page.screenshot({ path: path.join(frames, `f${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 93 });
  if (++n % 48 === 0) console.log(`frame ${i}/${N}  ${((Date.now() - t0) / n / 1000).toFixed(2)} s/frame`);
}
await browser.close(); server.close();
// subtitulos (.ass, generado con make_subs.py) + audio (piloto_audio.wav) -> mp4
const ass = path.join(here, "piloto.ass").replace(/\\/g, "/").replace(/^([A-Za-z]):/, "$1\\:");
const fdir = here.replace(/\\/g, "/").replace(/^([A-Za-z]):/, "$1\\:");
const audio = path.join(here, "piloto_audio.wav");
const inputs = ["-framerate", String(FPS), "-i", path.join(frames, "f%04d.jpg")].concat(fs.existsSync(audio) ? ["-i", audio] : []);
execFileSync("ffmpeg", ["-y", ...inputs, "-vf", `ass='${ass}':fontsdir='${fdir}',format=yuv420p`, "-c:v", "libx264", "-crf", "17", "-preset", "medium",
  ...(fs.existsSync(audio) ? ["-c:a", "aac", "-b:a", "192k", "-shortest"] : []), "-movflags", "+faststart", out], { stdio: "inherit" });
console.log("listo ->", out);
