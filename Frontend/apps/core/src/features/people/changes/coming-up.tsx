"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { toast } from "@repo/ds/toast";
import Link from "next/link";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  PersonAvatar,
} from "@repo/ds";
import { StatusBadge } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import type { WorkforceChangeDto } from "@repo/api";
import { ArrowRight, Briefcase, CalendarDays, MapPin, MoreHorizontal, Network, Pencil, X } from "@repo/ds/icons";
import { useRefusal } from "@/i18n/words";
import { useCancelChange } from "./use-changes";

const first = (name: string) => name.split(" ")[0] ?? name;

/** Leave the person is on today, rather than leave still to come. */
const onLeaveNow = (change: WorkforceChangeDto) => change.kind === "Leave" && change.status === "InEffect";

/** A change dated today has already applied; it stays listed only so it can still be undone today. */
const appliedToday = (change: WorkforceChangeDto) => change.kind !== "Leave" && change.status === "InEffect";

/**
 * The day a change is about: the last day for an end of employment, the return day for leave already under way, the
 * first day otherwise.
 */
export function changeDay(change: WorkforceChangeDto): string {
  if (onLeaveNow(change)) return change.back ?? change.effectiveDate;
  return change.kind === "EndEmployment" && change.details.lastDay ? change.details.lastDay : change.effectiveDate;
}

/** One line naming what a change does, in the words the chart, profile and People share. */
export function useDescribeChange() {
  const t = useTranslations("changes.coming");
  const format = useFormat();
  return (change: WorkforceChangeDto): string => {
    const d = change.details;
    if (change.kind === "Leave") {
      const type = d.leaveType ?? t("leaveGeneric");
      const lower = type.toLocaleLowerCase();
      if (onLeaveNow(change)) return change.back ? t("leaveBack", { type: lower }) : t("leaveNowOpen", { type: lower });
      return change.lastDay ? t("leaveUntil", { type, until: format.date(change.lastDay) }) : t("leaveOpen", { type });
    }
    if (change.kind === "EndEmployment") return t("leaves", { date: format.date(changeDay(change)) });
    if (change.kind === "Join") {
      if (d.managerTo) return d.isHire ? t("joins", { manager: d.managerTo.displayName }) : t("startsAgain", { manager: d.managerTo.displayName });
      return t("joinsUnit", { unit: d.unitTo ?? "" });
    }
    if (d.managerChanged && d.managerTo) return t("movesTo", { manager: d.managerTo.displayName });
    if (d.managerChanged && d.managerFrom) return t("noManager", { manager: d.managerFrom.displayName });
    if (d.titleChanged && d.titleTo) return t("becomes", { title: d.titleTo });
    if (d.unitChanged && d.unitTo) return t("movesUnit", { unit: d.unitTo });
    return t("relocates", { location: d.locationTo ?? "" });
  };
}

/** The short badge on People rows and chart cards: same words and colours everywhere. */
export function ChangeBadge({ change }: { change: WorkforceChangeDto }) {
  const t = useTranslations("changes.badge");
  const format = useFormat();
  const date = format.date(changeDay(change));
  if (change.kind === "Leave") {
    if (!onLeaveNow(change)) return <StatusBadge tone="neutral">{t("leaveFrom", { date })}</StatusBadge>;
    return <StatusBadge tone="info" dot>{change.back ? t("onLeave", { date }) : t("onLeaveOpen")}</StatusBadge>;
  }
  if (change.kind === "EndEmployment") return <StatusBadge tone="danger" dot>{t("leaves", { date })}</StatusBadge>;
  if (appliedToday(change)) {
    const words = change.kind === "Join" ? t("joinedToday") : change.details.managerChanged ? t("movedToday") : t("changedToday");
    return <StatusBadge tone="success" dot>{words}</StatusBadge>;
  }
  if (change.kind === "Join") return <StatusBadge tone="info" dot>{t("joins", { date })}</StatusBadge>;
  return <StatusBadge tone="warning" dot>{change.details.managerChanged ? t("moves", { date }) : t("changes", { date })}</StatusBadge>;
}

export function CalendarTile({ date }: { date: string }) {
  const format = useFormat();
  return (
    <div className="grid w-14 shrink-0 justify-items-center rounded-control bg-inlay py-1.5">
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-primary-ink">{format.parts(date, { month: "short" })}</span>
      <span className="text-[22px] font-semibold leading-tight tabular-nums">{format.parts(date, { day: "numeric" })}</span>
    </div>
  );
}

/** What a change moves, as label, before and after; a part with no "before" (a join) shows only where it goes. */
function useChangeMap() {
  const t = useTranslations("changes.coming");
  const tf = useTranslations("changes.facts");
  const format = useFormat();
  return (change: WorkforceChangeDto): { key: string; label: string; from?: string | null; to: ReactNode }[] => {
    const d = change.details;
    if (change.kind === "Leave") {
      const from = format.date(change.effectiveDate);
      const words = onLeaveNow(change)
        ? change.lastDay ? t("leaveSince", { from, until: format.date(change.lastDay) }) : t("leaveSinceOpen", { from })
        : change.lastDay && change.back
          ? t("leaveDates", { from, until: format.date(change.lastDay), back: format.date(change.back) })
          : t("leaveFromOpen", { from });
      return [{ key: "leave", label: d.leaveType ?? t("leaveGeneric"), to: words }];
    }
    const rows: { key: string; label: string; from?: string | null; to: ReactNode }[] = [];
    if (change.kind === "EndEmployment") {
      rows.push({ key: "last", label: tf("lastDay"), to: format.date(changeDay(change), { weekday: true }) });
      if (d.reassigned?.length) rows.push({ key: "reports", label: tf("reports"), to: t("reportsMove", { count: d.reassigned.length }) });
      return rows;
    }
    const join = change.kind === "Join";
    if (d.managerChanged && !join) rows.push({ key: "manager", label: tf("reportsTo"), from: join ? undefined : d.managerFrom?.displayName ?? tf("none"), to: d.managerTo?.displayName ?? tf("none") });
    if (d.titleChanged || (join && d.titleTo)) rows.push({ key: "title", label: tf("title"), from: join ? undefined : d.titleFrom, to: d.titleTo ?? tf("none") });
    if (d.unitChanged || (join && d.unitTo)) rows.push({ key: "unit", label: tf("unit"), from: join ? undefined : d.unitFrom, to: d.unitTo ?? tf("none") });
    if (d.locationChanged || (join && d.locationTo)) rows.push({ key: "place", label: tf("location"), from: join ? undefined : d.locationFrom ?? tf("none"), to: d.locationTo ?? tf("none") });
    if (d.teamOutcome && d.teamCount > 0) {
      rows.push({
        key: "team",
        label: tf("team"),
        to: d.teamOutcome === "Along"
          ? t("teamAlong", { count: d.teamCount })
          : t("teamStays", { count: d.teamCount, manager: d.teamManager?.displayName ?? "" }),
      });
    }
    return rows;
  };
}

/**
 * A coming change (D-144): its date, what it moves from → to, who planned it, and a link that opens the page on its
 * date. Edit and Cancel sit in its ⋯ while it can still be taken back. `compact` is the chart panel's version.
 */
export function ComingUpCard({
  change, canChange, onEdit, action, seeHref, compact = false,
}: {
  change: WorkforceChangeDto;
  /** Whether the viewer may cancel or edit this change at all (the server decides the rest). */
  canChange: boolean;
  onEdit?: (change: WorkforceChangeDto) => void;
  /** Replaces the ⋯ menu. */
  action?: ReactNode;
  /** The person's page on the change's date. */
  seeHref?: string;
  compact?: boolean;
}) {
  const t = useTranslations("changes.coming");
  const describe = useDescribeChange();
  const map = useChangeMap();
  const format = useFormat();
  const [cancelling, setCancelling] = useState(false);
  const leave = change.kind === "Leave";
  // Leave is changed while it stands, cancelled before it starts and ended early once it has.
  const editLabel = leave ? (change.canCancel ? t("changeLeave") : t("endEarly")) : t("edit");
  const canEditIt = canChange && change.canEdit && Boolean(onEdit) && (leave || change.canCancel);
  const canCancelIt = canChange && change.canCancel;
  const day = changeDay(change);

  if (compact) {
    return (
      <div className="grid gap-3">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5">
          <CalendarTile date={day} />
          <div className="min-w-0">
            <h4 className="flex flex-wrap items-center gap-2 type-label font-semibold">
              {describe(change)}
              {appliedToday(change) && change.kind !== "EndEmployment" ? <StatusBadge tone="success">{t("inEffect")}</StatusBadge> : null}
            </h4>
            <p className="mt-0.5 type-meta text-muted-foreground">
              {change.details.teamOutcome === "Along" && change.details.teamCount ? `${t("teamAlong", { count: change.details.teamCount })} · ` : ""}
              {change.createdBy ? t("by", { name: change.createdBy, date: format.date(change.createdAt) }) : null}
              {change.throughAssistant ? ` · ${t("throughAssistant")}` : null}
            </p>
          </div>
        </div>
        {canEditIt || canCancelIt ? (
          <div className="flex gap-2">
            {canEditIt ? <Button writes type="button" size="sm" variant="outline" onClick={() => onEdit!(change)}>{editLabel}</Button> : null}
            {canCancelIt ? <Button type="button" size="sm" variant="ghost" onClick={() => setCancelling(true)}>{leave ? t("cancelLeave") : t("cancel")}</Button> : null}
          </div>
        ) : null}
        {cancelling ? <CancelChangeDialog change={change} onClose={() => setCancelling(false)} /> : null}
      </div>
    );
  }

  const rows = map(change);
  const settled = appliedToday(change) && !leave;
  const d = change.details;
  const menu = action ?? (canEditIt || canCancelIt ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button writes type="button" size="icon-sm" variant="ghost" aria-label={t("more")}>
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {canEditIt ? <DropdownMenuItem onSelect={() => onEdit!(change)}><Pencil className="size-4" /> {editLabel}</DropdownMenuItem> : null}
                {canCancelIt ? (
                  <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setCancelling(true)}>
                    <X className="size-4" /> {leave ? t("cancelLeave") : t("cancel")}
                  </DropdownMenuItem>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null);

  // A joining in effect today is a welcome, not a pending change: who they joined, and the job, unit and place.
  if (settled && change.kind === "Join") {
    const facts = [
      d.titleTo ? { key: "title", icon: <Briefcase aria-hidden />, text: d.titleTo } : null,
      d.unitTo ? { key: "unit", icon: <Network aria-hidden />, text: d.unitTo } : null,
      d.locationTo ? { key: "place", icon: <MapPin aria-hidden />, text: d.locationTo } : null,
    ].filter((fact) => fact !== null);
    return (
      <div className="grid gap-4">
        <div className="flex items-center gap-2">
          <StatusBadge tone="success">{t("inEffect")}</StatusBadge>
          <span className="type-meta text-muted-foreground">{format.date(day, { weekday: true })}</span>
          <span className="ms-auto">{menu}</span>
        </div>
        <div className="flex items-center gap-3.5">
          <span className="flex shrink-0 items-center">
            {d.managerTo ? <PersonAvatar name={d.managerTo.displayName} size="md" className="ring-2 ring-card" /> : null}
            <span aria-hidden className="h-0.5 w-4 bg-success" />
            <PersonAvatar name={change.person.displayName} size="md" className="ring-2 ring-success" />
          </span>
          <h4 className="min-w-0 font-editorial text-lg leading-snug text-foreground">{d.managerTo && d.isHire ? t("joined", { manager: d.managerTo.displayName }) : describe(change)}</h4>
        </div>
        {facts.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {facts.map((fact) => (
              <li key={fact.key} className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-inlay px-2.5 py-1 type-meta text-foreground [&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
                {fact.icon}<span className="truncate">{fact.text}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {change.createdBy ? (
          <p className="type-meta text-muted-foreground">
            {t("by", { name: change.createdBy, date: format.date(change.createdAt) })}
            {change.throughAssistant ? ` · ${t("throughAssistant")}` : null}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <time dateTime={day} className="inline-flex items-center gap-2 type-control-strong text-foreground">
              <CalendarDays className="size-4 shrink-0" aria-hidden />
              {format.date(day, { weekday: true })}
            </time>
            {settled ? <StatusBadge tone="success">{t("inEffect")}</StatusBadge> : null}
          </div>
          <h3 className="type-panel-title text-foreground [overflow-wrap:anywhere]">{describe(change)}</h3>
        </div>
        {menu}
      </div>
      {rows.length > 0 ? (
        <dl className="divide-y divide-border rounded-control bg-inlay px-3">
          {rows.map((row) => (
            <div key={row.key} className="grid gap-1 py-2.5">
              <dt className="type-control-strong text-foreground">{row.label}</dt>
              <dd className="type-body text-foreground [overflow-wrap:anywhere]">
                {row.from ? (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.25fr)] items-start gap-2">
                    <bdi className="text-muted-foreground">{row.from}</bdi>
                    <ArrowRight className="mt-0.5 size-4 text-muted-foreground" aria-hidden />
                    <b><bdi>{row.to}</bdi></b>
                  </div>
                ) : row.to}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {change.createdBy || (seeHref && !settled) ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {change.createdBy ? (
            <p className="flex min-w-0 items-center gap-2 type-control text-foreground">
              <PersonAvatar name={change.createdBy} size="xs" />
              <span className="[overflow-wrap:anywhere]">
                {settled ? t("by", { name: change.createdBy, date: format.date(change.createdAt) }) : t("planned", { name: change.createdBy })}
                {change.throughAssistant ? ` ${t("throughAssistant")}` : null}
              </span>
            </p>
          ) : null}
          {seeHref && !settled ? (
            <Button asChild size="sm" variant="link" className="ms-auto h-auto min-h-control-sm min-w-0 whitespace-normal px-0 py-1 text-end text-primary-ink [overflow-wrap:anywhere]">
              <Link href={seeHref}>{t("see", { name: first(change.person.displayName), date: format.date(day) })}</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
      {cancelling ? <CancelChangeDialog change={change} onClose={() => setCancelling(false)} /> : null}
    </div>
  );
}

/** Cancel names what stays, never "Are you sure?". */
export function CancelChangeDialog({ change, onClose }: { change: WorkforceChangeDto; onClose: () => void }) {
  const t = useTranslations("changes.cancel");
  const format = useFormat();
  const refusal = useRefusal();
  const cancel = useCancelChange();
  const d = change.details;
  const name = change.person.displayName;
  const date = format.date(changeDay(change));
  const leave = change.kind === "Leave";
  const title = leave ? t("leave", { name, date })
    : change.kind === "EndEmployment" ? t("end", { name })
    : change.kind === "Join" ? t("join", { name, date })
    : d.managerChanged ? t("move", { name, date })
    : t("change", { name, date });
  const stays = leave ? t("leaveStays", { name: first(name) })
    : change.kind === "EndEmployment" ? t("staysEmployed", { name: first(name) })
    : change.kind === "Join" ? (d.isHire ? t("notHired", { name }) : t("notStarting", { name: first(name) }))
    : d.managerChanged && d.managerFrom
      ? d.teamOutcome === "Stays" && d.teamCount
        ? t("teamStaysWith", { name: first(name), count: d.teamCount, manager: d.managerFrom.displayName })
        : t("staysWith", { name: first(name), manager: d.managerFrom.displayName })
      : t("staysAs", { name: first(name), title: d.titleFrom ?? "", unit: d.unitFrom ?? "" });
  const confirm = async () => {
    try {
      await cancel.mutateAsync(change.id);
      toast.success(t("done"));
      onClose();
    } catch (caught) {
      toast.error(refusal(caught, t("failed")));
    }
  };
  return (
    <AlertDialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{stays}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{leave ? t("keepLeave") : t("keep")}</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            disabled={cancel.isLoading}
            onClick={(event) => { event.preventDefault(); void confirm(); }}
          >
            {leave ? t("confirmLeave") : t("confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
