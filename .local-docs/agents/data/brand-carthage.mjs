// Gives the local Carthage Digital Group a believable brand for screens shown outside (B-535's landing page):
// its arch logo (carthage-logo.svg, rendered to a 512 px PNG) and a deep teal colour, through the product's
// brand API as Amira Khelifi, the administrator. Keeps the name, language and welcome line as they are.
// Run: node .local-docs/agents/data/brand-carthage.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const { call, login } = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");
const { chromium } = require("../../../Frontend/node_modules/playwright");

const COLOR = "#0E5E68";
const svg = readFileSync(fileURLToPath(new URL("./carthage-logo.svg", import.meta.url)), "utf8");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace("<svg ", '<svg width="512" height="512" ')}</body></html>`);
const png = await page.locator("svg").screenshot({ omitBackground: true });
await browser.close();

const current = await call("GET", "/api/identity/brand/companies/carthage-digital-group");
const brand = current.json?.data;
if (!brand?.name) throw new Error("Carthage's brand not found: " + JSON.stringify(current).slice(0, 300));

const token = await login("amira.khelifi@example.test");
const saved = await call("PUT", "/api/identity/brand", {
  name: brand.name, color: COLOR, language: brand.language, logo: "replace",
  logoPng: png.toString("base64"), welcomeLine: brand.welcomeLine ?? null,
}, token);
console.log("saved", saved.status, JSON.stringify(saved.json).slice(0, 240)); if (saved.status !== 200) process.exit(1);
