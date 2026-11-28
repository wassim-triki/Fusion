"use client";

import { useTranslations } from "next-intl";
import { Check, Home, LogIn, Mail } from "@repo/ds/icons";
import { Segmented } from "@repo/ds/choice";
import { cn } from "@repo/ds/lib/utils";
import { inkOn } from "@/features/companies/model";
import { NO_COLOUR, splitName, type OpenDraft } from "./model";

export type PreviewView = "day" | "signin" | "mail";

/** The company's mark as they'll see it: their logo, or their initial on their colour. */
export function BrandMark({
  name,
  colour,
  logo,
  size,
  className,
}: {
  name: string;
  colour: string;
  logo: string | null;
  size: number;
  className?: string;
}) {
  if (logo)
    return (
      // A data URL the person just chose; next/image has nothing to optimise.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo}
        alt=""
        className={cn("shrink-0 bg-white object-contain p-[5px]", className)}
        style={{ width: size, height: size }}
      />
    );
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 select-none place-items-center font-bold",
        className
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.round(size * 0.45),
        background: colour,
        color: inkOn(colour),
      }}
    >
      {(name.trim()[0] ?? "?").toLocaleUpperCase()}
    </span>
  );
}

/** Their side of the opening, drawn live from the form: their first day, their sign-in, their invitation. */
export function OpenPreview({
  draft,
  view,
  onView,
}: {
  draft: OpenDraft;
  view: PreviewView;
  onView: (view: PreviewView) => void;
}) {
  const t = useTranslations("provisioning.preview");
  // Empty until the administrator's name is typed; each line then reads without a name.
  const first = splitName(draft.admin).first;
  return (
    <div className="sticky top-0 grid gap-3">
      <Segmented<PreviewView>
        tone="quiet"
        size="sm"
        label={t("label")}
        value={view}
        onChange={onView}
        options={[
          {
            value: "day",
            label: first ? t("day", { first }) : t("dayAnyone"),
            icon: <Home className="size-3.5" />,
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
      <div className="overflow-hidden rounded-detail bg-card ring-1 ring-border">
        {view === "day" ? (
          <DayOne draft={draft} first={first} />
        ) : view === "signin" ? (
          <SignIn draft={draft} />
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

function DayOne({ draft, first }: { draft: OpenDraft; first: string }) {
  const t = useTranslations("provisioning.preview");
  const name = companyName(draft, t("yourCompany"));
  const colour = draft.colour;
  const has = (module: string) => draft.modules.includes(module as never);
  const made = draft.logo !== null || colour !== NO_COLOUR;
  const groups: [string, string[]][] = [
    ["Core HR", [t("navPeople"), t("navOrganization"), t("navChanges")]],
    ...(has("Performance")
      ? ([["Performance", [t("navYear"), t("navGoals"), t("navOneOnOnes")]]] as [string, string[]][])
      : []),
    ...(has("Learning") ? ([["Learning", [t("navCourses")]]] as [string, string[]][]) : []),
    ...(has("Recruitment") ? ([["Recruitment", [t("navOpenings")]]] as [string, string[]][]) : []),
    ...(has("Interview") ? ([["Interview", [t("navSchedule")]]] as [string, string[]][]) : []),
  ];
  const steps: [string, boolean, string | null][] = [
    [t("makeItYours"), made, made ? t("madeYours") : null],
    [t("bringPeople"), false, t("fromSpreadsheet")],
    [t("inviteManagers"), false, null],
    [has("Performance") ? t("startYear") : t("whoSeesWhat"), false, null],
  ];
  return (
    <div className="grid h-[440px] grid-cols-[170px_1fr] text-[12.5px]">
      <div className="grid content-start gap-px bg-sidebar px-2.5 py-3.5 text-sidebar-foreground">
        <div className="mb-2.5 flex items-center gap-2">
          <BrandMark
            name={name}
            colour={colour}
            logo={draft.logo}
            size={26}
            className="rounded-detail"
          />
          <div className="grid min-w-0">
            <b className="truncate">{name}</b>
            <span className="text-[11px] text-sidebar-foreground/60">Fusion</span>
          </div>
        </div>
        <div className="rounded-detail bg-sidebar-accent px-2 py-[5px] text-sidebar-accent-foreground">
          {t("navHome")}
        </div>
        {groups.map(([group, items]) => (
          <div key={group} className="grid gap-px">
            <div className="px-2 pt-[9px] pb-[3px] font-semibold">{group}</div>
            {items.map((item) => (
              <div
                key={item}
                className="px-2 py-[5px] text-sidebar-foreground/60"
              >
                {item}
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="relative grid content-start gap-2 bg-background px-[22px] py-5">
        <span className="type-meta text-muted-foreground">{t("dayOne")}</span>
        <div className="type-section-title text-[22px]">
          {first ? t("welcome", { first }) : t("welcomeAnyone")}
        </div>
        <div className="mt-1.5 grid gap-2.5 rounded-control bg-card px-4 py-3.5">
          <div className="flex justify-between gap-3">
            <b className="truncate">
              {draft.name.trim() ? t("settingUp", { name }) : t("settingUpYours")}
            </b>
            <span className="type-meta text-muted-foreground tabular-nums">
              {t("progress", { done: made ? 1 : 0 })}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-inlay">
            <i
              className="block h-full rounded-full transition-[width] duration-300"
              style={{ width: made ? "25%" : "2%", background: colour }}
            />
          </div>
          {steps.map(([label, done, sub]) => (
            <div key={label} className="flex items-start gap-2.5">
              {done ? (
                <span
                  className="grid size-[18px] shrink-0 place-items-center rounded-full"
                  style={{ background: colour, color: inkOn(colour) }}
                >
                  <Check className="size-[11px]" />
                </span>
              ) : (
                <span className="size-[18px] shrink-0 rounded-full border-[1.5px] border-dashed border-border" />
              )}
              <div className="grid">
                <span
                  className={cn(done && "text-muted-foreground line-through")}
                >
                  {label}
                </span>
                {sub ? (
                  <span className="type-meta text-muted-foreground">{sub}</span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
        {has("Assistant") ? (
          <span
            aria-hidden="true"
            className="absolute end-[18px] bottom-[18px] grid size-10 place-items-center rounded-full text-lg font-bold"
            style={{ background: colour, color: inkOn(colour) }}
          >
            ?
          </span>
        ) : null}
      </div>
    </div>
  );
}

function SignIn({ draft }: { draft: OpenDraft }) {
  const t = useTranslations("provisioning.preview");
  const name = companyName(draft, t("yourCompany"));
  const colour = draft.colour;
  return (
    <div className="grid h-[420px] grid-cols-2">
      <div
        className="flex flex-col justify-between p-7 transition-colors duration-300"
        style={{
          background: `color-mix(in oklab, ${colour} 30%, var(--card))`,
        }}
      >
        <BrandMark
          name={name}
          colour={colour}
          logo={draft.logo}
          size={64}
          className="rounded-control"
        />
        <div>
          <div className="type-moment text-[28px] break-words">{name}</div>
          <div className="type-meta mt-1.5 text-muted-foreground">
            {t("onFusion")}
          </div>
        </div>
      </div>
      <div className="grid content-center gap-2.5 bg-background p-7">
        <div className="type-section-title text-xl">
          {t("signInTo", { name })}
        </div>
        <div className="h-[34px] rounded-control bg-inlay" />
        <div className="h-[34px] rounded-control bg-inlay" />
        <div
          className="grid h-[34px] place-items-center rounded-control text-[13px] font-semibold transition-colors duration-300"
          style={{ background: colour, color: inkOn(colour) }}
        >
          {t("signIn")}
        </div>
      </div>
    </div>
  );
}

function Invitation({ draft, first }: { draft: OpenDraft; first: string }) {
  const t = useTranslations("provisioning.preview");
  const name = companyName(draft, t("yourCompany"));
  const colour = draft.colour;
  return (
    <div className="grid h-[420px] content-start gap-3.5 bg-card px-9 py-7">
      <div className="flex items-center gap-2.5 border-b border-border pb-3.5">
        <BrandMark
          name={name}
          colour={colour}
          logo={draft.logo}
          size={36}
          className="rounded-control-sm"
        />
        <b className="truncate">{name}</b>
        <span className="type-meta ms-auto text-muted-foreground">{t("via")}</span>
      </div>
      <div className="type-section-title">
        {first ? t("mailTitle", { first, name }) : t("mailTitleAnyone", { name })}
      </div>
      <p className="m-0 max-w-[56ch]">{t("mailBody", { name })}</p>
      <span
        className="inline-flex h-[38px] items-center justify-self-start rounded-control px-[18px] font-semibold transition-colors duration-300"
        style={{ background: colour, color: inkOn(colour) }}
      >
        {t("mailCta", { name })}
      </span>
      <p className="type-meta m-0 text-muted-foreground">
        {t("mailFoot", { email: draft.email.trim() || "…" })}
      </p>
    </div>
  );
}
