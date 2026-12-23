// The walkthrough's company from ../demo-company.json (B-566): its name, units and people, and `P`, the story's cast by
// role (an index into the roster). Nothing else names the company.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const COMPANY = JSON.parse(fs.readFileSync(path.join(here, "..", "demo-company.json"), "utf8"));

const ROLE_KEYS = { admin: "ADMIN", director: "DIRECTOR", manager: "MANAGER", generous: "GENEROUS", employee: "EMPLOYEE", peerA: "PEER_A", peerB: "PEER_B", peerC: "PEER_C", moved: "MOVED", seconded: "SECONDED" };
export const P = Object.fromEntries(COMPANY.people.filter((p) => p.role).map((p) => [ROLE_KEYS[p.role], p.index]));
for (const key of Object.values(ROLE_KEYS)) if (!P[key]) throw new Error(`demo-company.json has nobody with the ${key} role.`);

/** What each role does in the story, for the manifest and the build's printout. */
export const ROLE_ACCESS = {
  admin: "Tenant administrator, HR, manager", manager: "Manager (reviews the employee)", generous: "Manager, rates generously",
  director: "Director, manager of both managers", employee: "Employee", peerA: "Employee (peer)", peerB: "Employee (peer)", peerC: "Employee (peer)",
  moved: "Employee (moves to the generous manager's team in chapter 2)",
  seconded: "Manager, seconded to a client: left out of the year at launch (3.1)",
};
