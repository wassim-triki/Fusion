# B-547 Hosting plan: architecture and audit

Written 2026-12-23 from reading the code, the libraries' docs and read-only database queries. Nothing here was built or run on Linux.
**On hold (user 2026-12-23):** "hold off on write mode for now, keep it read only … let us finishup with the other chats before". No code until they lift it.

Agreed: one rented server, Docker Compose, a simple pipeline, no colleague modules. First purpose: the live demo in front of the jury, laptop as backup. Later: LinkedIn and GitHub.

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
- Guess: about 2 GB in use. 8 GB is comfortable, 4 GB may do. Measure before renting.
- Pick an x64 (Intel/AMD) server, the same kind GitHub builds on.

## Settings the server needs (names only)
| Where | Settings |
|---|---|
| All services | `ASPNETCORE_ENVIRONMENT=Production`, `Hosting:AllowNonLoopbackBinding`, `ForwardedHeaders:KnownProxies` (fixed container addresses), `Jwt:Issuer`, `Jwt:Audience`, `Jwt:PublicKey`, `InternalServiceAuthentication` |
| Gateway | `ReverseProxy` addresses |
| Identity | `Jwt:PrivateKey`, token lifetimes, `ConnectionStrings:IdentityDb`, `Application:PublicBaseUrl`, `Sso:PublicOrigin`, `Sso:Microsoft`, `Sso:Google`, `WorkforceInvitationEmail`, bootstrap invitation email |
| Core HR | `ConnectionStrings:CoreHRDb`, `Database:AutoMigrate`, `Photos:LocalRootPath`, `Notifications`, `Ai`, `Embeddings:ModelDirectory`, `ServiceUrls:IdentityApiBaseUrl` |
| Performance | `ConnectionStrings:PerformanceDb`, `Database:AutoMigrate`, `Evidence:LocalRootPath`, `Notifications`, AI, `Embeddings:ModelDirectory`, `ServiceUrls` |
| Assistant | `ServiceUrls:GatewayBaseUrl`, `Assistant:Ai` |
| Shell | `GATEWAY_URL`, `FUSION_HOST`, `FUSION_TRUSTED_PROXIES`; at build: `NEXT_STANDALONE`, `CORE_MFE_URL`, `PERFORMANCE_MFE_URL`, `PLATFORM_MFE_URL`, `SITE_URL` |
| Core HR and Platform apps | `CORE_GATEWAY_URL` (Core HR), `NEXT_PUBLIC_SHELL_URL` (Performance too) |
| Landing page, at build | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_DEMO_EMAIL` |

Exact values and Gateway routes are in the `appsettings` files. Reading them was blocked for this chat, so writing the Docker files needs the user's OK or a list from another chat.

## Certificates
Caddy needs a wildcard certificate so a company opened live works at once. That takes the DNS method: a Caddy build with the DNS provider's plugin, and a token for the domain's DNS. So pick a domain whose DNS has a Caddy plugin (Cloudflare does).
Rejected: a certificate per company on first visit. It needs a new endpoint, and the first visit would wait on stage.

## Pipeline
Push → GitHub builds and tests → images stored on GitHub → one button updates the server: back up the databases, pull, restart, check it answers. If it breaks, rerun with the previous version. A changed database may also need its backup.
- Today's workflows run on `main` and `develop`, not `wassim/develop`; the fork has no runs.
- They use `postgres:16` without pgvector and also run Training and its migrations.
- Expect a few rounds before the first green run.

## Order once the hold is lifted
1. Finish step 1: compile, 2 test sets, 4 type-checks.
2. Docker files, landing page prefix, run it all on the laptop with the app closed, measure memory.
3. Copy command: databases and both folders.
4. Pipeline.
5. B-841, then B-506.
6. User: server, domain, DNS token, email sender, Microsoft and Google apps.
7. Go online behind a password, rehearse the whole demo there, last copy, change the administrator's password, open.

## Decisions for the user
- One address for the landing page and Fusion? Recommended: yes (replaces D-153's `app.<domain>`).
- Demo date: sets the last rebuild and copy.
- Real inbox for the HR admin on stage, or Mailpit only?
- Microsoft sign-in on stage, yes or no? It decides whether B-546 is needed.

Later, if there is time: B-845 (security scans, monitoring, automatic return to the previous version).
