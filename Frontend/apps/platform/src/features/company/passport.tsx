"use client";

import type { CSSProperties, ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Globe } from "@repo/ds/icons";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import type { CompanySummary } from "@/features/companies/api";
import { CompanyTile } from "@/features/companies/company-tile";
import { colourOf, inkOn, MODULES } from "@/features/companies/model";
import { MODULE_ICONS } from "@/features/open/module-icons";

/**
 * A company moving in (B-611, its band from the handover since B-756): its colour, its mark, where the handover stands
 * in one sentence, its address, modules and administrator; then a stamp for each step of moving in, dated and signed;
 * the next one waits to be pressed, the rest are dashed. Only what Platform knows is stamped.
 */
export function Passport({
  company,
  actions,
}: {
  company: CompanySummary;
  actions?: ReactNode;
}) {
  const t = useTranslations("company.passport");
  const th = useTranslations("company.hero");
  const fmt = useFormat();
  const day = (iso: string) => fmt.date(iso.slice(0, 10));
  const admin = company.administrators[0] ?? null;
  const person = admin?.name ?? company.invitation?.name ?? null;
  const first = person?.trim().split(/\s+/)[0] ?? "";
  const signedIn = company.weeks.at(-1)?.signedIn ?? 0;
  const people = company.people ?? 0;
  const stamps: { key: string; title: string; big?: string; lines: string[]; done: boolean }[] = [
    { key: "opened", title: t("opened"), lines: [day(company.openedAt)], done: true },
    { key: "activated", title: t("activated"), lines: company.activatedAt ? [day(company.activatedAt), admin?.name ?? ""] : [], done: Boolean(company.activatedAt) },
    { key: "people", title: t("peopleIn"), big: company.lastImport ? String(company.people ?? company.lastImport.people) : undefined,
      lines: company.lastImport ? [t("units", { count: company.lastImport.units })] : [], done: Boolean(company.firstImportAt) },
    { key: "signing", title: t("signingIn"), big: people ? `${signedIn}/${people}` : undefined, lines: people ? [t("thisWeek")] : [], done: people > 0 && signedIn >= people },
  ];
  const next = stamps.findIndex((stamp) => !stamp.done);
  const tilt = ["-4deg", "3deg", "-2deg", "4deg"];
  const colour = colourOf(company);
  const modules = MODULES.filter((entry) => company.modules.includes(entry.module));

  return (
    <section
      className="relative overflow-hidden rounded-surface px-9 pt-8 pb-8 max-sm:px-4 max-sm:py-5"
      style={{ background: `color-mix(in oklab, ${colour} 22%, var(--card))` }}
    >
      <i aria-hidden className="absolute -end-24 -top-28 size-80 rounded-full opacity-30" style={{ background: colour }} />
      <i aria-hidden className="absolute end-56 -bottom-36 size-64 rounded-full opacity-15" style={{ background: colour }} />
      <div className="relative flex items-center gap-6 max-sm:flex-wrap max-sm:gap-4">
        <CompanyTile company={company} size="lg" className="size-24 rounded-surface shadow-lg max-sm:size-14 max-sm:rounded-control" />
        <div className="grid min-w-0 flex-1 gap-1.5 max-sm:order-3 max-sm:basis-full">
          <span className="type-body-secondary text-muted-foreground">
            {company.activatedAt
              ? th("activatedOn", { date: day(company.activatedAt) })
              : th("openedOn", { date: day(company.openedAt) })}
          </span>
          <h1 className="type-display truncate max-sm:whitespace-normal">
            {company.activatedAt && first
              ? th("inHands", { name: company.name, first })
              : th("isOpen", { name: company.name })}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card px-3 type-meta">
              <Globe className="size-3.5 text-muted-foreground" />
              <span className="font-mono">{company.slug}</span>
            </span>
            <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card ps-1.5 pe-3 type-meta">
              <span className="flex -space-x-1">
                {modules.map((entry) => {
                  const Icon = MODULE_ICONS[entry.module];
                  return (
                    <span
                      key={entry.module}
                      title={entry.name}
                      className="grid size-6 place-items-center rounded-full ring-2 ring-card"
                      style={{ background: colour, color: inkOn(colour) }}
                    >
                      <Icon className="size-3" />
                    </span>
                  );
                })}
              </span>
              {th("modules", { count: modules.length })}
            </span>
            {person ? (
              <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card ps-1 pe-3 type-meta">
                <PersonAvatar name={person} photo={null} size="xs" />
                {person}
              </span>
            ) : null}
          </div>
        </div>
        {actions ? <div className="flex gap-2 self-start max-sm:ms-auto">{actions}</div> : null}
      </div>
      <ol className="relative mt-7 flex flex-wrap gap-4 max-sm:justify-center">
        {stamps.map((stamp, index) => (
          <li key={stamp.key} style={{ "--r": tilt[index] } as CSSProperties}
            className={cn("grid h-24 w-[8.5rem] rotate-[var(--r)] place-items-center rounded-control border-[2.5px] p-2 text-center font-mono uppercase tracking-[0.04em]",
              stamp.done ? "border-success text-success" : index === next ? cn("animate-pulse border-primary", company.brandColor ? "text-primary" : "text-primary-ink") : "border-dashed border-muted-foreground/40 text-muted-foreground/60")}>
            <span className="grid gap-0.5">
              <b className="text-xs">{stamp.title}</b>
              {stamp.big ? <span className="font-editorial text-[1.375rem] normal-case tracking-normal">{stamp.big}</span> : null}
              {stamp.lines.filter(Boolean).map((line) => <small key={line} className="text-[0.625rem] opacity-80">{line}</small>)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
