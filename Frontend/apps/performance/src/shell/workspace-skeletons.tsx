import { useTranslations } from "next-intl";
import { cn } from "@repo/ds";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { PageContainer, PageHeader } from "@repo/ds/shell";

/*
 * One placeholder per Performance page, used by the route's loading.tsx and by the page while its own data loads, so a
 * page never shows two in a row. Each draws the page's cards where they will be; keep them simple, and in step with it.
 */

/** A block on a tinted (inlay) surface, where the usual fill would vanish. */
const ON_TINT = "bg-foreground/10";

/** People rows: a face, a name over a line, something at the end. */
export function PeopleRowsSkeleton({ rows, className }: { rows: number; className?: string }) {
  return (
    <div className={cn("divide-y divide-border", className)} aria-hidden>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex items-center gap-3.5 py-3.5">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="grid grow gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className={cn("h-3.5", row % 2 ? "w-3/5" : "w-1/2")} />
          </div>
          <Skeleton className="h-4 w-14" />
        </div>
      ))}
    </div>
  );
}

/** Year: its name and dates, the timeline, then the card saying what comes next. */
export function YearPageSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="grid max-w-[1120px] gap-[22px]">
        <div className="flex items-end pt-2">
          <div className="grid gap-2">
            <Skeleton className="h-9 w-36" />
            <Skeleton className="h-4 w-60" />
          </div>
          <Skeleton className="ms-auto h-9 w-40" />
        </div>
        <div className="-mt-2 grid gap-2">
          <div className="grid h-[26px] grid-cols-4 items-center">
            {[0, 1, 2, 3].map((phase) => <Skeleton key={phase} className="h-3.5 w-20" />)}
          </div>
          <Skeleton className="h-3 rounded-full" />
          <div className="mt-8 flex h-4 justify-between">
            {Array.from({ length: 12 }, (_, month) => <Skeleton key={month} className="h-3 w-7" />)}
          </div>
        </div>
        <div className="grid gap-6 rounded-surface bg-card px-[34px] pb-[26px] pt-[30px]">
          <div className="flex items-end gap-6">
            <div className="grid grow gap-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-10 w-[26rem] max-w-full" />
              <Skeleton className="h-10 w-64 max-w-full" />
            </div>
            <Skeleton className="h-12 w-44" />
          </div>
          <Skeleton className="h-5 w-72 max-w-full" />
          <div className="grid gap-5">
            {[0, 1, 2].map((goal) => (
              <div key={goal} className="flex items-center gap-4">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="ms-auto h-1.5 w-1/4 rounded-full" />
              </div>
            ))}
          </div>
          <div className="grid gap-8 border-t border-border pt-6 sm:grid-cols-3">
            {[0, 1, 2].map((column) => (
              <div key={column} className="grid content-start gap-3">
                <Skeleton className="h-5 w-32" />
                <FacesSkeleton count={4} />
                <Skeleton className="h-8 w-28" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

export function FacesSkeleton({ count }: { count: number }) {
  return (
    <div className="flex -space-x-2">
      {Array.from({ length: count }, (_, face) => <Skeleton key={face} className="size-8 rounded-full ring-2 ring-card" />)}
    </div>
  );
}

export type GoalsShape = "you" | "unit" | "company";

/** The tab an address asks for while the page loads: their own plan unless it names another or they have none. */
export function goalsShape(asked: string | null | undefined, hasPlan = true): GoalsShape {
  return asked === "unit" || asked === "company" ? asked : hasPlan ? "you" : "company";
}

/** Goals before the person is known: the title, the three tabs and the open tab's shape. */
export function GoalsPageSkeleton({ tab, label }: { tab: GoalsShape; label?: string }) {
  const t = useTranslations("goals.Place");
  return (
    <PageContainer>
      <div role="status" aria-label={label} className="grid max-w-[1120px] gap-[18px]">
        <div className="flex items-end gap-3 pt-2">
          <div className="grid gap-3">
            <h1 className="type-display text-foreground">{t("goals")}</h1>
            <div className="flex h-9 items-center gap-2">
              {[0, 1, 2].map((item) => <Skeleton key={item} className="h-8 w-24 rounded-full" />)}
            </div>
          </div>
          <Skeleton className="ms-auto h-9 w-40" />
        </div>
        <GoalsTabSkeleton tab={tab} />
      </div>
    </PageContainer>
  );
}

/** One tab of Goals under its header. */
export function GoalsTabSkeleton({ tab, label }: { tab: GoalsShape; label?: string }) {
  return (
    <div role="status" aria-label={label}>
      {tab === "you" ? <YourPlanShape /> : tab === "unit" ? <TeamGoalsShape /> : <CompanyGoalsShape />}
    </div>
  );
}

/** Your plan: how far along, its weights as one bar, then the goals grouped by the one they serve. */
function YourPlanShape() {
  return (
    <div className="grid gap-5 rounded-surface bg-card px-6 py-[22px]">
      <div className="flex items-center gap-3">
        <Skeleton className="h-8 w-16" />
        <Skeleton className="h-5 w-72 max-w-full" />
      </div>
      <Skeleton className="h-3.5 w-full" />
      {[1, 2].map((goals) => (
        <div key={goals} className="grid gap-6 rounded-inset bg-inlay p-5">
          {goals === 1 ? (
            <div className="flex items-center gap-5">
              <Skeleton className={cn("size-9 rounded-full", ON_TINT)} />
              <div className="grid grow gap-2">
                <Skeleton className={cn("h-3.5 w-40", ON_TINT)} />
                <Skeleton className={cn("h-5 w-80 max-w-full", ON_TINT)} />
              </div>
              <Skeleton className={cn("h-7 w-28", ON_TINT)} />
            </div>
          ) : null}
          {Array.from({ length: goals }, (_, goal) => (
            <div key={goal} className="grid grid-cols-[3.5rem_17rem_1fr] items-center gap-5">
              <Skeleton className={cn("h-7", ON_TINT)} />
              <div className="grid gap-2">
                <Skeleton className={cn("h-4 w-4/5", ON_TINT)} />
                <Skeleton className={cn("h-4 w-1/2", ON_TINT)} />
              </div>
              <Skeleton className={cn("ms-auto h-4 w-20", ON_TINT)} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** The team: the company goal, the team's under it with its bar, then a card a person. */
function TeamGoalsShape() {
  return (
    <div className="grid gap-6 rounded-surface bg-card px-6 py-[22px]">
      {[0, 1].map((goal) => (
        <div key={goal} className="flex items-center gap-5">
          <Skeleton className="size-9 rounded-full" />
          <div className="grid gap-2">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className={goal ? "h-6 w-80" : "h-4 w-44"} />
          </div>
          {goal ? <Skeleton className="ms-auto h-8 w-32" /> : null}
        </div>
      ))}
      <Skeleton className="ms-14 h-2 rounded-full" />
      <div className="ms-14 grid gap-2.5 md:grid-cols-3">
        {Array.from({ length: 6 }, (_, person) => (
          <div key={person} className="grid gap-4 rounded-inset bg-inlay p-3.5">
            <div className="flex items-center gap-3">
              <Skeleton className={cn("size-10 rounded-full", ON_TINT)} />
              <Skeleton className={cn("h-4 w-28", ON_TINT)} />
            </div>
            <div className="flex items-start gap-3 pb-2">
              <Skeleton className={cn("h-6 w-10", ON_TINT)} />
              <div className="grid grow gap-2">
                <Skeleton className={cn("h-4 w-4/5", ON_TINT)} />
                <Skeleton className={cn("h-3.5 w-16", ON_TINT)} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The company's goals side by side, the teams' goals under each. */
function CompanyGoalsShape() {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] items-start gap-4">
      {[4, 4, 4].map((teams, goal) => (
        <div key={goal} className="grid gap-2.5">
          <div className="grid min-h-[270px] content-start gap-3 rounded-surface bg-card p-[22px]">
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-6 rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-1.5 rounded-full" />
            <Skeleton className="mt-4 h-5 w-4/5" />
            <Skeleton className="h-4 w-2/5" />
          </div>
          {Array.from({ length: teams }, (_, team) => (
            <div key={team} className="grid gap-3 rounded-inset bg-card px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 rounded-full" />
                <div className="grid gap-1.5">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-20" />
                </div>
                <Skeleton className="ms-auto h-4 w-10" />
              </div>
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Feedback's sections: people or entries in one card, then what was said to you, with room at the side. */
export function FeedSkeleton() {
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_300px]" aria-hidden>
      <div className="grid gap-[18px]">
        {[4, 2].map((rows) => (
          <div key={rows} className="rounded-surface bg-card px-6 py-5">
            <Skeleton className="mb-2 h-5 w-28" />
            <PeopleRowsSkeleton rows={rows} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FeedbackPageSkeleton() {
  const t = useTranslations("conversations.FeedbackWorkspace");
  return (
    <PageContainer width="wide">
      <div className="mx-auto grid max-w-[1120px] gap-[18px]">
        <div className="flex items-end gap-2 pt-2">
          <h1 className="me-auto type-display text-foreground">{t("feedback")}</h1>
          {["w-32", "w-32", "w-36"].map((width, action) => <Skeleton key={action} className={cn("h-9", width)} />)}
        </div>
        <FeedSkeleton />
      </div>
    </PageContainer>
  );
}

/** Reviews: the one to do first beside the year's goals, then the rest as rows. */
export function WorkspaceSkeleton() {
  const t = useTranslations("reviews.WorkspaceSkeleton");
  return (
    <PageContainer width="wide">
      <PageHeader className="mb-4" title={t("reviews")} size="display" />
      <div className="space-y-10" aria-label={t("loadingReviews")} role="status">
        <div className="grid items-center gap-8 rounded-surface bg-card p-surface lg:grid-cols-[1fr_1.4fr]">
          <div className="grid gap-3">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-3 h-9 w-24" />
          </div>
          <div className="grid gap-3">
            {["w-72", "w-64", "w-80"].map((width) => (
              <div key={width} className="flex items-center gap-4">
                <Skeleton className="size-11 shrink-0 rounded-full" />
                <Skeleton className={cn("h-4 max-w-full", width)} />
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-surface bg-card p-surface">
          <Skeleton className="mb-2 h-5 w-28" />
          <PeopleRowsSkeleton rows={4} />
        </div>
      </div>
    </PageContainer>
  );
}

/** One review: whose it is, then its goals, its questions and its ratings, a card each. */
export function ReviewPageSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer width="wide">
      <div role="status" aria-label={label} className="mx-auto grid max-w-[1080px] gap-5 pb-10">
        <div className="grid gap-2.5 pb-1 pt-2">
          <Skeleton className="h-8 w-60" />
          <Skeleton className="h-4 w-44" />
        </div>
        {["size-14", "size-6"].map((mark) => (
          <div key={mark} className="rounded-surface bg-card p-surface">
            <Skeleton className="mb-3 h-5 w-36" />
            <div className="divide-y divide-border">
              {["w-72", "w-64", "w-80"].map((width) => (
                <div key={width} className="flex items-center gap-5 py-4">
                  <Skeleton className={cn("shrink-0 rounded-full", mark)} />
                  <Skeleton className={cn("h-4 max-w-full", width)} />
                  <Skeleton className="ms-auto h-9 w-20" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </PageContainer>
  );
}

/** A round's final results: four counts, the ratings as bars, three lists. */
export function RoundPageSkeleton({ label }: { label?: string }) {
  return (
    <PageContainer width="wide">
      <div role="status" aria-label={label} className="space-y-10">
        <div className="flex items-end">
          <div className="grid gap-2.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-60" />
            <Skeleton className="h-4 w-44" />
          </div>
          <Skeleton className="ms-auto h-9 w-28" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((tile) => (
            <div key={tile} className="grid gap-3 rounded-surface bg-card p-surface">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-14" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          ))}
        </div>
        <div className="rounded-surface bg-card p-surface">
          <Skeleton className="mb-6 h-5 w-32" />
          <div className="grid h-56 grid-cols-5 items-end gap-4">
            {[12, 36, 82, 54, 20].map((height) => <Skeleton key={height} style={{ height: `${height}%` }} />)}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
