"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { InvitationAudience, PeopleDirectoryPersonDto } from "@repo/api";
import { usePhotos, useTenantSummary } from "@repo/api/query";
import {
  Button, Calendar, Dialog, DialogContent, DialogHeader, DialogTitle, PersonAvatar, Popover, PopoverContent, PopoverTrigger, Select, SelectContent,
  SelectItem, SelectTrigger, SelectValue, Skeleton, cn,
} from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { Bell, CalendarIcon, Check, Plus, TriangleAlert, UserRoundPlus } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { HoldButton } from "@repo/ds/moment";
import { toast } from "@repo/ds/toast";
import { CompanyFaces } from "./company-faces";
import { EmailPreview } from "./email-preview";
import { INVITE_SPOTS, localDay, type Invite } from "./use-invite";

const TIMES = Array.from({ length: 27 }, (_, index) => {
  const minutes = 7 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});
const LANGUAGES = [["en", "English"], ["fr", "Français"], ["ar", "العربية"]] as const;
type Language = (typeof LANGUAGES)[number][0];

/** Held, not clicked, like a year's launch: invitations can't be taken back (B-756). The label says who it reaches. */
export function InviteSend({ invite }: { invite: Invite }) {
  const t = useTranslations("auth.invite");
  const { count } = invite;
  const label = !invite.plan ? t("sendPlain") : invite.who === "Chosen" && count === 0 ? t("choose") : invite.when === "now" ? t("send", { count }) : t("plan", { count });
  return (
    <HoldButton data-tour={INVITE_SPOTS.send} label={label} aria-label={label} icon={<UserRoundPlus className="size-4" aria-hidden />}
      pending={invite.sending} disabled={!invite.canSend} onHolding={invite.setHolding} onHeld={() => void invite.submit()} />
  );
}

/** One answer to Who: a few of the people it reaches, how many, and its name. */
function WhoCard({ selected, disabled, people, photos, count, name, onSelect }: {
  selected: boolean;
  disabled?: boolean;
  people: PeopleDirectoryPersonDto[];
  photos: ReadonlyMap<string, string>;
  count: number;
  name: string;
  onSelect: () => void;
}) {
  const edge = selected ? "ring-primary-tint" : "ring-inlay";
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "relative grid min-w-0 content-start gap-2 rounded-control bg-inlay px-4 py-3.5 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
        selected ? "bg-primary-tint ring-[1.5px] ring-inset ring-primary/60" : "hover:bg-muted",
      )}
    >
      {selected ? (
        <span className="absolute end-3.5 top-3.5 grid size-[22px] animate-in place-items-center rounded-full bg-primary text-primary-foreground duration-300 zoom-in-50">
          <Check className="size-3.5" aria-hidden />
        </span>
      ) : null}
      <span className="flex h-8 items-center">
        {people.length ? people.map((person) => (
          <PersonAvatar key={person.employeeKey} name={person.displayName} photo={person.photoUrl ? photos.get(person.photoUrl) : null} size="sm"
            className={cn("-ms-1.5 animate-in ring-2 duration-300 zoom-in-50 first:ms-0", edge)} />
        )) : [0, 1, 2].map((slot) => (
          <span key={slot} className="-ms-1.5 grid size-8 place-items-center rounded-full border-[1.5px] border-dashed border-foreground/30 text-muted-foreground first:ms-0">
            {slot === 0 ? <Plus className="size-3.5" aria-hidden /> : null}
          </span>
        ))}
      </span>
      <span className="flex min-w-0 items-baseline gap-2.5">
        {count ? <span className="font-editorial text-[1.75rem] leading-9 font-medium text-foreground">{count}</span> : null}
        <span className="truncate font-editorial text-lg leading-9 font-medium text-foreground">{name}</span>
      </span>
    </button>
  );
}

/** Five faces from across a list, not its first letters. */
const across = (people: PeopleDirectoryPersonDto[]) => {
  const stride = Math.max(1, Math.ceil(people.length / 5));
  return people.filter((_, i) => i % stride === 0).slice(0, 5);
};

/** One step of what happens once it's sent: its number, what happens, then what it holds. */
function Step({ n, now, title, children }: { n: number; now?: boolean; title: ReactNode; children?: ReactNode }) {
  return (
    <li className="relative grid content-start justify-items-center gap-2 px-2 text-center">
      <span className={cn("relative z-[1] grid size-8 place-items-center rounded-full type-label",
        now ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground shadow-[inset_0_0_0_2px_var(--border)]")}>{n}</span>
      <b className="type-label text-foreground tabular-nums">{title}</b>
      {children}
    </li>
  );
}

const THUMB = "h-11 w-16 overflow-hidden rounded-detail bg-card shadow-[inset_0_0_0_1px_var(--border)]";
const THUMB_LINK = "outline-none transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--primary)] focus-visible:ring-2 focus-visible:ring-ring";
const TOGGLE = "inline-flex items-center gap-1.5 rounded-control-sm px-3 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring";
const toggled = (on: boolean) => cn(TOGGLE, on ? "bg-card text-foreground shadow-raised" : "text-muted-foreground hover:text-foreground");

/**
 * Who, the company lit by that answer, and what happens once it goes (B-780): three cards, the faces, four steps. The
 * steps follow the pick and the date; while the send is held the line runs to the emails.
 */
export function InviteBoard({ invite }: { invite: Invite }) {
  const t = useTranslations("auth.invite");
  const locale = useLocale();
  const [picking, setPicking] = useState(false);
  const [seeing, setSeeing] = useState(false);
  const { groups, picked, who, when, count, sendAt, laterInvalid, remindOn, plan, cancel } = invite;
  const cards = useMemo(() => ({ everyone: across(groups.everyone), managers: across(groups.managers) }), [groups]);
  const newest = picked.slice(-5);
  const photos = usePhotos([...cards.everyone, ...cards.managers, ...newest].map((person) => person.photoUrl));

  if (invite.failed)
    return (
      <div className="flex flex-col items-center gap-3 py-14">
        <p className="type-body text-foreground">{t("didNotLoad")}</p>
        <Button variant="outline" size="sm" onClick={invite.retry}>{t("retry")}</Button>
      </div>
    );
  if (invite.loading) return <InviteBoardSkeleton />;

  const atWords = (value: Date) =>
    dateFormatter({ weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }, locale).format(value);
  const options: { value: InvitationAudience; name: string; people: PeopleDirectoryPersonDto[]; count: number }[] = [
    { value: "NotSignedIn", name: t("everyone"), people: cards.everyone, count: plan?.notSignedIn ?? 0 },
    { value: "Managers", name: t("managers"), people: cards.managers, count: plan?.managers ?? 0 },
    { value: "Chosen", name: t("choose"), people: newest, count: picked.length },
  ];
  const without = groups.noEmail;
  const firstWithout = without[0];

  return (
    <div className="grid gap-4">
      <div data-tour={INVITE_SPOTS.who} className="grid gap-4">
        {/* eslint-disable-next-line no-restricted-syntax -- each answer shows who it reaches by face and count (D-134), which OptionCards can't draw. */}
        <div role="radiogroup" aria-label={t("who")} className="grid gap-2.5 sm:grid-cols-3">
          {options.map((option) => (
            <WhoCard key={option.value} selected={who === option.value} disabled={option.value !== "Chosen" && !option.count}
              people={option.people} photos={photos} count={option.count} name={option.name} onSelect={() => invite.setWho(option.value)} />
          ))}
        </div>
        {groups.sendable.length ? <CompanyFaces invite={invite} /> : <p className="type-body text-foreground">{t("nobody")}</p>}
        {firstWithout ? (
          <p className="flex flex-wrap items-center gap-2 type-body text-foreground">
            <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden />
            {without.length === 1 ? t("oneWithoutEmail", { name: firstWithout.displayName }) : t("withoutEmail", { count: without.length })}
            <Button asChild variant="outline" size="sm">
              {without.length === 1
                ? <a href={`/core/people/${firstWithout.employeeKey}?tab=personal`}>{t("addIt")}</a>
                : <a href="/core/people?fusion=not-invited">{t("seeThem")}</a>}
            </Button>
          </p>
        ) : null}
      </div>

      <div data-tour={INVITE_SPOTS.when} className="grid gap-4 pt-1">
        <ol aria-label={t("whatHappens")} className="relative grid gap-6 sm:grid-cols-4 sm:gap-0">
          <span aria-hidden className="absolute inset-x-[12.5%] top-[15px] hidden h-0.5 bg-border sm:block">
            <span className={cn("block h-full origin-left bg-primary ease-linear rtl:origin-right",
              invite.holding ? "w-1/3 scale-x-100 transition-transform duration-1000" : invite.sending || invite.moment ? "w-1/3" : "w-1/3 scale-x-0 transition-transform duration-300")} />
          </span>
          <Step n={1} now title={laterInvalid ? t("later") : sendAt ? atWords(sendAt) : count ? t("stepNow", { count }) : t("stepNone")}>
            <span role="group" aria-label={t("when")} className="inline-flex rounded-control bg-inlay p-0.5 type-label">
              {/* eslint-disable-next-line no-restricted-syntax -- Now, or Later as the calendar itself: a Segmented can't open a date picker (B-606). */}
              <button type="button" aria-pressed={when === "now"} onClick={() => invite.setWhen("now")} className={toggled(when === "now")}>
                {t("now")}
              </button>
              <Popover open={picking} onOpenChange={setPicking}>
                <PopoverTrigger asChild>
                  {/* eslint-disable-next-line no-restricted-syntax -- Now, or Later as the calendar itself: a Segmented can't open a date picker (B-606). */}
                  <button type="button" aria-pressed={when === "later"} aria-label={t("dateAndTime")} onClick={() => invite.setWhen("later")} className={toggled(when === "later")}>
                    <CalendarIcon className="size-3.5" aria-hidden />{t("later")}
                  </button>
                </PopoverTrigger>
                <PopoverContent align="center" className="w-auto p-0">
                  <Calendar
                    mode="single"
                    autoFocus
                    selected={new Date(`${invite.date}T00:00:00`)}
                    defaultMonth={new Date(`${invite.date}T00:00:00`)}
                    disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }}
                    onSelect={(day) => { if (day) { invite.setDate(localDay(day)); invite.setWhen("later"); } }}
                  />
                  <div className="flex items-center justify-between gap-4 border-t border-border p-3">
                    <span className="type-label">{t("time")}</span>
                    <Select value={invite.time} onValueChange={(value) => { invite.setTime(value); invite.setWhen("later"); }}>
                      <SelectTrigger aria-label={t("time")} className="w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>{TIMES.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </PopoverContent>
              </Popover>
            </span>
            {laterInvalid ? <span role="alert" className="type-label text-destructive">{t("pickLater")}</span> : null}
          </Step>
          <Step n={2} title={t("stepArrives", { count })}>
            <button type="button" onClick={() => setSeeing(true)} aria-label={t("seeIt")} title={t("seeIt")} className={cn("grid content-start gap-1 p-1.5", THUMB, THUMB_LINK)}>
              <span className="h-1 w-2/5 rounded-full bg-primary" />
              <span className="h-1 rounded-full bg-border" /><span className="h-1 w-3/4 rounded-full bg-border" />
              <span className="mt-0.5 h-1.5 rounded-full bg-primary" />
            </button>
          </Step>
          <Step n={3} title={t("stepJoin")}>
            <span aria-hidden className={cn("grid grid-cols-[14px_1fr]", THUMB)}>
              <span className="bg-foreground/80" />
              <span className="grid content-start gap-1 p-2"><span className="size-3 rounded-full bg-primary" /><span className="h-1 rounded-full bg-border" /></span>
            </span>
          </Step>
          <Step n={4} title={remindOn ? t("stepReminder", { date: dateFormatter({ day: "numeric", month: "short" }, locale).format(remindOn) }) : t("stepNoReminder")}>
            <a href="/core/settings/sign-in" aria-label={t("changeInSettings")} title={t("changeInSettings")} className={cn("grid place-items-center text-primary-ink", THUMB, THUMB_LINK)}>
              <Bell className="size-5" aria-hidden />
            </a>
          </Step>
        </ol>
        {plan?.scheduled.length ? (
          <ul className="grid gap-1.5">
            {plan.scheduled.map((item) => (
              <li key={item.id} className="flex items-center gap-3 rounded-control bg-inlay px-4 py-2">
                <span className="min-w-0 flex-1 truncate type-body text-foreground">{t("plannedRow", { when: atWords(new Date(item.sendAt)), count: item.people })}</span>
                <Button pending={cancel.isLoading} writes size="sm" variant="ghost" disabled={cancel.isLoading} onClick={() => void cancel.mutateAsync(item.id).catch(() => toast.error(t("failed")))}>
                  {t("cancelPlanned")}
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <TheEmail invite={invite} open={seeing} onOpenChange={setSeeing} />
    </div>
  );
}

/** The one email: the same for everyone but the first name and the language, greeting the first person it goes to. */
function TheEmail({ invite, open, onOpenChange }: { invite: Invite; open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("auth.invite");
  const summary = useTenantSummary().data;
  const [language, setLanguage] = useState<Language | null>(null);
  const brand = useMemo(() => {
    if (!summary) return null;
    const own = summary.language === "fr" || summary.language === "ar" ? summary.language : "en";
    return { name: summary.name, color: summary.brandColor ?? null, language: language ?? own, logoSrc: summary.logoUrl ?? null, welcomeLine: summary.welcomeLine ?? null } as const;
  }, [summary, language]);
  const sample = invite.reached[0];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid max-h-[calc(100dvh-4rem)] w-[min(626px,calc(100vw-2rem))] max-w-none grid-rows-[auto_minmax(0,1fr)] gap-4 overflow-hidden p-6 sm:max-w-[626px]">
        <DialogHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pe-8">
          <DialogTitle className="type-section-title">{t("email")}</DialogTitle>
          {brand ? (
            <Segmented size="sm" label={t("emailLanguage")} value={brand.language} onChange={setLanguage}
              options={LANGUAGES.map(([value, name]) => ({ value, label: name }))} />
          ) : null}
        </DialogHeader>
        <div className="overflow-y-auto">
          {brand ? (
            <EmailPreview draft={brand} label={t("email")} failedLabel={t("emailFailed")} short
              to={sample ? { first: sample.displayName.trim().split(/\s+/)[0]!, line: t("emailTo", { name: sample.displayName, others: invite.count - 1 }) } : undefined} />
          ) : <Skeleton className="h-56" />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** The board before it's read, in its own shape: the cards, the faces, the four steps. */
export function InviteBoardSkeleton() {
  return (
    <div aria-busy className="grid gap-4">
      <div className="grid gap-2.5 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[104px] rounded-control" />)}</div>
      <Skeleton className="h-[330px] rounded-control" />
      <div className="grid gap-6 pt-1 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => (
        <div key={i} className="grid justify-items-center gap-2"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 w-28" /><Skeleton className="h-11 w-16 rounded-detail" /></div>
      ))}</div>
    </div>
  );
}
