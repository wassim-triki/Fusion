// B-807: brings copies already built level with chapter 1's choices on stage (demo-presets/stage.mjs), without a rebuild.
// Run: node .local-docs/agents/data/match-stage.mjs [preset ...]   (default: every built preset)
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { as } from "./demo-presets/client.mjs";
import { stageChoices } from "./demo-presets/stage.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(await fs.readFile(path.join(here, "demo-presets.local.json"), "utf8"));
const keys = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(manifest.presets);
for (const key of keys) {
  const preset = manifest.presets[key];
  if (!preset) throw new Error(`No built preset ${key}.`);
  await stageChoices(as(`nadia.ferjani@${preset.domain}`), (line) => console.log(`${key}: ${line}`));
}
