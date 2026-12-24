// B-855: saves a built demo copy, and puts it back in seconds with its dates moved to today, instead of building it
// again. Plan and limits: ../plans/B-855-fast-demo-copies.md.
//   node .local-docs/agents/data/demo-copy.mjs list
//   node .local-docs/agents/data/demo-copy.mjs save <fresh|planning|midyear|lateyear> [--replace]   (the day it was built, before anyone uses it)
//   node .local-docs/agents/data/demo-copy.mjs restore <preset|all> [--day YYYY-MM-DD]   (as if built that day; today by default)
// This laptop's own databases only. Everything done in the copy since the save is gone once it is put back.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PRESETS } from "./demo-presets/presets.mjs";
import { readSave, restore, save } from "./demo-presets/saved-copy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.join(here, "..", "..", "..", "Backend");
const where = {
  databases: { identity: "hris_identity", corehr: "hris_corehr", performance: "hris_performance" },
  stores: {
    photos: path.join(backend, "EY.HRPlatform.CoreHR", "bin", "Debug", "net10.0", "photo-store"),
    evidence: path.join(backend, "EY.HRPlatform.Performance", "bin", "Debug", "net10.0", "evidence-store"),
  },
  // Not ../.work: every stack start empties what sat there for a week.
  saves: path.join(here, "demo-presets", ".work", "saved"),
};
const manifestPath = path.join(here, "demo-presets.local.json");
const readManifest = () => JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const seconds = async (work) => { const started = Date.now(); const value = await work(); return [value, ((Date.now() - started) / 1000).toFixed(1)]; };

const [command, key, ...options] = process.argv.slice(2);
const day = options.includes("--day") ? options[options.indexOf("--day") + 1] : undefined;
try {
  if (command === "list") {
    const { presets } = readManifest();
    for (const name of Object.keys(PRESETS)) {
      const saved = readSave(where, name), entry = presets[name];
      const state = !saved ? "not saved" : saved.tenantId === entry?.tenantId ? `saved ${saved.savedAt.slice(0, 16).replace("T", " ")} UTC, built ${saved.day}` : `saved from build ${saved.build}, now build ${entry?.build ?? "none"}: save it again`;
      console.log(`${name.padEnd(10)} on ${entry?.runDate ?? "-"}  ${state}`);
    }
  } else if (command === "save" && key) {
    const [info, took] = await seconds(() => save(where, key, readManifest().presets[key], { replace: options.includes("--replace") }));
    console.log(`${key} saved in ${took}s: ${Object.values(info.databases).flat().reduce((sum, t) => sum + t.rows, 0)} rows, ${info.files.photos + info.files.evidence} photos and files`);
  } else if (command === "restore" && key && (day === undefined || /^20\d\d-[01]\d-[0-3]\d$/.test(day))) {
    for (const name of key === "all" ? Object.keys(PRESETS) : [key]) {
      const [entry, took] = await seconds(() => restore(where, name, readManifest().presets[name], { day, log: (line) => console.log(`${name}: ${line}`) }));
      const manifest = readManifest();
      manifest.presets[name] = entry;
      fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
      console.log(`${name} is back in ${took}s, as built on ${entry.runDate}. Sign in again.`);
    }
  } else {
    console.error(`usage: demo-copy.mjs list | save <preset> [--replace] | restore <preset|all> [--day YYYY-MM-DD]\npresets: ${Object.keys(PRESETS).join(", ")}`);
    process.exitCode = 2;
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
