// What Performance's last seven scenes (slices/perf-3.cjs) need before the camera, on a freshly restored `lateyear`. No AI. Every step refuses
// if it isn't its turn, and nothing here releases, submits or decides what the film shows.
//   node ../demo-copy.mjs restore lateyear
//   node prepare-late-year.mjs open       Nadia opens the reviews today (Oussama's question stays unanswered)
//   node ../start-yasmine-self-review.mjs lateyear-16 ; node ../meanwhile-lateyear.mjs
//   node prepare-late-year.mjs yasmine    the rest of her review, all but the website goal
//   ... film 9-her-review ...
//   node ../fill-karims-answers.mjs lateyear-16
//   node prepare-late-year.mjs karim      his first answer and her skills
//   ... film 10-his-review ...
//   node prepare-late-year.mjs syrine     Nadia keeps Syrine's rating: six left to check
//   node prepare-late-year.mjs look       only reads: where the copy stands
import { as } from "../demo-presets/client.mjs";
const copy = process.env.LATEYEAR ?? "lateyear-16", me = who => as(`${who}@${copy}.tms-consult.test`), P = "/api/performance", step = process.argv[2];
const need = (ok, why) => { if (!ok) throw new Error(why); };
const nadia = me("nadia.ferjani"), cycle = (await nadia.get(`${P}/context`)).selected, year = () => nadia.get(`${P}/cycles/${cycle.id}/year`);
const herReview = async () => { const own = (await me("yasmine.hamdi").get(`${P}/reviews/workspace?cycle=${cycle.id}`)).own; need(own?.reviewId, "Her review isn't open yet"); return own.reviewId; };
const round = async () => { const y = await year(), id = y.review?.roundId ?? y.nextMove?.roundId; need(id, "No review round"); return `${P}/review-rounds/${id}/calibration`; };

if (step === "open") {
  const y = await year(); need(y.nextMove?.kind === "launchRound" && y.nextMove.canMove, "The reviews can't be opened now: " + JSON.stringify(y.nextMove?.kind));
  await nadia.post(`${P}/cycles/${cycle.id}/move-on`, { expectedVersion: y.version, to: "Review" }); console.log("reviews open;", (await year()).phase);
} else if (step === "yasmine") {
  const her = me("yasmine.hamdi"), id = await herReview(), r = await her.get(`${P}/reviews/${id}`); need(r.canEditSelfAssessment, "Her self-review is already sent");
  const RATE = { "Technical Rigour": "Exceptional", "Safety First": "Effective", "Client Communication": "Strong" }, level = l => { const v = r.ratingScale.find(s => s.label === l)?.value; need(v != null, "No level " + l); return v; };
  await her.put(`${P}/reviews/${id}/self-assessment`, { expectedVersion: r.version, summary: r.selfAssessment?.summary ?? "", overallRating: level("Strong"), potential: null,
    items: r.items.map(i => i.kind === "Objective" ? { kind: i.kind, itemId: i.itemId, grade: i.selfGrade ?? null, gradeReason: i.selfGradeReason ?? null, reflection: /website/i.test(i.title) ? null : i.selfReflection ?? null } : { kind: i.kind, itemId: i.itemId, rating: level(RATE[i.title]) }),
    answers: r.questions.filter(q => q.audience === "Person").map(q => ({ questionId: q.questionId, text: q.selfAnswer ?? (/learn/i.test(q.text) ? "Web design. Karim asked HR for a course, and I'd like to start it early next year." : null), citations: q.selfCitations?.length ? q.selfCitations : null })) });
  const a = await her.get(`${P}/reviews/${id}`), left = [...a.items.filter(i => i.kind === "Objective" ? !i.selfReflection : i.selfRating == null).map(i => i.title), ...a.questions.filter(q => q.audience === "Person" && !q.selfAnswer).map(q => q.text)];
  console.log("left for the film:", left.join(" | ")); need(left.length === 1 && /website/i.test(left[0]), "Only the website goal should be left");
} else if (step === "karim") {
  const his = me("karim.belhadj"), id = await herReview(), r = await his.get(`${P}/reviews/${id}`); need(r.canEditManagerAssessment, "Karim can't write yet, or has sent it");
  const RATE = { "Technical Rigour": "Exceptional", "Safety First": "Effective", "Client Communication": "Strong" }, level = l => r.ratingScale.find(s => s.label === l).value;
  await his.put(`${P}/reviews/${id}/manager-assessment`, { expectedVersion: r.version, summary: r.managerAssessment?.summary ?? "", overallRating: null, potential: null,
    items: r.items.map(i => i.kind === "Objective" ? { kind: i.kind, itemId: i.itemId, grade: i.managerGrade ?? null, gradeReason: i.managerGradeReason ?? null } : { kind: i.kind, itemId: i.itemId, rating: level(RATE[i.title]) }),
    answers: r.questions.filter(q => q.audience === "Manager").map(q => ({ questionId: q.questionId, text: q.managerAnswer ?? (/keep doing/.test(q.text) ? "Asking for advice early. Ines's idea made the website better before it went live." : null), citations: null })) });
  const a = await his.get(`${P}/reviews/${id}`); need(a.questions.filter(q => q.audience === "Manager").every(q => q.managerAnswer), "An answer of his is still empty"); console.log("left for the film: overall, potential, send");
} else if (step === "syrine") {
  const at = await round(), c = await nadia.get(at), s = c.flagged.find(f => /^Syrine/.test(f.name)); need(s && !s.decision, "Syrine isn't waiting for a check"); need(c.flagged.length === 7 && c.flagged.every(f => !f.decision), "Not the seven untouched ratings");
  await nadia.put(`${at}/subjects/${s.reviewId}/decision`, { rating: s.rating, reason: null, expectedVersion: s.version }); console.log("left to check:", (await nadia.get(at)).flagged.filter(f => !f.decision).map(f => f.name).join(", "));
} else if (step === "look") {
  const y = await year(); console.log("phase", y.phase, "| next:", y.nextMove?.kind, y.nextMove?.affected, y.nextMove?.blocker ?? "", "| to settle:", y.reviewersToSettle?.people ?? 0);
  if (y.review || y.nextMove?.release) { const c = await nadia.get(await round()); console.log("to check:", c.flagged.map(f => `${f.name} ${f.rating} (${f.flag.kind}, by ${f.reviewerName})${f.decision ? " decided" : ""}`).join("; "), "| ready", c.ready.count, "writing", c.writing.count, "released", c.released); }
} else throw new Error("open, yasmine, karim, syrine or look?");
