"use client";

import { useLocale, useTranslations } from "next-intl";
import type { CompanyMomentDto } from "@repo/api";
import { useAroundTheCompany, usePhoto, usePraiseFeed, useReactToPraise, useTenantSummary } from "@repo/api/query";
import { PageFailure, canAccessCorePeople, resolveFusionAttentionModules, useAuth } from "@repo/auth";
import { Button, PersonAvatar, Skeleton } from "@repo/ds";
import { Clapping, HeartHandshake, Lightbulb, PartyPopper, ThumbsUp } from "@repo/ds/icons";
import { EmptyPart } from "@repo/ds/shell";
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
export const PRAISE_SHOWN = 3;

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
        <div aria-label={t("loading")} className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-[68px] w-full rounded-inset" />)}
        </div>
      ) : moments.error ? (
        <PageFailure error={moments.error} size="row" title={t("failed")} onRetry={() => moments.refetch()} />
      ) : moments.data?.length ? (
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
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
            row
            viewerEmployeeId={user?.employeeId}
            onReact={(item, kind, add) => react.mutate({ praiseId: item.id, kind, add })}
            // Praise opens in Performance's drawer; it's another app, so this is a full navigation.
            onOpen={(item) => window.location.assign(`${PRAISE_TAB}&praise=${item.id}`)}
          />
        )
      ) : null}
      {nothing ? (
        <EmptyPart title={t("quiet")} action={performance ? (
          <Button asChild variant="outline" size="sm">
            <a href={`${PRAISE_TAB}&compose=praise`}><Clapping data-icon="inline-start" aria-hidden />{t("givePraise")}</a>
          </Button>
        ) : undefined} />
      ) : null}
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
  const days = moment.daysOff ?? 0;
  const what =
    moment.kind === "Joins"
      ? t(past ? "joined" : "joins", { day })
      : moment.kind === "Anniversary"
        ? t("anniversary", { years: moment.years ?? 1, day })
        : days < 14 ? t("backDays", { days }) : t("backWeeks", { weeks: Math.round(days / 7) });
  const href = canAccessCorePeople(user) ? `/core/people/${encodeURIComponent(moment.employeeKey)}` : null;
  const name = (
    <span className="grid min-w-0 gap-0.5">
      <span className="truncate text-[14.5px] font-semibold">{moment.displayName}</span>
      <span className="truncate text-[13px]">{what}</span>
    </span>
  );
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-inset bg-inlay py-3 ps-3 pe-2">
      <PersonAvatar name={moment.displayName} photo={photo} size="lg" className="bg-card" />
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
