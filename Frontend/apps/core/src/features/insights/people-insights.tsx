"use client";

import { Button, cn, Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@repo/ds";
import { Building2, CalendarDays } from "@repo/ds/icons";
import { useFormat } from "@repo/ds/lib/use-format";
import { Section } from "@repo/ds/shell";
import { InsightsYearSkeleton } from "@/shell/insights-skeletons";
import { createCoreReportsApi, createPlatformApiClient, type FrontPageDto } from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { useAuth } from "@repo/auth";
import { useTranslations } from "next-intl";
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { departmentKey, peopleOn, type FrontPerson } from "../overview/model/front-page";
import { Figure, InsightCard, InsightFace, InsightsFrame, PeopleSheet, useTip, type SheetPerson } from "./insights-frame";
import { anniversaries, groupHue, groupOf, isFlat, peopleYear, startsAhead, yearsSince, type PeopleYear } from "./people-year";

/** A year's last day, or today for this year. */
export function periodEnd(data: FrontPageDto, year: number): string {
  const end = `${year}-12-31`;
  return end < data.today ? end : data.today;
}

/**
 * The company narrowed to a scope (B-448): "dept:<key>" keeps each person's stretches in that department, so the line
 * follows who was there when; "line:<employeeKey>" keeps the people under that manager on the day shown.
 */
export function scoped(data: FrontPageDto, scope: string, end: string): FrontPageDto {
  if (scope.startsWith("dept:")) {
    const key = scope.slice(5);
    const people = data.people
      .map((person) => ({ ...person, spans: person.spans.filter((span) => departmentKey(span) === key) }))
      .filter((person) => person.spans.length > 0);
    return { ...data, people };
  }
  if (scope.startsWith("line:")) {
    const top = scope.slice(5);
    const managerOf = new Map(peopleOn(data.people, end).map((p) => [p.employeeKey, p.managerKey]));
    const under = (key: string) => {
      const seen = new Set<string>();
      for (let manager = managerOf.get(key); manager && !seen.has(manager); manager = managerOf.get(manager)) {
        if (manager === top) return true;
        seen.add(manager);
      }
      return false;
    };
    return { ...data, people: data.people.filter((person) => under(person.employeeKey)) };
  }
  return data;
}

/** The scope's choices on a day: departments, then managers by how many people are under them. */
function scopeChoices(data: FrontPageDto, end: string) {
  const here = peopleOn(data.people, end);
  const departments = new Map<string, string>();
  for (const person of here) if (person.department) departments.set(departmentKey(person), person.department);
  const names = new Map(here.map((p) => [p.employeeKey, p.name]));
  const managers = [...new Set(here.map((p) => p.managerKey).filter((key): key is string => Boolean(key && names.has(key))))]
    .map((key) => ({ key, name: names.get(key)!, people: scoped(data, `line:${key}`, end).people.length }))
    .sort((a, b) => b.people - a.people || a.name.localeCompare(b.name));
  return {
    departments: [...departments].map(([key, name]) => ({ key, name })).sort((a, b) => a.name.localeCompare(b.name)),
    managers,
  };
}

/** How many past years the year picker offers. */
const PAST_YEARS = 4;

export function PeopleInsights() {
  const t = useTranslations("insights.people");
  const { user } = useAuth();
  const api = useMemo(() => createCoreReportsApi(createPlatformApiClient()), []);
  const query = useApiQuery(
    ["core-front-page", user?.tenantId, user?.userId],
    useCallback((signal) => api.frontPage(signal), [api])
  );
  const thisYear = query.data ? Number(query.data.today.slice(0, 4)) : null;
  const [picked, setPicked] = useState<number | null>(null);
  const year = picked ?? thisYear;
  const [scope, setScope] = useState("all");
  const choices = useMemo(() => (query.data ? scopeChoices(query.data, query.data.today) : null), [query.data]);
  const years = useMemo(() => {
    if (!query.data || thisYear === null) return [];
    const first = Number(query.data.firstDate.slice(0, 4));
    return Array.from({ length: PAST_YEARS + 1 }, (_, i) => thisYear - i).filter((y) => y >= first);
  }, [query.data, thisYear]);

  const controls = (
    <>
      {choices && (choices.departments.length || choices.managers.length) ? (
        <Select value={scope} onValueChange={setScope}>
          <SelectTrigger variant="control" className="w-auto gap-2" aria-label={t("scope")}>
            <Building2 aria-hidden className="size-4 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("everyone")}</SelectItem>
            {choices.departments.length ? (
              <SelectGroup>
                <SelectLabel>{t("departments")}</SelectLabel>
                {choices.departments.map((d) => <SelectItem key={d.key} value={`dept:${d.key}`}>{d.name}</SelectItem>)}
              </SelectGroup>
            ) : null}
            {choices.managers.length ? (
              <SelectGroup>
                <SelectLabel>{t("managersPeople")}</SelectLabel>
                {choices.managers.map((m) => (
                  <SelectItem key={m.key} value={`line:${m.key}`}>{t("peopleOf", { name: m.name, count: m.people })}</SelectItem>
                ))}
              </SelectGroup>
            ) : null}
          </SelectContent>
        </Select>
      ) : null}
      {years.length && year !== null ? (
        <Select value={String(year)} onValueChange={(value) => setPicked(Number(value))}>
          <SelectTrigger variant="control" className="w-auto gap-2" aria-label={t("period")}>
            <CalendarDays aria-hidden className="size-4 text-muted-foreground" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {years.map((y) => <SelectItem key={y} value={String(y)}>{String(y)}</SelectItem>)}
          </SelectContent>
        </Select>
      ) : null}
    </>
  );

  return (
    <InsightsFrame tab="people" controls={controls}>
      {query.isLoading && !query.data ? (
        <InsightsYearSkeleton tab="people" />
      ) : query.error ? (
        <Section title={t("unavailable")}>
          <div className="px-5 pb-5">
            <p role="alert" className="type-body text-muted-foreground">
              {t("loadFailed")}
            </p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => void query.refetch()}>
              {t("retry")}
            </Button>
          </div>
        </Section>
      ) : query.data && year !== null ? (
        <PeopleYearView data={query.data} scoped={scoped(query.data, scope, periodEnd(query.data, year))} year={year} />
      ) : null}
    </InsightsFrame>
  );
}

function PeopleYearView({ data, scoped: scopedData, year }: { data: FrontPageDto; scoped: FrontPageDto; year: number }) {
  const t = useTranslations("insights.people");
  const format = useFormat();
  const py = useMemo(() => peopleYear(scopedData, year), [scopedData, year]);
  const flat = useMemo(() => isFlat(py.here), [py.here]);
  const [open, setOpen] = useState<{ title: string; people: FrontPerson[] } | null>(null);
  const show = (title: string, people: FrontPerson[]) => (people.length ? setOpen({ title, people }) : undefined);
  const current = py.end === data.today;
  const group = (p: FrontPerson) => groupOf(p, flat);
  const hue = (p: FrontPerson) => groupHue(py.groups, group(p));
  const day = (date: string) => format.parts(`${date}T12:00:00Z`, { day: "numeric", month: "short", timeZone: "UTC" });

  const sheetPeople: SheetPerson[] = (open?.people ?? [])
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((p) => ({ key: p.employeeKey, name: p.name, sub: [p.job, p.department].filter(Boolean).join(", ") || null, href: `/core/people/${encodeURIComponent(p.employeeKey)}` }));

  const delta = py.here.length - py.atStart;
  const jobs = py.moves.filter((m) => m.kind === "job").length;
  const openRoles = scopedData === data ? data.openRoles.filter((r) => r.status === "Open").length : null;

  return (
    <>
      <section className="space-y-6 pt-4">
        <div className="space-y-3">
          <p className="type-eyebrow text-primary-ink">{current ? t("soFar", { year }) : String(year)}</p>
          <h2 className="max-w-4xl type-moment">
            {t.rich(current ? "headlineToday" : "headlineEnd", {
              count: py.here.length,
              year,
              dir: delta > 0 ? "up" : delta < 0 ? "down" : "same",
              delta: Math.abs(delta),
              em: (chunks) => <em className="not-italic text-primary-ink">{chunks}</em>,
            })}
          </h2>
        </div>
        <HeadcountLine py={py} hue={hue} onOpen={(p) => show(p.name, [p])} />
        <div className="grid grid-cols-2 gap-y-5 border-t border-border pt-5 lg:grid-cols-4">
          <Figure value={py.joined.length} what={t("figJoined", { count: py.joined.length })} people={py.joined.map((j) => ({ key: j.person.employeeKey, name: j.person.name, photoUrl: j.person.photoUrl }))} onOpen={() => show(t("joinedTitle", { year }), py.joined.map((j) => j.person))} />
          <Figure value={py.left.length} what={t("figLeft", { count: py.left.length })} people={py.left.map((l) => ({ key: l.person.employeeKey, name: l.person.name, photoUrl: l.person.photoUrl }))} onOpen={() => show(t("leftTitle", { year }), py.left.map((l) => l.person))} />
          <Figure value={py.moves.length} what={t("figMoves", { count: py.moves.length, jobs })} onOpen={() => show(t("movesTitle"), py.moves.map((m) => m.person))} />
          {openRoles !== null ? <Figure value={openRoles} what={t("figOpenRoles", { count: openRoles })} /> : null}
        </div>
      </section>

      {py.joined.length || py.left.length ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <FlowsByGroup py={py} group={group} day={day} onOpen={show} />
          <Places py={py} group={group} onOpen={show} />
        </div>
      ) : (
        <Places py={py} group={group} onOpen={show} />
      )}

      <Mosaic py={py} flat={flat} onOpen={show} />
      <TimeHere py={py} group={group} onOpen={show} />

      {py.joined.length || py.moves.length ? (
        <div className={`grid gap-4 ${py.joined.length && py.moves.length ? "lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]" : ""}`}>
          {py.joined.length ? (
            <InsightCard title={t("joinedTitle", { year })} aside={py.joined.length}>
              <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                {py.joined.slice().reverse().slice(0, 8).map(({ person, date }) => (
                  <PersonRow key={person.employeeKey} person={person} ring={hue(person)} sub={[person.job, person.department].filter(Boolean).join(", ")} when={day(date)} onOpen={() => show(person.name, [person])} />
                ))}
              </div>
              {py.joined.length > 8 ? <ShowAll onClick={() => show(t("joinedTitle", { year }), py.joined.map((j) => j.person))} label={t("showAll", { count: py.joined.length })} /> : null}
            </InsightCard>
          ) : null}
          {py.moves.length ? (
            <InsightCard title={t("movesTitle")} aside={py.moves.length}>
              <div className="flex flex-col gap-1">
                {py.moves.slice(0, 6).map((m) => (
                  <PersonRow
                    key={`${m.person.employeeKey}-${m.date}`}
                    person={m.person}
                    sub={t(`move.${m.kind}`, { job: m.person.job ?? "", before: m.before.job ?? "", department: m.person.department ?? "", from: m.before.department ?? "", place: m.person.place ?? "", fromPlace: m.before.place ?? "", manager: m.manager ?? "", moved: m.person.place !== m.before.place ? "yes" : "no" })}
                    body
                    tag={t(`moveTag.${m.kind}`)}
                    when={day(m.date)}
                    onOpen={() => show(m.person.name, [m.person])}
                  />
                ))}
              </div>
              {py.moves.length > 6 ? <ShowAll onClick={() => show(t("movesTitle"), py.moves.map((m) => m.person))} label={t("showAll", { count: py.moves.length })} /> : null}
            </InsightCard>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Managers py={py} hue={hue} onOpen={show} />
        {current ? <ComingUp data={scopedData} here={py.here} day={day} onOpen={show} /> : null}
      </div>

      <PeopleSheet open={open !== null} onOpenChange={(next) => (next ? null : setOpen(null))} title={open?.title ?? ""} people={sheetPeople} total={sheetPeople.length} />
    </>
  );
}

function ShowAll({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="self-start px-2 type-label font-semibold text-primary-ink hover:underline">
      {label}
    </button>
  );
}

function PersonRow({ person, sub, when, tag, ring, body, onOpen }: { person: FrontPerson; sub: string; when: string; tag?: string; ring?: string; body?: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="flex min-w-0 items-center gap-3 rounded-control px-2 py-2.5 text-start outline-none hover:bg-inlay focus-visible:ring-2 focus-visible:ring-ring">
      <span className="shrink-0 rounded-full" style={ring ? { boxShadow: `0 0 0 2px var(--card), 0 0 0 4px ${ring}` } : undefined}>
        <InsightFace name={person.name} photoUrl={person.photoUrl} size="md" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate type-label font-semibold">{person.name}</span>
        <span className={`block truncate ${body ? "type-body" : "type-meta"}`}>{sub}</span>
      </span>
      {tag ? <span className="shrink-0 rounded-full bg-inlay px-2.5 py-0.5 type-meta-strong">{tag}</span> : null}
      <span className="shrink-0 type-label font-semibold tabular-nums">{when}</span>
    </button>
  );
}

/** The headcount from 1 January as steps, each joiner's face above the line in their group's hue, each leaver's below. */
function HeadcountLine({ py, hue, onOpen }: { py: PeopleYear; hue: (p: FrontPerson) => string; onOpen: (p: FrontPerson) => void }) {
  const t = useTranslations("insights.people");
  const format = useFormat();
  const { box, bind, layer } = useTip();
  const W = 1000, H = 260, top = 46, bot = 214;
  const counts = [py.atStart, ...py.steps.map((s) => s.count)];
  const lo = Math.min(...counts), hi = Math.max(...counts);
  const pad = Math.max(2, Math.ceil((hi - lo) * 0.25));
  const yMin = Math.max(0, lo - pad), yMax = hi + pad;
  const startMs = Date.parse(py.start), yearMs = Date.parse(`${py.year + 1}-01-01`) - startMs;
  const x = (date: string) => 30 + ((Date.parse(date) - startMs) / yearMs) * (W - 60);
  const y = (v: number) => bot - ((v - yMin) / Math.max(yMax - yMin, 1)) * (bot - top);
  let d = `M${x(py.start)} ${y(py.atStart)}`;
  for (const s of py.steps) d += ` H${x(s.date)} V${y(s.count)}`;
  const endX = x(py.end);
  d += ` H${endX}`;
  const ticks = niceTicks(yMin, yMax);
  const months = Array.from({ length: 12 }, (_, m) => `${py.year}-${String(m + 1).padStart(2, "0")}-15`);
  return (
    <div ref={box} className="relative max-sm:ms-7 max-sm:me-4 max-sm:h-60 max-sm:aspect-auto!" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" role="img" aria-label={t("headcountLabel", { count: py.here.length })}>
        <defs>
          <linearGradient id="people-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--primary)" stopOpacity="0.24" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((v) => <line key={v} x1={30} x2={W - 30} y1={y(v)} y2={y(v)} stroke="var(--border)" vectorEffect="non-scaling-stroke" />)}
        <path d={`${d} V${bot} H${x(py.start)} Z`} fill="url(#people-fill)" />
        <path d={d} fill="none" stroke="var(--primary)" strokeWidth={3} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {ticks.map((v) => (
        <span key={v} className="absolute -translate-y-1/2 type-meta font-medium tabular-nums max-sm:-ms-7" style={{ insetInlineStart: 0, top: `${(y(v) / H) * 100}%` }}>{v}</span>
      ))}
      {months.map((m, i) => (
        <span key={m} className={cn("absolute -translate-x-1/2 type-meta font-medium", i % 3 !== 0 && "max-sm:hidden")} style={{ left: `${(x(m) / W) * 100}%`, top: `${((bot + 22) / H) * 100}%` }}>
          {format.parts(`${m}T12:00:00Z`, { month: "short", timeZone: "UTC" })}
        </span>
      ))}
      <span className="absolute -translate-y-1/2 type-label font-semibold tabular-nums" style={{ left: `calc(${(endX / W) * 100}% + 8px)`, top: `${(y(py.here.length) / H) * 100}%` }}>{py.here.length}</span>
      {py.steps.map((s) => (
        <button
          key={`${s.person.employeeKey}-${s.date}`}
          type="button"
          onClick={() => onOpen(s.person)}
          {...bind(s.person.name, t(s.change > 0 ? "joinedOn" : "leftOn", { date: format.parts(`${s.date}T12:00:00Z`, { day: "numeric", month: "long", timeZone: "UTC" }) }))}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full outline-none transition-transform hover:z-10 hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring"
          style={{
            left: `${(x(s.date) / W) * 100}%`,
            top: `${((s.change > 0 ? y(s.count) - 24 : y(s.count) + 28) / H) * 100}%`,
            boxShadow: s.change > 0 ? `0 0 0 2px var(--background), 0 0 0 4px ${hue(s.person)}` : undefined,
            opacity: s.change > 0 ? 1 : 0.85,
          }}
          aria-label={s.person.name}
        >
          <InsightFace name={s.person.name} photoUrl={s.person.photoUrl} size="sm" />
        </button>
      ))}
      {layer}
    </div>
  );
}

function niceTicks(lo: number, hi: number) {
  const span = Math.max(hi - lo, 1);
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((s) => span / s <= 5) ?? 1000;
  const out = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v);
  return out;
}

/** Joined and left by group: one square per person, leavers outlined to the left, joiners filled to the right. */
function FlowsByGroup({ py, group, day, onOpen }: { py: PeopleYear; group: (p: FrontPerson) => string | null; day: (d: string) => string; onOpen: (title: string, people: FrontPerson[]) => void }) {
  const t = useTranslations("insights.people");
  const { box, bind, layer } = useTip();
  const rows = py.groups
    .map((g) => ({ g, hue: groupHue(py.groups, g), joined: py.joined.filter((j) => group(j.person) === g), left: py.left.filter((l) => group(l.person) === g) }))
    .filter((r) => r.joined.length || r.left.length);
  const cols = "minmax(120px, 170px) minmax(0, 1fr) 2px minmax(0, 1fr) 56px";
  return (
    <InsightCard title={t("flowsTitle")}>
      <div ref={box} className="relative">
        <div className="grid items-center gap-3 px-2 pb-2 type-label font-semibold max-sm:grid-cols-[84px_minmax(0,1fr)_2px_minmax(0,1fr)_28px]! max-sm:gap-2" style={{ gridTemplateColumns: cols }}>
          <span />
          <span className="text-end">{t("left")}</span>
          <span />
          <span>{t("joined")}</span>
          <span />
        </div>
        {rows.map((r) => {
          const net = r.joined.length - r.left.length;
          return (
            <div key={r.g} className="grid items-center gap-3 rounded-control px-2 py-2 hover:bg-inlay max-sm:grid-cols-[84px_minmax(0,1fr)_2px_minmax(0,1fr)_28px]! max-sm:gap-2" style={{ gridTemplateColumns: cols }}>
              <button type="button" onClick={() => onOpen(r.g, [...r.joined, ...r.left].map((x) => x.person))} className="truncate text-start type-label font-semibold hover:underline">{r.g}</button>
              <span className="flex flex-wrap justify-end gap-1.5">
                {r.left.map((l) => (
                  <button key={l.person.employeeKey} type="button" aria-label={l.person.name} onClick={() => onOpen(l.person.name, [l.person])} {...bind(l.person.name, t("leftOn", { date: day(l.date) }))}
                    className="size-[22px] rounded-detail transition-transform hover:scale-110" style={{ boxShadow: `inset 0 0 0 2px ${r.hue}` }} />
                ))}
              </span>
              <span className="h-[30px] bg-border" />
              <span className="flex flex-wrap gap-1.5">
                {r.joined.map((j) => (
                  <button key={j.person.employeeKey} type="button" aria-label={j.person.name} onClick={() => onOpen(j.person.name, [j.person])} {...bind(j.person.name, t("joinedOn", { date: day(j.date) }))}
                    className="size-[22px] rounded-detail transition-transform hover:scale-110" style={{ background: r.hue }} />
                ))}
              </span>
              <span className={`text-end type-label font-semibold tabular-nums ${net > 0 ? "text-success" : ""}`}>{net > 0 ? `+${net}` : net < 0 ? `−${-net}` : t("same")}</span>
            </div>
          );
        })}
        {layer}
      </div>
    </InsightCard>
  );
}

/** Where people are: a ring per place, split by group, its people in the middle. */
function Places({ py, group, onOpen }: { py: PeopleYear; group: (p: FrontPerson) => string | null; onOpen: (title: string, people: FrontPerson[]) => void }) {
  const t = useTranslations("insights.people");
  const { box, bind, layer } = useTip();
  const joinedKeys = new Set(py.joined.map((j) => j.person.employeeKey));
  const places = [...new Set(py.here.map((p) => p.place).filter((p): p is string => Boolean(p)))]
    .map((place) => ({ place, people: py.here.filter((p) => p.place === place) }))
    .sort((a, b) => b.people.length - a.people.length)
    .slice(0, 4);
  if (!places.length) return null;
  const biggest = places[0]!.people.length;
  return (
    <InsightCard title={t("placesTitle")}>
      <div ref={box} className="relative flex min-h-56 flex-wrap items-end justify-around gap-4 pt-2">
        {places.map(({ place, people }) => {
          const n = people.length;
          const R = Math.round(48 + Math.sqrt(n / biggest) * 42), w = 14, r = R - w / 2, C = 2 * Math.PI * r;
          const added = people.filter((p) => joinedKeys.has(p.employeeKey)).length;
          let offset = 0;
          return (
            <div key={place} className="flex flex-col items-center gap-2.5">
              <svg width={R * 2} height={R * 2} viewBox={`0 0 ${R * 2} ${R * 2}`} role="img" aria-label={t("placeLabel", { place, count: n })}>
                {[...py.groups, null].map((g) => {
                  const inGroup = people.filter((p) => group(p) === g);
                  if (!inGroup.length) return null;
                  const len = (inGroup.length / n) * C;
                  const arc = (
                    <circle key={g ?? "none"} cx={R} cy={R} r={r} fill="none" stroke={groupHue(py.groups, g)} strokeWidth={w}
                      strokeDasharray={`${Math.max(len - 3, 1)} ${C}`} strokeDashoffset={-offset} transform={`rotate(-90 ${R} ${R})`}
                      className="cursor-pointer transition-[stroke-width] hover:[stroke-width:18px]"
                      onClick={() => onOpen(`${g ?? t("noDepartment")}, ${place}`, inGroup)}
                      {...bind(`${g ?? t("noDepartment")}, ${place}`, t("peopleCount", { count: inGroup.length }))} />
                  );
                  offset += len;
                  return arc;
                })}
                <text x={R} y={R + (added ? 2 : 9)} textAnchor="middle" fill="var(--foreground)" style={{ font: `500 ${R > 80 ? 30 : 24}px var(--font-sans)` }} className="tabular-nums">{n}</text>
                {added ? <text x={R} y={R + 22} textAnchor="middle" fill="var(--success)" style={{ font: "600 13px var(--font-sans)" }}>{t("addedThisYear", { count: added })}</text> : null}
              </svg>
              <button type="button" onClick={() => onOpen(place, people)} className="type-label font-semibold hover:underline">{place}</button>
            </div>
          );
        })}
        {layer}
      </div>
    </InsightCard>
  );
}

/** Where people work: groups as columns, their departments as tiles sized by people, tinted in the group's hue. */
function Mosaic({ py, flat, onOpen }: { py: PeopleYear; flat: boolean; onOpen: (title: string, people: FrontPerson[]) => void }) {
  const t = useTranslations("insights.people");
  const joinedKeys = new Set(py.joined.map((j) => j.person.employeeKey));
  const columns = py.groups.map((g) => {
    const people = py.here.filter((p) => groupOf(p, flat) === g);
    const departments = [...new Set(people.map((p) => p.department).filter((d): d is string => Boolean(d)))]
      .map((name) => {
        const inside = people.filter((p) => p.department === name);
        return { name, people: inside, added: inside.filter((p) => joinedKeys.has(p.employeeKey)).length };
      })
      .sort((a, b) => b.people.length - a.people.length);
    return { g, hue: groupHue(py.groups, g), people, departments };
  });
  if (columns.length < 2 && !columns[0]?.departments.length) return null;
  return (
    <InsightCard title={t("mosaicTitle")}>
      <div className="flex h-[26rem] gap-2 max-sm:h-auto max-sm:flex-col max-sm:gap-4">
        {columns.map((c) => (
          <div key={c.g} className="flex min-w-0 flex-col gap-2 max-sm:grid max-sm:flex-none! max-sm:grid-cols-2" style={{ flex: c.people.length }}>
            <button type="button" onClick={() => onOpen(c.g, c.people)} className="flex items-start justify-between gap-2 px-1 text-start type-label font-semibold max-sm:col-span-2">
              <span style={{ color: c.hue }} className="hover:underline">{c.g}</span>
              <span className="tabular-nums">{c.people.length}</span>
            </button>
            {(flat ? [{ name: c.g, people: c.people, added: c.people.filter((p) => joinedKeys.has(p.employeeKey)).length }] : c.departments).map((d) => (
              <button
                key={d.name}
                type="button"
                onClick={() => onOpen(d.name, d.people)}
                className="flex min-h-0 max-sm:min-h-20 flex-col justify-between overflow-hidden rounded-control px-3 py-2 text-start outline-none transition-colors hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring"
                style={{ flex: d.people.length, background: `color-mix(in oklab, ${c.hue} 17%, var(--inlay))` } as CSSProperties}
              >
                <span className="line-clamp-2 type-label font-semibold">{d.name}</span>
                <span className="flex items-baseline gap-1.5">
                  <span className="text-xl font-medium tabular-nums">{d.people.length}</span>
                  {d.added ? <span className="type-meta-strong text-success">+{d.added}</span> : null}
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </InsightCard>
  );
}

/** Time at the company: one square per person by when they joined, a group picker dims everyone else. */
function TimeHere({ py, group, onOpen }: { py: PeopleYear; group: (p: FrontPerson) => string | null; onOpen: (title: string, people: FrontPerson[]) => void }) {
  const t = useTranslations("insights.people");
  const format = useFormat();
  const { box, bind, layer } = useTip();
  const [only, setOnly] = useState<string | null>(null);
  const [width, setWidth] = useState(0);
  const area = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);
  const dated = py.here.filter((p) => p.firstDay).map((p) => ({ p, years: Math.max(0, yearsSince(p.firstDay!, py.end)) }));
  if (!dated.length) return null;
  const sorted = dated.slice().sort((a, b) => a.years - b.years);
  const median = sorted[Math.floor(sorted.length / 2)]!.years;
  const maxYears = Math.max(1, Math.ceil(sorted.at(-1)!.years));
  const narrow = width > 0 && width < 480;
  const cols = narrow ? 18 : 56, size = 13, gap = 3, step = size + gap;
  const pitch = width ? width / cols : 0;
  const order = (p: FrontPerson) => { const g = group(p); return g ? py.groups.indexOf(g) : py.groups.length; };
  const bins = new Map<number, number>();
  const marks = dated
    .slice()
    .sort((a, b) => order(a.p) - order(b.p))
    .map(({ p, years }) => {
      const col = Math.min(cols - 1, Math.floor((years / maxYears) * cols));
      const k = (bins.get(col) ?? 0) + 1;
      bins.set(col, k);
      return { p, col, k };
    });
  const tallest = Math.max(...bins.values());
  const base = tallest * step;
  const xAt = (years: number) => (years / maxYears) * cols * pitch;
  const every = Math.ceil(maxYears / 3);
  const tickYears = narrow ? [0, every, every * 2].filter((y) => y < maxYears) : [0, 1, 2, ...Array.from({ length: maxYears }, (_, i) => i + 1).filter((y) => y > 2 && y % (maxYears > 10 ? 4 : 2) === 0)].filter((y) => y < maxYears);
  const medianYears = Math.floor(median), medianMonths = Math.round((median - medianYears) * 12);
  return (
    <InsightCard title={t("timeAtCompany")} aside={t("median", { years: medianYears, months: medianMonths })}>
      <div className="-mt-1 flex flex-wrap gap-1.5" role="group" aria-label={t("showGroup")}>
        {[null, ...py.groups].map((g) => {
          const pressed = only === g;
          const hue = g ? groupHue(py.groups, g) : "var(--primary)";
          return (
            // eslint-disable-next-line no-restricted-syntax -- each chip carries its group's hue, which the choice controls do not draw
            <button key={g ?? "all"} type="button" aria-pressed={pressed} onClick={() => setOnly(g)}
              // FilterChips' shape and states (B-776), the group's hue in place of the primary.
              className={cn("inline-flex h-control-sm items-center rounded-full border px-3 type-label outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                pressed ? "text-foreground" : "border-border text-muted-foreground hover:border-foreground/25 hover:text-foreground")}
              style={pressed ? { background: `color-mix(in oklab, ${hue} 14%, transparent)`, borderColor: `color-mix(in oklab, ${hue} 55%, transparent)` } : undefined}>
              {g ?? t("everyone")}
            </button>
          );
        })}
      </div>
      <div ref={box} className="relative">
        <div ref={area} className="relative" style={{ height: base + 34 }}>
          {pitch
            ? marks.map(({ p, col, k }) => (
                <button key={p.employeeKey} type="button" aria-label={p.name} onClick={() => onOpen(p.name, [p])}
                  {...bind(p.name, t("since", { department: p.department ?? "", date: format.parts(`${p.firstDay}T12:00:00Z`, { month: "short", year: "numeric", timeZone: "UTC" }) }))}
                  className="absolute rounded-detail transition-[opacity,transform] hover:z-10 hover:scale-150"
                  style={{ width: size, height: size, left: col * pitch + (pitch - size) / 2, top: base - k * step, background: groupHue(py.groups, group(p)), opacity: !only || group(p) === only ? 1 : 0.13 }} />
              ))
            : null}
          {pitch ? (
            <>
              <span className="absolute border-s-[1.5px] border-dashed border-foreground/50" style={{ left: xAt(median), top: 0, height: base }} />
              {tickYears.map((y) => (
                <span key={y} className="absolute whitespace-nowrap type-meta-strong" style={{ left: xAt(y), top: base + 10 }}>
                  {y === 0 ? t("thisYear") : t("years", { count: y })}
                </span>
              ))}
            </>
          ) : null}
        </div>
        {layer}
      </div>
    </InsightCard>
  );
}

/** Managers and their teams: one bar per manager, tallest first, in their group's hue. */
function Managers({ py, hue, onOpen }: { py: PeopleYear; hue: (p: FrontPerson) => string; onOpen: (title: string, people: FrontPerson[]) => void }) {
  const t = useTranslations("insights.people");
  const { box, bind, layer } = useTip();
  const byKey = new Map(py.here.map((p) => [p.employeeKey, p]));
  const teams = [...new Set(py.here.map((p) => p.managerKey).filter((k): k is string => Boolean(k && byKey.has(k))))]
    .map((key) => ({ manager: byKey.get(key)!, team: py.here.filter((p) => p.managerKey === key) }))
    .sort((a, b) => b.team.length - a.team.length);
  if (teams.length < 2) return null;
  const most = teams[0]!.team.length;
  const average = teams.reduce((s, m) => s + m.team.length, 0) / teams.length;
  return (
    <InsightCard title={t("managersTitle")} aside={t("managersAside", { count: teams.length, average: average.toFixed(1) })}>
      <div ref={box} className="relative">
        <div className="flex h-40 items-end gap-[5px]">
          {teams.map(({ manager, team }) => (
            <button key={manager.employeeKey} type="button" aria-label={manager.name} onClick={() => onOpen(t("teamOf", { name: manager.name }), team)}
              {...bind(manager.name, t("reportTo", { count: team.length }))}
              className="min-w-0 flex-1 rounded-detail opacity-90 transition hover:opacity-100 hover:brightness-110"
              style={{ height: `${Math.max(4, (team.length / most) * 100)}%`, background: hue(manager) }} />
          ))}
        </div>
        <div className="mt-2.5 flex justify-between type-label font-semibold">
          <span>{t("largest", { name: teams[0]!.manager.name, count: most })}</span>
          <span>{t("smallest", { count: teams.at(-1)!.team.length })}</span>
        </div>
        {layer}
      </div>
    </InsightCard>
  );
}

/** What's ahead in the next two weeks: work anniversaries and first days. */
function ComingUp({ data, here, day, onOpen }: { data: FrontPageDto; here: FrontPerson[]; day: (d: string) => string; onOpen: (title: string, people: FrontPerson[]) => void }) {
  const t = useTranslations("insights.people");
  const items = [
    ...startsAhead(data).slice(0, 3).map((s) => ({ person: s.person, date: s.date, sub: t("starts", { job: s.person.job ?? "" }) })),
    ...anniversaries(here, data.today).map((a) => ({ person: a.person, date: a.date, sub: t("anniversary", { count: a.years }) })),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  if (!items.length) return null;
  return (
    <InsightCard title={t("comingUp")}>
      <div className="flex flex-col gap-1">
        {items.map((i) => <PersonRow key={`${i.person.employeeKey}-${i.date}`} person={i.person} sub={i.sub} when={day(i.date)} onOpen={() => onOpen(i.person.name, [i.person])} />)}
      </div>
    </InsightCard>
  );
}
