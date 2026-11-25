import { History, Home } from "@repo/ds/icons";
import type { ShellNavSection } from "@repo/ds/shell";

/** Platform's own pages, for the breadcrumb. Labels are keys of the `frame.nav` catalogue, resolved by `usePlatformNav`. */
export const PLATFORM_NAV: ShellNavSection = {
  items: [
    { label: "home", href: "/", icon: Home, exact: true },
    { label: "activity", href: "/activity", icon: History },
  ],
};
