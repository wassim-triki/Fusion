// Accounts for everyone in a preset, through the product flows only: Core HR access activation sends the Identity
// invitation, the invitation is read from Mailpit and accepted with the local password. Managers get the Manager
// baseline.
import { PASSWORD, as, send, inviteToken } from "./client.mjs";
import { P } from "./company-data.mjs";

const ensure = (condition, message) => { if (!condition) throw new Error(message); };

async function activate(hr, person, baseline, accept = true) {
  const activation = await hr.post(`/api/corehr/workforce/access-subjects/${person.employeeId}/activate`,
    { employeeId: person.employeeId, baseline, expectedVersion: 0 });
  ensure(activation.outcome === "Ok", `Activation of ${person.name}: ${JSON.stringify(activation)}`);
  if (!accept) return;
  const invitation = await inviteToken(person.email, 40);
  await send(null, "POST", `/api/identity/invites/${encodeURIComponent(invitation.token)}/accept`,
    { firstName: person.firstName, lastName: person.lastName, password: PASSWORD });
  await as(person.email).auth();
}

/**
 * Activates every person but the HR administrator (already in), five at a time. The last `open` people who are neither
 * in the cast nor a manager are invited but never accept, so a few invitations stay open (B-673).
 */
export async function activateEveryone(people, log, open = 0) {
  const hr = as(people[P.ADMIN - 1].email);
  const managers = new Set(people.map((p) => p.managerIndex).filter(Boolean));
  const queue = people.filter((p) => p.index !== P.ADMIN);
  const quiet = queue.filter((p) => !p.role && !managers.has(p.index));
  const pending = new Set((open ? quiet.slice(-open) : []).map((p) => p.index));
  let done = 0;
  const worker = async () => {
    for (let person = queue.shift(); person; person = queue.shift()) {
      await activate(hr, person, managers.has(person.index) ? "Manager" : "Employee", !pending.has(person.index));
      if (++done % 20 === 0) log(`${done} accounts activated`);
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  log(`${done + 1 - pending.size} accounts active (the administrator included), ${pending.size} invitations left open`);
}
