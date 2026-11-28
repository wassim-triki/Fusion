import { isEmailAddress } from "@repo/ds/lib/email";
import type { CompanySummary } from "@/features/companies/api";
import type { TenantModule } from "@/features/tenants/api";

/** The colours offered at opening (explorer B-556 "open"); the last is Fusion's own ink, sent as no colour. */
export const SWATCHES = [
  "#C2410C",
  "#FFE600",
  "#1D4ED8",
  "#0F766E",
  "#7C3AED",
  "#BE185D",
  "#2E2E38",
] as const;
export const NO_COLOUR = "#2E2E38";

/** Identity's logo rule (BrandLogo): a PNG up to 512 KB. */
export const LOGO_MAX_BYTES = 512 * 1024;

/** On at opening unless turned off; Core HR is always on. */
export const DEFAULT_ON: TenantModule[] = ["CoreHR", "Performance", "Assistant"];

export interface OpenDraft {
  name: string;
  colour: string;
  /** A PNG data URL, or null for the initial on the colour. */
  logo: string | null;
  modules: TenantModule[];
  admin: string;
  email: string;
}

export type OpenField = "name" | "admin" | "email" | "logo";
export type OpenErrors = Partial<Record<OpenField, OpenProblem>>;
export type OpenProblem =
  | "nameRequired"
  | "nameLength"
  | "taken"
  | "adminRequired"
  | "adminLength"
  | "emailRequired"
  | "emailInvalid"
  | "logoInvalid";

/** Identity's own slug rule (Tenant.GenerateSlug): accents folded, then lowercase runs of letters and digits joined by hyphens. */
export function slugOf(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Mn}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/, "");
  return slug || "tenant";
}

/** Whether another company already holds this name or its address; archived ones still hold theirs. */
export function isTaken(name: string, companies: CompanySummary[]): boolean {
  const trimmed = name.trim();
  if (!trimmed) return false;
  const slug = slugOf(trimmed);
  return companies.some(
    (company) =>
      company.slug === slug ||
      company.name.trim().toLowerCase() === trimmed.toLowerCase()
  );
}

/** The first free variant offered when the name is taken: "Name TN", then "Name TN 2"… */
export function freeVariant(name: string, companies: CompanySummary[]): string {
  const base = `${name.trim()} TN`;
  if (!isTaken(base, companies)) return base;
  for (let n = 2; ; n++)
    if (!isTaken(`${base} ${n}`, companies)) return `${base} ${n}`;
}

/** The administrator's typed name split as Identity keeps it: the first word, then the rest. */
export function splitName(full: string): { first: string; last: string } {
  const words = full.trim().split(/\s+/).filter(Boolean);
  return { first: words[0] ?? "", last: words.slice(1).join(" ") };
}

export function validate(
  draft: OpenDraft,
  companies: CompanySummary[]
): OpenErrors {
  const errors: OpenErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = "nameRequired";
  else if (name.length < 2 || name.length > 100) errors.name = "nameLength";
  else if (isTaken(name, companies)) errors.name = "taken";

  const { first, last } = splitName(draft.admin);
  if (!first) errors.admin = "adminRequired";
  else if (first.length > 100 || last.length > 100) errors.admin = "adminLength";

  const email = draft.email.trim();
  if (!email) errors.email = "emailRequired";
  else if (!isEmailAddress(email)) errors.email = "emailInvalid";
  return errors;
}

export type StepState = "done" | "now" | "bad" | "later";

export interface HandoverStep {
  key: "opened" | "delivered" | "activated" | "people";
  state: StepState;
  at: string | null;
}

/**
 * The live handover after Open, from the company's summary: opened, invitation delivered, password set and
 * activated, people brought in. Identity doesn't record the email being opened, so that step isn't drawn.
 */
export function handoverOf(company: CompanySummary): HandoverStep[] {
  const activated = company.activatedAt !== null;
  const delivery = company.invitation?.lastDeliveryOutcome ?? null;
  const delivered: StepState = activated
    ? "done"
    : delivery === "Failed" || company.invitation?.state === "Expired"
      ? "bad"
      : delivery === "Sent"
        ? "done"
        : "now";
  return [
    { key: "opened", state: "done", at: company.openedAt },
    { key: "delivered", state: delivered, at: null },
    {
      key: "activated",
      state: activated ? "done" : delivered === "done" ? "now" : "later",
      at: company.activatedAt,
    },
    {
      key: "people",
      state: company.firstImportAt ? "done" : activated ? "now" : "later",
      at: company.firstImportAt,
    },
  ];
}
