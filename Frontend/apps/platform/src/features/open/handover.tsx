"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useApiQuery } from "@repo/api/query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Clock,
  Globe,
  Plus,
  RefreshCw,
  UserPlus,
} from "@repo/ds/icons";
import { PersonAvatar } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { AsyncButton } from "@repo/ds/shell";
import { Input } from "@repo/ds/components/ui/input";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { isEmailAddress } from "@repo/ds/lib/email";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { listCompanies, type CompanySummary } from "@/features/companies/api";
import { colourOf, inkOn } from "@/features/companies/model";
import type { TenantModule } from "@/features/tenants/api";
import { companyKeys } from "@/features/companies/queries";
import { companyHref } from "@/features/companies/routes";
import { useInvitationRecovery } from "@/features/tenants/queries";
import { handoverOf, splitName, type OpenDraft, type StepState } from "./model";
import { MODULE_ICONS } from "./module-icons";
import { BrandMark, OpenPreview, type PreviewView } from "./preview";

/** How often the handover reads the company again while someone is still to act. */
const POLL_MS = 10_000;

/**
 * After Open the same page becomes the live handover (explorer B-556 "open", after): the band with what happened,
 * the steps as they land, resend or invite someone else while it waits, and their side still on the right.
 */
export function Handover({
  tenantId,
  draft,
  onAnother,
}: {
  tenantId: string;
  draft: OpenDraft;
  onAnother: () => void;
}) {
  const t = useTranslations("provisioning.handover");
  const fmt = useFormat();
  const [view, setView] = useState<PreviewView>("day");
  // The same list as Home and the sidebar, read again while someone still has to act; stops once the people are in.
  const companies = useApiQuery(companyKeys.list, (signal) => listCompanies(signal), {
    refetchInterval: (query) =>
      query.state.data?.find((item) => item.tenantId === tenantId)?.firstImportAt ? false : POLL_MS,
  });
  const company = companies.data?.find((item) => item.tenantId === tenantId);

  const name = company?.name ?? draft.name.trim();
  const first =
    splitName(company?.invitation?.name ?? draft.admin).first ||
    splitName(company?.administrators[0]?.name ?? "").first;
  const short = name.split(" ")[0] ?? name;
  const activated = company?.activatedAt ?? null;
  const colour = draft.logo || !company ? draft.colour : colourOf(company);
  const modules = ["CoreHR", ...draft.modules.filter((module) => module !== "CoreHR")] as TenantModule[];
  const adminName = company?.invitation?.name ?? company?.administrators[0]?.name ?? draft.admin.trim();

  return (
    <div className="grid content-start gap-[22px] px-10 pt-[30px] pb-14">
      <section
        className="relative overflow-hidden rounded-surface px-9 py-8"
        style={{ background: `color-mix(in oklab, ${colour} 22%, var(--card))` }}
      >
        <i
          aria-hidden
          className="absolute -end-24 -top-28 size-80 rounded-full opacity-30"
          style={{ background: colour }}
        />
        <i
          aria-hidden
          className="absolute end-56 -bottom-36 size-64 rounded-full opacity-15"
          style={{ background: colour }}
        />
        <div className="relative flex items-center gap-6">
          <BrandMark
            name={name}
            colour={colour}
            logo={draft.logo}
            size={96}
            className="rounded-surface shadow-lg"
          />
          <div className="grid min-w-0 flex-1 gap-1.5">
            <span className="type-body-secondary text-muted-foreground">
              {activated ? t("activatedAt", { time: fmt.time(activated) }) : t("openedNow")}
            </span>
            <h1 className="type-display truncate">
              {activated ? t("inHands", { name, first }) : t("isOpen", { name })}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {company?.slug ? (
                <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card px-3 type-meta">
                  <Globe className="size-3.5 text-muted-foreground" />
                  <span className="font-mono">{company.slug}</span>
                </span>
              ) : null}
              <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card ps-1.5 pe-3 type-meta">
                <span className="flex -space-x-1">
                  {modules.map((module) => {
                    const Icon = MODULE_ICONS[module];
                    return (
                      <span
                        key={module}
                        className="grid size-6 place-items-center rounded-full ring-2 ring-card"
                        style={{ background: colour, color: inkOn(colour) }}
                      >
                        <Icon className="size-3" />
                      </span>
                    );
                  })}
                </span>
                {t("modules", { count: modules.length })}
              </span>
              {adminName ? (
                <span className="inline-flex h-8 items-center gap-2 rounded-full bg-card ps-1 pe-3 type-meta">
                  <PersonAvatar name={adminName} photo={null} size="xs" />
                  {adminName}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 self-start">
            <Button asChild>
              <Link href={companyHref(tenantId)}>
                {t("page", { name: short })}
                <ChevronRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={onAnother}>
              <Plus data-icon="inline-start" />
              {t("another")}
            </Button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] items-stretch gap-6">
        <section className="rounded-surface bg-card">
          <div className="flex h-[60px] items-center gap-3 px-6">
            <h2 className="type-section-title me-auto">{t("title")}</h2>
            <span className="type-meta text-muted-foreground">{t("live")}</span>
          </div>
          {company ? (
            <Steps company={company} first={first} name={name} colour={colour} />
          ) : companies.error ? (
            <div className="flex items-center gap-3 px-6 pb-5">
              <span className="type-body-secondary text-muted-foreground">
                {t("unavailable")}
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void companies.refetch()}
              >
                {t("retry")}
              </Button>
            </div>
          ) : (
            <div aria-busy className="grid px-6 pt-1 pb-[18px]">
              <span className="sr-only">{t("loading")}</span>
              {[0, 1].map((row) => (
                <div key={row} className="grid grid-cols-[30px_1fr] items-center gap-3 py-[11px]">
                  <Skeleton className="size-[26px] rounded-full" />
                  <Skeleton className="h-5 w-1/2" />
                </div>
              ))}
              <Skeleton className="my-[11px] h-[132px] rounded-control" />
              <div className="grid grid-cols-[30px_1fr] items-center gap-3 py-[11px]">
                <Skeleton className="size-[26px] rounded-full" />
                <Skeleton className="h-5 w-2/5" />
              </div>
            </div>
          )}
        </section>
        <OpenPreview draft={draft} view={view} onView={setView} fill />
      </div>
    </div>
  );
}

const DOT: Record<StepState, string> = {
  done: "bg-success/15 text-success",
  now: "bg-primary text-primary-foreground",
  bad: "bg-destructive/15 text-destructive",
  later: "bg-inlay text-muted-foreground",
};

function Steps({
  company,
  first,
  name,
  colour,
}: {
  company: CompanySummary;
  first: string;
  name: string;
  colour: string;
}) {
  const t = useTranslations("provisioning.handover");
  const fmt = useFormat();
  const waiting = !company.activatedAt && company.invitation ? company.invitation : null;
  const email = company.invitation?.email ?? company.administrators[0]?.email ?? "";
  const lines = handoverOf(company).map((step) => {
    switch (step.key) {
      case "opened":
        return { ...step, text: t("opened", { name }), who: t("you") };
      case "delivered":
        return {
          ...step,
          text:
            step.state === "bad"
              ? t("notDelivered", { email })
              : step.state === "now"
                ? t("delivering", { email })
                : t("delivered", { email }),
          who: null,
        };
      case "activated":
        return {
          ...step,
          text:
            step.state === "done"
              ? t("activated", { first, name })
              : step.state === "now"
                ? t("waiting", { first })
                : t("activatedLater", { first, name }),
          who: null,
        };
      case "people":
        return {
          ...step,
          text:
            step.state === "done"
              ? t("broughtPeople", { first })
              : t("bringsPeople", { first }),
          who: null,
        };
    }
  });

  return (
    <ol className="grid px-6 pt-1 pb-[18px]">
      {lines.map((line, index) => (
        <li
          key={line.key}
          className="relative grid grid-cols-[30px_1fr_auto] items-center gap-3 py-[11px] [&:has(>div)]:items-start"
        >
          {index < lines.length - 1 ? (
            <span
              aria-hidden="true"
              className="absolute start-[13px] top-[34px] -bottom-2.5 w-[1.5px] bg-border"
            />
          ) : null}
          <span
            className={cn(
              "grid size-7 place-items-center rounded-full",
              DOT[line.state]
            )}
          >
            {line.state === "done" ? (
              <Check className="size-[13px]" />
            ) : line.state === "now" ? (
              <Clock className="size-[13px]" />
            ) : line.state === "bad" ? (
              <AlertTriangle className="size-[13px]" />
            ) : null}
          </span>
          {line.key === "activated" && line.state === "now" && waiting ? (
            <div
              className="col-span-2 grid gap-4 rounded-control p-5"
              style={{ background: `color-mix(in oklab, ${colour} 12%, var(--inlay))` }}
            >
              <span className="type-subsection-title">{line.text}</span>
              <div className="flex items-center gap-3">
                <PersonAvatar name={waiting.name ?? waiting.email} photo={null} size="md" />
                <span className="grid min-w-0">
                  <span className="type-label truncate">{waiting.name ?? waiting.email}</span>
                  <span className="type-meta truncate text-muted-foreground">{waiting.email}</span>
                </span>
                <span className="ms-auto inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1 type-meta text-muted-foreground">
                  <Clock className="size-3.5" />
                  {t("linkUntil", { date: fmt.date(waiting.expiresAt) })}
                </span>
              </div>
              <Recovery company={company} />
            </div>
          ) : (
            <>
              <span
                className={cn(
                  line.state === "later" && "text-muted-foreground",
                  (line.state === "now" || line.state === "bad") && "font-semibold"
                )}
              >
                {line.text}
              </span>
              <time className="type-meta text-muted-foreground tabular-nums">
                {line.at ? fmt.time(line.at) : ""}
                {line.who ? ` · ${line.who}` : ""}
              </time>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}

/** While the invitation waits: send it again, or send it to someone else. */
function Recovery({ company }: { company: CompanySummary }) {
  const t = useTranslations("provisioning.handover");
  const invitation = company.invitation!;
  const resend = useInvitationRecovery("resend");
  const reissue = useInvitationRecovery("reissue");
  const replace = useInvitationRecovery("replace");
  const [asking, setAsking] = useState(false);
  const [email, setEmail] = useState("");
  const again = invitation.allowedActions.includes("resend")
    ? resend
    : invitation.allowedActions.includes("reissue")
      ? reissue
      : null;
  const canReplace = invitation.allowedActions.includes("replace");
  const ids = { tenantId: company.tenantId, invitationId: invitation.invitationId };

  if (asking)
    return (
      <form
        className="flex items-center gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          const next = email.trim();
          if (!isEmailAddress(next)) return;
          try {
            await replace.mutateAsync({ ...ids, email: next });
            toast.success(t("replaced", { email: next }));
            setAsking(false);
            setEmail("");
          } catch {
            toast.error(t("replaceFailed"));
          }
        }}
      >
        <Input
          autoFocus
          type="email"
          aria-label={t("replaceLabel")}
          placeholder={t("replaceLabel")}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="h-9 max-w-80"
        />
        <AsyncButton
          size="sm"
          type="submit"
          pending={replace.isLoading} disabled={!isEmailAddress(email.trim())}
        >
          {t("replace")}
        </AsyncButton>
        <Button size="sm" variant="ghost" type="button" onClick={() => setAsking(false)}>
          {t("cancel")}
        </Button>
      </form>
    );

  return (
    <div className="flex items-center gap-2">
      {again ? (
        <AsyncButton
          size="sm"
          variant="outline"
          pending={again.isLoading}
          onClick={async () => {
            try {
              await again.mutateAsync(ids);
              toast.success(t("resent", { email: invitation.email }));
            } catch {
              toast.error(t("resendFailed"));
            }
          }}
        >
          <RefreshCw data-icon="inline-start" />
          {t(again === reissue ? "reissue" : "resend")}
        </AsyncButton>
      ) : null}
      {canReplace ? (
        <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
          <UserPlus data-icon="inline-start" />
          {t("someoneElse")}
        </Button>
      ) : null}
    </div>
  );
}
