"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import {
  createCoreReportsApi,
  createPlatformApiClient,
  type ReportDefinition,
  type ReportFieldDto,
  type ReportMeasure,
  type ReportRunDto,
  type ReportSummaryDto,
  type SavedReportDto,
} from "@repo/api";
import { formatDateParts } from "@repo/ds/lib/dates";
import { useApiQuery, usePhotoByKey } from "@repo/api/query";
import { canBuildCoreReports, canViewCoreReports, useAuth, PageRefusal } from "@repo/auth";
import {
  Button,
  ButtonGroup,
  ButtonGroupSeparator,
  Checkbox,
  DatePicker,
  DateRangePicker,
  type DateRangeValue,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  PersonAvatar,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  cn,
} from "@repo/ds";
import { PageContainer, useBreadcrumbLabel } from "@repo/ds/shell";
import { FilterChips, Segmented } from "@repo/ds/choice";
import { createDataTableColumnHelper, DataTable, useDataTable, FilterFieldChip, type DataTableFilterField } from "@repo/ds/data-table";
import { ChevronDown, ChevronLeft, ChevronRight, Download, LayoutGrid, RotateCcw, Save, SlidersHorizontal, Trash2, UsersRound } from "@repo/ds/icons";
import { toast } from "@repo/ds/toast";
import { downloadBlob } from "@/lib/download";
import { groupHue } from "@/features/insights/people-year";
import { ReportsPageSkeleton } from "@/shell/route-skeletons";
import { ReportNumberFilter } from "./report-number-filter";
import { ReportChoiceFilter } from "./report-choice-filter";
import { askedDefinition, defaultDefinition, figureAt, flowsOf, groupsOf, openingFocus, periodCount, questions, tenureBands, todayDate, topGroup } from "./report-questions";
import { BandBars, BarRows, FlowBars, FlowSquares, TrendLine, type BarRow } from "./report-visuals";
import { isPerformanceField, usePeriodLabel, useReportWords } from "./report-words";

/** One report: a question's ready-made report, or a saved one. */
export function ReportPage({ reportId }: { reportId: string }) {
  const t = useTranslations("reports");
  const params = useSearchParams();
  const { user, isLoading } = useAuth();
  const canSee = canViewCoreReports(user), build = canBuildCoreReports(user);
  const standard = questions.includes(reportId as ReportMeasure);
  const api = useMemo(() => createCoreReportsApi(createPlatformApiClient()), []);
  const saved = useApiQuery(["reports", "saved", reportId], useCallback((signal) => api.get(reportId, signal), [api, reportId]), { enabled: canSee && !standard });
  const fields = useApiQuery(["reports", "fields"], useCallback((signal) => api.fields(signal), [api]), { enabled: canSee });
  const title = standard ? t(`eyebrow.${reportId as ReportMeasure}`) : saved.data?.name;
  useBreadcrumbLabel(reportId, title);
  if (isLoading) return <ReportsPageSkeleton />;
  if (!canSee) return <PageContainer><PageRefusal /></PageContainer>;
  if ((!standard && saved.isLoading) || fields.isLoading) return <ReportsPageSkeleton />;
  if (saved.error || fields.error)
    return (
      <PageContainer width="wide">
        <div className="grid justify-items-start gap-3 rounded-surface bg-card p-surface">
          <p role="alert" className="type-body">{t("loadFailed")}</p>
          <Button variant="outline" onClick={() => { void saved.refetch(); void fields.refetch(); }}>{t("retry")}</Button>
        </div>
      </PageContainer>
    );
  const available = fields.data ?? [];
  return (
    <ReportEditor
      key={reportId}
      initial={saved.data?.definition ?? askedDefinition(defaultDefinition(standard ? (reportId as ReportMeasure) : "headcount", todayDate(), available), new URLSearchParams(params.toString()), available)}
      title={title ?? t("title")}
      canEdit={!!saved.data?.canEdit}
      build={build}
      saved={saved.data}
      fields={available}
    />
  );
}

// A control changed from the base (D-142): the primary tint, no outline (an outline reads as focus or an error).
const changedMark = "bg-primary-tint text-primary-ink hover:bg-primary-tint dark:bg-primary-tint";
const timeKeys: (keyof ReportDefinition)[] = ["mode", "from", "to", "interval", "measure"];

function ReportEditor({ initial, title, canEdit, build, saved, fields }: {
  initial: ReportDefinition;
  title: string;
  canEdit: boolean;
  build: boolean;
  saved?: SavedReportDto;
  fields: ReportFieldDto[];
}) {
  const t = useTranslations("reports"), locale = useLocale();
  const router = useRouter(), cache = useQueryClient();
  const api = useMemo(() => createCoreReportsApi(createPlatformApiClient()), []);
  const words = useReportWords(fields);
  const periodLabel = usePeriodLabel();
  const [definition, setDefinition] = useState(initial);
  const [focus, setFocus] = useState<number | undefined>(() => openingFocus(initial));
  const [tab, setTab] = useState<"people" | "totals">("people");
  // Who may see a saved report is chosen inside Save (D-142): "save" names a new one, "access" sets who sees an owned one.
  const [dialog, setDialog] = useState<"save" | "access" | "delete" | null>(null);
  // A report saved whose sharing then failed: a retry only shares, so it never makes a second copy.
  const [created, setCreated] = useState<SavedReportDto | null>(null);
  const [name, setName] = useState(saved?.name ?? "");
  const [roleIds, setRoleIds] = useState<string[]>(saved?.roleIds ?? []);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rangeDraft, setRangeDraft] = useState<DateRangeValue | null>(null);
  const [rememberedRange, setRememberedRange] = useState(initial.mode === "range" ? { from: initial.from, to: initial.to } : { from: `${Number(initial.to.slice(0, 4)) - 7}-01-01`, to: initial.to });
  const [filtersOpen, setFiltersOpen] = useState(initial.filters.length > 0);
  const [persisted, setPersisted] = useState(saved);
  const measure = definition.measure;
  const spanDays = (Date.parse(definition.to) - Date.parse(definition.from)) / 86400000;
  const dateError = definition.mode === "range" && (spanDays < 0 || spanDays > 366 * 30);
  const ownsReport = persisted?.canEdit ?? canEdit;
  // The ready-made (or the saved report) the controls are marked against, and Reset returns to (D-142).
  const base = persisted?.definition ?? initial;
  const differs = (...keys: (keyof ReportDefinition)[]) => keys.some((key) => JSON.stringify(definition[key]) !== JSON.stringify(base[key]));
  const dirty = JSON.stringify(definition) !== JSON.stringify(base);
  const canSaveChanges = !!persisted && ownsReport && dirty;
  const run = useApiQuery(
    ["reports", "run", definition, focus ?? null],
    useCallback(async (signal) => ({ run: await api.run(definition, signal, focus), definition }), [api, definition, focus]),
    { enabled: !dateError && definition.from <= definition.to, placeholderData: (previous) => previous }
  );
  const roles = useApiQuery(["reports", "roles"], useCallback((signal) => api.roles(signal), [api]), { enabled: build && (dialog === "save" || dialog === "access") });

  function update(patch: Partial<ReportDefinition>) {
    const next = { ...definition, ...patch };
    if (next.mode === "range" && periodCount(next.interval, next.from, next.to) > 120)
      next.interval = periodCount("quarter", next.from, next.to) <= 120 ? "quarter" : "year";
    // A new set of periods starts again on its opening period; filters, grouping and columns keep the one chosen.
    if (timeKeys.some((key) => next[key] !== definition[key])) setFocus(openingFocus(next));
    setDefinition(next);
  }
  function reset() {
    setRangeDraft(null);
    setDefinition(base);
    setFocus(openingFocus(base));
    setFiltersOpen(base.filters.length > 0);
  }

  async function act(work: () => Promise<unknown>, errorKey: "saveFailed" | "shareFailed" = "saveFailed") {
    setActionError(null);
    setBusy(true);
    try {
      await work();
      setDialog(null);
      await cache.invalidateQueries({ queryKey: ["reports", "list"] });
    } catch {
      setActionError(t(errorKey));
      toast.error(t(errorKey));
    } finally {
      setBusy(false);
    }
  }
  function remember(report: SavedReportDto) {
    setPersisted(report);
    cache.setQueryData(["reports", "saved", report.id], report);
    cache.setQueryData<ReportSummaryDto[]>(["reports", "list"], (items) => items?.map((item) => (item.id === report.id ? { ...item, name: report.name } : item)));
  }
  function openSave(initialName: string) {
    setActionError(null);
    setCreated(null);
    setName(initialName);
    setRoleIds([]);
    setDialog("save");
  }
  const roleNames = (ids: string[]) => {
    const names = ids.map((id) => roles.data?.find((role) => role.id === id)?.name).filter((n): n is string => !!n);
    return names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2}` : new Intl.ListFormat(locale).format(names);
  };
  async function saveWithAccess() {
    const chosen = roleIds.filter((id) => roles.data?.some((role) => role.id === id));
    const naming = dialog === "save";
    await act(async () => {
      const report = naming ? (created ?? (await api.save(name.trim(), definition))) : dirty ? await api.save(persisted!.name, definition, persisted!.id) : persisted!;
      // Keep a successful save if sharing fails, so a retry only shares and never makes a second copy.
      if (naming) setCreated(report);
      remember(report);
      if (chosen.length || report.roleIds.length) {
        await api.share(report.id, chosen);
        remember({ ...report, roleIds: chosen });
      }
      setCreated(null);
      if (naming) router.push(`/insights/reports/${report.id}`);
      toast.success(t(chosen.length ? "savedShared" : "savedToast"));
    }, chosen.length ? "shareFailed" : "saveFailed");
  }
  async function saveCurrent() {
    if (!persisted) {
      openSave("");
      return;
    }
    await act(async () => {
      remember(await api.save(persisted.name, definition, persisted.id));
      toast.success(t("savedToast"));
    });
  }
  async function exportFile(format: "csv" | "xlsx") {
    setBusy(true);
    setExporting(true);
    try {
      downloadBlob(await api.export(definition, format, focus), `${title}.${format}`);
    } catch {
      toast.error(t("exportFailed"));
    } finally {
      setExporting(false);
      setBusy(false);
    }
  }

  const data = run.data?.run;
  // While a new answer loads, the page keeps the previous one: its words follow the question it answered, never the new one.
  const answered = run.data?.definition ?? definition;
  const at = data?.focus ?? 0;
  const today = todayDate();
  const oneFigure = measure === "headcount" && answered.mode === "date";
  const isToday = (i: number) => !!data && answered.mode === "range" && i === data.periods.length - 1 && data.periods[i]!.to === today;
  const name_ = (i: number) => (data ? periodLabel(data.periods[i]!, answered.interval, answered.mode, "name") : "");
  const axis = data?.periods.map((period, i) => (measure === "headcount" && isToday(i) ? t("today") : periodLabel(period, answered.interval, answered.mode, "axis"))) ?? [];
  const groupWord = words.field(answered.groupBy).toLocaleLowerCase(locale);

  return (
    <PageContainer width="wide" className="space-y-[18px] pb-10">
      <div className="space-y-3 pt-2">
        <Link href="/insights/reports" className="inline-flex items-center gap-1.5 type-label font-semibold text-primary-ink hover:underline">
          <ChevronLeft className="size-4" aria-hidden="true" />
          {t("title")}
        </Link>
        <p className="type-eyebrow text-primary-ink">{title}</p>
        <h1 className="max-w-[960px] type-moment" aria-busy={run.isFetching}>
          {data ? <Answer measure={measure} run={data} definition={answered} name={name_} isToday={isToday} /> : <Skeleton className="h-12 w-2/3" />}
        </h1>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          {measure !== "open-roles" && (
            <Segmented
              className={cn(differs("mode") && changedMark)}
              label={t("dates")}
              value={definition.mode}
              onChange={(mode) => {
                setRangeDraft(null);
                if (definition.mode === "range") setRememberedRange({ from: definition.from, to: definition.to });
                update(mode === "range" ? { mode, ...rememberedRange } : { mode, from: definition.to });
              }}
              options={[{ value: "date", label: t("onDate") }, { value: "range", label: t("overTime") }]}
            />
          )}
          {definition.mode === "range" ? (
            <DateRangePicker
              value={rangeDraft ?? { from: definition.from, to: definition.to }}
              min="1900-01-01"
              max="2200-12-31"
              placeholder={t("overTime")}
              aria-label={t("overTime")}
              variant="control"
              className={cn(differs("from", "to") && changedMark)}
              onOpenChange={(open) => { if (!open) setRangeDraft(null); }}
              onChange={(range) => {
                setRangeDraft(range);
                if (range.from && range.to) {
                  update({ from: range.from, to: range.to });
                  setRangeDraft(null);
                }
              }}
            />
          ) : (
            <DatePicker
              min="1900-01-01"
              max="2200-12-31"
              captionLayout="dropdown"
              aria-label={t("onDate")}
              value={definition.to}
              onChange={(to) => update({ to, from: to })}
              variant="control"
              className={cn("w-auto", differs("from", "to") && changedMark)}
            />
          )}
          {measure !== "open-roles" && definition.mode === "range" && (
            <Select value={definition.interval} onValueChange={(interval) => update({ interval: interval as ReportDefinition["interval"] })}>
              <SelectTrigger variant="control" className={cn("w-auto gap-2", differs("interval") && changedMark)} aria-label={t("every")}>
                <span className="text-muted-foreground">{t("every")}</span>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(["month", "quarter", "year"] as const).map((i) => (
                  <SelectItem key={i} value={i} disabled={periodCount(i, definition.from, definition.to) > 120}>{t(`interval.${i}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={definition.groupBy} onValueChange={(groupBy) => update({ groupBy })}>
            <SelectTrigger variant="control" className={cn("w-auto gap-2", differs("groupBy") && changedMark)} aria-label={t("groupBy")}>
              <span className="text-muted-foreground">{t("groupBy")}</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {fields.filter((f) => f.kind !== "date" && f.key !== "name").map((f) => <SelectItem key={f.key} value={f.key}>{words.field(f.key)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" className={cn(differs("filters") && changedMark)} aria-expanded={filtersOpen} aria-controls="report-filters" onClick={() => setFiltersOpen((open) => !open)}>
            <SlidersHorizontal />
            {t("filters")}{definition.filters.length > 0 && ` (${definition.filters.length})`}
          </Button>
          <div className="ms-auto flex items-center gap-2">
            {dirty && (
              <Button variant="ghost" onClick={reset} title={t(persisted ? "resetSaved" : "resetReadyMade", { name: title })}>
                <RotateCcw />
                {t("reset")}
              </Button>
            )}
            {ownsReport && (
              <Button variant="ghost" size="icon" aria-label={t("delete")} onClick={() => setDialog("delete")}>
                <Trash2 />
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" pending={exporting} disabled={busy || dateError || !data || run.isFetching}>
                  <Download />
                  {t("export")}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => void exportFile("csv")}>CSV</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void exportFile("xlsx")}>Excel</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {build && (
              <ButtonGroup aria-label={t("saveOptions")}>
                <Button pending={busy && !exporting && dialog === null} disabled={busy || dateError} onClick={() => { if (persisted && !canSaveChanges) openSave(persisted.name); else void saveCurrent(); }}>
                  <Save />
                  {t(canSaveChanges ? "saveChanges" : persisted ? "saveAs" : "save")}
                </Button>
                {persisted && ownsReport && (
                  <>
                    <ButtonGroupSeparator className="bg-primary-foreground/25" />
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon" aria-label={t("saveOptions")} disabled={busy || dateError}><ChevronDown /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {canSaveChanges && <DropdownMenuItem onSelect={() => openSave(persisted.name)}>{t("saveAs")}</DropdownMenuItem>}
                        <DropdownMenuItem onSelect={() => { setActionError(null); setRoleIds(persisted.roleIds); setDialog("access"); }}>
                          <UsersRound />
                          {t("whoSees")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </>
                )}
              </ButtonGroup>
            )}
          </div>
        </div>
        {dateError && <p role="alert" className="mt-2 type-body text-destructive">{t("dateLimit")}</p>}
        <Filters open={filtersOpen} definition={definition} fields={fields} run={data} loading={run.isLoading} api={api} label={words.field} onChange={(filters) => update({ filters })} />
      </div>

      {run.error ? (
        <div className="grid justify-items-start gap-3 rounded-surface bg-card p-surface">
          <p role="alert" className="type-body">{t("runFailed")}</p>
          <Button variant="outline" onClick={() => void run.refetch()}>{t("retry")}</Button>
        </div>
      ) : !data ? (
        <div role="status" aria-label={t("loadingReport")} className="grid gap-[18px] lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <Skeleton className="h-[372px] rounded-surface" />
          <Skeleton className="h-[372px] rounded-surface" />
        </div>
      ) : (
        <>
          {/* How many people on one day is a single figure, already the headline: only its breakdown is drawn. */}
          <div className={cn("grid gap-[18px]", !oneFigure && "lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]")} aria-busy={run.isFetching}>
            {!oneFigure && (
              <section className="flex min-w-0 flex-col justify-center rounded-surface bg-card p-surface">
                <Chart measure={measure} run={data} definition={answered} axis={axis} name={name_} onSelect={(i) => setFocus(i)} />
              </section>
            )}
            <Breakdown measure={measure} run={data} definition={answered} groupWord={groupWord} name={name_} isToday={isToday} words={words} />
          </div>
          {measure !== "open-roles" && (
            <section className="min-w-0 rounded-surface bg-card px-surface pt-surface pb-4" aria-busy={run.isFetching}>
              <div className="mb-2 flex flex-wrap items-center gap-3.5">
                <Segmented label={t("view")} value={tab} onChange={setTab} options={[{ value: "people", label: t("people") }, { value: "totals", label: t("totals") }]} />
                {tab === "people" && data.periods.length > 1 && (
                  <PeriodPicker count={data.periods.length} at={at} onChange={setFocus}
                    name={(i) => (measure === "headcount" ? (isToday(i) ? t("today") : t("endOf", { period: name_(i) })) : name_(i))} />
                )}
              </div>
              {tab === "people" ? (
                <People run={data} measure={measure} definition={definition} fields={fields} words={words} onFields={(next) => update({ fields: next })} refreshing={run.isFetching} />
              ) : (
                <Totals run={data} measure={measure} axis={axis} words={words} groupLabel={words.field(answered.groupBy)} />
              )}
            </section>
          )}
        </>
      )}

      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) { setDialog(null); setActionError(null); } }}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{dialog === "access" ? t("whoSees") : dialog === "delete" ? t("delete") : t("saveToYours")}</DialogTitle>
          </DialogHeader>
          {actionError && <p role="alert" className="type-body text-destructive">{actionError}</p>}
          {(dialog === "save" || dialog === "access") && (
            <>
              {dialog === "save" ? (
                <div className="grid gap-2">
                  <Label htmlFor="report-name">{t("name")}</Label>
                  <Input disabled={busy || !!created} id="report-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
                </div>
              ) : (
                <p className="type-label">{persisted?.name}</p>
              )}
              <div className="grid gap-2">
                <p className="type-label">{t("whoSees")}</p>
                {roles.isLoading ? (
                  <Skeleton className="h-9" />
                ) : roles.error ? (
                  <p role="alert" className="type-body">{t("loadFailed")}</p>
                ) : (
                  <FilterChips type="multiple" label={t("whoSees")} disabled={busy} value={roleIds} onChange={setRoleIds} options={(roles.data ?? []).map((role) => ({ value: role.id, label: role.name }))} />
                )}
                <p className="type-body">{roleIds.length ? t("viewerReach") : t("onlyYouHint")}</p>
                {dialog === "access" && dirty && <p className="type-body">{t("saveBeforeShare")}</p>}
              </div>
              <DialogFooter>
                <Button variant="ghost" disabled={busy} onClick={() => setDialog(null)}>{t("cancel")}</Button>
                <Button pending={busy} writes disabled={busy || roles.isLoading || (dialog === "save" && !name.trim())} onClick={() => void saveWithAccess()}>
                  {roleIds.length ? t("saveFor", { roles: roleNames(roleIds) }) : t("saveOnlyYou")}
                </Button>
              </DialogFooter>
            </>
          )}
          {dialog === "delete" && (
            <>
              <p className="type-body">{t("deleteQuestion", { name: persisted?.name ?? title })}</p>
              <DialogFooter>
                <Button pending={busy} writes variant="destructive" disabled={busy}
                  onClick={() => void act(async () => { await api.remove(persisted!.id); router.push("/insights/reports"); })}>
                  {t("delete")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}

type Words = ReturnType<typeof useReportWords>;
const em = (chunks: ReactNode) => <em className="not-italic text-primary-ink">{chunks}</em>;

/** The report's answer, a sentence about the chosen period. */
function Answer({ measure, run, definition, name, isToday }: { measure: ReportMeasure; run: ReportRunDto; definition: ReportDefinition; name: (i: number) => string; isToday: (i: number) => boolean }) {
  const t = useTranslations("reports");
  const words = useReportWords();
  const i = run.focus;
  const value = figureAt(measure, run, i);
  const locale = useLocale();
  if (measure === "headcount") {
    const count = value ?? 0;
    // Filtered, the figure is no longer everyone who works here: say who it counts.
    const set = definition.filters.filter((f) => f.values.length || f.from || f.to);
    if (set.length) {
      const ratings = set.find((f) => f.field === "rating")?.values ?? [];
      const others = set.filter((f) => f.field !== "rating" && !(f.field === "review" && f.values.join() === "released"));
      if (others.length || ratings.length > 3) return t.rich("answer.matching", { count, em });
      if (!ratings.length) return t.rich("answer.haveResult", { count, em });
      return t.rich("answer.rated", { count, ratings: new Intl.ListFormat(locale, { type: "disjunction" }).format(ratings), em });
    }
    if (definition.mode === "date")
      return definition.to === todayDate() ? t.rich("answer.headcountNow", { count, em }) : t.rich("answer.headcountOn", { count, date: name(i), em });
    if (!isToday(i)) return t.rich("answer.headcountThen", { count, period: name(i), em });
    const before = i > 0 ? run.totals[i - 1] : null;
    if (before == null) return t.rich("answer.headcountNow", { count, em });
    const key = count < before ? "answer.headcountFewer" : count > before ? "answer.headcountMore" : "answer.headcountSame";
    return t.rich(key, { count, diff: Math.abs(count - before), period: name(i - 1), em });
  }
  if (measure === "joiners-leavers") {
    const flows = flowsOf(run);
    return t.rich("answer.flows", { left: flows.left[i] ?? 0, joined: flows.joined[i] ?? 0, period: name(i), em });
  }
  if (measure === "turnover") {
    if (value == null) return t.rich("answer.turnoverNone", { period: name(i), em });
    const before = i > 0 ? run.totals[i - 1] : null;
    const rate = words.percent(value);
    if (before == null) return t.rich("answer.turnoverIn", { rate, period: name(i), em });
    return t.rich("answer.turnoverChange", { rate, period: name(i), before: words.percent(before), direction: value < before ? "down" : value > before ? "up" : "same", interval: definition.interval, em });
  }
  if (measure === "tenure")
    return t.rich("answer.tenure", { years: words.decimal(value ?? 0), long: run.bands?.[4] ?? 0, em });
  const roles = run.roles?.length ?? 0;
  const top = topGroup(run, i);
  if (!roles) return t("answer.noRoles");
  return top && top.value < roles
    ? t.rich("answer.roles", { count: roles, top: top.value, group: top.label || t("unspecified"), em })
    : t.rich("answer.rolesOnly", { count: roles, group: top?.label || t("unspecified"), em });
}

function Chart({ measure, run, definition, axis, name, onSelect }: { measure: ReportMeasure; run: ReportRunDto; definition: ReportDefinition; axis: string[]; name: (i: number) => string; onSelect: (i: number) => void }) {
  const t = useTranslations("reports");
  const words = useReportWords();
  const locale = useLocale();
  const date = (value: string | null) => (value ? formatDateParts(value, { day: "numeric", month: "short" }, "–", locale) : "");
  if (measure === "open-roles") return <RolesList run={run} date={date} />;
  if (measure === "joiners-leavers") {
    const flows = flowsOf(run);
    return <FlowBars joined={flows.joined} left={flows.left} labels={axis} selected={run.focus} onSelect={run.periods.length > 1 ? onSelect : undefined} label={t("chartLabel", { name: t("eyebrow.joiners-leavers") })}
      texts={{ joined: t("joined"), left: t("left"), period: (i) => t("flowsPeriod", { period: name(i), joined: flows.joined[i] ?? 0, left: flows.left[i] ?? 0 }) }} />;
  }
  if (measure === "tenure" && definition.mode === "date")
    return <BandBars bands={run.bands ?? [0, 0, 0, 0, 0]} labels={tenureBands.map((band) => t(`band.${band}`))} label={t("chartLabel", { name: t("eyebrow.tenure") })} />;
  const format = (v: number) => (measure === "turnover" ? words.percent(v) : measure === "tenure" ? t("yearsShort", { value: words.decimal(v) }) : words.number(v));
  return <TrendLine values={run.totals} labels={axis} selected={run.focus} onSelect={run.periods.length > 1 ? onSelect : undefined} format={format} label={t("chartLabel", { name: t(`eyebrow.${measure}`) })} />;
}

function Face({ name, employeeKey }: { name: string; employeeKey: string | null }) {
  return <PersonAvatar name={name} photo={usePhotoByKey(employeeKey)} size="xs" />;
}

function RolesList({ run, date }: { run: ReportRunDto; date: (value: string | null) => string }) {
  const t = useTranslations("reports");
  const roles = run.roles ?? [];
  if (!roles.length) return <p className="py-10 type-body">{t("answer.noRoles")}</p>;
  return (
    <div className="flex flex-col">
      {roles.map((role) => (
        <div key={role.id} className="grid items-center gap-4 border-t border-border px-2 py-3.5 first:border-t-0 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,.7fr)_minmax(0,1.3fr)_auto]">
          <b className="type-label font-semibold">{role.job ?? t("unspecified")}</b>
          <span className="type-body">{role.department}</span>
          <span className="type-body">{role.place}</span>
          <span className="flex items-center gap-2.5 type-label font-semibold">{role.managerName && <><Face name={role.managerName} employeeKey={role.managerKey} />{role.managerName}</>}</span>
          <span className="justify-self-start rounded-full bg-inlay px-2.5 py-1 type-meta-strong">{role.from ? t("fromDay", { date: date(role.from) }) : t("noDate")}</span>
        </div>
      ))}
    </div>
  );
}

function Breakdown({ measure, run, definition, groupWord, name, isToday, words }: { measure: ReportMeasure; run: ReportRunDto; definition: ReportDefinition; groupWord: string; name: (i: number) => string; isToday: (i: number) => boolean; words: Words }) {
  const t = useTranslations("reports");
  const i = run.focus;
  const groups = groupsOf(run);
  // Departments keep their identity colour across Insights; any other grouping is one plain bar colour.
  const hue = (group: string) => (definition.groupBy === "division" || definition.groupBy === "department" ? groupHue(groups, group) : "var(--primary)");
  const label = (group: string) => group || t("unspecified");
  const texts = { more: (count: number) => t("showAll", { count }), less: t("showLess") };
  const rows = (format: (v: number) => string, change: boolean): BarRow[] =>
    run.series
      .map((s) => ({ key: s.key, label: label(s.label), value: s.values[i] ?? 0, display: s.values[i] == null ? "–" : format(s.values[i]!), hue: hue(s.label), change: change && i > 0 && s.values[i] != null && s.values[i - 1] != null ? s.values[i]! - s.values[i - 1]! : null, known: s.values[i] != null }))
      // Groups too small for an average (fewer than 3 people) stay out, as they do of the figure by department.
      .filter((row) => row.known)
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  let title: string, body: ReactNode, extra: ReactNode = null;
  if (measure === "joiners-leavers") {
    const { groups: byGroup } = flowsOf(run);
    title = t("by.period", { period: name(i), field: groupWord });
    const list = [...byGroup].map(([group, f]) => ({ key: group, label: label(group), joined: f.joined[i] ?? 0, left: f.left[i] ?? 0, hue: hue(group) }))
      .filter((row) => row.joined || row.left).sort((a, b) => b.joined + b.left - (a.joined + a.left));
    body = list.length ? <FlowSquares rows={list} texts={{ joined: t("joined"), left: t("left"), ...texts }} /> : <p className="type-body">{t("nobodyMoved")}</p>;
  } else if (measure === "open-roles") {
    title = t("by.field", { field: groupWord });
    body = <BarRows rows={rows((v) => words.number(v), false)} {...texts} />;
    if (definition.groupBy !== "division" && run.roles?.length) {
      const counts = new Map<string, number>();
      for (const role of run.roles) counts.set(role.department ?? "", (counts.get(role.department ?? "") ?? 0) + 1);
      const departments = [...counts.keys()].sort((a, b) => a.localeCompare(b));
      extra = (
        <>
          <h2 className="mt-7 mb-3.5 type-section-title">{t("by.field", { field: words.field("division").toLocaleLowerCase() })}</h2>
          <BarRows rows={[...counts].sort((a, b) => b[1] - a[1]).map(([d, n]) => ({ key: d, label: label(d), value: n, display: words.number(n), hue: groupHue(departments, d) }))} {...texts} />
        </>
      );
    }
  } else {
    title = measure === "tenure" ? t("by.average", { field: groupWord })
      : measure === "headcount" ? (definition.mode === "date" && definition.to !== todayDate() ? t("by.period", { period: name(i), field: groupWord }) : definition.mode === "date" || isToday(i) ? t("by.today", { field: groupWord }) : t("by.endOf", { period: name(i), field: groupWord }))
      : t("by.period", { period: name(i), field: groupWord });
    const format = measure === "turnover" ? words.percent : measure === "tenure" ? (v: number) => t("yearsShort", { value: words.decimal(v) }) : words.number;
    body = <BarRows rows={rows(format, measure === "headcount" && run.periods.length > 1)} {...texts} />;
  }
  return (
    <section className="min-w-0 rounded-surface bg-card p-surface">
      <h2 className="mb-3.5 type-section-title">{title}</h2>
      {run.series.length === 0 && measure !== "joiners-leavers" ? <p className="type-body">{t("empty")}</p> : body}
      {extra}
    </section>
  );
}

function Filters({ open, definition, fields, run, loading, api, label, onChange }: {
  open: boolean;
  definition: ReportDefinition;
  fields: ReportFieldDto[];
  run?: ReportRunDto;
  loading: boolean;
  api: ReturnType<typeof createCoreReportsApi>;
  label: (key: string) => string;
  onChange: (filters: ReportDefinition["filters"]) => void;
}) {
  const t = useTranslations("reports");
  return (
    <div id="report-filters" className={cn("grid transition-[grid-template-rows] duration-[var(--duration-reveal)] ease-emphasized", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")} aria-hidden={!open} inert={!open}>
      <div className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-2 pt-4" aria-label={t("filter")}>
          {definition.filters.length > 0 && <Button variant="ghost" size="sm" onClick={() => onChange([])}>{t("clearFilters")}</Button>}
          {fields.filter((f) => f.key !== "review" || definition.filters.some((item) => item.field === "review")).map((f) => {
            const active = definition.filters.find((item) => item.field === f.key);
            const change = (next?: { values: string[]; from?: string; to?: string }) =>
              onChange([...definition.filters.filter((item) => item.field !== f.key), ...(next ? [{ field: f.key, ...next }] : [])]);
            const disabled = loading || (!active && definition.filters.length >= 20);
            if (f.kind === "number" && !active?.values.length)
              return <ReportNumberFilter key={f.key} label={label(f.key)} disabled={disabled} from={active?.from} to={active?.to} onChange={(range) => change(range ? { values: [], ...range } : undefined)} />;
            if (f.kind === "date" && !active?.values.length) {
              const field: DataTableFilterField<unknown> = { id: f.key, label: label(f.key), type: "dateRange" };
              return (
                <FilterFieldChip key={f.key} disabled={disabled} field={field} value={active && { from: active.from, to: active.to }}
                  onChange={(next) => change(next && !Array.isArray(next) && (next.from || next.to) ? { values: [], from: next.from, to: next.to } : undefined)} />
              );
            }
            return (
              <ReportChoiceFilter key={f.key} api={api} definition={definition} field={f.key} label={label(f.key)}
                word={f.key === "review" ? (value) => (["self", "manager", "calibration", "ready", "released"].includes(value) ? t(`review.${value as "released"}`) : value) : undefined}
                person={f.kind === "person" && definition.measure !== "open-roles"} selected={active?.values ?? []}
                chosen={run?.chosenPeople ?? []} disabled={disabled} onChange={(values) => change(values.length ? { values } : undefined)} />
            );
          })}
        </div>
      </div>
    </div>
  );
}

type Person = ReportRunDto["people"][number];
const personColumn = createDataTableColumnHelper<Person>();

function People({ run, measure, definition, fields, words, onFields, refreshing }: { run: ReportRunDto; measure: ReportMeasure; definition: ReportDefinition; fields: ReportFieldDto[]; words: Words; onFields: (fields: string[]) => void; refreshing: boolean }) {
  const t = useTranslations("reports");
  const locale = useLocale();
  const day = (value: string) => formatDateParts(value, { day: "numeric", month: "short", year: "numeric" }, "–", locale);
  const columns = useMemo(
    () =>
      [...run.fields].sort((a, b) => definition.fields.indexOf(a.key) - definition.fields.indexOf(b.key)).map((f) =>
        personColumn.accessor((row) => (f.key === "tenure" ? Number(row.values[f.key] ?? -1) : row.values[f.key] ?? ""), {
          id: f.key,
          header: words.field(f.key),
          cell: ({ row }) => {
            const value = row.original.values[f.key];
            if (!value) return null;
            if (f.key === "name") return <span className="flex items-center gap-2.5 type-label font-semibold"><Face name={value} employeeKey={row.original.employeeKey} />{value}</span>;
            if (f.key === "event") return <span className={cn("type-label font-semibold", value === "joined" ? "text-success" : "text-destructive")}>{t(value === "joined" ? "joinedWord" : "leftWord")}</span>;
            if (f.key === "review") return t(`review.${value as "self"}`);
            if (f.key === "tenure") return <span className="tabular-nums">{t("yearsShort", { value: words.decimal(Number(value)) })}</span>;
            if (f.kind === "date") return <span className="tabular-nums">{day(value)}</span>;
            return value;
          },
          meta: f.key === "tenure" || f.kind === "number" ? { align: "end" as const } : undefined,
        })
      ),
    // Labels and dates follow the viewer's language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run.fields, definition.fields, locale, words]
  );
  const sortKey = measure === "joiners-leavers" || measure === "turnover" ? "on" : measure === "tenure" ? "tenure" : "name";
  const model = useDataTable({
    data: run.people,
    columns,
    getRowId: (row) => `${row.employeeKey}:${row.values.event ?? ""}`,
    search: (row) => `${row.values.name ?? ""} ${row.values.job ?? ""}`,
    initialSorting: run.fields.some((f) => f.key === sortKey) ? [{ id: sortKey, desc: sortKey !== "name" }] : [],
    pageSize: 12,
  });
  const picker = <ColumnsPicker fields={fields} chosen={definition.fields} words={words} onChange={onFields} />;
  // An empty table drops its toolbar; the picker stays so columns can still be chosen.
  if (!run.people.length)
    return (
      <div className="flex flex-wrap items-center gap-3 py-6">
        <p className="type-body">{run.fields.length ? t(definition.filters.length ? "noMatches" : "nobody") : t("chooseColumnsHint")}</p>
        <div className="ms-auto">{picker}</div>
      </div>
    );
  return (
    <DataTable
      model={model}
      className="-mx-surface rounded-none bg-transparent"
      searchPlaceholder={t("findPerson")}
      noun={[t("personNoun"), t("peopleNoun")]}
      isRefreshing={refreshing}
      minWidth={`${Math.max(640, run.fields.length * 150)}px`}
      emptyState={<p className="py-6 type-body">{t("noMatches")}</p>}
      actions={picker}
    />
  );
}

function ColumnsPicker({ fields, chosen, words, onChange }: { fields: ReportFieldDto[]; chosen: string[]; words: Words; onChange: (fields: string[]) => void }) {
  const t = useTranslations("reports");
  const groups = [
    { title: t("coreHr"), items: fields.filter((f) => !isPerformanceField(f.key)) },
    { title: t("performance"), items: fields.filter((f) => isPerformanceField(f.key)) },
  ].filter((group) => group.items.length);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm"><LayoutGrid />{t("columns")}</Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="grid max-h-96 w-72 gap-3 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.title} className="grid gap-2">
            <p className="type-meta-strong">{group.title}</p>
            {group.items.map((f) => (
              <label key={f.key} className="flex items-center gap-2 type-body">
                <Checkbox
                  disabled={!chosen.includes(f.key) && chosen.length >= 30}
                  checked={chosen.includes(f.key)}
                  onCheckedChange={(checked) => onChange(checked ? [...chosen, f.key] : chosen.filter((key) => key !== f.key))}
                />
                {words.field(f.key)}
              </label>
            ))}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}

type TotalRow = { key: string; label: string; values: (number | null)[]; joined?: number[]; left?: number[]; everyone?: boolean };
const totalColumn = createDataTableColumnHelper<TotalRow>();

function Totals({ run, measure, axis, words, groupLabel }: { run: ReportRunDto; measure: ReportMeasure; axis: string[]; words: Words; groupLabel: string }) {
  const t = useTranslations("reports");
  const flows = measure === "joiners-leavers";
  const rows = useMemo<TotalRow[]>(() => {
    if (flows) {
      const all = flowsOf(run);
      return [
        ...[...all.groups].sort((a, b) => a[0].localeCompare(b[0])).map(([group, f]) => ({ key: group, label: group || t("unspecified"), values: [], joined: f.joined, left: f.left })),
        { key: "__all", label: t("everyone"), values: [], joined: all.joined, left: all.left, everyone: true },
      ];
    }
    return [...run.series.map((s) => ({ key: s.key, label: s.label || t("unspecified"), values: s.values })), { key: "__all", label: t("everyone"), values: run.totals, everyone: true }];
  }, [run, flows, t]);
  const format = (v: number | null | undefined) => (v == null ? "–" : measure === "turnover" ? words.percent(v) : measure === "tenure" ? t("yearsShort", { value: words.decimal(v) }) : words.number(v));
  const columns = useMemo(
    () => [
      totalColumn.accessor("label", { header: groupLabel, cell: ({ row }) => <b className="type-label font-semibold">{row.original.label}</b>, meta: { cellClassName: "whitespace-nowrap" } }),
      ...run.periods.map((period, i) =>
        totalColumn.display({
          id: period.to,
          header: axis[i],
          cell: ({ row }) =>
            flows ? (
              <span className={cn("tabular-nums", row.original.everyone && "font-semibold")}>
                <span className="text-success">+{row.original.joined?.[i] ?? 0}</span> <span className="text-destructive">−{row.original.left?.[i] ?? 0}</span>
              </span>
            ) : (
              <span className={cn("tabular-nums", row.original.everyone && "font-semibold")}>{format(row.original.values[i])}</span>
            ),
          meta: { align: "end" as const, cellClassName: "whitespace-nowrap" },
        })
      ),
      ...(!flows && run.periods.length > 1
        ? [totalColumn.display({
            id: "change",
            header: t("since", { period: axis[0] ?? "" }),
            cell: ({ row }) => {
              const first = row.original.values[0], last = row.original.values.at(-1);
              if (first == null || last == null) return "–";
              const change = Math.round((last - first) * 10) / 10;
              const text = measure === "turnover" ? t("points", { value: words.decimal(Math.abs(change)) }) : words.decimal(Math.abs(change));
              return <span className={cn("tabular-nums", change > 0 ? "text-success" : change < 0 ? "text-destructive" : "")}>{change > 0 ? "+" : change < 0 ? "−" : ""}{text}</span>;
            },
            meta: { align: "end" as const, cellClassName: "whitespace-nowrap" },
          })]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [run, axis, flows, words, t, groupLabel]
  );
  const model = useDataTable({ data: rows, columns, getRowId: (row) => row.key, pageSize: 50 });
  return <DataTable model={model} className="-mx-surface rounded-none bg-transparent" showPagination={rows.length > 50} minWidth={`${Math.max(560, 220 + run.periods.length * 90)}px`} />;
}

/** Which period the list shows: a step either way, or any period from the menu. */
function PeriodPicker({ count, at, onChange, name }: { count: number; at: number; onChange: (i: number) => void; name: (i: number) => string }) {
  const t = useTranslations("reports");
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon" aria-label={t("previousPeriod")} disabled={at === 0} onClick={() => onChange(at - 1)}>
        <ChevronLeft />
      </Button>
      <Select value={String(at)} onValueChange={(i) => onChange(Number(i))}>
        <SelectTrigger variant="control" className="w-auto gap-2" aria-label={t("period")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {Array.from({ length: count }, (_, i) => <SelectItem key={i} value={String(i)}>{name(i)}</SelectItem>)}
        </SelectContent>
      </Select>
      <Button variant="ghost" size="icon" aria-label={t("nextPeriod")} disabled={at === count - 1} onClick={() => onChange(at + 1)}>
        <ChevronRight />
      </Button>
    </div>
  );
}
