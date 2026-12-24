"use client";

import { useTranslations } from "next-intl";
import { ChartNoAxesColumn, LogIn, Mail } from "@repo/ds/icons";
import { Segmented } from "@repo/ds/choice";
import { cn } from "@repo/ds/lib/utils";
import { InsightsPreview, SignInPreview, type BrandDraftView } from "@repo/auth/brand-previews";
import { splitName, type OpenDraft } from "./model";

export type PreviewView = "insights" | "signin" | "mail";

/** Their side of the opening, drawn live from the form: their first day, their sign-in, their invitation. */
export function OpenPreview({
  draft,
  view,
  onView,
  fill = false,
}: {
  draft: OpenDraft;
  view: PreviewView;
  onView: (view: PreviewView) => void;
  /** Stretch to the column's height (the handover), the screen centred in a framed well. */
  fill?: boolean;
}) {
  const t = useTranslations("provisioning.preview");
  // Empty until the administrator's name is typed; each line then reads without a name.
  const first = splitName(draft.admin).first;
  // The company as its people will see it: the same screens Brand previews, before it has set a colour or a logo.
  const brand: BrandDraftView = {
    name: companyName(draft, t("yourCompany")),
    color: null,
    language: "en",
    logoSrc: null,
    welcomeLine: null,
    modules: draft.modules,
  };
  return (
    <div className={fill ? "flex h-full flex-col gap-3 rounded-surface bg-card p-4" : "sticky top-bar-0 grid gap-3"}>
      <Segmented<PreviewView>
        size="sm"
        label={t("label")}
        value={view}
        onChange={onView}
        options={[
          {
            value: "insights",
            label: t("insights"),
            icon: <ChartNoAxesColumn className="size-3.5" />,
          },
          {
            value: "signin",
            label: t("signin"),
            icon: <LogIn className="size-3.5" />,
          },
          {
            value: "mail",
            label: t("mail"),
            icon: <Mail className="size-3.5" />,
          },
        ]}
      />
      <div
        className={cn(
          view === "mail" && "overflow-hidden rounded-detail bg-card ring-1 ring-border",
          fill && "grid flex-1 content-center"
        )}
      >
        {view === "insights" ? (
          <InsightsPreview draft={brand} label={t("insights")} />
        ) : view === "signin" ? (
          <SignInPreview draft={brand} label={t("signin")} />
        ) : (
          <Invitation draft={draft} first={first} />
        )}
      </div>
    </div>
  );
}

function companyName(draft: OpenDraft, fallback: string): string {
  return draft.name.trim() || fallback;
}

function Invitation({ draft, first }: { draft: OpenDraft; first: string }) {
  const t = useTranslations("provisioning.preview");
  const name = companyName(draft, t("yourCompany"));
  return (
    <div className="grid h-[420px] content-start gap-3.5 bg-card px-9 py-7 max-sm:h-auto max-sm:px-5">
      <div className="flex items-center gap-2.5 border-b border-border pb-3.5">
        <b className="truncate">{name}</b>
        <span className="type-meta ms-auto text-muted-foreground">{t("via")}</span>
      </div>
      <div className="type-section-title">
        {first ? t("mailTitle", { first, name }) : t("mailTitleAnyone", { name })}
      </div>
      <p className="m-0 max-w-[56ch]">{t("mailBody", { name })}</p>
      <span
        className="inline-flex h-[38px] items-center justify-self-start rounded-control bg-primary px-[18px] font-semibold text-primary-foreground"
      >
        {t("mailCta", { name })}
      </span>
      <p className="type-meta m-0 text-muted-foreground">
        {t("mailFoot", { email: draft.email.trim() || "…" })}
      </p>
    </div>
  );
}
