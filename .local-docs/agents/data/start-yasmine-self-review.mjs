// Yasmine's self-review filled in up to what's done on stage (B-756, 3.5): two goals and three questions as a saved draft.
// Left for the stage: the website goal, "What do you want to learn next?", Rate your skills and Your year overall.
// What is already written stays; --again empties the stage's parts first, for another run.
// Run once the reviews are open. Usage: node start-yasmine-self-review.mjs lateyear-15 [--again]
import { as } from "./demo-presets/client.mjs";

const copy = process.argv[2];
if (!copy) throw new Error("Which copy? e.g. lateyear-15");
const ANSWERS = [
  [/proud/i, "The new website. People find us on it now, and they write to us."],
  [/in your way/i, "Too many small fixes at once in the autumn. Omar took two of them, and that helped a lot."],
  [/safe/i, "I'm rarely on a site, but when I visit one I follow the rules, and I say so when something looks wrong."],
];
const GOALS = [
  [/support emails/i, "Most days everyone gets an answer the same day. Mondays are still slow, because the weekend's emails all arrive at once."],
  [/twice as fast/i, "The app opened in 6 seconds in January and opens in 3.5 now. I'm half a second away from the goal."],
];
const again = process.argv.includes("--again");

const me = as(`yasmine.hamdi@${copy}.tms-consult.test`);
const cycle = (await me.get("/api/performance/context")).selected;
const own = (await me.get(`/api/performance/reviews/workspace?cycle=${cycle.id}`)).own;
if (!own?.reviewId) throw new Error("Her review isn't open yet: HR opens the reviews first");
const review = await me.get(`/api/performance/reviews/${own.reviewId}`);
if (!review.canEditSelfAssessment) throw new Error("Her self-review is already sent");
const pick = (list, text) => list.find(([match]) => match.test(text))?.[1] ?? null;
await me.put(`/api/performance/reviews/${own.reviewId}/self-assessment`, {
  expectedVersion: review.version, summary: review.selfAssessment?.summary ?? "", overallRating: again ? null : review.selfAssessment?.overallRating ?? null, potential: null,
  items: review.items.map((item) => item.kind === "Objective"
    ? { kind: item.kind, itemId: item.itemId, grade: item.selfGrade ?? null, gradeReason: item.selfGradeReason ?? null, reflection: (again && !pick(GOALS, item.title) ? null : item.selfReflection) ?? pick(GOALS, item.title) }
    : { kind: item.kind, itemId: item.itemId, rating: again ? null : item.selfRating ?? null }),
  answers: review.questions.filter((q) => q.audience === "Person").map((q) => ({
    questionId: q.questionId, text: (again && !pick(ANSWERS, q.text) ? null : q.selfAnswer) ?? pick(ANSWERS, q.text), citations: !again && q.selfCitations?.length ? q.selfCitations : null,
  })),
});
const after = await me.get(`/api/performance/reviews/${own.reviewId}`);
const empty = [...after.items.filter((i) => (i.kind === "Objective" ? !i.selfReflection : i.selfRating == null)).map((i) => i.title),
  ...after.questions.filter((q) => q.audience === "Person" && !q.selfAnswer).map((q) => q.text), ...(after.selfAssessment?.overallRating == null ? ["Your year overall"] : [])];
console.log("Left for the stage:", empty.join(" | "));
