// Accounts for everyone in a preset, through the product flows only: Core HR access activation sends the Identity
// invitation, the invitation is read from Mailpit and accepted with the local password. Managers get the Manager
// baseline.
import { PASSWORD, as, send, inviteToken } from "./client.mjs";
import { P } from "./company-data.mjs";

const ensure = (condition, message) => { if (!condition) throw new Error(message); };

async function activate(hr, person, baseline) {
  const activation = await hr.post(`/api/corehr/workforce/access-subjects/${person.employeeId}/activate`,
    { employeeId: person.employeeId, baseline, expectedVersion: 0 });
  ensure(activation.outcome === "Ok", `Activation of ${person.name}: ${JSON.stringify(activation)}`);
  const invitation = await inviteToken(person.email, 40);
  await send(null, "POST", `/api/identity/invites/${encodeURIComponent(invitation.token)}/accept`,
    { firstName: person.firstName, lastName: person.lastName, password: PASSWORD });
  await as(person.email).auth();
}

/** Activates every person but the HR administrator (already in), five at a time. */
export async function activateEveryone(people, log) {
  const hr = as(people[P.ADMIN - 1].email);
  const managers = new Set(people.map((p) => p.managerIndex).filter(Boolean));
  const queue = people.filter((p) => p.index !== P.ADMIN);
  let done = 0;
  const worker = async () => {
    for (let person = queue.shift(); person; person = queue.shift()) {
      await activate(hr, person, managers.has(person.index) ? "Manager" : "Employee");
      if (++done % 20 === 0) log(`${done} accounts activated`);
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  log(`${done + 1} accounts active (everyone, the administrator included)`);
}
