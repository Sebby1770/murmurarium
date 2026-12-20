// Small line icons and a five-digit, seven-segment frequency display.
const paths = {
  camera: "M3 7h4l2-3h6l2 3h4v13H3ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  prev: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  plus: "M5 12h14M12 5v14",
  minus: "M5 12h14",
  compass: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-5-4-2 6-6 2 2-6z",
  compare: "M10 5H3v14h7m4-14h7v14h-7M12 2v20",
  phones: "M3 13v-1a9 9 0 1 1 18 0v1M3 13h4v8H5a2 2 0 0 1-2-2zM21 13h-4v8h2a2 2 0 0 0 2-2z",
  cross: "M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM12 2v5m0 10v5M2 12h5m10 0h5",
  auto: "M4 7a9 7 0 1 1-1 9M4 3v5h5",
  picture: "M3 4h18v16H3ZM3 16l5-5 4 4 3-3 6 6M14 8a1 1 0 1 1 2 0 1 1 0 1 1-2 0",
  type: "M5 7V4h14v3M12 4v16m-4 0h8",
  paint: "M4 16L17 3l4 4L8 20l-5 1ZM14 6l4 4M4 16l4 4",
  erase: "M3 15l11-11 7 7-9 9H8ZM8 10l8 6M11 20h10",
  mic: "M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6",
  mail: "M3 5h18v14H3ZM3 6l9 7 9-7",
  upload: "M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5",
  back: "M20 12H4m7-7-7 7 7 7",
  forward: "M4 12h16m-7-7 7 7-7 7",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20ZM9 9a3 3 0 1 1 5 2.2Q12 12.5 12 14M12 17h.01",
  reset: "M3 5v5h5M4 9a8 8 0 1 1 0 6",
  check: "M4 13l5 5L20 6",
  moon: "M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11ZM16 2v6m-3-3h6m1 4v3m-1.5-1.5h3",
  bookmark: "M6 21V4Q6 3 7 3H17Q18 3 18 4V21L12 17Z",
  layers: "M2 7 12 2 22 7 12 12ZM2 12l10 5 10-5M2 17l10 5 10-5",
  keys: "M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8",
  export: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  sound: "M3 9h4l6-5v16l-6-5H3ZM16 9q3 3 0 6m3-9q6 6 0 12",
  wave: "M2 12h4l3-9 5 18 3-9h5",
  radar: "M21 12a9 9 0 1 1-6-8.5M17 12a5 5 0 1 1-5-5M12 12l9-9",
  orbit: "M4 20C-3 13 13-3 20 4S11 27 4 20ZM4 4C11-3 27 13 20 20S-3 11 4 4Z",
  pause: "M8 5v14M16 5v14", play: "M6 4v16l13-8Z",
  expand: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  terminal: "M4 5l7 7-7 7m9-1h7",
  copy: "M9 9h11v12H9ZM15 6V3H4v12h2",
  sliders: "M3 7h4m4 0h10M7 5h4v4H7ZM3 17h10m4 0h4m-8-2h4v4h-4Z",
  share: "M10 14l4-4M8 10l-3 3a4 4 0 0 0 6 6l3-3m-4-8 3-3a4 4 0 0 1 6 6l-3 3",
  shuffle: "M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3",
  repeat: "M4 11V6h16l-3-3m3 3-3 3m3 4v5H4l3 3m-3-3 3-3",
  mix: "M9 6a6 6 0 1 0 0 12A6 6 0 1 0 9 6m6 0a6 6 0 1 0 0 12A6 6 0 1 0 15 6",
  card: "M3 5h18v14H3Zm4 5h4m-4 4h8",
  radio: "M12 10a2 2 0 1 0 0 4 2 2 0 1 0 0-4ZM7 7q-5 5 0 10m10-10q5 5 0 10M4 4q-8 8 0 16M20 4q8 8 0 16",
  sun: "M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  tape: "M2 5h20v14H2Zm6 4a2 2 0 1 0 0 4 2 2 0 1 0 0-4Zm8 0a2 2 0 1 0 0 4 2 2 0 1 0 0-4ZM8 13h8m-9 6 1-3h8l1 3",
  record: "M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14Z",
  trash: "M4 7h16M9 4h6M6 7l1 14h10l1-14M10 11v6m4-6v6",
  close: "M6 6l12 12M6 18 18 6",
};

export function icon(element, name) {
  element.querySelector("svg")?.remove();
  element.insertAdjacentHTML("afterbegin", `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`);
}

const segments = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgecd", "abc", "abcdefg", "abcdfg"];
const shape = "M3 0 6 -3H26L29 0 26 3H6Z";
const transforms = ["translate(0 3)", "translate(29 3)rotate(90)scale(.84 1)", "translate(29 30)rotate(90)scale(.84 1)", "translate(0 57)", "translate(3 30)rotate(90)scale(.84 1)", "translate(3 3)rotate(90)scale(.84 1)", "translate(0 30)"];

export function displayFrequency(value) {
  const text = value.toFixed(3).padStart(6, "0");
  const el = document.getElementById("digits");
  if (el.dataset.text === text) return;
  el.dataset.text = text;
  document.getElementById("frequency-label").textContent = text;
  let x = 0;
  const svg = [...text].map((digit) => {
    if (digit === ".") {
      x += 14;
      return `<circle cx="${x - 12}" cy="56" r="3.8"/>`;
    }
    const group = transforms.map((transform, index) => {
      const on = segments[digit].includes("abcdefg"[index]);
      return `<path opacity="${on ? 1 : 0.075}" transform="${transform}" d="${shape}"/>`;
    }).join("");
    x += 42;
    return `<g transform="translate(${x - 42} 0)">${group}</g>`;
  }).join("");
  el.innerHTML = `<g transform="translate(7 0)skewX(-6)">${svg}</g>`;
}
