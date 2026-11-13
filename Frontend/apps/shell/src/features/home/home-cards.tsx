"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useQueryClient } from "@tanstack/react-query";
import { Check, OneOnOnes, Target } from "@repo/ds/icons";
import { coreChecklistQueryKeys, createCoreChecklistsApi, createPlatformApiClient, type ChecklistTaskDto, type MyManagerDto } from "@repo/api";
import { useApiQuery, usePhoto, type UseApiQueryResult, type useFusionUpcoming } from "@repo/api/query";
import { PageFailure, canAccessCorePeople, resolveFusionAttentionModules, useAuth } from "@repo/auth";
import { Button, PersonAvatar, Skeleton, cn } from "@repo/ds";
import { dateFormatter } from "@repo/ds/lib/dates";
import { ProgressSegments } from "@repo/ds/shell";
import { HomeCard, HomeLink } from "./home-card";
import { useMyYear } from "./your-year";

const DAY_MS = 86_400_000;
const FACES = 8;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/**
 * A joiner's first week on Home (D-117): their manager, their team's faces, their first 1:1 and their plan to write, then
 * their own joining tasks, ticked here. Shown while Core HR says it's their first week; nothing for anyone else.
 */
export function HomeFirstWeek({
  query,
  upcoming,
}: {
  query: Pick<UseApiQueryResult<MyManagerDto>, "data" | "isLoading" | "error" | "refetch">;
  upcoming: ReturnType<typeof useFusionUpcoming>;
}) {
  const t = useTranslations("home.firstWeek");
  const { user } = useAuth();
  const performance = resolveFusionAttentionModules(user).includes("performance");
  if (query.data && !query.data.isFirstWeek) return null;
  const manager = query.data?.manager;
  const teammates = query.data?.teammates ?? [];
  const more = (query.data?.teammateCount ?? 0) - teammates.length;
  const people = canAccessCorePeople(user);
  const personHref = (key: string) => (people ? `/core/people/${encodeURIComponent(key)}` : null);

  return (
    <HomeCard id="home-first-week" size="lg" title={t("title")}>
      {query.isLoading ? (
        <div aria-label={t("loading")} className="flex items-center gap-4">
          <Skeleton className="size-16 shrink-0 rounded-full" />
          <div className="grid flex-1 gap-2"><Skeleton className="h-5 w-36" /><Skeleton className="h-4 w-24" /></div>
        </div>
      ) : query.error ? (
        <PageFailure error={query.error} size="row" title={t("failed")} onRetry={() => query.refetch()} />
      ) : (
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {manager ? (
            <div className="grid content-start gap-2">
              <p className="type-meta text-muted-foreground">{t("manager")}</p>
              <Linked href={personHref(manager.employeeKey)} className="flex items-center gap-3.5">
                <Photo name={manager.displayName} photoUrl={manager.photoUrl} size="xl" />
                <span className="min-w-0">
                  <span className="block break-words font-editorial text-[21px] leading-tight font-semibold">{manager.displayName}</span>
                  {manager.jobTitle ? <span className="mt-0.5 block type-body text-foreground/85">{manager.jobTitle}</span> : null}
                  {manager.unit || manager.place ? (
                    <span className="block type-meta text-muted-foreground">{[manager.unit, manager.place].filter(Boolean).join(" · ")}</span>
                  ) : null}
                </span>
              </Linked>
            </div>
          ) : (
            <p className="type-meta text-muted-foreground">{t("noManager")}</p>
          )}
          {teammates.length ? (
            <div className="grid content-start gap-2.5">
              <p className="type-meta text-muted-foreground">{t("team", { count: query.data?.teammateCount ?? teammates.length })}</p>
              <ul className="flex flex-wrap gap-x-3 gap-y-2.5">
                {teammates.slice(0, FACES).map((person) => (
                  <li key={person.employeeKey}>
                    <Linked href={personHref(person.employeeKey)} className="grid w-[60px] justify-items-center gap-1 text-center" title={[person.displayName, person.jobTitle].filter(Boolean).join(" · ")}>
                      <Photo name={person.displayName} photoUrl={person.photoUrl} size="lg" />
                      <span className="w-full truncate text-xs text-foreground">{firstName(person.displayName)}</span>
                    </Linked>
                  </li>
                ))}
                {more > 0 ? (
                  <li className="grid size-11 place-items-center rounded-full bg-inlay type-meta text-muted-foreground">+{more}</li>
                ) : null}
              </ul>
            </div>
          ) : null}
        </div>
      )}
      {performance ? (
        <ul className="grid">
          <FirstOneOnOne upcoming={upcoming} manager={manager?.displayName ?? null} />
          <YourPlan employeeId={user?.employeeId} />
        </ul>
      ) : null}
      <JoiningTasks />
    </HomeCard>
  );
}

function Linked({ href, className, title, children }: { href: string | null; className?: string; title?: string; children: ReactNode }) {
  return href ? (
    <a href={href} title={title} className={cn("min-w-0 rounded-inset text-foreground hover:text-primary-ink", className)}>{children}</a>
  ) : (
    <span title={title} className={cn("min-w-0 text-foreground", className)}>{children}</span>
  );
}

/** One step of the first week: its icon, what it is, where it stands, and the one thing to do. */
function Step({ icon, title, context, done, action }: { icon: ReactNode; title: string; context: string; done?: boolean; action?: ReactNode }) {
  return (
    <li className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3.5 border-t border-border py-3">
      <span className={cn("grid size-9 place-items-center rounded-full [&_svg]:size-[18px]", done ? "bg-primary text-primary-foreground" : "bg-inlay text-muted-foreground")}>
        {done ? <Check strokeWidth={2.4} aria-hidden /> : icon}
      </span>
      <span className="min-w-0">
        <span className="block type-label">{title}</span>
        <span className="block type-meta text-muted-foreground">{context}</span>
      </span>
      {action ?? <span />}
    </li>
  );
}

/** The first 1:1 in the coming weeks, from Performance's Upcoming: booked with its day and time, else where to book it. */
function FirstOneOnOne({ upcoming, manager }: { upcoming: ReturnType<typeof useFusionUpcoming>; manager: string | null }) {
  const t = useTranslations("home.firstWeek");
  const locale = useLocale();
  const meeting = upcoming.items.filter((item) => item.kind === "one-on-one").sort((a, b) => (a.at ?? a.date).localeCompare(b.at ?? b.date))[0];
  const loading = upcoming.modules.some((module) => module.key === "performance" && module.status === "loading");
  if (loading && !meeting) return null;
  const who = manager ? firstName(manager) : null;
  if (meeting) {
    const when = meeting.at
      ? dateFormatter({ weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }, locale).format(new Date(meeting.at))
      : dateFormatter({ weekday: "long", day: "numeric", month: "long" }, locale).format(new Date(`${meeting.date}T12:00:00`));
    return (
      <Step icon={<OneOnOnes aria-hidden />} done title={meeting.title} context={t("booked", { when })}
        action={<HomeLink href={meeting.href}>{t("open")}</HomeLink>} />
    );
  }
  return (
    <Step icon={<OneOnOnes aria-hidden />} title={who ? t("firstOneOnOneWith", { name: who }) : t("firstOneOnOne")} context={t("notBooked")}
      action={<Button asChild size="sm" variant="outline"><a href="/performance/one-on-ones">{t("book")}</a></Button>} />
  );
}

/** The joiner's plan for the year, from their own Performance summary: to write, sent, or approved. */
function YourPlan({ employeeId }: { employeeId: string | null | undefined }) {
  const t = useTranslations("home.firstWeek");
  const cycle = useMyYear(employeeId, true).data?.currentCycle;
  if (!cycle?.isParticipant) return null;
  const href = cycle.planHref ?? "/performance/goals?tab=you";
  const status = cycle.planStatus ?? "NotStarted";
  if (status === "Approved")
    return <Step icon={<Target aria-hidden />} done title={t("plan")} context={t("planApproved")} action={<HomeLink href={href}>{t("open")}</HomeLink>} />;
  if (status === "Submitted")
    return <Step icon={<Target aria-hidden />} done title={t("plan")}
      context={cycle.reviewerName ? t("planSentTo", { name: cycle.reviewerName }) : t("planSent")} action={<HomeLink href={href}>{t("open")}</HomeLink>} />;
  return (
    <Step icon={<Target aria-hidden />} title={t("plan")} context={status === "ReturnedForChanges" ? t("planReturned") : t("planToWrite", { year: cycle.cycleName })}
      action={<Button asChild size="sm"><a href={href}>{status === "NotStarted" ? t("write") : t("continue")}</a></Button>} />
  );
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

function Photo({ name, photoUrl, size }: { name: string; photoUrl: string | null; size: "sm" | "lg" | "xl" }) {
  const photo = usePhoto(photoUrl);
  return <PersonAvatar name={name} photo={photo} size={size} />;
}
