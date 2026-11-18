// Ports KITS.d2 from plans/B-332-brand-explorer.round2.html to static SVG files.
const fk = require("fontkit"); const fs = require("fs"); const path = require("path");
// node generate.js <out dir, brand/> <Fraunces[SOFT,WONK,opsz,wght].ttf from google/fonts>; needs fontkit 2.
const OUT = process.argv[2]; const M = JSON.parse(fs.readFileSync(path.join(__dirname, "explorer-layout.json"), "utf8"));
const font = fk.openSync(process.argv[3]).getVariation({ wght: 640, SOFT: 60, opsz: 144, WONK: 1 });
const S = 100 / font.unitsPerEm; const n = v => +v.toFixed(2);
const TEXT = "Fusion"; const OI = TEXT.indexOf("o");

// ---- wordmark geometry, in the explorer's 100px units, baseline at y=0 ----
function glyphD(ch, x0) {
  const g = font.layout(ch).glyphs[0]; const P = (x, y) => `${n(x0 + x * S)} ${n(-y * S)}`;
  return g.path.commands.map(c => {
    const a = c.args;
    if (c.command === "moveTo") return "M" + P(a[0], a[1]);
    if (c.command === "lineTo") return "L" + P(a[0], a[1]);
    if (c.command === "quadraticCurveTo") return "Q" + P(a[0], a[1]) + " " + P(a[2], a[3]);
    if (c.command === "bezierCurveTo") return "C" + P(a[0], a[1]) + " " + P(a[2], a[3]) + " " + P(a[4], a[5]);
    return "Z";
  }).join("");
}
const letters = [...TEXT].map((ch, i) => i === OI ? "" : glyphD(ch, M.pos[i][0])).join("");
// The split o, as layout() draws it: two half rings, the right one dropped by s.
const o = M.o, ow = o.r - o.l, R = ow / 2 * 1.02, cx = M.pos[OI][0] + o.l + ow / 2, cy = -(o.a - o.d) / 2;
const tw = ow * 0.2, Ro = R, Ri = R - tw, s = ow * 0.2;
const half = (yc, left) => { const sw = left ? 0 : 1;
  return `M${n(cx)} ${n(yc - Ro)}A${n(Ro)} ${n(Ro)} 0 0 ${sw} ${n(cx)} ${n(yc + Ro)}L${n(cx)} ${n(yc + Ri)}A${n(Ri)} ${n(Ri)} 0 0 ${1 - sw} ${n(cx)} ${n(yc - Ri)}Z`; };
const oInk = half(cy - s / 2, true), oAcc = half(cy + s / 2, false);
const WM = { left: M.L.left, right: M.L.right, top: M.L.top, bottom: M.L.bottom, ref: M.L.ref };

// ---- symbol, SYMS.d2 ----
const SYM = { vb: [4, 2, 16, 20], ink: "M12 2A8 8 0 0 0 12 18Z", acc: "M12 6A8 8 0 0 1 12 22Z" };
const symAt = (x, y, h) => { const k = h / SYM.vb[3]; return `translate(${n(x - SYM.vb[0] * k)} ${n(y - SYM.vb[1] * k)}) scale(${n(k * 1000) / 1000})`; };

// ---- colours, PALS.d2 ----
const C = { graphite: "#2E2E38", yellow: "#FFE600", white: "#FFFFFF", night: "#F2F2F6", black: "#000000" };
// tones: name -> [ink, accent]
const TONES = { "": [C.graphite, C.yellow], "-reversed": [C.white, C.yellow], "-mono-graphite": [C.graphite, C.graphite], "-mono-white": [C.white, C.white] };

const svg = (vb, body, label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(n).join(" ")}" role="img" aria-label="${label}">\n${body}\n</svg>\n`;
const wmBody = (ink, acc, dx = 0, dy = 0) => `<g transform="translate(${n(dx)} ${n(dy)})"><path fill="${ink}" d="${letters}${oInk}"/><path fill="${acc}" d="${oAcc}"/></g>`;
const symBody = (ink, acc, tf) => `<g transform="${tf}"><path fill="${ink}" d="${SYM.ink}"/><path fill="${acc}" d="${SYM.acc}"/></g>`;

const files = {};
// Lockup, lockupSvg(): symbol 1.18x the cap height, centred on it, a gap of 0.42 cap height.
const ref = WM.ref, Hs = ref * 1.18, Ws = Hs * SYM.vb[2] / SYM.vb[3], gap = ref * 0.42, sTop = -ref - (Hs - ref) / 2;
const lTop = Math.min(sTop, WM.top), lBot = Math.max(sTop + Hs, WM.bottom), wmW = WM.right - WM.left;
const lockVb = [-4, lTop - 4, Ws + gap + wmW + 8, lBot - lTop + 8];
// Stacked, round 1's lockupSvg(stacked) in plans/B-332-brand-explorer.html: symbol 2.3x the cap height, a gap of 0.55, centred above the word.
const HsS = ref * 2.3, WsS = HsS * SYM.vb[2] / SYM.vb[3], gapS = ref * 0.55, stW = Math.max(WsS, wmW), stTopSym = WM.top - gapS - HsS;
const stackVb = [WM.left - 4, stTopSym - 4, stW + 8, WM.bottom - stTopSym + 8];
for (const [suf, [ink, acc]] of Object.entries(TONES)) {
  files[`logo/fusion-lockup${suf}.svg`] = svg(lockVb, symBody(ink, acc, symAt(0, sTop, Hs)) + "\n" + wmBody(ink, acc, Ws + gap - WM.left, 0), "Fusion");
  files[`logo/fusion-lockup-stacked${suf}.svg`] = svg(stackVb, symBody(ink, acc, symAt(WM.left + (stW - WsS) / 2, stTopSym, HsS)) + "\n" + wmBody(ink, acc, (stW - wmW) / 2, 0), "Fusion");
  files[`logo/fusion-wordmark${suf}.svg`] = svg([WM.left, WM.top, wmW, WM.bottom - WM.top], wmBody(ink, acc), "Fusion");
  files[`logo/fusion-symbol${suf}.svg`] = svg(SYM.vb, symBody(ink, acc, "translate(0 0)"), "Fusion");
}
// App icons, tileSvg(): a 64 tile, rx 15, the symbol's longer side 0.56 of it.
const tile = (bg, ink, acc) => { const sc = 0.56 * 64 / 20, iw = 16 * sc, ih = 20 * sc;
  return svg([0, 0, 64, 64], `<rect width="64" height="64" rx="15" fill="${bg}"/>\n` + symBody(ink, acc, symAt((64 - iw) / 2, (64 - ih) / 2, ih)), "Fusion"); };
files["icons/app-icon-graphite.svg"] = tile(C.graphite, C.white, C.yellow);
files["icons/app-icon-black.svg"] = tile(C.black, C.night, C.yellow);
files["icons/app-icon-yellow.svg"] = tile(C.yellow, C.graphite, C.white);
// The seam, DEVS.d2, on its graphite panel (light mode deep/deep2, dark mode deep/deep2).
const seam = (bg, a, b) => svg([0, 0, 400, 400], `<rect width="400" height="400" fill="${bg}"/>\n<path fill="${a}" d="M200 10A170 170 0 0 0 200 350Z"/><path fill="${b}" d="M200 50A170 170 0 0 1 200 390Z"/>`, "");
files["device/seam-light.svg"] = seam("#2E2E38", "#3C3C48", C.yellow).replace(' role="img" aria-label=""', ' aria-hidden="true"');
files["device/seam-dark.svg"] = seam("#111117", "#25252F", C.yellow).replace(' role="img" aria-label=""', ' aria-hidden="true"');
for (const [f, body] of Object.entries(files)) { const p = path.join(OUT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); }
console.log(Object.keys(files).length, "files;", "lockup vb", lockVb.map(n).join(" "), "stack vb", stackVb.map(n).join(" "));
