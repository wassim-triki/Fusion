// Chapter 1's opening, filmed again (0:00 to 0:18.5): the Fusion team's new sign-in and new Home, up to "Open a company".
// Saves nothing. Every TMS Consult is left out of what the page is sent, since the film hasn't opened it yet: the companies
// and what happened. All of Home's numbers are counted by the page from that list, so they agree.
const { button, calm, scenes } = require("../kit.cjs");
const EMAIL = "admin@fusionhr.app", BASE = "http://localhost:3000/", OURS = /^TMS Consult/;
const hello = page => page.getByRole("heading", { level: 1, name: /good (morning|afternoon|evening)/i });
const without = async page => {
  const drop = key => async x => { const a = await x.fetch(), j = await a.json(); const list = Array.isArray(j.data) ? j.data : null; if (!list) throw new Error("not a list: " + key); j.data = list.filter(e => !OURS.test(e[key])); await x.fulfill({ response: a, json: j }); };
  await page.route(/platform-admin\/companies(\?|$)/, drop("name")); await page.route(/platform-admin\/activity(\?|$)/, drop("tenantName"));
};
module.exports = {
  theme: "dark", apps: ["platform"], mouse: { x: 1100, y: 640 }, warm: [{ as: EMAIL, paths: ["/platform", "/platform/open"] }],
  scenes: scenes([
    { name: "1-opening", plan: 32, still: 6, cut: true,
      async enter(r) {
        const { page } = r; if (!r.who) { await calm(page); await without(page); } r.who = "nobody";
        await page.goto(BASE + "auth/signin"); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.context().clearCookies();
        await page.goto(BASE + "auth/signin"); await r.there(page.locator("input[type=email]")); await page.evaluate(() => document.activeElement?.blur());
      },
      async film({ page, rest, press, open, move, type, see, rollTo, roll }) {
        const email = page.locator("input[type=email]"), pass = page.locator("input[type=password]"), main = page.locator("main").first();
        await move(1100, 640, 0.02); await see("Fusion back office", email); await rest(1.6, "the sign-in");
        await press("the email", email, 0.2, { fx: 0.4 }); await type(EMAIL, 1.6); if ((await email.inputValue()) !== EMAIL) throw new Error("email did not stay"); await rest(0.5);
        await open("Continue", button(page, "Continue"), pass); await press("the password", pass, 0.2, { fx: 0.4 }); await type(process.env.FUSION_LOCAL_PASSWORD, 0.9); await rest(0.4);
        await open("Sign in", page.getByRole("button", { name: /^Sign in/ }), hello(page)); await move(1500, 500, 0.6); if (await main.getByText(/TMS Consult/).count()) throw new Error("TMS Consult is on the page");
        await see("the new Home", hello(page)); await rest(4, "who needs Fusion's team");
        const list = main.getByRole("heading", { name: "Companies", exact: true }); await rollTo(list, 0.12, 2.2); await see("every company", list); await rest(3.8, "the companies");
        await roll(-3000, 1.8); await rest(0.6, "Home again");
        await open("Open a company", page.getByRole("link", { name: "Open a company", exact: true }).last(), page.locator("#open-name")); await rest(0.8, "the form");
      } },
  ]),
};
