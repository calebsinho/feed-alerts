// Render de episodios de Juancito en tu PC (GPU). Uso (desde videos/):  node prev/juancito/render_ep.mjs 5 [--w 1080 --h 1920 --fps 30]
// Salida: videos/juancito_epN_1080.mp4 (usa prev/juancito/epN/epN_audio.wav si existe). Requiere Node 18+, Chrome, ffmpeg, playwright-core.
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import os from "node:os";
import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { chromium } from "playwright-core";
const a = process.argv.slice(2); const opt = (n, d) => { const i = a.indexOf(n); return i > -1 ? a[i + 1] : d; };
const eps = a.filter((x, i) => /^\d+$/.test(x) && !(i > 0 && a[i - 1].startsWith("--")));
const W = +opt("--w", 1080), H = +opt("--h", 1920), FPS = +opt("--fps", 30);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".ttf": "font/ttf" };
const server = http.createServer((q, r) => { const p = path.join(root, decodeURIComponent(q.url.split("?")[0])); fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" }); r.end(d); }); }).listen(8765);
if (!eps.length) { console.log("Uso: node prev/juancito/render_ep.mjs 5"); process.exit(1); }
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--ignore-gpu-blocklist", "--enable-gpu-rasterization", "--use-angle=d3d11"] });
for (const n of eps) {
  const page = await browser.newPage({ viewport: { width: W, height: H } }); page.on("pageerror", (e) => console.log("PAGEERROR", e));
  await page.goto(`http://localhost:8765/prev/juancito/ep${n}/montaje/ep${n}.html?w=${W}`);
  await page.waitForFunction("window.DONE===1", null, { timeout: 120000 }); await page.waitForTimeout(1500); // deja cargar la foto del producto
  const dur = await page.evaluate("window.DURATION"); const N = Math.round(dur * FPS);
  const frames = path.join(os.tmpdir(), `juan${n}_frames`); fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true });
  for (let i = 0; i < N; i++) { await page.evaluate((t) => window.setT(t), i / FPS); await page.screenshot({ path: path.join(frames, `f${String(i).padStart(4, "0")}.jpg`), type: "jpeg", quality: 93 }); if (i % 90 === 0) console.log(`ep${n} ${i}/${N}`); }
  await page.close();
  const audio = path.join(root, `prev/juancito/ep${n}/ep${n}_audio.wav`), out = path.join(root, `juancito_ep${n}_${W}.mp4`), hasA = fs.existsSync(audio);
  execFileSync("ffmpeg", ["-y", "-framerate", String(FPS), "-i", path.join(frames, "f%04d.jpg"), ...(hasA ? ["-i", audio] : []), "-vf", "format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "medium", ...(hasA ? ["-af", "loudnorm=I=-15:TP=-1.5:LRA=7", "-ar", "44100", "-c:a", "aac", "-b:a", "192k"] : []), "-movflags", "+faststart", out], { stdio: "inherit" });
  console.log("listo ->", out, hasA ? "(con voz)" : "(SIN voz todavia)");
}
await browser.close(); server.close();
