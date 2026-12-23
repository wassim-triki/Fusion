"use client";

import { Fragment, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import { ArrowRight, Briefcase, CircleCheck, HelpCircle, Home, LogOut, MapPin, Network, ShieldCheck, TreePalm, UserRound, type IconComponent } from "@repo/ds/icons";
import { type ChangeApprovalType, type ChangeRequestActorRef, type FusionSettingsSection } from "@repo/api";
import { Button, Switch, cn } from "@repo/ds";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import { useRefusal } from "@/i18n/words";
import { useApprovalSettings, useUpdateApprovals } from "@/features/people/changes/use-changes";
import { usePeopleDirectory } from "@/features/people/api/use-people-directory";
import { PageFailure } from "@repo/auth";
import { PersonFace } from "../../people/components/workforce-ui";
import { ApprovalsSkeleton } from "../section-skeletons";

/** The drawing's order: a person's job first, their own home address last. */
const KINDS: readonly ChangeApprovalType[] = ["job", "manager", "place", "leaving", "leave", "homeAddress"];
const ROLES_PATH = "/settings/roles";
const ICONS: Record<ChangeApprovalType, IconComponent> = {
  job: Briefcase, manager: Network, place: MapPin, leaving: LogOut, leave: TreePalm, homeAddress: Home,
};

type State = "waits" | "applies";

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** A step of the path, each one a badge; the approval, the step a choice adds, in the brand's tint. */
function Step({ children, tone }: { children: ReactNode; tone?: "on" | "warn" }) {
  return (
    <span
      className={cn(
        "inline-flex h-[30px] shrink-0 items-center gap-[7px] whitespace-nowrap rounded-full ps-1.5 pe-3 type-meta font-semibold",
        tone === "on" ? "bg-primary-tint text-primary-ink"
          : tone === "warn" ? "border-[1.5px] border-warning text-warning"
          : "bg-inlay text-muted-foreground"
      )}
    >
      {children}
    </span>
  );
}

function Faces({ people, size }: { people: ChangeRequestActorRef[]; size: string }) {
  return (
    <span className="flex shrink-0">
      {people.map((person, index) => (
        <PersonFace key={`${person.displayName}-${index}`} employeeId={person.employeeId} name={person.displayName} size="xs" className={cn(size, "ring-2 ring-card", index > 0 && "-ms-1.5")} />
      ))}
    </span>
  );
}

/**
 * Settings › Changes and approvals (D-138): who approves on top, by face and name, with where that comes from (Roles);
 * each kind of change as its path, who asks, who approves when it waits, then that it applies, beside a two-way choice.
 * HR's own changes never wait.
 */
export function ApprovalsSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("changes.approvals");
  const locale = useLocale();
  const refusal = useRefusal();
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const query = useApprovalSettings();
  const update = useUpdateApprovals();
  const directory = usePeopleDirectory();
  const jobs = useMemo(
    () => new Map((directory.data?.people ?? []).map((person) => [person.employeeKey.replace(/^E-/, "").toLowerCase(), person.jobTitle])),
    [directory.data]
  );

  if (query.error && !query.data) {
    return <SettingsPage title={title}><PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} /></SettingsPage>;
  }
  if (!query.data) return <SettingsPage title={title} lastChange={section.lastChange} setUpAt={section.setUpAt} studio loading skeleton={<ApprovalsSkeleton />} />;

  const required = new Set(query.data.types.filter((type) => type.required).map((type) => type.type));
  const approvers = query.data.approvers;
  const nobody = approvers.length === 0;
  const jobOf = (person: ChangeRequestActorRef) => (person.employeeId ? jobs.get(person.employeeId.replace(/-/g, "").toLowerCase()) ?? null : null);
  const names = new Intl.ListFormat(locale, { type: "disjunction" }).format(approvers.map((person) => first(person.displayName)));

  const choose = async (type: ChangeApprovalType, state: State) => {
    const next = KINDS.filter((item) => (item === type ? state === "waits" : required.has(item)));
    try {
      await update.mutateAsync(next);
      toast.success(t(state === "waits" ? "nowWaits" : "nowApplies", { kind: t(`type.${type}`) }));
    } catch (caught) {
      toast.error(refusal(caught, t("failed")));
    }
  };

  const who = nobody ? (
    <section className="flex flex-wrap items-center gap-3.5 rounded-surface bg-card px-[22px] py-5 ring-[1.5px] ring-primary/45 ring-inset">
      <span className="grid size-[42px] shrink-0 place-items-center rounded-control bg-inlay text-muted-foreground">
        <ShieldCheck aria-hidden className="size-5" />
      </span>
      <div className="grid min-w-0 flex-1">
        <h2 className="type-section-title">{t("nobodyTitle")}</h2>
        <p className="type-body text-muted-foreground">
          {required.size ? t("nobodyWaiting", { count: required.size }) : t("nobodyYet")}
        </p>
      </div>
      <Button asChild>
        <Link href={ROLES_PATH}>
          {t("chooseWho")}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      </Button>
    </section>
  ) : (
    <section className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-surface bg-card px-[22px] py-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-control bg-primary-tint text-primary-ink">
        <ShieldCheck aria-hidden className="size-5" />
      </span>
      <h2 className="type-section-title">{t("who")}</h2>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {approvers.map((person, index) => (
          <li key={`${person.displayName}-${index}`} className="flex items-center gap-2">
            <PersonFace employeeId={person.employeeId} name={person.displayName} size="sm" className="size-[30px]" />
            <span className="grid">
              <b className="type-label text-foreground">{person.displayName}</b>
              {jobOf(person) ? <small className="type-meta text-muted-foreground">{jobOf(person)}</small> : null}
            </span>
          </li>
        ))}
      </ul>
      <Button asChild variant="outline" className="ms-auto">
        <Link href={ROLES_PATH}>
          {t("chooseWho")}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      </Button>
    </section>
  );

  return (
    <SettingsPage title={title} studio lastChange={section.lastChange} setUpAt={section.setUpAt} viewOnly={!editable}>
      <div className="grid gap-5">
        {who}
        <section aria-label={title} className="rounded-surface bg-card px-[22px] pt-4 pb-1.5">
          <div className="flex items-center gap-3 pb-2">
            <h2 className="type-section-title">{t("kinds")}</h2>
            <span className={cn("inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 type-meta font-semibold", required.size ? "bg-primary-tint text-primary-ink" : "bg-inlay text-muted-foreground")}>
              <ShieldCheck aria-hidden className="size-3.5" />
              {t("waitingCount", { count: required.size, total: KINDS.length })}
            </span>
          </div>
          {KINDS.map((type) => {
            const waits = required.has(type);
            const own = type === "homeAddress";
            const Icon = ICONS[type];
            return (
              <label key={type} className={cn("grid min-h-[74px] items-center gap-x-6 gap-y-2 border-t border-border py-3 first:border-t-0 md:grid-cols-[264px_minmax(0,1fr)_auto]", editable && "cursor-pointer")}>
                <span className="flex min-w-0 items-center gap-3.5">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-control transition-colors", waits ? "bg-primary-tint text-primary-ink" : "bg-inlay text-muted-foreground")}>
                    <Icon aria-hidden className="size-[18px]" />
                  </span>
                  <span className="grid min-w-0">
                    <span className="type-panel-title text-foreground">{t(`type.${type}`)}</span>
                    <span className="type-meta text-muted-foreground">{t(`example.${type}`)}</span>
                  </span>
                </span>
                <span className="flex min-w-0 flex-wrap items-center gap-2.5" aria-label={t("path")}>
                  {[
                    <Step key="ask">{waits ? <span className="grid size-5 place-items-center rounded-full bg-card"><HelpCircle aria-hidden className="size-3.5" /></span> : <span className="grid size-5 place-items-center rounded-full bg-card"><UserRound aria-hidden className="size-3.5" /></span>}{t(own ? (waits ? "personAsks" : "personChanges") : waits ? "managerAsks" : "managerMakes")}</Step>,
                    ...(waits
                      ? [
                          nobody ? (
                            <Step key="approve" tone="warn">{t("nobodyApproves")}</Step>
                          ) : (
                            <Step key="approve" tone="on">
                              <Faces people={approvers.slice(0, 3)} size="size-5" />
                              {t("approve", { names, count: approvers.length })}
                            </Step>
                          ),
                        ]
                      : []),
                    <Step key="apply"><span className="grid size-5 place-items-center rounded-full bg-card"><CircleCheck aria-hidden className="size-3.5" /></span>{t("appliesStep")}</Step>,
                  ].map((step, index) => (
                    <Fragment key={index}>
                      {index > 0 ? <ArrowRight aria-hidden className="size-[14px] shrink-0 text-muted-foreground/70 rtl:rotate-180" /> : null}
                      {step}
                    </Fragment>
                  ))}
                </span>
                <span className="flex items-center gap-3 justify-self-start md:justify-self-end">
                  <span className={cn("type-label", waits ? "text-foreground" : "text-muted-foreground")}>{t("waits")}</span>
                  <Switch
                    checked={waits}
                    aria-label={`${t(`type.${type}`)}: ${t("waits")}`}
                    disabled={!editable || update.isLoading}
                    onCheckedChange={(on) => void choose(type, on ? "waits" : "applies")}
                  />
                </span>
              </label>
            );
          })}
        </section>
      </div>
    </SettingsPage>
  );
}
