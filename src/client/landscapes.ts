// Original landscape illustrations. The left side of the sky is reserved for
// the live, translated path title. All geometry is decorative.
const repeat = (count: number, draw: (index: number) => string) =>
  Array.from({ length: count }, (_, index) => draw(index)).join("");

function trees(points: number[][], fill: string) {
  return points
    .map(
      ([
        x,
        y,
        h,
      ]) => `<path transform="translate(${x} ${y}) scale(${h / 40})" fill="${fill}"
    d="M-1 0v-5h-9l6-10h-4l6-10h-3l5-15 6 15H3l5 10H5l6 10H1v5z"/>`,
    )
    .join("");
}

function sky(i: number, sunX: number, sunY: number) {
  const [start, end, sun, birds] = [
    ["#d7e8f3", "#ffe6cf", "#fffce2", "#567e99"],
    ["#ffe6ce", "#fff1d8", "#fffbee", "#bf7064"],
    ["#ccf2ed", "#fff5d2", "#fffefa", "#2a8d8d"],
  ][i];
  return `<defs>
  <linearGradient id="sky${i}" x1="0" y1="0" x2=".3" y2="1">
    <stop stop-color="${start}"/><stop offset="1" stop-color="${end}"/>
  </linearGradient>
  <linearGradient id="haze${i}">
    <stop stop-color="${start}" stop-opacity=".62"/><stop offset=".63" stop-color="${start}" stop-opacity="0"/>
  </linearGradient>
  </defs>
  <path fill="url(#sky${i})" d="M0 0h420v140H0z"/>
  <circle fill="${sun}" cx="${sunX}" cy="${sunY}" r="26"/>
  <g fill="white" opacity=".8">
    <path d="M174 59q4-4 18-4 8-15 23-4 12-5 20 5l26 3z"/>
    <path d="M320 28q8-3 23-3 5-6 11-4 9-11 22 1 7-3 16 4l25 2zM130 84q8-4 16-3 15-12 27 0 9-2 18 3z"/>
    <path d="M216 37h19l-16 1zM320 39h40l-35 2zM326 49h22l-12 1z"/>
  </g>
  <g fill="none" stroke="${birds}" stroke-width="1.4" stroke-linecap="round">
    <path d="M199 29q4-1 7 3 2-5 7-5m4-8q3 0 5 2 2-3 5-3m8 15q3 0 5 2 2-3 5-3"/>
  </g>`;
}

function city() {
  const block = (
    x: number,
    y: number,
    w: number,
    light: string,
    shade: string,
  ) =>
    `<g transform="translate(${x} ${y})">
    <path fill="${light}" d="M0 4 ${w * 0.67} 0 ${w} 4v94H0z"/>
    <path fill="${shade}" d="M${w * 0.67} 0 ${w} 4v94h-${w * 0.33}z"/>
    ${repeat(Math.floor((107 - y) / 6), (j) => `<path stroke="${shade}" opacity=".65" stroke-width="2.5" stroke-dasharray="2.2 2" d="M2 ${8 + j * 6}h${w * 0.6 - 1}"/><path stroke="#ffe7d8" opacity=".65" d="M${w * 0.72} ${8 + j * 6}h${w * 0.21}"/>`)}
    </g>`;
  return (
    sky(0, 266, 59) +
    `
  <path fill="#cfe0eb" d="M0 97q60-20 117 1l51-11 24 4 43-17 42 15 58-22 80 11v62H0z"/>
  <path fill="#b4cfe0" d="M0 106q110-21 154 0l36-15 25 1 55-11 46 14 80-35 30 16v65H0z"/>
  <path fill="#aac9dc" d="M146 115V90h9v-5h12v11h10V79h6v-6h8v22h9V69h8v14h16V68h11v7h5V64h12v23h17V57h9v12h8V45h12v22h53V40h15v22h16V50h20v76z"/>
  <path stroke="#6b9dbc" stroke-width="2" d="M314 39V14m-5 23V26h10v12"/>
  ${block(218, 79, 15, "#a7c7db", "#77a3bd")}
  ${block(235, 66, 22, "#a1c3d8", "#709ebc")}
  ${block(253, 78, 15, "#bcd4e3", "#80aac5")}
  ${block(270, 48, 20, "#99bed5", "#689bbd")}
  ${block(298, 34, 28, "#8bb5cf", "#5a8cad")}
  ${block(285, 61, 22, "#afccdf", "#7babc9")}
  ${block(333, 55, 22, "#97bcd5", "#5d95b8")}
  ${block(353, 65, 24, "#88b3ce", "#588caf")}
  ${block(374, 36, 20, "#8bb5d0", "#6794b1")}
  ${block(319, 78, 20, "#b4cee0", "#77a4c0")}
  <path fill="#73a2bf" d="M185 111V93h22V81h19v14h25v-6h50v10h21V87h29V77h30v8h24v40z"/>
  <path fill="#ccdfea" d="M0 107h400v33H0z"/>
  <path fill="#f6dfe8" d="m200 108 62 1-45 2 15 2-59 1 11-2-20-1zm14 9 38 1-56 2 8 3h-65l45-3-7-2z"/>
  <g stroke="#5583a2" fill="none">
    <path stroke-width="1.6" d="M63 108Q140 107 174 77Q219 121 289 64Q352 104 415 83"/>
    <path stroke-width="1" opacity=".9" d="${repeat(18, (j) => `M${174 + 6 * j} ${77 + 4.58 * j - 0.274 * j * j}V${107 - j * 0.36}`)}"/>
    <path stroke-width="1" d="M148 93v14m9-18v18m9-24v24M298 69v32m8-27v26m8-22v22m8-18v17m8-14v14m8-12v12m8-10v10"/>
    <path stroke-width="4" d="M174 75v39M289 61v48M81 111l336-19"/>
  </g>
  <path fill="#78a8c8" d="M0 99q16-12 30-2 16-6 29 7 43 0 91 36H0z"/>
  ${trees(
    [
      [18, 119, 38],
      [50, 121, 30],
      [61, 123, 23],
      [353, 126, 49],
      [376, 126, 64],
      [393, 126, 46],
    ],
    "#5183a1",
  )}
  <path fill="#436d89" d="M0 104q13-8 26 6 18-2 26 8 42-5 79 22H0zm232 36q51-19 86-17 18-22 39-16 23-16 57-9v42z"/>
  ${trees(
    [
      [12, 138, 50],
      [34, 137, 35],
      [313, 136, 28],
      [345, 137, 47],
      [368, 137, 36],
      [395, 137, 72],
    ],
    "#335c76",
  )}
  <path fill="#355b74" d="M0 122q45-4 86 18H0zm273 18q82-28 148-29v29z"/>`
  );
}
function campus() {
  const tree = (x: number, y: number, h: number, fill: string) =>
    `<g transform="translate(${x} ${y}) scale(${h / 62})">
    <path fill="${fill}" d="M-6-12c-9 1-18-12-10-22-3-9 3-15 6-16 2-17 21-14 22 1 7 2 8 13 5 17 7 8 1 23-12 21z"/>
    <path stroke="#93433d" stroke-width="2" fill="none" d="M0 0v-44m0 22-10-11M0-29l9-9"/>
    </g>`;
  return (
    sky(1, 254, 55) +
    `
    <path fill="#f9c598" d="M0 96q68-23 123 2 12-9 41-6 54-29 79-18l68-15 58 8 40-16v87H0z"/>
    <path fill="#eea477" d="M0 110q73-25 115 0 55-23 93-16 42-20 95-6 76-30 112-7v59H0z"/>
    ${tree(192, 113, 46, "#e59862")}${tree(217, 119, 42, "#ef9850")}
    ${tree(362, 110, 58, "#e9925c")}${tree(384, 115, 70, "#d77f56")}
    <g transform="translate(296 0)">
    <path fill="#ffe2ac" d="M-75 76H74v37H-75z"/>
    <path fill="#ba5346" d="M-80 77l13-11H64l15 11z"/>
    <path fill="#914547" d="M-78 77H77v3H-78z"/>
    ${repeat(10, (i) => `<path fill="#a45445" d="M${-70 + 15 * i} 97V86q4-6 8 0v11zm0 14v-8h8v8z"/>`)}
    <path fill="#fdc37c" d="M-24 70V47h48v23z"/>
    <path fill="#b85a45" d="M-20 49q0-16 18-23v-6h4v6q18 7 18 23z"/>
    <path fill="#de7352" d="M-16 48q2-18 15-21-5 6-5 21z"/>
    <path fill="#894342" d="M-24 47h48v4h-48zM-3 24v-4h6v4zm2-4V11h2v9z"/>
    ${repeat(5, (i) => `<path fill="#9f524b" d="M${-20 + 9 * i} 65V55q2.5-6 5 0v10z"/>`)}
    <path fill="#b85a45" d="M-38 77h76v39h-76z"/>
    <path fill="#ffdfab" d="m-46 76 46-18 46 18v4h-92z"/>
    <path fill="#b4523f" d="m-46 76 46-18 46 18v-4L0 54l-46 18zm13-2L0 62l33 12z"/>
    <circle fill="#ffe5b7" cy="69" r="4"/>
    <path fill="#90413e" d="M-8 114V94a8 8 0 0 1 16 0v20z"/>
    ${repeat(6, (i) => `<path transform="translate(${[-36, -24, -13, 13, 24, 36][i]} 80)" fill="#ffe6b7" d="M-5 0H5v3H3v25h2v4H-5v-4h2V3h-2z"/>`)}
    <path fill="#f8b779" stroke="#a65242" stroke-width="1.5" d="M-43 112h86v4h-86zM-47 116h94v4h-94z"/>
    </g>
    <path fill="#d67a52" d="M0 115q118-26 238 1l55 4 110-9v29H0z"/>
    <path fill="#ffdfa9" d="M296 120h20q-15 5-62 9t-43 11h-59q22-10 92-14t52-6"/>
    ${tree(230, 123, 50, "#db7140")}${tree(206, 129, 72, "#f7883b")}
    ${tree(382, 127, 84, "#e67637")}${tree(356, 125, 42, "#d2623f")}
    ${tree(13, 126, 56, "#f39a4b")}${tree(46, 131, 43, "#ea8341")}
    <path fill="#b5513e" d="M0 101q26-2 40 14 31-6 44 7 31-9 65 2 22-17 49-5 9-11 25-4l36 8-108 17H0zm268 39q33-17 49-16 7-14 23-7 16-17 31-9 16-15 38-4v36z"/>
    <path fill="#913e3c" d="M0 115q27-4 55 11 27-4 37 6 60-12 75 0l-31 8H0zm310 25q13-13 36-13 6-12 28-8 19-11 38-9v30z"/>`
  );
}

function coast() {
  const palm = (
    x: number,
    y: number,
    s: number,
  ) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#145d62">
    <path d="M-3 0Q10-37-5-76h2Q14-43 3 0z"/>
    <path d="M-4-74q-29-9-40 16 13-8 23-8l4-4-1 3 14-5q-21 8-17 33l9-15 1-7 1 4 7-15q6 6 10 19l1-5 2 7 3 6q3-21-13-29 11-3 25 5l-3-5 7 6 8 4Q22-86-3-76q14-16 27-14-21-9-29 13-12-27-35-16 20 1 33 17-21-14-34-2 20-3 37 4z"/>
    </g>`;
  return (
    sky(2, 269, 50) +
    `
    <path fill="#99d9ce" d="M0 97q64-22 107-3l55-13 36 11 54-29 8 5 13-4 33 20 38-22 18 5 42-21v71H0z"/>
    <path fill="#59b8b2" d="M171 102q17-14 34-12 41-18 62-9l21 6 12-5 21-9 45-12 37-23v76z"/>
    <path fill="#338e91" d="m265 102 38-14 31-3 26-14 45-6v51z"/>
    <path fill="#76d3cb" d="M0 96h400v44H0z"/>
    <path fill="#ecffeb" d="M95 104l91-1-25 2zm59 9 107-3-48 3zm10 8 27-1-15 2zm27-22 67-1-11 2zm78 7-43-1 76-1z"/>
    <path fill="#fdf3d5" d="M135 140q216-27 146-32 114-8 118 6v26z"/>
    <path fill="#42afa4" d="M301 109q-8 7-112 9l71-1-121 14 54-12z"/>
    <path fill="#318787" d="M0 90q42-11 80 12l61 7H0z"/>
    <g transform="translate(214 102)">
      <path fill="#175e69" d="M-18-3H16l-6 5h-21zM-1-38H0V0H-1z"/>
      <path fill="#fffdf0" d="M-3-36v31h-16Q-8-17-3-36zM2-30l12 25H2z"/>
      <path fill="#ff9266" d="M-4-36l-9 3 9 2z"/>
    </g>
    <path fill="#176365" d="M264 107v-4h82v4zm10-3V82h55v22z"/>
    <path fill="#f8e2b9" d="M275 102V78l16-15 15 15v24z"/>
    <path fill="#ffb676" d="M306 78h26v24h-26z"/>
    <path fill="#125765" d="m267 82 23-24h29l20 24h-35l-14-17-16 17zm14 20V84h9v18zm14-6V84h7v12zm16 0V84h16v12z"/>
    <path stroke="#fbe5b8" d="M319 83v14m-8-7h16"/>
    <path fill="#258980" d="M245 111q12-10 37-10l23 5q16-13 34-6 21-20 40-11 16-14 30-13v64H227z"/>
    ${palm(352, 114, 1.16)}${palm(374, 112, 0.84)}${palm(36, 132, 0.68)}
    <path fill="#176866" d="M0 105q15-8 29 4 19-7 26 5 20-6 39 7 34-3 77 19H0zm186 35q52-22 98-20 12-11 27-6 10-10 27-6 27-23 75-18v50z"/>
    <path fill="#0d5259" d="M0 114q36-4 60 13 30-7 61 13H0zm241 26q24-11 58-10 18-18 43-9 13-12 28-10 19-10 36-6v35z"/>`
  );
}

const scenes = [city(), campus(), coast()];
export function landscape(i: number) {
  return `<svg class="landscape" aria-hidden="true" viewBox="0 0 400 140" preserveAspectRatio="none">${scenes[i]}<rect width="400" height="140" fill="url(#haze${i})"/></svg>`;
}
