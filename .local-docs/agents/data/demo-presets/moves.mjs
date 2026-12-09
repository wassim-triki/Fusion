// Chapter 3.3's people changes (B-673): a joiner hired into the manager's team after the year started, and one of the
// generous manager's people whose last day is the build day, through Core HR as the HR administrator on the real clock
// (Core HR takes no change in the past). Performance's hourly scan (YearJoiners) adds the joiner to the year within the
// hour and takes the leaver out of it from the next day: build `midyear` the day before it is shown.
import { as } from "./client.mjs";
import { P } from "./company-data.mjs";
import { addDays, ymd } from "./year.mjs";

const JOINER = { firstName: "Selim", lastName: "Haddad", title: "Structural Engineer" };

/** Returns what was done, for the build's log and manifest. */
export async function joinerAndLeaver(people, D) {
  const byIndex = (i) => people.find((p) => p.index === i);
  const hr = as(byIndex(P.ADMIN).email);
  const manager = (await as(byIndex(P.MANAGER).email).get("/api/corehr/workforce/me")).employee;
  const jobs = await hr.get("/api/corehr/catalog/jobs");
  const job = jobs.find((j) => !j.isRetired && j.title === JOINER.title) ?? jobs.find((j) => !j.isRetired && j.name === JOINER.title);
  if (!job) throw new Error(`No ${JOINER.title} job in the catalog.`);
  const places = await hr.get("/api/corehr/catalog/places");
  const place = (places.items ?? places).find((p) => /tunis/i.test(p.name));
  if (!place) throw new Error("No Tunis place in the catalog.");
  // A start in the past is an existing employee in Core HR (a hire starts today or later).
  const start = `${ymd(addDays(D, -21))}T00:00:00Z`;
  const hired = await hr.post("/api/corehr/employees/add-existing", {
    firstName: JOINER.firstName, lastName: JOINER.lastName, employeeNumberMode: "Generated", employmentStart: start, workDetailsEffectiveFrom: start,
    orgUnitId: manager.orgUnit.orgUnitId, jobId: job.id, placeId: place.id, primaryManagerEmployeeId: manager.employeeId,
  });

  // The generous manager's last report who isn't in the cast leaves (nobody reports to them).
  const leaver = people.filter((p) => p.managerIndex === P.GENEROUS && !p.role && !people.some((q) => q.managerIndex === p.index)).at(-1);
  const key = `E-${leaver.employeeId.replaceAll("-", "").toUpperCase()}`;
  await hr.post(`/api/corehr/employees/people/${key}/changes/end-employment`, {
    lastDay: `${ymd(D)}T00:00:00Z`, note: "Moved abroad.",
  });
  return { joiner: `${JOINER.firstName} ${JOINER.lastName}`, joinerKey: hired.employeeKey, leaver: leaver.name };
}
