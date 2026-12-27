// The first part of the Core HR film, cut to the user's notes of 2026-12-25 (evening) from what was already filmed: nothing is
// recorded and nothing deleted. ../cut-core-1.cjs makes its takes; then node make.cjs core-1-cut --timing. core-1.cjs is the one to film.
const plan = { "1-drop": 5.4, "2-questions": 15.4, "3-problems": 11.8, "4-in": 5.5, "5-roles": 19.5, "6-settings": 0, "7-invite": 25.5, "8-karim": 1.6, "9-joins": 8.6, "10-his": 28.6 };
module.exports = { scenes: Object.entries(plan).map(([name, sec]) => ({ name, ...(sec ? { plan: sec } : {}) })) };
