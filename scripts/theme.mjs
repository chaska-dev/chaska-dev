import { readFileSync } from "node:fs";

export const USER = "chaska-dev";
export const root = new URL("../", import.meta.url);
export const base64 = (path) => readFileSync(new URL(path, root)).toString("base64");

export const HOT = "#f0853a";
export const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";
export const FONT_FACE = `@font-face{font-family:Doto;font-weight:900;src:url(data:font/woff2;base64,${base64("assets/fonts/doto.woff2")}) format("woff2")}`;

// The palette of chaska.dev. `ramp` goes from an empty day to the busiest one.
export const THEMES = {
  dark: { bg: "#2a2620", desk: "#3a3530", bar: "#5a524a", ink: "#e8e2d4", soft: "#c8c2b4", ok: HOT, ramp: ["#5c524a", "#857a6c", "#aca28e", "#d6cfbb", "#fff8e6"] },
  light: { bg: "#d9d5c4", desk: "#b8b29d", bar: "#594e4a", ink: "#4b413d", soft: "#594e4a", ok: "#a8480c", ramp: ["#b9b39f", "#9a917f", "#7a6e64", "#54483f", "#332b26"] },
};

export const escape = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
