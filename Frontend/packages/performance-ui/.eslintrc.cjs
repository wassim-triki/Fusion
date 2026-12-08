module.exports = {
  root: true,
  extends: ["@repo/eslint-config/base", "@repo/eslint-config/design-roles"],
  ignorePatterns: ["dist", "vitest.config.ts"],
};
