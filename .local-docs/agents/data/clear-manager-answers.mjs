// Empties the manager's written answers on one review, keeping his grades and ratings, so he writes them on stage
// (B-548 step 3.4: the old page drafted them on open). Usage: node clear-manager-answers.mjs <manager email> <review id>
import { as } from "./demo-presets/client.mjs";

const [email, reviewId] = process.argv.slice(2);
if (!email || !reviewId) throw new Error("Usage: node clear-manager-answers.mjs <manager email> <review id>");
const me = as(email);
const review = await me.get(`/api/performance/reviews/${reviewId}`);
const mine = review.questions.filter((q) => q.audience === "Manager");
await me.put(`/api/performance/reviews/${reviewId}/manager-assessment`, {
  expectedVersion: review.version,
  summary: review.managerAssessment?.summary ?? "",
  overallRating: review.managerAssessment?.overallRating ?? null,
  items: review.items.map((item) => item.kind === "Objective"
    ? { kind: item.kind, itemId: item.itemId, grade: item.managerGrade ?? null, gradeReason: item.managerGradeReason ?? null }
    : { kind: item.kind, itemId: item.itemId, rating: item.managerRating ?? null }),
  answers: mine.map((q) => ({ questionId: q.questionId, text: null, citations: null })),
  potential: review.potential ?? null,
});
const after = await me.get(`/api/performance/reviews/${reviewId}`);
const left = after.questions.filter((q) => q.audience === "Manager" && q.managerAnswer);
console.log(`Cleared ${mine.length} answers; ${left.length} still written.`);
