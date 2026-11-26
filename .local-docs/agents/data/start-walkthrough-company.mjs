// Act 1 without its first beat: the company (demo-company.json) opened by the platform admin through the product API,
// with Performance on, and nothing else. Its HR administrator has only the invitation in Mailpit; accepting it is the
// next beat. Prints the company, its email domain (for make-walkthrough-import-files.mjs) and the invitation link.
// Run: node .local-docs/agents/data/start-walkthrough-company.mjs [domain]   (needs the stack and Mailpit)
//      node .local-docs/agents/data/start-walkthrough-company.mjs --link <admin email>   (reprints the invitation link)
import crypto from "node:crypto";
import { as, sleep } from "./demo-presets/client.mjs";
import { PLATFORM_ADMIN, emailFor } from "./demo-presets/foundation.mjs";
import { COMPANY } from "./demo-presets/company-data.mjs";

async function invitationLink(email) {
  for (let i = 0; i < 20; i++) {
    const list = await (await fetch(`http://localhost:8025/api/v1/search?query=to:${encodeURIComponent(email)}`)).json();
    const id = list.messages?.[0]?.ID;
    if (id) {
      const mail = await (await fetch(`http://localhost:8025/api/v1/message/${id}`)).json();
      const link = (mail.Text ?? "").match(/https?:\/\/localhost:3000\/[^\s"<>)]+/)?.[0];
      if (link) return link;
    }
    await sleep(1000);
  }
  throw new Error(`No invitation link reached Mailpit for ${email}`);
}

if (process.argv[2] === "--link") {
  console.log(await invitationLink(process.argv[3]));
  process.exit(0);
}

const stamp = new Date().toISOString().slice(0, 16).replace(/\D/g, "");
const domain = process.argv[2] ?? `act1-${stamp}.${COMPANY.domain}`;
const admin = COMPANY.people.find((p) => p.role === "admin");
const adminEmail = emailFor(admin.first, admin.last, domain);

// The company's own name: names are unique, so `demo-preset.mjs front` must not have given it to a preset copy.
const provisioned = await as(PLATFORM_ADMIN).post("/api/identity/platform-admin/tenants", {
  name: COMPANY.name, locale: "en-US", timeZone: "Africa/Tunis", industry: COMPANY.industry, modules: ["Performance"],
  administratorEmail: adminEmail, administratorFirstName: admin.first, administratorLastName: admin.last,
  idempotencyKey: `walkthrough-${crypto.randomUUID()}`,
});
const tenantId = provisioned?.tenantId ?? provisioned?.id;
if (!tenantId) throw new Error(`Provisioning failed: ${JSON.stringify(provisioned)}`);

console.log(JSON.stringify({ company: COMPANY.name, tenantId, domain, administrator: adminEmail, invitation: await invitationLink(adminEmail) }, null, 2));
