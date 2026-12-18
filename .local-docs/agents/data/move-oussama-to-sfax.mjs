// Moves Oussama Gharbi to Fatma Dhieb's team on a built `lateyear` copy, so HR has someone to settle before reviews open
// (B-760). The preset does this on rebuild. Usage: node move-oussama-to-sfax.mjs
import { readFile } from "node:fs/promises";
import { teamChange } from "./demo-presets/moves.mjs";

const manifest = JSON.parse(await readFile(new URL("./demo-presets.local.json", import.meta.url), "utf8"));
const people = Object.values(manifest.presets.lateyear.employees).map((p) => ({ name: p.name, email: p.email, employeeId: p.id }));
const { person, manager } = await teamChange(people);
console.log(`${person} reports to ${manager} on ${manifest.presets.lateyear.domain}.`);
