# Defence: questions and answers

Three lines at most per question (user: "keep it compact, it will hold plenty more"). ✓ = the user likes it. Checked in the code 2026-12-22.

**For now this is a notebook, not the defence** (user, 2026-12-22): the defence is drafted once the report is done. While working on the report, add facts worth mentioning as they come up (what is used, how it works, why), with no question-writing rounds. Many belong in the talk or the report itself, not only in an answer.

**What the jury mostly asks** (user, 2026-12-22): simple, regular questions, not deep technical ones. "What is a JWT?", "Why that instead of something else?", "What AI is used, and how does it work?" So for each technology: what it is in one sentence, then why this one and not the usual alternative. The why is a need of Fusion with an example, never "it's the standard", "it's new" or "it's what people do" (user: "those are not real answers"). Weak points and internals stay in *If pushed*.
To prepare, when the defence is drafted: microservices or one application · a gateway · micro-frontends · Next.js · .NET · PostgreSQL or MongoDB · REST · single sign-on · authentication and authorization · multi-tenant · the AI model · Scrum or how the work was organised · how it was tested.

**Why separate apps?** ✓
A module is the unit of the product: EY turns them on per company. Each is one piece (app, service, database), so Performance can change or go down and Core HR keeps working.
*If pushed:* a setting could hide a module, not update or stop it alone. Cost: a page reload between modules. Not both ways: Performance needs Core HR.

**Why a separate Platform app?**
Different users: EY staff managing client companies, not a company's employees. That role gives no access to a client's HR data.
*Careful:* Identity enforces this on the server, not the split.

**What is a JWT?**
A small signed text the server gives you when you sign in. It says who you are, your company and what you may do, and the browser sends it with every request.

**Why JWT and not sessions?** ✓ (built on the textbook answer the user found and prefers: stateless, scales, user's details inside)
Fusion is made of microservices, and JWT is stateless: the user's details are in the signed token, so no service has to store who is signed in. Any service, or any copy of one, can handle the request, so it's easier to scale.
*Don't say* "no database lookup on every request": the Gateway asks Identity on every request, which reads its database (checked 2026-12-22, no cache). *If asked why:* to cut access at once, since a JWT alone stays valid until it expires.
*Don't say* it has been scaled: not hosted, no load test. The design allows it.
The user wants the known textbook reason first, in plain words, then only what is specific to Fusion. Earlier attempts to invent a cleverer reason all failed.

**How do people sign in?**
Email and password (stored only as a hash), or single sign-on with Microsoft, Google or the company's own provider (OpenID Connect). Both give the same token, valid 60 minutes.
*Weak points, only if asked:* no two-factor of our own, no limit on password attempts yet, token kept in localStorage.

**What if one service is compromised?** (also in the report, beside the secured-request sequence)
Only Identity can sign a user's token; the others can only check it.
It signs with a private key that only it holds (RS256); the others have the public key, which can check a signature but not make one. Tested 2026-12-22 on every service: a token signed any other way, or not signed, is refused (401).

**What if Identity goes down?**
Signed-in requests are refused, on purpose: access can be withdrawn before a token expires. It is a single point of failure.

**What keeps companies apart?**
A filter on reads, a check on writes, and tests that try to cross. In the services, not in PostgreSQL.

**Does it scale?**
Don't claim it: not hosted, no load test.

## Importing a company (activity diagram)

The kind the user wants (2026-12-22): what is used, how it works, and why. Rejected: what the diagram already shows, and edge cases of transactions and concurrency.

**What AI is used, and why?**
Google's Gemini (`gemini-3.5-flash-lite`), a small fast language model called over its API. If it can't answer, Groq running `gpt-oss-120b` takes over.
*Why:* both have a free tier and understand French and Arabic headers. The model is a setting, so a company could use a paid one without code changes.

**How does Fusion know what each column means?**
Fusion has a built-in list of column names HR files often use, in English and French, and the field each one stands for. "Poste" is on it, so that column is the job title. No AI needed.

**And when the name isn't on the list?**
Fusion asks the AI. Example: "Affectation" isn't on the list. Fusion sends that name and the possible fields (unit, manager, place...), and the AI answers "unit". HR then sees "Is Affectation the unit?" and says yes or no.
*What it sees of the data:* the name does most of the work. The values are masked ("Tunis" is "aaaaa"), which only helps for things with a clear form: dates, emails, phone or ID numbers. Fusion also says how often values repeat: units repeat, employee numbers don't.
*Why mask, then:* mainly privacy. We accept a less certain answer, because HR confirms it. *Careful:* to group jobs into families, it receives the real job titles.

**Why use AI there, and not everywhere?**
Every company names its columns differently, so no fixed list covers them all. But a list is instant, free and always gives the same answer, so it goes first and the AI gets only what is left.

**How is the file read?**
On the server: Open XML SDK for Excel, CsvHelper for CSV. No Excel needed. Size, rows and columns are limited.

**How does it find a misspelled manager?**
Levenshtein distance: the number of letters to change to turn one name into another. The closest name, if at least 60% similar, is suggested; HR decides.
*Why not AI:* it is simple, exact and names never leave Fusion.

**How are the people created, and why in batches?**
A background worker adds them 25 at a time, each batch in one PostgreSQL transaction with a record of the progress.
*Why:* the page can be closed, progress shows, and a stopped import continues where it left off.

**How does it know something changed since the review?**
It rebuilds the proposal and compares its SHA-256 hash with the one HR approved. *Why:* one short value to compare instead of the whole company.

## Ask Fusion (sequence diagram)

**Does the AI get our data?** Yes, but it has no direct access. It asks for a lookup, Fusion runs it in the module that owns the data with this person's token, and gives the AI only what this person may see. Without that data it couldn't answer.
*Careful:* here the data is real names and figures, not masked as in the import, and it goes to an outside company. A company can turn answers off. Real use would need a paid plan and a data agreement; the free plans' terms are not checked.

**Why ask the AI several times?** It may need one result before it knows what to ask next: find the person, then that person's goals. Five rounds at most, then it must answer.

**Who understands the question?** The AI. Fusion passes it on word for word, bundled with the rules, the lookups this person has (name and description), Fusion's pages, the last few turns, the date, who is asking, the language and the page they are on. The AI replies with structured data (a lookup's name and its arguments); Fusion checks it is on the list and runs it. This is called *function calling*.

## Existing solutions (chapter 1)

**You say SAP is expensive. How much does Fusion cost?** No price is set: that is EY's decision. The cost we mean is the licence paid to another company plus a long set-up project. Fusion belongs to EY, so there is no licence to pay to another publisher, and setting up a company takes one form and an import.

**Why not Odoo?** It is a general business suite where HR is one part. EY would still depend on another publisher for the product. *Careful:* it is a serious product; don't say it can't do HR.
