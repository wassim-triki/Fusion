"use client";

import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { PersonAvatar } from "@repo/ds/components/ui/person-avatar";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import type { CompanySummary } from "@/features/companies/api";
import { CompanyTile } from "@/features/companies/company-tile";
import { MODULES } from "@/features/companies/model";

/**
 * A company as its passport (B-611): who it is, in its own colour, then a stamp for each step of moving in, dated and
 * signed; the next one waits to be pressed, the rest are dashed. Only what Platform knows is stamped.
 */
export function Passport({ company }: { company: CompanySummary }) {
  const t = useTranslations("company.passport");
  const fmt = useFormat();
  const day = (iso: string) => fmt.date(iso.slice(0, 10));
  const admin = company.administrators[0] ?? null;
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
  const color = company.brandColor ?? "var(--primary)";
  return (
    <section className="relative overflow-hidden rounded-surface px-7 pt-6 pb-7"
      style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${color} 26%, var(--card)), var(--card) 55%)` }}>
      <span aria-hidden className="pointer-events-none absolute inset-0 [background:repeating-linear-gradient(115deg,transparent_0_22px,color-mix(in_oklab,var(--foreground)_3%,transparent)_22px_23px)]" />
      <div className="relative grid grid-cols-[auto_minmax(0,1fr)] gap-6">
        <CompanyTile company={company} size="lg" className="size-24" />
        <div className="min-w-0">
          <p className="type-eyebrow text-muted-foreground">{t("kind")}</p>
          <p className="truncate font-editorial text-3xl">{company.name}</p>
          <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1.5 type-meta">
            <dt className="type-eyebrow text-muted-foreground">{t("address")}</dt><dd className="type-code text-foreground">{company.slug}</dd>
            {admin ? (
              <>
                <dt className="type-eyebrow text-muted-foreground">{t("administrator")}</dt>
                <dd className="flex items-center gap-2 text-foreground"><PersonAvatar name={admin.name} size="xs" />{admin.name}</dd>
              </>
            ) : null}
            <dt className="type-eyebrow text-muted-foreground">{t("modules")}</dt>
            <dd className="text-foreground">{MODULES.filter((entry) => company.modules.includes(entry.module)).map((entry) => entry.name).join(" · ")}</dd>
            <dt className="type-eyebrow text-muted-foreground">{t("since")}</dt><dd className="text-foreground">{day(company.openedAt)}</dd>
          </dl>
        </div>
      </div>
      <ol className="relative mt-6 flex flex-wrap gap-4">
        {stamps.map((stamp, index) => (
          <li key={stamp.key} style={{ "--r": tilt[index] } as CSSProperties}
            className={cn("grid h-24 w-[8.5rem] rotate-[var(--r)] place-items-center rounded-control border-[2.5px] p-2 text-center font-mono uppercase tracking-[0.04em]",
              stamp.done ? "border-success text-success" : index === next ? "animate-pulse border-warning text-warning" : "border-dashed border-muted-foreground/40 text-muted-foreground/60")}>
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
