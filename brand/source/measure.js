// node measure.js <abs path to .local-docs/agents/plans>: reads the round 2 explorer's D2 layout in Chromium.
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const fs = require("fs");
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto("file:///" + process.argv[2] + "/B-332-brand-explorer.round2.html");
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(1500);
  const m = await p.evaluate(() => {
    layout("d2");
    const c = WMS.d2; const font = `${c.weight} 100px "${c.family}"`;
    const meas = document.getElementById("measure");
    meas.innerHTML = `<text x="0" y="200" style="${textStyle(c)}">${c.text}</text>`;
    const t = meas.firstChild; const pos = [...c.text].map((_, i) => [t.getStartPositionOfChar(i).x, t.getEndPositionOfChar(i).x]);
    const o = inkBox("o", font), cap = inkBox("H", font).a, all = inkBox(c.text, font);
    return { L: LAYOUT.d2, pos, o, cap, all, fontsOk: document.fonts.check(font) };
  });
  fs.writeFileSync(require("path").join(__dirname, "explorer-layout.json"), JSON.stringify(m, null, 1));
  console.log(JSON.stringify({ pos: m.pos, o: m.o, cap: m.cap, all: m.all, L: { ...m.L, inner: undefined }, ok: m.fontsOk }));
  await b.close();
})();
