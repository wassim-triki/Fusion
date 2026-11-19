// B-542 journey: every company signs in at its own address. Through the shell at :3000 with the Host a browser sends
// (`<slug>.localhost:3000`), so it runs without DNS for `*.localhost`. Writes nothing but one Google sign-in for the
// given person (a link to the local test provider, and a session).
// Usage: node .local-docs/agents/data/journey-b542-company-address.cjs [slug] [email]
const http = require("node:http");

const SLUG = process.argv[2] || "carthage-digital-group";
const EMAIL = process.argv[3] || "amira.khelifi@example.test";
const FUSION = "localhost:3000";
const COMPANY = `${SLUG}.localhost:3000`;
let failures = 0;

function at(host, method, path, { body, cookie, headers = {}, form } = {}) {
  return new Promise((resolve, reject) => {
    const data = form ? new URLSearchParams(form).toString() : body ? JSON.stringify(body) : undefined;
    const request = http.request(
      {
        host: "127.0.0.1",
        port: 3000,
        method,
        path,
        headers: {
          Host: host,
          ...(data ? { "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json", "Content-Length": Buffer.byteLength(data) } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          ...headers,
        },
      },
      (response) => {
        let text = "";
        response.on("data", (chunk) => (text += chunk));
        response.on("end", () => {
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {}
          resolve({ status: response.statusCode, headers: response.headers, text, json });
        });
      },
    );
    request.on("error", reject);
    if (data) request.write(data);
    request.end();
  });
}

function check(label, ok, detail = "") {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}${detail ? ` - ${detail}` : ""}`);
}

const keys = (r) => (r.json?.data?.providers ?? []).map((way) => way.key).join(",");
const cookieOf = (r) => (r.headers["set-cookie"] ?? []).map((c) => c.split(";")[0]).join("; ");
const pathOf = (url) => {
  const u = new URL(url);
  return { host: u.host, path: `${u.pathname}${u.search}` };
};

(async () => {
  const fusionPage = await at(FUSION, "GET", "/auth/signin");
  const companyPage = await at(COMPANY, "GET", "/auth/signin");
  check("Fusion's own sign-in renders Fusion's heading", fusionPage.status === 200 && /<h1[^>]*>Sign in to Fusion</.test(fusionPage.text));
  check("the company's sign-in renders as the company's from the server, never Fusion's", companyPage.status === 200 && /<h1[^>]*>Sign in</.test(companyPage.text) && !/<h1[^>]*>Sign in to Fusion</.test(companyPage.text));

  const fusionWays = await at(FUSION, "GET", "/api/identity/sso/discover");
  const companyWays = await at(COMPANY, "GET", "/api/identity/sso/discover");
  const spoofed = await at(FUSION, "GET", "/api/identity/sso/discover", { headers: { "X-Fusion-Company": SLUG } });
  console.log(`  Fusion's own offers [${keys(fusionWays)}]; ${SLUG} offers [${keys(companyWays)}]`);
  check("discovery answers on both addresses", fusionWays.status === 200 && companyWays.status === 200);
  check("a caller can't name a company on Fusion's own address", JSON.stringify(spoofed.json) === JSON.stringify(fusionWays.json));

  const unknown = await at("no-such-company-x.localhost:3000", "GET", "/api/identity/sso/discover");
  check("an unknown company's address answers as Fusion's own", JSON.stringify(unknown.json) === JSON.stringify(fusionWays.json));

  if (!keys(companyWays).includes("google")) {
    console.log("  (Google isn't offered here; skipping the round trip)");
  } else {
    const started = await at(COMPANY, "POST", "/api/identity/sso/flows", { body: { purpose: "signIn", provider: "google", email: EMAIL } });
    const cookie = cookieOf(started);
    check("a flow starts on the company's address with its cookie", started.status === 200 && cookie.includes("fusion_sso="), `${started.status} ${started.text.slice(0, 300)}`);
    if (started.status !== 200) process.exit(1);
    const authorize = new URL(started.json.data.authorizeUrl);
    const form = Object.fromEntries(authorize.searchParams);
    Object.assign(form, { email: EMAIL, email_verified: "true", workspace: "true", given_name: "Amira", family_name: "Khelifi" });
    const atProvider = await at(authorize.host, "POST", authorize.pathname, { form });
    const callback = pathOf(atProvider.headers.location);
    check("the provider answers at Fusion's one address", callback.host === FUSION && callback.path.startsWith("/api/identity/sso/callback/google?"));

    const hop = await at(FUSION, "GET", callback.path);
    const forwarded = hop.headers.location ? pathOf(hop.headers.location) : null;
    check("Fusion's address carries the answer to the company's address", hop.status === 302 && forwarded?.host === COMPANY && forwarded.path.endsWith("&hop=1"));

    const stranger = await at(COMPANY, "GET", forwarded.path);
    const strangerResult = await at(COMPANY, "POST", "/api/identity/sso/result", { cookie: cookieOf(stranger) });
    check("a browser without the flow's cookie gets nothing", strangerResult.status === 404);

    const landing = await at(COMPANY, "GET", forwarded.path, { cookie });
    check("the flow lands on the company's address", landing.headers.location === `http://${COMPANY}/auth/sso/complete`, landing.headers.location);
    const result = await at(COMPANY, "POST", "/api/identity/sso/result", { cookie });
    const session = result.json?.data?.session;
    check("its own browser collects the session there", result.status === 200 && Boolean(session?.accessToken), session ? "" : JSON.stringify(result.json?.data?.refusal));
  }

  console.log(failures ? `${failures} failed` : "all passed");
  process.exit(failures ? 1 : 0);
})();
