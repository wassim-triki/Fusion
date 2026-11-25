"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Eye, EyeOff, Pause, RotateCcw } from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@repo/ds/components/ui/sheet";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { useTenantLifecycle } from "@/features/tenants/queries";
import type { CompanySummary } from "@/features/companies/api";
import { CompanyTile } from "@/features/companies/company-tile";
import { broughtInAt, markOf, MODULES } from "@/features/companies/model";
import { companyHref } from "@/features/companies/routes";

/** A company at a glance from Home, without leaving it: its handover, modules, administrators and what Fusion sees. */
export function QuickLook({
  company,
  onClose,
}: {
  company: CompanySummary | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={company !== null}
      onOpenChange={(open) => (open ? undefined : onClose())}
    >
      <SheetContent
        side="right"
        className="gap-0 p-0 data-[side=right]:sm:max-w-[480px]"
      >
        {company ? (
          <Body key={company.tenantId} company={company} onClose={onClose} />
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-2.5 border-t border-border px-[22px] py-4">
      <h3 className="type-control-label text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Body({
  company,
  onClose,
}: {
  company: CompanySummary;
  onClose: () => void;
}) {
  const t = useTranslations("home.look");
  const fmt = useFormat();
  const [confirming, setConfirming] = useState(false);
  const paused = company.standing === "Paused";
  const lifecycle = useTenantLifecycle(paused ? "reactivate" : "deactivate");
  const mark = markOf(company);
  const thisWeek = company.weeks[company.weeks.length - 1]?.signedIn ?? 0;
  const arrived = broughtInAt(company);
  const waiting = mark?.tone === "warn" || mark?.tone === "bad";

  const steps: { label: string; detail: string | null }[] = [
    { label: t("steps.opened"), detail: fmt.date(company.openedAt) },
    {
      label: t("steps.activated"),
      detail: company.activatedAt ? fmt.date(company.activatedAt) : null,
    },
    { label: t("steps.broughtIn"), detail: arrived ? fmt.date(arrived) : null },
    {
      label: t("steps.inUse"),
      detail:
        company.stage === "Running" && company.standing === "Active"
          ? t("thisWeek", { count: thisWeek, people: company.people ?? 0 })
          : null,
    },
  ];
  const current = steps.findIndex((step) => !step.detail);
  const admin =
    company.administrators.find((item) => item.canSignIn) ??
    company.administrators[0];
  const short = company.name.trim().split(/\s+/)[0] ?? company.name;

  return (
    <div className="flex min-h-full flex-col">
      <div className="flex items-center gap-3.5 px-[22px] pt-5 pb-4">
        <CompanyTile company={company} size="md" />
        <div className="grid min-w-0 flex-1">
          <span className="type-meta text-muted-foreground">
            {t("eyebrow")}
          </span>
          <SheetTitle className="type-page-title truncate">
            {company.name}
          </SheetTitle>
          <SheetDescription className="type-code text-muted-foreground">
            {company.slug}
          </SheetDescription>
        </div>
      </div>

      <Group title={t("handover")}>
        <div className="grid grid-cols-4 gap-2">
          {steps.map((step, index) => (
            <div key={step.label} className="grid content-start gap-0.5">
              <i
                className={cn(
                  "mb-1 block h-[5px] rounded-full",
                  step.detail
                    ? "bg-foreground/55"
                    : index === current
                      ? waiting
                        ? "bg-[repeating-linear-gradient(135deg,var(--color-warning)_0_2px,transparent_2px_5px)]"
                        : "bg-primary"
                      : "bg-inlay"
                )}
              />
              <b className="type-control-strong">{step.label}</b>
              <span className="type-meta text-muted-foreground">
                {step.detail}
              </span>
            </div>
          ))}
        </div>
      </Group>

      <Group title={t("modules")}>
        <div className="flex flex-wrap gap-2">
          {MODULES.filter((entry) =>
            company.modules.includes(entry.module)
          ).map((entry) => (
            <span
              key={entry.module}
              className="inline-flex h-8 items-center rounded-control border border-primary/60 bg-primary-tint px-3 type-control-strong"
            >
              {entry.name}
            </span>
          ))}
        </div>
      </Group>

      <Group title={t("administrators")}>
        {company.invitation ? (
          <div className="grid">
            <span className="type-control-strong">
              {company.invitation.name}
            </span>
            <span className="type-meta text-warning">
              {t("invitedNotAccepted")}
            </span>
          </div>
        ) : admin ? (
          <div className="grid">
            <span className="type-control-strong">{admin.name}</span>
            <span
              className={cn(
                "type-meta",
                admin.canSignIn ? "text-muted-foreground" : "text-destructive"
              )}
            >
              {admin.canSignIn
                ? admin.lastSignInAt
                  ? t("lastSignedIn", { when: fmt.date(admin.lastSignInAt) })
                  : t("neverSignedIn")
                : t("cannotSignIn")}
            </span>
          </div>
        ) : (
          <span className="type-meta text-destructive">
            {t("noAdministrator")}
          </span>
        )}
      </Group>

      <Group title={t("sees")}>
        <div className="grid gap-[7px] type-body">
          {[
            [
              t("people"),
              company.people === null
                ? t("unknown")
                : company.people || t("noneYet"),
            ],
            [t("signedInThisWeek"), arrived ? thisWeek : t("noneYet")],
            [t("modulesOn"), company.modules.length],
          ].map(([label, value]) => (
            <div key={String(label)} className="flex items-center gap-2">
              <Eye className="size-[15px]" />
              <span>{label}</span>
              <span className="ms-auto font-semibold tabular-nums">
                {value}
              </span>
            </div>
          ))}
          <div className="flex items-center gap-2 text-muted-foreground">
            <EyeOff className="size-[15px]" />
            <span>{t("private")}</span>
            <span className="ms-auto">{t("never")}</span>
          </div>
        </div>
      </Group>

      {confirming ? (
        <div className="mx-[22px] mb-3 grid gap-3 rounded-control bg-inlay px-4 py-3.5">
          <p className="type-body">
            {t(paused ? "resumeConsequence" : "pauseConsequence", {
              company: company.name,
              people: company.people ?? 0,
            })}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={lifecycle.isLoading}
              onClick={async () => {
                try {
                  await lifecycle.mutateAsync(company.tenantId);
                  toast.success(
                    t(paused ? "resumed" : "paused", { company: company.name })
                  );
                  onClose();
                } catch {
                  toast.error(t("lifecycleFailed", { company: company.name }));
                }
              }}
            >
              {t(paused ? "resumeConfirm" : "pauseConfirm", { name: short })}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setConfirming(false)}
            >
              {t(paused ? "keepPaused" : "keepRunning")}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="mt-auto flex gap-2 border-t border-border px-[22px] py-4">
        <Button size="sm" asChild>
          <Link href={companyHref(company.tenantId)}>
            {t("openPage", { name: short })}
          </Link>
        </Button>
        {company.standing !== "Archived" ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setConfirming(true)}
            disabled={confirming}
          >
            {paused ? (
              <RotateCcw data-icon="inline-start" />
            ) : (
              <Pause data-icon="inline-start" />
            )}
            {t(paused ? "resume" : "pause")}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
