# B-547 Hosting plan: architecture and audit

Written 2026-12-23 from reading the code, the libraries' docs and read-only database queries. Nothing here was built or run on Linux.
Hold lifted by the user 2026-12-23 ("you have persmisison to everything you need"). In progress: Fusion from its packaged images on the laptop, `deploy/` (`laptop.ps1 -Settings, -Build, -Up, -Owner, -PutBack, -Down`).

Agreed: one rented server, Docker Compose, a simple pipeline, no colleague modules. First purpose: the live demo in front of the jury, laptop as backup. Later: LinkedIn and GitHub.

## Now: from the laptop to the live site (kept current by Fusion 5; a new chat starts here)

**Where it stands, 2026-12-25 13:15.** **Since 13:10 `main`, `wassim/develop` and the server are at `1112735d`** (the third live update: the phone layout B-871, eight small fixes, the draft year fix B-872 and the Reports sentence; no companies sent). The user pushed `main` themself, because auto mode refused it to Fusion 5. 8 minutes from the push, under 30 seconds of it with the site away; the 15 companies, 999 accounts and 2,033 employees are all there. Performance deletes in-app notifications older than 180 days each time it starts and then daily, so that count drops after an update (23 this time): not a loss. The update before it was `5c420d4a` (B-869), 2026-12-24 17:55. **The 15 companies are online since 13:06.** **Next: step 10, the live check, with the user signing in.** **The server is on since 2026-12-24 12:20.** The Docker trial passed and is down, its data kept.

**Approved by the user 2026-12-24 ("Yes, all of it"), once:** the four TMS Consult copies and the eleven client companies prepared on the laptop; then, only if the tests and the trial pass, commit all the finished work, push it to the live site, switch the server on, send those 15 companies. **If anything fails, stop and ask the user.**
**Not approved:** other companies or data, a second send later, permanent deletes, new costs beyond the running server (about $0.10 an hour). Their two passwords they type themselves; the AI keys go only on their own "y". The B-867 fix they asked for the same day. The invitation page (B-865) goes in unless they object; it has its own commit.

**The set:** `data/demo-presets/.work/live/` (git-ignored, 14.5 MB, packed 10:17 by `data/live-set.mjs`, the one sent on 2026-12-24; `live-new-logo-do-not-send/` beside it has a logo the user dropped): 15 companies, 999 accounts, 667 photos, no password in it, no video company. The plain "TMS Consult" of the video stays out and is never deleted or renamed. If it is sent on or after 28 December, ask Fusion 2 first: Kova Auto Parts' invitation expires that day.

**Trial results (all 12 containers on the laptop, from 11:09):**
- Passwords: the same one twice and one too short are refused; companies can't be put back before the passwords are set; only hashes are kept.
- Put back twice: 60 and 55 seconds, Fusion away about 50. Contents equal the pack.
- The administrator and 17 people signed in and their pages opened, typically in 0.4 to 1.3 s. The first sign-ins after a put-back take 6 to 7 s: open each company once before a rehearsal. Vantix Distribution's former administrator is refused, as intended.
- The 11th wrong password is refused (429) for that account only. A resent invitation arrives and its link opens the right company.
- Fusion 2 passed Late year. Identity's tests: 334 passed. The images were built before B-867, which GitHub builds.

**Not tested yet**
- (The inbox emptying itself passed on the laptop on 2026-12-24.)
- On the server: `-Owner` and `-PutBack`, the inbox's own sign-in, Ask Fusion's answers.
- Noticed, not in these commits: B-868, the New person form opens for an employee by its address; the save is only for people who manage employees.

**Eight commits:** `.work/live-set/commits.sh` holds their files and messages, `commit-split.md` the reasons. `data/video/` stays out. Fusion 1 is told before they are made.

**Steps left.** Bash from the repository's root, one heavy job at a time.
1. [x] Fusion 1 says the B-867 tests passed, and the user has not objected to the invitation page.
2. [x] `W=.local-docs/agents/.work/live-set; bash $W/scan.sh all; bash $W/commits.sh plan`. Expected: one written password, `Member@123456`, a public test value; only `data/video/` in no commit. Read new texts too: the scan can't see personal matters.
3. [x] `bash $W/commits.sh 1`, then 2 to 8 in order. 1, 3 and 4 run the lint and type check: 2.5 GB free, some minutes, in the background. On a refusal for memory: report, don't retry.
4. [x] **Green 12:35 for `5609a08d`.** Pushed 12:03 (`0dd8c454`). GitHub started nothing: it had switched workflows off because the repository is a fork ("Actions has been disabled for this repository"; the settings still read as on). **If it happens again: the user clicks the button that enables workflows on the Actions page.** Then a start by hand, since the missed push is not picked up: `gh workflow run pipeline.yml --repo wassim-triki/Fusion --ref wassim/develop`. Started so at 12:20. **Failed 12:23:** everything passed but one Performance test, `use-workspace.test.tsx`, "record route literals": commit 4 wrote `"/cycles/"` and `"/reviews/rounds/"` in `src/shell/route-page-skeleton.tsx`, and the rule keeps such addresses in `performance-routes`. Fixed in a ninth commit, `5609a08d`, on the user's "Yes, put it live" (118 Performance tests, lint and types passed here first). Step: `git push origin wassim/develop`; GitHub checks it: `gh run list --repo wassim-triki/Fusion --branch wassim/develop --limit 1`.
5. [x] **Passed 12:07:** emptied itself (185 mails to 0), still empty at 12:11. The laptop copy is down. Meanwhile the inbox test, on the laptop's trial only: `pwsh -NoProfile -File deploy/laptop.ps1 -PutBack laptop`. It must end with "The test inbox is empty." and `http://mail.fusion.localhost` must show none and stay so for some minutes. Then `pwsh -NoProfile -File deploy/laptop.ps1 -Down`. It has to pass before step 7.
6. [x] **On since 2026-12-24 12:20, answering 16 seconds later.** **Server on before `main` is pushed:** the pipeline ends by updating the server, and that step fails while it is off. AWS sign-in lasts 12 hours (the user runs `aws login --region eu-north-1 --profile fusion`). Then `id=$(aws ec2 describe-instances --profile fusion --region eu-north-1 --filters Name=tag:Name,Values=fusion --query 'Reservations[].Instances[].InstanceId' --output text); aws ec2 start-instances --profile fusion --region eu-north-1 --instance-ids $id`. Note the time here. Off again: `stop-instances`, same arguments. Never write the id down: the repository is public.
7. [x] **Live 12:45: the server runs `5609a08d`, `https://fusionhr.app` and the sign-in page open.** When step 4 is green and step 5 passed: `git push origin wassim/develop:main`. Check, package, update. Then `ssh fusionhr.app 'cat /srv/fusion/deploy/version.env'` must name our commit, and `https://fusionhr.app` must open.
8. [x] **Done 12:48, both AI keys sent.** **The user**, once, in their own terminal: `pwsh -File deploy/laptop.ps1 -Owner fusionhr.app`. Two different new passwords (administrator, then the demo people), each typed twice, then "y" to send the Gemini and Groq keys. Only after step 7: the version there before has none of this. Until step 9 the server holds no company, so no laptop password ever works there.
9. [x] **Sent once, 12:59 to 13:06:** 15 companies, 999 accounts, 667 photo files, all 15 sign-in pages open, the inbox reported empty. A second send needs a new yes, and the user told first what it erases (`archive/private-notes.md`). `pwsh -NoProfile -File deploy/laptop.ps1 -PutBack fusionhr.app`. Replaces everything on the server. Wait for "The test inbox is empty."
10. [ ] Live check: sign-in, one page per company, one mail in `https://mail.fusionhr.app` (its login is `MAIL_LOGIN` in the server's `deploy/settings.env`; the user reads it, it never goes in a chat or a file), one Ask Fusion question. The live passwords are the user's, so they sign in, or do it together.
11. [ ] Tell Fusion 1, with the time the server was switched on. Fusion 2 can rehearse, Fusion 4 can take its last picture (Fusion online). Agree when the server goes off.

**The other scripts in `.work/live-set/`** (trial only): `trial.cjs` signs people in and opens their pages, `login.cjs` one sign-in, `limit.cjs` the wrong-password limit, `mail.cjs` an invitation and its mail. They read the people's password from `FUSION_LOCAL_PASSWORD`; `trial.cjs` and `mail.cjs` read the trial administrator's from `TRIAL_ADMIN_PASSWORD`, a throwaway that is written nowhere here (a new one: `-Owner laptop`).

## Architecture

```
Browser ── HTTPS ──> Caddy (the only public door; certificate for <domain> and *.<domain>)
                       ├── <domain>, <company>.<domain> ──> Shell
                       └── mail.<domain> (password) ──────> Mailpit

Shell ── pages ──> Core HR app · Performance app · Platform app · landing page (static files)
      └─ /api ───> Gateway ──> Identity ─────> PostgreSQL: hris_identity
                           ──> Core HR ──────> hris_corehr      + photos folder
                           ──> Performance ──> hris_performance + evidence folder
                           ──> Assistant ────> back through the Gateway as the asker; no database
```

- Services also call Identity and Core HR directly, signed (HMAC).
- Outside: Gemini and Groq (Core HR, Performance, Assistant), Microsoft and Google sign-in (Identity), DNS lookups for a company's domain proof (Identity), the email sender (through Mailpit).
- 12 containers: Caddy, Mailpit, PostgreSQL, shell, 3 apps, Gateway, 4 services. Caddy can serve the landing page's files itself.
- Only 80, 443 and SSH are open. No service, database or Mailpit SMTP port is published.

## What the audit found

### Would break if we packaged it as it is
1. **Alpine images are wrong for our services.** Their .NET runtime image has no language or time zone data, so `GetCultureInfo("fr-FR")` (`NotificationCatalog.cs:101`) is expected to throw and `ReminderClock` falls back silently to UTC. ONNX Runtime's Linux files are also built for glibc, not Alpine (to confirm). Use the default `10.0` images (Ubuntu 24.04), not `alpine` or `chiseled`. They may lack `wget`, which today's health checks use.
2. **PostgreSQL must be 18 with pgvector.** Local is 18.2 with vector 0.8.1; `docker-compose.yml` and CI have 16 without it. Restore into new empty databases: the local ones use a Windows locale.
3. **Landing page scripts collide.** `apps/site` gets its `/site-static` prefix in development only; hosted behind the shell, its `/_next` would hit the shell's. One small config change. (Corrects my earlier "no code needed" for one address.) Its static server must also serve `/fr` from `fr.html`.
4. **Docker files.** Missing for Assistant, Performance app, Platform app. Performance's and Identity's copy too few project files before restore. The Compose file is stale (environment `Docker`, Training, Judge0, redis, published ports, no Performance database).
5. **Text search needs its model** (about 120 MB, `embedding-model.ps1`, `Embeddings:ModelDirectory`). Without it Fusion runs with that search off. Core HR and Performance each load their own copy.

### The demo itself
6. **Demo companies can only be made on the laptop.** The builds use the demo clock and Development-only endpoints, both refused in Production; so do `seed-platform-roster.mjs`, `delete-company.mjs` and `rewind-to-review.mjs`. So: prepare on the laptop, copy, and anything redone means copying again. "Copied once" becomes one repeatable command. Copies age too, so the last copy follows the last rebuild.
7. **A copy replaces everything on the server.** Rehearse there first, then copy again; nothing made on the server survives.
8. **Email.** The live import sends 249 invitations to `.test` addresses: they can't be delivered and would hurt a real sender's reputation. Proposal, no code: Fusion sends everything to Mailpit on the server, and Mailpit passes on only chosen real addresses (`--smtp-relay-matching`). Covers B-767: a real inbox for the HR admin, Mailpit as backup.
9. **Microsoft sign-in** on stage needs B-546: the made-up provider is off in Production.
10. **AI.** Free tiers refuse now and then (B-500). Test both from the server early: limits and allowed countries can depend on where it is.
11. **Better than local:** over HTTPS browsers share one HTTP/2 connection, so three open tabs should no longer block saves. Caddy passes live updates through at once.
12. A PDF with Arabic text needs a font installed in Performance's image.

### Safety before it is public
13. **Every demo account shares one local password, the Platform administrator's included.** Copied as is, whoever learns it owns the site. The user changes at least the administrator's after each copy, before the site opens. Login has no attempt limit (B-841): do it before opening.
14. **New keys for the server:** token key pair, HMAC keys, database password. Never the laptop's. Kept in one file on the server, outside git.
15. **Identity's key ring is stored unencrypted in its database**, so a leaked backup exposes the company sign-in secrets it protects. Encrypt backups at least; a certificate is better.
16. Per-person limit on Ask Fusion's skills (B-506). B-544 (forged company header) can wait while the Gateway stays private.
17. The local databases hold old test companies: archive or delete locally before the copy (needs the user's yes).
18. **Photos live in a build folder** (`Backend/EY.HRPlatform.CoreHR/bin/Debug/net10.0/photo-store`, 15 MB; evidence likewise, 124 KB). Cleaning `bin` deletes them. Copy them with the databases.

### Fine as it is
File name case in imports across our four apps and packages (0 mismatches), image processing (Linux files referenced), live updates through PostgreSQL, email over port 587 with STARTTLS (not 465), client address through trusted proxies, access tokens (only Identity can sign).

## Size
- Databases: Performance 410 MB, Identity 95 MB, Core HR 67 MB (half of Performance is sent-message history).
- Memory now, in development, idle: 5 backend services 587 MB, PostgreSQL up to 671 MB (shared memory counted more than once). Built frontends not measured; my guess is 100 to 150 MB each.
- **Measured 2026-12-23, packaged, after light use by a few people:** 2.2 GB for all 12 containers (PostgreSQL 570 MB, Performance 480, Core HR 410, Identity 170, each app 65 to 125); 1.1 GB just after a start. Rent 8 GB: 4 GB would run it, with little left for a jury clicking at once, the system and backups. Not measured with many people at once.
- Images 4.4 GB on disk in all, data 1.3 GB. Full build about 20 minutes the first time, start 35 to 50 seconds.
- Pick an x64 (Intel/AMD) server, the same kind GitHub builds on.

## Settings the server needs (names only)
| Where | Settings |
|---|---|
| All services | `ASPNETCORE_ENVIRONMENT=Production`, `Hosting:AllowNonLoopbackBinding`, `ForwardedHeaders:KnownProxies` (fixed container addresses), `Jwt:Issuer`, `Jwt:Audience`, `Jwt:PublicKey`, `InternalServiceAuthentication` |
| Gateway | `ReverseProxy` addresses, `ServiceUrls:IdentityApiBaseUrl` |
| Identity | `Jwt:PrivateKey`, token lifetimes, `ConnectionStrings:IdentityDb`, `Application:PublicBaseUrl`, `Sso:PublicOrigin`, `Sso:Microsoft`, `Sso:Google`, `WorkforceInvitationEmail`, bootstrap invitation email |
| Core HR | `ConnectionStrings:CoreHRDb`, `Database:AutoMigrate`, `Photos:LocalRootPath`, `Notifications`, `Ai`, `Embeddings:ModelDirectory`, `ServiceUrls:IdentityApiBaseUrl` |
| Performance | `ConnectionStrings:PerformanceDb`, `Database:AutoMigrate`, `Evidence:LocalRootPath`, `Notifications`, AI, `Embeddings:ModelDirectory`, `ServiceUrls` |
| Assistant | `ServiceUrls:GatewayBaseUrl`, `Assistant:Ai` |
| Shell | `GATEWAY_URL`, `FUSION_HOST`, `FUSION_TRUSTED_PROXIES`; at build: `NEXT_STANDALONE`, `CORE_MFE_URL`, `PERFORMANCE_MFE_URL`, `PLATFORM_MFE_URL`, `SITE_URL` |
| Core HR and Platform apps | `CORE_GATEWAY_URL` (Core HR), `NEXT_PUBLIC_SHELL_URL` (Performance too) |
| Landing page, at build | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_DEMO_EMAIL` |

Exact values: `deploy/compose.yml`. The module apps need no public address (`NEXT_PUBLIC_SHELL_URL` only serves pages drawn on the server, and none of its uses is), so only the landing page's build knows the domain.

## Certificates
Caddy needs a wildcard certificate so a company opened live works at once. That takes the DNS method: a Caddy build with the DNS provider's plugin, and a token for the domain's DNS. So pick a domain whose DNS has a Caddy plugin (Cloudflare does).
Rejected: a certificate per company on first visit. It needs a new endpoint, and the first visit would wait on stage.
Built 2026-12-23: Route 53 holds the domain's DNS and the server proves it through its AWS role, so no DNS key is stored (the role needs the certificate's TXT records only; the metadata hop limit must be 2, or containers can't reach the role). Tried on the laptop with a self-made certificate: every address, the jump from http, the inbox's login (it shows password reset links, so `MAIL_LOGIN` must be set or knowingly empty).
First setup of a server: `server.sh <domain>` (tried in an empty Ubuntu 24.04), the search model into `/srv/models`, the AI keys, `update.sh <commit>`, then `laptop.ps1 -Owner <domain>` (the user types the administrator's and the demo people's passwords) and `laptop.ps1 -PutBack <domain>` (sends the set `data/live-set.mjs` made). Both work on the laptop (trial, 2026-12-24), not tried on the server yet. Route 53 on the real server failed first: the plugin does not wait for AWS to spread the TXT record, so Let's Encrypt looked too early; `wait_for_route53_sync` in the Caddyfile fixed it (a first certificate takes about 100 seconds). Off and on tried: off in 25 seconds, answering again 23 seconds after the start, by itself.
Cost target (user 2026-12-23): 10 to 20 dollars from now until just after the demo, so the server is off when nobody uses it. All twelve containers used about 1.1 GB idle, so 4 GB may do if money gets tight.

**The real server, 2026-12-23** (the user made the zone, the server and the address by hand to learn it, then "ill let you do the rest"):
- AWS free plan, $100 credit, account ends when it runs out or 2027-06-23. Stockholm. `m7i-flex.large`, Ubuntu 24.04, 25 GB encrypted disk, Elastic IP; about $0.10 an hour on, $6 a month off, $0.50 a month for the zone.
- Role `fusion-server` with policy `fusion-certificate`: tested from a container on the server; it writes the `_acme-challenge` TXT record and is refused an A record and EC2.
- GitHub: variable `FUSION_HOST`; environment `production` (only `main`) with `SERVER`, `SERVER_KEY`, `SERVER_IDENTITY`. Its key is tied to `update.sh`: any other command and a version not on `main` are refused (tested).
- From the laptop: `ssh fusionhr.app` (key and shortcut in the user's `.ssh`). AWS sign-in: `aws login --region eu-north-1 --profile fusion`, 12 hours.
- A new server's first start makes roles but no account, so data has to be copied or a first administrator made.

## Pipeline
`.github/workflows/pipeline.yml` and `deploy/update.sh`, written fresh 2026-12-23; the two old workflow files are deleted (user: "scrapping the existing GitHub test files. We can do better").
Push → 1. check → 2. package → 3. update the server. A failed step stops the rest and the live site stays as it is.

**Branches** (settled 2026-12-23): `wassim/develop` ("dev") is only checked; `main` is the live site, so a push there goes all the way. Replaces "2nd", every push live: unfinished work is pushed too. User: "I'd rather have us call it as main ... Most people will know main and dev"; no pull request ("in case of a solo developer ... will just a merge do that?"): nobody to review, the tests are the gate and run again on `main`. Freeze = stop merging to `main`.

**Why it is shaped so** (for the defence)
- One pipeline: screens and services change together, so they are checked and published together.
- Our apps and services only; the colleagues' modules aren't on the site.
- Tests run against a real PostgreSQL, the same image as the server's: some rules live in the database.
- Built once, on GitHub: what was tested is what runs, and the server only downloads.
- The commit is the version label, never "latest": always known what is live, and what to go back to.
- GitHub calls the server, rather than the server looking for updates: one run shows the whole trip, red or green.
- GitHub's key can only name a version; the server refuses anything not on our `main` (GitHub serves any fork's commits under our address, so the commit alone proves nothing). Passwords and keys never leave the server.
- Compose, not Kubernetes: one server.

**Limits, said openly:** a short interruption while it restarts; going back is by hand (re-run that version's update on GitHub, or `update.sh <commit>`), and a changed database may need its backup (last five kept in `deploy/backups`). The version before the current one stays on the server, so going back works even when GitHub is down (user agreed 2026-12-23).

**To set on GitHub when there is a server:** variable `FUSION_HOST` (and `DEMO_EMAIL`); environment `production`, limited to `main`, with secrets `SERVER`, `SERVER_KEY`, `SERVER_IDENTITY`. Until `FUSION_HOST` exists the update is skipped and the landing page carries the laptop's addresses, so the images can be tried on the laptop. Then also: HTTPS in the Caddyfile and compose (443, the DNS plugin), the text-search model files on the server.
All set 2026-12-23; `DEMO_EMAIL` is not (the landing page form says nothing was sent). `main` exists and publishes. If a push brings no new commit, start the run by hand from the Actions page.

## Order
1. Step 1: done (`4a2b862c`), photo storage tests owed.
2. Docker files, landing page prefix, run it all on the laptop: done 2026-12-23; the user signed in ("It works").
   They found Home showing the landing page: both live at `/`, the landing page carried no caching rule, so the browser reused it after sign-in. User: "we don't do any band-aid fixes, please. If things have to do fundamentally change, so be it." So the two no longer share an address (D-153, as approved 2026-11-19): the landing page on the domain, Fusion at `app.`, each company beside it (`atlas.<domain>`, never `atlas.app.<domain>`). The shell no longer serves the landing page; `app`, `mail` and `www` can't be a company's. In development the landing page is `localhost:3008` and `localhost:3000/` signed out asks to sign in. Checked 2026-12-23: Identity tests 329 passed; in the browser, landing page → sign in → Home, back, forward, reload, sign out, on Fusion's address and a company's.
   Checked through the front door: landing page (en, fr), sign-in as HR administrator, employee, manager and platform administrator, 11 pages with no failed request or page error, photos, test inbox and email links, Ask Fusion (Gemini was busy, Groq answered), a review PDF, stop and start with nothing lost. Not checked: uploading a photo or file, Arabic in a PDF, SSO, HTTPS, live notifications.
   Found: the shell's health check must not ask for "/" (the landing page comes from the front door, which waits for the shell); Core HR and Performance must start after Identity.
   Before going online: `Microsoft.AspNetCore.Identity.EntityFrameworkCore` 10.0.3 has a known moderate vulnerability (NU1902 in the build), update it; the local database holds 164 companies, nearly all old builds and tests, so the server's copy should keep only the demo's.
   Then: delete our replaced Docker files (root `docker-compose*.yml`, the per-service and shell/core Dockerfiles, `appsettings.Docker.json`), keeping the colleagues' parts.
3. Copy command: databases and both folders.
4. Pipeline: checks green on GitHub 2026-12-23, third run (51395332533, `cc006057`), under four minutes. The first two failed on texts only (9 missing, 82 unused), which had also kept four apps' own tests from starting. Packaging and the server update ran the same day (51416770200): red only at the last look from outside, because the certificate was not there yet; fixed in `bcde181f`.
5. Companies, passwords, AI keys, going online: "Now", at the top of this file. B-841 is built; B-506 comes later; Microsoft sign-in (B-546) is parked.
6. User: auto-renew off at Name.com. An email sender for real addresses is not set up; the test inbox serves the demo.

## Decisions for the user
- Server: **AWS, settled by the user 2026-12-23** (EC2, 8 GB). Fallback if the account or its credit falls through: Hetzner CX33, about €9 a month; the containers run the same on both.
- Files and backups: S3, next to the server (proposed with AWS); everything else on the one server. Left out, with the reason for the report: Kubernetes and a load balancer (one server), a managed database (first thing to add with paying companies), a queue or cache service (PostgreSQL does it).
- Domain: the user's Student Pack page offers a free first year at Name.com (`.app`, `.dev`), Namecheap (`.me`) and `.tech`. Recommended `.app`, auto-renew off. Got it 2026-12-23: **`fusionhr.app`**, free until 2027-12-23, name servers moved to Route 53.
- One address for the landing page and Fusion? Recommended: yes (replaces D-153's `app.<domain>`).
- Demo date: unknown, it depends on the supervisor and could be days or a month away (user 2026-12-23). So: online as soon as the pieces are ready, server stopped between uses to save the credit, only small checked updates once it has been rehearsed, laptop copy as the backup.
- Real inbox for the HR admin on stage, or Mailpit only?
- Microsoft sign-in on stage: parked by the user 2026-12-23 (B-546).

Later, if there is time: B-845 (security scans, monitoring, automatic return to the previous version).
