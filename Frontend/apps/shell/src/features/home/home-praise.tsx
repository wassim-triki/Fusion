"use client";

import { HeartHandshake, Lightbulb, PartyPopper, ThumbsUp } from "@repo/ds/icons";
import { useTranslations } from "next-intl";
import { usePraiseFeed, useReactToPraise } from "@repo/api/query";
import { resolveFusionAttentionModules, useAuth, PageFailure } from "@repo/auth";
import { Skeleton } from "@repo/ds";
import { PraiseList, type PraiseReactionIcons } from "@repo/performance-ui";
import { HomeCard, HomeLink } from "./home-card";

/** The shell's own glyphs for praise reactions; the shared parts carry none. */
const REACTION_ICONS: PraiseReactionIcons = {
  Applause: <ThumbsUp />,
  Celebrate: <PartyPopper />,
  Insightful: <Lightbulb />,
  ThankYou: <HeartHandshake />,
};

const PRAISE_TAB = "/performance/feedback?tab=praise";

/**
 * The company's latest praise in the home's side column (D-14, D-31, B-378): the newest, quoted, with its reactions and
 * the way to give some. It's Performance's, so it shows only to people who can enter Performance, and a failure there
 * never touches the home.
 */
export function HomePraise() {
  const t = useTranslations("home.praise");
  const { user } = useAuth();
  const entitled = resolveFusionAttentionModules(user).includes("performance");
  const feed = usePraiseFeed({ scope: "all", limit: 1 }, { enabled: entitled && Boolean(user?.tenantId) });
  const react = useReactToPraise();
  if (!entitled) return null;

  return (
    <HomeCard id="home-praise" title={t("title")} link={<HomeLink href={`${PRAISE_TAB}&compose=praise`}>{t("give")}</HomeLink>}>
      {feed.error ? (
        <PageFailure error={feed.error} size="card" title={t("failed")} onRetry={() => feed.refetch()} />
      ) : !feed.data ? (
        <Skeleton aria-label={t("loading")} className="h-28 w-full rounded-inset" />
      ) : (
        <PraiseList
          items={feed.data.items.slice(0, 1)}
          reactionIcons={REACTION_ICONS}
          quote
          viewerEmployeeId={user?.employeeId}
          onReact={(praise, kind, add) => react.mutate({ praiseId: praise.id, kind, add })}
          // Praise opens in Performance's drawer; it's another app, so this is a full navigation.
          onOpen={(praise) => window.location.assign(`${PRAISE_TAB}&praise=${praise.id}`)}
          empty={<p className="type-body-secondary text-muted-foreground">{t("empty")}</p>}
        />
      )}
    </HomeCard>
  );
}
