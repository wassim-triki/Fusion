"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@repo/auth";
import { PageSkeleton } from "@repo/ds/shell";
import { useSay } from "@repo/ds/lib/say";
import { planHref, withCycle } from "@/lib/performance-routes";
import { useGoal } from "../../api/use-performance";
import { toObjectiveRecord, type ObjectiveRecord } from "./objective-record-model";
import { parseObjectiveMode, withObjectiveRef, type ObjectiveRef } from "./objective-ref";

/** The workspace a record sits over: the viewer's own goals, the owner's plan, or the company's goals. */
function recordHome(record: ObjectiveRecord | null, viewerEmployeeId: string | null): string {
  if (!record) return "/goals";
  const plan = record.source.plan;
  if (record.kind === "plan" && plan) {
    return plan.owner.id === viewerEmployeeId ? "/goals?tab=you" : planHref({ cycleId: record.ref.cycleId, planId: plan.planId });
  }
  return "/goals?tab=company";
}

/**
 * Landing on a record's own address (a reload, a notification, search) has no workspace under it. The record is
 * never a page of its own: go to its home with the record open on top, so it reads as it does everywhere else.
 */
export function RecordLanding({ reference }: { reference: ObjectiveRef }) {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();
  const model = useSay("objective.model");
  const detail = useGoal(reference.cycleId, reference.objectiveId);
  const settled = Boolean(detail.data) || Boolean(detail.error);
  const record = detail.data ? toObjectiveRecord(detail.data, model) : null;
  const home = settled ? withCycle(recordHome(record, user?.employeeId ?? null), reference.cycleId) : null;

  useEffect(() => {
    if (!home) return;
    const [path, query = ""] = home.split("?", 2);
    router.replace(`${path}${withObjectiveRef(new URLSearchParams(query), reference, parseObjectiveMode(params))}`, { scroll: false });
  }, [router, home, reference, params]);

  return <PageSkeleton rows={4} />;
}
