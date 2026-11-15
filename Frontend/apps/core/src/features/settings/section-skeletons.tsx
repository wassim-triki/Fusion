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

/** Roles: Administrators as one wide card, then a card per role with its name, who, and its lines (D-135). */
export function RolesCardsSkeleton() {
  return (
    <div aria-hidden className="grid gap-4 md:grid-cols-2">
      <div className="flex h-[72px] items-center gap-4 rounded-surface bg-card px-[22px] md:col-span-2">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="h-4 w-32" />
      </div>
      {[0, 1, 2, 3].map((card) => (
        <div key={card} className="grid gap-3 rounded-surface bg-card px-[22px] py-[18px]">
          <div className="flex items-center justify-between"><Skeleton className="h-5 w-28" /><Skeleton className="h-6 w-32" /></div>
          <div className="grid grid-cols-2 gap-x-7 gap-y-2.5 border-t border-border pt-3">
            {[0, 1, 2, 3].map((line) => <Skeleton key={line} className="h-3.5 w-full" />)}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Brand: the controls' column beside the live preview. */
export function BrandStudioSkeleton() {
  // Brand's own shape (D-143): the preview tabs and the language, then the one big preview the page is.
  return (
    <div aria-hidden className="grid gap-5">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-80 rounded-control" />
        <Skeleton className="ms-auto h-9 w-72 rounded-control" />
      </div>
      <div className="grid gap-3 rounded-surface bg-card p-3.5">
        <Skeleton className="h-4 w-44" />
        <Skeleton className="aspect-[16/10] w-full rounded-inset" />
      </div>
    </div>
  );
}

/** The shape a section loads in; sections not listed are the plain settings column. */
export function sectionShape(id: string): SectionShape {
  if (id === "roles") return { width: "studio", body: <RolesCardsSkeleton /> };
  if (id === "brand") return { width: "studio", body: <BrandStudioSkeleton /> };
  if (id === "employee-fields") return { width: "studio" };
  return {};
}
