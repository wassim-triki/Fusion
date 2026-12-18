import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Radius roles (tokens.css) must merge like built-in radii, so `rounded-control rounded-full` resolves
// to one corner instead of keeping both classes (which also left squircle shape on circles).
const RADIUS_ROLES = ["detail", "control", "control-sm", "surface", "menu", "inset", "nested"];

// Size roles (B-776): `h-control`, `size-control-sm`, `p-surface`… merge like spacing steps, so a caller's `h-9` replaces
// the role instead of both classes landing on the element.
const SPACING_ROLES = ["control", "control-sm", "surface"];

// Type roles set size, weight and line height together: one per element, the caller's winning over a component's.
const TYPE_ROLES = ["display", "moment", "moment-figure", "page-title", "section-title", "subsection-title", "panel-title", "body", "body-secondary", "narrative", "label", "control", "control-label", "control-strong", "meta", "meta-strong", "mark", "eyebrow", "figure", "metric", "metric-lg", "metric-md", "code"];

// eslint-disable-next-line no-restricted-syntax -- a tailwind-merge class group name, not a type role
const twMerge = extendTailwindMerge<"type-role">({
  extend: {
    theme: { radius: RADIUS_ROLES, spacing: SPACING_ROLES },
    // eslint-disable-next-line no-restricted-syntax -- the class group name, not a type role
    classGroups: { "type-role": [{ type: TYPE_ROLES }] },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
