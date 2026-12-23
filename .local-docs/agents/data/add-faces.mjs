// B-807: gives built copies their people's photos (demo-presets/faces.mjs), without a rebuild.
// Run: node .local-docs/agents/data/add-faces.mjs [preset ...]   (default: every built preset)
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyFaces } from "./demo-presets/faces.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(await fs.readFile(path.join(here, "demo-presets.local.json"), "utf8"));
// --only "Name,Name": a top-up for those people alone (the rest keep their faces).
const args = process.argv.slice(2), at = args.indexOf("--only");
const only = at >= 0 ? args.splice(at, 2)[1].split(",") : null;
const keys = args.length ? args : Object.keys(manifest.presets);
for (const key of keys) await applyFaces(manifest.presets[key].employees, (line) => console.log(`${key}: ${line}`), only);
