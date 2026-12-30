// The last year of GitHub contributions as the city of chaska.dev: one building
// per day. Camera, heights, colors and lights are the ones of the Activity
// section of the site (src/scripts/activity in the Portfolio repository).
import { FONT_FACE, HOT, MONO, THEMES } from "./theme.mjs";

const W = 840;
const H = 298;
const FUTURE = 10; // weeks ahead, fading out
// Turned towards today, which ends up closer, and almost seen from the side.
const YAW = -0.265;
const PITCH = 0.5;
const LOOK_Y = 1.7;
const SIZE = 0.78 / 2; // half the side of a building
const NEAR = Math.sign(-YAW); // which side of a building shows: 1 the next week's, -1 the last one's

const round = (n) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- light

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const rgb = (hex) => [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255));

const LIGHTS = [
  { color: rgb("#fff3dc"), power: 1.61, from: [-3, 4, 5] },
  { color: rgb("#ffe2b8"), power: 0.68, from: [4, 1, -3] },
];
const SKY = rgb("#fff6e6");
const GROUND = rgb("#8a7f70");

/** Color of a face that looks towards `normal`, under the lights of the site. */
function shade(hex, normal) {
  const channels = rgb(hex).map((albedo, c) => {
    let light = 0.93 * (GROUND[c] + (SKY[c] - GROUND[c]) * (0.5 + 0.5 * normal[1]));
    for (const { color, power, from } of LIGHTS) {
      const dot = from.reduce((sum, v, i) => sum + v * normal[i], 0) / Math.hypot(...from);
      light += power * color[c] * Math.max(0, dot);
    }
    return Math.round(255 * Math.min(1, toSrgb((albedo * light) / Math.PI)));
  });
  return `#${channels.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

const FACES = { t: [0, 1, 0], f: [Math.sin(YAW), 0, Math.cos(YAW)], s: [NEAR * Math.cos(YAW), 0, Math.abs(Math.sin(YAW))] };

// ---------------------------------------------------------------- city

export function city({ weeks, totalContributions }, themeName) {
  const t = THEMES[themeName];
  const days = weeks.flatMap((week, w) => week.contributionDays.map((day) => ({ ...day, w })));
  const top = Math.max(1, ...days.map((day) => day.contributionCount));
  const today = days.at(-1);
  const FLAT = 0.08;
  const heightOf = (count) => (count ? 0.6 + 6.4 * Math.sqrt(count / top) : FLAT);

  const r = (weeks.length + FUTURE) / 2;
  const halfY = Math.max(6.4, ((r + 1.8) * H) / W, r * Math.abs(Math.sin(YAW)) * Math.sin(PITCH) + 4.6);
  const scale = H / 2 / halfY;
  const project = (week, up, day) => {
    const x = week - (r - 0.5);
    const z = day - 3;
    const X = x * Math.cos(YAW) + z * Math.sin(YAW);
    const Z = z * Math.cos(YAW) - x * Math.sin(YAW);
    const Y = (up - LOOK_Y) * Math.cos(PITCH) - Z * Math.sin(PITCH);
    return [W / 2 + X * scale, H / 2 + 9 - Y * scale];
  };
  const path = (points) => `M${points.map(([x, y]) => `${round(x)} ${round(y)}`).join("L")}z`;

  const roof = (w, d, up) =>
    path([project(w - SIZE, up, d - SIZE), project(w + SIZE, up, d - SIZE), project(w + SIZE, up, d + SIZE), project(w - SIZE, up, d + SIZE)]);
  const front = (w, d, up) =>
    path([project(w - SIZE, up, d + SIZE), project(w + SIZE, up, d + SIZE), project(w + SIZE, 0, d + SIZE), project(w - SIZE, 0, d + SIZE)]);
  const side = (w, d, up) =>
    path([project(w + NEAR * SIZE, up, d - SIZE), project(w + NEAR * SIZE, up, d + SIZE), project(w + NEAR * SIZE, 0, d + SIZE), project(w + NEAR * SIZE, 0, d - SIZE)]);

  // Far to near. A building rises from the ground as the page opens; where
  // CSS cannot animate paths, it is simply there.
  const buildings = [...days]
    .sort((a, b) => NEAR * (a.w - b.w) || a.weekday - b.weekday)
    .map((day) => {
      const count = day.contributionCount;
      const up = heightOf(count);
      const level = count ? 1 + Math.min(3, Math.floor(4 * Math.sqrt(count / top) * 0.999)) : 0;
      const color = day === today ? "h" : level;
      const face = (name, draw) => {
        const d = draw(day.w, day.weekday, up);
        const from = count ? ` style="--a:path('${draw(day.w, day.weekday, FLAT)}')"` : "";
        return `<path class="${name}${color}" d="${d}"${from}/>`;
      };
      const body = face("s", side) + face("f", front) + face("t", roof);
      return count ? `<g class="up" style="--w:${day.w}">${body}</g>` : body;
    })
    .join("");

  let future = "";
  const ahead = [];
  for (let d = today.weekday + 1; d < 7; d++) ahead.push([today.w, d]);
  for (let w = weeks.length; w < weeks.length + FUTURE; w++) for (let d = 0; d < 7; d++) ahead.push([w, d]);
  ahead.forEach(([w, d], i) => {
    const opacity = (0.88 * (1 - i / ahead.length)) ** 1.3;
    if (opacity > 0.02) future += `<path class="t0" d="${roof(w, d, 0.04)}" opacity="${opacity.toFixed(2)}"/>`;
  });

  // Month names under the first week of each month, skipping those too close.
  let months = "";
  let lastLabel = -9;
  weeks.forEach((week, w) => {
    const first = week.contributionDays.find((day) => day.date.endsWith("-01"));
    if (!first || w - lastLabel < 3 || w > weeks.length - 2) return;
    lastLabel = w;
    const [x, y] = project(w, 0, 7.5);
    const name = new Date(first.date).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
    months += `<text class="m" x="${round(x)}" y="${round(y + 5)}" text-anchor="middle">${name}</text>`;
  });

  // The marker floats above the tallest building of the last two weeks.
  const [tx, ty] = project(today.w, Math.max(...days.slice(-14).map((day) => heightOf(day.contributionCount))) + 0.5, 0);
  const mark = `<path class="now" d="M${round(tx - 7)} ${round(ty - 8)}h14l-7 8z"/><text class="m" x="${round(tx)}" y="${round(ty - 14)}" text-anchor="middle">Today</text>`;

  const total = totalContributions.toLocaleString("en-US");
  const colors = Object.entries(FACES)
    .flatMap(([face, normal]) => [...t.ramp, HOT].map((hex, i) => `.${face}${i === t.ramp.length ? "h" : i}{fill:${shade(hex, normal)}}`))
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">
<title id="t">${total} contributions in the last year, drawn as a city with one building per day.</title>
<style>${FONT_FACE}
.d{font:900 34px Doto,${MONO};fill:${t.ink}}.m{font:12px ${MONO};fill:${t.soft}}.now{fill:${HOT}}${colors}
@media(prefers-reduced-motion:no-preference){.up path{animation:rise .7s cubic-bezier(.2,.7,.2,1) calc(var(--w)*18ms) backwards}.now{animation:now 1.6s steps(2,jump-none) infinite alternate}}
@keyframes rise{from{d:var(--a)}}@keyframes now{to{opacity:.35}}</style>
<rect x="6" y="6" width="${W - 6}" height="${H - 6}" rx="4" fill="${t.ink}"/>
<rect x="1" y="1" width="${W - 6}" height="${H - 6}" rx="4" fill="${t.bg}" stroke="${t.ink}" stroke-width="2"/>
<g shape-rendering="crispEdges">${future}${buildings}</g>
${months}${mark}
<text class="d" x="26" y="48">${total}</text><text class="m" x="${26 + total.length * 20.4 + 12}" y="46">contributions in the last year</text>
</svg>
`;
}
