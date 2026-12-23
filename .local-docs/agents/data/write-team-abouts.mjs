// Gives Karim Belhadj's team a few About lines, so Yasmine's "Meet your team" (B-794) shows people in their own words.
// Written by the company's HR admin through the product API. `node write-team-abouts.mjs <hr admin email> <joiner email>`
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { call, login } = require("../../../.agents/skills/fusion-dev/scripts/api.cjs");

const abouts = {
  "Karim Belhadj": "Welcome aboard. Let's get a coffee on your first Monday and plan your first month together.",
  "Fatma Dhieb": "Ask me anything about how we ship. I've been here long enough to know where things are.",
  "Ines Mejri": "Runner on weekends, keeper of the snacks drawer during the week.",
  "Anouar Daoud": "Happy to pair on your first ticket. Clean code and strong coffee.",
  "Oussama Gharbi": "Ping me anytime, no question is too small. I know where everything is.",
  "Mariem Ben Ali": "Football on Thursdays after work, you're in.",
};

const [admin, joiner] = process.argv.slice(2);
if (!admin || !joiner) throw new Error("Usage: node write-team-abouts.mjs <hr admin email> <joiner email>");

// The team as the joiner sees it on their Home, so the keys are the ones the page shows.
const welcome = (await call("GET", "/api/corehr/me/welcome", null, await login(joiner))).json?.data;
const people = [welcome.manager, ...welcome.teammates].filter(Boolean);
const token = await login(admin);
for (const [name, about] of Object.entries(abouts)) {
  const person = people.find((p) => p.displayName === name);
  if (!person) { console.log(`not on the team: ${name}`); continue; }
  const res = await call("PUT", `/api/corehr/employees/people/${encodeURIComponent(person.employeeKey)}/about`, { about }, token);
  console.log(`${res.status} ${name}`);
}
