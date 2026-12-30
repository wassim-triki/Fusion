"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { YearReviewerDto, YearReviewRoundDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Button } from "@repo/ds/components/ui/button";
import { Bell, Check } from "@repo/ds/icons";
import { PersonInitials } from "@repo/performance-ui";
import { day } from "./year-words";

/** The first manager with people, and someone in their team: the examples the round's opening is told through. */
function exampleOf(review: YearReviewRoundDto) {
  const manager = review.reviewers.find((r) => r.people > 0) ?? null;
  const person = manager
    ? (manager.waitingPeople[0] ??
      manager.toWritePeople[0] ??
      manager.writtenPeople[0] ??
      null)
    : null;
  return { manager, person };
}

/** "What each person sees today" (D-183): one card per kind of person in the round, each told through a real one. */
export function RoundSeen({ review }: { review: YearReviewRoundDto }) {
  const t = useTranslations("year.RoundSeen");
  const locale = useLocale();
  const { manager, person } = exampleOf(review);
  const peer = review.peer;
  const selfReview = review.selfDue !== null;
  const names = peer
    ? new Intl.ListFormat(locale, {
        style: "short",
        type: "conjunction",
      }).format(peer.people.slice(0, 3))
    : "";
  const cards: SeenCardData[] = [];
  if (person)
    cards.push({
      key: "taking",
      person: { name: person.name, id: person.employeeId },
      title: t("takingPart", { name: person.name }),
      body: selfReview
        ? t("takingPartSelf", { day: day(review.selfDue!, locale) })
        : t("takingPartManager", { day: day(review.managerDue, locale) }),
    });
  if (manager)
    cards.push({
      key: "manager",
      person: { name: manager.name, id: manager.employeeId },
      title: t("manager", { name: manager.name }),
      body: selfReview
        ? t("managerSelf", { count: manager.people })
        : t("managerNow", { count: manager.people }),
    });
  if (peer)
    cards.push({
      key: "peer",
      person: { name: peer.name, id: peer.employeeId },
      title: t("peer", { name: peer.name }),
      body: t("peerBody", { count: peer.people.length, names }),
    });
  return <SeenCards title={t("title")} cards={cards} />;
}

export interface SeenCardData {
  key: string;
  /** Named people show their initials; a card about the viewer passes an icon instead. */
  person?: { name: string; id: string };
  icon?: ReactNode;
  title: string;
  body: string;
}

/** One "what this one sees" card: an inlay with the person (or an icon) and what it says. */
export function SeenCard({ card }: { card: SeenCardData }) {
  return (
    <div className="grid content-start gap-3 rounded-inset bg-inlay p-5">
      <span className="flex items-center gap-2.5">
        {card.person ? <PersonInitials name={card.person.name} id={card.person.id} size="sm" /> : card.icon}
        <span className="type-control-strong text-foreground">{card.title}</span>
      </span>
      <span className="type-body text-muted-foreground">{card.body}</span>
    </div>
  );
}

/** The "what each sees" cards, one per kind of person, told through a real one. */
export function SeenCards({ title, cards }: { title: string; cards: SeenCardData[] }) {
  if (cards.length === 0) return null;
  return (
    <section className="grid gap-4 rounded-surface bg-card p-[26px]">
      <h2 className="type-section-title text-foreground">{title}</h2>
      <div className="grid gap-3 md:grid-cols-3">
        {cards.map((card) => <SeenCard key={card.key} card={card} />)}
      </div>
    </section>
  );
}

const SHOWN = 5;

/** The managers with reviews still to write, furthest behind first, each with a nudge (D-74, D-183). */
export function ManagersBehind({
  reviewers,
  nudged,
  pending,
  onNudge,
}: {
  reviewers: YearReviewerDto[];
  nudged: ReadonlySet<string>;
  pending: boolean;
  onNudge: (manager: YearReviewerDto) => void;
}) {
  const t = useTranslations("year.ManagersBehind");
  const [all, setAll] = useState(false);
  const [sending, setSending] = useState<string | null>(null);
  if (reviewers.length === 0) return null;
  const shown = all ? reviewers : reviewers.slice(0, SHOWN);
  return (
    <section className="grid rounded-surface bg-card pt-[22px]">
      <div className="flex items-baseline gap-3 px-[26px] pb-4">
        <h2 className="type-section-title grow text-foreground">
          {t("title")}
        </h2>
        <span className="type-control-strong text-foreground">
          {t("written")}
        </span>
      </div>
      {shown.map((manager) => (
        <Row key={manager.employeeId} manager={manager}>
          {manager.toWritePeople.length === 0 ? null : nudged.has(
              manager.employeeId
            ) ? (
            <Button variant="outline" size="sm" disabled>
              <Check aria-hidden className="size-4" />
              {t("nudged")}
            </Button>
          ) : (
            <Button
              variant="outline"
              size="sm"
              pending={pending && sending === manager.employeeId}
              disabled={pending}
              onClick={() => {
                setSending(manager.employeeId);
                onNudge(manager);
              }}
            >
              <Bell aria-hidden className="size-4" />
              {t("nudge")}
            </Button>
          )}
        </Row>
      ))}
      {reviewers.length > SHOWN && !all ? (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="justify-self-start rounded-detail px-[26px] py-4 type-control-strong text-primary-ink outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t("more", { count: reviewers.length - SHOWN })}
        </button>
      ) : (
        <span className="pb-2" />
      )}
    </section>
  );
}

function Row({
  manager,
  children,
}: {
  manager: YearReviewerDto;
  children: ReactNode;
}) {
  const t = useTranslations("year.ManagersBehind");
  const notYet = Math.max(0, manager.people - manager.written - manager.late);
  return (
    <div className="grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)_8rem_4.5rem_6.5rem] items-center gap-5 border-t border-border px-[26px] py-3 max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:gap-x-3 max-sm:gap-y-2.5 max-sm:px-5">
      <span className="flex min-w-0 items-center gap-3">
        <PersonInitials name={manager.name} id={manager.employeeId} size="md" />
        <span className="grid min-w-0">
          <span className="truncate type-control-strong text-foreground">
            {manager.name}
          </span>
          {manager.unitName ? (
            <span className="truncate type-meta text-muted-foreground">
              {manager.unitName}
            </span>
          ) : null}
        </span>
      </span>
      <div
        className="flex h-2 gap-1 max-sm:order-1 max-sm:col-span-2"
        role="img"
        aria-label={t("bar", {
          written: manager.written,
          total: manager.people,
          late: manager.late,
        })}
      >
        <Part count={manager.written} className="bg-success" />
        <Part count={notYet} className="bg-inlay" />
        <Part count={manager.late} className="bg-warning" />
      </div>
      <span className="type-control-strong tabular-nums text-foreground max-sm:order-2">
        {t("writtenOf", { written: manager.written, total: manager.people })}
      </span>
      <span className="type-control-strong tabular-nums text-warning max-sm:order-2">
        {manager.late > 0 ? t("late", { count: manager.late }) : null}
      </span>
      <span className="justify-self-end">{children}</span>
    </div>
  );
}

function Part({ count, className }: { count: number; className: string }) {
  return count > 0 ? (
    <i
      className={cn("block rounded-full", className)}
      style={{ flex: count }}
    />
  ) : null;
}
