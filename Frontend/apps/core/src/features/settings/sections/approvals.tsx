"use client";

import { Fragment, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight, ShieldCheck } from "@repo/ds/icons";
import { type ChangeApprovalType, type ChangeRequestActorRef, type FusionSettingsSection } from "@repo/api";
import { Button, cn } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import { useRefusal } from "@/i18n/words";
import { useApprovalSettings, useUpdateApprovals } from "@/features/people/changes/use-changes";
import { usePeopleDirectory } from "@/features/people/api/use-people-directory";
import { PageFailure } from "@repo/auth";
import { PersonFace } from "../../people/components/workforce-ui";

/** The drawing's order: a person's job first, their own home address last. */
const KINDS: readonly ChangeApprovalType[] = ["job", "manager", "place", "leaving", "leave", "homeAddress"];
const ROLES_PATH = "/settings/roles";

type State = "waits" | "applies";

const first = (name: string) => name.trim().split(/\s+/)[0] ?? name;

function Step({ children, tone }: { children: ReactNode; tone?: "on" | "warn" }) {
  return (
    <span
      className={cn(
        "inline-flex h-[30px] shrink-0 items-center gap-[7px] whitespace-nowrap rounded-full px-[11px] type-meta",
        tone === "on" ? "bg-primary-tint font-semibold text-primary-ink" : tone === "warn" ? "border-[1.5px] border-warning text-warning" : "bg-inlay text-foreground"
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
  if (!query.data) return <SettingsPage title={title} studio loading />;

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
      <span className="ms-auto type-meta text-muted-foreground">{t("whereFrom", { count: approvers.length })}</span>
      <Button asChild variant="outline">
        <Link href={ROLES_PATH}>
          {t("openRoles")}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      </Button>
    </section>
  );

  return (
    <SettingsPage title={title} studio lastChange={section.lastChange} setUpAt={section.setUpAt} viewOnly={!editable}>
      <div className="grid gap-5">
        {who}
        <section aria-label={title} className="rounded-surface bg-card px-[22px] py-1.5">
          {KINDS.map((type) => {
            const waits = required.has(type);
            const own = type === "homeAddress";
            return (
              <div key={type} className="grid min-h-[78px] items-center gap-x-[18px] gap-y-2 border-t border-border py-3 first:border-t-0 md:grid-cols-[200px_minmax(0,1fr)_auto]">
                <div className="grid min-w-0">
                  <span className="type-panel-title text-foreground">{t(`type.${type}`)}</span>
                  <span className="type-meta text-muted-foreground">{t(`example.${type}`)}</span>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-2" aria-label={t("path")}>
                  {[
                    <Step key="ask">{t(own ? (waits ? "personAsks" : "personChanges") : waits ? "managerAsks" : "managerMakes")}</Step>,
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
                    <Step key="apply">{t("appliesStep")}</Step>,
                  ].map((step, index) => (
                    <Fragment key={index}>
                      {index > 0 ? <ArrowRight aria-hidden className="size-[15px] shrink-0 text-muted-foreground rtl:rotate-180" /> : null}
                      {step}
                    </Fragment>
                  ))}
                </div>
                <Segmented<State>
                  tone="quiet"
                  size="sm"
                  label={t(`type.${type}`)}
                  value={waits ? "waits" : "applies"}
                  disabled={!editable || update.isLoading}
                  className="justify-self-start md:justify-self-end"
                  options={[
                    { value: "waits", label: t("waits") },
                    { value: "applies", label: t("appliesOnDate") },
                  ]}
                  onChange={(state) => void choose(type, state)}
                />
              </div>
            );
          })}
        </section>
      </div>
    </SettingsPage>
  );
}
