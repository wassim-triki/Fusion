import { describe, expect, it } from "vitest";
import { brandCookieValue, brandFromCookie } from "./brand-style";
import {
  CONTROL_CONTRAST,
  TEXT_CONTRAST,
  brandCss,
  brandTokens,
  contrastRatio,
  previewScope,
} from "./palette";

describe("brand palette", () => {

  it("keeps the colour on buttons and deepens its ink until text in it reads on white", () => {
    const light = brandTokens("#ffd84d", "light");
    expect(light.primary).toBe("#ffd84d");
    expect(contrastRatio(light.primaryInk, "#ffffff")).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("lifts a colour too dark to see on dark surfaces", () => {
    const dark = brandTokens("#14213d", "dark");
    expect(contrastRatio(dark.primary, "#23232c")).toBeGreaterThanOrEqual(CONTROL_CONTRAST);
    expect(contrastRatio(dark.primaryInk, "#23232c")).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    expect(contrastRatio(dark.primary, dark.primaryForeground)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
  });

  it("outranks forced-dark parts like the sidebar", () => {
    expect(brandCss("#2f5fd0")).toContain(":root:root .dark{");
    expect(previewScope('x"]{}*{')).toBe('[data-brand-preview="x"]'.repeat(4));
  });

  it("reads only a colour and a sidebar style from the cookie", () => {
    expect(brandFromCookie("2F5FD0")).toEqual({ color: "#2f5fd0", sidebar: "graphite" });
    expect(brandFromCookie("2f5fd0.filled")).toEqual({ color: "#2f5fd0", sidebar: "filled" });
    expect(brandFromCookie(".tinted")).toEqual({ color: null, sidebar: "tinted" });
    expect(brandFromCookie("2f5fd0;}body{display:none")).toEqual({ color: null, sidebar: "graphite" });
    expect(brandFromCookie("2f5fd0.}body{")).toEqual({ color: "#2f5fd0", sidebar: "graphite" });
    expect(brandFromCookie(undefined)).toEqual({ color: null, sidebar: "graphite" });
    expect(brandCookieValue({ color: "#2F5FD0", sidebar: "graphite" })).toBe("2f5fd0");
    expect(brandCookieValue({ color: null, sidebar: "filled" })).toBe(".filled");
    expect(brandCookieValue({ color: null, sidebar: "graphite" })).toBe("");
  });
});
