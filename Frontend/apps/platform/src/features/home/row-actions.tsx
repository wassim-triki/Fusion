"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import { Button } from "@repo/ds/components/ui/button";
import { AsyncButton } from "@repo/ds/shell";
import { Checkbox } from "@repo/ds/components/ui/checkbox";
import { Input } from "@repo/ds/components/ui/input";
import { Label } from "@repo/ds/components/ui/label";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { failureCode, type TenantModule } from "@/features/tenants/api";
import {
  useInitiateAdministratorRecovery,
  useSetTenantProduct,
  useTenantLifecycle,
} from "@/features/tenants/queries";
import type { CompanySummary } from "@/features/companies/api";
import { moduleName } from "@/features/companies/model";

export type Expanded =
  | { tenantId: string; kind: "recover" | "resume" }
  | { tenantId: string; kind: "module"; module: TenantModule };

const firstWord = (value: string) => value.trim().split(/\s+/)[0] ?? value;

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
    return (
      <Inlay>
        <RecoverForm company={company} onClose={onClose} />
      </Inlay>
    );
  return <ResumeRow company={company} onClose={onClose} />;
}

/** Invites a new first administrator to a company that has none left. */
export function RecoverForm({
  company,
  onClose,
  className = "grid max-w-[460px] gap-3.5",
}: {
  company: CompanySummary;
  onClose: () => void;
  className?: string;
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
      const words = { email: email.trim(), company: company.name };
      if (result.deliveryFailed) toast.warning(t("notDelivered", words));
      else toast.success(t("sent", words));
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
    <form onSubmit={submit} className={className}>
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
      <label className="flex cursor-pointer items-center gap-2.5 type-body">
        <Checkbox
          className="size-[18px] bg-card"
          checked={confirmed}
          onCheckedChange={(value) => setConfirmed(value === true)}
        />
        {t("confirmed", { company: company.name })}
      </label>
      <div className="flex items-center gap-2">
        <AsyncButton
          type="submit"
          pending={recover.isLoading}
          disabled={!ready}
        >
          {t("send")}
        </AsyncButton>
        <Button variant="ghost" type="button" onClick={onClose}>
          {t("notNow")}
        </Button>
      </div>
      {problem ? (
        <p className="type-meta text-destructive" role="alert">
          {problem}
        </p>
      ) : null}
    </form>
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
      <AsyncButton
        size="sm"
        pending={resume.isLoading}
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
      </AsyncButton>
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
      <AsyncButton
        size="sm"
        pending={set.isLoading}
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
      </AsyncButton>
      <Button size="sm" variant="outline" onClick={onClose}>
        {t(on ? "keepOn" : "keepOff")}
      </Button>
    </Inlay>
  );
}
