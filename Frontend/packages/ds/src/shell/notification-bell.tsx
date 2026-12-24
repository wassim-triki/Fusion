"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeftRight,
  Bell,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardCheck,
  Clapping,
  Clock,
  HeartHandshake,
  Lightbulb,
  ListChecks,
  MessagesSquare,
  PartyPopper,
  RefreshCw,
  Settings,
  Target,
  ThumbsUp,
  X,
} from "../icons";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "../lib/utils";
import { Button } from "../components/ui/button";
import { PersonAvatar } from "../components/ui/person-avatar";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover";
import { Skeleton } from "../components/ui/skeleton";
import { formatDateParts } from "../lib/dates";
import { claimChime, playChime, useChimeUnlock, useTabUnreadCount } from "./notification-arrival";
import { Segmented } from "../choice/choice";
import { Said } from "./said";

export type NotificationBellBadge = "praise" | "feedback" | "meeting" | "action" | "plan" | "review" | "reminder" | "team";

/** The four praise reactions, by the name Performance gives them. */
export type NotificationReaction = "Applause" | "Celebrate" | "Insightful" | "ThankYou";

export interface NotificationBellItem {
  id: string;
  module: string;
  /** The module's kind; the bell folds `PraiseForReport` (praise for your team) into one row per day. */
  kind?: string;
  title: string;
  context?: string | null;
  actorName?: string | null;
  /** The actor's photo address, a key into `photos`; null without one. */
  actorPhotoUrl?: string | null;
  /** The mark on the face: what kind of thing this is. */
  badge?: NotificationBellBadge | null;
  /** The praise it's about, quoted and reacted to in place. */
  praise?: { id: string; message: string; mine: readonly string[] } | null;
  /** ISO timestamp. */
  occurredAt: string;
  readAt?: string | null;
}

/** Something waiting on the person (a work item), answered in the row. */
export interface NotificationBellWaiting {
  key: string;
  title: string;
  /** A plain line under the title. */
  context?: string | null;
  /** What the person wrote with it. */
  quote?: string | null;
  /** What it is about by name (a goal), beside its button. */
  about?: string | null;
  /** ISO timestamp it has waited since. */
  since?: string | null;
  /** Opens the page it lives on; the whole card is the target. */
  onOpen?: () => void;
  personName?: string | null;
  /** A key into `photos`. */
  personPhotoUrl?: string | null;
  badge?: NotificationBellBadge | null;
  buttons: Array<{ label: string; primary?: boolean; onClick: () => void }>;
  /** Said in the row once answered ("Plan approved"). */
  done?: string | null;
}

export interface NotificationBellModule {
  key: string;
  label: string;
  status: "loading" | "ready" | "error";
}

/** Notifications that arrived since the bell loaded; a new object per arrival. */
export interface NotificationBellArrival {
  seq: number;
  /** Newest first. */
  items: NotificationBellItem[];
}

export interface NotificationBellProps {
  /** Newest first. */
  items: NotificationBellItem[];
  unreadCount: number;
  /** The modules the bell reads, each with its own load state. */
  modules: NotificationBellModule[];
  /** What waits on the person, shown first until it's answered. */
  waiting?: NotificationBellWaiting[];
  onOpenItem: (item: NotificationBellItem) => void;
  onMarkAllRead: () => void;
  /** Marks one read without opening it (a reaction given in the row). */
  onMarkRead?: (item: NotificationBellItem) => void;
  /** Adds or takes back the reader's reaction to a praise notification. */
  onReact?: (item: NotificationBellItem, reaction: NotificationReaction, add: boolean) => void;
  /** Asks a failed module again. */
  onRetry?: () => void;
  /** Rings the bell, chimes and shows a pop-up for what just arrived. */
  arrival?: NotificationBellArrival | null;
  /** The person's choices: pop-ups for arrivals, and a chime with each. Both on by default. */
  popups?: boolean;
  sound?: boolean;
  /** Photo address → displayable photo, for the faces. */
  photos?: ReadonlyMap<string, string>;
  /** Opens Settings › Notifications. */
  onOpenSettings?: () => void;
  /** Reference time for relative stamps and day sections; defaults to now. */
  now?: Date;
  className?: string;
}

/** The words of a short stamp, in one language. */
export interface StampWords {
  now: string;
  minutes: (count: number) => string;
  hours: (count: number) => string;
  yesterday: string;
}

const ENGLISH_STAMP: StampWords = {
  now: "now",
  minutes: (count) => `${count}m`,
  hours: (count) => `${count}h`,
  yesterday: "Yesterday",
};

/** Short relative stamp: "now", "12m", "3h", "Yesterday", then a date; in another language with its words and locale. */
export function relativeStamp(iso: string, now: Date, words: StampWords = ENGLISH_STAMP, locale?: string): string {
  const at = new Date(iso);
  const minutes = Math.max(0, Math.round((now.getTime() - at.getTime()) / 60_000));
  if (minutes < 1) return words.now;
  if (minutes < 60) return words.minutes(minutes);
  const hours = Math.round(minutes / 60);
  if (hours < 24 && at.getDate() === now.getDate()) return words.hours(hours);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (at.toDateString() === yesterday.toDateString()) return words.yesterday;
  return formatDateParts(
    at,
    {
      day: "numeric",
      month: "short",
      ...(at.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
    },
    "–",
    locale,
  );
}

export type NotificationDay = "today" | "week" | "earlier";

/** Which section a notification sits in, by the reader's local calendar: today, the six days before, or earlier. */
export function notificationDay(iso: string, now: Date): NotificationDay {
  const at = new Date(iso);
  if (at.toDateString() === now.toDateString()) return "today";
  const weekAgo = new Date(now);
  weekAgo.setHours(0, 0, 0, 0);
  weekAgo.setDate(weekAgo.getDate() - 6);
  return at >= weekAgo ? "week" : "earlier";
}

const BADGES: Record<NotificationBellBadge, { icon: ComponentType<{ className?: string }>; fill: string }> = {
  praise: { icon: Clapping, fill: "bg-kind-praise" },
  feedback: { icon: MessagesSquare, fill: "bg-kind-feedback" },
  meeting: { icon: CalendarDays, fill: "bg-kind-meeting" },
  action: { icon: Check, fill: "bg-kind-task" },
  plan: { icon: Target, fill: "bg-kind-goal" },
  review: { icon: ClipboardCheck, fill: "bg-kind-ask" },
  reminder: { icon: Clock, fill: "bg-warning" },
  team: { icon: ArrowLeftRight, fill: "bg-muted-foreground" },
};

const WELLS: Record<NotificationBellBadge, string> = {
  praise: "bg-kind-praise/15 text-kind-praise",
  feedback: "bg-kind-feedback/15 text-kind-feedback",
  meeting: "bg-kind-meeting/15 text-kind-meeting",
  action: "bg-kind-task/15 text-kind-task",
  plan: "bg-kind-goal/15 text-kind-goal",
  review: "bg-kind-ask/15 text-kind-ask",
  reminder: "bg-warning/15 text-warning",
  team: "bg-muted text-muted-foreground",
};

/** A person's face with the kind's solid mark on its corner; Fusion's own reminders are the kind's mark alone. */
function Face({
  name,
  photoUrl,
  badge,
  photos,
  className,
}: {
  name?: string | null;
  photoUrl?: string | null;
  badge?: NotificationBellBadge | null;
  photos?: ReadonlyMap<string, string>;
  className?: string;
}) {
  const mark = badge ? BADGES[badge] : null;
  const photo = photoUrl ? (photos?.get(photoUrl) ?? null) : null;
  if (!name) {
    const Icon = mark?.icon ?? Bell;
    return (
      <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center rounded-control-sm", WELLS[badge ?? "team"], className)}>
        <Icon className="size-4" />
      </span>
    );
  }
  return (
    <span className={cn("relative shrink-0", className)} aria-hidden>
      <PersonAvatar name={name} photo={photo} size="md" />
      {mark ? (
        <span className={cn("absolute -end-1.5 -bottom-1 grid size-[18px] place-items-center rounded-detail text-popover ring-2 ring-popover", mark.fill)}>
          <mark.icon className="size-3" />
        </span>
      ) : null}
    </span>
  );
}

const REACTIONS: Array<{ kind: NotificationReaction; icon: ComponentType<{ className?: string }>; glyph: string; mine: string }> = [
  { kind: "Applause", icon: ThumbsUp, glyph: "text-reaction-applause", mine: "border-reaction-applause/35 bg-reaction-applause/12" },
  { kind: "Celebrate", icon: PartyPopper, glyph: "text-reaction-celebrate", mine: "border-reaction-celebrate/35 bg-reaction-celebrate/12" },
  { kind: "Insightful", icon: Lightbulb, glyph: "text-reaction-insightful", mine: "border-reaction-insightful/40 bg-reaction-insightful/14" },
  { kind: "ThankYou", icon: HeartHandshake, glyph: "text-reaction-thankyou", mine: "border-reaction-thankyou/35 bg-reaction-thankyou/12" },
];

/** The four reactions as toggles; a chosen one says its name. */
function Reactions({ mine, onReact }: { mine: readonly string[]; onReact: (reaction: NotificationReaction, add: boolean) => void }) {
  const t = useTranslations("ds.notifications.reactions");
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={t("label")}>
      {REACTIONS.map(({ kind, icon: Icon, glyph, mine: chosen }) => {
        const on = mine.includes(kind);
        return (
          <button
            key={kind}
            type="button"
            // eslint-disable-next-line no-restricted-syntax -- a reaction is one toggle: you reacted or you did not
            aria-pressed={on}
            aria-label={t(kind)}
            title={t(kind)}
            onClick={(event) => {
              event.stopPropagation();
              onReact(kind, !on);
            }}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-control-sm border px-2 type-meta transition-colors duration-(--duration-fast)",
              on ? cn(chosen, "text-foreground") : "border-border text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className={cn("size-3.5", glyph)} />
            {on ? t(kind) : null}
          </button>
        );
      })}
    </div>
  );
}

const POPUP_MS = 6_000;

/**
 * The pop-up for what just arrived: one notification with its face, its words and one action (react to praise, or
 * Open), or several as one pop-up with stacked faces and Show. A thin line runs down six seconds; it waits while the
 * pointer or focus is on it.
 */
function ArrivalPopup({
  arrival,
  photos,
  onOpen,
  onShow,
  onReact,
  onDismiss,
}: {
  arrival: NotificationBellArrival;
  photos?: ReadonlyMap<string, string>;
  onOpen: (item: NotificationBellItem) => void;
  onShow: () => void;
  onReact?: (item: NotificationBellItem, reaction: NotificationReaction, add: boolean) => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("ds.notifications");
  const locale = useLocale();
  const [held, setHeld] = useState(false);
  const [mine, setMine] = useState<readonly string[]>(arrival.items[0]?.praise?.mine ?? []);
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(onDismiss, POPUP_MS);
    return () => clearTimeout(timer);
  }, [held, onDismiss, arrival.seq]);

  const single = arrival.items.length === 1 ? arrival.items[0]! : null;
  const names = [...new Set(arrival.items.map((item) => item.actorName).filter((name): name is string => Boolean(name)))];
  return createPortal(
    <div
      role="status"
      data-bottom-bar
      lang={locale}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="fixed end-4 bottom-4 z-50 flex w-96 max-w-[calc(100vw-2rem)] animate-in items-start gap-3 overflow-hidden rounded-surface border border-border bg-popover p-3.5 ps-4 shadow-overlay fade-in-0 slide-in-from-bottom-4 zoom-in-95 duration-(--duration-reveal)"
    >
      {single ? (
        <Face name={single.actorName} photoUrl={single.actorPhotoUrl} badge={single.badge} photos={photos} className="mt-0.5" />
      ) : (
        <span className="mt-0.5 flex shrink-0" aria-hidden>
          {arrival.items.slice(0, 3).map((item, index) => (
            <span key={`${item.module}:${item.id}`} className={cn("rounded-full ring-2 ring-popover", index > 0 && "-ms-2.5")}>
              <Face name={item.actorName} photoUrl={item.actorPhotoUrl} photos={photos} />
            </span>
          ))}
        </span>
      )}
      <div className="grid min-w-0 flex-1 gap-2">
        <p className="type-body text-foreground">
          {single ? single.title : t("popup.many", { count: arrival.items.length })}
          {!single && names.length > 0 ? ` ${t("popup.from", { names: new Intl.ListFormat(locale, { type: "conjunction" }).format(names) })}` : null}
        </p>
        {single?.praise ? <Said className="line-clamp-2">{single.praise.message}</Said> : null}
        {single?.praise && onReact ? (
          <Reactions
            mine={mine}
            onReact={(reaction, add) => {
              setMine((current) => (add ? [...current, reaction] : current.filter((kind) => kind !== reaction)));
              onReact(single, reaction, add);
            }}
          />
        ) : (
          <div>
            <Button size="xs" variant={single ? "default" : "outline"} onClick={() => (single ? onOpen(single) : onShow())}>
              {single ? t("popup.open") : t("popup.show")}
            </Button>
          </div>
        )}
      </div>
      <Button variant="ghost" size="icon-xs" aria-label={t("popup.dismiss")} className="text-muted-foreground" onClick={onDismiss}>
        <X className="size-4" aria-hidden />
      </Button>
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 bg-border">
        <span
          key={arrival.seq}
          className="block h-full origin-left animate-notification-timer bg-primary/70 rtl:origin-right"
          style={{ animationPlayState: held ? "paused" : "running" }}
        />
      </span>
    </div>,
    document.body,
  );
}

type Entry =
  | { type: "item"; item: NotificationBellItem }
  | { type: "team"; key: string; items: NotificationBellItem[] };

/** Praise for the reader's team folds into one entry per section, at the place of its newest. */
function entries(items: readonly NotificationBellItem[]): Entry[] {
  const out: Entry[] = [];
  const team = new Map<string, Extract<Entry, { type: "team" }>>();
  for (const item of items) {
    if (item.kind !== "PraiseForReport") {
      out.push({ type: "item", item });
      continue;
    }
    const day = item.occurredAt.slice(0, 10);
    const group = team.get(day);
    if (group) group.items.push(item);
    else {
      const created = { type: "team" as const, key: `team:${day}`, items: [item] };
      team.set(day, created);
      out.push(created);
    }
  }
  return out.map((entry) => (entry.type === "team" && entry.items.length === 1 ? { type: "item", item: entry.items[0]! } : entry));
}

/**
 * The Fusion notification bell: the unread count on the trigger and a panel with what waits on the person first,
 * answered in place, then what happened by day: today, this week, earlier. Praise is reacted to in its row, and
 * praise for the reader's team folds into one row a day. When something arrives the bell swings, chimes once across
 * open tabs and shows a pop-up in the tab in front; the tab's title and icon carry the unread count.
 */
export function NotificationBell({
  items,
  unreadCount,
  modules,
  waiting = [],
  onOpenItem,
  onMarkAllRead,
  onMarkRead,
  onReact,
  onRetry,
  arrival = null,
  popups = true,
  sound = true,
  photos,
  onOpenSettings,
  now,
  className,
}: NotificationBellProps) {
  const t = useTranslations("ds.notifications");
  const locale = useLocale();
  const stampWords: StampWords = {
    now: t("stamp.now"),
    minutes: (count) => t("stamp.minutes", { count }),
    hours: (count) => t("stamp.hours", { count }),
    yesterday: t("stamp.yesterday"),
  };
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"unread" | "all">("unread");
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  // Read while the panel is open stays in Unread until it closes, so a row never vanishes under the pointer.
  const [kept, setKept] = useState<ReadonlySet<string>>(new Set());
  const [popup, setPopup] = useState<NotificationBellArrival | null>(null);
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set());
  const handled = useRef(0);
  const reference = now ?? new Date();
  const keyOf = (item: NotificationBellItem) => `${item.module}:${item.id}`;
  const loading = items.length === 0 && waiting.length === 0 && modules.some((module) => module.status === "loading");
  const failed = modules.filter((module) => module.status === "error");
  const visible = filter === "all" ? items : items.filter((item) => !item.readAt || kept.has(keyOf(item)));
  const openWaiting = waiting.filter((entry) => !entry.done);
  const label = t("trigger", { count: unreadCount });

  useTabUnreadCount(unreadCount);
  useChimeUnlock(sound);

  useEffect(() => {
    if (!arrival || arrival.seq === handled.current) return;
    handled.current = arrival.seq;
    setFresh((current) => new Set([...current, ...arrival.items.map(keyOf)]));
    if (popups && document.visibilityState === "visible") setPopup(arrival);
    if (sound) {
      const first = arrival.items[0]!;
      void claimChime(keyOf(first)).then((mine) => {
        if (mine) playChime();
      });
    }
  }, [arrival, popups, sound]);

  const openPanel = (next: boolean) => {
    setOpen(next);
    if (next) setKept(new Set(items.filter((item) => !item.readAt).map(keyOf)));
    // Rows glow once, the first time the panel shows them.
    if (!next) {
      setFresh(new Set());
      setUnfolded(new Set());
    }
  };
  const markRead = (item: NotificationBellItem) => {
    if (!item.readAt) onMarkRead?.(item);
  };

  const row = (item: NotificationBellItem, nested = false) => {
    const unread = !item.readAt;
    const key = keyOf(item);
    return (
      <li key={key}>
        <div
          className={cn(
            "group relative flex items-start gap-3 rounded-menu px-3 py-2.5 transition-colors",
            unread && !nested ? "bg-primary-tint hover:bg-primary/15" : "hover:bg-muted",
            fresh.has(key) && "animate-notification-fresh",
          )}
        >
          <Face name={item.actorName} photoUrl={item.actorPhotoUrl} badge={item.badge} photos={photos} className="mt-0.5" />
          <div className="grid min-w-0 flex-1 gap-1.5">
            <button
              type="button"
              onClick={() => {
                openPanel(false);
                onOpenItem(item);
              }}
              className="text-start after:absolute after:inset-0 after:rounded-menu focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
            >
              <span className={cn("type-body", unread ? "text-foreground" : "text-muted-foreground")}>{item.title}</span>
            </button>
            {item.praise ? <Said className="line-clamp-2">{item.praise.message}</Said> : null}
            {item.praise && onReact ? (
              <div className="relative z-10">
                <Reactions
                  mine={item.praise.mine}
                  onReact={(reaction, add) => {
                    onReact(item, reaction, add);
                    markRead(item);
                  }}
                />
              </div>
            ) : null}
          </div>
          <time dateTime={item.occurredAt} className="shrink-0 pt-0.5 type-meta text-muted-foreground">
            {relativeStamp(item.occurredAt, reference, stampWords, locale)}
          </time>
        </div>
      </li>
    );
  };

  const team = (entry: Extract<Entry, { type: "team" }>) => {
    const unread = entry.items.some((item) => !item.readAt);
    const expanded = unfolded.has(entry.key);
    const faces = [...new Map(entry.items.map((item) => [item.actorName ?? item.id, item])).values()].slice(0, 3);
    return (
      <li key={entry.key}>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => {
            setUnfolded((current) => {
              const next = new Set(current);
              if (expanded) next.delete(entry.key);
              else next.add(entry.key);
              return next;
            });
            entry.items.forEach(markRead);
          }}
          className={cn(
            "flex w-full items-center gap-3 rounded-menu px-3 py-2.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            unread ? "bg-primary-tint hover:bg-primary/15" : "hover:bg-muted",
          )}
        >
          <span className="flex shrink-0" aria-hidden>
            {faces.map((item, index) => (
              <span key={item.id} className={cn("rounded-full ring-2 ring-popover", index > 0 && "-ms-2")}>
                <PersonAvatar name={item.actorName ?? ""} photo={item.actorPhotoUrl ? (photos?.get(item.actorPhotoUrl) ?? null) : null} size="xs" />
              </span>
            ))}
          </span>
          <span className={cn("flex-1 type-body", unread ? "text-foreground" : "text-muted-foreground")}>
            {t("teamPraise", { count: entry.items.length })}
          </span>
          <ChevronRight
            aria-hidden
            className={cn("size-4 text-muted-foreground transition-transform duration-(--duration-fast)", expanded && "rotate-90")}
          />
        </button>
        {expanded ? (
          <ul className="ms-5 animate-in border-s border-border ps-1.5 fade-in-0">{entry.items.map((item) => row(item, true))}</ul>
        ) : null}
      </li>
    );
  };

  const sections: Array<{ day: NotificationDay; entries: Entry[] }> = [];
  for (const entry of entries(visible)) {
    const first = entry.type === "item" ? entry.item : entry.items[0]!;
    const day = notificationDay(first.occurredAt, reference);
    const last = sections[sections.length - 1];
    if (last?.day === day) last.entries.push(entry);
    else sections.push({ day, entries: [entry] });
  }
  const nothing = !loading && visible.length === 0 && waiting.length === 0;

  return (
    <>
      <Popover open={open} onOpenChange={openPanel}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={label} className={cn("relative text-muted-foreground", className)}>
            <Bell
              key={arrival?.seq ?? 0}
              className={cn("size-4 origin-[50%_8%]", arrival && "animate-bell-swing")}
              aria-hidden
            />
            {unreadCount > 0 ? (
              <span
                data-testid="notification-unread-mark"
                className="absolute -top-1 -end-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 type-mark text-primary-foreground tabular-nums ring-2 ring-background"
              >
                {unreadCount > 99 ? "99+" : unreadCount}
                {arrival ? (
                  <span
                    key={arrival.seq}
                    className="absolute inset-0 animate-bell-pulse rounded-full border-2 border-primary opacity-0"
                  />
                ) : null}
              </span>
            ) : null}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          lang={locale}
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="grid max-h-[min(38rem,80vh)] w-[27rem] max-w-[calc(100vw-2rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 p-0"
        >
          <div className="flex items-center gap-1.5 ps-5 pe-3 pt-3.5 pb-2">
            <h2 className="me-auto type-section-title text-foreground">{t("title")}</h2>
            {items.length > 0 ? (
              <Segmented
                size="sm"
                label={t("show")}
                value={filter}
                onChange={setFilter}
                options={[
                  { value: "unread", label: t("unread") },
                  { value: "all", label: t("all") },
                ]}
              />
            ) : null}
            {unreadCount > 0 ? (
              <Button variant="ghost" size="icon-sm" aria-label={t("markAllRead")} title={t("markAllRead")} className="text-muted-foreground" onClick={onMarkAllRead}>
                <ListChecks className="size-4" aria-hidden />
              </Button>
            ) : null}
            {onOpenSettings ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("settings")}
                title={t("settings")}
                className="text-muted-foreground"
                onClick={() => {
                  openPanel(false);
                  onOpenSettings();
                }}
              >
                <Settings className="size-4" aria-hidden />
              </Button>
            ) : null}
          </div>

          <div className="min-h-0 overflow-y-auto px-2 pb-2.5">
            {loading ? (
              <div aria-busy className="grid gap-1 pt-2">
                {[72, 88, 64, 80].map((width, index) => (
                  <div key={width} className="flex items-start gap-3 px-3 py-2.5">
                    <Skeleton className="size-9 rounded-full" />
                    <div className="grid flex-1 gap-1.5">
                      <Skeleton className="h-3.5" style={{ width: `${width}%` }} />
                      {index === 0 ? <Skeleton className="h-7 w-36 rounded-control-sm" /> : <Skeleton className="h-3.5 w-1/3" />}
                    </div>
                  </div>
                ))}
              </div>
            ) : nothing && items.length === 0 && failed.length === 0 ? (
              <div className="grid justify-items-center gap-3 px-6 pt-8 pb-9 text-center">
                <span className="grid size-12 place-items-center rounded-control bg-inlay text-muted-foreground">
                  <Bell className="size-5" aria-hidden />
                </span>
                <p className="type-section-title text-foreground">{t("empty")}</p>
                <ul className="flex flex-wrap justify-center gap-1.5">
                  {(["plan", "feedback", "praise", "meeting", "team"] as const).map((badge) => {
                    const Icon = BADGES[badge].icon;
                    return (
                      <li key={badge} className="flex items-center gap-1.5 rounded-control-sm bg-inlay py-1 ps-1 pe-2.5 type-meta text-foreground">
                        <span className={cn("grid size-5 place-items-center rounded-detail", WELLS[badge])}>
                          <Icon className="size-3" />
                        </span>
                        {t(`lands.${badge}`)}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <>
                {waiting.length > 0 ? (
                  <section>
                    <h3 className="flex items-baseline gap-2 px-3 pt-2.5 pb-1.5 type-meta-strong text-foreground">
                      {t("waiting")}
                      {openWaiting.length > 0 ? <span className="tabular-nums">{openWaiting.length}</span> : null}
                    </h3>
                    <ul className="grid gap-0.5">
                      {waiting.map((entry) => (
                        <li key={entry.key} className={cn("group relative grid gap-3 rounded-inset p-4 transition-colors", !entry.done && "bg-inlay", !entry.done && entry.onOpen && "hover:bg-muted")}>
                          <div className="flex items-center gap-3">
                            <Face name={entry.personName} photoUrl={entry.personPhotoUrl} badge={entry.badge} photos={photos} />
                            <div className={cn("grid min-w-0 flex-1 gap-0.5", entry.done ? "text-muted-foreground" : "text-foreground")}>
                              {entry.onOpen && !entry.done ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    openPanel(false);
                                    entry.onOpen?.();
                                  }}
                                  className="text-start type-label leading-snug text-balance after:absolute after:inset-0 after:rounded-inset focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                                >
                                  {entry.title}
                                </button>
                              ) : (
                                <p className="type-label leading-snug text-balance">{entry.title}</p>
                              )}
                              {entry.context ? <p className="type-body">{entry.context}</p> : null}
                            </div>
                            {entry.since ? <time dateTime={entry.since} className="shrink-0 type-meta">{relativeStamp(entry.since, reference, stampWords, locale)}</time> : null}
                          </div>
                          {entry.quote && !entry.done ? <Said className="text-[17px] leading-snug">{entry.quote}</Said> : null}
                          {entry.done ? (
                            <p className="flex animate-in items-center gap-1.5 type-meta-strong text-success fade-in-0">
                              <Check className="size-3.5" aria-hidden />
                              {entry.done}
                            </p>
                          ) : (
                            // What it is about and its answer read as one thing.
                            <div className={cn("flex flex-wrap items-center gap-1.5", entry.about && "flex-nowrap gap-3 rounded-control bg-popover p-3")}>
                              {entry.about ? <p className="min-w-0 flex-1 type-label leading-snug text-balance text-foreground">{entry.about}</p> : null}
                              {entry.buttons.map((button) => (
                                <Button key={button.label} size={entry.about ? "sm" : "xs"} variant={button.primary ? "default" : "outline"} className="relative z-10 shrink-0" onClick={button.onClick}>
                                  {button.label}
                                </Button>
                              ))}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}
                {sections.map((section) => (
                  <section key={section.day}>
                    <h3 className="px-3 pt-3.5 pb-1.5 type-meta-strong text-muted-foreground">{t(`day.${section.day}`)}</h3>
                    <ul className="grid gap-0.5">
                      {section.entries.map((entry) => (entry.type === "team" ? team(entry) : row(entry.item)))}
                    </ul>
                  </section>
                ))}
                {visible.length === 0 && items.length > 0 && openWaiting.length === 0 ? (
                  <div className="grid justify-items-center gap-3 px-6 pt-7 pb-6 text-center">
                    <Check className="size-7 text-success" aria-hidden />
                    <p className="type-panel-title text-foreground">{t("upToDate")}</p>
                    <Button size="xs" variant="outline" onClick={() => setFilter("all")}>
                      {t("seeAll")}
                    </Button>
                  </div>
                ) : null}
              </>
            )}
            {failed.map((module) => (
              <div key={module.key} role="status" className="mx-1 mt-2 flex items-center gap-3 rounded-surface bg-inlay px-3 py-2.5">
                <span className="flex-1 type-body text-foreground">{t("moduleFailed", { module: module.label })}</span>
                {onRetry ? (
                  <Button size="xs" variant="outline" onClick={onRetry}>
                    <RefreshCw className="size-3.5" aria-hidden />
                    {t("retry")}
                  </Button>
                ) : null}
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {popup ? (
        <ArrivalPopup
          arrival={popup}
          photos={photos}
          onReact={onReact}
          onDismiss={() => setPopup(null)}
          onOpen={(item) => {
            setPopup(null);
            onOpenItem(item);
          }}
          onShow={() => {
            setPopup(null);
            openPanel(true);
          }}
        />
      ) : null}
    </>
  );
}

