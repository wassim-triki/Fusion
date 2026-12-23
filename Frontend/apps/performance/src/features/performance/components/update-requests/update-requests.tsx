"use client";

import { useState } from "react";
import { toast } from "@repo/ds/toast";
import type { UpdateRequestDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@repo/ds/components/ui/dialog";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton, Said } from "@repo/ds/shell";
import { PersonInitials } from "@repo/performance-ui";
import { MessageSquare } from "@repo/ds/icons";
import { reportPerformanceFailure } from "@/features/performance/api/performance-failure";
import { useUpdateRequestMutations, useUpdateRequests } from "../../api/use-update-requests";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";

const NOTE_MAX = 500;

/** The open requests that concern one objective: those on it, and those on the whole plan. */
export function openRequestsFor(requests: UpdateRequestDto[] | undefined, objectiveId: string | null) {
  return (requests ?? []).filter((item) => item.state === "Open" && (objectiveId === null ? item.objectiveId === null : item.objectiveId === objectiveId));
}

/**
 * The responsible reviewer asks for a progress update on a target that is already fixed: one objective, or
 * the whole plan. Asking again for the same target returns the request already open, so it's safe to repeat.
 */
export function RequestUpdateDialog({ cycleId, planId, personName, objective, onClose }: {
  cycleId: string;
  planId: string;
  personName: string;
  /** The objective asked about; without one, the request is for the whole plan. */
  objective?: { id: string; title: string };
  onClose: () => void;
}) {
  const t = useTranslations("conversations.RequestUpdateDialog");
  const { request } = useUpdateRequestMutations(cycleId, planId);
  const [note, setNote] = useState("");

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !request.isLoading) onClose(); }}>
      <DialogContent className="w-[min(32rem,calc(100vw-2rem))] max-w-none">
        <DialogHeader className="min-w-0">
          <DialogTitle className="break-words">{t("askForAnUpdate", { personName })}</DialogTitle>
          <DialogDescription className="break-words">{objective ? objective.title : t("onTheWholePlan")}</DialogDescription>
        </DialogHeader>
        <div className="min-w-0">
          <label htmlFor="update-request-note" className="type-label text-foreground">
            {t("note")} <span className="text-muted-foreground">{t("optional")}</span>
          </label>
          <div className="relative mt-2">
            <Textarea
              id="update-request-note"
              className="min-h-20 resize-none pb-6"
              maxLength={NOTE_MAX}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <span className="pointer-events-none absolute bottom-2 inset-e-3 type-meta tabular-nums text-muted-foreground/70">
              {note.length}/{NOTE_MAX}
            </span>
          </div>
        </div>
        {request.error ? <p className="type-body text-destructive" role="alert">{request.error.message}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={request.isLoading}>{t("cancel")}</Button>
          <AsyncButton
            pending={request.isLoading}
            onClick={async () => {
              try {
                await request.mutateAsync({ objectiveId: objective?.id ?? null, note: note.trim() || null });
                toast.success(t("updateRequestedFrom", { personName }));
                onClose();
              } catch { /* shown above */ }
            }}
          >
            {t("sendRequest")}
          </AsyncButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The requester's side, where the target already is: Request update, or — once asked — when, with Withdraw.
 * Shown on an objective card or record for one objective, and in the plan header for the whole plan.
 */
export function RequestUpdateAction({ cycleId, planId, personName, objective, size = "sm" }: {
  cycleId: string;
  planId: string;
  personName: string;
  objective?: { id: string; title: string };
  size?: "sm" | "default";
}) {
  const format = useFormat();
  const t = useTranslations("conversations.RequestUpdateAction");
  const requests = useUpdateRequests(cycleId, planId);
  const { withdraw } = useUpdateRequestMutations(cycleId, planId);
  const [asking, setAsking] = useState(false);
  const open = openRequestsFor(requests.data, objective?.id ?? null)[0];

  if (open) {
    return (
      <span className="inline-flex items-center gap-2 type-meta text-muted-foreground">
        <span>
          {t("updateRequested")} <time dateTime={open.requestedAt}>{format.date(open.requestedAt.slice(0, 10))}</time>
        </span>
        <AsyncButton
          variant="ghost"
          size="sm"
          className="h-7 px-2"
          pending={withdraw.isLoading}
          onClick={async () => {
            try {
              await withdraw.mutateAsync({ requestId: open.id, expectedVersion: open.version });
            } catch (error) {
              reportPerformanceFailure(error, t("couldNotWithdrawTheRequest"));
            }
          }}
        >
          {t("withdraw")}
        </AsyncButton>
      </span>
    );
  }

  return (
    <>
      <Button writes variant="outline" size={size} onClick={() => setAsking(true)} disabled={requests.isLoading}>
        <MessageSquare className="size-3.5" data-icon="inline-start" /> {t("requestUpdate")}
      </Button>
      {asking ? <RequestUpdateDialog cycleId={cycleId} planId={planId} personName={personName} objective={objective} onClose={() => setAsking(false)} /> : null}
    </>
  );
}

/** What the reviewer asked, in their words, over the goal it is about; updating the goal answers it. */
export function RequestBand({ request }: { request: UpdateRequestDto }) {
  const format = useFormat();
  const t = useTranslations("conversations.RequestBand");
  return (
    <div className="flex items-start gap-3.5">
      <PersonInitials name={request.requestedByName} id={request.requestedByEmployeeId} size="lg" />
      <div className="grid min-w-0 flex-1 gap-1 rounded-inset bg-popover px-4 py-3 dark:bg-card">
        <p className="flex items-baseline gap-3 text-foreground">
          <span className="min-w-0 flex-1 type-label">{t("askedForAnUpdate", { requestedByName: request.requestedByName })}</span>
          <time dateTime={request.requestedAt} className="shrink-0 type-body-secondary">{format.date(request.requestedAt.slice(0, 10))}</time>
        </p>
        {request.note ? <Said className="break-words">{request.note}</Said> : null}
      </div>
    </div>
  );
}

/** On an objective card: the request that concerns it, as a quiet marker beside Update progress. */
export function ObjectiveRequestMarker({ request }: { request: UpdateRequestDto }) {
  const format = useFormat();
  const t = useTranslations("conversations.ObjectiveRequestMarker");
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint px-2 py-0.5 type-meta-strong text-primary-ink ring-1 ring-inset ring-primary-ring">
      <span className="size-1.5 rounded-full bg-primary" aria-hidden />
      {t("asked", { value: (request.requestedByName.split(/\s+/)[0]) ?? "", formatDate: format.date(request.requestedAt.slice(0, 10)) })}
    </span>
  );
}

/** The open requests this goal answers: those on it, and those on the whole plan, since progress on any goal answers them. */
export function RecordRequestBand({ cycleId, planId, objectiveId }: { cycleId: string; planId: string; objectiveId: string }) {
  const requests = useUpdateRequests(cycleId, planId);
  const open = [...openRequestsFor(requests.data, objectiveId), ...openRequestsFor(requests.data, null)];
  if (open.length === 0) return null;
  return (
    <div className="grid gap-3">
      {open.map((item) => <RequestBand key={item.id} request={item} />)}
    </div>
  );
}
