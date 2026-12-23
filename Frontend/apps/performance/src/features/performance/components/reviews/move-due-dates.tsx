"use client";

import { useState } from "react";
import { toast } from "@repo/ds/toast";
import { useTranslations } from "next-intl";
import type { ReviewRoundDto, ReviewStage } from "@repo/api";
import { Button } from "@repo/ds/components/ui/button";
import { DatePicker } from "@repo/ds/components/ui/date-picker";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ds/components/ui/popover";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton } from "@repo/ds/shell";
import { CalendarDays } from "@repo/ds/icons";
import { useFormat } from "@repo/ds/lib/use-format";
import { useScheduleCommands } from "../../api/use-review-work";
import { useApis } from "../../api/use-performance";
import { reportPerformanceFailure } from "@/features/performance/api/performance-failure";
import { dayLabel } from "./review-parts";

const STAGES: {
  stage: ReviewStage;
  key: "selfAssessment" | "peerInput" | "managerAssessment";
}[] = [
  { stage: "SelfAssessment", key: "selfAssessment" },
  { stage: "PeerInput", key: "peerInput" },
  { stage: "ManagerAssessment", key: "managerAssessment" },
];

/** HR moves one or more stage dates for the whole round, with a reason; everyone affected is told (D-02). */
export function MoveDueDates({ round }: { round: ReviewRoundDto }) {
  const format = useFormat();
  const t = useTranslations("reviews.MoveDueDates");
  const { moveRound } = useScheduleCommands();
  const { performance } = useApis();
  const [open, setOpen] = useState(false);
  const stages = STAGES.filter((s) =>
    s.stage === "SelfAssessment"
      ? round.selfAssessmentEnabled
      : s.stage === "PeerInput"
        ? round.peerInputEnabled
        : true
  );
  const current = (key: (typeof STAGES)[number]["key"]) =>
    round.schedule[key].date;
  const [dates, setDates] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const changed = stages.filter(
    (s) => dates[s.key] && dates[s.key] !== current(s.key)
  );
  const submit = async () => {
    try {
      for (const [index, stage] of changed.entries()) {
        // Each move changes the round's version: read it again before the next one.
        const version =
          index === 0
            ? round.version
            : (await performance.getReviewRound(round.id)).version;
        await moveRound.mutateAsync({
          roundId: round.id,
          request: {
            expectedVersion: version,
            stage: stage.stage,
            dueDate: dates[stage.key]!,
            reason: reason.trim(),
          },
        });
      }
      toast.success(t("dueDatesMovedEveryoneAffected"));
      setOpen(false);
      setDates({});
      setReason("");
    } catch (error) {
      reportPerformanceFailure(error, t("theDueDatesCouldntMove"));
    }
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline">
          <CalendarDays className="size-4" aria-hidden />
          {t("moveDueDates")}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-96 p-5">
        <p className="type-panel-title text-foreground">{t("moveDueDates")}</p>
        <p className="mt-0.5 type-meta text-muted-foreground">
          {t("everyoneAffectedIsNotifiedRecorded")}
        </p>
        <div className="mt-4 space-y-2.5">
          {stages.map((stage) => (
            <div key={stage.key} className="flex items-center gap-3">
              <span className="flex-1 type-label text-foreground">
                {t(`stage.${stage.key}`)}
              </span>
              {dates[stage.key] && dates[stage.key] !== current(stage.key) ? (
                <span className="type-meta text-muted-foreground line-through">
                  {dayLabel(current(stage.key), format.locale)}
                </span>
              ) : null}
              <DatePicker
                aria-label={t("due", { label: t(`stage.${stage.key}`) })}
                className="w-40"
                min={round.schedule.launchDay}
                max={round.cycleEnd}
                value={dates[stage.key] ?? current(stage.key)}
                onChange={(value) => setDates({ ...dates, [stage.key]: value })}
              />
            </div>
          ))}
        </div>
        <Textarea
          className="mt-4"
          aria-label={t("reason")}
          placeholder={t("whyTheDatesMove")}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("cancel")}
          </Button>
          <AsyncButton
            pending={moveRound.isLoading}
            disabled={changed.length === 0 || !reason.trim()}
            onClick={() => void submit()}
          >
            {changed.length > 1 ? t("moveDates") : t("moveDate")}
          </AsyncButton>
        </div>
      </PopoverContent>
    </Popover>
  );
}
