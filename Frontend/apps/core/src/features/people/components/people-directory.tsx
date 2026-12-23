"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button, cn } from "@repo/ds";
import { DataTableFilters, DataTableSearch, useDataTable, type DataTableFilterField, type DataTableFilterState } from "@repo/ds/data-table";
import type { PeopleDirectoryPersonDto } from "@repo/api";
import { canManageWorkforceAccess, useAuth } from "@repo/auth";
import { toast } from "@repo/ds/toast";
import { Briefcase, Building2, LogIn, Mail, MapPin, Network, UserRoundPlus, Users, X } from "@repo/ds/icons";
import { useInvitationMutations, usePeopleDirectory } from "../api/use-people-directory";
import { Monogram } from "./workforce-ui";
import { IN_FUSION, LayoutSwitch, askedFor, inFusionOf } from "./people-layout";
import { PeopleCardsPending } from "./people-page-skeleton";
import { CORE_SPOTS } from "@/features/guide/screen-tours";
import { LeaveBadge, LeaveMark } from "./leave";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const NO_COLUMNS: never[] = [];

function letterOf(name: string) {
  const first = name.trim().charAt(0).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
  return LETTERS.includes(first) ? first : "#";
}

function Chip({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex h-6 min-w-0 items-center gap-1 rounded-full bg-inlay px-2 type-meta text-muted-foreground [&_svg]:size-3 [&_svg]:shrink-0">
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}

/** One person, portrait (D-28): face, name, job, unit and place, who they report to, and quick actions. */
type TagTone = "you" | "manager" | "report" | "teammate" | "status";
/** Each relation its own colour, so a glance down the list tells them apart (user, 2026-12-04). */
const TAG_TONE: Record<TagTone, string> = {
  you: "bg-primary-tint text-primary-ink",
  manager: "bg-[color-mix(in_oklab,var(--identity-4)_16%,var(--card))] text-(--identity-4)",
  report: "bg-success-subtle text-success",
  teammate: "bg-[color-mix(in_oklab,var(--identity-5)_16%,var(--card))] text-(--identity-5)",
  status: "bg-warning-subtle text-warning",
};

function PersonCard({ person, tag, mine, onInvite }: {
  person: PeopleDirectoryPersonDto;
  tag?: { label: string; tone: TagTone };
  mine?: boolean;
  /** Set for someone not invited yet, when the viewer may invite (D-134). */
  onInvite?: () => void;
}) {
  const t = useTranslations("people.directory");
  const first = person.displayName.split(" ")[0] ?? person.displayName;
  return (
    <article
      className={cn(
        // One column that may shrink: a long name or unit truncates instead of pushing the buttons off the card.
        // Off-screen cards skip layout and paint (their size is kept), so a list of hundreds scrolls smoothly.
        "relative grid grid-cols-[minmax(0,1fr)] grid-rows-[1fr_auto] overflow-hidden rounded-surface bg-card transition-colors [contain-intrinsic-size:auto_15rem] [content-visibility:auto] hover:bg-card/80",
        // An outline is painted over the card's contents and follows its corners: the footer's fill never covers it.
        mine && "outline-1 -outline-offset-1 outline-primary/40"
      )}
    >
      {tag ? (
        <span className={cn("absolute end-3 top-3 rounded-full px-2 py-0.5 type-meta font-medium", TAG_TONE[tag.tone])}>{tag.label}</span>
      ) : null}
      <div className="flex min-w-0 flex-col items-center px-4 pb-4 pt-6 text-center">
        <span className="relative mb-2.5">
          <Monogram
            name={person.displayName}
            photoUrl={person.photoUrl}
            size="xl"
            className="size-[4.25rem] border-2 font-editorial text-[1.4375rem] font-medium"
          />
          {person.leave?.now ? <LeaveMark className="absolute -bottom-0.5 -end-0.5 size-6 ring-2 ring-card" /> : null}
        </span>
        <Link
          href={`/people/${person.employeeKey}`}
          className="max-w-full truncate type-label text-[0.9375rem] font-semibold outline-none after:absolute after:inset-0 focus-visible:underline"
        >
          {person.displayName}
        </Link>
        <p className="mt-0.5 max-w-full truncate type-meta text-muted-foreground">{person.jobTitle ?? t("noJob")}</p>
        {person.leave ? <div className="mt-1.5"><LeaveBadge leave={person.leave} /></div> : null}
        <div className="mt-2.5 flex w-full min-w-0 justify-center gap-1.5">
          {person.unitName ? <Chip icon={<Building2 aria-hidden />}>{person.unitName}</Chip> : null}
          {person.place ? <Chip icon={<MapPin aria-hidden />}>{person.place}</Chip> : null}
        </div>
      </div>
      <div className="relative flex min-w-0 items-center gap-2 border-t border-border py-2 pe-2 ps-3.5">
        {person.manager ? (
          <>
            <Monogram name={person.manager.displayName} photoUrl={person.manager.photoUrl} size="xs" />
            <p className="min-w-0 flex-1 truncate type-meta text-muted-foreground">
              {t.rich("reportsTo", { name: person.manager.displayName, b: (chunks) => <b className="font-medium text-foreground">{chunks}</b> })}
            </p>
          </>
        ) : (
          <p className="min-w-0 flex-1 truncate type-meta text-muted-foreground">{t("leads")}</p>
        )}
        {onInvite ? (
          <Button size="icon-sm" variant="ghost" className="relative z-10 text-primary-ink" title={t("invite", { name: first })} aria-label={t("invite", { name: first })} onClick={onInvite}>
            <UserRoundPlus aria-hidden />
          </Button>
        ) : null}
        {person.workEmail ? (
          <Button asChild size="icon-sm" variant="ghost" className="relative z-10">
            <a href={`mailto:${person.workEmail}`} title={t("write", { name: person.displayName })} aria-label={t("write", { name: person.displayName })}>
              <Mail aria-hidden />
            </a>
          </Button>
        ) : null}
        <Button asChild size="icon-sm" variant="ghost" className="relative z-10">
          <Link href={`/organization?focus=${encodeURIComponent(person.employeeKey)}`} aria-label={t("onChart", { name: person.displayName })}>
            <Network strokeWidth={1.5} aria-hidden />
          </Link>
        </Button>
      </div>
    </article>
  );
}

function CardGrid({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{children}</div>;
}

/** People as cards with an A–Z rail (D-28): your team first, then everyone by letter. */
export function PeopleDirectory({ canSwitch, header }: { canSwitch: boolean; header: (count: number | null) => ReactNode }) {
  const t = useTranslations("people.directory");
  const { user } = useAuth();
  const canInvite = canManageWorkforceAccess(user);
  const invitations = useInvitationMutations();
  const directory = usePeopleDirectory();
  // The top bar search lands here with what was typed, or a team, place or job (B-211).
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [filterState, setFilterState] = useState<DataTableFilterState>(() =>
    Object.fromEntries(["unit", "place", "job", "fusion"].flatMap((key) => {
      const value = searchParams.get(key);
      return value ? [[key, [value]]] : [];
    }))
  );
  const people = directory.data?.people;
  const viewerKey = directory.data?.viewerEmployeeKey ?? null;

  const options = useMemo(() => {
    const collect = (pick: (person: PeopleDirectoryPersonDto) => [string | null, string | null]) => {
      const seen = new Map<string, string>();
      for (const person of people ?? []) {
        const [value, label] = pick(person);
        if (value && label) seen.set(value, label);
      }
      return [...seen].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
    };
    return {
      unit: collect((person) => [person.unitId, person.unitName]),
      place: collect((person) => [person.placeId, person.place]),
      job: collect((person) => [person.jobId, person.jobTitle]),
    };
  }, [people]);

  // Who signs in comes only to people who may see Fusion access; for everyone else the filter isn't there.
  const seesSignIn = Boolean(people?.some((person) => person.signIn));
  const filters = useMemo<DataTableFilterField<PeopleDirectoryPersonDto>[]>(
    () => [
      { id: "unit", label: t("filters.team"), icon: Building2, type: "options", options: options.unit, value: (person) => person.unitId },
      { id: "place", label: t("filters.place"), icon: MapPin, type: "options", options: options.place, value: (person) => person.placeId },
      { id: "job", label: t("filters.job"), icon: Briefcase, type: "options", options: options.job, value: (person) => person.jobId },
      ...(seesSignIn
        ? [{
            id: "fusion",
            label: t("filters.fusion"),
            icon: LogIn,
            type: "options" as const,
            options: IN_FUSION.map(({ slug }) => ({ value: slug, label: t(`fusion.${slug}`) })),
            value: (person: PeopleDirectoryPersonDto) => inFusionOf(person.signIn?.state),
          }]
        : []),
    ],
    [t, options, seesSignIn]
  );

  const model = useDataTable({
    data: people,
    columns: NO_COLUMNS,
    getRowId: (person) => person.employeeKey,
    search: (person) => [person.displayName, person.jobTitle, person.unitName, person.place, ...person.tags].filter(Boolean).join(" "),
    filters,
    filterState,
    onFilterStateChange: setFilterState,
    searchQuery: query,
    onSearchQueryChange: setQuery,
    pageSize: 100_000,
  });
  const shown = model.table.getRowModel().rows.map((row) => row.original);

  const me = people?.find((person) => person.employeeKey === viewerKey);
  const team = useMemo(() => {
    if (!me || !people) return [];
    const managerKey = me.manager?.employeeKey;
    const manager = managerKey ? people.find((person) => person.employeeKey === managerKey) : undefined;
    const peers = people.filter((person) => person !== me && managerKey && person.manager?.employeeKey === managerKey);
    const reports = people.filter((person) => person.manager?.employeeKey === me.employeeKey);
    return [...(manager ? [manager] : []), me, ...peers, ...reports];
  }, [me, people]);

  const groups = useMemo(() => {
    const byLetter = new Map<string, PeopleDirectoryPersonDto[]>();
    for (const person of shown) {
      const letter = letterOf(person.displayName);
      byLetter.set(letter, [...(byLetter.get(letter) ?? []), person]);
    }
    return [...byLetter].sort(([a], [b]) => (a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b)));
  }, [shown]);

  const [activeLetter, setActiveLetter] = useState<string | null>(null);
  useEffect(() => {
    const sections = groups.map(([letter]) => document.getElementById(`people-${letter}`)).filter((node): node is HTMLElement => Boolean(node));
    if (sections.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActiveLetter(visible.target.id.replace("people-", ""));
      },
      { rootMargin: "0px 0px -70% 0px" }
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [groups]);

  // After sending, People opens filtered to Invited and each card says so (D-134).
  const showsInvited = ((filterState.fusion as string[] | undefined) ?? []).includes("invited");
  const invitedTag = (person: PeopleDirectoryPersonDto) => {
    if (person.signIn?.state !== "Invited") return undefined;
    const justNow = person.signIn.at ? Date.now() - Date.parse(person.signIn.at) < 15 * 60_000 : false;
    return justNow ? t("tags.invitedNow") : showsInvited ? t("tags.invited") : undefined;
  };
  // How they relate to you, one tag, strongest first (user, 2026-12-04): you, your manager, your report, a teammate;
  // then a status. "Your team" mixes all of them, so the tags show there too.
  const tagFor = (person: PeopleDirectoryPersonDto): { label: string; tone: TagTone } | undefined => {
    if (person.employeeKey === viewerKey) return { label: t("tags.you"), tone: "you" };
    if (me?.manager?.employeeKey === person.employeeKey) return { label: t("tags.manager"), tone: "manager" };
    if (viewerKey && person.manager?.employeeKey === viewerKey) return { label: t("tags.report"), tone: "report" };
    if (me?.manager && person.manager?.employeeKey === me.manager.employeeKey) return { label: t("tags.teammate"), tone: "teammate" };
    const status = invitedTag(person) ?? (person.startingSoon ? t("tags.starting") : undefined);
    return status ? { label: status, tone: "status" } : undefined;
  };
  const inviteOf = (person: PeopleDirectoryPersonDto) => {
    const id = person.employeeId;
    if (!canInvite || !id || person.signIn?.state !== "NotInvited") return undefined;
    const first = person.displayName.split(" ")[0] ?? person.displayName;
    return () => {
      invitations.send.mutateAsync({ audience: "Chosen", employeeIds: [id] })
        .then((result) => (result.invited + result.linked > 0 ? toast.success(t("invitedOne", { name: first })) : toast.error(t("notSent", { name: first }))))
        .catch(() => toast.error(t("notSent", { name: first })));
    };
  };
  const asked = askedFor(query, filters.flatMap((field) => {
    const chosen = (filterState[field.id] as string[] | undefined) ?? [];
    return field.type === "options" ? field.options.filter((option) => chosen.includes(option.value)).map((option) => option.label) : [];
  }));
  const has = new Set(groups.map(([letter]) => letter));
  const narrowed = model.isFiltered;

  if (directory.isLoading && !people) return <PeopleCardsPending />;

  return (
    <>
      {header(people?.length ?? null)}
      {/* Search and filters stay under the top bar while the cards scroll, on the page's own ground. */}
      <div className="sticky top-bar-0 z-20 -mx-2 mb-3 flex flex-wrap items-center gap-2 bg-background px-2 py-2.5">
        <DataTableSearch model={model} placeholder={t("search")} className="max-w-xs" />
        <div data-tour={CORE_SPOTS.peopleFilters} className="flex flex-wrap items-center gap-2">
          <DataTableFilters model={model} />
        </div>
        <span className="flex-1" />
        {canSwitch ? <LayoutSwitch value="cards" /> : null}
      </div>

      {directory.error && !people ? (
        <div className="flex flex-col items-center gap-3 rounded-surface bg-card py-14">
          <p className="type-body text-muted-foreground">{t("error")}</p>
          <Button variant="outline" size="sm" onClick={() => void directory.refetch()}>{t("retry")}</Button>
        </div>
      ) : (people?.length ?? 0) === 0 ? (
        <p className="rounded-surface bg-card py-14 text-center type-body text-muted-foreground">{t("empty")}</p>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center gap-4 pb-14 pt-24 text-center">
          <p className="font-editorial text-[1.625rem] font-medium leading-tight text-balance">{t("noMatch", { what: asked })}</p>
          <Button variant="outline" onClick={model.reset}><X className="size-4" aria-hidden /> {t("clear")}</Button>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)_1.75rem] items-start gap-5">
          <div className="flex min-w-0 flex-col gap-8">
            {!narrowed && team.length > 1 ? (
              <section aria-labelledby="people-team">
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h2 id="people-team" className="type-section-title">{t("yourTeam")}</h2>
                  {me?.manager ? <span className="type-meta text-muted-foreground">{t("teamOf", { name: me.manager.displayName })}</span> : null}
                </div>
                <CardGrid>
                  {team.map((person) => (
                    <PersonCard key={person.employeeKey} person={person} tag={tagFor(person)} mine={person.employeeKey === viewerKey} onInvite={inviteOf(person)} />
                  ))}
                </CardGrid>
              </section>
            ) : null}
            {groups.map(([letter, members], groupIndex) => (
              <section key={letter} id={`people-${letter}`} aria-label={letter} className="scroll-mt-6">
                <div className="mb-3.5 flex items-center gap-3">
                  <span className="font-editorial text-[2.25rem] font-medium leading-none">{letter}</span>
                  <span title={t("count", { count: members.length })} aria-label={t("count", { count: members.length })} className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 type-meta text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]">
                    <Users className="size-3.5" aria-hidden />
                    <b className="font-semibold tabular-nums text-foreground">{members.length}</b>
                  </span>
                </div>
                <CardGrid>
                  {members.map((person, index) => {
                    const card = (
                      <PersonCard
                        key={person.employeeKey}
                        person={person}
                        tag={tagFor(person)}
                        onInvite={inviteOf(person)}
                      />
                    );
                    return groupIndex === 0 && index === 0 ? (
                      <div key={person.employeeKey} data-tour={CORE_SPOTS.peoplePerson} className="grid">{card}</div>
                    ) : card;
                  })}
                </CardGrid>
              </section>
            ))}
          </div>
          <nav aria-label={t("alphabet")} className="sticky top-bar-5 grid justify-items-center gap-px">
            {LETTERS.map((letter) => (
              <a
                key={letter}
                href={has.has(letter) ? `#people-${letter}` : undefined}
                aria-disabled={!has.has(letter) || undefined}
                onClick={(event) => {
                  // Glide to the letter instead of jumping, and keep the address's #letter for the back button.
                  const target = document.getElementById(`people-${letter}`);
                  if (!target) return;
                  event.preventDefault();
                  setActiveLetter(letter);
                  target.scrollIntoView({ behavior: "smooth", block: "start" });
                  history.replaceState(history.state, "", `#people-${letter}`);
                }}
                className={cn(
                  "grid h-[1.1875rem] w-[1.375rem] place-items-center rounded-nested text-[0.6875rem] font-semibold text-muted-foreground",
                  has.has(letter) ? "hover:text-foreground" : "pointer-events-none opacity-30",
                  activeLetter === letter && "bg-primary-tint text-primary-ink"
                )}
              >
                {letter}
              </a>
            ))}
          </nav>
        </div>
      )}
    </>
  );
}
