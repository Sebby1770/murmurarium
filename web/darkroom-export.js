import { asset } from "./assets.js";
import { expose } from "./darkroom-codec.js";

async function get(filename) {
  const response = await fetch(asset(filename), {mode:"same-origin"});
  if (!response.ok) throw new Error("Missing player asset.");
  return response.text();
}

// Only pass a freshly rendered recording to the player. No imported file names,
// ancillary chunks or station URLs leave the studio.
export async function offlinePlayer(layers) {
  const [template, codec, palette] = await Promise.all([
    get("print-template.txt"), get("darkroom-codec.js"), get("darkroom-palette.js"),
  ]);
  if (!template.includes("/* SCANNER */") || !codec.includes("export function develop(") ||
      !palette.includes("export function display(")) throw new Error("Invalid player assets.");
  const bytes = new Uint8Array(expose(...layers));
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  const html = template.replace("/* SCANNER */", () => codec + "\n" + palette)
    .replace("WAV_DATA", () => btoa(binary));
  return new Blob([html], {type:"text/html;charset=utf-8"});
}
