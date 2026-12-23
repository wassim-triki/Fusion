"use client";

import { useState } from "react";
import { toast } from "@repo/ds/toast";
import { useLocale, useTranslations } from "next-intl";
import type { ReviewerCaseDto, YearReviewersToSettleDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { EntityPicker } from "@repo/ds/components/ui/entity-picker";
import { AvatarStack, PersonInitials } from "@repo/performance-ui";
import { reportPerformanceFailure } from "../../api/performance-failure";
import { useEligibleReviewers } from "../../api/use-reviews";
import { useYearCommands } from "../../api/use-workspace";
import { firstName } from "./year-words";

const NAMED = 3;
const MATCHES = 8;

/**
 * The people whose reviewer HR settles (B-760): their manager changed during the year or left. One question per row, each
 * answer a button that names who reviews. Before the round opens it sits in the next step's card; after, on its own.
 */
export function ReviewersToSettle({ cycleId, settle, opened }: { cycleId: string; settle: YearReviewersToSettleDto; opened: boolean }) {
  const t = useTranslations("year.ReviewersToSettle");
  return (
    <section className={cn("grid", opened ? "rounded-surface bg-card px-[34px] py-2" : "rounded-control bg-inlay px-5")}>
      {/* One case is its own title; several need one over them. */}
      {opened && settle.cases.length > 1 ? <h3 className="type-section-title pt-5 pb-1 text-foreground">{t("stillWaiting", { count: settle.people })}</h3> : null}
      <ul className="grid divide-y divide-border">
        {settle.cases.map((item) => (
          <Case key={`${item.kind}-${item.people[0]!.participantId}`} cycleId={cycleId} roundId={settle.roundId} item={item} opened={opened} />
        ))}
      </ul>
    </section>
  );
}

/** Someone who could review, as a button: their face, what the press does, and who they are to the person. */
function ReviewerButton({ reviewer, role, title, disabled, onClick }: { reviewer: { employeeId: string; name: string }; role: string; title?: string; disabled: boolean; onClick: () => void }) {
  const t = useTranslations("year.ReviewersToSettle");
  return (
    <Button variant="outline" disabled={disabled} onClick={onClick} title={title} className="h-14 justify-start gap-3 ps-2.5 pe-5 text-start">
      <span aria-hidden className="shrink-0"><PersonInitials name={reviewer.name} id={reviewer.employeeId} size="md" /></span>
      <span className="grid gap-0.5">
        <span className="type-label font-semibold text-foreground">{t("reviews", { name: firstName(reviewer.name) })}</span>
        <span className="type-body leading-4 font-normal text-foreground">{role}</span>
      </span>
    </Button>
  );
}

function Case({ cycleId, roundId, item, opened }: { cycleId: string; roundId: string; item: ReviewerCaseDto; opened: boolean }) {
  const t = useTranslations("year.ReviewersToSettle");
  const locale = useLocale();
  const { settleReviewer } = useYearCommands(cycleId);
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState("");
  const eligible = useEligibleReviewers(roundId, picking);
  const { people, recorded, suggested } = item;
  const list = new Intl.ListFormat(locale, { type: "conjunction" });
  const rest = people.length - NAMED;
  const names = list.format([...people.slice(0, NAMED).map((p) => p.name), ...(rest > 0 ? [t("others", { count: rest })] : [])]);
  const values = { names, count: people.length, recorded: recorded?.name ?? "", suggested: suggested?.name ?? "" };

  const choose = (reviewer: { employeeId: string; name: string }) => {
    setPicking(false);
    void settleReviewer
      .mutateAsync({ roundId, participantIds: people.map((p) => p.participantId), reviewerEmployeeId: reviewer.employeeId })
      .then(({ opened }) => toast.success(t(opened > 0 ? "opened" : "settled", { names, count: people.length, reviewer: reviewer.name })))
      .catch((error) => reportPerformanceFailure(error, t("failed")));
  };

  const taken = new Set(people.map((p) => p.employeeId));
  const query = search.trim().toLocaleLowerCase(locale);
  const options = (eligible.data ?? [])
    .filter((p) => !taken.has(p.employeeId) && p.displayName.toLocaleLowerCase(locale).includes(query))
    .slice(0, MATCHES)
    .map((p) => ({ id: p.employeeId, title: p.displayName, description: p.jobTitle ?? undefined, media: <PersonInitials name={p.displayName} id={p.employeeId} size="sm" /> }));

  const sentence = item.kind === "changedManager" ? (opened ? t("opensOnceChosen") : null) : recorded ? t("reviewerLeft", values) : t("nobody", values);
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-4 py-5">
      <AvatarStack names={people.map((p) => p.name)} ids={people.map((p) => p.employeeId)} max={NAMED} size="lg" />
      <div className="grid min-w-72 flex-1 gap-1">
        <h4 className="type-section-title text-foreground">{t("whoReviews", { names })}</h4>
        {sentence ? <p className="type-body text-foreground">{sentence}</p> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {suggested ? (
          <ReviewerButton reviewer={suggested} role={t("managerNow")} disabled={settleReviewer.isLoading} onClick={() => choose(suggested)}
            title={item.recordedAddsView && recorded ? t("addsView", { recorded: recorded.name }) : undefined} />
        ) : null}
        {item.kind === "changedManager" && recorded ? (
          <ReviewerButton reviewer={recorded} role={t("managerBefore")} disabled={settleReviewer.isLoading} onClick={() => choose(recorded)} />
        ) : null}
        <EntityPicker
          selection={null}
          selectedId={null}
          options={options}
          open={picking}
          onOpenChange={(open) => { setPicking(open); setSearch(""); }}
          search={search}
          onSearchChange={setSearch}
          onSelect={(id) => {
            const person = eligible.data?.find((p) => p.employeeId === id);
            if (person) choose({ employeeId: id, name: person.displayName });
          }}
          loading={eligible.isLoading}
          disabled={settleReviewer.isLoading}
          placeholder={t("someoneElse")}
          searchPlaceholder={t("search")}
          emptyLabel={t("noMatch")}
          triggerClassName="h-14 w-auto px-4"
          contentClassName="w-80"
        />
      </div>
    </li>
  );
}
