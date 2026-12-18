"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Check, Eye } from "../icons";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "../lib/utils";
import { formatDate, formatRelative, recencyOf } from "../lib/dates";
import { Button } from "../components/ui/button";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "../components/ui/breadcrumb";
import { Skeleton } from "../components/ui/skeleton";
import { PersonAvatar } from "../components/ui/person-avatar";
import { useSettingsSectionName } from "./fusion-sidebar";
import { Section } from "./section";

// ── Fusion Settings page parts (B-071 D4) ──
//
// Every settings section is one centred column: the title in Lora, who changed it last, then blocks of rows.
// A view-only reader gets the same rows with values as text, and no save bar.

/** "a minute ago" within a day, else "on 2 Sep 2026". */
export function settingsWhen(at: string, now: Date = new Date()): string {
  const date = new Date(at);
  if (now.getTime() - date.getTime() < 86_400_000) {
    const relative = formatRelative(date, now);
    return relative === "Just now" ? "just now" : relative;
  }
  return `on ${formatDate(date, { year: "always", now })}`;
}

/**
 * {@link settingsWhen} in the person's language, to end a sentence: "just now", "12 min ago", "on 2 Sep 2026" or
 * "à l’instant", "il y a 12 min", "le 2 sept. 2026".
 */
export function useSettingsWhen(): (at: string, now?: Date) => string {
  const t = useTranslations("ds.settings.when");
  const locale = useLocale();
  return (at, now = new Date()) => {
    const date = new Date(at);
    const recency = now.getTime() - date.getTime() < 86_400_000 ? recencyOf(date, now) : null;
    switch (recency?.unit) {
      case "now":
        return t("now");
      case "minutes":
        return t("minutes", { count: recency.count });
      case "hours":
        return t("hours", { count: recency.count });
      case "yesterday":
        return t("yesterday");
      default:
        return t("on", { date: formatDate(date, { year: "always", now, locale }) });
    }
  };
}

export interface SettingsLastChangeValue {
  at: string;
  actorName: string;
}

/**
 * Who changed the section last and when, or when it was set up. Nothing while neither is known. With `href` the whole
 * line opens the section's history.
 */
export function LastChange({
  change,
  setUpAt,
  href,
  now,
}: {
  change?: SettingsLastChangeValue | null;
  setUpAt?: string | null;
  href?: string;
  now?: Date;
}) {
  const t = useTranslations("ds.settings");
  const locale = useLocale();
  const when = useSettingsWhen();
  if (change) {
    const at = new Date(change.at);
    const recent = (now ?? new Date()).getTime() - at.getTime() < 86_400_000;
    const line = (
      <>
        <PersonAvatar name={change.actorName} size="xs" className="size-5 text-[8px]" />
        <span>
          {t.rich("changedBy", {
            actor: change.actorName.split(/\s+/)[0] || change.actorName,
            b: (chunks) => <span className="font-semibold text-foreground">{chunks}</span>,
          })}
        </span>
        <span aria-hidden className="text-muted-foreground/50">·</span>
        <time dateTime={change.at} className="tabular-nums">
          {recent ? when(change.at, now) : formatDate(at, { now, locale })}
        </time>
      </>
    );
    return href ? (
      <a
        lang={locale}
        href={href}
        className="group/last inline-flex items-center gap-1.5 self-start rounded-control-sm type-meta text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {line}
      </a>
    ) : (
      <p lang={locale} className="flex items-center gap-1.5 type-meta text-muted-foreground">
        {line}
      </p>
    );
  }
  if (setUpAt) {
    return (
      <p lang={locale} className="type-meta text-muted-foreground">
        {t("setUp", { when: when(setUpAt, now) })}
      </p>
    );
  }
  return null;
}

/** The quiet "View only" mark on a section a person can read but not change. */
export function ViewOnlyBadge({ className }: { className?: string }) {
  const t = useTranslations("ds.settings");
  const locale = useLocale();
  return (
    <span
      lang={locale}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-control border border-border bg-inlay px-2 py-1 type-meta text-muted-foreground",
        className,
      )}
    >
      <Eye aria-hidden className="size-3.5" />
      {t("viewOnly")}
    </span>
  );
}

/** "Saved", shown for a moment after a personal setting saves on change. */
export function SettingsSaved({ at }: { at: number | null }) {
  const t = useTranslations("ds.settings");
  const locale = useLocale();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (at === null) return;
    setVisible(true);
    const timer = window.setTimeout(() => setVisible(false), 2400);
    return () => window.clearTimeout(timer);
  }, [at]);
  return (
    <span
      lang={locale}
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-control bg-success-subtle px-2 py-1 type-meta font-semibold text-success transition-opacity duration-200",
        visible ? "opacity-100" : "opacity-0",
      )}
    >
      <Check aria-hidden className="size-3.5" />
      {visible ? t("saved") : null}
    </span>
  );
}

/** A settings page's main action; see `SettingsPageProps.action`. */
export interface SettingsAction {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  /** A setup tour's spot on the button. */
  tour?: string;
}

export interface SettingsPageProps {
  title: string;
  /** Under the title: who changed it last (or when it was set up). */
  lastChange?: SettingsLastChangeValue | null;
  setUpAt?: string | null;
  /** Under the title instead of a last change, for a section nobody here changes. */
  note?: ReactNode;
  /** The section is view-only for this person. */
  viewOnly?: boolean;
  /** Right of the title, such as `SettingsSaved`. */
  aside?: ReactNode;
  /** The page's one main action (New role, Add a job), drawn in the company's accent after `aside`. */
  action?: SettingsAction;
  /** Roles: a list beside the role it opens needs 960px. */
  wide?: boolean;
  /** Brand: the controls beside a live preview need the full width. */
  studio?: boolean;
  /** Values still loading: the title shows, the rows wait. */
  loading?: boolean;
  /** The section's own loading shape (D-121); the plain rows otherwise. */
  skeleton?: ReactNode;
  children?: ReactNode;
}

const SettingsHistoryContext = createContext<string | undefined>(undefined);

/** Where the section's change history opens, for the last change line of every page under it; a host decides. */
export function SettingsHistory({ href, children }: { href?: string; children: ReactNode }) {
  return <SettingsHistoryContext.Provider value={href}>{children}</SettingsHistoryContext.Provider>;
}

/** One settings section: title, last change, then its blocks. The frame and title render before the values. */
export function SettingsPage({ title, lastChange, setUpAt, note, viewOnly, aside, action, wide, studio, loading, skeleton, children }: SettingsPageProps) {
  const historyHref = useContext(SettingsHistoryContext);
  return (
    <div className={cn("mx-auto w-full px-6 pt-10 pb-16", studio ? "max-w-[1240px]" : wide ? "max-w-[960px]" : "max-w-[760px]")}>
      <header className="mb-10 flex items-center justify-between gap-4">
        <div data-tour={loading ? undefined : "settings.page"} className="flex min-w-0 flex-col gap-2.5">
          <h1 className="type-display">{title}</h1>
          {note ? (
            <p className="type-meta text-muted-foreground">{note}</p>
          ) : loading && !lastChange && !setUpAt ? (
            <Skeleton className="h-4 w-60" />
          ) : (
            <LastChange change={lastChange} setUpAt={setUpAt} href={historyHref} />
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {viewOnly ? <ViewOnlyBadge /> : null}
          {aside}
          {action ? (
            <Button writes data-tour={action.tour} onClick={action.onClick}>
              {action.icon}
              {action.label}
            </Button>
          ) : null}
        </div>
      </header>
      {loading ? (skeleton ?? <SettingsSkeleton />) : <div className="flex flex-col gap-10">{children}</div>}
    </div>
  );
}

/** Stable placeholders while a section's values load. */
export function SettingsSkeleton({ rows = 4 }: { rows?: number }) {
  const t = useTranslations("ds.settings");
  return (
    <div aria-busy aria-label={t("loading")} className="flex flex-col gap-3">
      <Skeleton className="h-5 w-32" />
      <div className="overflow-hidden rounded-surface bg-card">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 border-b border-border px-surface py-4 last:border-b-0">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="ms-auto h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

export interface SettingsBlockProps {
  title?: ReactNode;
  /** Beside the title, quiet: "This device", "2 on". */
  meta?: ReactNode;
  /** At the end of the title line, such as an add action. */
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** A group of related settings: one frame with its heading inside (B-225). */
export function SettingsBlock({ title, meta, action, children, className }: SettingsBlockProps) {
  return (
    <Section size="card" title={title} meta={meta} action={action} className={className}>
      {children}
    </Section>
  );
}

/** The rows of a block: one object, rows separated by hairlines. */
export function SettingsRows({ children, className }: { children: ReactNode; className?: string }) {
  return (
    // Inside a padded section the rows run edge to edge under a hairline; on their own they're a card.
    <div
      data-slot="settings-rows"
      className={cn(
        "overflow-hidden rounded-surface bg-card in-data-padded:-mx-surface in-data-padded:-mb-surface in-data-padded:rounded-none in-data-padded:border-t in-data-padded:border-border in-data-padded:bg-transparent",
        className
      )}
    >
      <div className="divide-y divide-border">{children}</div>
    </div>
  );
}

export interface SettingsRowProps {
  label: ReactNode;
  /** Only for a real constraint or consequence; never a restated label. */
  description?: ReactNode;
  /** The control, or the value as text for a view-only reader. */
  children?: ReactNode;
  /** Id of the control the label names. */
  htmlFor?: string;
  className?: string;
}

/** One setting: its label on the left, its control or value on the right. */
export function SettingsRow({ label, description, children, htmlFor, className }: SettingsRowProps) {
  const Label = htmlFor ? "label" : "div";
  return (
    <div className={cn("flex min-h-[62px] items-center gap-6 px-surface py-3", className)}>
      <Label htmlFor={htmlFor} className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="type-label font-semibold text-foreground">{label}</span>
        {description ? <span className="type-meta text-muted-foreground">{description}</span> : null}
      </Label>
      {children !== undefined ? <div className="flex shrink-0 items-center gap-2.5">{children}</div> : null}
    </div>
  );
}

/** A value read, not edited. */
export function SettingsValue({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("text-end text-sm font-semibold text-foreground", className)}>{children}</span>;
}

export interface SettingsConflict {
  /** Who saved first, and when. */
  actorName: string;
  at: string;
  /** The section they saved, as the module named it. */
  section: string;
  /** Its id, which names it in the person's language. */
  sectionId?: string;
}

export interface SettingsSaveStatusProps {
  saving: boolean;
  /** Goes up by one each time a save lands. */
  savedCount: number;
  /** The save failed for another reason: what happened, in one line. */
  error?: string | null;
  conflict?: SettingsConflict | null;
  /** Someone saved first, but who isn't known yet. */
  conflictPending?: boolean;
  onRetry: () => void;
  onReload: () => void;
}

/**
 * Compact and quiet, so a save says itself without taking the page: as wide as its words (up to sonner's width) and
 * kept to the inline-end edge, the icon on the first line in the outcome's colour, a note (Reload's reason) muted under it, Retry or Reload
 * as a text action rather than a filled button.
 */
const SAVE_TOAST = {
  // One toast id moves through saving, saved and failed, and sonner keeps an option the next call leaves out: each call
  // starts from no note and no action.
  description: undefined,
  action: undefined,
  classNames: {
    toast:
      "inset-s-auto! inset-e-0! w-fit! max-w-(--width)! items-start! gap-2! py-2.5! ps-3! pe-4! shadow-overlay! [overflow-wrap:normal]! [--toast-icon-margin-start:0px] [--toast-icon-margin-end:0px]",
    icon: "mt-px! text-muted-foreground",
    content: "gap-1! min-w-0 wrap-anywhere",
    title: "type-label text-foreground",
    description: "type-meta text-muted-foreground! text-pretty",
    success: "[&_[data-icon]]:text-success",
    error: "[&_[data-icon]]:text-destructive",
    actionButton: "-my-1! ms-3! h-7! rounded-control-sm! bg-transparent! px-2! type-label text-primary-ink! transition-colors hover:bg-inlay!",
  },
};

/**
 * For a page whose pieces save on their own (a competency, a cell): wraps each save in the same toast as
 * `SettingsSaveStatus`, "Saving…" then "Saved" once nothing is left in flight. A failure is the caller's to say.
 */
export function useSettingsSaveToast() {
  const t = useTranslations("ds.settings");
  // One toast for the whole page, whichever piece saved; it outlives the editor that closes after its save.
  const id = PIECE_SAVE_TOAST;
  const inFlight = useRef(0);
  return useCallback(
    <T,>(work: Promise<T>): Promise<T> => {
      inFlight.current += 1;
      toast.loading(t("saving"), { ...SAVE_TOAST, id });
      return work.then(
        (result) => {
          inFlight.current -= 1;
          if (inFlight.current === 0) toast.success(t("saved"), { ...SAVE_TOAST, id, duration: 1800 });
          return result;
        },
        (failure: unknown) => {
          inFlight.current -= 1;
          toast.dismiss(id);
          throw failure;
        },
      );
    },
    [t, id],
  );
}

const PIECE_SAVE_TOAST = "settings-piece-save";

/**
 * A section that saves as you go says so in one small toast of its own (B-697): "Saving…", then "Saved"; a failure
 * stays with Retry, and someone else's save stays with Reload. Draws nothing on the page.
 */
export function SettingsSaveStatus({
  saving,
  savedCount,
  error,
  conflict,
  conflictPending = false,
  onRetry,
  onReload,
}: SettingsSaveStatusProps) {
  const t = useTranslations("ds.settings");
  const when = useSettingsWhen();
  const sectionName = useSettingsSectionName();
  const id = useId();
  const conflicted = Boolean(conflict) || conflictPending;

  useEffect(() => {
    if (saving) toast.loading(t("saving"), { ...SAVE_TOAST, id });
  }, [saving, id, t]);
  useEffect(() => {
    if (savedCount > 0) toast.success(t("saved"), { ...SAVE_TOAST, id, duration: 1800 });
  }, [savedCount, id, t]);
  useEffect(() => {
    if (error) toast.error(error, { ...SAVE_TOAST, id, duration: Infinity, action: { label: t("retry"), onClick: onRetry } });
  }, [error, id, t, onRetry]);
  const conflictText = conflict
    ? t("conflictBy", {
        actor: conflict.actorName,
        section: conflict.sectionId ? sectionName({ id: conflict.sectionId, label: conflict.section }) : conflict.section,
        when: when(conflict.at),
      })
    : t("conflictSomeone");
  useEffect(() => {
    if (conflicted)
      toast.error(conflictText, { ...SAVE_TOAST, id, description: t("conflictReload"), duration: Infinity, action: { label: t("reload"), onClick: onReload } });
  }, [conflicted, conflictText, id, t, onReload]);
  // A failure or a conflict belongs to this page: it goes when the page does.
  useEffect(() => () => void toast.dismiss(id), [id]);
  return null;
}

/**
 * "Settings › Core HR › Company" in the top bar (D-119): the same breadcrumb as every other page. Settings is a link
 * (it's the shell's page, so a plain address); the steps after it have no page of their own but the last.
 */
export function SettingsBreadcrumb({ trail }: { trail: readonly string[] }) {
  const t = useTranslations("ds.settings");
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink href="/settings">{t("title")}</BreadcrumbLink>
        </BreadcrumbItem>
        {trail.map((step, index) => (
          <Fragment key={`${step}-${index}`}>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              {index === trail.length - 1 ? <BreadcrumbPage>{step}</BreadcrumbPage> : <span className="text-muted-foreground">{step}</span>}
            </BreadcrumbItem>
          </Fragment>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
