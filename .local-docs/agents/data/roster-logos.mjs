// Logos for Platform's demo roster (B-574): one simple mark per company in its own colour, by roster key, drawn on a
// 100×100 grid and rendered to a 512 px PNG. Used when the roster opens a company (seed-platform-roster.mjs) and when
// an existing company is rebranded by its administrator (brand-platform-roster.mjs).
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("../../../Frontend/node_modules/playwright");

export const LOGOS = {
  // Woven cloth: a rounded square crossed by bands.
  r01: (C) => `<rect x="10" y="10" width="80" height="80" rx="22" fill="${C}"/>
    <path d="M10 38h80M10 62h80" stroke="#fff" stroke-width="7" opacity=".9"/>
    <path d="M38 10v80M62 10v80" stroke="#fff" stroke-width="7" opacity=".55"/>`,
  // Sun over the sea.
  r02: (C) => `<path d="M18 56a32 32 0 0 1 64 0z" fill="${C}"/>
    <path d="M12 68c10-6 18-6 26 0s18 6 26 0 16-6 24 0" fill="none" stroke="${C}" stroke-width="7" stroke-linecap="round"/>
    <path d="M12 84c10-6 18-6 26 0s18 6 26 0 16-6 24 0" fill="none" stroke="${C}" stroke-width="7" stroke-linecap="round" opacity=".5"/>`,
  // Two peaks that read as a forward arrow.
  r03: (C) => `<path d="M8 82 36 30l18 30 12-20 26 42z" fill="${C}"/>
    <path d="M36 30l8 15-8 6-8-6z" fill="#fff" opacity=".85"/>`,
  // Light in a ring: a crescent around a cross.
  r04: (C) => `<path d="M58 12a38 38 0 1 0 30 52A32 32 0 1 1 58 12z" fill="${C}"/>
    <path d="M52 36v28M38 50h28" stroke="${C}" stroke-width="10" stroke-linecap="round"/>`,
  // A fish over a wave.
  r05: (C) => `<path d="M14 46c14-18 40-18 56 0-16 18-42 18-56 0z" fill="${C}"/>
    <path d="M68 46l20-14v28z" fill="${C}"/>
    <circle cx="30" cy="43" r="4" fill="#fff"/>
    <path d="M12 78c10-6 18-6 26 0s18 6 26 0 16-6 24 0" fill="none" stroke="${C}" stroke-width="7" stroke-linecap="round" opacity=".5"/>`,
  // A hill of three rising bars.
  r06: (C) => `<rect x="12" y="58" width="22" height="30" rx="7" fill="${C}" opacity=".45"/>
    <rect x="39" y="34" width="22" height="54" rx="7" fill="${C}"/>
    <rect x="66" y="46" width="22" height="42" rx="7" fill="${C}" opacity=".7"/>`,
  // A whitewashed arch with a doorway.
  r07: (C) => `<path d="M14 90V44a36 36 0 0 1 72 0v46z" fill="${C}"/>
    <path d="M38 90V60a12 12 0 0 1 24 0v30z" fill="#fff" opacity=".9"/>`,
  // A gear.
  r08: (C) => `<path d="M44 8h12l2 12 9 4 10-7 8 8-7 10 4 9 12 2v12l-12 2-4 9 7 10-8 8-10-7-9 4-2 12H44l-2-12-9-4-10 7-8-8 7-10-4-9-12-2V44l12-2 4-9-7-10 8-8 10 7 9-4z" fill="${C}"/>
    <circle cx="50" cy="50" r="14" fill="#fff"/>`,
  // An olive branch: two leaves and a fruit.
  r09: (C) => `<path d="M20 80C30 50 50 30 84 18" fill="none" stroke="${C}" stroke-width="6" stroke-linecap="round"/>
    <path d="M40 54c-8-16-4-30 10-36 6 14 2 28-10 36z" fill="${C}"/>
    <path d="M56 40c16-6 28 0 32 12-14 6-26 2-32-12z" fill="${C}" opacity=".7"/>
    <ellipse cx="34" cy="72" rx="9" ry="12" transform="rotate(-30 34 72)" fill="${C}"/>`,
  // A cork seen from the end: rings in a disc.
  r10: (C) => `<circle cx="50" cy="50" r="40" fill="${C}"/>
    <circle cx="50" cy="50" r="27" fill="none" stroke="#fff" stroke-width="5" opacity=".55"/>
    <circle cx="50" cy="50" r="13" fill="none" stroke="#fff" stroke-width="5" opacity=".85"/>`,
  // A date palm.
  r11: (C) => `<path d="M48 90l4-48" stroke="${C}" stroke-width="7" stroke-linecap="round"/>
    <path d="M52 42C40 26 24 24 10 32c16 0 30 4 42 10zM52 42c12-16 28-18 42-10-16 0-30 4-42 10zM52 42c-4-16-16-26-30-28 10 8 18 16 30 28zM52 42c6-16 18-24 32-24-10 8-20 14-32 24z" fill="${C}"/>
    <circle cx="44" cy="50" r="5" fill="${C}" opacity=".7"/><circle cx="58" cy="52" r="5" fill="${C}" opacity=".7"/>`,
};

/** Renders the given roster companies' marks; returns { key: base64 PNG }. */
export async function renderLogos(companies) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
    const out = {};
    for (const company of companies) {
      const draw = LOGOS[company.key];
      if (!draw) continue;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512">${draw(company.color)}</svg>`;
      await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
      out[company.key] = (await page.locator("svg").screenshot({ omitBackground: true })).toString("base64");
    }
    return out;
  } finally {
    await browser.close();
  }
}
