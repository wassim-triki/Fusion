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

const ROLE_COLUMNS = "grid grid-cols-[230px_repeat(4,minmax(0,1fr))]";
const ROLE_GROUPS = [6, 2];

/**
 * Roles: the table of roles side by side (B-656), line for line: the reach key in the corner, centred heads
 * (name, then faces and a count), module groups of area rows, and the Administrators column as one cell.
 */
export function RolesTableSkeleton() {
  return (
    <div aria-hidden className="overflow-hidden rounded-surface bg-card">
      <div className={`${ROLE_COLUMNS} border-b border-border`}>
        <div className="grid gap-1.5 px-[22px] pt-5 pb-4">
          {[1, 2, 3, 4].map((step) => (
            <div key={step} className="flex h-[18px] items-center gap-2">
              <Skeleton className="h-[7px] w-[34px]" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
        {[0, 1, 2, 3].map((role) => (
          <div key={role} className="grid grid-rows-[28px_24px] content-center justify-items-center gap-2 px-4 pt-5 pb-4">
            <Skeleton className="h-6 w-28" />
            <div className="flex items-center gap-2">
              <span className="flex">
                {[0, 1, 2].map((face) => <Skeleton key={face} className={`size-6 rounded-full ring-2 ring-card${face ? " -ms-1.5" : ""}`} />)}
              </span>
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        ))}
      </div>
      <div className={`${ROLE_COLUMNS} pb-4`}>
        <div className="col-span-4">
          {ROLE_GROUPS.map((areas, group) => (
            <div key={group}>
              <div className="flex h-11 items-end px-[22px] pb-2"><Skeleton className="h-4 w-20" /></div>
              {Array.from({ length: areas }, (_, row) => (
                <div key={row} className="grid h-[38px] grid-cols-[230px_repeat(3,minmax(0,1fr))] items-center border-t border-border/50">
                  <Skeleton className="ms-[22px] h-4 w-32" />
                  {[0, 1, 2].map((cell) => <Skeleton key={cell} className="h-4 w-28 justify-self-center" />)}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center justify-center"><Skeleton className="h-4 w-24" /></div>
      </div>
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
  if (id === "roles") return { width: "studio", body: <RolesTableSkeleton /> };
  if (id === "brand") return { width: "studio", body: <BrandStudioSkeleton /> };
  if (id === "employee-fields") return { width: "studio" };
  if (id === "sign-in") return { body: <SignInSkeleton />, bare: true };
  if (id === "approvals") return { width: "studio", body: <ApprovalsSkeleton /> };
  if (id === "change-history" || id === "checklists") return { width: "wide" };
  return {};
}
