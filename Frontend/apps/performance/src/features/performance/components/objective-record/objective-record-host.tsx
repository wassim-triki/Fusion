"use client";

import { useMemo, useState } from "react";
import { performanceFailure } from "../../api/performance-failure";
import { classifyApiError } from "@repo/api";
import { SheetTitle } from "@repo/ds/components/ui/sheet";
import { useCurrentCycle, useCycle, useGoal } from "../../api/use-performance";
import { useWorkspaceContext } from "../../api/use-workspace";
import { CompanyComposerHost } from "../goals/company-composer-host";
import { OrgComposerHost } from "../goals/org-composer-host";
import type { ObjectiveRef } from "./objective-ref";
import { toObjectiveRecord, type ObjectiveRecord, type RecordSectionId } from "./objective-record-model";
import { ObjectiveRecordSheet, type RecordSheetState } from "./objective-record-sheet";
import { RecordActions } from "./record-actions";
import { GoalHead, GoalHero, GoalUnits } from "./goal-panel";
import { GoalUpdates, UpdateForm } from "./goal-updates";
import { DetailsSection } from "./sections/details-section";
import { DescriptionSection } from "./sections/description-section";
import { FeedbackSection } from "./sections/feedback-section";
import { StatusSection } from "./sections/status-section";
import { useObjectiveRecord } from "./use-objective-record";
import { RecordRequestBand, RequestUpdateAction } from "../update-requests/update-requests";
import { useSay } from "@repo/ds/lib/say";

/**
 * The one objective record, always a sheet over a workspace: opening it intercepts its canonical
 * cycle-and-objective address; landing on that address directly goes to the record's home first (RecordLanding). Either way the host fetches the detail for exactly the addressed Cycle, never "the
 * current" one, and owns the record's task mode and the composers its Edit action opens.
 */
export function ObjectiveRecordHost({ reference }: { reference: ObjectiveRef }) {
  const { mode, open, close } = useObjectiveRecord();
  const openRef: ObjectiveRef | null = reference;

  // Keep the last reference while the sheet animates closed, so content doesn't flash to loading.
  const [shownRef, setShownRef] = useState<ObjectiveRef | null>(openRef);
  if (openRef && (openRef.cycleId !== shownRef?.cycleId || openRef.objectiveId !== shownRef?.objectiveId)) {
    setShownRef(openRef);
  }

  const detail = useGoal(shownRef?.cycleId ?? null, shownRef?.objectiveId ?? null);
  const cycle = useCycle(shownRef?.cycleId ?? null);
  const current = useCurrentCycle();
  const context = useWorkspaceContext();
  const [editing, setEditing] = useState<{ kind: ObjectiveRecord["kind"]; objectiveId: string } | null>(null);

  // Only trust data that belongs to the reference being shown — a query keeping its previous result while
  // the next one loads must not paint the old objective into the new record.
  const matches = detail.data?.node.id === shownRef?.objectiveId && detail.data?.cycleId === shownRef?.cycleId;
  const model = useSay("objective.model");
  const record = useMemo(() => (matches && detail.data ? toObjectiveRecord(detail.data, model) : null), [matches, detail.data, model]);

  const state: RecordSheetState = performanceFailure(detail.error).unavailable
    ? { status: "denied" }
    : record
    ? { status: "ready", record }
    : detail.error
      ? ["auth", "validation"].includes(classifyApiError(detail.error))
        ? { status: "denied" }
        : { status: "error", onRetry: () => void detail.refetch() }
      : { status: "loading" };

  // Organization direction is a workspace for the current Cycle; a record from another Cycle reads in place.
  const canOpenDirection =
    (context.data?.capabilities.canViewOrgDirection ?? false) && shownRef?.cycleId === current.data?.cycle.id;
  // Updating progress is a new entry on top of the goal's updates, inside the drawer (D-108); an address asking to
  // record opens the drawer with it.
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  // The update just saved, so it arrives in the list where the eye can find it.
  const [savedId, setSavedId] = useState<string | null>(null);
  const canUpdate = Boolean(record?.can.updateProgress && record.isExecuting);
  const composing = canUpdate && (updatingId === record?.ref.objectiveId || mode === "record");
  const update = canUpdate ? () => setUpdatingId(record!.ref.objectiveId) : undefined;
  const setComposing = (next: boolean) => {
    setUpdatingId(next && record ? record.ref.objectiveId : null);
    if (!next && mode === "record" && record) open(record.ref, { replace: true });
  };

  return (
    <>
      <ObjectiveRecordSheet
        open={openRef !== null}
        onOpenChange={(next) => {
          if (!next) close();
        }}
        state={state}
        header={(r) => (
          <>
            <GoalHead record={r} titleAs={SheetTitle} onOpen={(ref) => open(ref, { replace: true })} />
            {r.kind === "plan" && r.source.plan && r.isExecuting && !r.can.updateProgress && r.source.plan.canRequestUpdate ? (
              <div className="mt-4">
                <RequestUpdateAction cycleId={r.ref.cycleId} planId={r.source.plan.planId}
                  personName={r.source.plan.owner.name ?? "this person"} objective={{ id: r.ref.objectiveId, title: r.title }} />
              </div>
            ) : null}
          </>
        )}
        renderSection={(id, r) => renderSection(id, r, (ref) => open(ref, { replace: true }), { update, composing, setComposing, savedId, setSavedId })}
        actions={(r) => (
          <RecordActions
            record={r}
            canOpenDirection={canOpenDirection}
            onEdit={() => setEditing({ kind: r.kind, objectiveId: r.ref.objectiveId })}
            onRemoved={close}
          />
        )}
      />

      {editing && cycle.data ? (
        editing.kind === "company" ? (
          <CompanyComposerHost
            cycle={cycle.data.cycle}
            state={{ mode: "edit", objectiveId: editing.objectiveId }}
            onClose={() => setEditing(null)}
          />
        ) : (
          <OrgComposerHost
            cycle={cycle.data.cycle}
            state={{ mode: "edit", objectiveId: editing.objectiveId }}
            ownUnit={null}
            onClose={() => setEditing(null)}
          />
        )
      ) : null}
    </>
  );
}

function renderSection(
  id: RecordSectionId,
  record: ObjectiveRecord,
  open: (ref: ObjectiveRef) => void,
  { update, composing, setComposing, savedId, setSavedId }: {
    update: (() => void) | undefined;
    composing: boolean;
    setComposing: (next: boolean) => void;
    savedId: string | null;
    setSavedId: (id: string | null) => void;
  }
) {
  switch (id) {
    case "hero":
      return (
        <GoalHero
          record={record}
          onUpdate={composing ? undefined : update}
          form={composing ? (onDraft) => (
            <UpdateForm record={record} onDraft={onDraft} onClose={() => setComposing(false)}
              onSaved={(id) => { setSavedId(id); setComposing(false); }} />
          ) : undefined}
        />
      );
    case "ask":
      return record.source.plan ? (
        <RecordRequestBand cycleId={record.ref.cycleId} planId={record.source.plan.planId} objectiveId={record.ref.objectiveId} />
      ) : null;
    case "status":
      return <StatusSection record={record} />;
    case "details":
      return <DetailsSection record={record} />;
    case "story":
      return <GoalUpdates record={record} savedId={savedId} />;
    case "units":
      return <GoalUnits record={record} onOpen={open} />;
    case "description":
      return <DescriptionSection record={record} />;
    case "feedback":
      return <FeedbackSection record={record} />;
  }
}
