"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "../components/ui/breadcrumb";
import type { ShellNavItem } from "./types";
import { useBreadcrumbOverridesMap } from "./breadcrumb-overrides";

// Record ids: UUIDs and Core HR's stable employee keys (E-<32 hex>), never shown raw.
const UUID_SEGMENT_REGEX =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}|E-[0-9a-f]{32})$/i;

function humanize(segment: string): string {
  return segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, " ");
}

function resolveLabel(
  segment: string,
  navItems: ShellNavItem[],
  overrides: Map<string, string>,
  details: string,
  routeSegments?: ReadonlySet<string>,
): string {
  if (UUID_SEGMENT_REGEX.test(segment)) {
    return overrides.get(segment) ?? details;
  }
  const fromOverride = overrides.get(segment);
  if (fromOverride) return fromOverride;

  const fromNav = navItems.find((item) => {
    const navSegment = item.href.replace(/^\//, "");
    return navSegment === segment;
  });
  if (fromNav) return fromNav.label;

  // A segment no route has came from the address: a wrong link is never read back.
  if (routeSegments && !routeSegments.has(segment)) return details;

  return humanize(segment);
}

export interface AppBreadcrumbProps {
  /** The app name shown as the root breadcrumb (e.g. "Core", "Performance"). */
  appName: string;
  /** Current pathname from the router (e.g. "/employees/abc-123"). */
  pathname: string;
  /** Flat list of nav items used for label resolution. */
  navItems: ShellNavItem[];
  /** Dynamic label overrides keyed by path segment. */
  overrides?: Map<string, string>;
  /** The folders the app's routes have; anything else in the address isn't shown as typed. */
  routeSegments?: ReadonlySet<string>;
  /** Transform a relative href into a full link target (e.g. for tenant context). */
  buildHref?: (href: string) => string;
  /** Segments that are levels without a page of their own: shown, not linked. */
  unlinked?: ReadonlySet<string>;
  /** Segments left out of the trail (a container like `cycles/{id}` that means nothing to a person). */
  hidden?: (segment: string, index: number, segments: readonly string[]) => boolean;
}

/**
 * The top bar's breadcrumb for every module (D-119): module › section › record, from the URL path. Labels resolve in
 * order: what the page registered (`useBreadcrumbLabel`, a record's name for its id), the shell's overrides, the nav
 * item's label, the humanized segment. The last crumb is the page; a level without a page isn't a link.
 */
export function AppBreadcrumb({
  appName,
  pathname,
  navItems,
  overrides: shellOverrides,
  routeSegments,
  buildHref,
  unlinked,
  hidden,
}: AppBreadcrumbProps) {
  const t = useTranslations("ds.breadcrumb");
  const pageLabels = useBreadcrumbOverridesMap();
  const overrides = useMemo(
    () => new Map([...(shellOverrides ?? new Map<string, string>()), ...pageLabels]),
    [shellOverrides, pageLabels]
  );
  const all = useMemo(() => {
    const clean = pathname.replace(/^\/+/, "") || "";
    return clean ? clean.split("/").filter(Boolean) : [];
  }, [pathname]);

  const link = (href: string) =>
    buildHref ? buildHref(href) : href;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {all.length === 0 ? (
          <BreadcrumbItem>
            <BreadcrumbPage>{appName}</BreadcrumbPage>
          </BreadcrumbItem>
        ) : (
          <>
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link href={link("/")}>{appName}</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            {all.map((segment, index) => {
              if (hidden?.(segment, index, all)) return null;
              const isLast = index === all.length - 1;
              const href = "/" + all.slice(0, index + 1).join("/");
              const label = resolveLabel(segment, navItems, overrides, t("details"), routeSegments);
              return (
                <React.Fragment key={href}>
                  <BreadcrumbSeparator />
                  <BreadcrumbItem>
                    {isLast ? (
                      <BreadcrumbPage>{label}</BreadcrumbPage>
                    ) : unlinked?.has(segment) ? (
                      <span className="text-muted-foreground">{label}</span>
                    ) : (
                      <BreadcrumbLink asChild>
                        <Link href={link(href)}>{label}</Link>
                      </BreadcrumbLink>
                    )}
                  </BreadcrumbItem>
                </React.Fragment>
              );
            })}
          </>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
