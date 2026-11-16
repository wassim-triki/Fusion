// Gives a Carthage preset's people an About, so Ask Fusion's search by meaning has Core HR text to find (B-147 review,
// B-504). Written as the company's administrator through the product API; someone who already wrote one keeps theirs.
// Usage: node .local-docs/agents/data/ask-fusion-review-text.cjs [company-slug]   (default midyear-14)
const { call, login } = require(process.cwd() + "/.claude/skills/fusion-dev/scripts/api.cjs");

const slug = process.argv[2] || "midyear-14";
const ABOUTS = {
  "Aicha Bouazizi": "Backend engineer on the payments release. I like long hikes in Zaghouan on weekends and I'm learning Japanese. Ask me about database tuning.",
  "Mariam Gharbi": "I lead the platform team. My door is open for anything about workload, career growth or the release plan. Weekend runner, bad at chess.",
  "Amira Khelifi": "Engineering director. I care about mentoring new managers and keeping teams small. Coffee is the fastest way to get my attention.",
  "Omar Mansour": "VP Engineering. Previously built the mobile app from scratch. I coach the five-a-side football team on Thursdays.",
};

(async () => {
  const token = await login(`amira.khelifi@${slug}.example.test`);
  for (const [name, about] of Object.entries(ABOUTS)) {
    const found = await call("GET", `/api/corehr/search?q=${encodeURIComponent(name)}`, null, token);
    const person = (found.json?.data?.people || []).find((p) => p.displayName === name);
    if (!person) { console.log(`${name}: not in ${slug}, skipped`); continue; }
    const profile = await call("GET", `/api/corehr/employees/people/${person.employeeKey}`, null, token);
    const current = profile.json?.data?.about ?? profile.json?.data?.personal?.about ?? profile.json?.data?.identity?.about;
    if (current) { console.log(`${name}: already has an About, kept`); continue; }
    const r = await call("PUT", `/api/corehr/employees/people/${person.employeeKey}/about`, { about }, token);
    console.log(`${name}: ${r.status}`);
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
