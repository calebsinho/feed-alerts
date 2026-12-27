// Render de capitulos de la serie 1 en tu PC (GPU). Uso (desde videos/):
//   node prev/serie1/tools/render_cap.mjs 2 3 4 5 [--w 1080] [--h 1920] [--fps 24] [--desde 0] [--hasta 42]
// Cada capitulo -> videos/capN_1080.mp4 (con subtitulos .ass y audio capN_audio.wav). Requiere: Node 18+, Chrome, ffmpeg completo, playwright-core.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : d; };
const SER = +opt("--serie", 1);
const caps = argv.filter((a, i) => /^[1-5]$/.test(a) && !(i > 0 && argv[i - 1].startsWith("--")));
const W = +opt("--w", 1080), H = +opt("--h", 1920), FPS = +opt("--fps", 24), DESDE = +opt("--desde", 0), HASTA = +opt("--hasta", 999);
const DUR = { 2: 42, 3: 42, 4: 40, 5: 40 };
const durOf = async (page) => (await page.evaluate("window.DURATION")) || DUR[caps[0]];
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../../..");                      // .../videos
const fonts = path.join(root, "prev/piloto/montaje").replace(/\\/g, "/").replace(/^([A-Za-z]):/, "$1\\:");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".bin": "application/octet-stream" };
const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split("?")[0]));
  fs.readFile(p, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); res.end(d); });
}).listen(8765);
if (!caps.length) { console.log("Uso: node prev/serie1/tools/render_cap.mjs 2 3 4 5"); process.exit(1); }

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--use-angle=d3d11"] });
for (const n of caps) {
  const dir = path.join(root, `prev/serie${SER}/cap${n}`);
  const frames = path.join(os.tmpdir(), `s${SER}cap${n}_frames_pc`); fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true });
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  page.on("pageerror", (e) => console.log("PAGEERROR", e));
  await page.goto(`http://localhost:8765/prev/serie${SER}/cap${n}/montaje/cap${n}.html?w=${W}&h=${H}&sr=4096`);
  await page.waitForFunction("window.DONE===1", null, { timeout: 600000 });
  const dur = await page.evaluate("window.DURATION") || DUR[n]; const N = Math.round(dur * FPS), t0 = Date.now(); let k = 0;
  for (let i = 0; i < N; i++) {
    if (i < DESDE * FPS || i >= HASTA * FPS) continue;
    await page.evaluate((t) => window.setT(t), i / FPS);
    await page.screenshot({ path: path.join(frames, `f${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 93 });
    if (++k % 48 === 0) console.log(`cap${n} frame ${i}/${N}  ${((Date.now() - t0) / k / 1000).toFixed(2)} s/frame`);
  }
  await page.close();
  const ass = path.join(dir, `montaje/cap${n}.ass`).replace(/\\/g, "/").replace(/^([A-Za-z]):/, "$1\\:");
  const audio = path.join(dir, `cap${n}_audio.wav`); const out = path.join(root, SER === 1 ? `cap${n}_${W}.mp4` : `s${SER}_cap${n}_${W}.mp4`);
  const inputs = ["-framerate", String(FPS), "-i", path.join(frames, "f%04d.jpg")].concat(fs.existsSync(audio) ? ["-i", audio] : []);
  execFileSync("ffmpeg", ["-y", ...inputs, "-vf", `ass='${ass}':fontsdir='${fonts}',format=yuv420p`, "-c:v", "libx264", "-crf", "17", "-preset", "medium",
    ...(fs.existsSync(audio) ? ["-c:a", "aac", "-b:a", "192k", "-shortest"] : []), "-movflags", "+faststart", out], { stdio: "inherit" });
  console.log("listo ->", out);
}
await browser.close(); server.close();
