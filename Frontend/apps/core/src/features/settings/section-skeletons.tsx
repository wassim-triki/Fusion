import type { ReactNode } from "react";
import { Skeleton } from "@repo/ds";

/*
 * Each Core HR settings section loads in its own shape and width (D-121): the host, the route's `loading.tsx` and the
 * section itself draw the same thing, so nothing jumps from a narrow column to the studio when the data lands.
 */

export interface SectionShape {
  width?: "wide" | "studio";
  body?: ReactNode;
  /** The page has no line under its title. */
  bare?: boolean;
}

/** Sign-in: single sign-on, then the invitations' settings with their fields, then the re-invite choice. */
export function SignInSkeleton() {
  const card = (title: string, rows: number, field: boolean) => (
    <div key={title} className="overflow-hidden rounded-surface bg-card">
      <div className="flex h-14 items-center px-5"><Skeleton className="h-4 w-32" /></div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-[3.25rem] items-center gap-3 border-t border-border px-5">
          {field ? null : <Skeleton className="size-5 rounded-detail" />}
          <Skeleton className="h-4 w-44" />
          <span className="flex-1" />
          {field ? <Skeleton className="h-9 w-16 rounded-control" /> : <Skeleton className="h-5 w-9 rounded-full" />}
        </div>
      ))}
    </div>
  );
  return (
    <div aria-hidden className="grid gap-10">
      {card("sso", 3, false)}
      {card("invitations", 5, true)}
      <div className="grid gap-3 rounded-surface bg-card p-5">
        <Skeleton className="h-4 w-72" />
        <div className="grid grid-cols-2 gap-3"><Skeleton className="h-16 rounded-inset" /><Skeleton className="h-16 rounded-inset" /></div>
      </div>
    </div>
  );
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

/** Changes and approvals: who approves, then each kind of change as a row (its icon, its path, its switch). */
export function ApprovalsSkeleton() {
  return (
    <div aria-hidden className="grid gap-5">
      <div className="flex items-center gap-4 rounded-surface bg-card px-[22px] py-4">
        <Skeleton className="size-10 rounded-control" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="size-[30px] rounded-full" />
        <div className="grid gap-1.5"><Skeleton className="h-3.5 w-28" /><Skeleton className="h-3 w-20" /></div>
        <Skeleton className="ms-auto h-9 w-44 rounded-control" />
      </div>
      <div className="rounded-surface bg-card px-[22px] pt-4 pb-1.5">
        <div className="flex items-center gap-3 pb-2"><Skeleton className="h-5 w-36" /><Skeleton className="h-7 w-24 rounded-full" /></div>
        {[0, 1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="grid min-h-[74px] items-center gap-x-6 border-t border-border py-3 first:border-t-0 md:grid-cols-[264px_minmax(0,1fr)_auto]">
            <div className="flex items-center gap-3.5">
              <Skeleton className="size-10 rounded-control" />
              <div className="grid gap-1.5"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-40" /></div>
            </div>
            <div className="flex items-center gap-2.5"><Skeleton className="h-[30px] w-36 rounded-full" /><Skeleton className="h-[30px] w-24 rounded-full" /></div>
            <div className="flex items-center gap-3"><Skeleton className="h-4 w-32" /><Skeleton className="h-[18px] w-8 rounded-full" /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The shape a section loads in; sections not listed are the plain settings column. */
export function sectionShape(id: string): SectionShape {
  if (id === "roles") return { width: "studio", body: <RolesCardsSkeleton /> };
  if (id === "brand") return { width: "studio", body: <BrandStudioSkeleton /> };
  if (id === "employee-fields") return { width: "studio" };
  if (id === "sign-in") return { body: <SignInSkeleton />, bare: true };
  if (id === "approvals") return { width: "studio", body: <ApprovalsSkeleton /> };
  if (id === "change-history" || id === "checklists") return { width: "wide" };
  return {};
}
