"use client";

import { useState } from "react";
import { toast } from "sonner";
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
    <section className={cn("grid", opened ? "rounded-surface bg-card px-[34px] pt-[22px] pb-2" : "rounded-control bg-inlay px-5")}>
      {opened ? <h3 className="type-section-title pb-2 text-foreground">{t("stillWaiting", { count: settle.people })}</h3> : null}
      <ul className="grid divide-y divide-border">
        {settle.cases.map((item) => (
          <Case key={`${item.kind}-${item.people[0]!.participantId}`} cycleId={cycleId} roundId={settle.roundId} item={item} />
        ))}
      </ul>
    </section>
  );
}

function Case({ cycleId, roundId, item }: { cycleId: string; roundId: string; item: ReviewerCaseDto }) {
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

  const sentence = item.kind === "changedManager" ? t("changedManager", values) : recorded ? t("reviewerLeft", values) : t("nobody", values);
  return (
    <li className="flex flex-wrap items-center gap-x-5 gap-y-3 py-4">
      <AvatarStack names={people.map((p) => p.name)} ids={people.map((p) => p.employeeId)} max={NAMED} size="sm" />
      <div className="grid min-w-72 flex-1 gap-0.5">
        <span className="type-label text-foreground">{t("whoReviews", { names })}</span>
        <span className="type-body text-foreground">{sentence}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {suggested ? (
          <Button variant="outline" disabled={settleReviewer.isLoading} onClick={() => choose(suggested)}
            title={item.recordedAddsView && recorded ? t("addsView", { recorded: recorded.name }) : undefined}>{t("reviews", { name: firstName(suggested.name) })}</Button>
        ) : null}
        {item.kind === "changedManager" && recorded ? (
          <Button variant="outline" disabled={settleReviewer.isLoading} onClick={() => choose(recorded)}>{t("reviews", { name: firstName(recorded.name) })}</Button>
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
          triggerClassName="h-8 w-auto"
          contentClassName="w-80"
        />
      </div>
    </li>
  );
}
