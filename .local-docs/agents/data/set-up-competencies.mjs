// HR's competencies with their ladders on an existing copy, as the presets set them (B-696), without a rebuild; the
// copy's other competencies are taken away as the page does (deleted, or archived once rated):
//   node .local-docs/agents/data/set-up-competencies.mjs <admin email>
import { as } from "./demo-presets/client.mjs";
import { setUpCompetencies } from "./demo-presets/year.mjs";

const [email] = process.argv.slice(2);
if (!email) throw new Error("Give the administrator's email.");
const left = await setUpCompetencies(as(email), { trim: true });
console.log(`Competencies set up; left without words: ${left.join(", ") || "none"}.`);
