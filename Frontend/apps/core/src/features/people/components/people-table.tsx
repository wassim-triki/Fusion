"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Skeleton,
  cn,
} from "@repo/ds";
import {
  DataTable,
  DataTableCellEmpty,
  DataTableExport,
  createDataTableColumnHelper,
  useDataTable,
  type DataTableFilterField,
  type DataTableFilterState,
  type SortingState,
} from "@repo/ds/data-table";
import { StatusBadge } from "@repo/ds/shell";
import { canManageWorkforceAccess, ProviderMark, useAuth } from "@repo/auth";
import { useTenantSummary } from "@repo/api/query";
import type {
  OrganizationHierarchyNodeDto,
  PeopleQueryParams,
  PeopleRowDto,
  PeopleSortField,
  PeopleView,
  WorkforceChangeDto,
} from "@repo/api";
import { toast } from "@repo/ds/toast";
import { ArrowLeftRight, Briefcase, Building2, CalendarDays, LogIn, MapPin, MoreHorizontal, Network, Tags, UserRound, UserRoundPlus, UserRoundX } from "@repo/ds/icons";
import { useJobs, usePlaces } from "@/features/catalog/api/use-catalog";
import { useOrganizationHierarchy } from "@/features/organization/api/use-organization";
import { usePeople } from "../api/use-people";
import { useInvitationMutations, usePeopleDirectory, usePeopleExport } from "../api/use-people-directory";
import { useChangeSheet } from "../changes/change-sheet";
import { ChangeBadge } from "../changes/coming-up";
import { LeaveBadge, WithLeaveMark } from "./leave";
import { useChangeRights, useUpcomingChanges } from "../changes/use-changes";
import { Monogram, useWorkforceDate } from "./workforce-ui";
import { IN_FUSION, LayoutSwitch, askedFor } from "./people-layout";
import { CORE_SPOTS } from "@/features/guide/screen-tours";
import { PeoplePendingContent } from "./people-page-skeleton";

const PAGE_SIZES = [10, 25, 50];
/** Each sortable column's `?sort=` name and the server's sort for it. */
const SORTS: Record<string, PeopleSortField> = { name: "Name", manager: "Manager", start: "EmploymentDate", signIn: "SignIn" };

/** The Status filter's answers (D-133: the tabs are gone) and the server's view for each; without one, everyone here today. */
const STATUSES: { slug: "starting-soon" | "leaving" | "left"; view: PeopleView }[] = [
  { slug: "starting-soon", view: "StartingSoon" },
  { slug: "leaving", view: "Leaving" },
  { slug: "left", view: "Left" },
];

function flattenUnits(nodes: OrganizationHierarchyNodeDto[]): { value: string; label: string }[] {
  return nodes.flatMap((node) => [{ value: node.unit.id, label: node.unit.name }, ...flattenUnits(node.children)]);
}

function useAgo() {
  const locale = useLocale();
  return useCallback(
    (iso: string) => {
      const days = Math.round((Date.parse(iso) - Date.now()) / 86_400_000);
      const format = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
      return Math.abs(days) < 30 ? format.format(days, "day") : format.format(Math.round(days / 30), "month");
    },
    [locale]
  );
}

/** "Signs in", with the mark of each provider the person uses (B-191). */
function SignsInWith({ methods, label }: { methods: string[]; label: string }) {
  const company = useTenantSummary().data?.name ?? "";
  const providers = methods.filter((method): method is "microsoft" | "google" | "company" =>
    method === "microsoft" || method === "google" || method === "company");
  return (
    <span className="inline-flex items-center gap-2">
      {label}
      {providers.map((provider) => (
        <span
          key={provider}
          title={provider === "company" ? company : provider === "microsoft" ? "Microsoft" : "Google"}
          className="inline-flex [&>*]:size-3.5 [&>span]:text-[0.5rem]"
        >
          <ProviderMark provider={provider} label={company || "C"} />
        </span>
      ))}
    </span>
  );
}

function SignInCell({ person }: { person: PeopleRowDto }) {
  const t = useTranslations("people.signIn");
  const ago = useAgo();
  const signIn = person.signIn;
  if (!signIn) return <DataTableCellEmpty />;
  const dot = (tone: string, label: ReactNode) => (
    <span className="inline-flex items-center gap-2 type-body whitespace-nowrap">
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", tone)} />
      {label}
    </span>
  );
  switch (signIn.state) {
    case "SignsIn":
      return dot("bg-success", <SignsInWith methods={signIn.methods ?? []} label={t("signsIn")} />);
    case "Invited":
      return dot("bg-info", signIn.at ? t("invitedAgo", { when: ago(signIn.at) }) : t("invited"));
    case "Expired":
      return dot("bg-warning", t("expired"));
    case "Suspended":
      return <span className="type-meta text-muted-foreground">{t("suspended")}</span>;
    case "NoEmail":
      return <span className="type-meta text-muted-foreground">{t("noEmail")}</span>;
    default:
      return <span className="type-meta text-muted-foreground">{t("notInvited")}</span>;
  }
}

function PersonCell({ person, coming }: { person: PeopleRowDto; coming?: WorkforceChangeDto }) {
  const t = useTranslations("people.table");
  const day = useWorkforceDate();
  const leaving = person.employmentState === "Active" && person.employmentEnd;
  const starting = person.employmentState === "Scheduled" && person.employmentStart;
  return (
    <div className="flex min-w-0 items-center gap-3">
      <WithLeaveMark leave={person.leave}><Monogram name={person.displayName} photoUrl={person.photoUrl} size="sm" /></WithLeaveMark>
        <p className="flex min-w-0 items-center gap-2">
          <Link
            href={`/people/${person.employeeKey}`}
            className="truncate type-label font-semibold underline-offset-4 outline-none hover:underline focus-visible:rounded-control focus-visible:ring-2 focus-visible:ring-ring"
          >
            {person.displayName}
          </Link>
          {leaving ? <StatusBadge tone="warning">{t("leaves", { date: day(person.employmentEnd) })}</StatusBadge> : null}
          {starting ? <StatusBadge tone="info">{t("starts", { date: day(person.employmentStart) })}</StatusBadge> : null}
          {coming && !leaving && !starting ? <ChangeBadge change={coming} /> : null}
          {person.leave && (person.leave.now || !coming) ? <LeaveBadge leave={person.leave} /> : null}
        </p>
    </div>
  );
}

function RowMenu({
  person,
  canLines,
  canAll,
  canInvite,
  onChange,
  onInvite,
}: {
  person: PeopleRowDto;
  canLines: boolean;
  canAll: boolean;
  canInvite: boolean;
  onChange: (employeeKey: string, kind: "job" | "end") => void;
  onInvite: (person: PeopleRowDto) => void;
}) {
  const t = useTranslations("changes.menu");
  const own = useTranslations("people.table");
  const invitable = canInvite && person.employmentState !== "Former" && person.signIn
    && ["NotInvited", "Invited", "Expired"].includes(person.signIn.state);
  const changeable = canLines && person.employmentState !== "Former";
  if (!invitable && !changeable) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={t("more")}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {invitable ? (
          <DropdownMenuItem onSelect={() => onInvite(person)}>
            <UserRoundPlus className="size-4" /> {person.signIn?.state === "NotInvited" ? own("invite") : own("inviteAgain")}
          </DropdownMenuItem>
        ) : null}
        {changeable ? (
          <>
            <DropdownMenuItem onSelect={() => onChange(person.employeeKey, "job")}>
              <ArrowLeftRight className="size-4" /> {canAll ? t("changeJob") : t("changeManager")}
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/organization?focus=${encodeURIComponent(person.employeeKey)}`}>
                <Network className="size-4" /> {t("showInChart")}
              </Link>
            </DropdownMenuItem>
            {canAll ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onChange(person.employeeKey, "end")}>
                  <UserRoundX className="size-4" /> {t("endEmployment")}
                </DropdownMenuItem>
              </>
            ) : null}
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const column = createDataTableColumnHelper<PeopleRowDto>();

/** People for HR (D-13, D-133): faces, job, unit, manager, who is in Fusion; filters on the company's own fields; Export. */
export function PeopleTable({ header }: { header: (count: number | null) => ReactNode }) {
  const t = useTranslations("people.table");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const canInvite = canManageWorkforceAccess(user);
  const rights = useChangeRights();
  const changeSheet = useChangeSheet();
  const upcoming = useUpcomingChanges();
  const invitations = useInvitationMutations();
  const day = useWorkforceDate();

  const status = STATUSES.find((item) => item.slug === searchParams.get("view"));
  const fusion = IN_FUSION.find((item) => item.slug === searchParams.get("fusion"));
  const sortParam = searchParams.get("sort") ?? "name";
  const sortColumn = SORTS[sortParam.replace("-", "")] ? sortParam.replace("-", "") : "name";
  const query = useMemo<PeopleQueryParams>(() => {
    const fields: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      if (key.startsWith("f.")) fields[key.slice(2)] = value;
    });
    return {
      view: status?.view ?? "Everyone",
      inFusion: fusion?.server ?? null,
      q: searchParams.get("q") || null,
      orgUnitId: searchParams.get("unit"),
      placeId: searchParams.get("place"),
      jobId: searchParams.get("job"),
      manager: searchParams.get("manager"),
      fields: Object.keys(fields).length ? fields : null,
      importBatch: searchParams.get("importBatch"),
      sort: SORTS[sortColumn],
      direction: sortParam.startsWith("-") ? "Desc" : "Asc",
      page: Math.max(1, Number(searchParams.get("page")) || 1),
      pageSize: PAGE_SIZES.includes(Number(searchParams.get("size"))) ? Number(searchParams.get("size")) : 10,
    };
  }, [status, fusion, searchParams, sortParam, sortColumn]);

  // Changes build on the last address asked for: the URL catches up asynchronously.
  const pending = useRef<URLSearchParams | null>(null);
  useEffect(() => {
    pending.current = null;
  }, [searchParams]);
  const update = useCallback(
    (changes: Record<string, string | null>, keepPage = false) => {
      const next = new URLSearchParams((pending.current ?? searchParams).toString());
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      if (!keepPage) next.delete("page");
      pending.current = next;
      router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const people = usePeople(query);
  const data = people.data;
  const jobs = useJobs();
  const places = usePlaces();
  const units = useOrganizationHierarchy(new Date().toISOString().slice(0, 10));
  const directory = usePeopleDirectory();
  const exportPeople = usePeopleExport(query);

  const managers = useMemo(() => {
    const seen = new Map<string, string>();
    for (const person of directory.data?.people ?? []) if (person.manager) seen.set(person.manager.employeeKey, person.manager.displayName);
    return [...seen].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [directory.data]);

  const filterFields = useMemo<DataTableFilterField<PeopleRowDto>[]>(
    () => [
      { id: "unit", label: t("filters.unit"), icon: Building2, type: "options", single: true, options: flattenUnits(units.data?.roots ?? []) },
      { id: "place", label: t("filters.place"), icon: MapPin, type: "options", single: true, options: (places.data ?? []).map((place) => ({ value: place.id, label: place.name })) },
      { id: "job", label: t("filters.job"), icon: Briefcase, type: "options", single: true, options: (jobs.data ?? []).map((job) => ({ value: job.id, label: job.title })) },
      { id: "manager", label: t("filters.manager"), icon: UserRound, type: "options", single: true, options: managers },
      // Who signs in comes only to people who may see Fusion access.
      ...(typeof data?.views?.notSignedIn === "number"
        ? [{
            id: "fusion",
            label: t("filters.fusion"),
            icon: LogIn,
            type: "options" as const,
            single: true,
            options: IN_FUSION.map(({ slug }) => ({ value: slug, label: t(`fusion.${slug}`) })),
          }]
        : []),
      {
        id: "view",
        label: t("filters.status"),
        icon: CalendarDays,
        type: "options",
        single: true,
        options: STATUSES.map(({ slug }) => ({ value: slug, label: t(`status.${slug}`) })),
      },
      ...(data?.facets ?? []).map((facet) => ({
        id: `f.${facet.key}`,
        label: facet.label,
        icon: Tags,
        type: "options" as const,
        single: true,
        options: facet.values.map((value) => ({ value, label: value })),
      })),
    ],
    [t, units.data, places.data, jobs.data, managers, data?.facets, data?.views?.notSignedIn]
  );

  const filterState = useMemo<DataTableFilterState>(() => {
    const state: DataTableFilterState = {};
    for (const field of filterFields) {
      const key = field.id;
      const value = searchParams.get(key);
      state[key] = value ? [value] : undefined;
    }
    return state;
  }, [filterFields, searchParams]);

  const coming = useMemo(() => {
    const map = new Map<string, WorkforceChangeDto>();
    // Leave shows from the row itself, whatever else is coming.
    for (const change of upcoming.data ?? [])
      if (change.kind !== "Leave" && !map.has(change.person.employeeKey)) map.set(change.person.employeeKey, change);
    return map;
  }, [upcoming.data]);

  const invite = useCallback(
    async (person: PeopleRowDto) => {
      if (!person.employeeId) return;
      try {
        const result = await invitations.send.mutateAsync({ audience: "Chosen", employeeIds: [person.employeeId] });
        if (result.invited + result.linked > 0) toast.success(t("invitedOne", { name: person.firstName }));
        else toast.warning(t("notSent", { name: person.firstName }));
      } catch {
        toast.error(t("notSent", { name: person.firstName }));
      }
    },
    [invitations.send, t]
  );

  const showSignIn = Boolean(data?.items.some((row) => row.signIn));
  const columns = useMemo(
    () => [
      column.accessor("displayName", {
        id: "name",
        header: t("columns.person"),
        cell: ({ row }) => <PersonCell person={row.original} coming={coming.get(row.original.employeeKey)} />,
        meta: {
          width: "24%",
          skeleton: (
            <div className="flex w-full items-center gap-3">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <Skeleton className="h-3.5 w-40" />
            </div>
          ),
        },
      }),
      column.accessor((row) => row.work?.jobTitle ?? "", {
        id: "job",
        header: t("columns.job"),
        enableSorting: false,
        cell: ({ row }) => (row.original.work?.jobTitle ? <span className="truncate type-body">{row.original.work.jobTitle}</span> : <DataTableCellEmpty />),
        meta: { hideBelow: "md", skeleton: <Skeleton className="h-4 w-32" /> },
      }),
      column.accessor((row) => row.work?.organizationName ?? "", {
        id: "unit",
        header: t("columns.unit"),
        enableSorting: false,
        cell: ({ row }) => (row.original.work?.organizationName ? <span className="truncate type-body text-muted-foreground">{row.original.work.organizationName}</span> : <DataTableCellEmpty />),
        meta: { hideBelow: "lg", skeleton: <Skeleton className="h-4 w-28" /> },
      }),
      column.accessor((row) => row.primaryManager?.displayName ?? "", {
        id: "manager",
        header: t("columns.manager"),
        cell: ({ row }) => {
          const manager = row.original.primaryManager;
          // The manager opens their own page; the rest of the row opens the person.
          return manager ? (
            <Link
              href={`/people/${manager.employeeKey}`}
              onClick={(event) => event.stopPropagation()}
              className="flex min-w-0 items-center gap-2 underline-offset-4 outline-none hover:underline focus-visible:rounded-control focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Monogram name={manager.displayName} photoUrl={manager.photoUrl} size="xs" />
              <span className="truncate type-body">{manager.displayName}</span>
            </Link>
          ) : (
            <DataTableCellEmpty />
          );
        },
        meta: { hideBelow: "md", skeleton: <Skeleton className="h-4 w-28" /> },
      }),
      column.accessor("employmentStart", {
        id: "start",
        header: t("columns.since"),
        cell: ({ row }) => {
          const person = row.original;
          if (person.employmentState === "Scheduled") return <span className="type-meta text-muted-foreground">{t("startsOn", { date: day(person.employmentStart) })}</span>;
          if (person.employmentState === "Former") return <span className="type-meta text-muted-foreground">{t("leftOn", { date: day(person.employmentEnd) })}</span>;
          return person.employmentStart
            ? <span className="type-body whitespace-nowrap tabular-nums text-muted-foreground">{day(person.employmentStart)}</span>
            : <DataTableCellEmpty />;
        },
        meta: { hideBelow: "lg", width: "9.5rem", skeleton: <Skeleton className="h-4 w-20" /> },
      }),
      ...(showSignIn
        ? [
            column.accessor((row) => row.signIn?.state ?? "", {
              id: "signIn",
              header: t("columns.signIn"),
              cell: ({ row }) => <SignInCell person={row.original} />,
              meta: { width: "11rem", skeleton: <Skeleton className="h-4 w-24" /> },
            }),
          ]
        : []),
      column.display({
        id: "actions",
        header: () => <span className="sr-only">{t("columns.actions")}</span>,
        cell: ({ row }) => (
          <RowMenu
            person={row.original}
            canLines={rights.lines}
            canAll={rights.people}
            canInvite={canInvite}
            onChange={changeSheet.start}
            onInvite={(person) => void invite(person)}
          />
        ),
        meta: { align: "end", width: "3.5rem", skeleton: <Skeleton className="size-8 rounded-control" /> },
      }),
    ],
    [t, day, coming, showSignIn, rights.lines, rights.people, canInvite, changeSheet.start, invite]
  );

  const sorting: SortingState = [{ id: sortColumn, desc: sortParam.startsWith("-") }];
  const model = useDataTable({
    data: data?.items,
    columns,
    getRowId: (row) => row.employeeKey,
    manual: { rowCount: data?.totalCount ?? 0 },
    filters: filterFields,
    filterState,
    onFilterStateChange: (next) =>
      update(Object.fromEntries(filterFields.map((field) => [field.id, (next[field.id] as string[] | undefined)?.[0] ?? null]))),
    searchQuery: query.q ?? "",
    onSearchQueryChange: (q) => update({ q: q || null }),
    sorting,
    onSortingChange: (next) => {
      const [first] = next;
      update({ sort: !first ? null : `${first.desc ? "-" : ""}${first.id}` === "name" ? null : `${first.desc ? "-" : ""}${first.id}` }, true);
    },
    pagination: { pageIndex: (query.page ?? 1) - 1, pageSize: query.pageSize ?? 10 },
    onPaginationChange: (next) =>
      next.pageSize !== query.pageSize ? update({ size: String(next.pageSize) }) : update({ page: next.pageIndex <= 0 ? null : String(next.pageIndex + 1) }, true),
  });

  const asked = askedFor(query.q ?? "", filterFields.flatMap((field) => {
    const chosen = (filterState[field.id] as string[] | undefined) ?? [];
    return field.type === "options" ? field.options.filter((option) => chosen.includes(option.value)).map((option) => option.label) : [];
  }));

  if (people.isLoading && !data) return <PeoplePendingContent />;

  return (
    <>
      {header(data?.views?.everyone ?? null)}
      <DataTable
        model={model}
        isLoading={people.isLoading && !data}
        isRefreshing={people.isFetching && Boolean(data)}
        skeletonRows={query.pageSize}
        searchPlaceholder={t("search")}
        tour={{ filters: CORE_SPOTS.peopleFilters, firstRow: CORE_SPOTS.peoplePerson }}
        actions={
          <div className="flex items-center gap-2">
            <LayoutSwitch value="table" />
            <DataTableExport onExport={exportPeople} disabled={!data || data.totalCount === 0} />
          </div>
        }
        error={
          people.error && !data ? (
            <div className="flex flex-col items-center gap-3 py-12">
              <p className="type-body text-muted-foreground">{t("error")}</p>
              <Button variant="outline" size="sm" onClick={() => void people.refetch()}>{t("retry")}</Button>
            </div>
          ) : null
        }
        emptyState={<p className="py-12 text-center type-body text-muted-foreground">{t("empty")}</p>}
        noResults={<span className="font-editorial text-[1.625rem] font-medium leading-tight text-foreground">{t("noMatch", { what: asked })}</span>}
        noun={[t("noun.one"), t("noun.other")]}
        pageSizes={PAGE_SIZES}
        onRowClick={(row) => router.push(`/people/${row.employeeKey}`)}
        minWidth="720px"
      />
      {changeSheet.element}
    </>
  );
}
