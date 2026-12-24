"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { ArrowRight, Search } from "@repo/ds/icons";
import type { AccessAuditEventDto, EmployeeFieldDefinitionDto, FusionSettingsSection, RoleCellDto, SettingsAuditEventDto } from "@repo/api";
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ds";
import { formatDate, formatTime } from "@repo/ds/lib/dates";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import { useAccessAudit } from "@/features/settings/api/use-core-access";
import { useSettingsAudit } from "@/features/settings/api/use-tenant-settings";
import { AUDIT_SECTION_IDS } from "@/features/settings/core-settings";
import { sayInEnglish, useSettingsSay, type Say } from "@/features/settings/say";
import { settingWords } from "@/features/settings/roles/role-words";
import { audienceOf } from "./employee-fields";
import { BRAND_LANGUAGES as LANGUAGES } from "@repo/auth/brand-studio";
import { PageFailure } from "@repo/auth";
import { usePeopleDirectory } from "@/features/people/api/use-people-directory";
import { PersonFace } from "../../people/components/workforce-ui";
import { ChangeHistorySkeleton } from "../section-skeletons";

/** The profile fields Employee fields names (`employeeFields.fields.<key>.label`). */
const FIELDS = new Set(["firstName", "lastName", "email", "hireDate", "phone", "jobTitle", "workLocation", "employmentType"]);

/** The audiences a field's visibility is set for (`changeHistory.audience.<key>`). */
const AUDIENCES = new Set(["visibleToManager", "visibleToEmployee"]);

/** One before → after line of a change, in the words its page uses. */
export interface ChangeLine {
  label: string;
  before: string;
  after: string;
  /** The change as a sentence, for the entry's headline. */
  sentence: string;
}

export interface HistoryEntry {
  id: string;
  at: Date;
  /** Null when the module couldn't name who made the change. */
  actor: string | null;
  /** The settings section's id, or the audit's own when Settings has no section for it. */
  section: string;
  headline: string;
  lines: ChangeLine[];
}

function flatten(value: unknown, prefix = "", into: Record<string, unknown> = {}): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, child] of Object.entries(value)) flatten(child, prefix ? `${prefix}.${key}` : key, into);
  } else if (prefix) {
    into[prefix] = value;
  }
  return into;
}

function parse(json: string | null): unknown {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

const IGNORED = /(^|\.)(version|downstreamConsumers|usesDefaultBranding|displayName|locale|timeZone|visible)$/;

/** A changed value, described the way Settings shows it. */
export function describeChange(path: string, before: unknown, after: unknown, say: Say = sayInEnglish): ChangeLine {
  const said = (key: string, values?: Record<string, string | number>) => say(`changeHistory.${key}`, values);
  const field = /employeeFieldConfig\.(\w+)\.(\w+)$/.exec(path);
  if (field) {
    const name = FIELDS.has(field[1]!) ? say(`employeeFields.fields.${field[1]}.label`) : field[1]!;
    if (AUDIENCES.has(field[2]!)) {
      const audience = { label: said(`audience.${field[2]}.label`), who: said(`audience.${field[2]}.who`) };
      const seen = (value: unknown) => said(value ? "seesIt" : "hidden");
      return {
        label: said("fieldAudience", { field: name, audience: audience.label }),
        before: seen(before),
        after: seen(after),
        sentence: said(after ? "nowSee" : "noLongerSee", { field: name, who: audience.who }),
      };
    }
    if (field[2] === "required") {
      const yes = (value: unknown) => said(value ? "required" : "optional");
      return {
        label: said("requiredLabel", { field: name }),
        before: yes(before),
        after: yes(after),
        sentence: said(after ? "nowRequired" : "nowOptional", { field: name }),
      };
    }
  }
  const self = /selfService\.canEdit(\w+)$/.exec(path);
  if (self) {
    const their = said(`selfNouns.${self[1] === "Phone" ? "Phone" : "PreferredName"}`);
    const can = (value: unknown) => said(value ? "yes" : "no");
    return {
      label: said("selfLabel", { their }),
      before: can(before),
      after: can(after),
      sentence: said(after ? "selfCan" : "selfCannot", { their }),
    };
  }
  if (path.endsWith("orgChart.audience")) {
    const audience = (value: unknown) => (value === "ManagersAndHr" ? "ManagersAndHr" : "Everyone");
    return {
      label: say("employeeFields.orgChart.title"),
      before: say(`employeeFields.orgChart.${audience(before)}.label`),
      after: say(`employeeFields.orgChart.${audience(after)}.label`),
      sentence: say(`employeeFields.consequence.orgChart${audience(after)}`),
    };
  }
  const count = (value: unknown) => (typeof value === "number" ? value : Number(value));
  if (path.endsWith("inviteExpiryDays"))
    return {
      label: said("expiryLabel"),
      before: said("days", { count: count(before) }),
      after: said("days", { count: count(after) }),
      sentence: said("expirySentence", { before: String(before), after: String(after) }),
    };
  if (path.endsWith("resendCooldownHours"))
    return {
      label: said("cooldownLabel"),
      before: said("hours", { count: count(before) }),
      after: said("hours", { count: count(after) }),
      sentence: said("cooldownSentence", { before: String(before), after: String(after) }),
    };
  if (path.endsWith("pendingInviteBehavior")) {
    const name = (value: unknown) => said(value === "KeepExisting" ? "keep" : "fresh");
    const choice = name(after);
    return {
      label: said("reinviteLabel"),
      before: name(before),
      after: choice,
      sentence: said("reinviteSentence", { choice: choice.charAt(0).toLowerCase() + choice.slice(1) }),
    };
  }
  if (path === "team-and-job-changes") {
    const mode = (value: unknown) => said(`mode.${value === "required" || value === "off" ? value : "on"}`);
    return {
      label: said("notificationLabel"),
      before: mode(before),
      after: mode(after),
      sentence: said("notificationSentence", { mode: mode(after) }),
    };
  }
  if (path.endsWith("defaultAccessProfileId")) {
    const role = (value: unknown) => said(value ? "chosenRole" : "defaultRole");
    return { label: said("roleLabel"), before: role(before), after: role(after), sentence: said("roleSentence") };
  }
  const text = (value: unknown) => (value === null || value === undefined || value === "" ? said("none") : String(value));
  const name = path.split(".").pop() ?? path;
  return { label: name, before: text(before), after: text(after), sentence: said("otherSentence", { name }) };
}

/** A change to the list of fields, one line per field and what changed on it (B-860). */
function fieldLines(before: EmployeeFieldDefinitionDto[], after: EmployeeFieldDefinitionDto[], say: Say): ChangeLine[] {
  const none = say("changeHistory.none");
  const was = new Map(before.map((field) => [field.key, field]));
  const is = new Set(after.map((field) => field.key));
  const type = (field: EmployeeFieldDefinitionDto) => say(`employeeFields.types.${field.type}`);
  const changed = after.flatMap((field): ChangeLine[] => {
    const old = was.get(field.key);
    if (!old) return [{ label: field.label, before: none, after: type(field), sentence: say("changeHistory.fieldAdded", { field: field.label }) }];
    const line = (column: string, from: string, to: string): ChangeLine[] => {
      const label = say("employeeFields.cell", { field: field.label, column });
      return from === to ? [] : [{ label, before: from, after: to, sentence: label }];
    };
    const required = (value: boolean) => say(`changeHistory.${value ? "required" : "optional"}`);
    return [
      ...line(say("changeHistory.roles.name"), old.label, field.label),
      ...line(say("employeeFields.fieldType"), type(old), type(field)),
      ...line(say("employeeFields.showsIn"), say(`employeeFields.areas.${old.area}`), say(`employeeFields.areas.${field.area}`)),
      ...line(say("employeeFields.seenBy"), say(`employeeFields.audience.${audienceOf(old)}`), say(`employeeFields.audience.${audienceOf(field)}`)),
      ...line(say("employeeFields.changedBy"), say(`employeeFields.editors.${old.changedBy}`), say(`employeeFields.editors.${field.changedBy}`)),
      ...line(say("employeeFields.required"), required(old.required), required(field.required)),
    ];
  });
  const removed = before.filter((field) => !is.has(field.key)).map((field) => (
    { label: field.label, before: type(field), after: none, sentence: say("changeHistory.fieldRemoved", { field: field.label }) }));
  return [...changed, ...removed];
}

/** The values a settings entry changed, as lines. */
export function changeLines(beforeJson: string | null, afterJson: string | null, say: Say = sayInEnglish): ChangeLine[] {
  const before = flatten(parse(beforeJson));
  const after = flatten(parse(afterJson));
  return Object.keys({ ...before, ...after })
    .filter((path) => !IGNORED.test(path) && JSON.stringify(before[path]) !== JSON.stringify(after[path]))
    .flatMap((path) => path === "fields" && Array.isArray(before[path]) && Array.isArray(after[path])
      ? fieldLines(before[path], after[path], say)
      : [describeChange(path, before[path], after[path], say)]);
}

function actorOf(name: string | null | undefined): string | null {
  return name && name !== "Unknown" ? name : null;
}

/**
 * A settings change as an entry. Without lines it falls back to the audit's summary, which the service writes in
 * English: other languages say a plain "Changed settings" instead.
 */
function fromSettings(entry: SettingsAuditEventDto, say: Say, english: boolean): HistoryEntry {
  const lines = changeLines(entry.beforeJson, entry.afterJson, say);
  return {
    id: `settings:${entry.id}`,
    at: new Date(entry.occurredAt),
    actor: actorOf(entry.actorName),
    section: AUDIT_SECTION_IDS[entry.sectionId] ?? entry.sectionId,
    headline: lines[0]
      ? lines.length > 1
        ? say("changeHistory.andMore", { sentence: lines[0].sentence, count: lines.length - 1 })
        : lines[0].sentence
      : english
        ? entry.summary
        : say("changeHistory.settingsChange"),
    lines,
  };
}

/** A person's roles as Identity's audit records them (`UserAccessAssignmentDto`). */
interface Holder {
  userId?: string;
  fullName?: string | null;
  email?: string;
  accessProfiles?: { id: string; name: string }[];
}

/** A role as Identity's audit records it: `RoleSummaryDto` since B-177, `AccessProfileSummaryDto` (grants) before. */
interface RoleRecord {
  name?: string;
  grants?: { permissionKey: string }[];
  cells?: RoleCellDto[];
  holderKind?: string;
  conditions?: { kind: string; targetId: string }[];
  /** Who is chosen for it by name (B-323); records before then don't say. */
  chosen?: { userId: string; name: string }[];
}

function headlineOf(lines: ChangeLine[], say: Say): string {
  const first = lines[0]!.sentence;
  return lines.length > 1 ? say("changeHistory.andMore", { sentence: first, count: lines.length - 1 }) : first;
}

function holdersOf(value: unknown): Holder[] {
  if (Array.isArray(value)) return value as Holder[];
  return value && typeof value === "object" ? [value as Holder] : [];
}

/** Who gained or lost which role, one line per role. */
function assignmentLines(before: unknown, after: unknown, say: Say): ChangeLine[] {
  const said = (key: string, values?: Record<string, string | number>) => say(`changeHistory.roles.${key}`, values);
  const earlier = new Map(holdersOf(before).map((holder) => [holder.userId, holder]));
  return holdersOf(after).flatMap((holder) => {
    const person = holder.fullName || holder.email || said("someone");
    const had = earlier.get(holder.userId)?.accessProfiles ?? [];
    const has = holder.accessProfiles ?? [];
    const line = (role: string, gained: boolean): ChangeLine => ({
      label: `${person} · ${role}`,
      before: said(gained ? "notHeld" : "held"),
      after: said(gained ? "held" : "notHeld"),
      sentence: said(gained ? "gave" : "took", { person, role }),
    });
    return [
      ...has.filter((role) => !had.some((old) => old.id === role.id)).map((role) => line(role.name, true)),
      ...had.filter((role) => !has.some((now) => now.id === role.id)).map((role) => line(role.name, false)),
    ];
  });
}

/** What a role can do in each area, as lines from one record's cells to the next. Older records carry grants only. */
function cellLines(role: string, before: RoleRecord | null, after: RoleRecord | null, say: Say): ChangeLine[] {
  if (!after?.cells) return [];
  const was = new Map((before?.cells ?? []).map((cell) => [cell.areaId, cell]));
  return after.cells
    .filter((cell) => {
      const old = was.get(cell.areaId);
      return before?.cells ? !old || old.level !== cell.level || old.reach !== cell.reach : cell.level !== "none";
    })
    .map((cell) => {
      const old: RoleCellDto = was.get(cell.areaId) ?? { areaId: cell.areaId, level: "none", reach: null };
      const area = say(`roles.areas.${cell.areaId}.label`);
      return {
        label: area,
        before: settingWords(old, say),
        after: settingWords(cell, say),
        sentence: say("changeHistory.roles.area", {
          area,
          setting: cell.level === "none" ? say("changeHistory.roles.settingNone") : settingWords(cell, say),
          role,
        }),
      };
    });
}

/** Who has the role, when its holders changed. */
function holderLines(role: string, before: RoleRecord | null, after: RoleRecord | null, say: Say): ChangeLine[] {
  if (!before?.holderKind || !after?.holderKind) return [];
  const key = (record: RoleRecord) => `${record.holderKind}|${JSON.stringify((record.conditions ?? []).map((item) => item.targetId).sort())}`;
  if (key(before) === key(after)) return [];
  return [{
    label: say("roles.whoHasIt"),
    before: say(`roles.holders.${before.holderKind}`),
    after: say(`roles.holders.${after.holderKind}`),
    sentence: say("changeHistory.roles.holders", { role }),
  }];
}

/** Who was chosen for the role by name or taken off it, one line each; nothing when either record predates the list. */
function chosenLines(role: string, before: RoleRecord | null, after: RoleRecord | null, say: Say): ChangeLine[] {
  if (!before?.chosen || !after?.chosen) return [];
  const said = (key: string, values?: Record<string, string | number>) => say(`changeHistory.roles.${key}`, values);
  const line = (person: string, gained: boolean): ChangeLine => ({
    label: `${person} · ${role}`,
    before: said(gained ? "notHeld" : "held"),
    after: said(gained ? "held" : "notHeld"),
    sentence: said(gained ? "gave" : "took", { person, role }),
  });
  const was = new Set(before.chosen.map((person) => person.userId));
  const is = new Set(after.chosen.map((person) => person.userId));
  return [
    ...after.chosen.filter((person) => !was.has(person.userId)).map((person) => line(person.name, true)),
    ...before.chosen.filter((person) => !is.has(person.userId)).map((person) => line(person.name, false)),
  ];
}

/** Identity's administrator and seen-as actions, by the sentence each reads as. */
const ADMINISTRATOR_ACTIONS: Record<string, string | undefined> = {
  AdministratorAuthorityGranted: "madeAdmin",
  AdministratorAuthorityRevoked: "removedAdmin",
  AdministratorAuthoritySelfRemoved: "steppedDown",
  FusionSeenAs: "seenAs",
};

/**
 * A role change as a headline and lines, from the before and after Identity records. Null when the action or its
 * records aren't ones it knows, so the entry keeps the plain fallback.
 */
export function roleChange(
  action: string,
  beforeJson: string | null,
  afterJson: string | null,
  say: Say = sayInEnglish
): { headline: string; lines: ChangeLine[] } | null {
  const said = (key: string, values?: Record<string, string | number>) => say(`changeHistory.roles.${key}`, values);
  const before = parse(beforeJson);
  const after = parse(afterJson);
  // Who administers the company, and seeing Fusion as someone (B-178): the records name the person.
  const person = ((after ?? before) as { person?: unknown } | null)?.person;
  if (Object.hasOwn(ADMINISTRATOR_ACTIONS, action)) {
    const state = (record: unknown) => (record as { state?: unknown } | null)?.state;
    if (typeof person === "string" && person && state(after) === "Invited") return { headline: said("madeAdminOnJoining", { person }), lines: [] };
    if (typeof person === "string" && person && state(before) === "Invited" && state(after) === "None")
      return { headline: said("notAdminOnJoining", { person }), lines: [] };
    return typeof person === "string" && person
      ? { headline: said(ADMINISTRATOR_ACTIONS[action]!, { person }), lines: [] }
      : { headline: said("adminChange"), lines: [] };
  }
  if (action === "access.assignment.updated" || action === "access.assignment.bulkUpdated") {
    const lines = assignmentLines(before, after, say);
    return lines.length ? { headline: headlineOf(lines, say), lines } : null;
  }
  const was = before && typeof before === "object" ? (before as RoleRecord) : null;
  const is = after && typeof after === "object" ? (after as RoleRecord) : null;
  if (action === "access.profile.created" && is?.name)
    return { headline: said("created", { role: is.name }), lines: cellLines(is.name, null, is, say) };
  if (action === "access.profile.deleted" && was?.name) return { headline: said("deleted", { role: was.name }), lines: [] };
  if (action === "access.profile.updated" && was?.name && is?.name) {
    const lines = [
      ...(was.name !== is.name
        ? [{ label: said("name"), before: was.name, after: is.name, sentence: said("renamed", { before: was.name, after: is.name }) }]
        : []),
      ...cellLines(is.name, was, is, say),
      ...holderLines(is.name, was, is, say),
      ...chosenLines(is.name, was, is, say),
    ];
    if (lines.length) return { headline: headlineOf(lines, say), lines };
    const keys = (role: RoleRecord) => JSON.stringify((role.grants ?? []).map((grant) => grant.permissionKey).sort());
    return { headline: said(keys(was) !== keys(is) ? "changedWhat" : "changed", { role: is.name }), lines: [] };
  }
  return null;
}

/** The brand as Identity records a save (B-203); the logo by its version. */
interface BrandRecord {
  name?: string;
  color?: string | null;
  language?: string;
  welcomeLine?: string | null;
  logo?: string | null;
}

/** What a Brand save changed, as lines; the logo and colour by what they became, not their raw values. */
export function brandChange(beforeJson: string | null, afterJson: string | null, say: Say = sayInEnglish): { headline: string; lines: ChangeLine[] } {
  const said = (key: string, values?: Record<string, string | number>) => say(`changeHistory.brand.${key}`, values);
  const was = (parse(beforeJson) ?? {}) as BrandRecord;
  const is = (parse(afterJson) ?? {}) as BrandRecord;
  const text = (value: string | null | undefined) => value || say("changeHistory.none");
  const language = (value: string | undefined) => LANGUAGES.find((item) => item.value === value)?.label ?? text(value);
  const color = (value: string | null | undefined) => value ?? said("fusionColor");
  const logo = (value: string | null | undefined) => (value ? said("newLogo") : said("noLogo"));
  const lines: ChangeLine[] = [];
  if (was.name !== is.name)
    lines.push({ label: said("name"), before: text(was.name), after: text(is.name), sentence: said("renamed", { after: text(is.name) }) });
  if ((was.color ?? null) !== (is.color ?? null))
    lines.push({ label: said("color"), before: color(was.color), after: color(is.color), sentence: said("colorSentence") });
  if (was.language !== is.language)
    lines.push({
      label: said("language"),
      before: language(was.language),
      after: language(is.language),
      sentence: said("languageSentence", { after: language(is.language) }),
    });
  if ((was.welcomeLine ?? null) !== (is.welcomeLine ?? null))
    lines.push({ label: said("welcomeLine"), before: text(was.welcomeLine), after: text(is.welcomeLine), sentence: said("welcomeSentence") });
  if ((was.logo ?? null) !== (is.logo ?? null))
    lines.push({
      label: said("logo"),
      before: was.logo ? said("logo") : said("noLogo"),
      after: logo(is.logo),
      sentence: said(!is.logo ? "logoRemoved" : was.logo ? "logoReplaced" : "logoAdded"),
    });
  return { headline: lines.length ? headlineOf(lines, say) : said("saved"), lines };
}

/** A role change as sentences; Identity's own wording in English, a plain line otherwise, when it can't be read. */
function fromAccess(entry: AccessAuditEventDto, say: Say, english: boolean): HistoryEntry {
  if (entry.action === BRAND_SAVED) {
    const brand = brandChange(entry.beforeJson, entry.afterJson, say);
    return { id: `access:${entry.id}`, at: new Date(entry.occurredAt), actor: actorOf(entry.actorName), section: "brand", ...brand };
  }
  const change = roleChange(entry.action, entry.beforeJson, entry.afterJson, say);
  return {
    id: `access:${entry.id}`,
    at: new Date(entry.occurredAt),
    actor: actorOf(entry.actorName),
    section: "roles",
    headline: change?.headline ?? (english ? entry.summary : say("changeHistory.roleChange")),
    lines: change?.lines ?? [],
  };
}

/** Identity's record of a Brand save (B-203). */
const BRAND_SAVED = "brand.saved";

/**
 * The access log also records invitations and blocked attempts; Change history shows roles, who holds them,
 * administrators and Brand saves.
 */
export function isSettingsChange(entry: Pick<AccessAuditEventDto, "action">): boolean {
  return (
    /^access\.(profile|assignment)\./.test(entry.action) || Object.hasOwn(ADMINISTRATOR_ACTIONS, entry.action) || entry.action === BRAND_SAVED
  );
}

/** "Today, Sat 14 Nov", "Yesterday, Fri 13 Nov", then "Mon 9 Nov" (with the year outside this one). */
export function dayOf(at: Date, now: Date = new Date(), say: Say = sayInEnglish, locale?: string): string {
  const date = formatDate(at, { weekday: true, now, locale });
  const start = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((start(now) - start(at)) / 86_400_000);
  return days === 0 ? say("changeHistory.today", { date }) : days === 1 ? say("changeHistory.yesterday", { date }) : date;
}

const dayKey = (at: Date) => `${at.getFullYear()}-${at.getMonth()}-${at.getDate()}`;

/** Where an entry's setting lives; Settings has a page for each section id. */
const hrefOf = (entry: HistoryEntry) => `/settings/${entry.section}`;

function Values({ line }: { line: ChangeLine }) {
  const say = useSettingsSay();
  return (
    <span className="flex flex-wrap items-center gap-2 type-label">
      <span className="text-muted-foreground line-through decoration-muted-foreground/50">{line.before}</span>
      <ArrowRight aria-hidden className="size-3.5 text-muted-foreground rtl:rotate-180" />
      <span className="sr-only">{say("changeHistory.changedTo")}</span>
      <span className="text-foreground">{line.after}</span>
    </span>
  );
}

/** "Created the Payroll role" reads as part of a sentence after the name. */
const afterName = (headline: string, locale: string) =>
  locale === "ar" ? headline : headline.charAt(0).toLocaleLowerCase(locale) + headline.slice(1);

function Entry({ entry, faceOf }: { entry: HistoryEntry; faceOf: (name: string) => string | null }) {
  const say = useSettingsSay();
  const locale = useLocale();
  const sectionName = useSettingsSectionName();
  const actor = entry.actor ?? say("changeHistory.someone");
  return (
    <li>
      <Link href={hrefOf(entry)}
        className="grid grid-cols-[3.5rem_2.25rem_minmax(0,1fr)_auto] max-sm:grid-cols-[3rem_2.25rem_minmax(0,1fr)] items-start gap-x-3 px-surface py-4 outline-none transition-colors hover:bg-inlay focus-visible:bg-inlay">
        <time dateTime={entry.at.toISOString()} className="pt-2 type-label tabular-nums text-muted-foreground">{formatTime(entry.at, "–", locale)}</time>
        <PersonFace employeeId={faceOf(actor)} name={actor} size="sm" className="size-9" />
        <span className="grid min-w-0 gap-1.5 pt-1.5">
          <span className="type-body text-foreground"><b className="font-semibold">{actor}</b> {afterName(entry.headline, locale)}</span>
          {entry.lines.map((line, index) => (
            <span key={`${line.label}-${index}`} className="flex flex-wrap items-center gap-2">
              {entry.lines.length > 1 ? <span className="type-label text-muted-foreground">{line.label}</span> : null}
              <Values line={line} />
            </span>
          ))}
        </span>
        <span className="pt-2 type-label text-muted-foreground max-sm:col-start-3 max-sm:pt-1">{sectionName({ id: entry.section, label: entry.section })}</span>
      </Link>
    </li>
  );
}

const ALL = "all";

/**
 * Settings › Change history (B-806): everything changed in Settings, newest first by day, each with who changed it
 * and what it was and is now; a search and two filters on top; an entry opens the setting it changed.
 */
export function ChangeHistorySettings({ section }: { section: FusionSettingsSection }) {
  const say = useSettingsSay();
  const locale = useLocale();
  const sectionName = useSettingsSectionName();
  const title = sectionName(section);
  const settings = useSettingsAudit();
  const access = useAccessAudit();
  const directory = usePeopleDirectory();
  const asked = useSearchParams().get("section");
  const [sectionFilter, setSectionFilter] = useState<string>(asked ?? ALL);
  const [actorFilter, setActorFilter] = useState<string>(ALL);
  const [search, setSearch] = useState("");

  const english = locale === "en";
  const entries = useMemo(
    () =>
      [
        ...(settings.data ?? []).map((entry) => fromSettings(entry, say, english)),
        ...(access.data ?? []).filter(isSettingsChange).map((entry) => fromAccess(entry, say, english)),
      ].sort((a, b) => b.at.getTime() - a.at.getTime()),
    [settings.data, access.data, say, english]
  );
  // A face for whoever made the change, matched by name in the people directory (audit records keep a name, not an id).
  const faces = useMemo(() => {
    const byName = new Map<string, string>();
    for (const person of directory.data?.people ?? []) if (person.employeeId) byName.set(person.displayName, person.employeeId);
    return byName;
  }, [directory.data]);
  const faceOf = (name: string) => faces.get(name) ?? null;
  const name = (id: string) => sectionName({ id, label: id });
  const actorName = (entry: HistoryEntry) => entry.actor ?? say("changeHistory.someone");
  const words = search.trim().toLocaleLowerCase(locale);
  const shown = entries.filter(
    (entry) =>
      (sectionFilter === ALL || entry.section === sectionFilter) &&
      (actorFilter === ALL || actorName(entry) === actorFilter) &&
      (!words ||
        [actorName(entry), entry.headline, name(entry.section), ...entry.lines.flatMap((line) => [line.label, line.before, line.after])]
          .some((text) => text.toLocaleLowerCase(locale).includes(words)))
  );
  const sections = [...new Set(entries.map((entry) => entry.section))].sort((a, b) => name(a).localeCompare(name(b), locale));
  const actors = [...new Set(entries.map(actorName))].sort((a, b) => a.localeCompare(b, locale));
  const now = new Date();
  const days = shown.reduce<{ key: string; day: string; entries: HistoryEntry[] }[]>((groups, entry) => {
    const key = dayKey(entry.at);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.entries.push(entry);
    else groups.push({ key, day: dayOf(entry.at, now, say, locale), entries: [entry] });
    return groups;
  }, []);
  const clear = () => {
    setSectionFilter(ALL);
    setActorFilter(ALL);
    setSearch("");
  };

  if (settings.error && !settings.data) {
    return (
      <SettingsPage title={title} wide>
        <PageFailure error={settings.error} onRetry={() => void settings.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }

  return (
    <SettingsPage title={title} wide loading={settings.isLoading} skeleton={<ChangeHistorySkeleton />}>
      <div className="overflow-hidden rounded-surface bg-card">
        {entries.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 px-surface py-4">
            <div className="relative min-w-56 flex-1">
              <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={say("changeHistory.find")} aria-label={say("changeHistory.find")} className="ps-9" />
            </div>
            <Select value={sectionFilter} onValueChange={setSectionFilter}>
              <SelectTrigger aria-label={say("changeHistory.section")} className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent align="end">
                <SelectItem value={ALL}>{say("changeHistory.allSections")}</SelectItem>
                {sections.map((id) => <SelectItem key={id} value={id}>{name(id)}</SelectItem>)}
              </SelectContent>
            </Select>
            {actors.length > 1 ? (
              <Select value={actorFilter} onValueChange={setActorFilter}>
                <SelectTrigger aria-label={say("changeHistory.person")} className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value={ALL}>{say("changeHistory.everyone")}</SelectItem>
                  {actors.map((actor) => <SelectItem key={actor} value={actor}>{actor}</SelectItem>)}
                </SelectContent>
              </Select>
            ) : null}
          </div>
        ) : null}

        {entries.length === 0 ? (
          <p className="px-surface py-10 text-center type-body text-muted-foreground">{say("changeHistory.empty")}</p>
        ) : shown.length === 0 ? (
          <p className="border-t border-border px-surface py-10 text-center type-body text-muted-foreground">
            {words ? say("changeHistory.noMatchFor", { what: search.trim() }) : say("changeHistory.noMatch")}{" "}
            <button type="button" className="font-semibold text-foreground hover:underline" onClick={clear}>
              {say("changeHistory.clearFilters")}
            </button>
          </p>
        ) : (
          days.map((group) => (
            <section key={group.key} aria-label={group.day}>
              <h2 className="border-y border-border bg-inlay px-surface py-2.5 type-label text-muted-foreground">{group.day}</h2>
              <ul className="divide-y divide-border">
                {group.entries.map((entry) => <Entry key={entry.id} entry={entry} faceOf={faceOf} />)}
              </ul>
            </section>
          ))
        )}
      </div>
    </SettingsPage>
  );
}
