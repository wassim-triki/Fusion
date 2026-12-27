// One command per slice of the demo video (B-756). Run from anywhere:
//   node make.cjs slice-2                    the whole slice: services, starting data, warm-up, record, render, check, sheet of stills
//   node make.cjs slice-2 3-brand [4-…]      only these scenes again (next to each other), then render, check, sheet
//   node make.cjs slice-2 --timing           no recording: applies edit.json ({ "name of a rest or camera move": seconds }), --names lists them
//   --low      a small, quick video to check       --draft    in a folder of its own, few pictures, for trying a take
//   --as-is    leaves the data alone, whatever it is (looking only: refused for a scene that changes data)
//   --every-picture   the old way: a picture for every frame, changed or not      --gpu   the graphics card draws the page
//   SHIFT=-4 (set before the command) puts the filming browser's clock back that many hours, for the greeting; the server's stays
//   --speed=1.5       the page moves that much faster while it is filmed (only when pictures take that much less time)
// It never goes further with the company than the scenes themselves do. These allow it, one thing each, and each needs the
// user's yes, every time: --open-company, --delete-company (for good, then opened again), --drop-import (the open import),
// --bring-in (the people come in off camera).
// The slices are in slices/, the videos in ../../.work/video/<slice>/. It stops at the first problem and says what it is.
const { spawn } = require("child_process"), fs = require("fs"), os = require("os"), path = require("path");
const args = process.argv.slice(2), flag = n => args.includes("--" + n), [slice, ...only] = args.filter(a => !a.startsWith("--"));
const stop = m => { throw new Error(m); }, KNOWN = ["timing", "names", "low", "draft", "as-is", "every-picture", "gpu", "open-company", "delete-company", "drop-import", "bring-in"];
const speed = +(args.find(a => a.startsWith("--speed="))?.slice(8) ?? 1);
const run = (script, ...a) => new Promise((ok, no) => spawn(process.execPath, [path.join(__dirname, script), ...a], { stdio: "inherit" }).on("close", c => c ? no(new Error(script + " failed")) : ok()));
const status = async url => { try { return (await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(90000) })).status; } catch { return 0; } };

let t = Date.now(); const times = [], done = what => { times.push(`${what} ${Math.round((Date.now() - t) / 1000)}s`); t = Date.now(); };
let awake; process.on("exit", () => awake?.kill());

(async () => {
  const odd = args.find(a => a.startsWith("--") && !KNOWN.includes(a.slice(2)) && !a.startsWith("--speed=")); if (odd) stop("no such option: " + odd); if (!(speed > 0)) stop("--speed needs a number");
  const file = path.join(__dirname, "slices", slice + ".cjs"); if (!slice || !fs.existsSync(file)) stop("no such slice: " + (slice ?? "give its name"));
  const { scenes, apps = [], warm = [], mouse = { x: 860, y: 700 }, context, theme, files } = require(file);
  const dir = path.resolve(__dirname, "../../.work/video", slice + (flag("draft") ? "-draft" : "")); fs.mkdirSync(dir, { recursive: true });
  // The laptop must not sleep half way.
  awake = spawn("pwsh", ["-NoProfile", "-Command", `Add-Type -Name P -Namespace W -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint f);'; while (Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue) { [void][W.P]::SetThreadExecutionState([uint32]2147483649); Start-Sleep 20 }`], { stdio: "ignore", windowsHide: true });

  if (!flag("timing") && !flag("names")) {
    const chosen = only.length ? scenes.filter(s => only.includes(s.name)) : scenes, first = scenes.indexOf(chosen[0]);
    if (only.length !== 0 && chosen.length !== only.length) stop("scenes of this slice: " + scenes.map(s => s.name).join(", "));
    if (chosen.some((s, i) => scenes[first + i] !== s)) stop("the scenes must follow each other; run the command twice");
    if (scenes.slice(0, first).some(s => !fs.existsSync(path.join(dir, "scenes", s.name, "take.json"))) && !flag("draft")) stop("record the scenes before it first");
    if (!process.env.FUSION_LOCAL_PASSWORD) stop("FUSION_LOCAL_PASSWORD is not set");
    if (os.freemem() < 1.3e9) stop(`only ${(os.freemem() / 1e9).toFixed(1)} GB of memory is free: close something first`);
    for (const [what, url] of [["the shell", "http://localhost:3000/"], ["the gateway", "http://localhost:5000/health"], ["Mailpit", "http://localhost:8025/api/v1/info"],
      ...apps.map(a => ["the " + a + " app", "http://localhost:" + { platform: 3007, core: 3002, performance: 3004 }[a] + "/" + a])]) { const s = await status(url); if (!s || s >= 500) stop(what + " isn't answering"); }
    done("services");

    const state = await import("./state.mjs"), changes = chosen.some(s => s.leaves);
    if (flag("as-is")) { if (changes) stop("this changes data: not with --as-is"); }
    else { if (chosen[0].needs) console.log("starting data:", await state.put(chosen[0].needs, { openCompany: flag("open-company"), deleteCompany: flag("delete-company"), dropImport: flag("drop-import"), bringIn: flag("bring-in") })); if (files) state.files(); }
    done("starting data");

    const company = state.memo();
    if (warm.length) await warmUp(warm);
    done("warm-up");

    // Where the cursor was when the scene before ended, so a scene recorded alone still joins.
    const before = scenes[first - 1], take = before && path.join(dir, "scenes", before.name, "take.json"), end = take && fs.existsSync(take) && JSON.parse(fs.readFileSync(take)).seq.at(-1);
    // A scene that changes the company notes itself before and after, so a stopped take is known for what it did.
    const begin = s => { if (s.leaves) state.remember({ doing: s.name }); }, finish = s => { if (s.leaves) state.remember({ stage: s.leaves, doing: null }); };
    await require("./record.cjs")({ dir, mouse: end ? { x: end.x, y: end.y } : mouse, draft: flag("draft"), theme, context, shiftHours: +(process.env.SHIFT ?? 0), scenes: chosen, company, everyPicture: flag("every-picture"), gpu: flag("gpu"), speed, begin, finish });
    const have = scenes.filter(s => fs.existsSync(path.join(dir, "scenes", s.name, "take.json")));
    fs.writeFileSync(path.join(dir, "scenes.json"), JSON.stringify(have.map(s => s.name))); done("record");
  }
  if (flag("names")) { for (const s of JSON.parse(fs.readFileSync(path.join(dir, "scenes.json")))) for (const m of JSON.parse(fs.readFileSync(path.join(dir, "scenes", s, "take.json"))).marks) if (m.rest) console.log(`${s}  "${m.rest}": ${m.sec}`); return; }

  const video = path.join(dir, slice + (flag("low") ? "-low" : "") + ".mp4"), fresh = path.join(dir, "new.mp4"), sheet = path.join(dir, "sheet.jpg");
  await run("render.cjs", dir, fresh, ...(flag("low") ? ["low"] : [])); done("render");
  // A film that isn't right is kept beside the last good one, never in its place.
  const right = await run("check.cjs", fresh, sheet, dir, file).then(() => true, () => false); done("check and sheet");
  if (!right) { const kept = video.replace(".mp4", "-not-right.mp4"); fs.renameSync(fresh, kept); stop(`the film isn't right: ${path.join(dir, "verdict.txt")}\n  kept as ${kept}`); }
  if (fs.existsSync(video)) fs.renameSync(video, video.replace(".mp4", "-before.mp4")); fs.renameSync(fresh, video);
  console.log(`\n${video}\n${sheet}\n${times.join(", ")}`);
})().then(() => process.exit(0), e => { console.error("\nSTOPPED: " + e.message); process.exit(1); });

// Opens the pages once, so the development server has built them before the camera runs. warm: [{ as: email, paths: [] }]
async function warmUp(list) {
  const { chromium } = require("C:/Code/EY/Fusion/Frontend/node_modules/playwright"), browser = await chromium.launch();
  try {
    for (const { as, paths } of list) {
      const page = await (await browser.newContext()).newPage(); page.setDefaultTimeout(90000);
      if (as) await require("./record.cjs").signIn(page, as);
      for (const p of paths) { await page.goto(p.startsWith("http") ? p : "http://localhost:3000" + p, { waitUntil: "load" }).catch(() => {}); await page.waitForTimeout(700); }
    }
  } finally { await browser.close(); }
}
