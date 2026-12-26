// The Projects section of chaska.dev as a stack of images: a screen where the
// board loads one chip after another, and below it one row per project. They
// are separate images because each row has its own link in the README.
import { FONT_FACE, HOT, MONO, THEMES, USER, base64, escape } from "./theme.mjs";

const TURN = 4; // seconds each project stays loaded

// Everything below the screen shares its frame, so the images look like one.
const WIDTHS = { wide: 840, small: 420 };
const ROW = { wide: 60, small: 88 };
const END = 14;

function wrap(text, width) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (next.length > width) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

/** `.turn` is visible while its project is loaded. Without animation, only the first one is. */
function styles(t, count) {
  const share = 100 / count;
  const total = TURN * count;
  const at = (seconds) => `${((seconds / total) * 100).toFixed(2)}%`;
  return `<style>${FONT_FACE}
text{font-family:${MONO};fill:${t.ink}}.d{font-family:Doto,${MONO};font-weight:900}.soft{fill:${t.soft}}.ok{fill:${t.ok}}.inv text{fill:${t.bg}}
.turn{opacity:0}.first{opacity:1}
@media(prefers-reduced-motion:no-preference){
.turn{animation:turn ${total}s step-end var(--d) infinite}
.cmd{animation:type ${total}s var(--d) infinite}
.l1,.l2,.l3,.l4,.l5{animation:l1 ${total}s step-end var(--d) infinite}
.l2{animation-name:l2}.l3{animation-name:l3}.l4{animation-name:l4}.l5{animation-name:l5}
.led{animation:led 1s steps(2,jump-none) infinite alternate}}
@keyframes turn{0%{opacity:1}${share}%,to{opacity:0}}
@keyframes type{0%{clip-path:inset(-9px 100% -9px 0);animation-timing-function:steps(16)}${at(0.6)},99%{clip-path:inset(-9px 0 -9px 0)}to{clip-path:inset(-9px 100% -9px 0)}}
${[0.8, 1.05, 1.3, 1.55, 1.8].map((s, i) => `@keyframes l${i + 1}{0%{opacity:0}${at(s)}{opacity:1}${share}%,to{opacity:0}}`).join("")}
@keyframes led{to{opacity:.2}}</style>`;
}

const svg = (w, h, title, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="none" role="img" aria-labelledby="t"><title id="t">${escape(title)}</title>${body}</svg>\n`;
const image = (path, x, y, w, h, extra = "") =>
  `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/webp;base64,${base64(path)}"${extra}/>`;
// The negative delay starts every project inside the same loop, waiting its turn.
const turn = (i, count, body, extra = "") =>
  `<g class="turn${i ? "" : " first"}${extra}" style="--d:${(i - count) * TURN}s">${body}</g>`;

function win(x, y, w, h, title, t, body, active = false) {
  return `<rect x="${x + 5}" y="${y + 5}" width="${w}" height="${h}" fill="#000" opacity=".4"/>
<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${t.bg}" stroke="${t.ink}" stroke-width="2"/>
<rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="28" fill="${active ? t.ink : t.bar}"/>
<text x="${x + 13}" y="${y + 20}" font-size="14" style="fill:${active ? t.bg : "#efe9da"}">${title}</text>
<path d="M${x + w - 40} ${y + 10}h26M${x + w - 40} ${y + 20}h26" stroke="${active ? t.bg : "#efe9da"}" stroke-width="2" opacity=".7"/>${body}`;
}

/**
 * The frame of the list, which runs through every image under the screen. It
 * spills over the edges so no seam shows when the images are scaled.
 */
const frame = (W, y, h, t) =>
  `<rect x="1" y="${y}" width="${W - 7}" height="${h}" fill="${t.bg}"/><path d="M0 ${y}h2v${h}h-2zM${W - 7} ${y}h7v${h}h-7z" fill="${t.ink}"/>`;

function screen(projects, repos, t, size) {
  const small = size === "small";
  const W = WIDTHS[size];
  // Where the board stands, and the screen its cable plugs into.
  const board = small ? { x: 80, y: 4, w: 240 } : { x: 14, y: 24, w: 284 };
  const k = board.w / 452;
  const desk = small ? { x: 1, y: 206, w: W - 8, h: 206 } : { x: 288, y: 1, w: W - 295, h: 230 };
  const H = small ? 426 : 252;
  const listY = H - 12;
  const term = small ? { x: desk.x + 14, y: desk.y + 14, w: desk.w - 32, h: 174 } : { x: desk.x + 30, y: 20, w: desk.w - 64, h: 188 };
  const step = small ? 23 : 24;
  const font = small ? 13 : 15;
  const line = (n) => term.y + (small ? 52 : 54) + n * step;
  const x = term.x + 16;

  const logs = projects.map((p, i) => {
    const stars = repos.find((r) => r.name === p.repo)?.stargazerCount;
    const ok = (n, text) =>
      `<text class="l${n}" x="${x}" y="${line(n)}" font-size="${font}">${text} <tspan class="ok">ok</tspan></text>`;
    return turn(
      i,
      projects.length,
      `<text class="cmd" x="${x}" y="${line(0)}" font-size="${font}">&gt; load ${p.chip}</text>${ok(1, "reading chip")}${ok(2, "opening description")}
<text class="l3 soft" x="${x}" y="${line(3)}" font-size="${font}">stack: ${escape(p.stack.join(", "))}</text>
<text class="l4 soft" x="${x}" y="${line(4)}" font-size="${font}">repo: ${USER}/${p.repo}${stars ? `, ${stars} stars` : ""}</text>
<rect class="l5" x="${x}" y="${line(5) - font + 1}" width="${font * 0.6}" height="${font + 2}" fill="${HOT}"/>`,
    );
  });

  const seat = { x: board.x + 42 * k, y: board.y + 44 * k, w: 214 * k, h: 204 * k };
  const chips = projects.map((p, i) => turn(i, projects.length, image(`assets/board/${p.chip}.webp`, seat.x, seat.y, seat.w, seat.h)));

  return svg(
    W, H, "Projects",
    `${styles(t, projects.length)}<defs><pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r="1" fill="${t.bar}"/></pattern></defs>
<rect x="${desk.x + 5}" y="${desk.y + 5}" width="${desk.w}" height="${desk.h}" fill="${t.ink}"/>
<rect x="${desk.x}" y="${desk.y}" width="${desk.w}" height="${desk.h}" fill="${t.desk}"/><rect x="${desk.x}" y="${desk.y}" width="${desk.w}" height="${desk.h}" fill="url(#dots)" stroke="${t.ink}" stroke-width="2"/>
${win(term.x, term.y, term.w, term.h, "terminal", t, logs.join(""))}
<rect y="${listY - 2}" width="${W - 5}" height="2" fill="${t.ink}"/>${frame(W, listY, 16, t)}
${image("assets/board/board.webp", board.x, board.y, board.w, board.w * (356 / 452))}${chips.join("")}
<rect class="led" x="${desk.x + desk.w - 22}" y="${desk.y + desk.h - 14}" width="10" height="4" fill="${HOT}"/>`,
  );
}

function row(project, i, count, t, size) {
  const small = size === "small";
  const W = WIDTHS[size];
  const H = ROW[size];
  const lines = wrap(project.description, small ? 42 : 82);
  if (lines.length > (small ? 2 : 1)) throw new Error(`${project.name}: the description is too long`);
  const chip = small ? 60 : 52;
  const x = small ? 84 : 92;
  const left = small ? 15 : 24;
  const top = (H - chip) / 2;
  // The row that leads to the site shows the chips of what waits there.
  const chips = project.more
    ? project.more.slice(0, 4).map((p, n) => image(`assets/chips/${p.chip}.webp`, left + (n % 2) * (chip / 2), top + (n >> 1) * (chip / 2), chip / 2, chip / 2)).join("")
    : image(`assets/chips/${project.chip}.webp`, left, top, chip, chip);
  const arrow = small ? 25 : H / 2; // on phones it goes up, beside the name
  const content = (selected) => `
<text class="d" x="${x}" y="${small ? 31 : 27}" font-size="23">${escape(project.name)}</text>
${lines.map((text, n) => `<text class="${selected ? "" : "soft"}" x="${x}" y="${(small ? 52 : 47) + n * 17}" font-size="${small ? 13 : 14}">${escape(text)}</text>`).join("")}
${project.url ? `<path d="M${W - 42} ${arrow + 7}l13 -13M${W - 40} ${arrow - 6}h11v11" fill="none" stroke="${selected ? t.bg : t.soft}" stroke-width="2.5"/>` : ""}`;
  return svg(
    W, H, `${project.name}: ${project.description}`,
    `${styles(t, count)}${frame(W, -4, H + 8, t)}${content(false)}
${project.more ? "" : turn(i, count, `<rect x="10" y="2" width="${W - 25}" height="${H - 4}" rx="2" fill="${t.ink}"/>${content(true)}`, " inv")}
${chips}`,
  );
}

const end = (t, size) => {
  const W = WIDTHS[size];
  return svg(W, END, "", `<path d="M5 ${END - 6}h${W - 5}v6H5z" fill="${t.ink}"/><rect y="${END - 6}" width="${W - 5}" height="2" fill="${t.ink}"/>${frame(W, -4, END - 2, t)}`);
};

/** Every image of the section, by file name. `more` is the row that leads to the site. */
export function terminal(projects, more, repos) {
  const files = {};
  for (const [name, t] of Object.entries(THEMES))
    for (const size of Object.keys(WIDTHS)) {
      files[`screen-${size}-${name}`] = screen(projects, repos, t, size);
      [...projects, more].forEach((p, i) => (files[`row-${p.chip}-${size}-${name}`] = row(p, i, projects.length, t, size)));
      files[`end-${size}-${name}`] = end(t, size);
    }
  return files;
}
