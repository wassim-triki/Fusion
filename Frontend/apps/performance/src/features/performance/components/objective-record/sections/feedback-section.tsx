"use client";

import { useState } from "react";
import type { FeedbackRequestRowDto } from "@repo/api";
import { Said } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import { cn } from "@repo/ds/lib/utils";
import { AvatarStack, RequestPanel } from "@repo/performance-ui";
import { Button } from "@repo/ds/components/ui/button";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { MessagesSquare } from "@repo/ds/icons";
import { useFeedbackList, useFeedbackRequests } from "../../../api/use-conversations";
import { FeedbackComposer, RequestComposer } from "../../conversations/composers";
import { FeedbackDrawer } from "../../conversations/drawers";
import { FeedbackCard } from "../../conversations/feedback-workspace";
import type { ObjectiveRecord } from "../objective-record-model";
import { RecordSection } from "./record-primitives";
import { useTranslations } from "next-intl";

/**
 * Feedback about this objective that the viewer may read (D-13, R3), with the one action that fits them: its owner
 * asks colleagues about it; anyone else gives its owner feedback about it. Feedback opens over the record.
 */
export function FeedbackSection({ record }: { record: ObjectiveRecord }) {
  const t = useTranslations("objective.FeedbackSection");
  const { canGiveFeedback, canAskForFeedback } = record.source;
  const list = useFeedbackList({ cycleId: record.ref.cycleId, objectiveId: record.ref.objectiveId, limit: 20 });
  const [composing, setComposing] = useState<"give" | "ask" | null>(null);
  const requests = useFeedbackRequests(canAskForFeedback);
  const [open, setOpen] = useState<string | null>(null);
  const [openRequest, setOpenRequest] = useState<string | null>(null);
  const items = list.data?.items ?? [];
  // The owner's open requests about this objective, until everyone asked has answered or declined.
  const waiting = (requests.data?.mine ?? []).filter(
    (row) => row.state === "Open" && row.subject?.objectiveId === record.ref.objectiveId && (row.invitees ?? []).some((i) => i.status === "Waiting"),
  );
  const objective = { cycleId: record.ref.cycleId, objectiveId: record.ref.objectiveId, title: record.title };

  if (!canGiveFeedback && !canAskForFeedback && items.length === 0) return null;

  const action = canAskForFeedback ? (
    <Button variant="outline" size="sm" onClick={() => setComposing("ask")}>
      <MessagesSquare data-icon="inline-start" aria-hidden />
      {t("askForFeedbackOnThis")}
    </Button>
  ) : canGiveFeedback ? (
    <Button variant="outline" size="sm" onClick={() => setComposing("give")}>
      <MessagesSquare data-icon="inline-start" aria-hidden />
      {t("giveFeedback")}
    </Button>
  ) : undefined;

  return (
    <RecordSection label={items.length > 0 ? t("feedback", { length: items.length }) : t("feedback2")} action={action}>
      {list.isLoading ? (
        <Skeleton className="h-16 w-full rounded-surface" />
      ) : items.length === 0 && waiting.length === 0 ? null : (
        <ul className="space-y-2">
          {waiting.map((row) => <WaitingRequest key={row.id} row={row} onOpen={setOpenRequest} />)}
          {items.map((item) => <FeedbackCard key={item.id} feedback={item} view="received" onOpen={setOpen} hideSubject />)}
        </ul>
      )}
      <FeedbackDrawer feedbackId={open} initial={items.find((item) => item.id === open)} onClose={() => setOpen(null)} />
      <RequestPanel requestId={openRequest} onClose={() => setOpenRequest(null)} />
      {composing === "give" ? (
        <FeedbackComposer
          receiver={{ employeeId: record.accountable.id, displayName: record.accountable.name ?? "Its owner", subtitle: null }}
          objective={objective}
          onClose={() => setComposing(null)}
        />
      ) : null}
      {composing === "ask" ? <RequestComposer objective={objective} onClose={() => setComposing(null)} /> : null}
    </RecordSection>
  );
}

/** A request about this objective still waiting on someone: who, by when, and the question; it opens beside the record. */
function WaitingRequest({ row, onOpen }: { row: FeedbackRequestRowDto; onOpen: (id: string) => void }) {
  const t = useTranslations("objective.FeedbackSection");
  const format = useFormat();
  const people = (row.invitees ?? []).filter((i) => i.status === "Waiting").map((i) => i.person);
  const names = people.map((person) => person.name ?? t("aColleague"));
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(row.id)}
        className="flex w-full flex-col gap-3 rounded-surface bg-popover p-surface text-start dark:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex w-full items-center gap-3">
          <AvatarStack names={names} ids={people.map((person) => person.id)} size="lg" max={3} />
          <span className="min-w-0 flex-1 truncate type-label text-foreground">{t("waitingOn", { names: new Intl.ListFormat(format.locale, { type: "conjunction" }).format(names) })}</span>
          <span className={cn("type-body-secondary tabular-nums", row.overdue ? "text-destructive" : "text-foreground")}>
            {t(row.overdue ? "overdueSince" : "dueOn", { date: format.date(row.dueDate) })}
          </span>
        </span>
        <Said as="span" className="line-clamp-2">{row.question}</Said>
      </button>
    </li>
  );
}
