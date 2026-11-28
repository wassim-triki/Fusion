---
name: carthage-was-testing
description: Carthage was a one-time test; seed data is never tied to a name, and names must read real, not demo-ish
metadata:
  type: feedback
---

Carthage Digital Group and its presets were a one-time test, not the demo's company (user 2026-11-26: "forget about this carthage thing, that was a thing of testing"; "We don't want our shit coupled with a name that we have to stick with").

Seed data can be renamed whenever we like, on one condition: it stays realistic. Real-sounding companies, people and sizes that make sense, never names that are obviously demo data ("Demo Co", "Test", "Acme", "Journey …").

**Why:** the Carthage scripts (`carthage-ids.cjs`, `prepare-carthage-demo.mjs`, "Carthage · Planning" tenants) welded tooling to one name; the demo must look like a real HRIS in use.

**How to apply:** keep names in one data file that scripts read; key nothing (files, ids, manifests, script names) to a company's name; don't propose Carthage for the demo. Applies to B-557 (Platform roster) and B-566 (walkthrough company). Related: [[graduation-demo-and-report]].

**Names are shown before they're used** (user 2026-11-27, on "Kairos Ingénierie", which I had picked alone: "that name is stupid af ... you should've suggested and waited for me to confirm"). They then rejected four options with "just pick a good corp name bro, and lose this french bullshit": a plain English corporate name, no French in the company or its files. Even after "just pick", I applied Stratum Engineering and got: "again you should've suggested and waited for confirmation". Always show names and wait, whatever they said before. They liked initials, place-style and coined names (not founder names or single words); picked TMS Consult; "we don't care about real life" (clashes with real firms are fine).
