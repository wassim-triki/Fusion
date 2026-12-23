# Who is who: the names used everywhere (user, 2026-12-22)
For the report, the presentation, the demo and the diagrams. The app already uses these words.

Four different things, never mixed:
- **Person**: someone in the company (Karim Belhadj).
- **Job**: what they are employed as. Gives no access by itself.
- **Role**: a set of permissions in Fusion. One person can hold several.
- **Actor**: whoever is using Fusion in a use case diagram, named after the role.
Reviewer, peer and author are none of these: the part someone plays in one review or one piece of feedback. Only on links in class diagrams, never actors.

| Actor | Role in the app | French | Who |
|---|---|---|---|
| Employee | Employees | Employé | everyone in the company |
| Manager | Managers | Manager | anyone with a team, automatically |
| HR | HR | RH | chosen people, or a rule; looks after everyone's records |
| Administrator | Administrators | Administrateur | roles, settings and brand, and everything HR can do |
| Platform Administrator | none, outside any company | Administrateur de la plateforme | opens companies, chooses their modules |

- Not used: HR Officer ("officer" does not land on a French-speaking audience), HR Manager, HR administrator, Company Administrator, EY Platform Administrator.
- In a sentence: "HR approves the change", "someone from HR"; never "the HR".
- HR and Administrator stay two actors (user: "keep both"): HR cannot change roles or the brand, so the people who handle records cannot give themselves more access.
- On stage there are four people: the platform administrator, Nadia, Karim, Yasmine. Nadia is always "Nadia, the administrator"; she does the HR work because an administrator can. Nobody signs in as HR; the Roles page shows who holds it (Oussama Ben Ali and others, by the HR Operations rule).
- Say company and role. `Tenant` and `AccessProfile` are the code's names: class diagrams only, explained once. **Exception, the report:** "tenant" may stay in its text, explained once (user, 2026-12-22: "Tenants was not a problem. It can stay.").
- To align by the report session: `rapport/style.md`'s terms table (older) still says HR specialist, tenant administrator, and tenant or client organisation instead of company. This file is the newer decision.
