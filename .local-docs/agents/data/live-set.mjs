// B-547: the companies the live site carries, and nothing else of this laptop: the four demo copies and the roster, as they
// stand when this runs. Prepare them first (../plans/B-756-live-demo-map.md, Before the demo).
//   node .local-docs/agents/data/live-set.mjs      writes demo-presets/.work/live/: what `deploy/laptop.ps1 -PutBack` sends, as often as wanted
// Only the listed companies' rows are ever read, so what deleted companies left behind (B-854) can't come along. No password,
// session, one-time link or key does either: the server has its own. The laptop's own databases are read, never changed.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PRESETS } from "./demo-presets/presets.mjs";
import { begin, open, psqlPath, readShape } from "./demo-presets/saved-copy.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const backend = path.join(here, "..", "..", "..", "Backend");
const work = path.join(here, "demo-presets", ".work", "live");
const SERVICES = ["identity", "corehr", "performance"];
const source = (service) => `hris_${service}`, target = (service) => `fusion_live_${service}`;
const PLATFORM_ADMIN = "admin@fusionhr.app";
/** Rows that belong to this laptop alone. */
const LEFT_OUT = new Set(["RefreshTokens", "PasswordResetTokens", "ViewAsSessions", "SsoFlows", "DataProtectionKeys", "AspNetUserTokens"]);
/** The only tables whose rows belong to no company. A new one stops the build until someone decides about it. */
const SHARED = new Set(["AspNetRoles", "AspNetRoleClaims"]);
const STORES = {
  photos: path.join(backend, "EY.HRPlatform.CoreHR", "bin", "Debug", "net10.0", "photo-store"),
  evidence: path.join(backend, "EY.HRPlatform.Performance", "bin", "Debug", "net10.0", "evidence-store"),
};
const manifest = () => JSON.parse(fs.readFileSync(path.join(here, "demo-presets.local.json"), "utf8")).presets;
const literal = (value) => `'${String(value).replaceAll("'", "''")}'`;

/** One of PostgreSQL's programs, its input and output as buffers. */
async function tool(name, args, input) {
  const child = spawn(psqlPath().replace("psql.exe", `${name}.exe`), ["-U", "postgres", "-h", "localhost", ...args], { env: { ...process.env, PGPASSWORD: process.env.FUSION_PG_PASSWORD } });
  const out = [], errors = [];
  child.stdout.on("data", (d) => out.push(d));
  child.stderr.on("data", (d) => errors.push(d));
  child.stdin.on("error", () => {});
  child.stdin.end(input);
  const code = await new Promise((resolve) => child.on("close", resolve));
  if (code !== 0) throw new Error(`${name}: ${Buffer.concat(errors).toString().slice(0, 600)}`);
  return Buffer.concat(out);
}

async function chosen() {
  const db = open(source("identity"));
  try {
    const roster = JSON.parse(fs.readFileSync(path.join(here, "platform-roster.json"), "utf8")).companies.map((c) => c.name);
    const copies = Object.values(manifest()).map((entry) => entry.tenantId);
    const rows = await db.rows(`select "Id", "Name" from identity."Tenants" where "Name" in (${roster.map(literal)}) or "Id" in (${copies.map(literal)}) order by "Name";`);
    if (rows.length !== roster.length + Object.keys(PRESETS).length) throw new Error(`Found ${rows.length} companies instead of ${roster.length + Object.keys(PRESETS).length}. Nothing was built.`);
    return rows.map(([id, name]) => ({ id, name }));
  } finally { await db.close(); }
}

async function build() {
  const companies = await chosen();
  for (const service of SERVICES) {
    const schema = await tool("pg_dump", ["--schema-only", "--no-owner", "--no-privileges", source(service)]);
    await tool("psql", ["-X", "-q", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-c", `drop database if exists ${target(service)} with (force)`, "-c", `create database ${target(service)} template template0`]);
    await tool("psql", ["-X", "-q", "-o", "NUL", "-d", target(service), "-v", "ON_ERROR_STOP=1"], schema);

    const from = open(source(service)), to = open(target(service));
    try {
      const { tables } = await readShape(from);
      const undecided = [...tables.values()].filter((t) => !t.mine && !SHARED.has(t.name) && !LEFT_OUT.has(t.name));
      if (undecided.length) throw new Error(`${service}: nobody decided whether ${undecided.map((t) => t.name).join(", ")} may go live.`);
      // Parents and children arrive in any order, and nothing the database does on a change happens; restoring checks every link.
      await to.run("set timezone='UTC'; set datestyle='ISO'; set session_replication_role = replica;");
      let count = 0;
      const copy = async (table, which) => {
        const columns = table.columns.map(([c]) => (c === "PasswordHash" && table.name === "AspNetUsers" ? `null as "${c}"` : `"${c}"`));
        const rows = await from.run(`copy (select ${columns.join(", ")} from ${table.full} where ${which}) to stdout;`);
        if (rows.length) await to.write(`copy ${table.full} (${table.columns.map(([c]) => `"${c}"`).join(", ")}) from stdin;\n${rows.join("\n")}\n\\.\n`);
        count += rows.length;
      };
      for (const { id } of companies) {
        await begin(from, service, id, "read");
        for (const table of tables.values()) if (table.mine && !LEFT_OUT.has(table.name)) await copy(table, table.mine(id));
        await from.run("rollback;");
      }
      await from.run("begin transaction isolation level repeatable read read only;");
      for (const table of tables.values()) {
        if (SHARED.has(table.name)) await copy(table, "true");
        else if (table.columns.some(([c]) => c === "TenantId")) await copy(table, `"TenantId" is null`);
      }
      if (service === "identity") {
        const admin = `select "Id" from identity."AspNetUsers" where "Email" = ${literal(PLATFORM_ADMIN)}`;
        await copy(tables.get("AspNetUsers"), `"Id" in (${admin})`);
        await copy(tables.get("AspNetUserRoles"), `"UserId" in (${admin})`);
      }
      const history = `${service}."__EFMigrationsHistory"`;
      const done = await from.run(`copy ${history} to stdout;`);
      await to.write(`copy ${history} from stdin;\n${done.join("\n")}\n\\.\n`);
      await to.run("select 1;");
      console.log(`${service}: ${count} rows of ${companies.length} companies`);
    } finally { await Promise.all([from.close(), to.close()]); }
  }

  const identity = open(target("identity")), corehr = open(target("corehr")), performance = open(target("performance"));
  try {
    // Mail that was still waiting here isn't sent from there.
    await corehr.run(`update corehr."CoreNotifications" set "EmailSkippedReason" = 'saved-copy' where "EmailSentAt" is null and "EmailSkippedReason" is null; update corehr."InvitationSchedules" set "CanceledAt" = now() where "SentAt" is null and "CanceledAt" is null;`);
    await performance.run(`update performance."PerformanceOutboxMessages" set "SkippedReason" = 'saved-copy' where "DispatchedAt" is null and "SkippedReason" is null;`);
    const [[count, secrets, outside, administrators, taken]] = await identity.rows(`select (select count(*) from identity."Tenants"),
      (select count(*) from identity."AspNetUsers" where "PasswordHash" is not null) + (select count(*) from identity."RefreshTokens") + (select count(*) from identity."DataProtectionKeys") + (select count(*) from identity."PasswordResetTokens"),
      (select count(*) from identity."AspNetUsers" where "Email" !~ '\\.test$' and "Email" <> ${literal(PLATFORM_ADMIN)}),
      (select count(*) from identity."AspNetUsers" where "Email" = ${literal(PLATFORM_ADMIN)}),
      (select count(*) from identity."Tenants" where "Slug" = 'tms-consult' or "Name" = 'TMS Consult') + (select count(*) from identity."AspNetUsers" where "Email" like '%@tms-consult.test');`);
    const refuse = (why) => { throw new Error(`${why} Nothing was written.`); };
    if (+count !== companies.length) refuse(`${count} companies instead of ${companies.length}.`);
    if (secrets !== "0") refuse("A password, session or key is still in the set.");
    if (outside !== "0") refuse(`${outside} accounts have an address that could be real.`);
    if (administrators !== "1") refuse(`${PLATFORM_ADMIN} is missing.`);
    if (taken !== "0") refuse("The name TMS Consult or one of its addresses is taken: chapter 1 opens it on stage.");
  } finally { await Promise.all([identity.close(), corehr.close(), performance.close()]); }

  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  await Promise.all(SERVICES.map((s) => tool("pg_dump", ["-Fc", "--no-owner", "--no-privileges", "-f", path.join(work, `hris_${s}.dump`), target(s)])));
  for (const [store, root] of Object.entries(STORES)) {
    const folders = companies.map((c) => c.id.replaceAll("-", "")).filter((f) => fs.existsSync(path.join(root, f)));
    // No evidence yet is fine: an empty archive, so that putting back still clears the server's folder.
    if (!folders.length && store === "evidence") { fs.writeFileSync(path.join(work, `${store}.tar`), Buffer.alloc(10240)); continue; }
    if (!folders.length) throw new Error(`None of the companies has ${store}.`);
    const child = spawn("C:/Windows/System32/tar.exe", ["-cf", path.join(work, `${store}.tar`), "-C", root, ...folders], { stdio: ["ignore", "ignore", "inherit"] });
    if (await new Promise((resolve) => child.on("close", resolve))) throw new Error(`${store} couldn't be packed.`);
  }
  await tool("psql", ["-X", "-q", "-d", "postgres", ...SERVICES.flatMap((s) => ["-c", `drop database ${target(s)} with (force)`])]);
  console.log(companies.map((c) => c.name).join("\n"));
}

const started = Date.now();
try {
  await build();
  console.log(`${(fs.readdirSync(work).reduce((sum, f) => sum + fs.statSync(path.join(work, f)).size, 0) / 1e6).toFixed(1)} MB in ${work}, ${((Date.now() - started) / 1000).toFixed(0)}s`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
