// Adds chapter 2's other planned change (Salma Daoud to Walid Jebri's team, three weeks out) to a built `fresh` copy, so
// Organization's Plan shows more than Yasmine's move. `fresh` builds do this themselves. Usage: node add-planned-move.mjs
import { readFile } from "node:fs/promises";
import { plannedMove } from "./demo-presets/moves.mjs";

const manifest = JSON.parse(await readFile(new URL("./demo-presets.local.json", import.meta.url), "utf8"));
const people = Object.values(manifest.presets.fresh.employees).map((p) => ({ name: p.name, email: p.email, employeeId: p.id }));
const { person, manager, day } = await plannedMove(people);
console.log(`${person} moves to ${manager}'s team on ${day}, on ${manifest.presets.fresh.domain}.`);
