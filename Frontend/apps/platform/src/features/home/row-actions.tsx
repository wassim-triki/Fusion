"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Check, Copy, RefreshCw, RotateCcw } from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import { Checkbox } from "@repo/ds/components/ui/checkbox";
import { Input } from "@repo/ds/components/ui/input";
import { Label } from "@repo/ds/components/ui/label";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { failureCode, type TenantModule } from "@/features/tenants/api";
import {
  useInitiateAdministratorRecovery,
  useInvitationRecovery,
  useSetTenantProduct,
  useTenantLifecycle,
} from "@/features/tenants/queries";
import type { CompanySummary } from "@/features/companies/api";
import { daysSince, markOf, moduleName } from "@/features/companies/model";

export type Expanded =
  | { tenantId: string; kind: "recover" | "resume" }
  | { tenantId: string; kind: "module"; module: TenantModule };

const firstWord = (value: string) => value.trim().split(/\s+/)[0] ?? value;

/** A figure over its caption, right-aligned: what the row's last column says when it isn't an action. */
export function Figure({
  value,
  of,
  caption,
  tone,
}: {
  value: ReactNode;
  of?: ReactNode;
  caption: ReactNode;
  tone?: "warn" | "ok";
}) {
  return (
    <div className="grid justify-items-end leading-tight">
      <span
        className={cn(
          "type-control-strong tabular-nums",
          tone === "warn" && "text-warning",
          tone === "ok" && "text-success"
        )}
      >
        <span className="type-panel-title">{value}</span>
        {of !== undefined ? (
          <span className="type-meta text-muted-foreground"> {of}</span>
        ) : null}
      </span>
      <span className="type-meta text-muted-foreground">{caption}</span>
    </div>
  );
}

/** The row's last column: this week's figure, or the one thing Platform can do about what's wrong. */
export function RowAction({
  company,
  now,
  onExpand,
}: {
  company: CompanySummary;
  now: Date;
  onExpand: (expanded: Expanded) => void;
}) {
  const t = useTranslations("home.row");
  const fmt = useFormat();
  const [resent, setResent] = useState(false);
  const resend = useInvitationRecovery("resend");
  const reissue = useInvitationRecovery("reissue");
  const mark = markOf(company);
  const invitation = company.invitation;
  const admin = company.administrators[0];

  if (company.standing === "Archived")
    return <Figure value={t("archived")} caption="" />;

  if (mark?.kind === "NoAdministrator")
    return (
      <Button
        size="sm"
        onClick={() =>
          onExpand({ tenantId: company.tenantId, kind: "recover" })
        }
      >
        <RotateCcw data-icon="inline-start" />
        {t("recover")}
      </Button>
    );

  if (company.standing === "Paused")
    return (
      <>
        <Figure
          value={t("paused")}
          caption={t("pausedSince", { date: fmt.date(company.pausedAt) })}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            onExpand({ tenantId: company.tenantId, kind: "resume" })
          }
        >
          <RotateCcw data-icon="inline-start" />
          {t("resume")}
        </Button>
      </>
    );

  if (invitation) {
    if (resent)
      return (
        <div className="grid justify-items-end leading-tight">
          <span className="inline-flex items-center gap-1 type-control-strong text-success">
            <Check className="size-3.5" />
            {t("resent")}
          </span>
          <span className="type-meta text-muted-foreground">
            {t("justNow")}
          </span>
        </div>
      );
    const action = invitation.allowedActions.includes("resend")
      ? resend
      : invitation.allowedActions.includes("reissue")
        ? reissue
        : null;
    const fresh = action === reissue;
    return (
      <>
        <Figure
          value={t("days", {
            count: daysSince(
              company.marks.find(
                (item) => item.kind === "WaitingOnAdministrator"
              )?.since ?? company.openedAt,
              now
            ),
          })}
          caption={t("waitingOn", { name: firstWord(invitation.name) })}
          tone="warn"
        />
        {action ? (
          <Button
            size="sm"
            variant="outline"
            disabled={action.isLoading}
            onClick={async () => {
              try {
                await action.mutateAsync({
                  tenantId: company.tenantId,
                  invitationId: invitation.invitationId,
                });
                setResent(true);
                toast.success(
                  t(fresh ? "reissuedToast" : "resentToast", {
                    name: invitation.name,
                  })
                );
              } catch {
                toast.error(t("resendFailed"));
              }
            }}
          >
            <RefreshCw data-icon="inline-start" />
            {t(fresh ? "reissue" : "resend")}
          </Button>
        ) : null}
      </>
    );
  }

  if (mark?.kind === "NothingBroughtIn" && company.activatedAt)
    return (
      <>
        <Figure
          value={t("days", { count: daysSince(company.activatedAt, now) })}
          caption={t("sinceActivation")}
          tone="warn"
        />
        {admin ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void navigator.clipboard
                ?.writeText(admin.email)
                .catch(() => undefined);
              toast.success(t("emailCopied", { name: admin.name }));
            }}
          >
            <Copy data-icon="inline-start" />
            {t("copyEmail", { name: firstWord(admin.name) })}
          </Button>
        ) : null}
      </>
    );

  const thisWeek = company.weeks[company.weeks.length - 1]?.signedIn ?? 0;
  return (
    <Figure
      value={fmt.number(thisWeek)}
      of={
        company.people !== null
          ? t("of", { people: fmt.number(company.people) })
          : undefined
      }
      caption={t("signedIn")}
    />
  );
}

function Inlay({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-6 mt-0.5 mb-2.5 rounded-control bg-inlay px-4 py-3.5",
        className
      )}
    >
      {children}
    </div>
  );
}

/** Under a row: what an action will do, said before it's confirmed (memory actions-say-what-happens). */
export function ExpandedRow({
  company,
  expanded,
  onClose,
}: {
  company: CompanySummary;
  expanded: Expanded;
  onClose: () => void;
}) {
  if (expanded.kind === "module")
    return (
      <ModuleRow company={company} module={expanded.module} onClose={onClose} />
    );
  if (expanded.kind === "recover")
    return <RecoverRow company={company} onClose={onClose} />;
  return <ResumeRow company={company} onClose={onClose} />;
}

function RecoverRow({
  company,
  onClose,
}: {
  company: CompanySummary;
  onClose: () => void;
}) {
  const t = useTranslations("home.recover");
  const [email, setEmail] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const recover = useInitiateAdministratorRecovery();
  const ready = email.trim().length > 0 && confirmed && !recover.isLoading;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    setProblem(null);
    try {
      const result = await recover.mutateAsync({
        tenantId: company.tenantId,
        recipientEmail: email.trim(),
        verificationAcknowledged: true,
      });
      onClose();
      toast.success(
        t(result.deliveryFailed ? "notDelivered" : "sent", {
          email: email.trim(),
          company: company.name,
        })
      );
    } catch (error) {
      const code = failureCode(error);
      setProblem(
        t(
          code === "recovery-not-eligible"
            ? "problem.notEligible"
            : code === "recovery-already-pending"
              ? "problem.alreadyPending"
              : code === "existing-account"
                ? "problem.existingAccount"
                : code === "validation-failed"
                  ? "problem.invalid"
                  : "problem.unexpected"
        )
      );
    }
  }

  return (
    <Inlay>
      <form
        onSubmit={submit}
        className="grid grid-cols-[1fr_1fr_auto] items-end gap-3"
      >
        <div className="grid gap-1.5">
          <Label htmlFor={`recover-${company.tenantId}`}>{t("email")}</Label>
          <Input
            id={`recover-${company.tenantId}`}
            type="email"
            autoFocus
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="bg-card"
          />
        </div>
        <label className="flex items-center gap-2 pb-2 type-body">
          <Checkbox
            checked={confirmed}
            onCheckedChange={(value) => setConfirmed(value === true)}
          />
          {t("confirmed", { company: company.name })}
        </label>
        <div className="flex gap-2">
          <Button size="sm" type="submit" disabled={!ready}>
            {t("send")}
          </Button>
          <Button size="sm" variant="outline" type="button" onClick={onClose}>
            {t("notNow")}
          </Button>
        </div>
        <p
          className={cn(
            "col-span-full type-meta",
            problem ? "text-destructive" : "text-muted-foreground"
          )}
          role={problem ? "alert" : undefined}
        >
          {problem ?? t("onlyWhile", { company: company.name })}
        </p>
      </form>
    </Inlay>
  );
}

function ResumeRow({
  company,
  onClose,
}: {
  company: CompanySummary;
  onClose: () => void;
}) {
  const t = useTranslations("home.resume");
  const fmt = useFormat();
  const resume = useTenantLifecycle("reactivate");
  return (
    <Inlay className="flex items-center gap-3">
      <p className="flex-1 type-body">
        {t("consequence", {
          company: company.name,
          people: company.people ?? 0,
          date: fmt.date(company.pausedAt),
        })}
      </p>
      <Button
        size="sm"
        disabled={resume.isLoading}
        onClick={async () => {
          try {
            await resume.mutateAsync(company.tenantId);
            onClose();
            toast.success(t("done", { company: company.name }));
          } catch {
            toast.error(t("failed", { company: company.name }));
          }
        }}
      >
        {t("confirm", { name: firstWord(company.name) })}
      </Button>
      <Button size="sm" variant="outline" onClick={onClose}>
        {t("keep")}
      </Button>
    </Inlay>
  );
}

function ModuleRow({
  company,
  module,
  onClose,
}: {
  company: CompanySummary;
  module: TenantModule;
  onClose: () => void;
}) {
  const t = useTranslations("home.modules");
  const set = useSetTenantProduct();
  const on = company.modules.includes(module);
  const name = moduleName(module);
  const short = firstWord(company.name);
  return (
    <Inlay className="flex items-center gap-3">
      <p className="flex-1 type-body">
        {t(
          `consequence.${module}.${on ? "off" : "on"}` as "consequence.Performance.on",
          {
            company: short,
            people: company.people ?? 0,
          }
        )}
      </p>
      <Button
        size="sm"
        disabled={set.isLoading}
        onClick={async () => {
          try {
            await set.mutateAsync({
              tenantId: company.tenantId,
              module,
              enabled: !on,
            });
            onClose();
            toast.success(
              t(on ? "turnedOff" : "turnedOn", {
                module: name,
                company: company.name,
              })
            );
          } catch {
            toast.error(t("failed", { module: name, company: company.name }));
          }
        }}
      >
        {t(on ? "turnOff" : "turnOn", { module: name, company: short })}
      </Button>
      <Button size="sm" variant="outline" onClick={onClose}>
        {t(on ? "keepOn" : "keepOff")}
      </Button>
    </Inlay>
  );
}
