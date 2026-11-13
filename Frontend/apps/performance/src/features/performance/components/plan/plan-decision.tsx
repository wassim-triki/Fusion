"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, ShieldCheck } from "@repo/ds/icons";
import type { EmployeePlanDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@repo/ds/components/ui/dialog";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton } from "@repo/ds/shell";
import { useTranslations } from "next-intl";
import { performanceFailure, reportPerformanceFailure } from "../../api/performance-failure";
import { usePlanReviewMutations } from "../../api/use-performance";

/**
 * The reviewer's decision on a plan put forward (D-109): send it back with a note, or approve it. Approving says what
 * follows on the button and confirms where the buttons were; sending back asks for the note first. Only the assigned
 * reviewer gets it (the server's `canDecide`).
 */
export function PlanDecision({ plan, firstName, onApproved }: { plan: EmployeePlanDto; firstName: string; onApproved: () => void }) {
  const t = useTranslations("plan.PlanDecision");
  const mutations = usePlanReviewMutations(plan.cycleId, plan.id);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const returning = mutations.returnForRevision.isLoading;

  return (
    <>
      <Button writes variant="outline" onClick={() => setOpen(true)}>
        {t("sendBack")}
      </Button>
      <AsyncButton
        pending={mutations.approve.isLoading}
        title={t("approveSays", { firstName })}
        onClick={async () => {
          try {
            await mutations.approve.mutateAsync(plan.version);
            onApproved();
            toast.success(t("approved", { firstName }));
          } catch (error) {
            reportPerformanceFailure(error, t("couldNotApprove"));
          }
        }}
      >
        <Check className="size-4" data-icon="inline-start" /> {t("approve")}
      </AsyncButton>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (returning) return;
          setOpen(next);
          if (!next) setNote("");
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("sendBackTitle", { firstName })}</DialogTitle>
            <DialogDescription>{t("sendBackSays", { firstName })}</DialogDescription>
          </DialogHeader>
          <Textarea
            aria-label={t("whatShouldChange", { firstName })}
            placeholder={t("whatShouldChange", { firstName })}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={4}
            className="min-h-24"
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={returning}>
              {t("cancel")}
            </Button>
            <AsyncButton
              pending={returning}
              disabled={note.trim().length === 0}
              onClick={async () => {
                try {
                  await mutations.returnForRevision.mutateAsync({ feedback: note.trim(), changeRequests: [], expectedVersion: plan.version });
                  toast.success(t("sentBack", { firstName }));
                  setOpen(false);
                  setNote("");
                } catch (error) {
                  if (performanceFailure(error).refresh) setOpen(false);
                  reportPerformanceFailure(error, t("couldNotSendBack"));
                }
              }}
            >
              {t("sendBackConfirm", { firstName })}
            </AsyncButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * The administrator's escape hatch for a submitted plan whose reviewer cannot decide. Quiet by design:
 * it is recorded as an administrative approval with its reason, distinct from the reviewer's decision.
 */
export function ExceptionalApproval({ plan, firstName }: { plan: EmployeePlanDto; firstName: string }) {
  const t = useTranslations("plan.ExceptionalApproval");
  const mutations = usePlanReviewMutations(plan.cycleId, plan.id);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const pending = mutations.exceptionalApprove.isLoading;
  const reviewerName = plan.responsibleManager?.name ?? null;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) setReason("");
      }}
    >
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <ShieldCheck className="size-4" data-icon="inline-start" /> {t("approveAsAdministrator")}
      </Button>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("approveSPlanAsAdministrator", { firstName })}</DialogTitle>
          <DialogDescription>
            {reviewerName ? t("remainsThePlansReviewer", { reviewerName }) + " " : ""}{t("thisApprovalIsRecordedAs")}
          </DialogDescription>
        </DialogHeader>
        <Textarea
          aria-label={t("reasonForApprovingOnThe")}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={3}
          className="min-h-20"
          placeholder={t("whyTheReviewerCantDecide")}
          maxLength={1000}
          autoFocus
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            {t("cancel")}
          </Button>
          <AsyncButton
            pending={pending}
            disabled={reason.trim().length === 0}
            onClick={async () => {
              try {
                await mutations.exceptionalApprove.mutateAsync({ reason: reason.trim(), expectedVersion: plan.version });
                toast.success(t("planApprovedByAdministration"));
                setOpen(false);
                setReason("");
              } catch (error) {
                if (performanceFailure(error).refresh) setOpen(false);
                reportPerformanceFailure(error, t("couldNotApproveThePlan"));
              }
            }}
          >
            <ShieldCheck className="size-4" data-icon="inline-start" /> {t("approvePlan")}
          </AsyncButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
