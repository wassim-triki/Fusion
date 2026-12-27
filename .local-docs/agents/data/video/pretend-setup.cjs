// Rehearsals only: on a demo copy that is already set up, this browser sees a company with one setup step left (everyone still to be
// invited), and the sending is answered here. Nothing about invitations reaches the server. `on`: while Nadia is signed in.
module.exports = async (page, on) => {
  if (page.__pretend) return; page.__pretend = true; let sent = false;
  const json = async (route, change) => { const r = await route.fetch(), d = await r.json().catch(() => null); if (!d) return route.fulfill({ response: r }); change(d.data ?? d); await route.fulfill({ response: r, json: d }); };
  await page.route("**/api/**", async route => {
    const q = route.request(), u = q.url(), m = q.method(); if (!on()) return route.fallback();
    if (/people\/invitations$/.test(u)) {
      if (m === "GET") return json(route, d => Object.assign(d, { notSignedIn: 249, managers: 47, noEmail: 0, joinersOnFirstDay: 0, scheduled: [] }));
      await new Promise(r => setTimeout(r, 2500)); sent = true;
      return route.fulfill({ json: { isSuccess: true, data: { scheduled: null, invited: q.postDataJSON().employeeIds?.length ?? 249, linked: 0, alreadyActive: 0, notSent: 0 } } });
    }
    if (m !== "GET") return /identity\/guidance/.test(u) ? route.fulfill({ status: 204, body: "" }) : route.fallback();
    if (/\/identity\/guidance/.test(u)) return json(route, d => { d.guideHidden = false; });
    if (/people\/directory/.test(u)) return json(route, d => { for (const x of d.people ?? []) if (x.signIn && !/Nadia/.test(x.displayName)) x.signIn = { ...x.signIn, state: sent ? "Invited" : "NotInvited" }; });
    if (/access-subjects\/summary/.test(u)) return json(route, d => Object.assign(d, { invitePendingCount: sent ? 249 : 0, activeAccountCount: 1 }));
    return route.fallback();
  });
};
