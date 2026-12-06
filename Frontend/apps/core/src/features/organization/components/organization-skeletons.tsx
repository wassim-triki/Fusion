import { Skeleton } from "@repo/ds";
import type { CSSProperties, ReactNode } from "react";

/* Each Organization view's own loading shape (D-121): the same frames as the loaded view, with bars where words go.
   `place` adds what the place draws over the stage itself (the People/Units switch and the time slider). */

/** A floating control over the stage, drawn as the control's own frame with bars where its words go. */
function Float({ className, style, children }: { className: string; style?: CSSProperties; children?: ReactNode }) {
  return <div className={`absolute flex items-center gap-2 border bg-popover shadow-overlay ${className}`} style={style}>{children}</div>;
}

function Slider() {
  return (
    <Float className="end-3.5 bottom-3.5 h-11 w-[464px] rounded-full px-2">
      <Skeleton className="size-7 rounded-full" />
      <Skeleton className="h-2.5 w-8" />
      <Skeleton className="h-1 flex-1 rounded-full" />
      <Skeleton className="h-2.5 w-8" />
      <Skeleton className="me-2 h-3 w-28" />
    </Float>
  );
}

function StageChrome({ place }: { place?: boolean }) {
  return (
    <>
      {place ? (
        <Float className="end-3.5 top-3.5 h-10 w-[184px] rounded-control p-1">
          <Skeleton className="h-full flex-1 rounded-control-sm" />
          <Skeleton className="mx-3 h-3 w-12" />
        </Float>
      ) : null}
      <Float className="end-3.5 top-[68px] h-24 w-9 flex-col justify-around rounded-control py-2">
        <Skeleton className="size-3.5" />
        <Skeleton className="size-3.5" />
        <Skeleton className="size-3.5" />
      </Float>
      {place ? <Slider /> : null}
    </>
  );
}

function LeadCard({ root }: { root?: boolean }) {
  return (
    <div className={`relative mt-2 flex flex-col items-center gap-1 rounded-detail bg-card px-1.5 pt-3.5 pb-1.5 ${root ? "h-[60px] w-[76px]" : "h-[56px] w-16"}`}>
      <Skeleton className="absolute -top-2 size-4 rounded-full" />
      <Skeleton className="h-1.5 w-4/5" />
      <Skeleton className="h-1 w-3/5" />
      <Skeleton className="mt-auto h-2 w-full rounded-detail" />
    </div>
  );
}

const line = "bg-border";

/** The People chart: the toolbar and the colour key over the stage, then the company fitted to the stage. */
export function PeopleChartSkeleton({ place }: { place?: boolean }) {
  return (
    <div className="org-dots relative size-full overflow-hidden bg-section" aria-busy>
      <Float className="start-3.5 top-3.5 h-11 w-[516px] rounded-control px-1.5">
        <Skeleton className="ms-2.5 h-3 w-20" />
        <Skeleton className="h-8 w-[140px] rounded-control-sm" />
        <Skeleton className="ms-4 h-3 w-40" />
      </Float>
      <div className="absolute start-3.5 top-[66px] flex gap-2">
        {[124, 112, 180, 186, 140, 152].map((width, i) => (
          <div key={i} className="flex h-7 items-center gap-2 rounded-full border bg-popover px-3" style={{ width }}>
            <Skeleton className="size-2 rounded-full" />
            <Skeleton className="h-2.5 flex-1" />
          </div>
        ))}
      </div>
      <StageChrome place={place} />
      <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 flex-col items-center">
        <LeadCard root />
        <div className={`h-4 w-px ${line}`} />
        <div className={`h-px w-[920px] max-w-[85%] ${line}`} />
        <div className="flex gap-10">
          {[0, 1, 2, 3, 4, 5].map((column) => (
            <div key={column} className="flex flex-col items-center">
              <div className={`h-3 w-px ${line}`} />
              <LeadCard />
              <div className={`h-3 w-px ${line}`} />
              <div className={`h-px w-20 ${line}`} />
              <div className="flex gap-4">
                {[0, 1].map((leaf) => (
                  <div key={leaf} className="flex flex-col items-center"><div className={`h-2 w-px ${line}`} /><LeadCard /></div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <Float className="start-3.5 bottom-3.5 h-8 w-28 rounded-full px-3">
        <Skeleton className="h-2.5 flex-1" />
        <Skeleton className="h-2.5 w-6" />
      </Float>
    </div>
  );
}

function UnitCard({ root }: { root?: boolean }) {
  return (
    <div className="flex h-[70px] w-[138px] flex-col gap-1 rounded-control border bg-card p-1.5 pt-2.5">
      <Skeleton className={root ? "ms-1 h-2.5 w-20" : "ms-1 h-2.5 w-24"} />
      <Skeleton className="ms-1 h-1.5 w-12" />
      <div className="mt-auto flex h-6 items-center gap-1.5 rounded-control-sm bg-inlay px-1.5">
        <Skeleton className="size-3.5 rounded-full" />
        <Skeleton className="h-1.5 w-12" />
        <Skeleton className="ms-auto h-1.5 w-8" />
      </div>
    </div>
  );
}

/** The Units chart: the company, its business units, and their departments, with the filters bottom left. */
export function UnitsChartSkeleton({ place }: { place?: boolean }) {
  const columns = [2, 3, 2];
  return (
    <div className="org-dots relative size-full overflow-hidden bg-section" aria-busy>
      <StageChrome place={place} />
      <div className="absolute inset-x-0 top-9 flex flex-col items-center">
        <UnitCard root />
        <div className="h-4 w-px bg-border" />
        <div className="h-px w-[760px] max-w-[70%] bg-border" />
        <div className="flex gap-6">
          {columns.map((count, column) => (
            <div key={column} className="flex flex-col items-center">
              <div className="h-4 w-px bg-border" />
              <UnitCard />
              <div className="h-4 w-px bg-border" />
              <div className="flex gap-3">{Array.from({ length: count }, (_, i) => <UnitCard key={i} />)}</div>
            </div>
          ))}
        </div>
      </div>
      <Float className="start-3.5 bottom-3.5 h-9 w-48 rounded-control p-1">
        <Skeleton className="h-full flex-1 rounded-control-sm" />
        <Skeleton className="mx-3 h-3 w-14" />
      </Float>
      {[66, 68, 80].map((width, i) => (
        <Float key={i} className="bottom-3.5 h-9 rounded-control px-3" style={{ width, insetInlineStart: 214 + [0, 74, 150][i]! }}>
          <Skeleton className="size-3" />
          <Skeleton className="h-2.5 flex-1" />
        </Float>
      ))}
    </div>
  );
}

/** The List: the outline's columns, a unit then its head then its units, indented by depth. */
export function ListSkeleton({ place }: { place?: boolean }) {
  // [depth, a person row]
  const rows: Array<[number, boolean]> = [[0, false], [0, true], [1, false], [1, true], [2, false], [2, false], [2, false], [1, false], [1, true], [2, false], [2, false], [2, false], [1, false]];
  const grid = "grid grid-cols-[26px_minmax(0,1fr)_minmax(0,240px)_minmax(0,200px)_96px] items-center gap-3.5";
  return (
    <div className="relative size-full overflow-hidden bg-section px-4 pt-2" aria-busy>
      <section className="rounded-surface bg-card px-4 pt-1.5 pb-2.5">
        <div className={`${grid} h-[38px]`}>
          <span />
          <Skeleton className="h-2.5 w-20" />
          <Skeleton className="h-2.5 w-24" />
          <Skeleton className="h-2.5 w-12" />
          <Skeleton className="h-2.5 w-16" />
        </div>
        {rows.map(([depth, person], i) => (
          <div key={i} className={`${grid} h-[46px] border-t border-border first-of-type:border-t-0`}>
            {i ? <Skeleton className="mx-auto h-3.5 w-2 rounded-detail" /> : <span />}
            <span className="flex items-center gap-2.5" style={{ paddingInlineStart: depth * 24 + (person ? 18 : 0) }}>
              {person ? <Skeleton className="size-6 rounded-full" /> : <Skeleton className="size-3 rounded-detail" />}
              <Skeleton className={person ? "h-3 w-32" : "h-3.5 w-40"} />
            </span>
            {person ? <Skeleton className="h-2.5 w-44" /> : (
              <span className="flex items-center gap-2"><Skeleton className="size-6 rounded-full" /><Skeleton className="h-2.5 w-24" /></span>
            )}
            {person ? <span /> : (
              <span className="flex items-center gap-2">
                <span className="flex -space-x-1.5">{[0, 1, 2].map((a) => <Skeleton key={a} className="size-6 rounded-full border-2 border-card" />)}</span>
                <Skeleton className="h-2.5 w-6" />
              </span>
            )}
            <span />
          </div>
        ))}
      </section>
      {place ? <Slider /> : null}
    </div>
  );
}

/** The Plan: the months line, then one card per planned day. */
export function PlanSkeleton() {
  return (
    <div className="h-full overflow-hidden p-5" aria-busy>
      <section className="rounded-surface bg-card px-8 pt-5 pb-3.5">
        <Skeleton className="h-2.5 w-20" />
        <div className="relative mt-3 h-px bg-border">
          {[12, 28, 40, 52, 64, 78, 92].map((at) => <Skeleton key={at} className="absolute -top-1 h-2.5 w-px rounded-none" style={{ insetInlineStart: `${at}%` }} />)}
        </div>
        <div className="relative mt-4 h-3">
          {[12, 28, 40, 52, 64, 78, 92].map((at) => <Skeleton key={at} className="absolute h-2.5 w-10 -translate-x-1/2" style={{ insetInlineStart: `${at}%` }} />)}
        </div>
      </section>
      <div className="mt-5 grid grid-cols-2 gap-5 max-lg:grid-cols-1">
        {[0, 1].map((card) => (
          <section key={card} className="flex flex-col gap-5 rounded-surface bg-card px-6 pt-6 pb-4">
            <div className="flex items-start gap-4">
              <Skeleton className="h-[68px] w-[58px] rounded-control" />
              <div className="grid gap-2 pt-1"><Skeleton className="h-5 w-72 max-w-[60vw]" /><Skeleton className="h-2.5 w-44" /></div>
            </div>
            <div className="flex h-14 items-center gap-3 rounded-control bg-inlay px-3.5">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-2.5 w-20" />
              <span className="h-0 flex-1 border-t-2 border-dashed border-border" />
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-2.5 w-24" />
            </div>
            <div className="flex items-center gap-3 border-t border-border pt-3.5">
              <Skeleton className="h-2.5 w-32" />
              <Skeleton className="ms-auto h-2.5 w-16" />
              <Skeleton className="h-8 w-44 rounded-control" />
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
