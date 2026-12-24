# B-546 A company's own Microsoft sign-in

Written 2026-12-23 from the sign-on code and Microsoft's current pages. Preparation only: nothing created, connected or tested yet. The repository is public: no directory id, application id, secret or real contact in here.

**PARKED 2026-12-23** by the user, at step A1: no free directory could be opened. Not tried: Google as a company's provider.

**Asked:** user, 2026-12-23: "live demo it within the hosted company and go with single sign-on since basic sign-on is there's nothing to show there", then "Okay, let's set up this [...] sign on thing."
**Goal:** TMS Consult's people sign in to Fusion with TMS Consult's own Microsoft, for real, on the hosted app. Password stays as the backup.
**Scene, proposed by Fusion 1, not confirmed by the user:** chapter 2 opens with Karim Belhadj, the manager, on `fresh`: Continue with Microsoft.

## How it works, in four sentences
- Microsoft Entra is the list of a company's work accounts. That list is called a directory.
- We make a directory for our made-up company, with 2 or 3 made-up employees in it.
- Karim clicks Continue with Microsoft, Microsoft checks his password, and sends Fusion a signed note saying who he is.
- Fusion accepts the note only if it comes from that company's directory and the email is in a domain the company has proved it owns. Fusion never sees the Microsoft password.

## What the code needs (read, not run)
- **Connection** (Settings › Sign-in, by the HR administrator, who confirms their password): a name for the button, directory id, application id, client secret.
- **Order Fusion imposes:** connection, test sign-in by an administrator, then the button shows. Domain added, then proved by a TXT record at `_fusion-challenge.<email domain>`. Without the proved domain nobody but the test gets in.
- **Return address:** `<Fusion>/api/identity/sso/callback/c/<connection>`. The connection's id comes from the company's, so the same company has the same path on the laptop and the server, and a rebuilt copy has a new one. Settings shows it with a copy button. Register both `http://localhost:3000/...` and `https://app.fusionhr.app/...`, type Web.
- **In Microsoft's note:** who signed it, for which application, the directory id, the person's permanent id, and `email` or else the user name. A guest from another directory is refused. No optional claims to configure: those are only for the general Microsoft button.
- **First sign-in** matches the exact email and links the account. Later ones use Microsoft's permanent id.
- **Laptop trap:** in Development, company connections go to the built-in made-up Microsoft. For the real one, Identity must start with `Sso__EntraBase=https://login.microsoftonline.com`. It should pass through from the terminal that runs `stack.ps1` (read in the script, not tried). While it is set, laptop companies connected to the made-up Microsoft can't use it. The server already uses the real one.
- **Copying the database to the server** should bring the connection, its secret, the proved domain and the links with it: the key that locks the secret is in Identity's own database. To be proved at the copy.

## Microsoft, checked 2026-12-23
| Question | Answer | Source |
| --- | --- | --- |
| How to get a directory where you are administrator | Sign up for an Azure free account. A free directory can't create further ones from the admin center: that is for paying customers. The person who signs up for a directory is its Global Administrator. | [create](https://learn.microsoft.com/en-us/entra/fundamentals/create-new-tenant), [roles](https://learn.microsoft.com/en-us/azure/role-based-access-control/rbac-and-directory-admin-roles) |
| Card | Yes: phone number and a credit or debit card, not prepaid. A temporary hold of about 1 dollar, then removed. | [Azure account](https://azure.microsoft.com/en-us/pricing/purchase-options/azure-account) |
| Cost | Nothing unless the person chooses to move to pay-as-you-go. We create no Azure resource, only the directory. | same, and [avoid charges](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/avoid-charges-free-account) |
| After 30 days | The free subscription is disabled. The directory remains ("the trusted instance remains"). | [subscriptions and directories](https://learn.microsoft.com/en-us/entra/fundamentals/how-subscriptions-associated-directory) |
| Unused directory | Can be blocked for inactivity, then deleted after 20 days. Microsoft doesn't say how long "inactive" is. Sign in every couple of weeks and check a week before the demo. | [inactive tenant](https://learn.microsoft.com/en-us/entra/fundamentals/inaccessible-tenant) |
| School account | Don't use it. A school account belongs to the school's directory, where the user isn't administrator. Our reading: no Microsoft page found that says it for the sign-up. | |
| Azure for Students | No card, but it must be verified with the school email. Whether it gives a separate directory is not documented, so it is the second choice, if the card is refused. | [offer](https://azure.microsoft.com/en-us/pricing/offers/ms-azr-0170p) |
| Microsoft 365 developer sandbox | Not for us: it needs a qualifying path such as a paid Visual Studio subscription. | [FAQ](https://learn.microsoft.com/en-us/office/developer-program/microsoft-365-developer-program-faq) |
| Domain | A domain is proved in one directory only. Once the root is proved, its subdomains are verified automatically. | [domains](https://learn.microsoft.com/en-us/entra/identity/users/domains-manage) |
| Return addresses | https, except `localhost`. | [redirect](https://learn.microsoft.com/en-us/entra/identity-platform/reply-url) |
| Client secret | Shown once, lasts 24 months at most. | [credentials](https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-credentials) |
| Second factor | On by default in a new directory, enforced after 24 hours: every person has to register one. | [security defaults](https://learn.microsoft.com/en-us/entra/fundamentals/security-defaults) |

Not documented in so many words: that the Azure free sign-up with a personal account creates its own directory. Step 1 ends by checking it on screen.

## The email domain: `tms.fusionhr.app`
- **In Microsoft:** prove `fusionhr.app` once, with one TXT record on the root. Then add `tms.fusionhr.app`, verified by itself. The same goes for any later one.
- **In Fusion:** prove only `tms.fusionhr.app`, for the `fresh` copy. No Fusion company claims the root.
- **Two Fusion companies can't share it.** One proved domain belongs to one company, and an email exists once across all companies. So only `fresh` changes; `planning`, `midyear` and `lateyear` keep `.test` and passwords.
- **A rebuild of `fresh`** takes the next one, `tms2.fusionhr.app`, unless the old copy is really deleted (retiring it keeps its emails). It also needs a new Fusion TXT, a new return address, and the new user names in the directory. So connect after the final build.
- **Never use a company's web address as the email domain.** Fusion's TXT record under it would stop the `*.fusionhr.app` record from covering that name, and the company's page would stop opening. `tms` is safe as long as no company has that address; TMS Consult's starts with `tms-consult`.
- Mail to these addresses goes nowhere real; Fusion's own emails stay in the test inbox.

## What Fusion 2 changes in its build (not done here)
1. `data/demo-preset.mjs` line 114: let `fresh` be built at a given email domain (for example `reset fresh --domain tms.fusionhr.app`). The default stays `<preset>-<n>.tms-consult.test`.
2. Refuse the build if that domain is already used by a built or retired copy in the manifest.
3. Nothing else for `fresh`: `add-planned-move.mjs` and `match-stage.mjs` read the domain from the manifest. `copy-competency-levels.mjs` line 9 writes `.tms-consult.test` itself, so it won't work to or from this copy until it reads the manifest too.
4. Demo map: the scene, once the user confirms it.
5. To look at: a copy is opened as "TMS Consult · <Label> · build <n>" and its web address comes from that first name, so Karim lands on `tms-consult-<label>-build-<n>.fusionhr.app`. It shows in the address bar.

## Steps

### A. Microsoft, once
1. **User:** the Azure free account with a personal Microsoft account, never the school's. Own card, own password, own acceptance of the terms. Then on `entra.microsoft.com`, Overview: the directory is their own and the role is Global Administrator.
2. **Fusion 5, after the user's yes:** the TXT record Microsoft shows, on `fusionhr.app`. **User** clicks Verify, then adds `tms.fusionhr.app` and, for practice, `try.fusionhr.app`.
3. **User, guided:** the people. Karim Belhadj, the manager, and Nadia Ferjani, the HR administrator, with exactly their Fusion emails; Yasmine Hamdi, the employee, if a third is wanted. Same people under `try.` for the practice.
4. **User, guided:** the application "Fusion": this directory only, one client secret (note its end date), `openid`, `email` and `profile` approved for everyone so no consent page shows on stage. Return addresses are added in B and C.
5. **User decides:** the second factor. Keep it, and each made-up person registers one beforehand on the user's phone. Or turn security defaults off in this directory, which leaves its accounts, the administrator's included, protected by their password alone. Recommended: keep it and see what the practice shows.

### B. Prove it on the laptop, on a small practice company
Needs the development stack, so ask Fusion 1 first (the packaged copy is up for Fusion 6).
1. **Fusion 5, after the user's yes:** a practice company at `try.fusionhr.app` (`start-walkthrough-company.mjs` takes a domain), Identity started with the real Microsoft address.
2. **User, as Nadia:** Settings › Sign-in, copies the return address into Microsoft, types the ids and the secret, runs the test.
3. **Fusion 5, after the user's yes:** Fusion's TXT record for `try.`. **User:** Check.
4. **Proved when:** Nadia signs in with Microsoft; someone in the directory with no Fusion account is refused; the password still works; the time from click to Home is noted.
5. Give the user the record to remove and ask before deleting the practice company.

### C. The real one
1. **Fusion 2, after the user's yes:** the final `fresh`, at `tms.fusionhr.app`.
2. As B2 and B3 on that copy, with both return addresses (localhost and `app.fusionhr.app`) and the TXT for `tms.`.
3. Karim signs in once on the laptop: first password change, second factor and "Stay signed in?" are then behind him.
4. Copy to the server (B-547; B-841, the limit on wrong passwords, comes before any data goes online).
5. **Proved when, on `https://app.fusionhr.app`:** Karim lands on his Home through Microsoft, Nadia too, a password still works. If the copied secret can't be read there, the user types it again in Settings › Sign-in.

### D. Before the demo
- A week before: sign in as each person, check the secret's end date.
- On stage, if Microsoft is slow or down: the same person's password.

## Open
- The scene itself, and whether Settings › Sign-in shows it connected in chapter 1. That company is made on stage, so it has no connection of its own: only the button to add one.
- Second factor kept or off (A5).
- The exact look of Microsoft's pages on stage: seen at B4.
