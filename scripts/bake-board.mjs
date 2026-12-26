// Films the 3D board of chaska.dev swapping its chips, for the README terminal.
// Run it after changing which projects have a public repository in projects.json:
//
//   node scripts/bake-board.mjs ../portfolio
//
// It needs the Portfolio repository, with its dependencies installed, and
// Chrome. The engine is the site's own (src/scripts/chips/sim.ts), run on a fake
// clock to take one picture every 1/FPS seconds. Each project gets a film strip,
// assets/board/<chip>.avif, that starts with the previous chip still in place.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL("../", import.meta.url));
const portfolio = resolve(process.argv[2] ?? join(here, "../portfolio"));
const out = join(here, "assets/board");
const req = createRequire(join(portfolio, "package.json"));
const sharp = req("sharp");
const { build } = createRequire(req.resolve("astro/package.json"))("esbuild");
const chrome = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
if (!chrome) throw new Error("Chrome not found. Set CHROME_PATH.");

const FPS = 20;
// In px of the site: the board stands on the list at (0, 356), beside the screen at x = 330.
const VIEW = { x: 0, y: 25, w: 342, h: 341 };
const DPR = 1; // a strip cannot be wider than 16384 px

const html = await (await fetch("https://chaska.dev")).text();
const site = JSON.parse(html.match(/data-chips="([^"]+)"/)[1].replace(/&#34;|&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"));
const data = JSON.parse(readFileSync(join(here, "projects.json"), "utf8"))
  .filter((p) => p.repo)
  .map((p) => site.find((s) => s.slug === p.chip) ?? (() => { throw new Error(`${p.chip} is not on the site`); })());

const page = `
import { createSim } from "./src/scripts/chips/sim.ts";
const data = ${JSON.stringify(data)}, V = ${JSON.stringify(VIEW)}, DPR = ${DPR};
let clock = 1000, next = null;
performance.now = () => clock;
globalThis.requestAnimationFrame = (f) => { next = f; return 1; };
globalThis.cancelAnimationFrame = () => { next = null; };
const W = 700, H = 900, cv = document.createElement("canvas");
const spot = (x, y, w, h) => ({ x: x + w / 2 - W / 2, y: H / 2 - y - h / 2, w, h });
await document.fonts.load('20px "Rodin Pro DB"');
let sim;
sim = await createSim(cv, data, { dpr: DPR, onPower: () => { sim.pulse(); } });
sim.layout({
  W, H, bay: spot(0, 0, 330, 356), list: spot(0, 356, 330, 500),
  port: { x: 330 - W / 2, y: H / 2 - 356 * 0.6, down: false },
  slots: data.map((_, i) => spot(36, 374 + i * 75, 52, 52)),
});
sim.set(data.length - 1);
await sim.warm();
for (let i = 0; i < data.length; i++) {
  sim.select(i);
  for (let n = 0, f = 0; next && f < 400; f++) {
    const run = next; next = null; clock += 1000 / 60; run(clock);
    if (f % ${60 / FPS} && next) continue;
    const c = document.createElement("canvas");
    c.width = Math.round(V.w * DPR); c.height = Math.round(V.h * DPR);
    c.getContext("2d").drawImage(cv, -V.x * DPR, -V.y * DPR);
    await fetch("/save/" + data[i].slug + "/" + n++, { method: "POST", body: c.toDataURL("image/png") });
  }
}
await fetch("/done", { method: "POST" });
`;
const js = (await build({ stdin: { contents: page, resolveDir: portfolio, loader: "ts" }, bundle: true, format: "esm", write: false, target: "es2022" })).outputFiles[0].text;

const films = new Map();
let finish;
const done = new Promise((r) => (finish = r));
const server = createServer(async (q, r) => {
  const url = new URL(q.url, "http://x").pathname;
  if (q.method === "POST") {
    const parts = [];
    for await (const c of q) parts.push(c);
    const [, , slug, n] = url.split("/");
    if (slug) films.set(slug, [...(films.get(slug) ?? []), { n: Number(n), png: Buffer.from(Buffer.concat(parts).toString().split(",")[1], "base64") }]);
    r.end();
    if (url === "/done") finish();
  } else if (url === "/") {
    r.setHeader("content-type", "text/html");
    r.end(`<meta charset="utf-8"><style>@font-face{font-family:"Rodin Pro DB";src:url(/fonts/rodin-pro-db.woff2)}</style><script type="module" src="/bake.js"></script>`);
  } else if (url === "/bake.js") {
    r.setHeader("content-type", "text/javascript");
    r.end(js);
  } else {
    const f = join(portfolio, "public", url);
    if (url.includes("..") || !existsSync(f)) r.statusCode = 404;
    r.end(r.statusCode === 404 ? "" : readFileSync(f));
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const child = execFile(chrome, ["--headless=new", "--enable-unsafe-swiftshader", "--no-first-run", `--user-data-dir=${mkdtempSync(join(tmpdir(), "bake-"))}`, `http://127.0.0.1:${server.address().port}/`], () => {});
const late = new Promise((_, fail) => setTimeout(() => fail(new Error("Chrome did not finish in 80 s")), 80_000).unref());
try {
  await Promise.race([done, late]);
} finally {
  child.kill();
  server.close();
  server.closeAllConnections();
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const w = Math.round(VIEW.w * DPR);
const h = Math.round(VIEW.h * DPR);
const info = { fps: FPS, ...VIEW, frames: {} };
await Promise.all([...films].map(async ([slug, shots]) => {
  shots.sort((a, b) => a.n - b.n);
  const strip = await sharp({ create: { width: w * shots.length, height: h, channels: 4, background: "#0000" }, limitInputPixels: false })
    .composite(shots.map(({ n, png }) => ({ input: png, left: n * w, top: 0 }))).png().toBuffer();
  const film = await sharp(strip, { limitInputPixels: false }).avif({ quality: 50, effort: 4 }).toBuffer();
  writeFileSync(join(out, `${slug}.avif`), film);
  info.frames[slug] = shots.length;
  console.log(slug, shots.length, "frames", `${w * shots.length}x${h}`, `${Math.round(film.length / 1024)} KB`);
}));
writeFileSync(join(out, "film.json"), `${JSON.stringify(info, null, 2)}\n`);
