// Renders the PNGs that can't be SVG: the phone app icon, the link preview, and the email's header and sign.
// node source/raster.js brand   (needs the repo's Playwright Chromium and the network, for Fraunces from Google Fonts)
const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright");
const fs = require("fs"); const path = require("path");

const BRAND = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const OUT = path.join(BRAND, "raster");
const svg = (rel, attrs) => fs.readFileSync(path.join(BRAND, rel), "utf8").replace("<svg ", `<svg ${attrs} `);
const GRAPHITE = "#2E2E38", PIECE = "#3C3C48", YELLOW = "#FFE600";
// The seam on graphite, as round 2's panels draw it (DEVS.d2, light panel).
const seam = (asp, vb = "0 0 400 400") => `<svg viewBox="${vb}" preserveAspectRatio="${asp}" style="position:absolute;inset:0;width:100%;height:100%"><path d="M200 10A170 170 0 0 0 200 350Z" fill="${PIECE}"/><path d="M200 50A170 170 0 0 1 200 390Z" fill="${YELLOW}"/></svg>`;
const page = (w, h, body) => `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght,SOFT@9..144,620,60&display=swap">
<style>html,body{margin:0}body{width:${w}px;height:${h}px;overflow:hidden;position:relative;background:${GRAPHITE}}</style></head><body>${body}</body></html>`;

const SHOTS = [
  // iOS rounds the corners itself, so the tile is full bleed (the app icon's symbol at its own scale).
  { file: "apple-icon.png", w: 180, h: 180, scale: 1, html: page(180, 180,
    svg("icons/app-icon-graphite.svg", 'width="180" height="180"').replace(/<rect [^>]*\/>/, `<rect width="64" height="64" fill="${GRAPHITE}"/>`)) },
  // The link preview (pLink): lockup top left, the seam to the right, the tagline bottom left.
  { file: "og.png", w: 1200, h: 630, scale: 1, html: page(1200, 630,
    seam("xMaxYMid meet") +
    `<div style="position:absolute;left:72px;top:68px">${svg("logo/fusion-lockup-reversed.svg", 'height="84"')}</div>` +
    `<div style="position:absolute;left:72px;bottom:64px;max-width:540px;color:#fff;font-family:Fraunces,Georgia,serif;font-weight:620;font-variation-settings:'SOFT' 60;letter-spacing:-0.015em;font-size:64px;line-height:1.06">Move your HR out of the spreadsheet.</div>`) },
  // The email's band (pNotif): 560 by 64, the seam to the right, the lockup 22 tall at 22 in.
  { file: "email-band.png", w: 560, h: 64, scale: 2, html: page(560, 64,
    seam("xMaxYMid meet") + `<div style="position:absolute;left:22px;top:21px">${svg("logo/fusion-lockup-reversed.svg", 'height="22"')}</div>`) },
  // The small sign at an email's foot: the symbol, 18 tall, on the email's mist.
  { file: "email-sign.png", w: 18, h: 18, scale: 3, html: page(18, 18,
    `<style>body{background:transparent}</style>${svg("logo/fusion-symbol.svg", 'width="18" height="18"')}`), transparent: true },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  for (const s of SHOTS) {
    const p = await browser.newPage({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: s.scale });
    await p.setContent(s.html, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(OUT, s.file), omitBackground: !!s.transparent });
    await p.close();
    console.log(s.file);
  }
  await browser.close();
})();
