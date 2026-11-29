"use client";

import Image from "next/image";

import { useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronRight, Download, FileSpreadsheet, Palette, Upload } from "@repo/ds/icons";
import { formatWorkWeek, ApiError, checkImportFiles, CORE_IMPORT_MAX_FILES, createCoreImportApi, createPlatformApiClient, coreImportQueryKeys } from "@repo/api";
import { useCompanyWorkWeek, useApiQuery, useMyCard, usePhoto, useTenantSummary, type SetupGuide, type SetupStepKey } from "@repo/api/query";
import { SETUP_STEP_HREF, setupStepTourHref, canImportCoreEmployees, canManageCoreOrganization, useAuth, PageFailure } from "@repo/auth";
import { Button, PersonAvatar, Skeleton, Spinner, cn } from "@repo/ds";
import { ProgressSegments } from "@repo/ds/shell";

/**
 * "Set up <company>": the company as the guide's head (its mark, defaults and people), then the steps as a vertical list,
 * the open one holding what it needs. No stepper, no side column (B-346).
 */
export function SetupGuideCard({
  guide,
  toursFinished = {},
  onHide,
}: {
  guide: SetupGuide;
  /** When each step's tour was finished: a step done in the last hour says so. */
  toursFinished?: Partial<Record<SetupStepKey, string>>;
  onHide: () => void;
}) {
  const t = useTranslations("home.setup");
  const company = useTenantSummary().data?.name ?? "";
  if (guide.pending) return <SetupGuideSkeleton />;
  return (
    <section aria-labelledby="setup-title" className="grid gap-5 rounded-surface bg-card px-7 pt-6 pb-4">
      <CompanyCard guide={guide} />
      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
        <h2 id="setup-title" className="type-section-title text-foreground">{t("title", { company })}</h2>
        <ProgressSegments done={guide.doneCount} total={guide.steps.length} label={t("progress", { done: guide.doneCount, total: guide.steps.length })} />
      </div>
      <ol className="grid">
        {guide.steps.map((step, index) => (
          <Step key={step.key} index={index} stepKey={step.key} done={step.done} open={guide.open === step.key} justNow={step.done && recent(toursFinished[step.key])} />
        ))}
      </ol>
      <div className="flex justify-end border-t border-border pt-3">
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={onHide}>
          {t("hide")}
        </Button>
      </div>
    </section>
  );
}

/** The guide's pending frame in its own shape (B-337): the company head, the title, five steps. */
export function SetupGuideSkeleton() {
  const t = useTranslations("home.setup");
  return (
    <section aria-busy="true" aria-label={t("loading")} className="grid gap-5 rounded-surface bg-card px-7 pt-6 pb-4">
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 shrink-0 rounded-control" />
        <div className="grid flex-1 gap-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-64" /></div>
        <Skeleton className="h-11 w-44 rounded-control" />
      </div>
      <div className="border-t border-border pt-5"><Skeleton className="h-7 w-56" /></div>
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="flex items-center gap-4"><Skeleton className="size-7 shrink-0 rounded-full" /><Skeleton className="h-5 flex-1" /></div>
      ))}
    </section>
  );
}

const JUST_NOW_MS = 60 * 60 * 1000;
const recent = (at: string | undefined) => Boolean(at && Date.now() - Date.parse(at) < JUST_NOW_MS);

function Step({ index, stepKey, done, open, justNow }: { index: number; stepKey: SetupStepKey; done: boolean; open: boolean; justNow: boolean }) {
  const t = useTranslations("home.setup");
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-4 border-t border-border py-4 first:border-t-0 first:pt-1">
      <span
        className={cn(
          "grid size-7 place-items-center rounded-full border-[1.5px] text-xs font-semibold",
          done && "border-primary bg-primary text-primary-foreground",
          open && "border-2 border-primary text-primary-ink",
          !done && !open && "border-border text-muted-foreground",
        )}
      >
        {done ? <Check className="size-4" strokeWidth={2.4} aria-label={t("done")} /> : index + 1}
      </span>
      <div className="min-w-0">
        <p className={cn("type-panel-title leading-7", !done && !open && "text-muted-foreground")}>{t(`steps.${stepKey}.title`)}</p>
        <p className="type-meta text-muted-foreground">{t(`steps.${stepKey}.meta`)}</p>
        {open && stepKey === "organization" ? <OrganizationStep /> : null}
      </div>
      {done ? (
        <span className="flex items-center gap-3">
          {justNow ? <span className="type-meta font-medium text-success">{t("justNow")}</span> : null}
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <a href={SETUP_STEP_HREF[stepKey]}>{stepKey === "company" ? <><Palette aria-hidden className="size-4" />{t("edit")}</> : t("open")}</a>
          </Button>
        </span>
      ) : open && stepKey !== "organization" ? (
        <Button asChild size="sm">
          <a href={setupStepTourHref(stepKey)}>{t(`steps.${stepKey}.action`)}</a>
        </Button>
      ) : (
        <span />
      )}
    </li>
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

  return (
    <div className="mt-3.5">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={cn(
          "grid gap-4 rounded-surface border-[1.5px] border-dashed border-input px-[18px] pt-4 pb-6 transition-colors",
          over && "border-primary bg-primary-tint",
        )}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-h-9 min-w-0 flex-1 items-center gap-2.5">
            {reading !== null ? (
              <div role="status" className="grid min-w-0 gap-1.5">
                <span className="flex items-center gap-2.5 type-label">
                  <Spinner className="size-5 text-primary-ink" aria-hidden />
                  {t("reading", { count: reading.length })}
                </span>
                <ul className="grid gap-1 ps-[30px]">
                  {reading.map((name) => (
                    <li key={name} className="flex min-w-0 items-center gap-2 type-meta text-muted-foreground">
                      <FileSpreadsheet className="size-4 shrink-0" aria-hidden />
                      <span className="truncate">{name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <>
                <Upload className="size-5 text-muted-foreground" aria-hidden />
                <div>
                  <p className="type-label">{activeId ? t("underWay") : t("title")}</p>
                  <p className="flex flex-wrap items-center gap-x-2 type-meta text-muted-foreground">
                    {activeId ? t("underWayMeta") : t("meta")}
                    {!activeId ? (
                      <button type="button" onClick={() => void template()} className="inline-flex items-center gap-1 font-medium text-foreground underline decoration-border underline-offset-[3px] hover:decoration-foreground">
                        <Download className="size-3.5" aria-hidden />
                        {t("template")}
                      </button>
                    ) : null}
                  </p>
                </div>
              </>
            )}
          </div>
          {activeId ? (
            <Button asChild>
              <a href={`/core/import/${activeId}`}>{t("continue")}</a>
            </Button>
          ) : (
            <Button type="button" disabled={!allowed || reading !== null} onClick={() => input.current?.click()}>
              {t("choose")}
            </Button>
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
        <GhostChart />
      </div>
      {problem ? (
        <p role="alert" className="mt-2 type-meta text-destructive">
          {problem}
        </p>
      ) : null}
      <p className="mt-3 flex flex-wrap items-center gap-1.5 type-meta text-muted-foreground">
        {t.rich("byHand", {
          units: (chunks: ReactNode) => (
            <a href="/core/organization" className="font-medium text-foreground underline decoration-border underline-offset-[3px]">
              {chunks}
            </a>
          ),
          people: (chunks: ReactNode) => (
            <a href="/core/people/add" className="font-medium text-foreground underline decoration-border underline-offset-[3px]">
              {chunks}
            </a>
          ),
        })}
      </p>
    </div>
  );
}

/** The chart the import will build, in the org chart's card language: the viewer at the top, room under them. */
function GhostChart() {
  const t = useTranslations("home.setup.drop");
  const { user } = useAuth();
  const card = useMyCard();
  const photo = usePhoto(card.data?.photoUrl);
  const company = useTenantSummary().data?.name ?? "";
  const name = card.data?.displayName ?? user?.fullName ?? company;
  return (
    <div className="grid justify-items-center" aria-hidden>
      <div className="w-[196px] rounded-control border border-primary-ring bg-card">
        <div className="flex min-w-0 items-center gap-2.5 px-3 py-[11px]">
          <PersonAvatar name={name} photo={photo} size="md" />
          <div className="min-w-0">
            <p className="truncate type-label">{name}</p>
            <p className="truncate type-meta text-muted-foreground">{t("you")}</p>
          </div>
        </div>
      </div>
      <div className="h-6 w-[1.5px] bg-input" />
      <div className="relative flex gap-3 pt-6 before:absolute before:inset-x-[98px] before:top-0 before:h-[1.5px] before:bg-input">
        {[0, 1, 2].map((slot) => (
          <div
            key={slot}
            className="relative w-[196px] rounded-control border-[1.5px] border-dashed border-input before:absolute before:-top-6 before:start-[calc(50%-0.75px)] before:h-6 before:w-[1.5px] before:bg-input"
          >
            <div className="flex items-center gap-2.5 px-3 py-[11px]">
              <span className="size-9 shrink-0 rounded-full border-[1.5px] border-dashed border-input" />
              <span className="grid flex-1 gap-[7px]">
                <i className="block h-[7px] rounded-full bg-inlay" />
                <i className="block h-[7px] w-3/5 rounded-full bg-inlay" />
              </span>
            </div>
          </div>
        ))}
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
