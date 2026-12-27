// Puts the `fresh` demo copy where a company stands right after its import, for a rehearsal of core-1's settings, invitations and
// Karim's arrival: HR held by nobody, no approval, no Skills field, Microsoft off. Only ever a demo copy; put it back with
// node ../demo-copy.mjs restore fresh. Use: node rehearse-core-1.mjs [fresh-16]
import { as } from "../demo-presets/client.mjs";
const domain = (process.argv[2] ?? "fresh-16"); if (!/^fresh-\d+$/.test(domain)) throw new Error("only a fresh demo copy");
const nadia = as(`nadia.ferjani@${domain}.tms-consult.test`), list = "/api/identity/core-access/roles", { roles } = await nadia.get(list);
const { role } = await nadia.get(`${list}/${roles.find((r) => r.name === "HR").id}`), at = (s) => ({ headers: { "If-Match": `"${s.version}"` } });
await nadia.put(`${list}/${role.id}`, { name: role.name, description: role.description, cells: role.cells.map((c) => (c.areaId === "signin" ? { ...c, level: "change" } : c)), conditions: [], chosenUserIds: [], holderKind: "chosen" }, at(role)); console.log("HR: nobody, changes sign-in");
await nadia.put("/api/corehr/changes/approvals", { required: [] }); console.log("approvals: none");
const f = await nadia.get("/api/corehr/settings/fields"); console.log("fields:", f.fields.map((x) => x.key).join(" "));
await nadia.put("/api/corehr/settings/fields", { fields: f.fields.filter((x) => x.galleryKey !== "skills" && !/skills/i.test(x.label)).map(({ builtIn, sourceKey, ...x }) => x) }, f.version == null ? undefined : { headers: { "If-Match": `"${f.version}"` } }); console.log("Skills: gone");
await nadia.put("/api/identity/sso/settings/providers", { allowMicrosoft: false, allowGoogle: false }); console.log("Microsoft: off");
const ai = await nadia.get("/api/performance/settings"); await nadia.put("/api/performance/settings", { ...ai, aiGoalSuggestionsEnabled: false, aiReviewDraftsEnabled: false, expectedVersion: ai.version }); console.log("Suggested goals and Review drafts: off");
const { people } = await nadia.get("/api/corehr/employees/people/directory"), leads = new Set(people.map((p) => p.managerName ?? p.manager?.name));
console.log("could join:", people.filter((p) => p.signIn?.state === "Invited" && leads.has(p.displayName)).slice(0, 6).map((p) => p.workEmail.split("@")[0]).join(" ") || "nobody who leads a team");
