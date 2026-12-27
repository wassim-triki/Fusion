"use client";

import { useTranslations } from "next-intl";
import { useTenantSummary, type SetupStepKey } from "@repo/api/query";
import { ArrowRight, Check, ListChecks } from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ds/components/ui/popover";
import { cn } from "@repo/ds/lib/utils";
import { SETUP_STEP_HREF, setupStepTourHref, useCompanySetup } from "../company-setup";

/**
 * The sidebar's foot (D-93, D-117): while an administrator's company isn't set up, how far it is and the next step, on
 * every page, opening the checklist with the next step's action. A way back to the setup from wherever a step led.
 * Once every step is done it is the way home, where the setup ends (B-756); nothing once it's hidden.
 */
export function SetupFoot({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("auth.setup");
  const company = useTenantSummary().data?.name ?? "";
  const { show, finished, guide, hide } = useCompanySetup();
  if (!(show || finished) || guide.pending) return null;
  const total = guide.steps.length;
  const next = guide.open;
  const title = t("title", { company });
  // On Home itself the finished setup is already in front of them.
  if (finished) return window.location.pathname === "/" ? null : <SetUpFoot company={company} collapsed={collapsed} />;

  return (
    <Popover>
      <PopoverTrigger asChild>
        {collapsed ? (
          <button
            type="button"
            aria-label={`${title}, ${t("count", { done: guide.doneCount, total })}`}
            className="relative mx-auto grid size-10 place-items-center rounded-control text-primary-ink outline-none hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ListChecks className="size-[18px]" aria-hidden />
            <span className="absolute -end-0.5 -top-0.5 rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
              {guide.doneCount}/{total}
            </span>
          </button>
        ) : (
          <button
            type="button"
            className="grid w-full gap-2 rounded-control bg-card p-3 text-start ring-1 ring-border outline-none hover:ring-primary/45 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex min-w-0 items-center gap-2">
              <ListChecks className="size-4 shrink-0 text-primary-ink" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-foreground">{title}</span>
              <span className="shrink-0 type-meta text-muted-foreground tabular-nums">{t("count", { done: guide.doneCount, total })}</span>
            </span>
            <span className="block h-1.5 overflow-hidden rounded-full bg-inlay" aria-hidden>
              <span className="block h-full rounded-full bg-primary" style={{ width: `${(guide.doneCount / total) * 100}%` }} />
            </span>
            <span className="truncate type-meta font-semibold text-primary-ink">{next ? t("next", { step: t(`steps.${next}`) }) : null}</span>
          </button>
        )}
      </PopoverTrigger>
      <PopoverContent side="right" align="end" sideOffset={10} className="w-80 gap-1 p-2" aria-label={title}>
        <div className="grid gap-0.5 px-2.5 pt-1.5 pb-2">
          <p className="type-label text-foreground">{title}</p>
          <p className="type-meta text-muted-foreground">{t("summary", { done: guide.doneCount, total })}</p>
        </div>
        <ol className="grid">
          {guide.steps.map((step) => (
            <Step key={step.key} stepKey={step.key} done={step.done} next={step.key === next} />
          ))}
        </ol>
        <div className="flex justify-end border-t border-border px-1 pt-1.5">
          <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={hide}>
            {t("hide")}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** Every step done: one click back to Home, where the setup ends. */
function SetUpFoot({ company, collapsed }: { company: string; collapsed: boolean }) {
  const t = useTranslations("auth.setup");
  const ready = t("ready", { company });
  const check = (
    <span className="grid size-6 shrink-0 animate-in place-items-center rounded-full bg-success text-background duration-500 zoom-in-50">
      <Check className="size-3.5" strokeWidth={2.6} aria-hidden />
    </span>
  );
  if (collapsed)
    return (
      <a
        href="/"
        aria-label={`${ready}, ${t("home")}`}
        className="mx-auto grid size-10 place-items-center rounded-control outline-none hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {check}
      </a>
    );
  return (
    <a
      href="/"
      className="group grid w-full animate-in gap-3 rounded-control bg-card p-3 ring-1 ring-border outline-none duration-500 fade-in slide-in-from-bottom-2 focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        {check}
        <span className="min-w-0 flex-1 text-[13.5px] leading-snug font-semibold text-foreground">{ready}</span>
      </span>
      <span className="flex h-8 items-center justify-center gap-1.5 rounded-control-sm bg-primary text-[13px] font-semibold text-primary-foreground group-hover:bg-primary/90">
        {t("home")}
        <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
      </span>
    </a>
  );
}

function Step({ stepKey, done, next }: { stepKey: SetupStepKey; done: boolean; next: boolean }) {
  const t = useTranslations("auth.setup");
  // The invite is made on the setup itself, on Home; once done, its page is where more are sent.
  const onHome = stepKey === "invite" && !done;
  return (
    <li className={cn("rounded-control", next && "bg-inlay/60")}>
      <a href={onHome ? "/" : SETUP_STEP_HREF[stepKey]} className="flex items-center gap-2.5 rounded-control px-2.5 py-2 hover:bg-inlay/60">
        <span
          className={cn(
            "grid size-5 shrink-0 place-items-center rounded-full border-[1.5px]",
            done ? "border-primary bg-primary text-primary-foreground" : next ? "border-primary" : "border-border",
          )}
        >
          {done ? <Check className="size-3" strokeWidth={2.6} aria-label={t("done")} /> : null}
        </span>
        <span className={cn("min-w-0 flex-1 truncate text-[13.5px]", done ? "text-muted-foreground" : "text-foreground", next && "font-semibold")}>
          {t(`steps.${stepKey}`)}
        </span>
      </a>
      {next ? (
        <div className="ps-[38px] pe-2.5 pb-2.5">
          <Button asChild size="sm">
            <a href={onHome ? "/" : setupStepTourHref(stepKey)}>{t(`actions.${stepKey}`)}</a>
          </Button>
        </div>
      ) : null}
    </li>
  );
}
