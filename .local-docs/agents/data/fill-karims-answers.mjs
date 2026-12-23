// Karim's review of Yasmine up to what's done on stage (B-756, 3.5): the growth and safety answers as a saved draft.
// Left for the stage: "What should they keep doing?", the ratings and Submit. Anything already written stays.
// Run once Yasmine's self-review is sent. Usage: node fill-karims-answers.mjs lateyear-15
import { as } from "./demo-presets/client.mjs";

const copy = process.argv[2];
if (!copy) throw new Error("Which copy? e.g. lateyear-15");
const ANSWERS = [
  [/grow/i, "I'd like you to lead a bigger project next. The website showed you're ready for one."],
  [/safe/i, "You follow the rules on every visit, and you speak up when something looks wrong."],
];
const me = as(`karim.belhadj@${copy}.tms-consult.test`);
const cycle = (await me.get("/api/performance/context")).selected;
const row = (await me.get(`/api/performance/reviews/workspace?cycle=${cycle.id}`)).toWrite.find((r) => r.subjectDisplayName === "Yasmine Hamdi");
if (!row) throw new Error("Her review isn't open yet: HR opens the reviews first");
const review = await me.get(`/api/performance/reviews/${row.reviewId}`);
if (!review.canEditManagerAssessment) throw new Error("Karim can't write yet, or has already sent it");
const mine = review.questions.filter((q) => q.audience === "Manager");
await me.put(`/api/performance/reviews/${row.reviewId}/manager-assessment`, {
  expectedVersion: review.version, summary: review.managerAssessment?.summary ?? "", overallRating: review.managerAssessment?.overallRating ?? null, potential: review.potential ?? null,
  items: review.items.map((item) => item.kind === "Objective"
    ? { kind: item.kind, itemId: item.itemId, grade: item.managerGrade ?? null, gradeReason: item.managerGradeReason ?? null }
    : { kind: item.kind, itemId: item.itemId, rating: item.managerRating ?? null }),
  answers: mine.map((q) => ({ questionId: q.questionId, text: q.managerAnswer ?? ANSWERS.find(([match]) => match.test(q.text))?.[1] ?? null, citations: q.managerCitations?.length ? q.managerCitations : null })),
});
const after = await me.get(`/api/performance/reviews/${row.reviewId}`);
for (const q of after.questions.filter((q) => q.audience === "Manager")) console.log(`${q.text} ${q.managerAnswer ?? "(left for the stage)"} [${q.managerCitations?.length ?? 0}]`);
