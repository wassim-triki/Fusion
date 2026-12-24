// B-547: puts the company's current logo (demo-presets/company.mjs, companyMark) on TMS Consult's copies through the product,
// each as its own HR administrator. Name, colour, language, welcome line and look stay as they are.
//   node .local-docs/agents/data/set-company-logo.mjs [--laptop-copy] [email ...]
// Without emails: the four built copies in demo-presets.local.json. --laptop-copy: the packaged Fusion (deploy/laptop.ps1)
// instead of the development one, which needs only Identity and the Gateway up. Never the live server.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { companyMark } from "./demo-presets/company.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), packaged = args.includes("--laptop-copy");
const target = packaged ? { port: 80, host: "app.fusion.localhost" } : { port: 5000, host: "localhost:5000" };
const password = process.env.FUSION_LOCAL_PASSWORD;
if (!password) throw new Error("FUSION_LOCAL_PASSWORD is not set.");

const call = (method, url, body, token) => new Promise((resolve, reject) => {
  const text = body ? JSON.stringify(body) : "";
  const headers = { Host: target.host, Origin: `http://${target.host}`, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(text) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const request = http.request({ host: "127.0.0.1", port: target.port, path: url, method, headers }, (response) => {
    const parts = [];
    response.on("data", (d) => parts.push(d));
    response.on("end", () => {
      const raw = Buffer.concat(parts);
      if (response.statusCode >= 400) return reject(new Error(`${method} ${url}: ${response.statusCode} ${raw.toString().slice(0, 200)}`));
      if (response.headers["content-type"]?.includes("json")) { const json = JSON.parse(raw); return resolve(json.data ?? json); }
      resolve(raw);
    });
  });
  request.on("error", reject);
  request.end(text);
});

const emails = args.filter((a) => a.includes("@"));
if (!emails.length) {
  const { presets } = JSON.parse(fs.readFileSync(path.join(here, "demo-presets.local.json"), "utf8"));
  for (const key of ["fresh", "planning", "midyear", "lateyear"]) emails.push(`nadia.ferjani@${presets[key].domain}`);
}
const png = companyMark();
for (const email of emails) {
  const signedIn = await call("POST", "/api/identity/auth/login", { email, password });
  const token = signedIn.accessToken ?? signedIn.token ?? signedIn.tokens?.accessToken;
  const before = await summary(token);
  await call("PUT", "/api/identity/brand", { name: before.name, color: before.brandColor, language: before.language, welcomeLine: before.welcomeLine, logo: "replace", logoPng: png.toString("base64") }, token);
  const after = await summary(token);
  for (const kept of ["name", "brandColor", "language", "welcomeLine", "look"]) if (JSON.stringify(before[kept]) !== JSON.stringify(after[kept])) throw new Error(`${before.name}: ${kept} changed.`);
  const shown = await call("GET", after.logoUrl, undefined, token);
  if (!png.equals(shown)) throw new Error(`${before.name}: the logo shown isn't that one.`);
  console.log(`${after.name}: ${before.logoUrl === after.logoUrl ? "already had" : "now has"} the current logo; name, ${after.brandColor}, ${after.language} and welcome line kept`);
}

async function summary(token) { return call("GET", "/api/identity/tenant-context/tenant-summary", undefined, token); }
