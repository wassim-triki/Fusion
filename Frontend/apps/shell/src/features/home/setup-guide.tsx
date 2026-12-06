"use client";

import Image from "next/image";

import { useMemo, useRef, useState, type DragEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronRight, Download, FileSpreadsheet, Pencil, Upload } from "@repo/ds/icons";
import { formatWorkWeek, ApiError, checkImportFiles, CORE_IMPORT_MAX_FILES, createCoreImportApi, createPlatformApiClient, coreImportQueryKeys } from "@repo/api";
import { useCompanyWorkWeek, useApiQuery, useMyCard, usePhoto, useTenantSummary, type SetupGuide, type SetupStepKey } from "@repo/api/query";
import { SETUP_STEP_HREF, setupStepTourHref, canImportCoreEmployees, canManageCoreOrganization, useAuth, PageFailure } from "@repo/auth";
import { Button, PersonAvatar, Skeleton, Spinner, cn } from "@repo/ds";

/**
 * "Set up <company>" (B-598): the company as the guide's head (its mark, defaults and people), the steps as one strip
 * of chips, then the open step at full size, holding the one thing to do now. No numbered list, no side column.
 */
export function SetupGuideCard({
  guide,
  toursFinished = {},
}: {
  guide: SetupGuide;
  /** When each step's tour was finished: a step done in the last hour says so. */
  toursFinished?: Partial<Record<SetupStepKey, string>>;
}) {
  const t = useTranslations("home.setup");
  const company = useTenantSummary().data?.name ?? "";
  if (guide.pending) return <SetupGuideSkeleton />;
  return (
    <section aria-label={t("title", { company })} className="grid gap-5 rounded-surface bg-card px-7 pt-6 pb-7">
      <CompanyCard guide={guide} />
      <ol aria-label={t("progress", { done: guide.doneCount, total: guide.steps.length })} className="flex flex-wrap gap-2 border-t border-border pt-5">
        {guide.steps.map((step) => (
          <StepChip key={step.key} stepKey={step.key} done={step.done} open={guide.open === step.key} justNow={step.done && recent(toursFinished[step.key])} />
        ))}
      </ol>
      {guide.open === "organization" ? <OrganizationStep /> : guide.open ? <OpenStep stepKey={guide.open} people={guide.people} /> : null}
    </section>
  );
}

/** The guide's pending frame in its own shape (B-337, B-598): the company head, the strip, the drop with its chart. */
export function SetupGuideSkeleton() {
  const t = useTranslations("home.setup");
  return (
    <section aria-busy="true" aria-label={t("loading")} className="grid gap-5 rounded-surface bg-card px-7 pt-6 pb-7">
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 shrink-0 rounded-control" />
        <div className="grid flex-1 gap-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-64" /></div>
        <Skeleton className="h-11 w-32 rounded-control" />
      </div>
      <div className="flex flex-wrap gap-2 border-t border-border pt-5">
        {["w-32", "w-24", "w-20", "w-32", "w-32"].map((width, chip) => <Skeleton key={chip} className={cn("h-8 rounded-full", width)} />)}
      </div>
      {/* The open step's drop in its own shape: the leader card, three below, the heading and the button. */}
      <div className="grid justify-items-center gap-5 rounded-surface border-[1.5px] border-dashed border-input px-8 pt-11 pb-6">
        <Skeleton className="h-[134px] w-[208px] rounded-control" />
        <div className="flex gap-4 pt-9">
          {[0, 1, 2].map((card) => <Skeleton key={card} className="h-[96px] w-[176px] rounded-control" />)}
        </div>
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-9 w-52 rounded-control" />
        <Skeleton className="h-5 w-24" />
        <div className="flex gap-2"><Skeleton className="h-8 w-24 rounded-control" /><Skeleton className="h-8 w-32 rounded-control" /></div>
      </div>
    </section>
  );
}

const JUST_NOW_MS = 60 * 60 * 1000;
const recent = (at: string | undefined) => Boolean(at && Date.now() - Date.parse(at) < JUST_NOW_MS);

/** One step in the strip: done ones open where they're kept, the open one is the company's colour, the rest wait. */
function StepChip({ stepKey, done, open, justNow }: { stepKey: SetupStepKey; done: boolean; open: boolean; justNow: boolean }) {
  const t = useTranslations("home.setup");
  const label = t(`steps.${stepKey}.short`);
  const chip = "inline-flex h-8 items-center gap-1.5 rounded-full px-3 type-meta";
  if (done)
    return (
      <li>
        <a href={SETUP_STEP_HREF[stepKey]} className={cn(chip, "bg-inlay text-foreground hover:bg-inlay/70")}>
          <span className="grid size-4 place-items-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-3" strokeWidth={2.6} aria-label={t("done")} />
          </span>
          {label}
          {justNow ? <span className="font-medium text-success">· {t("justNow")}</span> : null}
        </a>
      </li>
    );
  return (
    <li aria-current={open ? "step" : undefined} className={cn(chip, open ? "bg-primary-tint font-semibold text-primary-ink" : "bg-inlay text-muted-foreground")}>
      {open ? null : <span className="size-4 rounded-full border-[1.5px] border-input" aria-hidden />}
      {label}
    </li>
  );
}

/** Any open step after the import: what it is, and the one action that starts its tour. */
function OpenStep({ stepKey, people }: { stepKey: SetupStepKey; people: number }) {
  const t = useTranslations("home.setup");
  const title = stepKey === "invite" && people > 1 ? t("steps.invite.ready", { count: people }) : t(`steps.${stepKey}.title`);
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-surface bg-inlay px-7 py-6">
      <div className="grid min-w-0 flex-1 gap-1">
        <h2 className="font-editorial text-2xl font-medium text-foreground">{title}</h2>
        <p className="type-meta text-muted-foreground">{t(`steps.${stepKey}.meta`)}</p>
      </div>
      <Button asChild>
        <a href={setupStepTourHref(stepKey)}>{t(`steps.${stepKey}.action`)}</a>
      </Button>
    </div>
  );
}

/**
 * The open step on day one: the import's drop (B-186) and the chart it will build, starting from the viewer. Dropped
 * files start the import and open it in Core HR; an import already under way is picked up where it was.
 */
function OrganizationStep() {
  const t = useTranslations("home.setup.drop");
  const { user } = useAuth();
  const allowed = canManageCoreOrganization(user) && canImportCoreEmployees(user);
  const api = useMemo(() => createCoreImportApi(createPlatformApiClient()), []);
  const active = useApiQuery(coreImportQueryKeys.active(), (signal) => api.active(signal), { enabled: allowed });
  const company = useTenantSummary().data?.name;
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState<string[] | null>(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const activeId = active.data?.id ?? null;

  async function start(files: File[]) {
    if (files.length === 0) return;
    const bad = checkImportFiles(files);
    if (bad) return setProblem(bad.problem === "many" ? t("tooMany", { max: CORE_IMPORT_MAX_FILES }) : t("tooBig", { name: bad.name ?? "" }));
    setProblem(null);
    setReading(files.map((file) => file.name));
    try {
      const started = await api.start(files, company);
      window.location.assign(`/core/import/${started.id}`);
    } catch (caught) {
      setReading(null);
      setProblem(caught instanceof ApiError && caught.message ? caught.message : t("failed"));
    }
  }

  /** The one template (B-348), offered quietly: any layout works, this one needs no matching. */
  async function template() {
    try {
      const blob = await api.template();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "Fusion-import-template.xlsx";
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      setProblem(t("templateFailed"));
    }
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setOver(false);
    if (allowed && !activeId && reading === null) void start([...event.dataTransfer.files]);
  };

  const busy = reading !== null;
  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          "grid gap-5 rounded-surface border-[1.5px] border-dashed border-input bg-inlay px-8 pt-3 pb-6 transition-colors",
          over && "border-primary bg-primary-tint",
        )}
      >
        <GhostChart />
        <div className="grid justify-items-center gap-3.5 text-center">
          {busy ? (
            <div role="status" className="grid justify-items-center gap-2">
              <span className="flex items-center gap-2.5 font-editorial text-2xl font-medium">
                <Spinner className="size-5 text-primary-ink" aria-hidden />
                {t("reading", { count: reading.length })}
              </span>
              <ul className="grid gap-1">
                {reading.map((name) => (
                  <li key={name} className="flex min-w-0 items-center justify-center gap-2 type-meta text-muted-foreground">
                    <FileSpreadsheet className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{name}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : activeId ? (
            <>
              <h2 className="font-editorial text-2xl font-medium">{t("underWay")}</h2>
              <Button asChild>
                <a href={`/core/import/${activeId}`}>{t("continue")}</a>
              </Button>
            </>
          ) : (
            <>
              <h2 className="font-editorial text-2xl font-medium">{t("bring")}</h2>
              <Button type="button" disabled={!allowed} onClick={() => input.current?.click()}>
                <Upload aria-hidden className="size-4" />
                {t("choose")}
              </Button>
              <span className="flex gap-1.5" aria-label={t("types")}>
                {["XLSX", "CSV"].map((type) => (
                  <span key={type} aria-hidden className="rounded-detail border border-border px-1.5 py-0.5 text-[10.5px] font-semibold tracking-[0.06em] text-muted-foreground">
                    {type}
                  </span>
                ))}
              </span>
              <div className="mt-1.5 flex flex-wrap justify-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => void template()}>
                  <Download aria-hidden className="size-4" />
                  {t("template")}
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a href="/core/organization">
                    <Pencil aria-hidden className="size-4" />
                    {t("byHand")}
                  </a>
                </Button>
              </div>
            </>
          )}
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept=".xlsx,.xls,.csv"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = "";
              void start(files);
            }}
          />
        </div>
      </div>
      {problem ? (
        <p role="alert" className="mt-2 text-center type-meta text-destructive">
          {problem}
        </p>
      ) : null}
    </div>
  );
}

/** The ghost chart's leaders: three, 220 wide, 24 apart; the edges are drawn to their tops. */
const GHOSTS = [0, 1, 2];
const GHOST_W = 176;
const GHOST_GAP = 16;
const CHART_W = GHOSTS.length * GHOST_W + (GHOSTS.length - 1) * GHOST_GAP;

/**
 * The chart the import will build, in the People org chart's card language (B-094): the viewer as a leader card, the
 * avatar breaking its top edge and ringed in the company's colour, curved edges down to leaders still to come.
 */
function GhostChart() {
  const t = useTranslations("home.setup.drop");
  const { user } = useAuth();
  const card = useMyCard();
  const photo = usePhoto(card.data?.photoUrl);
  const company = useTenantSummary().data?.name ?? "";
  const name = card.data?.displayName ?? user?.fullName ?? company;
  const title = card.data?.jobTitle;
  const mid = CHART_W / 2;
  return (
    <div aria-hidden className="grid justify-items-center">
      <div className="grid justify-items-center pt-8" style={{ width: CHART_W, maxWidth: "100%" }}>
        <div className="relative flex w-[208px] flex-col items-center rounded-control border border-primary/60 bg-card px-3 pt-9 text-center shadow-sm">
          <span className="absolute -top-8 left-1/2 -translate-x-1/2 rounded-full shadow-[0_0_0_3px_var(--card),0_0_0_5px_var(--primary)]">
            <PersonAvatar name={name} photo={photo} size="lg" />
          </span>
          <span className="absolute -top-2.5 end-3.5 rounded-full bg-primary px-2 py-px text-[11px] font-semibold text-primary-foreground">{t("you")}</span>
          <p className="max-w-full truncate font-editorial text-lg leading-tight font-semibold">{name}</p>
          {title ? <p className="mt-0.5 max-w-full truncate text-[13px] text-muted-foreground">{title}</p> : null}
          <div className="-mx-1 mt-2.5 mb-1.5 flex h-9 items-center gap-2 self-stretch rounded-control-sm bg-inlay px-2.5">
            <span className="flex">
              {[0, 1, 2, 3].map((face) => (
                <span key={face} className="-ms-1.5 size-5 rounded-full bg-border shadow-[0_0_0_2px_var(--inlay)] first:ms-0" />
              ))}
            </span>
            <i className="block h-1.5 flex-1 animate-pulse rounded-full bg-border" />
          </div>
        </div>
        <svg width={CHART_W} height={36} viewBox={`0 0 ${CHART_W} 36`} className="block max-w-full" fill="none">
          {GHOSTS.map((slot) => {
            const x = slot * (GHOST_W + GHOST_GAP) + GHOST_W / 2;
            return <path key={slot} d={`M${mid} 0 V12 Q${mid} 22 ${mid + Math.sign(x - mid) * 10} 22 H${x - Math.sign(x - mid) * 10} Q${x} 22 ${x} 32 V36`} className="stroke-muted-foreground/40" strokeWidth={1.6} />;
          })}
        </svg>
        <div className="flex pt-5" style={{ gap: GHOST_GAP }}>
          {GHOSTS.map((slot) => (
            <div key={slot} className="relative flex flex-col items-center rounded-control border border-border bg-card px-3 pt-7 shadow-sm" style={{ width: GHOST_W }}>
              <span className="absolute -top-5 left-1/2 size-10 -translate-x-1/2 animate-pulse rounded-full bg-border shadow-[0_0_0_3px_var(--card)]" style={{ animationDelay: `${slot * 200}ms` }} />
              <i className="block h-2 w-3/5 animate-pulse rounded-full bg-border" style={{ animationDelay: `${slot * 200}ms` }} />
              <i className="mt-1.5 block h-1.5 w-2/5 animate-pulse rounded-full bg-border" style={{ animationDelay: `${slot * 200}ms` }} />
              <div className="-mx-1 mt-2.5 mb-1.5 flex h-8 items-center self-stretch rounded-control-sm bg-inlay px-2.5">
                {[0, 1, 2].map((face) => (
                  <span key={face} className="-ms-1.5 size-4 rounded-full bg-border shadow-[0_0_0_2px_var(--inlay)] first:ms-0" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The company at the head of the guide (B-247, B-346): its mark, its name, one line of defaults (language · time zone ·
 * work week), and its people as faces with the count. Its look is edited from the first step.
 */
export function CompanyCard({ guide }: { guide: Pick<SetupGuide, "people" | "faces"> }) {
  const t = useTranslations("home.setup.company");
  const week = useCompanyWorkWeek();
  const locale = useLocale();
  const tenant = useTenantSummary();
  const { user } = useAuth();
  const data = tenant.data;
  const language = data?.language ? new Intl.DisplayNames([locale], { type: "language" }).of(data.language) : null;
  const zone = data?.timeZone?.split("/").pop()?.replace(/_/g, " ") ?? null;
  const days = week.data ? formatWorkWeek(week.data.workingDays, locale) : null;
  const others = guide.people > (user?.employeeId ? 1 : 0);
  return (
    <div aria-label={t("label")} role="group" className="flex flex-wrap items-center gap-4">
      <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-control bg-primary font-editorial text-[26px] font-medium text-primary-foreground">
        {data?.logoUrl ? <Image src={data.logoUrl} alt="" width={56} height={56} unoptimized className="size-full bg-card object-contain" /> : data?.name?.trim().charAt(0).toUpperCase()}
      </span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        {data ? <p className="break-words font-editorial text-[22px] leading-tight font-semibold">{data.name}</p> : <Skeleton className="h-6 w-40" />}
        {week.isLoading || tenant.isLoading ? (
          <Skeleton aria-label={t("loadingWorkWeek")} className="h-4 w-48" />
        ) : (
          <p className="type-meta text-muted-foreground">{[language, zone, days].filter(Boolean).join(" · ")}</p>
        )}
        {week.error ? (
          <PageFailure error={week.error} size="row" title={t("workWeekFailed")} onRetry={() => week.refetch()} />
        ) : null}
      </div>
      <PeopleRow guide={guide} link={others} />
    </div>
  );
}

/** Newest faces and the count; the whole row opens People once there is someone besides the viewer. */
function PeopleRow({ guide, link }: { guide: Pick<SetupGuide, "people" | "faces">; link: boolean }) {
  const t = useTranslations("home.setup.company");
  const body = (
    <>
      {guide.faces.length ? (
        <span className="flex shrink-0 -space-x-2 rtl:space-x-reverse">
          {guide.faces.map((face) => <Face key={face.key} name={face.name} photoUrl={face.photoUrl} />)}
        </span>
      ) : null}
      <span className="min-w-0 flex-1 truncate type-label">{t("people", { count: guide.people })}</span>
      {link ? <ChevronRight className="size-4 shrink-0 text-muted-foreground rtl:rotate-180" aria-hidden /> : null}
    </>
  );
  const row = "flex items-center gap-2.5 rounded-control bg-inlay px-3.5 py-3";
  return link ? (
    <a href="/core/people" className={cn(row, "hover:bg-inlay/80")}>
      {body}
      <span className="sr-only">{t("openPeople")}</span>
    </a>
  ) : (
    <div className={row}>{body}</div>
  );
}

function Face({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const photo = usePhoto(photoUrl);
  return (
    <span className="rounded-full ring-2 ring-inlay">
      <PersonAvatar name={name} photo={photo} size="sm" />
    </span>
  );
}
