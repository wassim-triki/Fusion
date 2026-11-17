"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Checkbox, DatePicker, Input, Skeleton, cn } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { AsyncButton, PageContainer, PageHeader } from "@repo/ds/shell";
import { canManageWorkforceAccess, tourStepDone, useAuth } from "@repo/auth";
import { SETUP_SPOTS } from "@/features/guide/setup-tours";
import { useTenantSummary } from "@repo/api/query";
import type { InvitationAudience, PeopleDirectoryPersonDto } from "@repo/api";
import { toast } from "sonner";
import { ArrowRight, Bell, Check, ChevronDown, Plus, Search, UserRoundPlus } from "@repo/ds/icons";
import { EmailPreview } from "@/features/settings/brand/brand-previews";
import { useProvisioningSettings } from "@/features/settings/api/use-tenant-settings";
import { useInvitationMutations, useInvitationPlan, usePeopleDirectory } from "../api/use-people-directory";
import { Monogram } from "./workforce-ui";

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
  return <section data-tour={tour} className={cn("grid content-start gap-4 rounded-surface bg-card p-6", className)}>{children}</section>;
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

/**
 * Invite your people (D-134): its own page. Who, as three cards; when; and the email as each person gets it.
 * Sending lands on People, filtered to Invited.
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
  const [who, setWho] = useState<InvitationAudience>("NotSignedIn");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState(nextMonday);
  const [time, setTime] = useState("09:00");
  const [chosen, setChosen] = useState(() => new Set<string>());
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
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
      else {
        toast.success(t("sent", { count: sent }), firstWithout
          ? {
              description: without.length === 1 ? t("oneWithoutEmail", { name: firstWithout.displayName }) : t("withoutEmail", { count: without.length }),
              action: without.length === 1
                ? { label: t("addIt"), onClick: () => router.push(`/people/${firstWithout.employeeKey}?tab=personal`) }
                : undefined,
            }
          : undefined);
      }
      router.push("/people?layout=cards&fusion=invited");
    } catch {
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
        description={company ? t("lead", { company }) : undefined}
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost"><Link href="/people">{t("cancel")}</Link></Button>
            <AsyncButton data-tour={SETUP_SPOTS.inviteSend} size="lg" pending={send.isLoading} disabled={loading || Boolean(failed) || count === 0 || laterInvalid || !counts} onClick={() => void submit()}>
              <UserRoundPlus className="size-4" aria-hidden /> {label}
            </AsyncButton>
          </div>
        }
      />

      {failed ? (
        <div className="flex flex-col items-center gap-3 rounded-surface bg-card py-14">
          <p className="type-body text-muted-foreground">{t("didNotLoad")}</p>
          <Button variant="outline" size="sm" onClick={() => { void plan.refetch(); void directory.refetch(); }}>{t("retry")}</Button>
        </div>
      ) : loading ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_520px]">
          <div className="grid content-start gap-5"><Skeleton className="h-[340px] rounded-surface" /><Skeleton className="h-28 rounded-surface" /></div>
          <Skeleton className="h-[480px] rounded-surface" />
        </div>
      ) : (
        <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1fr)_520px]">
          <div className="grid content-start gap-5">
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
                  onSelect={() => { setWho("NotSignedIn"); setAll(false); }}
                />
                <WhoCard
                  selected={who === "Managers"}
                  disabled={!counts?.managers}
                  faces={<Faces people={groups.managers} />}
                  count={counts?.managers ?? 0}
                  name={t("managers")}
                  sub={t("managersSub")}
                  onSelect={() => { setWho("Managers"); setAll(false); }}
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
                    <div className="grid max-h-64 gap-x-4 gap-y-1 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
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
                <div className={cn("grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3", all && "max-h-64 overflow-y-auto")}>
                  {(all ? reached : reached.slice(0, 6)).map((person) => <PersonLine key={person.employeeKey} person={person} />)}
                </div>
              ) : null}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 type-meta text-muted-foreground">
                {who !== "Chosen" && reached.length > 6 ? (
                  <>
                    {all ? null : <span>{t("more", { count: reached.length - 6 })}</span>}
                    <Button variant="ghost" size="sm" className="text-foreground" aria-expanded={all} onClick={() => setAll((open) => !open)}>
                      {all ? t("seeFewer") : t("seeAll", { count: reached.length })}
                      <ChevronDown className={cn("size-3.5 transition-transform", all && "rotate-180")} aria-hidden />
                    </Button>
                  </>
                ) : null}
                {firstWithout ? (
                  <span className="ms-auto flex items-center gap-2">
                    {without.length === 1 ? (
                      <>
                        <Monogram name={firstWithout.displayName} photoUrl={firstWithout.photoUrl} size="xs" />
                        {t("oneWithoutEmail", { name: firstWithout.displayName })}
                        <Button asChild variant="outline" size="sm"><Link href={`/people/${firstWithout.employeeKey}?tab=personal`}>{t("addIt")}</Link></Button>
                      </>
                    ) : (
                      <>
                        {t("withoutEmail", { count: without.length })}
                        <Button asChild variant="outline" size="sm"><Link href="/people?fusion=not-invited">{t("seeThem")}</Link></Button>
                      </>
                    )}
                  </span>
                ) : null}
              </div>
            </Card>

            <Card tour={SETUP_SPOTS.inviteWhen}>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="type-section-title">{t("when")}</h2>
                <span className="flex-1" />
                {when === "later" ? (
                  <DatePicker
                    value={date} onChange={setDate} min={localDay(new Date())}
                    time={time} onTimeChange={setTime} timeLabel={t("time")} times={TIMES}
                    aria-label={t("dateAndTime")} className="w-64"
                  />
                ) : null}
                <Segmented
                  label={t("when")}
                  value={when}
                  onChange={setWhen}
                  options={[{ value: "now", label: t("now") }, { value: "later", label: t("later") }]}
                />
              </div>
              {laterInvalid ? <p role="alert" className="type-meta text-destructive">{t("pickLater")}</p> : null}
              {counts?.scheduled.length ? (
                <ul className="grid gap-1.5">
                  {counts.scheduled.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 rounded-inset bg-inlay px-3 py-2">
                      <span className="min-w-0 flex-1 truncate type-meta">{t("plannedRow", { when: atWords(new Date(item.sendAt)), count: item.people })}</span>
                      <Button writes size="sm" variant="ghost" disabled={cancel.isLoading} onClick={() => void cancel.mutateAsync(item.id).catch(() => toast.error(t("failed")))}>
                        {t("cancelPlanned")}
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
              {remindAfter === undefined ? null : (
                <div className="flex flex-wrap items-center gap-2 type-meta text-muted-foreground">
                  <Bell className="size-4 shrink-0" aria-hidden />
                  <span>{remindAfter > 0 ? t("reminder", { count: remindAfter }) : t("noReminder")}</span>
                  <Button asChild variant="ghost" size="sm" className="ms-auto text-foreground">
                    <Link href="/settings/sign-in">{t("changeInSettings")} <ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden /></Link>
                  </Button>
                </div>
              )}
            </Card>
          </div>

          <Card className="grid-rows-[auto_1fr]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2">
              <h2 className="whitespace-nowrap type-section-title">{t("email")}</h2>
              <span className="flex-1" />
              <span className="whitespace-nowrap type-meta text-muted-foreground">{t("inTheirLanguage")}</span>
              {brand ? (
                <Segmented
                  size="sm"
                  label={t("emailLanguage")}
                  value={brand.language}
                  onChange={setLanguage}
                  options={LANGUAGES.map(([value, name]) => ({ value, label: name }))}
                />
              ) : null}
            </div>
            <div className="grid content-start gap-3.5 rounded-inset bg-inlay p-5">
              {reached[0] ? (
                <p className="flex min-w-0 items-center gap-2 border-b pb-3.5 type-meta text-muted-foreground">
                  {t("to")}
                  <Monogram name={reached[0].displayName} photoUrl={reached[0].photoUrl} size="xs" />
                  <span className="truncate text-foreground">{reached[0].displayName}</span>
                  {count > 1 ? <span className="whitespace-nowrap">{t("andMore", { count: count - 1 })}</span> : null}
                </p>
              ) : null}
              {brand ? <EmailPreview draft={brand} label={t("email")} failedLabel={t("emailFailed")} /> : <Skeleton className="h-56" />}
            </div>
          </Card>
        </div>
      )}
    </PageContainer>
  );
}
