"use strict";
const svg: Record<string, string> = {
  sim: "M3 21h18M5 17V9h3v8zM11 17V3h3v14zM17 17v-5h3v5z",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  download: "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  upload: "M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5",
  trend: "M5 15 15 5M6 5h9v9",
  layers: "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
  sparkles:
    "M11 3c-1 6-2 8-8 9 6 1 7 3 8 9 1-6 2-8 8-9-6-1-7-3-8-9zM19 2v5m-2.5-2.5h5M19 17v4m-2-2h4",
  chat: "M21 11.5a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.4-5A9 9 0 1 1 21 11.5ZM8 11.5h.2m3.7 0h.2m3.7 0h.2",
  plan: "M5 21V3m0 2c5-5 9 5 15 0v10c-6 5-10-5-15 0",
  checkpoints: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M9 15l2 2 4-4",
  globe:
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  edit: "M15 5l4 4M4 20l5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L5 15Z",
  save: "M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z",
  copy: "M9 9h12v12H9zM5 15H3V3h12v2",
  balance:
    "M3 8V6q0-2 2-2h12v4M3 7q0 1 2 1h15v12H5q-2 0-2-2zM21 12h-5q-2 0-2 2t2 2h5z",
  income: "M3 6h18v12H3zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 12h.1M18 12h.1",
  spending: "M3 6h18v13H3zM3 10h18M7 15h4",
  hours: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
  short: "M12 3 2 20h20ZM12 9v4m0 3v.2",
  close: "M5 5l14 14M5 19L19 5",
  plus: "M5 12h14M12 5v14",
  sliders:
    "M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  chart: "M3 19h18M4 15l5-6 4 4 7-9",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7v.2",
  check: "M4 12l5 5L20 6",
  folder: "M3 6V4h7l2 3h9v13H3zM3 10h18",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3",
  clock: "M3 4v5h5M3 9a9 9 0 1 1 0 6M12 7v5l4 2",
};
export function ic(k: string) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" class="ico"><path d="' +
    svg[k] +
    '"/></svg>'
  );
}
export function btn(id: string, label: string, kind = "", icon = "") {
  const selected =
    kind === "on"
      ? ' aria-pressed="true"'
      : kind === "active"
        ? ' aria-current="page"'
        : "";
  return (
    '<button type="button" data-act="' +
    id +
    '" class="' +
    kind +
    '"' +
    selected +
    ">" +
    (icon ? ic(icon) : "") +
    label +
    "</button>"
  );
}
// Compact, hand-drawn illustrations that share their palette with the chart.
export function vignette(i: number) {
  const art = [
    '<path class="shadow" d="m17 66 44 13 48-17-43-11z"/><path class="shade" d="M29 26 76 14l14 5v43L42 75l-13-5Z"/><path class="solid" d="M29 27 42 32v43l-13-5z"/><path class="tint" d="M42 32 90 19v43L42 75Z"/><path d="M46 23v-5q0-3 3-4l12-3q4-1 4 2v5M51 23v-5l10-3v4"/><path class="paper" d="M42 32 90 19v21l-48 13z"/><path d="m29 47 13 6M34 30v41M87 45v14L46 70"/><path class="solid" d="m61 44 8-2v9l-8 2z"/><path stroke="#fff" d="M64 48l2-.5"/><path class="paper" d="m80 61 12-3v10l-12 3zM80 57l12-3v4l-12 3z"/><path class="shade" d="M92 54q12 0 12 4v7q-2 3-12 3zm0 4q9 0 12-2M92 63q9 0 12-2"/><ellipse class="paper" cx="92" cy="54" rx="12" ry="4"/>',
    '<path class="shadow" d="m14 61 46 16 51-16-41-13z"/><path class="shade" d="m23 54 47-12 31 11-48 15-30-9z"/><path class="paper" d="M53 64 101 50v9L53 73z"/><path class="solid" d="m23 54 30 10v9L23 63z"/><path class="tint" d="m23 54 47-14 31 10-48 14z"/><path class="paper" d="m31 43 40-10 24 11v6L55 61l-24-9Z"/><path class="shade" d="m31 43 24 8v10l-24-9Z"/><path class="tint" d="m39 27 43-2v16q-16 11-42 3z"/><path class="solid" d="m39 27 17 8v13q-10 0-17-4z"/><path class="paper" d="m17 24 44-15 43 14-43 16Z"/><path class="shade" d="M17 24v4l44 15 43-16v-4L61 39z"/><path d="m61 24 27 6v13m0 0-3 10h6zM57 55l34-10M57 67l40-12"/><ellipse class="solid" cx="61" cy="23" rx="4" ry="2"/><circle class="solid" cx="88" cy="42" r="2.5"/>',
    '<path class="shadow" d="m9 61 52 16 52-18-44-9z"/><path class="solid" d="m30 24 52-14 4 2 5 37-52 14-4-2Z"/><path class="paper" d="m34 26 52-14 5 37-52 14z"/><path class="tint" d="m38 29 45-12 4 29-45 12z"/><path class="paper" d="m39 63 52-14-18 13-51 14z"/><path class="shade" d="M22 72 73 58l18-9v4L73 65 22 79Z"/><path class="paper" d="m15 60 51-14 25 3-52 14-17 11-7-2Z" transform="translate(0 0)" opacity="0"/><path class="paper" d="m39 61 52-14-22 16-52 14z"/><path class="solid" d="m17 74 52-14 22-13v4L69 65 17 79Z"/><path class="paper" d="m39 61 52-14-22 13-52 14z"/><path d="m44 62 36-10m-41 13 34-10m-30 13 10-3M54 34l-6 7 8 3m16-15 8 3-6 7M64 29l-3 16"/><path class="tint" d="M91 42h17l-2 17q-6 4-13 0z"/><path class="paper" d="m90 40 19-1v5l-19 1z"/><ellipse class="paper" cx="99.5" cy="40" rx="9.5" ry="3"/><path class="solid" d="m92 49 15-1-.5 6-14 1z"/>',
  ];
  return (
    '<svg class="artwork" aria-hidden="true" viewBox="0 0 122 86" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.45">' +
    art[i] +
    "</svg>"
  );
}
