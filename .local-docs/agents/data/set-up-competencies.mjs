// HR's competencies with their ladders on an existing copy, as the presets set them (B-696), without a rebuild; the
// copy's other competencies are taken away as the page does (deleted, or archived once rated):
//   node .local-docs/agents/data/set-up-competencies.mjs <admin email> ["Old name=New name"]   (renames first, so ratings already given stay)
import { as } from "./demo-presets/client.mjs";
import { setUpCompetencies } from "./demo-presets/year.mjs";

const [email, rename] = process.argv.slice(2);
if (!email) throw new Error("Give the administrator's email.");
if (rename) {
  const [from, to] = rename.split("=");
  const path = "/api/performance/settings/competencies";
  const found = (await as(email).get(path)).find((c) => c.name === from);
  if (found) await as(email).put(`${path}/${found.id}`, { name: to, expectedVersion: found.version });
  console.log(found ? `${from} is now ${to}.` : `No ${from} here.`);
}
const left = await setUpCompetencies(as(email), { trim: true });
console.log(`Competencies set up; left without words: ${left.join(", ") || "none"}.`);
