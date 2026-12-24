"use client";

import { PersonAvatar, Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, Skeleton } from "@repo/ds";
import { ChartNoAxesColumn, ChevronRight, FileText, Users } from "@repo/ds/icons";
import { LinkTabs, PageContainer, Section } from "@repo/ds/shell";
import { usePersonPhoto } from "@repo/api/photo";
import { usePhoto } from "@repo/api/query";
import { canAdministerPerformanceYears, canViewCoreReports, useAuth } from "@repo/auth";
import { InsightsTabsSkeleton } from "@/shell/insights-skeletons";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from "react";

export type InsightsTab = "people" | "performance" | "reports";

/** The tabs this person has, in the drawing's order (D-88). */
export function useInsightsTabs(): { tabs: InsightsTab[]; pending: boolean } {
  const { user, isLoading } = useAuth();
  const tabs: InsightsTab[] = [];
  if (canViewCoreReports(user)) tabs.push("people");
  if (canAdministerPerformanceYears(user)) tabs.push("performance");
  if (canViewCoreReports(user)) tabs.push("reports");
  return { tabs, pending: isLoading };
}

const ICONS = { people: Users, performance: ChartNoAxesColumn, reports: FileText } as const;

/** Insights, Fusion's one dashboard (D-88): the title, the tabs, and the tab's pickers on the right. */
export function InsightsFrame({ tab, controls, children }: { tab: InsightsTab; controls?: ReactNode; children: ReactNode }) {
  const t = useTranslations("insights");
  const { tabs, pending } = useInsightsTabs();
  return (
    <PageContainer width="wide" className="space-y-5 pb-10">
      <header className="flex flex-wrap items-end gap-4 pt-2">
        <div className="space-y-3">
          <h1 className="type-page-title">{t("title")}</h1>
          {pending ? (
            <InsightsTabsSkeleton />
          ) : (
            <LinkTabs
              label={t("title")}
              current={tab}
              tabs={tabs.map((key) => ({ key, href: `/insights/${key}`, label: t(`tabs.${key}`), icon: ICONS[key], tour: `insights.${key}` }))}
            />
          )}
        </div>
        {controls ? <div data-tour={tab === "reports" ? undefined : "insights.controls"} className="ms-auto flex flex-wrap items-center gap-2">{controls}</div> : null}
      </header>
      {!pending && !tabs.includes(tab) ? (
        <Section title={t("noAccess.title")}>
          <p className="px-5 pb-5 type-body text-muted-foreground">{t("noAccess.body")}</p>
        </Section>
      ) : (
        children
      )}
    </PageContainer>
  );
}

/** A person's photo from its address (Core HR's data) or by who they are (Performance's), initials when there is none. */
export function InsightFace({ photoUrl, employeeId, ...avatar }: { photoUrl?: string | null; employeeId?: string | null } & ComponentProps<typeof PersonAvatar>) {
  const byAddress = usePhoto(photoUrl);
  const byPerson = usePersonPhoto(photoUrl ? null : employeeId);
  return <PersonAvatar {...avatar} photo={byAddress ?? byPerson} />;
}

/** One floating label for a chart's marks: a mark sets it on hover and focus. */
export function useTip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; title: string; sub?: string } | null>(null);
  const bind = (title: string, sub?: string) => ({
    onPointerMove: (e: PointerEvent) => {
      const r = box.current?.getBoundingClientRect();
      if (r) setTip({ x: e.clientX - r.left, y: e.clientY - r.top, title, sub });
    },
    onPointerLeave: () => setTip(null),
  });
  const layer = tip ? (
    <div
      className="pointer-events-none absolute z-20 max-w-64 -translate-x-1/2 rounded-inset bg-popover px-3 py-2 text-popover-foreground shadow-lg ring-1 ring-border"
      style={{ left: tip.x, top: tip.y - 14, transform: "translate(-50%, -100%)" }}
    >
      <p className="type-label font-semibold">{tip.title}</p>
      {tip.sub ? <p className="type-meta">{tip.sub}</p> : null}
    </div>
  ) : null;
  return { box, bind, layer };
}

export function InsightCard({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`relative flex min-w-0 flex-col gap-5 rounded-surface bg-card p-surface ${className ?? ""}`}>
      <div className="flex min-h-7 flex-wrap items-center gap-3">
        <h2 className="type-section-title">{title}</h2>
        {aside ? <div className="ms-auto type-label font-semibold">{aside}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function Figure({ value, what, people, onOpen }: { value: number; what: string; people?: { key: string; name: string; photoUrl?: string | null; employeeId?: string }[]; onOpen?: () => void }) {
  const body = (
    <>
      <span className="block type-moment-figure">{value}</span>
      <span className="mt-1.5 block type-label font-medium">{what}</span>
      {people?.length ? (
        <span className="mt-2.5 flex -space-x-1.5">
          {people.slice(-5).map((p) => <InsightFace key={p.key} name={p.name} photoUrl={p.photoUrl} employeeId={p.employeeId} size="xs" className="ring-2 ring-background" />)}
        </span>
      ) : null}
    </>
  );
  return (
    <div className="min-w-0 border-border pe-4 lg:border-e lg:last:border-e-0 lg:[&:not(:first-child)]:ps-6">
      {onOpen && value ? (
        <button type="button" onClick={onOpen} className="w-full rounded-inset text-start outline-none focus-visible:ring-2 focus-visible:ring-ring">{body}</button>
      ) : body}
    </div>
  );
}

export interface SheetPerson {
  key: string;
  name: string;
  sub?: string | null;
  href?: string | null;
}

/** The people behind a figure (D-84), each opening their page. */
export function PeopleSheet({
  open, onOpenChange, title, description, people, total, loading, error, onMore,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  people: SheetPerson[];
  total: number;
  loading?: boolean;
  error?: boolean;
  onMore?: () => void;
}) {
  const t = useTranslations("insights.sheet");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{description ?? t("count", { count: total })}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          {loading && people.length === 0 ? (
            <div className="space-y-2 pt-2">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <p role="alert" className="px-2 pt-2 type-body text-muted-foreground">
              {t("failed")}
            </p>
          ) : people.length === 0 ? (
            <p className="px-2 pt-2 type-body text-muted-foreground">{t("nobody")}</p>
          ) : (
            <ul className="flex flex-col">
              {people.map((person) => {
                const body = (
                  <>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate type-label font-semibold">{person.name}</span>
                      {person.sub ? <span className="truncate type-meta text-muted-foreground">{person.sub}</span> : null}
                    </span>
                    {person.href ? <ChevronRight aria-hidden className="size-4 text-muted-foreground rtl:rotate-180" /> : null}
                  </>
                );
                return (
                  <li key={person.key}>
                    {person.href ? (
                      person.href.startsWith("/core/") ? (
                        <Link href={person.href.slice("/core".length)} className="flex items-center gap-3 rounded-inset px-2 py-2.5 outline-none hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring">
                          {body}
                        </Link>
                      ) : (
                        <a href={person.href} className="flex items-center gap-3 rounded-inset px-2 py-2.5 outline-none hover:bg-inlay/60 focus-visible:ring-2 focus-visible:ring-ring">
                          {body}
                        </a>
                      )
                    ) : (
                      <div className="flex items-center gap-3 px-2 py-2.5">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {onMore && people.length < total ? (
            <button type="button" onClick={onMore} className="mt-3 px-2 type-label font-semibold text-primary-ink hover:underline">
              {t("more", { count: total - people.length })}
            </button>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
