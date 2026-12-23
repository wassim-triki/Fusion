"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Bell, CalendarDays, Clapping, ClipboardCheck, Clock, Lock, Mail, Target } from "../icons";
import { cn } from "../lib/utils";
import { Segmented } from "../choice/choice";
import { PersonAvatar } from "../components/ui/person-avatar";

export type NotificationModeValue = "required" | "on" | "off";

/** What each group sounds like, shown as one notification of it, in its kind's colour. */
const SAMPLES: Record<string, { icon: typeof Bell; well: string }> = {
  "plans-and-goals": { icon: Target, well: "bg-kind-goal/15 text-kind-goal" },
  "reviews-and-calibration": { icon: ClipboardCheck, well: "bg-kind-ask/15 text-kind-ask" },
  "one-on-ones": { icon: CalendarDays, well: "bg-kind-meeting/15 text-kind-meeting" },
  "feedback-and-praise": { icon: Clapping, well: "bg-kind-praise/15 text-kind-praise" },
  "deadline-reminders": { icon: Clock, well: "bg-warning/15 text-warning" },
  "team-and-job-changes": { icon: ArrowLeftRight, well: "bg-muted text-muted-foreground" },
};

/** A group's name in the reader's language, or the module's English when the catalogue doesn't know it. */
export function useNotificationGroupName() {
  const t = useTranslations("ds.settings.notificationModes.groups");
  return (key: string, sent: string) => (t.has(`${key}.name` as Parameters<typeof t>[0]) ? t(`${key}.name` as Parameters<typeof t>[0]) : sent);
}

/**
 * One notification topic on a settings page (B-808): its name with the choice beside it, and under them one
 * notification of the kind, so the reader sees what they're choosing about. `aside` sits at the sample's end.
 */
export function NotificationTopic({
  groupKey,
  name,
  choice,
  aside,
}: {
  groupKey: string;
  name: string;
  choice: ReactNode;
  aside?: ReactNode;
}) {
  const t = useTranslations("ds.notifications.samples");
  const sample = SAMPLES[groupKey];
  const Icon = sample?.icon ?? Bell;
  const words = t.has(groupKey as Parameters<typeof t>[0]) ? t(groupKey as Parameters<typeof t>[0]) : null;
  return (
    <li className="grid grid-cols-1 items-center gap-x-6 gap-y-2.5 border-t border-border py-4 first:border-t-0 sm:grid-cols-[minmax(0,1fr)_auto]">
      <span className="type-label font-semibold text-foreground">{name}</span>
      <span className="sm:justify-self-end">{choice}</span>
      {words || aside ? (
        <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:col-span-2">
          {words ? (
            <span className="flex max-w-full items-center gap-2.5 rounded-control bg-inlay py-2 ps-2 pe-3 type-body text-muted-foreground">
              <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-detail", sample?.well ?? "bg-muted")}>
                <Icon className="size-3.5" />
              </span>
              <span className="truncate">{words}</span>
            </span>
          ) : null}
          {aside}
        </span>
      ) : null}
    </li>
  );
}

/** The person's own email choice for a topic, or the company's lock when it's required. */
export function NotificationEmailChoice({
  name,
  email,
  locked,
  disabled,
  onChange,
}: {
  name: string;
  email: boolean;
  locked: boolean;
  disabled?: boolean;
  onChange: (email: boolean) => void;
}) {
  const t = useTranslations("ds.notifications.choice");
  if (locked)
    return (
      <span className="inline-flex h-8 items-center gap-1.5 rounded-control-sm bg-inlay px-3 type-meta-strong text-muted-foreground">
        <Lock aria-hidden className="size-3.5" />
        {t("alwaysEmailed")}
      </span>
    );
  return (
    <Segmented
      size="sm"
      label={t("emailFor", { group: name })}
      value={email ? "email" : "fusion"}
      disabled={disabled}
      onChange={(value) => onChange(value === "email")}
      options={[
        { value: "fusion", label: t("fusionOnly"), icon: <Bell /> },
        { value: "email", label: t("fusionAndEmail"), icon: <Mail /> },
      ]}
    />
  );
}

/** The company's mode for a topic: Fusion only, emailed with people choosing, or always emailed. */
export function NotificationModeChoice({
  name,
  mode,
  disabled,
  onChange,
}: {
  name: string;
  mode: NotificationModeValue;
  disabled?: boolean;
  onChange: (mode: NotificationModeValue) => void;
}) {
  const t = useTranslations("ds.notifications.choice");
  return (
    <Segmented
      size="sm"
      label={t("emailFor", { group: name })}
      value={mode}
      disabled={disabled}
      onChange={onChange}
      options={[
        { value: "off", label: t("fusionOnly"), icon: <Bell /> },
        { value: "on", label: t("peopleChoose"), icon: <Mail /> },
        { value: "required", label: t("alwaysEmail"), icon: <Lock /> },
      ]}
    />
  );
}

/** Who turned a topic's email off, as stacked faces and a count. */
export function NotificationTurnedOff({
  count,
  people,
  photos,
}: {
  count: number;
  people: ReadonlyArray<{ displayName: string; photoUrl?: string | null }>;
  photos?: ReadonlyMap<string, string>;
}) {
  const t = useTranslations("ds.notifications.choice");
  if (count === 0) return null;
  return (
    <span className="flex items-center gap-2 type-meta text-muted-foreground">
      <span className="flex" aria-label={people.map((person) => person.displayName).join(", ")}>
        {people.map((person, index) => (
          <span key={`${person.displayName}-${index}`} title={person.displayName} className={cn("rounded-full ring-2 ring-card", index > 0 && "-ms-1.5")}>
            <PersonAvatar name={person.displayName} photo={person.photoUrl ? (photos?.get(person.photoUrl) ?? null) : null} size="xs" />
          </span>
        ))}
      </span>
      {t("turnedOff", { count })}
    </span>
  );
}
