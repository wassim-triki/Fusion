"use client";

import { createContext, useContext } from "react";
import { useLocale, useTranslations } from "next-intl";
import { persistLanguageCookie, type InviteTeamDto } from "@repo/api";
import { cn } from "@repo/ds";
import { personInitials } from "@repo/ds/components/ui/person-avatar";
import { LanguageMenu } from "@repo/ds/shell";
import { isLocale } from "@repo/i18n/config";
import { useSignInBrand } from "../sign-in-brand";
import { SignInFrame, fillCompany } from "./signin-page";

/** The heading the company wrote for its invitation pages (B-585), its name filled in; null keeps Fusion's. */
const JoinHeadingContext = createContext<string | null>(null);

/**
 * Every invitation page on sign-in's frame (B-205): the company the address names (B-542) in its logo, name and
 * colour beside the form. A link to Fusion's own address still shows the company's name once the invitation is read;
 * an address that names none, or a company that can't be found, shows Fusion's own side.
 */
export function InvitationFrame({
  company,
  companyName = null,
  pending = false,
  team = null,
  children,
}: {
  /** The company the address names (B-542). */
  company: string | null;
  /** The company the invitation is for, as the service read it; stands in for a brand the address didn't name. */
  companyName?: string | null;
  /** Still reading the invitation. */
  pending?: boolean;
  /** Who the person will work with, drawn at the company column's foot (B-756 2.2). */
  team?: InviteTeamDto | null;
  children: React.ReactNode;
}) {
  const locale = useLocale();
  const brand = useSignInBrand(company, locale);
  const joinHeading = brand.value?.joinHeading ? fillCompany(brand.value.joinHeading, brand.value.name) : null;
  return (
    <JoinHeadingContext.Provider value={joinHeading}>
      <SignInFrame
        brand={
          brand.value ??
          (companyName ? { name: companyName, logoUrl: null } : null)
        }
        pending={brand.pending || (pending && Boolean(company))}
        beside={team ? <InvitationTeam team={team} /> : null}
        language={
          <LanguageMenu
            value={isLocale(locale) ? locale : "en"}
            onChange={(next) => {
              persistLanguageCookie(next);
              window.location.reload();
            }}
          />
        }
      >
        {children}
      </SignInFrame>
    </JoinHeadingContext.Provider>
  );
}

/**
 * The people waiting for them, on the company's column: the manager by name, then the faces beside them and how many
 * (or, for someone nobody manages, the people who report to them). Initials only: there's no account yet to load photos.
 */
function InvitationTeam({ team }: { team: InviteTeamDto }) {
  const t = useTranslations("auth.invitation.team");
  const managerFirst = team.managerName?.trim().split(/\s+/)[0] ?? "";
  const more = team.peopleCount - team.people.length;
  return (
    <div className="flex max-w-[30rem] animate-in flex-col gap-7 fade-in-0 slide-in-from-bottom-2 duration-500 ease-emphasized">
      {team.managerName ? (
        <div className="flex items-center gap-4">
          <TeamFace name={team.managerName} large />
          <div className="min-w-0">
            <p className="truncate text-xl font-semibold leading-snug">{team.managerName}</p>
            <p className="type-body opacity-80">{t("manager")}</p>
          </div>
        </div>
      ) : null}
      {team.peopleCount > 0 ? (
        <div className="flex items-center gap-4">
          <span className="flex -space-x-1 rtl:space-x-reverse">
            {team.people.map((name) => (
              <TeamFace key={name} name={name} />
            ))}
            {more > 0 ? (
              <span className="grid size-11 place-items-center rounded-full bg-(--column-fg)/20 text-sm font-semibold tabular-nums ring-[3px] ring-(--column-end)">
                +{more}
              </span>
            ) : null}
          </span>
          <p className="text-base leading-snug">
            {team.reports || !managerFirst
              ? t(team.reports ? "reports" : "besideNoName", { count: team.peopleCount })
              : t("beside", { count: team.peopleCount, name: managerFirst })}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function TeamFace({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span
      aria-hidden
      title={name}
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-(--column-fg) font-semibold tracking-tight text-(--column) ring-[3px] ring-(--column-end)",
        large ? "size-16 text-xl" : "size-11 text-sm",
      )}
    >
      {personInitials(name)}
    </span>
  );
}

/** While the link is checked: the company's side as soon as it's known, the form's shape beside it. */
export function InvitationLoading({ company }: { company: string | null }) {
  const t = useTranslations("auth.invitation");
  return (
    <InvitationFrame company={company} pending>
      <div
        className="flex animate-pulse flex-col gap-5"
        role="status"
        aria-label={t("loading")}
      >
        <div className="h-9 w-2/3 rounded-control bg-muted" />
        <div className="h-10 rounded-control bg-muted" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-11 rounded-control bg-muted" />
          <div className="h-11 rounded-control bg-muted" />
        </div>
        <div className="h-11 rounded-control bg-muted" />
        <div className="h-11 rounded-control bg-muted" />
        <div className="h-12 rounded-control bg-muted" />
      </div>
    </InvitationFrame>
  );
}

/** What the invitation says, so the person can tell it's theirs before choosing a password: role and address, as drawn. */
export function InvitationFacts({
  facts,
}: {
  facts: { label: string; value: string; wide?: boolean }[];
}) {
  return (
    <dl className="divide-y divide-border rounded-inset bg-inlay px-4">
      {facts.map((fact) => (
        <div
          key={fact.label}
          className="flex min-w-0 items-center justify-between gap-4 py-3"
        >
          <dt className="shrink-0 type-meta text-muted-foreground">
            {fact.label}
          </dt>
          <dd
            className="min-w-0 truncate text-end type-label text-foreground"
            title={fact.value}
          >
            {fact.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * "Join Carthage Digital" and what follows, as the drawing heads the form. A `join` heading gives way to the one the
 * company wrote, when it wrote one.
 */
export function InvitationHeading({
  title,
  lead,
  join = false,
}: {
  title: string;
  lead?: string;
  join?: boolean;
}) {
  const companyHeading = useContext(JoinHeadingContext);
  return (
    <header className="flex flex-col gap-1.5">
      <h1 className="type-page-title text-foreground">{(join && companyHeading) || title}</h1>
      {lead ? (
        <p className="type-body text-pretty text-muted-foreground">{lead}</p>
      ) : null}
    </header>
  );
}
