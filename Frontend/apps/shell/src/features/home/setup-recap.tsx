"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Bell, Check, Clock } from "@repo/ds/icons";
import {
  corePeoplePaths, corePeopleQueryKeys, createPlatformApiClient, tenantSettingsPaths, tenantSettingsQueryKeys,
  type PeopleDirectoryDto, type PeopleDirectoryPersonDto,
} from "@repo/api";
import { useApiQuery, useTenantSummary, type SetupGuide } from "@repo/api/query";
import { PersonAvatar, Skeleton, cn } from "@repo/ds";
import { useFormat } from "@repo/ds/lib/use-format";

const HUES = ["var(--identity-1)", "var(--identity-2)", "var(--identity-3)", "var(--identity-4)", "var(--identity-5)"];
const INVITATION_DAYS = 7;

/** Each person under the leader just below the top of the company; the top under themselves. */
function divisionLead(person: PeopleDirectoryPersonDto, byKey: Map<string, PeopleDirectoryPersonDto>) {
  let at = person;
  for (let depth = 0; depth < 64; depth++) {
    const up = at.manager ? byKey.get(at.manager.employeeKey) : undefined;
    if (!up || !up.manager || !byKey.has(up.manager.employeeKey)) return at;
    at = up;
  }
  return at;
}

/**
 * What each done setup step made (B-610), under the guide: the brand as people see it, the company as it came in
 * (divisions as a ring, their units around it, the places under it), and the invitations turning into people.
 */
export function SetupRecap({ guide }: { guide: SetupGuide }) {
  const done = new Set(guide.steps.filter((step) => step.done).map((step) => step.key));
  const show = done.has("company") || done.has("organization") || done.has("invite");
  const client = useMemo(() => createPlatformApiClient(), []);
  const directory = useApiQuery(corePeopleQueryKeys.directory(), (signal) => client.get<PeopleDirectoryDto>(corePeoplePaths.directory(), { signal }),
    { enabled: show && (done.has("organization") || done.has("invite")) });
  const settings = useApiQuery(tenantSettingsQueryKeys.provisioning(),
    (signal) => client.get<{ provisioning: { remindAfterDays: number } }>(tenantSettingsPaths.provisioning(), { signal }),
    { enabled: done.has("invite") });
  if (!show) return null;
  const people = directory.data?.people ?? null;
  return (
    <div className="grid gap-3.5 md:grid-cols-3">
      {done.has("company") ? <BrandCard /> : null}
      {done.has("organization") ? (people ? <PeopleCard people={people} /> : <Skeleton className="h-64 rounded-surface" />) : null}
      {done.has("invite") ? (people ? <InviteCard people={people} viewer={directory.data?.viewerEmployeeKey ?? null} remindAfter={settings.data?.provisioning.remindAfterDays ?? null} /> : <Skeleton className="h-64 rounded-surface" />) : null}
    </div>
  );
}

function Card({ title, extra, href, label, children }: { title: string; extra?: React.ReactNode; href?: string; label?: string; children: React.ReactNode }) {
  return (
    <article className="flex flex-col gap-2.5 rounded-surface bg-card p-4">
      <header className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-[22px] shrink-0 place-items-center rounded-full bg-success-subtle text-success"><Check className="size-3" aria-hidden /></span>
        <b className="type-label font-semibold text-foreground">{title}</b>
        {extra}
        {href ? (
          <a href={href} aria-label={label} className="ms-auto grid size-7 place-items-center rounded-control-sm text-muted-foreground hover:bg-inlay hover:text-foreground">
            <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
          </a>
        ) : null}
      </header>
      {children}
    </article>
  );
}

function Pill({ children, icon }: { children: React.ReactNode; icon?: React.ReactNode }) {
  return <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-inlay px-2.5 type-meta text-foreground [&_svg]:size-3 [&_svg]:text-muted-foreground">{icon}{children}</span>;
}

/** The brand as people meet it: a small sign-in page in the company's colour and logo, and where it shows. */
function BrandCard() {
  const t = useTranslations("home.setup.recap");
  const tenant = useTenantSummary().data;
  const color = tenant?.brandColor ?? "var(--primary)";
  return (
    <Card title={t("brand")} href="/core/settings/brand" label={t("openBrand")}>
      <div className="grid h-[120px] grid-cols-2 overflow-hidden rounded-control bg-inlay">
        <div className="relative overflow-hidden bg-[#23232C]"><span className="absolute -end-5 -bottom-6 size-[70px] rounded-full" style={{ background: color }} /></div>
        <div className="grid content-center justify-items-center gap-1.5">
          {tenant?.logoUrl
            // eslint-disable-next-line @next/next/no-img-element -- the company's own logo address, no optimisation to gain
            ? <img src={tenant.logoUrl} alt="" className="size-[26px] rounded-detail object-contain" />
            : <span className="size-[26px] rounded-detail" style={{ background: color }} />}
          <span className="h-[34px] w-[70%] rounded-detail bg-card shadow-[0_0_0_1px_var(--border)]" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span aria-hidden className="size-[18px] rounded-full" style={{ background: color }} />
        <Pill>{t("signIn")}</Pill><Pill>{t("emails")}</Pill><Pill>{t("sidebar")}</Pill>
      </div>
    </Card>
  );
}

function arc(r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => [64 + r * Math.sin(a), 64 - r * Math.cos(a)];
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
  return `M${x0} ${y0}A${r1} ${r1} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 ${large} 0 ${x3} ${y3}Z`;
}

/** The company as it came in: divisions as the inner ring, their units around it, then where people work. */
function PeopleCard({ people }: { people: PeopleDirectoryPersonDto[] }) {
  const t = useTranslations("home.setup.recap");
  const { divisions, units, jobs, places } = useMemo(() => {
    const byKey = new Map(people.map((person) => [person.employeeKey, person]));
    const groups = new Map<string, { lead: PeopleDirectoryPersonDto; count: number; units: Map<string, number> }>();
    for (const person of people) {
      const lead = divisionLead(person, byKey);
      const group = groups.get(lead.employeeKey) ?? { lead, count: 0, units: new Map<string, number>() };
      group.count++;
      const unit = person.unitName ?? "";
      group.units.set(unit, (group.units.get(unit) ?? 0) + 1);
      groups.set(lead.employeeKey, group);
    }
    const sorted = [...groups.values()].sort((a, b) => b.count - a.count);
    const placeCounts = new Map<string, number>();
    for (const person of people) placeCounts.set(person.place ?? "", (placeCounts.get(person.place ?? "") ?? 0) + 1);
    return {
      divisions: sorted,
      units: new Set(people.map((person) => person.unitId).filter(Boolean)).size,
      jobs: new Set(people.map((person) => person.jobId).filter(Boolean)).size,
      places: [...placeCounts].sort((a, b) => (a[0] === "" ? 1 : b[0] === "" ? -1 : b[1] - a[1])),
    };
  }, [people]);
  const total = people.length;
  const shown = divisions.slice(0, 5);
  const gap = 0.025;
  let angle = 0;
  const paths: React.ReactNode[] = [];
  divisions.forEach((division, index) => {
    const span = (division.count / total) * 2 * Math.PI;
    const hue = HUES[index] ?? "var(--muted-foreground)";
    paths.push(<path key={division.lead.employeeKey} d={arc(30, 46, angle + gap / 2, angle + span - gap / 2)} fill={hue} opacity={0.85}><title>{`${division.lead.unitName ?? division.lead.displayName} · ${division.count}`}</title></path>);
    let at = angle;
    for (const [unit, count] of [...division.units].sort((a, b) => b[1] - a[1])) {
      const part = (count / division.count) * span;
      paths.push(<path key={`${division.lead.employeeKey}|${unit}`} d={arc(48, 60, at + gap / 2, at + part - gap / 2)} fill={hue} opacity={0.4}><title>{`${unit} · ${count}`}</title></path>);
      at += part;
    }
    angle += span;
  });
  return (
    <Card title={t("people")} href="/core/organization/org-chart" label={t("openChart")}
      extra={<span className="truncate type-meta text-muted-foreground"><b className="font-editorial text-lg font-medium text-foreground">{total}</b> · {t("units", { count: units })} · {t("jobs", { count: jobs })}</span>}>
      <div className="flex items-center gap-3.5">
        <svg width="128" height="128" viewBox="0 0 128 128" aria-hidden className="shrink-0">
          {paths}
          <text x="64" y="68" textAnchor="middle" className="fill-foreground font-editorial text-[22px]">{total}</text>
        </svg>
        <ul className="grid min-w-0 flex-1 gap-1.5">
          {shown.map((division, index) => (
            <li key={division.lead.employeeKey} className="flex min-w-0 items-center gap-1.5 type-meta">
              <i aria-hidden className="size-2 shrink-0 rounded-detail" style={{ background: HUES[index] }} />
              <PersonAvatar name={division.lead.displayName} photo={division.lead.photoUrl} size="xs" className="size-[18px] text-[7px]" />
              <span className="truncate text-muted-foreground">{division.lead.unitName ?? division.lead.displayName}</span>
              <b className="ms-auto font-semibold tabular-nums text-foreground">{division.count}</b>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-auto flex gap-[3px]">
        {places.map(([place, count], index) => (
          <span key={place || "none"} title={`${place || t("noSite")} · ${count}`} style={{ flex: count, background: `color-mix(in oklab, ${place ? HUES[index % 5] : "var(--muted-foreground)"} 16%, var(--card))` }}
            className="truncate rounded-detail px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground">
            <b className="font-semibold text-foreground">{place || t("noSite")}</b> {count}
          </span>
        ))}
      </div>
    </Card>
  );
}

/** The invitations becoming people: how many are on their way, a bar from sent to joined, the next reminder. */
function InviteCard({ people, viewer, remindAfter }: { people: PeopleDirectoryPersonDto[]; viewer: string | null; remindAfter: number | null }) {
  const t = useTranslations("home.setup.recap");
  const format = useFormat();
  const others = people.filter((person) => person.employeeKey !== viewer && person.signIn);
  const waiting = others.filter((person) => person.signIn?.state === "Invited" || person.signIn?.state === "Expired");
  const joined = others.filter((person) => person.signIn?.state === "SignsIn")
    .sort((a, b) => (b.signIn?.at ?? "").localeCompare(a.signIn?.at ?? ""));
  const sent = waiting.length + joined.length;
  const sentAt = waiting.map((person) => person.signIn?.at).filter((at): at is string => Boolean(at)).sort()[0];
  const day = (offset: number) => (sentAt ? format.date(new Date(new Date(sentAt).getTime() + offset * 86_400_000).toISOString().slice(0, 10)) : null);
  const remind = remindAfter && remindAfter > 0 ? day(remindAfter) : null;
  const until = day(INVITATION_DAYS);
  return (
    <Card title={t("invite")} href="/core/people?layout=cards&fusion=invited" label={t("openInvited")}
      extra={waiting.length ? <span className="ms-1 inline-flex items-center gap-1.5 type-meta font-semibold text-success"><span aria-hidden className="size-[7px] animate-pulse rounded-full bg-success" />{t("live")}</span> : null}>
      <div className="grid h-[120px] content-center gap-3">
        <div className="flex items-center gap-3.5">
          <span aria-hidden className="relative h-10 w-[54px] shrink-0">
            {[0, 1, 2].map((i) => <i key={i} className="absolute h-8 w-[46px] rounded-detail bg-card shadow-[0_0_0_1.5px_var(--border)]" style={{ left: i * 4, top: i * 4 }} />)}
          </span>
          <span className="flex items-baseline gap-2">
            <b className="font-editorial text-[1.875rem] font-medium leading-none tabular-nums text-foreground">{waiting.length}</b>
            <span className="type-meta text-muted-foreground">{t("onTheirWay")}</span>
          </span>
        </div>
        <div className="flex h-2.5 gap-[3px]" aria-hidden>
          <span className="rounded-full bg-primary-tint" style={{ flex: Math.max(waiting.length, 0.0001) }} />
          <span className="rounded-full bg-success transition-[flex] duration-500" style={{ flex: Math.max(joined.length, 0.0001) }} />
        </div>
        <div className="flex items-center justify-between gap-2 type-meta text-muted-foreground">
          <span>{t("sent", { count: sent })}</span>
          <span className="inline-flex items-center gap-1.5">
            {joined.length ? (
              <span className="flex">{joined.slice(0, 4).map((person) => <PersonAvatar key={person.employeeKey} name={person.displayName} photo={person.photoUrl} size="xs" className="-ms-1.5 ring-2 ring-card first:ms-0" />)}</span>
            ) : null}
            <b className={cn("font-semibold", joined.length && "text-success")}>{joined.length}</b> {t("joined")}
          </span>
        </div>
      </div>
      {remind || until ? (
        <div className="flex flex-wrap gap-1.5">
          {remind ? <Pill icon={<Bell aria-hidden />}>{remind}</Pill> : null}
          {until ? <Pill icon={<Clock aria-hidden />}>{t("until", { date: until })}</Pill> : null}
        </div>
      ) : null}
    </Card>
  );
}
