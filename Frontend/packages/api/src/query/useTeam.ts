"use client";

import { useMemo } from "react";
import { coreTeamQueryKeys, createCoreTeamApi, type TeamEventKind } from "../core-team";
import { conversationQueryKeys, createConversationsApi } from "../performance-conversations";
import { createPerformanceApi, performanceQueryKeys } from "../performance";
import { createReviewsApi, reviewQueryKeys } from "../performance-reviews";
import { createPlatformApiClient } from "../platform";
import { useApiQuery } from "./useApiQuery";
import { usePhotos } from "./usePhoto";

/** The Team page's band, rail and Coming up from Core HR: the caller's own team (B-185), shared by Core HR and Performance. */
export function useMyTeam(enabled = true) {
  const api = useMemo(() => createCoreTeamApi(createPlatformApiClient()), []);
  return useApiQuery(coreTeamQueryKeys.mine(), (signal) => api.mine(signal), { enabled });
}

/**
 * Performance's part of the Team page: the manager's 1:1s with their reports and the current year's team (each person's
 * goals and the one thing due, B-434). Only for viewers who can enter Performance; each part loads on its own.
 */
export function useTeamPerformance(enabled = true) {
  const { performance, conversations, reviews } = useMemo(() => {
    const client = createPlatformApiClient();
    return { performance: createPerformanceApi(client), conversations: createConversationsApi(client), reviews: createReviewsApi(client) };
  }, []);
  const context = useApiQuery(performanceQueryKeys.workspaceContext(null), (signal) => performance.getWorkspaceContext(null, signal), { enabled });
  const cycleId = context.data?.selected?.id ?? null;
  const leads = context.data?.destinations.team ?? false;
  const year = useApiQuery(
    performanceQueryKeys.teamYear(cycleId ?? "none"),
    (signal) => performance.getTeamYear(cycleId as string, signal),
    { enabled: enabled && leads && Boolean(cycleId) },
  );
  const oneOnOnes = useApiQuery(conversationQueryKeys.oneOnOnes(), (signal) => conversations.listOneOnOnes(signal), { enabled });
  // Where each person's review stands while a round runs (D-185): their face says ready, sent or late.
  const reviewProgress = useApiQuery(reviewQueryKeys.progress(), (signal) => reviews.getProgress(signal), { enabled: enabled && leads });
  return { context, year, oneOnOnes, reviewProgress };
}

/** A review's step as the band says it: waiting on the manager, with the manager's sent on its way or later, or a late self-review. */
function reviewWord(step: { state: string; isOverdue: boolean } | undefined): TeamBandMember["review"] {
  if (!step) return null;
  if (step.state === "ManagerAssessment") return "ready";
  if (step.state === "SelfAssessment") return step.isOverdue ? "late" : null;
  return step.state === "Calibration" || step.state === "ReadyToFinalize" || step.state === "Finalized" ? "sent" : null;
}

/** One person on the Team page's band, with everything their "what's next" is chosen from (the band words it). */
export interface TeamBandMember {
  employeeId: string;
  employeeKey: string;
  name: string;
  jobTitle: string | null;
  photo: string | null;
  joinsOn: string | null;
  events: { kind: TeamEventKind; date: string; years: number | null }[];
  /** The manager's next 1:1 with them, from Performance. */
  oneOnOneAt: string | null;
  /** The strongest objective signal on their plan this cycle, from Performance. */
  attention: "offTrack" | "atRisk" | null;
  /** On leave today. */
  away: boolean;
  /** Where their review stands in the running round: ready for you to write, sent, or their self-review late. */
  review: "ready" | "sent" | "late" | null;
}

/**
 * The Team page's band, shared by Core HR's Overview and Org chart tabs and Performance's tab: the caller's team from
 * Core HR, joined with Performance's 1:1s and plan signals where the viewer can enter Performance.
 */
export function useTeamBand({ performance = true }: { performance?: boolean } = {}) {
  const team = useMyTeam();
  const perf = useTeamPerformance(performance && Boolean(team.data?.members.length));
  const photos = usePhotos(team.data ? [team.data.manager, team.data.reportsTo, ...team.data.members].map((person) => person?.photoUrl) : []);
  const members = useMemo<TeamBandMember[]>(() => {
    if (!team.data) return [];
    const meetings = new Map((perf.oneOnOnes.data?.reports ?? []).filter((row) => !row.ended).map((row) => [row.with.employeeId, row.nextMeetingAt]));
    const year = new Map((perf.year.data?.people ?? []).map((person) => [person.employeeId, person]));
    const reviews = new Map((perf.reviewProgress.data?.people ?? []).map((person) => [person.employeeKey, person]));
    return team.data.members.map((person) => {
      const statuses = year.get(person.employeeId)?.goals.map((goal) => goal.status) ?? [];
      const kind = statuses.includes("OffTrack") ? "offTrack" : statuses.includes("AtRisk") ? "atRisk" : null;
      return {
        employeeId: person.employeeId,
        employeeKey: person.employeeKey,
        name: person.displayName,
        jobTitle: person.jobTitle,
        photo: (person.photoUrl && photos.get(person.photoUrl)) || null,
        joinsOn: person.joinsOn,
        events: team.data!.comingUp.filter((event) => event.employeeKey === person.employeeKey),
        oneOnOneAt: meetings.get(person.employeeId) ?? null,
        attention: kind,
        away: Boolean(person.leave?.now),
        review: reviewWord(reviews.get(person.employeeKey)),
      };
    });
  }, [team.data, perf.oneOnOnes.data, perf.year.data, perf.reviewProgress.data, photos]);
  return { team, perf, members, managerPhoto: (team.data?.manager.photoUrl && photos.get(team.data.manager.photoUrl)) || null, photos };
}
