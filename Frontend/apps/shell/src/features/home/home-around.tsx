"use client";

import { useLocale, useTranslations } from "next-intl";
import type { CompanyMomentDto } from "@repo/api";
import { useAroundTheCompany, usePhoto, usePraiseFeed, useReactToPraise, useTenantSummary } from "@repo/api/query";
import { PageFailure, canAccessCorePeople, resolveFusionAttentionModules, useAuth } from "@repo/auth";
import { Button, PersonAvatar, Skeleton } from "@repo/ds";
import { HeartHandshake, Lightbulb, PartyPopper, ThumbsUp } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { PraiseList, type PraiseReactionIcons } from "@repo/performance-ui";
import { HomeCard } from "./home-card";

/** The shell's own glyphs for praise reactions; the shared parts carry none. */
const REACTION_ICONS: PraiseReactionIcons = {
  Applause: <ThumbsUp />,
  Celebrate: <PartyPopper />,
  Insightful: <Lightbulb />,
  ThankYou: <HeartHandshake />,
};

const PRAISE_TAB = "/performance/feedback?tab=praise";
const PRAISE_SHOWN = 1;

/** Praise to that person, composed in Performance: a moment's one answer (D-114). */
const praiseTo = (employeeId: string) => `${PRAISE_TAB}&compose=praise&to=${encodeURIComponent(employeeId)}`;

const localDate = (iso: string) => new Date(`${iso}T12:00:00`);
const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/**
 * Around the company on Home (D-114): the company's joiners, anniversaries and people back from leave this week, each
 * with its one answer (Welcome, Congrats, Say hi: praise to them), then the company's latest praise with its reactions
 * (Give praise itself is the greeting's).
 * Moments are Core HR's and praise is Performance's; either failing leaves the other standing.
 */
export function HomeAround() {
  const t = useTranslations("home.around");
  const { user } = useAuth();
  const company = useTenantSummary().data?.name;
  const performance = resolveFusionAttentionModules(user).includes("performance");
  const moments = useAroundTheCompany();
  const feed = usePraiseFeed({ scope: "all", limit: PRAISE_SHOWN }, { enabled: performance && Boolean(user?.tenantId) });
  const react = useReactToPraise();
  const praise = feed.data?.items.slice(0, PRAISE_SHOWN) ?? [];
  const nothing = moments.data?.length === 0 && (!performance || (feed.data && praise.length === 0));

  return (
    <HomeCard id="home-around" title={company ? t("title", { company }) : t("titlePlain")}>
      {moments.isLoading ? (
        <div aria-label={t("loading")} className="grid gap-3">
          <Skeleton className="h-10 w-full rounded-inset" />
          <Skeleton className="h-10 w-full rounded-inset" />
        </div>
      ) : moments.error ? (
        <PageFailure error={moments.error} size="row" title={t("failed")} onRetry={() => moments.refetch()} />
      ) : moments.data?.length ? (
        <ul className="grid">
          {moments.data.map((moment) => (
            <Moment key={`${moment.kind}-${moment.employeeId}-${moment.date}`} moment={moment} answer={performance} />
          ))}
        </ul>
      ) : null}
      {performance ? (
        feed.error ? (
          <PageFailure error={feed.error} size="row" title={t("praiseFailed")} onRetry={() => feed.refetch()} />
        ) : !feed.data ? (
          <Skeleton aria-label={t("praiseLoading")} className="h-28 w-full rounded-inset" />
        ) : (
          <PraiseList
            items={praise}
            reactionIcons={REACTION_ICONS}
            quote
            viewerEmployeeId={user?.employeeId}
            onReact={(item, kind, add) => react.mutate({ praiseId: item.id, kind, add })}
            // Praise opens in Performance's drawer; it's another app, so this is a full navigation.
            onOpen={(item) => window.location.assign(`${PRAISE_TAB}&praise=${item.id}`)}
          />
        )
      ) : null}
      {nothing ? <p className="type-body-secondary text-muted-foreground">{t("quiet")}</p> : null}
    </HomeCard>
  );
}

function Moment({ moment, answer }: { moment: CompanyMomentDto; answer: boolean }) {
  const t = useTranslations("home.around");
  const locale = useLocale();
  const { user } = useAuth();
  const photo = usePhoto(moment.photoUrl);
  const today = new Date();
  const todayIso = isoDay(today);
  const day = moment.date === todayIso ? t("today") : dateFormatter({ weekday: "short", day: "numeric" }, locale).format(localDate(moment.date));
  const past = moment.date < todayIso;
  const title =
    moment.kind === "Joins"
      ? t(past ? "joined" : "joins", { name: moment.displayName })
      : moment.kind === "Anniversary"
        ? t("anniversary", { name: moment.displayName, years: moment.years ?? 1 })
        : t("back", { name: moment.displayName });
  const days = moment.daysOff ?? 0;
  const detail = moment.kind === "Back" ? (days < 14 ? t("daysOff", { days }) : t("weeksOff", { weeks: Math.round(days / 7) })) : moment.jobTitle;
  const href = canAccessCorePeople(user) ? `/core/people/${encodeURIComponent(moment.employeeKey)}` : null;
  const name = (
    <span className="min-w-0">
      <span className="block truncate text-[13.5px]">{title}</span>
      <small className="block truncate text-xs text-muted-foreground">{[day, detail].filter(Boolean).join(" · ")}</small>
    </span>
  );
  return (
    <li className="flex min-w-0 items-center gap-2.5 border-t border-border py-2.5 first:border-t-0 first:pt-0">
      <PersonAvatar name={moment.displayName} photo={photo} size="md" />
      {href ? <a href={href} className="min-w-0 rounded-inset text-foreground hover:text-primary-ink">{name}</a> : <span className="min-w-0 text-foreground">{name}</span>}
      {answer ? (
        <Button asChild size="sm" variant="ghost" className="ms-auto shrink-0">
          <a href={praiseTo(moment.employeeId)} aria-label={t(`answerLabel.${moment.kind}`, { name: moment.displayName })}>
            {moment.kind === "Anniversary" ? <PartyPopper aria-hidden /> : moment.kind === "Joins" ? <HeartHandshake aria-hidden /> : <ThumbsUp aria-hidden />}
            {t(`answer.${moment.kind}`)}
          </a>
        </Button>
      ) : null}
    </li>
  );
}
