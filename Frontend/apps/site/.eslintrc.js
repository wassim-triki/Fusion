module.exports = {
  root: true,
  extends: ["@repo/eslint-config/next"],
  // Screens are cropped full-size captures and the page is a static export: plain images, no optimizer.
  rules: { "@next/next/no-img-element": "off" },
};
