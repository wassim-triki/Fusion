"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Button, Calendar, Checkbox, Dialog, DialogContent, DialogHeader, DialogTitle, Input, Popover, PopoverContent, PopoverTrigger, Select, SelectContent,
  SelectItem, SelectTrigger, SelectValue, Skeleton, cn,
} from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { PageContainer, PageHeader } from "@repo/ds/shell";
import { HoldButton } from "@repo/ds/moment";
import { canManageWorkforceAccess, tourStepDone, useAuth, useCompanySetup } from "@repo/auth";
import { SETUP_SPOTS } from "@/features/guide/setup-tours";
import { useTenantSummary } from "@repo/api/query";
import type { InvitationAudience, PeopleDirectoryPersonDto } from "@repo/api";
import { toast } from "@repo/ds/toast";
import { ArrowRight, CalendarIcon, Check, Plus, Search, TriangleAlert, UserRoundPlus } from "@repo/ds/icons";
import { EmailPreview } from "@/features/settings/brand/email-preview";
import { useProvisioningSettings } from "@/features/settings/api/use-tenant-settings";
import { useInvitationMutations, useInvitationPlan, usePeopleDirectory } from "../api/use-people-directory";
import { Monogram } from "./workforce-ui";
import { InvitesSent, type InvitesSentSetup } from "./invites-sent";

const TIMES = Array.from({ length: 27 }, (_, index) => {
  const minutes = 7 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});
const LANGUAGES = [["en", "English"], ["fr", "Français"], ["ar", "العربية"]] as const;
type Language = (typeof LANGUAGES)[number][0];

const localDay = (day: Date) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;

/** Next Monday, as `YYYY-MM-DD` in the viewer's own calendar. */
function nextMonday() {
  const day = new Date();
  day.setDate(day.getDate() + ((8 - day.getDay()) % 7 || 7));
  return localDay(day);
}

function Card({ className, tour, children }: { className?: string; tour?: string; children: ReactNode }) {
  return <section data-tour={tour} className={cn("grid content-start gap-4 rounded-surface bg-card p-surface", className)}>{children}</section>;
}

/** A few faces, overlapping: who an option reaches. */
function Faces({ people }: { people: PeopleDirectoryPersonDto[] }) {
  return (
    <span className="flex h-[34px] items-center">
      {people.slice(0, 5).map((person) => (
        <Monogram key={person.employeeKey} name={person.displayName} photoUrl={person.photoUrl} size="sm" className="-ms-1.5 ring-2 ring-inlay first:ms-0" />
      ))}
    </span>
  );
}

function EmptySlots() {
  return (
    <span className="flex h-[34px] items-center">
      {[0, 1, 2].map((slot) => (
        <span key={slot} className="-ms-1.5 grid size-[30px] place-items-center rounded-full border-[1.5px] border-dashed border-foreground/30 bg-inlay text-muted-foreground first:ms-0">
          {slot === 0 ? <Plus className="size-3.5" aria-hidden /> : null}
        </span>
      ))}
    </span>
  );
}

/** One answer to Who (D-134): who it reaches by face, how many, and its name. */
function WhoCard({ selected, disabled, faces, count, name, sub, onSelect }: {
  selected: boolean;
  disabled?: boolean;
  faces: ReactNode;
  count: number | null;
  name: string;
  sub: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "relative grid min-w-0 content-start gap-2 rounded-inset bg-inlay p-4 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
        selected ? "bg-primary-tint ring-[1.5px] ring-inset ring-primary/60" : "hover:bg-muted"
      )}
    >
      {selected ? (
        <span className="absolute end-3.5 top-3.5 grid size-[22px] place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="size-3.5" aria-hidden />
        </span>
      ) : null}
      {faces}
      <span className="grid gap-0.5">
        <span className="h-[34px] font-editorial text-[2rem] font-medium leading-[1.05] tabular-nums">{count ?? ""}</span>
        <span className="truncate font-editorial text-lg font-medium leading-tight">{name}</span>
      </span>
      <span className="type-meta text-muted-foreground">{sub}</span>
    </button>
  );
}

function PersonLine({ person }: { person: PeopleDirectoryPersonDto }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Monogram name={person.displayName} photoUrl={person.photoUrl} size="sm" />
      <span className="grid min-w-0">
        <b className="truncate type-label font-semibold">{person.displayName}</b>
        <small className="truncate type-meta text-muted-foreground">{person.jobTitle ?? person.unitName ?? ""}</small>
      </span>
    </span>
  );
}

/** The page before it's read (B-606): Who's three cards and its bars, then the four steps. */
export function InviteSkeleton() {
  return (
    <PageContainer width="wide" className="pb-12">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Skeleton className="h-9 w-64" />
        <div className="flex gap-2"><Skeleton className="h-10 w-20 rounded-control" /><Skeleton className="h-11 w-52 rounded-control" /></div>
      </div>
      <InviteBody />
    </PageContainer>
  );
}

function InviteBody() {
  return (
    <div aria-busy className="mx-auto grid w-full max-w-[52rem] gap-5">
      <div className="grid gap-4 rounded-surface bg-card p-surface">
        <Skeleton className="h-6 w-20" />
        <div className="grid gap-2.5 sm:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[9.5rem] rounded-inset" />)}</div>
        <div className="grid gap-2.5">{[100, 92, 80, 48, 40].map((width) => (
          <div key={width} className="grid grid-cols-[11rem_minmax(0,1fr)_2.5rem] items-center gap-3">
            <Skeleton className="h-3.5 w-28" /><Skeleton className="h-2.5 rounded-full" style={{ width: `${width}%` }} /><Skeleton className="h-3.5 w-6 justify-self-end" />
          </div>
        ))}</div>
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="grid gap-4 rounded-surface bg-card p-surface">
        <Skeleton className="h-6 w-36" />
        <div className="grid gap-6 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => (
          <div key={i} className="grid justify-items-center gap-2"><Skeleton className="size-8 rounded-full" /><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-32" /></div>
        ))}</div>
      </div>
    </div>
  );
}

/** A division of the people an answer reaches: its leader's unit, a bar against the largest, and how many. */
function Divisions({ people, everyone }: { people: PeopleDirectoryPersonDto[]; everyone: PeopleDirectoryPersonDto[] }) {
  const groups = useMemo(() => {
    const byKey = new Map(everyone.map((person) => [person.employeeKey, person]));
    // Each person under the leader just below the top of the company; the top under themselves.
    const division = (person: PeopleDirectoryPersonDto) => {
      let at = person;
      for (let depth = 0; depth < 64; depth++) {
        const up = at.manager ? byKey.get(at.manager.employeeKey) : undefined;
        if (!up || !up.manager || !byKey.has(up.manager.employeeKey)) return at;
        at = up;
      }
      return at;
    };
    const counts = new Map<string, { name: string; count: number }>();
    for (const person of people) {
      const lead = division(person);
      const name = lead.unitName ?? lead.displayName;
      counts.set(lead.employeeKey, { name, count: (counts.get(lead.employeeKey)?.count ?? 0) + 1 });
    }
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 6);
  }, [people, everyone]);
  const max = Math.max(1, ...groups.map((group) => group.count));
  return (
    <div className="grid gap-2.5">
      {groups.map((group, index) => (
        <div key={group.name} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_2.5rem] items-center gap-3 type-meta">
          <span className="truncate text-foreground">{group.name}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-inlay">
            <span className="block h-full rounded-full transition-[width] duration-500 ease-out" style={{ width: `${(group.count / max) * 100}%`, background: `var(--identity-${(index % 5) + 1})` }} />
          </span>
          <b className="text-end font-semibold tabular-nums text-foreground">{group.count}</b>
        </div>
      ))}
    </div>
  );
}

/** One step of what happens once it's sent: its number, what happens, then what it holds. */
function Step({ n, now, title, children }: { n: number; now?: boolean; title: ReactNode; children?: ReactNode }) {
  return (
    <li className="relative grid content-start justify-items-center gap-2 px-2 text-center">
      <span className={cn("relative z-[1] grid size-8 place-items-center rounded-full type-label font-bold",
        now ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground shadow-[inset_0_0_0_2px_var(--border)]")}>{n}</span>
      <b className="type-label font-semibold text-foreground">{title}</b>
      {children}
    </li>
  );
}

/**
 * Invite your people (D-134, B-606): one column. Who, as three cards, then who that is by division and whether everyone
 * can be reached; then what happens once it goes, as four steps: when, the one email (opened on demand, the name as
 * the field it is), the password, the reminder. Sending lands on People, filtered to Invited.
 */
export default function InvitePeople() {
  const t = useTranslations("people.invite");
  const locale = useLocale();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const canInvite = canManageWorkforceAccess(user);
  const plan = useInvitationPlan();
  const directory = usePeopleDirectory();
  const { send, cancel } = useInvitationMutations();
  const provisioning = useProvisioningSettings();
  const summary = useTenantSummary();
  const companySetup = useCompanySetup();
  // Sent now: the moment, then on to the guide's next step or to who's invited (B-756).
  const [moment, setMoment] = useState<{ sending: boolean; count: number; people: PeopleDirectoryPersonDto[]; setup: InvitesSentSetup | null } | null>(null);
  const [who, setWho] = useState<InvitationAudience>("NotSignedIn");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState(nextMonday);
  const [time, setTime] = useState("09:00");
  const [chosen, setChosen] = useState(() => new Set<string>());
  const [q, setQ] = useState("");
  const [seeing, setSeeing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [language, setLanguage] = useState<Language | null>(null);

  // Someone who can't invite never sees the page; People hides the way in.
  useEffect(() => {
    if (!authLoading && !canInvite) router.replace("/people");
  }, [authLoading, canInvite, router]);

  const groups = useMemo(() => {
    const people = directory.data?.people ?? [];
    const leads = new Set(people.flatMap((person) => (person.manager ? [person.manager.employeeKey] : [])));
    const open = people.filter((person) => person.signIn && person.signIn.state !== "SignsIn" && person.employeeId);
    const sendable = open.filter((person) => person.signIn?.state !== "NoEmail");
    // Like the server's audience: when joiners wait for their first day, Everyone and Managers leave them out.
    const everyone = (plan.data?.joinersOnFirstDay ?? 0) > 0 ? sendable.filter((person) => !person.startingSoon) : sendable;
    return {
      sendable,
      everyone,
      managers: everyone.filter((person) => leads.has(person.employeeKey)),
      noEmail: open.filter((person) => person.signIn?.state === "NoEmail"),
    };
  }, [directory.data, plan.data]);

  const counts = plan.data;
  const picked = groups.sendable.filter((person) => chosen.has(person.employeeId!));
  // The email is the same for everyone but the name: the preview greets the first person it goes to.
  const sample = (who === "NotSignedIn" ? groups.everyone : who === "Managers" ? groups.managers : picked)[0];
  const count = who === "NotSignedIn" ? counts?.notSignedIn ?? 0 : who === "Managers" ? counts?.managers ?? 0 : picked.length;
  const reached = who === "NotSignedIn" ? groups.everyone : who === "Managers" ? groups.managers : picked;
  const sendAt = when === "later" && date ? new Date(`${date}T${time}:00`) : null;
  const atWords = (value: Date) =>
    new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(value);
  const laterInvalid = when === "later" && (!sendAt || !Number.isFinite(sendAt.getTime()) || sendAt.getTime() <= Date.now());

  const found = useMemo(() => {
    const words = q.trim().toLowerCase();
    if (!words) return groups.sendable;
    return groups.sendable.filter((person) =>
      [person.displayName, person.unitName, person.place, person.jobTitle].some((value) => value?.toLowerCase().includes(words)));
  }, [groups.sendable, q]);

  const company = summary.data?.name ?? "";
  const brand = useMemo(() => {
    const data = summary.data;
    if (!data) return null;
    const own = data.language === "fr" || data.language === "ar" ? data.language : "en";
    return { name: data.name, color: data.brandColor ?? null, language: language ?? own, logoSrc: data.logoUrl ?? null, welcomeLine: data.welcomeLine ?? null } as const;
  }, [summary.data, language]);

  const remindAfter = provisioning.data?.provisioning.remindAfterDays;
  const without = groups.noEmail;
  const firstWithout = without[0];

  const submit = async () => {
    // Sent now, the moment opens at once and plays while they go out: no dead seconds on a big company (B-756).
    // The guide as it stands once these are out: the invite step is done whatever the read says yet.
    const steps = companySetup.guide.steps;
    const nextStep = steps.find((step) => !step.done && step.key !== "invite")?.key;
    const setup = companySetup.show && steps.length
      ? { done: steps.filter((step) => step.done || step.key === "invite").length, total: steps.length, next: nextStep ? t(`sentMoment.steps.${nextStep}`) : null }
      : null;
    if (!sendAt) setMoment({ sending: true, count, people: reached, setup });
    try {
      const result = await send.mutateAsync({
        audience: who,
        employeeIds: who === "Chosen" ? picked.map((person) => person.employeeId!) : null,
        sendAt: sendAt ? sendAt.toISOString() : null,
      });
      // Sent or planned, the setup tour's last step is done (B-514).
      tourStepDone(SETUP_SPOTS.inviteSend);
      if (result.scheduled) {
        toast.success(t("planned", { count: result.scheduled.people, when: atWords(new Date(result.scheduled.sendAt)) }));
        router.push("/people");
        return;
      }
      const sent = result.invited + result.linked;
      if (result.notSent > 0) toast.warning(t("sentSome", { count: sent, failed: result.notSent }));
      setMoment({
        sending: false,
        count: sent,
        people: reached,
        setup,
      });
    } catch {
      setMoment(null);
      toast.error(t("failed"));
    }
  };

  if (authLoading || !canInvite) return null;

  const loading = (plan.isLoading && !plan.data) || (directory.isLoading && !directory.data);
  const failed = (plan.error && !plan.data) || (directory.error && !directory.data);
  const label = !counts
    ? t("sendPlain")
    : who === "Chosen" && count === 0 ? t("choosePeople") : when === "now" ? t("send", { count }) : t("plan", { count });

  return (
    <PageContainer width="wide" className="pb-12">
      <PageHeader
        title={t("title")}
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost"><Link href="/people">{t("cancel")}</Link></Button>
            {/* Held, not clicked, like a year's launch: invitations can't be taken back (B-756). */}
            <HoldButton data-tour={SETUP_SPOTS.inviteSend} label={label} aria-label={label} title={t("holdTip")}
              icon={<UserRoundPlus className="size-4" aria-hidden />} pending={send.isLoading}
              disabled={loading || Boolean(failed) || count === 0 || laterInvalid || !counts} onHeld={() => void submit()} />
          </div>
        }
      />

      {failed ? (
        <div className="flex flex-col items-center gap-3 rounded-surface bg-card py-14">
          <p className="type-body text-muted-foreground">{t("didNotLoad")}</p>
          <Button variant="outline" size="sm" onClick={() => { void plan.refetch(); void directory.refetch(); }}>{t("retry")}</Button>
        </div>
      ) : loading ? (
        <InviteBody />
      ) : (
        <div className="mx-auto grid w-full max-w-[52rem] gap-5">
          <Card tour={SETUP_SPOTS.inviteWho}>
            <h2 className="type-section-title">{t("who")}</h2>
            {/* eslint-disable-next-line no-restricted-syntax -- each answer shows who it reaches by face and count (D-134), which OptionCards can't draw. */}
            <div role="radiogroup" aria-label={t("who")} className="grid gap-2.5 sm:grid-cols-3">
              <WhoCard
                selected={who === "NotSignedIn"}
                disabled={!counts?.notSignedIn}
                faces={<Faces people={groups.everyone} />}
                count={counts?.notSignedIn ?? 0}
                name={t("everyone")}
                sub={t("everyoneSub")}
                onSelect={() => setWho("NotSignedIn")}
              />
              <WhoCard
                selected={who === "Managers"}
                disabled={!counts?.managers}
                faces={<Faces people={groups.managers} />}
                count={counts?.managers ?? 0}
                name={t("managers")}
                sub={t("managersSub")}
                onSelect={() => setWho("Managers")}
              />
              <WhoCard
                selected={who === "Chosen"}
                faces={picked.length ? <Faces people={picked} /> : <EmptySlots />}
                count={picked.length || null}
                name={t("choose")}
                sub={t("chooseSub")}
                onSelect={() => setWho("Chosen")}
              />
            </div>

            {who === "Chosen" ? (
              <div className="grid gap-2.5">
                <div className="relative max-w-xs">
                  <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder={t("find")} aria-label={t("find")} className="ps-9" />
                </div>
                {found.length === 0 ? (
                  <p className="type-meta text-muted-foreground">{t("nobody")}</p>
                ) : (
                  <div className="grid max-h-64 gap-x-4 gap-y-1 overflow-y-auto sm:grid-cols-2">
                    {found.map((person) => {
                      const id = person.employeeId!;
                      return (
                        <label key={person.employeeKey} className="flex min-w-0 cursor-pointer items-center gap-3 rounded-nested px-2 py-1.5 hover:bg-inlay">
                          <Checkbox
                            checked={chosen.has(id)}
                            onCheckedChange={() =>
                              setChosen((current) => {
                                const next = new Set(current);
                                if (next.has(id)) next.delete(id);
                                else next.add(id);
                                return next;
                              })
                            }
                          />
                          <PersonLine person={person} />
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : reached.length ? (
              <Divisions people={reached} everyone={directory.data?.people ?? []} />
            ) : null}

            {firstWithout ? (
              <p className="flex flex-wrap items-center gap-2 type-meta text-foreground">
                <TriangleAlert className="size-4 shrink-0 text-warning" aria-hidden />
                {without.length === 1 ? t("oneWithoutEmail", { name: firstWithout.displayName }) : t("withoutEmail", { count: without.length })}
                {without.length === 1
                  ? <Button asChild variant="outline" size="sm"><Link href={`/people/${firstWithout.employeeKey}?tab=personal`}>{t("addIt")}</Link></Button>
                  : <Button asChild variant="outline" size="sm"><Link href="/people?fusion=not-invited">{t("seeThem")}</Link></Button>}
              </p>
            ) : (
              <p className="flex items-center gap-2 type-meta text-success"><Check className="size-4 shrink-0" aria-hidden />{t("allHaveEmail")}</p>
            )}
          </Card>

          <Card tour={SETUP_SPOTS.inviteWhen}>
            <h2 className="type-section-title">{t("whatHappens")}</h2>
            <ol className="relative grid gap-6 sm:grid-cols-4 sm:gap-0">
              <span aria-hidden className="absolute inset-x-[12.5%] top-4 hidden h-0.5 bg-border sm:block" />
              <Step n={1} now title={when === "now" ? t("stepNow") : sendAt && !laterInvalid ? atWords(sendAt) : t("later")}>
                <span role="group" aria-label={t("when")} className="inline-flex rounded-control bg-inlay p-0.5 type-meta">
                  {/* eslint-disable-next-line no-restricted-syntax -- Now, or Later as the calendar itself: a Segmented can't open a date picker (B-606). */}
                  <button type="button" aria-pressed={when === "now"} onClick={() => setWhen("now")}
                    className={cn("rounded-control-sm px-3 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring", when === "now" ? "bg-card font-semibold text-foreground shadow-raised" : "text-muted-foreground hover:text-foreground")}>
                    {t("now")}
                  </button>
                  <Popover open={picking} onOpenChange={setPicking}>
                    <PopoverTrigger asChild>
                      {/* eslint-disable-next-line no-restricted-syntax -- Now, or Later as the calendar itself: a Segmented can't open a date picker (B-606). */}
                      <button type="button" aria-pressed={when === "later"} aria-label={t("dateAndTime")} onClick={() => setWhen("later")}
                        className={cn("inline-flex items-center gap-1.5 rounded-control-sm px-3 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring", when === "later" ? "bg-card font-semibold text-foreground shadow-raised" : "text-muted-foreground hover:text-foreground")}>
                        <CalendarIcon className="size-3.5" aria-hidden />{t("later")}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent align="center" className="w-auto p-0">
                      <Calendar
                        mode="single"
                        autoFocus
                        selected={date ? new Date(`${date}T00:00:00`) : undefined}
                        defaultMonth={date ? new Date(`${date}T00:00:00`) : undefined}
                        disabled={{ before: new Date(new Date().setHours(0, 0, 0, 0)) }}
                        onSelect={(day) => { if (day) { setDate(localDay(day)); setWhen("later"); } }}
                      />
                      <div className="flex items-center justify-between gap-4 border-t border-border p-3">
                        <span className="type-label">{t("time")}</span>
                        <Select value={time} onValueChange={(value) => { setTime(value); setWhen("later"); }}>
                          <SelectTrigger aria-label={t("time")} className="w-28"><SelectValue /></SelectTrigger>
                          <SelectContent>{TIMES.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                    </PopoverContent>
                  </Popover>
                </span>
                {laterInvalid ? <span role="alert" className="type-meta text-destructive">{t("pickLater")}</span> : null}
              </Step>
              <Step n={2} title={t("stepArrives")}>
                <button type="button" onClick={() => setSeeing(true)} aria-label={t("seeIt")}
                  className="grid h-11 w-16 content-start gap-1 rounded-detail bg-card p-1.5 shadow-[inset_0_0_0_1px_var(--border)] outline-none transition-shadow hover:shadow-[inset_0_0_0_1.5px_var(--primary)] focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="h-1 w-2/5 rounded-full" style={{ background: brand?.color ?? "var(--primary)" }} />
                  <span className="h-1 rounded-full bg-border" /><span className="h-1 w-3/4 rounded-full bg-border" />
                  <span className="mt-0.5 h-1.5 rounded-full" style={{ background: brand?.color ?? "var(--primary)" }} />
                </button>
                <span className="type-meta text-muted-foreground">
                  {t("stepArrivesSub")} · <button type="button" onClick={() => setSeeing(true)} className="font-semibold text-primary-ink hover:underline">{t("seeIt")}</button>
                </span>
              </Step>
              <Step n={3} title={t("stepPassword")}>
                <span className="type-meta text-muted-foreground">{t("stepPasswordSub", { company })}</span>
              </Step>
              <Step n={4} title={remindAfter && remindAfter > 0 ? t("stepReminder", { count: remindAfter }) : t("stepNoReminder")}>
                <span className="type-meta text-muted-foreground">{remindAfter && remindAfter > 0 ? t("stepReminderSub") : null}</span>
                <Link href="/settings/sign-in" className="inline-flex items-center gap-1 type-meta font-semibold text-foreground hover:underline">
                  {t("changeInSettings")} <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden />
                </Link>
              </Step>
            </ol>
            {counts?.scheduled.length ? (
              <ul className="grid gap-1.5">
                {counts.scheduled.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 rounded-inset bg-inlay px-3 py-2">
                    <span className="min-w-0 flex-1 truncate type-meta">{t("plannedRow", { when: atWords(new Date(item.sendAt)), count: item.people })}</span>
                    <Button pending={cancel.isLoading} writes size="sm" variant="ghost" disabled={cancel.isLoading} onClick={() => void cancel.mutateAsync(item.id).catch(() => toast.error(t("failed")))}>
                      {t("cancelPlanned")}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>
        </div>
      )}

      {/* The one email: the same for everyone but the first name and the language (user: why show hundreds of identical ones). */}
      <Dialog open={seeing} onOpenChange={setSeeing}>
        <DialogContent className="grid max-h-[calc(100dvh-4rem)] w-[min(626px,calc(100vw-2rem))] max-w-none grid-rows-[auto_minmax(0,1fr)] gap-4 overflow-hidden p-6 sm:max-w-[626px]">
          <DialogHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pe-8">
            <DialogTitle className="type-section-title">{t("email")}</DialogTitle>
            {brand ? (
              <Segmented size="sm" label={t("emailLanguage")} value={brand.language} onChange={setLanguage}
                options={LANGUAGES.map(([value, name]) => ({ value, label: name }))} />
            ) : null}
          </DialogHeader>
          <div className="overflow-y-auto">
            {brand ? <EmailPreview draft={brand} label={t("email")} failedLabel={t("emailFailed")} short to={sample ? { first: firstName(sample.displayName), line: t("emailTo", { name: sample.displayName, others: count - 1 }) } : undefined} /> : <Skeleton className="h-56" />}
          </div>
        </DialogContent>
      </Dialog>
      {moment ? (
        <InvitesSent open sending={moment.sending} count={moment.count} people={moment.people} company={company}
          remindOn={remindAfter && remindAfter > 0 ? new Date(Date.now() + remindAfter * 86_400_000) : null}
          setup={moment.setup} without={without}
          onNext={() => window.location.assign("/")}
          onSeeInvited={() => router.push("/people?layout=cards&fusion=invited")}
          onAddEmail={(person) => router.push(`/people/${person.employeeKey}?tab=personal`)} />
      ) : null}
    </PageContainer>
  );
}

/** The first word of a name, as the email greets them. */
function firstName(displayName: string) {
  return displayName.trim().split(/\s+/)[0] ?? displayName;
}
