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
  Plus,
  RefreshCw,
  UserPlus,
} from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import { Input } from "@repo/ds/components/ui/input";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { isEmailAddress } from "@repo/ds/lib/email";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { listCompanies, type CompanySummary } from "@/features/companies/api";
import { colourOf } from "@/features/companies/model";
import { companyKeys } from "@/features/companies/queries";
import { companyHref } from "@/features/companies/routes";
import { useInvitationRecovery } from "@/features/tenants/queries";
import { handoverOf, splitName, type OpenDraft, type StepState } from "./model";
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

  return (
    <div className="grid content-start gap-[22px] px-10 pt-[30px] pb-14">
      <div className="flex items-center gap-5">
        {draft.logo || !company ? (
          <BrandMark
            name={name}
            colour={draft.colour}
            logo={draft.logo}
            size={72}
            className="rounded-surface"
          />
        ) : (
          <BrandMark
            name={name}
            colour={colourOf(company)}
            logo={null}
            size={72}
            className="rounded-surface"
          />
        )}
        <div className="grid min-w-0 flex-1 gap-1">
          <span className="type-body-secondary text-muted-foreground">
            {activated
              ? t("activatedAt", { time: fmt.time(activated) })
              : t("openedNow")}
          </span>
          <h1 className="type-page-title truncate">
            {activated ? t("inHands", { name, first }) : t("isOpen", { name })}
          </h1>
          <span className="type-code text-muted-foreground">
            {company?.slug}
          </span>
        </div>
        <Button variant="outline" onClick={onAnother}>
          <Plus data-icon="inline-start" />
          {t("another")}
        </Button>
        <Button asChild>
          <Link href={companyHref(tenantId)}>
            {t("page", { name: short })}
            <ChevronRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_440px] items-start gap-8">
        <section className="rounded-surface bg-card">
          <div className="flex h-[60px] items-center gap-3 px-6">
            <h2 className="type-section-title me-auto">{t("title")}</h2>
            <span className="type-meta text-muted-foreground">{t("live")}</span>
          </div>
          {company ? (
            <Steps company={company} first={first} name={name} />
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
            <div aria-busy className="grid gap-3 px-6 pb-5">
              <span className="sr-only">{t("loading")}</span>
              {[0, 1, 2, 3].map((row) => (
                <Skeleton key={row} className="h-7 w-2/3" />
              ))}
            </div>
          )}
          {company && !activated && company.invitation ? (
            <Recovery company={company} />
          ) : null}
        </section>
        <OpenPreview draft={draft} view={view} onView={setView} />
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
}: {
  company: CompanySummary;
  first: string;
  name: string;
}) {
  const t = useTranslations("provisioning.handover");
  const fmt = useFormat();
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
          className="relative grid grid-cols-[30px_1fr_auto] items-center gap-3 py-[11px]"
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
        </li>
      ))}
    </ol>
  );
}

/** While the invitation waits: send it again, or send it to someone else. */
function Recovery({ company }: { company: CompanySummary }) {
  const t = useTranslations("provisioning.handover");
  const fmt = useFormat();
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
        className="flex items-center gap-3 border-t border-border px-6 py-[18px]"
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
        <Button
          size="sm"
          type="submit"
          disabled={!isEmailAddress(email.trim()) || replace.isLoading}
        >
          {t("replace")}
        </Button>
        <Button size="sm" variant="ghost" type="button" onClick={() => setAsking(false)}>
          {t("cancel")}
        </Button>
      </form>
    );

  return (
    <div className="flex items-center gap-3 border-t border-border px-6 py-[18px]">
      {again ? (
        <Button
          size="sm"
          variant="outline"
          disabled={again.isLoading}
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
        </Button>
      ) : null}
      {canReplace ? (
        <Button size="sm" variant="outline" onClick={() => setAsking(true)}>
          <UserPlus data-icon="inline-start" />
          {t("someoneElse")}
        </Button>
      ) : null}
      <span className="type-meta ms-auto text-muted-foreground">
        {t("linkUntil", { date: fmt.date(invitation.expiresAt) })}
      </span>
    </div>
  );
}
