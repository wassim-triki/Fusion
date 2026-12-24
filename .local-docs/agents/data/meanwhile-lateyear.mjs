// B-395 act 2's "meanwhile": once HR has opened the Year-end round on the `lateyear` preset, most of the company
// writes theirs (about 80%, never the employee, whose review is written live), on today's clock, through the product API, with
// the story's ratings, so calibration has real flags. Run it between "the employee and the manager write" and calibration.
// It also saves Nadia's Ratings by department, a report that can't exist before the reviews are open. Safe to re-run.
//   node .local-docs/agents/data/meanwhile-lateyear.mjs [share]   (default 0.8)
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { as } from "./demo-presets/client.mjs";
import { roster } from "./demo-presets/foundation.mjs";
import { saveReports } from "./demo-presets/reports.mjs";
import { storyContext, writeReviewsNow } from "./demo-presets/year.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(await fs.readFile(path.join(here, "demo-presets.local.json"), "utf8"));
const preset = manifest.presets.lateyear;
if (!preset) throw new Error("The lateyear preset isn't built: node .local-docs/agents/data/demo-preset.mjs build lateyear");

/** The story's people, as the build made them (the roster is deterministic), with their employee ids from the manifest. */
export function lateyearContext() {
  const people = roster(preset.domain, preset.asOf);
  for (const person of people) person.employeeId = preset.employees[person.employeeNumber]?.id;
  return storyContext(people);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const share = Number(process.argv[2] ?? 0.8);
  await saveReports(as(`nadia.ferjani@${preset.domain}`));
  const done = await writeReviewsNow(lateyearContext(), preset.cycles.current.id, share);
  console.log(`${done.self} self-reviews and ${done.manager} manager reviews written; ${done.skipped} people left still writing.`);
}
