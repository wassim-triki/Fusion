module.exports = {
  root: true,
  extends: ["@repo/eslint-config/base", "@repo/eslint-config/design-roles"],
  ignorePatterns: ["vitest.config.ts", "src/__tests__"],
};
