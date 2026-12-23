// B-807: three weeks of a company using Fusion, so the people side reads lived in (user 2026-12-21: "the page is waaaay
// too empty"): Karim's team and the cast wrote a line about themselves, and praise went around them over the last three
// weeks (Performance takes the demo clock, so each praise lands on its own day). Through the product API, as each person.
import { as, clock, at } from "./client.mjs";

const ABOUT = [
  "I build the tools our engineers use on site. Ask me about offline sync.",
  "Mobile apps for the field teams. Weekends: mountain bike, Zaghouan if the weather holds.",
  "QA by trade, curious by habit. I break things so clients don't have to.",
  "Back-end and data. I like boring systems that never wake anyone up.",
  "Joined from a start-up in Sousse. Happy to pair on anything React.",
  "Design Software since 2021. Coffee first, then code reviews.",
  "I care about tests, clear tickets and good lunches.",
  "Field apps, maps and GPS. If it runs on a phone on a site, I have probably touched it.",
  "Front-end, accessibility, and the occasional chess game at lunch.",
  "Ex-civil engineer turned developer. I translate between the two worlds.",
  "Building our design calculation tools. Long runs on Sunday mornings.",
  "API and integrations. Ask me before you add another spreadsheet.",
  "New-ish here, learning fast. Thanks for the warm welcome.",
  "Mostly Kotlin these days. Always up for a code review.",
];
const CAST_ABOUT = {
  "Karim Belhadj": "I lead Software Engineering in Buildings: the design tools and the field apps. My door is open, my calendar too.",
  "Nadia Ferjani": "Head of People. Here for anything from your first day to your next step.",
  "Mourad Chebbi": "Director of Buildings. Twenty years of structures, now proud of our software too.",
  "Yasmine Hamdi": "Software engineer on Design Software. I like clean code and cleaner coffee.",
  "Fatma Dhieb": "I lead Mobile and Field Apps. If it's used on a site, we build it.",
  "Thomas Lefèvre": "MEP Engineering Manager. From Lyon, in Tunis since 2019.",
};
const PRAISE = [
  "Shipped the offline mode two days early, and the site teams noticed straight away.",
  "Thank you for staying on the client call until it was solved. Calm and clear the whole time.",
  "The new onboarding guide for the field app is great. Three new users were set up without a single question.",
  "Your code review caught a nasty bug before release. Thorough and kind, as always.",
  "Thanks for the demo to the Sfax team. They left wanting to use it tomorrow.",
  "You picked up the sync issue on a Friday evening and had it fixed by Monday morning. Thank you.",
  "The release notes were the clearest we have had. Even the directors read them.",
  "Great pairing session on the calculation engine. I learned a lot.",
  "Thank you for welcoming the new joiners so warmly this month.",
  "The site visit went perfectly thanks to your preparation.",
  "Clean handover of the GPS module. Nobody had to ask you a single question.",
  "You turned a messy backlog into a plan we all understand. Thank you.",
  "The accessibility fixes made the app usable for everyone on site. Great work.",
  "Thanks for jumping in on the client bug. Fast, careful and calm.",
];
const key = (id) => `E-${id.replaceAll("-", "").toUpperCase()}`;

export async function applyLife(employees, log) {
  const byName = new Map(Object.values(employees).map((p) => [p.name, p]));
  const karim = byName.get("Karim Belhadj");
  const welcome = await as(karim.email).get("/api/corehr/me/welcome");
  const team = welcome.reports.map((r) => [...byName.values()].find((p) => p.name === r.displayName)).filter(Boolean);

  let about = 0;
  const writes = [...team.map((p, i) => [p, ABOUT[i % ABOUT.length]]), ...Object.entries(CAST_ABOUT).map(([n, text]) => [byName.get(n), text])];
  for (const [person, text] of writes) {
    if (!person) continue;
    try { await as(person.email).put(`/api/corehr/employees/people/${key(person.id)}/about`, { about: text }); about++; } catch { /* can't sign in */ }
  }

  const { values } = await as(byName.get("Nadia Ferjani").email).get("/api/performance/settings/values");
  const circle = [karim, ...team, byName.get("Mourad Chebbi"), byName.get("Nadia Ferjani"), byName.get("Thomas Lefèvre")].filter(Boolean);
  const today = new Date();
  let praise = 0;
  for (let k = 0; k < PRAISE.length; k++) {
    const giver = circle[(k * 5 + 1) % circle.length];
    const receiver = circle[(k * 3 + 2) % circle.length] === giver ? circle[(k * 3 + 3) % circle.length] : circle[(k * 3 + 2) % circle.length];
    const daysAgo = 20 - Math.round((k * 19) / PRAISE.length);
    clock.set(at(today, -daysAgo, 9 + (k % 7), 10 + (k * 7) % 45));
    try {
      await as(giver.email).post("/api/performance/praise", {
        id: crypto.randomUUID(), recipientEmployeeIds: [receiver.id], valueId: values[k % values.length].id, message: PRAISE[k],
      });
      praise++;
    } catch (error) { log(`praise ${giver.name} → ${receiver.name}: ${error.message}`); }
  }
  clock.set(null);
  log(`life: ${about} people wrote about themselves, ${praise} praise in the last three weeks`);
}
