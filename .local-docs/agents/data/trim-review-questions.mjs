// A copy's review questions trimmed to Fusion's seven starters (B-702), without a rebuild: the two dropped starters are
// taken away as the page does (deleted, or archived once a round used them). Questions the company added stay.
//   node .local-docs/agents/data/trim-review-questions.mjs <admin email>
import { as } from "./demo-presets/client.mjs";

const DROPPED = ["How did they support the team?", "How was it working with them?"];

const [email] = process.argv.slice(2);
if (!email) throw new Error("Give the administrator's email.");
const admin = as(email);
const library = await admin.get("/api/performance/settings/review-questions");
for (const text of DROPPED) {
  const question = library.find((q) => q.text === text && q.state === "Active");
  if (!question) {
    console.log(`Not there: ${text}`);
    continue;
  }
  if (question.firstUsedAt) {
    await admin.post(`/api/performance/settings/review-questions/${question.id}/archive`, { expectedVersion: question.version });
    console.log(`Archived (a round used it): ${text}`);
  } else {
    await admin.call("DELETE", `/api/performance/settings/review-questions/${question.id}`, { expectedVersion: question.version });
    console.log(`Deleted: ${text}`);
  }
}
