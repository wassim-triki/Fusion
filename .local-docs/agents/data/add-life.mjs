// B-807: three weeks of life on a built copy (demo-presets/life.mjs). Run: node .local-docs/agents/data/add-life.mjs fresh
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyLife } from "./demo-presets/life.mjs";
const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(await fs.readFile(path.join(here, "demo-presets.local.json"), "utf8"));
for (const key of process.argv.slice(2)) await applyLife(manifest.presets[key].employees, (line) => console.log(`${key}: ${line}`));
