"use client";

import { useState } from "react";
import { toast } from "@repo/ds/toast";
import { ShieldCheck } from "@repo/ds/icons";
import type { EmployeePlanDto } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@repo/ds/components/ui/dialog";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton } from "@repo/ds/shell";
import { useTranslations } from "next-intl";
import { performanceFailure, reportPerformanceFailure } from "../../api/performance-failure";
import { usePlanReviewMutations } from "../../api/use-performance";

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
