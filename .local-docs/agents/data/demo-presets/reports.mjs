// Nadia Ferjani's three saved reports on `lateyear` (B-775), saved through the product, for `reports-history.mjs` (the clean
// copy) and `meanwhile-lateyear.mjs` (once the reviews are open). Reports only takes columns that exist that day (403):
// Review once the year's reviews are open, Rating once results are out. So Ratings by department waits for the first and
// is saved without its Rating column until the second; the Rating filter appears on the page by itself (B-855).
// Safe to re-run: a report already there gets this definition again, for today, with the columns there are by then.

/** `hr` is Nadia's session (client.mjs). */
export async function saveReports(hr, log = console.log) {
  const today = new Date().toISOString().slice(0, 10);
  const roles = await hr.get("/api/corehr/reports/roles");
  const role = (name) => roles.find((r) => r.name === name)?.id ?? fail(`No ${name} role (have ${roles.map((r) => r.name).join(", ")}).`);
  const REPORTS = [
    { name: "Joined and left in 2025", was: "Who left in 2025", share: ["Managers"], definition: { measure: "joiners-leavers", groupBy: "division", mode: "range", from: "2025-01-01", to: "2025-12-31", interval: "year",
      filters: [], fields: ["name", "event", "on", "job", "division", "tenure"] } },
    { name: "Sfax today", share: ["HR"], definition: { measure: "headcount", groupBy: "unit", mode: "date", from: today, to: today, interval: "year",
      filters: [{ field: "place", values: ["Sfax"] }], fields: ["name", "unit", "job", "manager"] } },
    { name: "Ratings by department", share: [], definition: { measure: "headcount", groupBy: "division", mode: "date", from: today, to: today, interval: "year",
      filters: [{ field: "review", values: ["released"] }], fields: ["name", "division", "job", "rating", "review"] } },
  ];
  const saved = await hr.get("/api/corehr/reports");
  const columns = new Set((await hr.get("/api/corehr/reports/fields")).map((f) => f.key));
  for (const report of REPORTS) {
    if (report.definition.filters.some((f) => !columns.has(f.field))) { log(`"${report.name}" waits: the year's reviews aren't open yet. meanwhile-lateyear.mjs saves it once they are.`); continue; }
    const definition = { ...report.definition, fields: report.definition.fields.filter((f) => columns.has(f)) };
    const there = saved.find((s) => s.name === report.name || s.name === report.was);
    if (there) { await hr.put(`/api/corehr/reports/${there.id}`, { name: report.name, definition }); log(`"${report.name}" is already saved: definition brought up to date.`); continue; }
    const made = await hr.post("/api/corehr/reports", { name: report.name, definition });
    if (report.share.length) await hr.put(`/api/corehr/reports/${made.id}/share`, { roleIds: report.share.map(role) });
    log(`Saved "${report.name}"${report.share.length ? `, shared with ${report.share.join(", ")}` : ""}.`);
  }
}

function fail(message) { throw new Error(message); }
