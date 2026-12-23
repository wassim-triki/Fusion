"use client";

import Image from "next/image";

import { useMemo, useRef, useState, type DragEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Download, FileSpreadsheet, Pencil, Upload } from "@repo/ds/icons";
import { ApiError, checkImportFiles, CORE_IMPORT_MAX_FILES, createCoreImportApi, createPlatformApiClient, coreAccessPaths, coreAccessQueryKeys, coreImportQueryKeys, type RoleSummaryDto, type RolesOverviewDto } from "@repo/api";
import { useApiQuery, useMyCard, usePhoto, useTenantSummary, type SetupGuide, type SetupStepKey } from "@repo/api/query";
import { AROUND_SPOTS, SETUP_STEP_HREF, setupStepTourHref, canImportCoreEmployees, canManageCoreOrganization, useAuth } from "@repo/auth";
import { BrandStep, BrandStepSkeleton, StageHead } from "./setup-brand-step";
import { Button, PersonAvatar, Skeleton, Spinner, cn } from "@repo/ds";

/**
 * "Set up <company>" (B-780): the steps as one path down a rail, each done one keeping what it made under its name,
 * and the open step on a stage beside it, showing what it will make before it's done: the company's pages in its
 * colour, the chart its people will fill, who gets invited. One main action per step.
 */
export function SetupGuideCard({
  guide,
  toursFinished = {},
  onFinish,
}: {
  guide: SetupGuide;
  /** When each step's tour was finished: a step done in the last hour says so. */
  toursFinished?: Partial<Record<SetupStepKey, string>>;
  /** Every step done: puts the guide away and goes on to the everyday Home. */
  onFinish: () => void;
}) {
  const t = useTranslations("home.setup");
  const tenant = useTenantSummary();
  const company = tenant.data?.name ?? "";
  if (guide.pending) return <SetupGuideSkeleton />;
  const open = guide.open;
  return (
    <section aria-label={t("title", { company })} className="grid overflow-hidden rounded-surface bg-card md:grid-cols-[280px_minmax(0,1fr)]">
      <nav data-tour={AROUND_SPOTS.setup} aria-label={t("title", { company })} className="grid content-start gap-0.5 border-border px-4 py-6 md:border-e">
        <div aria-hidden className="flex gap-1 px-2.5 pb-4">
          {guide.steps.map((step) => (
            <i key={step.key} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-500", step.done ? "bg-success" : "bg-inlay")} />
          ))}
        </div>
        <ol aria-label={t("progress", { done: guide.doneCount, total: guide.steps.length })} className="grid gap-0.5">
          {guide.steps.map((step, index) => (
            <RailStep key={step.key} guide={guide} stepKey={step.key} number={index + 1} done={step.done} open={open === step.key}
              last={index === guide.steps.length - 1} justNow={step.done && recent(toursFinished[step.key])} />
          ))}
        </ol>
      </nav>
      <div key={open ?? "done"} className="grid min-w-0 animate-in content-start gap-6 px-8 pt-7 pb-8 duration-500 fade-in slide-in-from-bottom-2">
        {open === "company" ? (
          <BrandStep heading={t("steps.company.short")} />
        ) : open === "organization" ? (
          <>
            <StageHead title={t("steps.organization.short")} />
            <OrganizationStep />
          </>
        ) : open === "invite" ? (
          <InviteStep guide={guide} />
        ) : open === "roles" ? (
          <RolesStep guide={guide} />
        ) : (
          <SetUpStage company={company} onFinish={onFinish} />
        )}
      </div>
    </section>
  );
}

/** The end of the setup, on the same stage (B-756): the company's mark with its check, and on to Home. */
function SetUpStage({ company, onFinish }: { company: string; onFinish: () => void }) {
  const t = useTranslations("home.setup.finish");
  return (
    <div className="grid min-h-[440px] place-content-center justify-items-center gap-7 text-center">
      <span className="relative animate-in duration-500 ease-emphasized zoom-in-75 fade-in">
        <CompanyMark size="xl" />
        <span className="absolute -end-3 -bottom-3 grid size-11 animate-in place-items-center rounded-full bg-success text-background ring-4 ring-card delay-300 duration-500 ease-emphasized fill-mode-backwards zoom-in-0">
          <Check className="size-6" strokeWidth={2.6} aria-hidden />
        </span>
      </span>
      <h2 className="type-display text-[2.5rem] leading-[1.1] text-foreground">{t("title", { company })}</h2>
      <Button type="button" size="lg" onClick={onFinish}>{t("action")}</Button>
    </div>
  );
}

/** The guide's pending frame in its own shape (B-337): the rail's steps, the stage beside it. */
export function SetupGuideSkeleton() {
  const t = useTranslations("home.setup");
  return (
    <section aria-busy="true" aria-label={t("loading")} className="grid overflow-hidden rounded-surface bg-card md:grid-cols-[280px_minmax(0,1fr)]">
      <div className="grid content-start gap-3 border-border px-6 py-6 md:border-e">
        <Skeleton className="mb-1 h-1.5 w-full rounded-full" />
        {[0, 1, 2, 3].map((step) => (
          <div key={step} className="flex items-center gap-3 py-2"><Skeleton className="size-[30px] rounded-full" /><Skeleton className="h-5 w-32" /></div>
        ))}
      </div>
      <div className="grid content-start gap-6 px-8 pt-7 pb-8">
        <div className="flex items-center gap-4"><Skeleton className="h-9 w-48" /><Skeleton className="ms-auto h-11 w-64 rounded-control" /></div>
        <BrandStepSkeleton />
      </div>
    </section>
  );
}

const JUST_NOW_MS = 60 * 60 * 1000;
const recent = (at: string | undefined) => Boolean(at && Date.now() - Date.parse(at) < JUST_NOW_MS);

/** The company's logo, or its initial on its colour. */
export function CompanyMark({ size }: { size: "lg" | "xl" }) {
  const tenant = useTenantSummary().data;
  const px = size === "xl" ? 112 : 56;
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden bg-primary font-editorial font-medium text-primary-foreground",
        size === "xl" ? "size-28 rounded-surface text-5xl" : "size-14 rounded-control text-[26px]",
      )}
    >
      {tenant?.logoUrl ? (
        <Image src={tenant.logoUrl} alt="" width={px} height={px} unoptimized className="size-full bg-card object-contain" />
      ) : (
        tenant?.name?.trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}

/** What a done step made, under its name. */
function StepResult({ stepKey, guide }: { stepKey: SetupStepKey; guide: SetupGuide }) {
  const t = useTranslations("home.setup");
  const tenant = useTenantSummary().data;
  const locale = useLocale();
  if (stepKey === "company") {
    const language = tenant?.language ? new Intl.DisplayNames([tenant.language], { type: "language" }).of(tenant.language) : null;
    return (
      <span className="flex items-center gap-1.5">
        <span aria-hidden className="size-2.5 rounded-full bg-primary" />
        {language ? <span lang={tenant?.language}>{capitalize(language, locale)}</span> : null}
      </span>
    );
  }
  if (stepKey === "organization") return <>{t("company.people", { count: guide.people })}</>;
  if (stepKey === "invite") return <>{t("rail.invited", { count: guide.invited ?? 0 })}</>;
  return <>{t("rail.roles", { count: guide.roles ?? 0 })}</>;
}

const capitalize = (text: string, locale: string) => text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);

/**
 * One step on the rail: a numbered circle on a line to the next, green once done; done steps open where they're kept,
 * the open one is the company's colour.
 */
function RailStep({ guide, stepKey, number, done, open, last, justNow }: {
  guide: SetupGuide; stepKey: SetupStepKey; number: number; done: boolean; open: boolean; last: boolean; justNow: boolean;
}) {
  const t = useTranslations("home.setup");
  const label = t(`steps.${stepKey}.short`);
  const row = "relative grid grid-cols-[30px_minmax(0,1fr)] items-center gap-3 rounded-control px-2.5 py-3";
  const line = last ? null : (
    <span aria-hidden className={cn("absolute start-[24px] top-[46px] -bottom-3 w-0.5 rounded-full", done ? "bg-success" : "bg-border")} />
  );
  if (done)
    return (
      <li className="relative">
        <a href={SETUP_STEP_HREF[stepKey]} className={cn(row, "hover:bg-inlay")}>
          {line}
          <span className={cn("relative z-[1] grid size-[30px] place-items-center rounded-full bg-success text-background", justNow && "animate-in zoom-in-50 duration-500")}>
            <Check className="size-4" strokeWidth={2.6} aria-label={t("done")} />
          </span>
          <span className="grid min-w-0 gap-0.5">
            <b className="font-editorial text-base leading-tight font-medium text-foreground">{label}</b>
            <span className="text-[13px] font-medium text-success">
              {justNow ? t("justNow") : <StepResult stepKey={stepKey} guide={guide} />}
            </span>
          </span>
        </a>
      </li>
    );
  return (
    <li aria-current={open ? "step" : undefined} className={cn(row, open && "bg-primary-tint")}>
      {line}
      <span
        className={cn(
          "relative z-[1] grid size-[30px] place-items-center rounded-full text-[13px] font-semibold",
          open ? "bg-primary text-primary-foreground shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_28%,transparent)]" : "bg-card text-muted-foreground shadow-[inset_0_0_0_1.5px_var(--input)]",
        )}
      >
        {number}
      </span>
      <b className={cn("font-editorial text-[17px] leading-tight text-foreground", open ? "font-semibold" : "font-medium")}>{label}</b>
    </li>
  );
}

/** Invite, once the people are in: how many are ready, their faces, and the email they'll get. */
function InviteStep({ guide }: { guide: SetupGuide }) {
  const t = useTranslations("home.setup");
  const { user } = useAuth();
  const ready = Math.max(guide.people - (user?.employeeId ? 1 : 0), 0);
  return (
    <>
      <StageHead title={t("steps.invite.short")}>
        <Button asChild>
          <a href={setupStepTourHref("invite")}>{t("invite.action", { count: ready })}</a>
        </Button>
      </StageHead>
      <div className="grid content-start gap-5">
        <p className="flex flex-wrap items-baseline gap-3">
          <span className="font-editorial text-6xl leading-none font-medium text-primary-ink">{ready}</span>
          <span className="font-editorial text-xl font-medium">{t("invite.ready", { count: ready })}</span>
        </p>
        {guide.faces.length ? (
          <span className="flex flex-wrap gap-1.5">
            {guide.faces.map((face) => <Face key={face.key} name={face.name} photoUrl={face.photoUrl} />)}
            {ready > guide.faces.length ? (
              <span className="grid h-8 place-items-center rounded-full bg-inlay px-3 text-xs font-semibold text-muted-foreground">+{ready - guide.faces.length}</span>
            ) : null}
          </span>
        ) : null}
      </div>
    </>
  );
}

/** The company's roles as they stand: who holds each today, HR the one nobody holds yet. Administrators first. */
function RolesStep({ guide }: { guide: SetupGuide }) {
  const t = useTranslations("home.setup");
  const { user } = useAuth();
  const client = useMemo(() => createPlatformApiClient(), []);
  const overview = useApiQuery(coreAccessQueryKeys.roles(), (signal) => client.get<RolesOverviewDto>(coreAccessPaths.roles(), { signal }));
  const rank = (role: RoleSummaryDto) => (role.isAdministrators ? 0 : role.holderKind === "chosen" ? 1 : role.holderKind === "team" ? 2 : role.holderKind === "everyone" ? 3 : 4);
  const roles = [...(overview.data?.roles ?? [])].filter((role) => role.isAdministrators || !role.isLocked).sort((a, b) => rank(a) - rank(b));
  const who = (role: RoleSummaryDto) =>
    role.holderKind === "everyone" ? t("roles.everyone", { count: guide.people })
      : role.holderKind === "team" ? t("roles.team")
      : role.holderCount === 0 ? t("roles.nobody")
      : role.holderCount === 1 && role.faces[0] && role.faces[0].userId === user?.userId ? t("roles.you", { name: role.faces[0].name })
      : t("roles.people", { count: role.holderCount });
  return (
    <>
      <StageHead title={t("steps.roles.title")}>
        <Button asChild>
          <a href={setupStepTourHref("roles")}>{t("steps.roles.action")}</a>
        </Button>
      </StageHead>
      {overview.data ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {roles.map((role) => {
            const empty = role.holderKind === "chosen" && role.holderCount === 0;
            return (
              <li key={role.id} className={cn("grid content-start gap-3 rounded-control p-5", empty ? "border-2 border-dashed border-border" : "border-2 border-transparent bg-inlay")}>
                <b className="font-editorial text-xl leading-tight font-medium">{role.name}</b>
                <span className="flex min-h-8 items-center gap-2.5 type-body text-foreground">
                  {role.holderKind === "chosen" && role.faces.length ? (
                    <span className="flex -space-x-1.5 rtl:space-x-reverse">
                      {role.faces.slice(0, 3).map((face) => <PersonAvatar key={face.userId} name={face.name} photo={null} size="sm" />)}
                    </span>
                  ) : null}
                  {who(role)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[104px] rounded-control" />)}</div>
      )}
    </>
  );
}

function Face({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  const photo = usePhoto(photoUrl);
  return <PersonAvatar name={name} photo={photo} size="sm" />;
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
