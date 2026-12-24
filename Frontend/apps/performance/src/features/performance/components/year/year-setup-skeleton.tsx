import { cn } from "@repo/ds";
import { PageContainer } from "@repo/ds/shell";
import { Skeleton } from "@repo/ds/components/ui/skeleton";

const STEPS = ["when", "who", "goals", "launch"] as const;
export type YearSetupStep = (typeof STEPS)[number];

/** The step an address names (?step=goals); the first when it names none. */
export function yearSetupStep(named: string | null): YearSetupStep {
  return STEPS.find((step) => step === named) ?? "when";
}

/**
 * The shape of the step that's loading: the step lives in the address, so a refresh can land on any. The route's
 * loading.tsx and the page draw the same one.
 */
export function YearSetupSkeleton({ label, step }: { label?: string; step: YearSetupStep }) {
  if (step === "who") return <WhoSkeleton label={label} />;
  if (step === "goals") return <GoalsSkeleton label={label} />;
  if (step === "launch") return <LaunchSkeleton label={label} />;
  return <WhenSkeleton label={label} />;
}

/** The year over the step's title, its actions beside; the same on every step after the first. */
function StepHeader({ title, next }: { title: string; next?: string }) {
  return (
    <div className="flex items-end gap-3">
      <div className="grid gap-2">
        <Skeleton className="h-4 w-16" />
        <Skeleton className={cn("h-12 max-w-full", title)} />
      </div>
      <Skeleton className="ms-auto mb-1 h-8 w-28" />
      <Skeleton className="mb-1 h-8 w-16" />
      {next ? <Skeleton className={cn("h-10", next)} /> : null}
    </div>
  );
}

function WhenSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="mx-auto grid w-full max-w-[1200px] gap-[18px]">
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="ms-auto h-8 w-28" />
          <Skeleton className="h-10 w-36 rounded-control" />
        </div>
        <div className="flex items-end gap-3.5">
          <Skeleton className="h-14 w-[30rem] max-w-full" />
          <Skeleton className="mb-1.5 h-5 w-48" />
        </div>
        <div className="grid gap-3 rounded-surface bg-card p-surface">
          <Skeleton className="ms-40 h-4 w-[calc(100%-10rem)]" />
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex h-12 items-center gap-6">
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-8 w-20 rounded-control" style={{ marginInlineStart: `${[2, 40, 72][row]}%` }} />
            </div>
          ))}
        </div>
        <div className="grid items-start gap-[18px] md:grid-cols-3">
          {[2, 1, 5].map((rows, card) => (
            <div key={card} className="grid gap-3.5 rounded-surface bg-card p-surface">
              <Skeleton className="h-[116px] rounded-inset bg-inlay" />
              <Skeleton className="h-8 w-32" />
              {Array.from({ length: rows }, (_, row) => <Skeleton key={row} className="h-8" />)}
            </div>
          ))}
        </div>
      </div>
    </PageContainer>
  );
}

/** A person on the tree: their face over their name and job. */
function PersonCard({ className }: { className?: string }) {
  return (
    <div className={cn("grid justify-items-center gap-2.5 rounded-surface bg-card p-5", className)}>
      <Skeleton className="size-11 rounded-full" />
      <Skeleton className="h-4 w-3/5" />
      <Skeleton className="h-3 w-2/5" />
    </div>
  );
}

/** Who takes part: the company's tree on its canvas, the count and the person picked beside it. */
function WhoSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="mx-auto grid w-full max-w-[1680px] gap-[18px]">
        <StepHeader title="w-80" next="w-52" />
        <div className="grid items-start gap-[18px] lg:grid-cols-[minmax(0,1fr)_312px]">
          <div className="rounded-surface bg-card">
            <div className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="h-9 w-40" />
              <Skeleton className="h-9 w-64" />
            </div>
            <div className="h-[calc(100vh-268px)] min-h-[560px] px-3 pb-3">
              <div className="grid h-full content-start justify-items-center gap-12 overflow-hidden rounded-nested bg-section pt-12 chart-dots">
                <PersonCard className="w-64" />
                <div className="grid w-full max-w-3xl grid-cols-3 gap-6 px-6">
                  {[0, 1, 2].map((director) => (
                    <div key={director} className="grid content-start gap-3">
                      <PersonCard />
                      {[0, 1].map((team) => (
                        <div key={team} className="ms-4 flex items-center gap-3 rounded-inset bg-card p-4">
                          <Skeleton className="size-8 shrink-0 rounded-full" />
                          <div className="grid grow gap-2">
                            <Skeleton className="h-3.5" />
                            <Skeleton className="h-3 w-2/3" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="grid gap-3">
            <div className="grid gap-4 rounded-surface bg-card p-4">
              <Skeleton className="h-10 w-40" />
              {[0, 1, 2, 3, 4].map((division) => (
                <div key={division} className="flex items-center gap-3 px-1.5">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-2 grow rounded-full" />
                  <Skeleton className="h-3.5 w-9" />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3 rounded-surface bg-card p-4">
              <Skeleton className="size-11 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-44" />
            </div>
            <div className="flex h-[72px] items-center justify-between rounded-surface bg-card p-4">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-5 w-9 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

/** The Company goals step while it loads: the year over its title with the actions beside, the ideas heading, four
 * idea cards (owner, colour dash, measure, title, Use it) and the teams band. */
function GoalsSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="mx-auto grid w-full max-w-[1200px] gap-[18px]">
        <div className="flex items-end gap-3">
          <div className="grid gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-12 w-[30rem] max-w-full" />
          </div>
          <Skeleton className="ms-auto mb-1 h-8 w-28" />
          <Skeleton className="mb-1 h-8 w-16" />
          <Skeleton className="h-10 w-56 rounded-control" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="ms-auto h-9 w-36 rounded-control" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((card) => (
            <div key={card} className="flex flex-col gap-3 rounded-surface border-2 border-dashed border-foreground/40 dark:border-border bg-card px-6 py-[22px] dark:bg-transparent">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-28" />
              </div>
              <Skeleton className="mt-4 h-1 w-12 rounded-full" />
              <Skeleton className="mt-1 h-4 w-4/5" />
              <Skeleton className="mt-2 h-6 w-full" />
              <Skeleton className="h-6 w-3/5" />
              <Skeleton className="mt-3 h-10 w-20 rounded-control" />
            </div>
          ))}
        </div>
        <div className="flex h-[72px] items-center gap-4 rounded-surface bg-card px-[26px]">
          <div className="flex -space-x-2">
            {Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="size-8 rounded-full ring-2 ring-card" />)}
          </div>
          <Skeleton className="h-5 w-80" />
          <Skeleton className="ms-auto h-4 w-16" />
        </div>
      </div>
    </PageContainer>
  );
}

/** Launch: everyone taking part as faces, beside the year's facts and the button held to launch it. */
function LaunchSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="mx-auto grid w-full max-w-[1200px] gap-[18px]">
        <StepHeader title="w-[26rem]" />
        <div className="grid items-stretch gap-[18px] lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-[18px] rounded-surface bg-card p-[30px]">
            <div className="flex items-end gap-3">
              <Skeleton className="h-11 w-24" />
              <Skeleton className="h-7 w-44" />
            </div>
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: 48 }, (_, face) => <Skeleton key={face} className="size-8 rounded-full" />)}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3].map((division) => <Skeleton key={division} className="h-8 w-32" />)}
            </div>
          </div>
          <div className="flex flex-col rounded-surface bg-card px-[30px] pb-7 pt-4">
            {[0, 1, 2].map((fact) => (
              <div key={fact} className="grid gap-2.5 border-b border-border py-4 last:border-0">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-8 w-52" />
              </div>
            ))}
            <div className="mt-6 flex items-center gap-6">
              <Skeleton className="size-[116px] shrink-0 rounded-full" />
              <div className="grid gap-2.5">
                <Skeleton className="h-7 w-44" />
                <Skeleton className="h-4 w-36" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
