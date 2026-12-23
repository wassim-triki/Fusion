"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, Check, ChevronRight, OneOnOnes, PencilLine, Target, type IconComponent } from "@repo/ds/icons";
import { coreChecklistQueryKeys, createCoreChecklistsApi, createPlatformApiClient, type ChecklistTaskDto, type MyWelcomeDto } from "@repo/api";
import { useApiQuery, useTenantSummary, type UseApiQueryResult, type useFusionUpcoming } from "@repo/api/query";
import { PageFailure, resolveFusionAttentionModules, useAuth } from "@repo/auth";
import { Button, Skeleton, cn } from "@repo/ds";
import { dateFormatter } from "@repo/ds/lib/dates";
import { firstName, firstWeekHref } from "./welcome-model";
import { useMyYear } from "./your-year";

const DAY_MS = 86_400_000;

interface WeekItem {
  key: string;
  title: string;
  context: string;
  done: boolean;
  /** Where the item's one action leads, and what it says. */
  action?: { href: string; label: string; onOpen?: () => void };
}

/** Each first-week step's mark while it's open. */
const ITEM_ICONS: Record<string, IconComponent> = { photo: Camera, about: PencilLine, "one-on-one": OneOnOnes, plan: Target };

/**
 * A joiner's first week, the lead in Home's band (D-117, D-148): the things to set up in order, each ticking itself once
 * Fusion sees it done (a photo, a few words, a first 1:1, the plan) and each opening its spot; the first open one says
 * its action. Their manager and team are the band's corner; their joining tasks from HR follow under the band.
 */
export function FirstWeekLead({
  welcome,
  upcoming,
  welcomedAt,
  planRead,
  onPlanRead,
}: {
  welcome: Pick<UseApiQueryResult<MyWelcomeDto>, "data" | "isLoading" | "error" | "refetch">;
  upcoming: ReturnType<typeof useFusionUpcoming>;
  /** When they went through the welcome: the day they joined Fusion. */
  welcomedAt: string | null;
  planRead: boolean;
  onPlanRead: () => void;
}) {
  const t = useTranslations("home.firstWeek");
  const locale = useLocale();
  const { user } = useAuth();
  const company = useTenantSummary().data?.name ?? "";
  const performance = resolveFusionAttentionModules(user).includes("performance");
  const data = welcome.data;
  const manager = data?.manager ?? null;
  const meeting = useFirstOneOnOne(upcoming);
  const cycle = useMyYear(user?.employeeId, performance).data?.currentCycle;
  const day = (value: Date, options: Intl.DateTimeFormatOptions) => dateFormatter(options, locale).format(value);

  const items: WeekItem[] = [];
  if (data) {
    const joined = welcomedAt ? new Date(welcomedAt) : new Date();
    items.push({
      key: "join",
      title: t("join", { company }),
      context: joined.toDateString() === new Date().toDateString() ? t("today") : day(joined, { weekday: "long", day: "numeric", month: "long" }),
      done: true,
    });
    items.push({
      key: "photo",
      title: t("photo"),
      context: data.me.photoUrl ? t("seenNow") : t("onProfile"),
      done: Boolean(data.me.photoUrl),
      action: data.me.photoUrl ? undefined : { href: firstWeekHref("photo"), label: t("addPhoto") },
    });
    items.push({
      key: "about",
      title: t("about"),
      context: data.me.hasAbout ? t("seenNow") : t("onProfile"),
      done: data.me.hasAbout,
      action: data.me.hasAbout ? undefined : { href: firstWeekHref("about"), label: t("write") },
    });
    if (performance && (manager || meeting.item) && !meeting.loading) {
      const who = manager ? firstName(manager.displayName) : null;
      items.push(
        meeting.item
          ? { key: "one-on-one", title: meeting.item.title, context: t("booked", { when: meeting.when ?? "" }), done: true, action: { href: meeting.item.href, label: t("open") } }
          : { key: "one-on-one", title: who ? t("firstOneOnOneWith", { name: who }) : t("firstOneOnOne"), context: t("inOneOnOnes"), done: false, action: { href: "/performance/one-on-ones", label: t("book") } }
      );
    }
    if (performance && cycle?.isParticipant) {
      const href = cycle.planHref ?? "/performance/goals?tab=you";
      const status = cycle.planStatus ?? "NotStarted";
      if (status === "Approved")
        items.push({
          key: "plan",
          title: t("readPlan", { year: cycle.cycleName }),
          context: cycle.reviewerName && cycle.planSince
            ? t("approvedBy", { name: firstName(cycle.reviewerName), day: day(new Date(cycle.planSince), { day: "numeric", month: "short" }) })
            : t("planApproved"),
          done: planRead,
          action: { href, label: t("open"), onOpen: onPlanRead },
        });
      else if (status === "Submitted")
        items.push({ key: "plan", title: t("plan"), context: cycle.reviewerName ? t("planSentTo", { name: cycle.reviewerName }) : t("planSent"), done: true, action: { href, label: t("open") } });
      else
        items.push({
          key: "plan",
          title: t("plan"),
          context: status === "ReturnedForChanges" ? t("planReturned") : t("planToWrite", { year: cycle.cycleName }),
          done: false,
          action: { href, label: status === "ReturnedForChanges" ? t("continue") : t("writePlan") },
        });
    }
  }
  const done = items.filter((item) => item.done).length;
  const next = items.find((item) => !item.done && item.action);

  return (
    <div className="grid gap-1">
      <div className="flex items-center gap-3">
        <span className="type-meta text-muted-foreground">{t("title")}</span>
        {items.length ? <span className="ms-auto type-meta text-muted-foreground tabular-nums">{t("count", { done, total: items.length })}</span> : null}
      </div>
      {welcome.isLoading ? (
        <div aria-label={t("loading")} className="grid gap-3 pt-2"><Skeleton className="h-12 w-full rounded-inset" /><Skeleton className="h-12 w-full rounded-inset" /></div>
      ) : welcome.error ? (
        <PageFailure error={welcome.error} size="row" title={t("failed")} onRetry={() => welcome.refetch()} />
      ) : (
        <ol className="grid">
          {items.map((item) => {
            const Icon = ITEM_ICONS[item.key] ?? Target;
            const primary = item === next;
            const row = (
              <>
                {item.done ? (
                  <span className="grid size-[22px] place-items-center justify-self-center rounded-full bg-success text-background">
                    <Check className="size-3.5" strokeWidth={2.4} aria-label={t("doneLabel")} />
                  </span>
                ) : (
                  <span aria-hidden className="grid size-9 place-items-center rounded-[11px] bg-inlay text-muted-foreground">
                    <Icon className="size-[18px]" />
                  </span>
                )}
                <span className="min-w-0">
                  <span className={cn("block text-[14.5px] font-medium text-foreground", item.done && "text-muted-foreground line-through decoration-muted-foreground/50")}>{item.title}</span>
                  <span className="block type-meta text-muted-foreground">{item.context}</span>
                </span>
              </>
            );
            return (
              <li key={item.key} className="border-t border-border first:border-t-0">
                {item.action && !primary ? (
                  <a href={item.action.href} onClick={item.action.onOpen} aria-label={`${item.title} · ${item.action.label}`}
                    className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 py-3 outline-none hover:text-primary-ink focus-visible:ring-2 focus-visible:ring-ring">
                    {row}
                    <ChevronRight aria-hidden className="size-4 text-muted-foreground rtl:rotate-180" />
                  </a>
                ) : (
                  <div className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 py-3">
                    {row}
                    {primary && item.action ? (
                      <Button asChild size="sm">
                        <a href={item.action.href} onClick={item.action.onOpen}>{item.action.label}</a>
                      </Button>
                    ) : <span />}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/** The first 1:1 in the coming weeks, from Performance's Upcoming, with its day (and time) said. */
function useFirstOneOnOne(upcoming: ReturnType<typeof useFusionUpcoming>) {
  const locale = useLocale();
  const item = upcoming.items.filter((entry) => entry.kind === "one-on-one").sort((a, b) => (a.at ?? a.date).localeCompare(b.at ?? b.date))[0];
  const loading = upcoming.modules.some((module) => module.key === "performance" && module.status === "loading");
  const when = item
    ? item.at
      ? dateFormatter({ weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }, locale).format(new Date(item.at))
      : dateFormatter({ weekday: "long", day: "numeric", month: "long" }, locale).format(new Date(`${item.date}T12:00:00`))
    : null;
  return { item, loading: loading && !item, when };
}

/**
 * The joiner's own joining tasks from HR (D-12), under the band (D-148): one strip, each task a chip that ticks when
 * pressed, until a week after they started.
 */
export function JoiningTasks() {
  const t = useTranslations("home.firstWeek");
  const api = useMemo(() => createCoreChecklistsApi(createPlatformApiClient()), []);
  const queryClient = useQueryClient();
  const mine = useApiQuery(coreChecklistQueryKeys.mine(), (signal) => api.mine(signal));
  const [busy, setBusy] = useState<string | null>(null);
  const today = new Date();
  const joining = (mine.data ?? []).find((checklist) => {
    if (checklist.kind !== "Joining") return false;
    const since = (today.getTime() - new Date(`${checklist.day}T00:00:00`).getTime()) / DAY_MS;
    return since >= 0 && since < 7;
  });
  const tasks = joining?.tasks.filter((task) => task.owner === "person") ?? [];
  if (tasks.length === 0) return null;
  const done = tasks.filter((task) => task.doneAt).length;

  const tick = async (task: ChecklistTaskDto) => {
    setBusy(task.id);
    try {
      await api.setDone(task.id, !task.doneAt);
      await queryClient.invalidateQueries({ queryKey: coreChecklistQueryKeys.all() });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="home-tasks-title" className="flex flex-wrap items-center gap-6 rounded-surface bg-card px-7 py-[22px]">
      <div className="grid min-w-0 gap-0.5">
        <h2 id="home-tasks-title" className="text-[14.5px] font-medium text-foreground">{t("tasks")}</h2>
        <p className="type-meta text-muted-foreground">{t("count", { done, total: tasks.length })}</p>
      </div>
      <ul className="ms-auto flex flex-wrap justify-end gap-2">
        {tasks.map((task) => (
          <li key={task.id}>
            <button
              type="button"
              disabled={!task.canComplete || busy === task.id}
              aria-pressed={Boolean(task.doneAt)}
              title={task.doneAt ? t("undo") : t("markDone")}
              onClick={() => void tick(task)}
              className={cn(
                "inline-flex h-[30px] items-center gap-1.5 rounded-[10px] bg-muted px-3 text-xs font-medium text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
                task.doneAt && "text-muted-foreground"
              )}
            >
              {task.doneAt ? <Check aria-hidden className="size-3.5 text-success" /> : null}
              {task.title}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
