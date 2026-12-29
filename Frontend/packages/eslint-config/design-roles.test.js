// Fixtures for the design-role guards: `node --test` from this package.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Linter } = require("eslint");
const designRoles = require("./design-roles");

function warnings(code) {
  const linter = new Linter();
  return linter
    .verify(code, {
      ...designRoles,
      parserOptions: { ecmaVersion: "latest", sourceType: "module", ecmaFeatures: { jsx: true } },
    })
    .map((message) => message.message);
}

test("a fixed or browser locale warns and points to the shared formatters", () => {
  const cases = {
    'new Intl.NumberFormat("en-GB").format(n);': "@repo/ds/lib/numbers",
    'Intl.NumberFormat(undefined, { notation: "compact" });': "@repo/ds/lib/numbers",
    'new Intl.DateTimeFormat("en-US", { month: "short" });': "@repo/ds/lib/dates",
    'date.toLocaleDateString("en-GB", { day: "numeric" });': "@repo/ds/lib/dates",
    "date.toLocaleTimeString();": "@repo/ds/lib/dates",
    "count.toLocaleString();": "@repo/ds/lib/numbers",
    'count.toLocaleString("en-GB");': "@repo/ds/lib/numbers",
  };
  for (const [code, pointer] of Object.entries(cases)) {
    const found = warnings(code);
    assert.equal(found.length, 1, code);
    assert.ok(found[0].includes(pointer), `${code}: ${found[0]}`);
  }
});
