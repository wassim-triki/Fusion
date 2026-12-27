// Tries the recorder on Nadia Ferjani's Home: changes no data, calls no AI. node make.cjs try --as-is
const EMAIL = "nadia.ferjani@tms-consult.test", BASE = "http://tms-consult.localhost:3000/";
module.exports = { theme: "light", apps: ["core"], mouse: { x: 1210, y: 330 }, warm: [{ as: EMAIL, paths: [BASE, BASE + "core/import", BASE + "core/people/invite"] }],
  scenes: [{ name: "home", plan: 9,
    async start({ page, signIn, there }) { await signIn(EMAIL, BASE); await there(page.getByText("Choose the spreadsheet").first()); },
    async run({ page, hold, move, to, glide, see, proof, hidden }) {
      const zone = page.locator("section[aria-label='Set up TMS Consult'] div.border-dashed").first(); await see("the drop area", zone); await hold(0.8, "whole");
      await glide("to the drop area", [zone], 1.5, 1, { dx: -100 }); await move(1500, 250, 0.4); const b = await zone.boundingBox(); await move(b.x + b.width / 2, b.y + b.height * 0.6, 1.4);
      const link = zone.getByText("Choose the spreadsheet").first(); await hold(0.4); await move(b.x + b.width * 0.9, b.y + b.height * 0.92, 0.5); await proof("Choose the spreadsheet", (await hidden(link)) ? page.getByText("Choose the spreadsheet").first() : link, 2, [zone], 1.6, { dx: -90 }); await glide("out", null, 1, 1);
    } }] };
