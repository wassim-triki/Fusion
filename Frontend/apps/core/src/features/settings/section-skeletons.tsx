import type { ReactNode } from "react";
import { Skeleton } from "@repo/ds";

/*
 * Each Core HR settings section loads in its own shape and width (D-121): the host, the route's `loading.tsx` and the
 * section itself draw the same thing, so nothing jumps from a narrow column to the studio when the data lands.
 */

export interface SectionShape {
  width?: "wide" | "studio";
  body?: ReactNode;
}

/** Roles: the matrix of areas by roles, its header of role names and faces, its grouped rows. */
export function RolesMatrixSkeleton() {
  const roles = 4;
  return (
    <div aria-hidden className="overflow-hidden rounded-surface bg-card px-1.5 pt-1 pb-1.5">
      <div className="grid grid-cols-[230px_repeat(4,180px)] items-end border-b border-border">
        <span />
        {Array.from({ length: roles }, (_, index) => (
          <div key={index} className="grid gap-2 px-3 pt-[22px] pb-3.5">
            <Skeleton className="h-4 w-24" />
            <div className="flex -space-x-1.5">{[0, 1, 2].map((face) => <Skeleton key={face} className="size-6 rounded-full ring-2 ring-card" />)}</div>
          </div>
        ))}
      </div>
      {[3, 4, 3].map((rows, group) => (
        <div key={group}>
          <div className="flex h-[52px] items-center border-b border-border ps-5"><Skeleton className="h-4 w-28" /></div>
          {Array.from({ length: rows }, (_, row) => (
            <div key={row} className="grid h-12 grid-cols-[230px_repeat(4,180px)] items-center border-b border-border last:border-b-0">
              <Skeleton className="ms-5 h-3.5 w-36" />
              {Array.from({ length: roles }, (_, cell) => <Skeleton key={cell} className="mx-3 h-6 w-24 rounded-control-sm" />)}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Brand: the controls' column beside the live preview. */
export function BrandStudioSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-[320px_minmax(0,1fr)] items-start gap-10">
      <div className="grid gap-7">
        <div className="grid gap-2.5"><Skeleton className="h-4 w-16" /><div className="flex items-center gap-4"><Skeleton className="size-16 rounded-control" /><Skeleton className="h-8 w-24 rounded-control" /></div></div>
        <div className="grid gap-2.5"><Skeleton className="h-4 w-28" /><Skeleton className="h-9 w-full rounded-control" /></div>
        <div className="grid gap-2.5"><Skeleton className="h-4 w-20" /><div className="flex gap-2">{[0, 1, 2, 3, 4].map((swatch) => <Skeleton key={swatch} className="size-8 rounded-detail" />)}</div></div>
        <div className="grid gap-2.5"><Skeleton className="h-4 w-32" /><Skeleton className="h-9 w-full rounded-control" /></div>
      </div>
      <div className="grid gap-3">
        <div className="flex gap-2">{[0, 1, 2].map((tab) => <Skeleton key={tab} className="h-8 w-24 rounded-control" />)}</div>
        <Skeleton className="h-[560px] w-full rounded-surface" />
      </div>
    </div>
  );
}

/** The shape a section loads in; sections not listed are the plain settings column. */
export function sectionShape(id: string): SectionShape {
  if (id === "roles") return { width: "studio", body: <RolesMatrixSkeleton /> };
  if (id === "brand") return { width: "studio", body: <BrandStudioSkeleton /> };
  if (id === "employee-fields") return { width: "studio" };
  return {};
}
