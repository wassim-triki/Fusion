"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Check } from "@repo/ds/icons";
import { coreChecklistQueryKeys, createCoreChecklistsApi, createPlatformApiClient, type ChecklistTaskDto, type MyWelcomeDto } from "@repo/api";
import { useApiQuery, usePhoto, useTenantSummary, type UseApiQueryResult, type useFusionUpcoming } from "@repo/api/query";
import { PageFailure, canAccessCorePeople, resolveFusionAttentionModules, useAuth } from "@repo/auth";
import { Button, PersonAvatar, Skeleton, cn } from "@repo/ds";
import { dateFormatter } from "@repo/ds/lib/dates";
import { ProgressSegments } from "@repo/ds/shell";
import { HomeCard } from "./home-card";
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

/**
 * A joiner's first week on Home (D-117, redrawn by B-516): their manager and their team's faces, then the things to
 * set up in order, each ticking itself once Fusion sees it done (a photo, a few words, a first 1:1, the plan) and
 * each opening its spot. Their own joining tasks from HR follow. Shown during the first week only.
 */
export function HomeFirstWeek({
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
  const people = canAccessCorePeople(user);
  const personHref = (key: string) => (people ? `/core/people/${encodeURIComponent(key)}` : null);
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
          action: { href, label: status === "NotStarted" ? t("writePlan") : t("continue") },
        });
    }
  }
  const done = items.filter((item) => item.done).length;

  return (
    <HomeCard
      id="home-first-week"
      size="lg"
      title={t("title")}
      link={items.length ? <ProgressSegments done={done} total={items.length} label={t("progress", { done, total: items.length })} className="[&_i]:w-[22px]" /> : undefined}
    >
      {welcome.isLoading ? (
        <div aria-label={t("loading")} className="flex items-center gap-4">
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="grid flex-1 gap-2"><Skeleton className="h-5 w-36" /><Skeleton className="h-4 w-24" /></div>
        </div>
      ) : welcome.error ? (
        <PageFailure error={welcome.error} size="row" title={t("failed")} onRetry={() => welcome.refetch()} />
      ) : (
        <>
          {manager ? (
            <Linked href={personHref(manager.employeeKey)} className="flex items-center gap-3 rounded-inset bg-inlay px-3.5 py-2.5">
              <Photo name={manager.displayName} photoUrl={manager.photoUrl} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block type-label">{t("managerIs", { name: manager.displayName })}</span>
                {data?.managerUnit ? <span className="block type-meta text-muted-foreground">{data.managerUnit}</span> : null}
              </span>
              {data?.teammates.length ? (
                <>
                  <span className="flex -space-x-1.5 rtl:space-x-reverse">
                    {data.teammates.slice(0, 5).map((person) => (
                      <span key={person.employeeKey} className="rounded-full ring-2 ring-inlay" title={person.displayName}>
                        <Photo name={person.displayName} photoUrl={person.photoUrl} size="xs" />
                      </span>
                    ))}
                  </span>
                  <span className="type-meta text-muted-foreground">{t("yourTeam")}</span>
                </>
              ) : null}
            </Linked>
          ) : null}
          <ol className="grid">
            {items.map((item, index) => (
              <li key={item.key} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-3.5 border-t border-border py-3">
                {item.done ? (
                  <span className="grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-3.5" strokeWidth={2.4} aria-label={t("doneLabel")} />
                  </span>
                ) : (
                  <span className="grid size-6 place-items-center rounded-full border-[1.5px] border-border type-meta tabular-nums text-muted-foreground">{index + 1}</span>
                )}
                <span className="min-w-0">
                  <span className={cn("block text-[0.9375rem] font-semibold", item.done && "font-normal text-muted-foreground")}>{item.title}</span>
                  <span className="block type-meta text-muted-foreground">{item.context}</span>
                </span>
                {item.action ? (
                  <Button asChild size="sm" variant="outline">
                    <a href={item.action.href} onClick={item.action.onOpen}>{item.action.label}</a>
                  </Button>
                ) : (
                  <span />
                )}
              </li>
            ))}
          </ol>
        </>
      )}
      <JoiningTasks />
    </HomeCard>
  );
}

function Linked({ href, className, children }: { href: string | null; className?: string; children: ReactNode }) {
  return href ? (
    <a href={href} className={cn("min-w-0 text-foreground hover:text-primary-ink", className)}>{children}</a>
  ) : (
    <span className={cn("min-w-0 text-foreground", className)}>{children}</span>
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

/** The joiner's own joining tasks (D-12), ticked here, until a week after they started. */
function JoiningTasks() {
  const t = useTranslations("home.firstWeek");
  const format = useFormatter();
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
    <div className="grid gap-1 border-t border-border pt-3.5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="type-meta text-muted-foreground">{t("tasks")}</p>
        <ProgressSegments done={done} total={tasks.length} label={t("progress", { done, total: tasks.length })} />
      </div>
      <ol className="grid">
        {tasks.map((task) => (
          <li key={task.id} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-4 border-t border-border py-3 first:border-t-0">
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full border-[1.5px]",
                task.doneAt ? "border-primary bg-primary text-primary-foreground" : "border-border",
              )}
            >
              {task.doneAt ? <Check className="size-3.5" strokeWidth={2.4} aria-hidden /> : null}
            </span>
            <div className="min-w-0">
              <p className={cn("type-label", task.doneAt && "text-muted-foreground line-through decoration-border")}>{task.title}</p>
              <p className="type-meta text-muted-foreground">
                {task.doneAt ? t("doneOn", { day: format.dateTime(new Date(task.doneAt), { weekday: "long" }) }) : t("by", { day: format.dateTime(new Date(`${task.dueDate}T00:00:00`), { day: "numeric", month: "short" }) })}
              </p>
            </div>
            {task.canComplete ? (
              <Button writes type="button" size="sm" variant={task.doneAt ? "ghost" : "outline"} disabled={busy === task.id} onClick={() => void tick(task)}>
                {task.doneAt ? t("undo") : t("markDone")}
              </Button>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Photo({ name, photoUrl, size }: { name: string; photoUrl: string | null; size: "xs" | "sm" | "lg" | "xl" }) {
  const photo = usePhoto(photoUrl);
  return <PersonAvatar name={name} photo={photo} size={size} />;
}
