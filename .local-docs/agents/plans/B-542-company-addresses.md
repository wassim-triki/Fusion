# B-542 Company addresses and direct sign-in — plan

The company comes from the address, never from storage or a query: `carthage.<Fusion's host>` (locally `carthage.localhost:3000`). Fusion's own address is the host in `Application:PublicBaseUrl` / `Sso:PublicOrigin`.

## Decisions (made from the code, 2026-11-19)
- **Who knows the company:** the shell. Server pages read the host (`x-forwarded-host`, else `host`) against `FUSION_HOST` (default `localhost`) and pass the slug down; the `/api` proxy writes `x-fusion-company` from the host (a client's own value is dropped). Identity reads that header for discover and for starting a flow, and keeps it only if it names an active company.
- **SSO across addresses:** providers return to Fusion's one fixed address. A cookie on a parent domain can't work locally (Chromium drops `Domain=localhost`, tested), and moving a session between origins needs a secret in a URL. So a flow started on a company address records its company; Fusion's callback, finding that flow by `state`, forwards the browser to the same callback on the company's address (`hop=1`, no-referrer), where the httpOnly binding cookie is and today's checks run. Nothing is issued on the first hop; the code is redeemable only with the verifier and secret held by Identity. Every landing (complete, test, confirm) returns to the address the flow started from.
- **Sessions stay where they're made.** Fusion's own address keeps working for everyone (operators, and anyone who signs in there): Google and Microsoft sign in directly, Identity finds the company from the account. No host check on sessions.
- **Fusion's own sign-in:** Google and Microsoft up front; email below. An email whose domain a company proved goes to that company's address (`?email=`, prefilled); any other address gets today's step 2.
- **A company's sign-in:** its ways in at once (its own provider if tested, Microsoft and Google as it allows), email and password below. When the company requires its provider, the password form opens from "administrator? use your password".
- **Links:** invitation, activation, password reset and administrator mails point at the company's address; `?company=` goes. The remembered company (`fusion:last-company`) goes.
- **Local dev:** `allowedDevOrigins: ["*.localhost"]` in our apps.

## Left out
- A session made on one company's address for another company's account is not refused or moved (board).
- Wildcard DNS and TLS (B-164); a company's own domain (B-296).
