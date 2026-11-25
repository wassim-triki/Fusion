/**
 * Where the tenant record's destinations are, and how a link to one is built.
 *
 * Pure, and separate from the shell, because two of these rules are easy to get
 * subtly wrong and impossible to notice: the active-destination comparison has
 * to strip the shell's base path, and the directory query has to be re-encoded
 * rather than spliced in — it carries its own `=` and `&`, so appending it raw
 * makes the record's route absorb it and lose the way back.
 */

export interface RecordDestination {
  /** Appended to the tenant route. Empty is the record's base destination. */
  segment: string;
  /** Names it in the `record.destinations` catalogue. */
  id: "overview" | "access" | "products" | "activity";
}

/**
 * Fixed, and in this order, for every tenant in every state. An operator who
 * learns where Products is on one tenant must not have to look for it on
 * another.
 *
 * Four destinations, not six: the record shows only what Platform legitimately
 * owns, and that is Overview (summary), Access (administrative continuity),
 * Products (entitlements), and Activity (control-plane audit). Operations and
 * Settings are deferred until they hold something substantial rather than kept
 * as empty tabs.
 */
export const RECORD_DESTINATIONS: RecordDestination[] = [
  { segment: "", id: "overview" },
  { segment: "access", id: "access" },
  { segment: "products", id: "products" },
  { segment: "activity", id: "activity" },
];

/** The tenant's base route, which is also its Overview destination. */
export function recordBaseHref(tenantId: string): string {
  return `/tenants/${tenantId}`;
}

export function destinationHref(tenantId: string, segment: string): string {
  const base = recordBaseHref(tenantId);
  return segment ? `${base}/${segment}` : base;
}

/**
 * The suffix every link inside the record carries so the directory behind it
 * survives. Re-encoded, not appended raw.
 */
export function recordQuery(from: string | null): string {
  return from ? `?from=${encodeURIComponent(from)}` : "";
}

/**
 * Whether a destination is the one being viewed. The shell serves this app
 * under a base path, so the comparison is made on the app's own route rather
 * than on what the browser shows.
 */
export function isActiveDestination(
  pathname: string,
  tenantId: string,
  segment: string
): boolean {
  const current = pathname.replace(/^\/platform/, "") || "/";
  return current === destinationHref(tenantId, segment);
}
