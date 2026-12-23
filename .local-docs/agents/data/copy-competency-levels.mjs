// What each job level is asked per competency, copied from one built copy to another for the job families a build left
// empty because the AI was busy (2026-12-22, midyear-29). Uses no AI. Families that already have words are left alone.
// Run: node .local-docs/agents/data/copy-competency-levels.mjs <from copy> <to copy> [check]   (copies as planning-20; check only counts)
import { as } from "./demo-presets/client.mjs";

const [from, to, mode] = process.argv.slice(2);
if (!from || !to) throw new Error("Give the copy to read and the copy to fill, e.g. planning-20 midyear-29.");
const path = "/api/performance/settings/competencies";
const hr = (copy) => as(`nadia.ferjani@${copy}.tms-consult.test`);
const read = async (copy) => {
  const { families, competencies, expectations } = await hr(copy).get(`${path}/by-job`);
  const names = new Map(competencies.map((c) => [c.id, c.name]));
  const ids = new Map(competencies.map((c) => [c.name, c.id]));
  return new Map(families.map((f) => {
    const levels = new Map(f.levels.map((l) => [l.id, l.label]));
    const words = expectations.filter((e) => levels.has(e.levelId) && e.text && (e.familyId === undefined || e.familyId === f.id));
    return [f.label, { id: f.id, ids, levels: new Map(f.levels.map((l) => [l.label, l.id])), words: words.map((e) => ({ competency: names.get(e.competencyId), level: levels.get(e.levelId), text: e.text })) }];
  }));
};
const source = await read(from), target = await read(to);
for (const [label, family] of target) {
  const cells = (source.get(label)?.words ?? []).filter((w) => family.ids.has(w.competency) && family.levels.has(w.level))
    .map((w) => ({ competencyId: family.ids.get(w.competency), levelId: family.levels.get(w.level), text: w.text, source: "Drafted" }));
  console.log(`${label}: ${from} ${source.get(label)?.words.length ?? 0}, ${to} ${family.words.length}`);
  if (family.words.length || !cells.length || mode === "check") continue;
  await hr(to).put(`${path}/expectations`, { familyId: family.id, cells });
  console.log(`  copied ${cells.length}`);
}
