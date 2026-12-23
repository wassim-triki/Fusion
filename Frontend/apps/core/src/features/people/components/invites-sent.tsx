"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatDateParts } from "@repo/ds/lib/dates";
import { usePhotos } from "@repo/api/query";
import type { PeopleDirectoryPersonDto } from "@repo/api";
import { Button } from "@repo/ds";
import { DialogDescription, DialogTitle } from "@repo/ds/components/ui/dialog";
import { ArrowRight, Mail } from "@repo/ds/icons";
import { Spinner } from "@repo/ds/components/ui/spinner";
import { MomentDialog, MomentFact, MomentStage, useCountUp } from "@repo/ds/moment";

export interface InvitesSentSetup {
  done: number;
  total: number;
  /** The guide's next step's name; none once invitations were the last. */
  next: string | null;
}

/**
 * The moment after Send (same grammar as the year's launch): the people it reached pop in around the mail, the count
 * sent ticks up, when the reminder goes and how far the company's setup is, then on to the next step or to who's invited.
 */
export function InvitesSent({ open, sending = false, count, people, company, remindOn, setup, without, onNext, onSeeInvited, onAddEmail }: {
  open: boolean;
  /** Still going out: the band plays and the title says so, the confetti and the way on wait for the answer. */
  sending?: boolean;
  count: number;
  people: PeopleDirectoryPersonDto[];
  company: string;
  remindOn: Date | null;
  setup: InvitesSentSetup | null;
  /** Who it couldn't reach for lack of a work email. */
  without: PeopleDirectoryPersonDto[];
  onNext: () => void;
  onSeeInvited: () => void;
  onAddEmail: (person: PeopleDirectoryPersonDto) => void;
}) {
  return (
    <MomentDialog open={open} onClose={sending ? () => {} : onSeeInvited}>
      <Moment sending={sending} count={count} people={people} company={company} remindOn={remindOn} setup={setup} without={without}
        onNext={onNext} onSeeInvited={onSeeInvited} onAddEmail={onAddEmail} />
    </MomentDialog>
  );
}

/** The dialog's inside, mounted as it opens, so the count and the burst start with it. */
function Moment({ sending, count, people, company, remindOn, setup, without, onNext, onSeeInvited, onAddEmail }: Omit<Parameters<typeof InvitesSent>[0], "open">) {
  const t = useTranslations("people.invite.sentMoment");
  const tInvite = useTranslations("people.invite");
  const locale = useLocale();
  // Faces from across the list, not its first letters (it reads alphabetically).
  const stride = Math.max(1, Math.floor(people.length / 18));
  const shown = people.filter((_, i) => i % stride === 0).slice(0, 18);
  const photos = usePhotos(shown.map((person) => person.photoUrl));
  const faces = shown.map((person) => ({
    id: person.employeeKey,
    name: person.displayName,
    photo: person.photoUrl ? photos.get(person.photoUrl) : null,
  }));
  // Counted up when it lands at once; after a wait the number is already on screen, so it stays.
  const [waited] = useState(Boolean(sending));
  const counted = useCountUp(count, 500, 900);
  const sent = waited ? count : counted;
  const first = without[0];

  return (
    <>
      <MomentStage faces={faces} icon={<Mail className="size-10" />} waiting={sending} />
      <div className="grid justify-items-center gap-2 px-8 pt-6 text-center">
        <DialogTitle className="type-display text-foreground">{sending ? t("sending", { count }) : t("title", { count: sent })}</DialogTitle>
        <DialogDescription aria-live="polite" className="type-body text-foreground">{sending ? t("sendingTold") : t("told")}</DialogDescription>
      </div>
      <div className="mx-6 mt-6 grid grid-cols-2 gap-3">
        <MomentFact label={t("reminderLabel")}>
          {remindOn ? formatDateParts(remindOn.toISOString(), { day: "numeric", month: "short" }, "–", locale) : t("noReminder")}
        </MomentFact>
        {setup ? (
          <MomentFact label={t("setupLabel", { company })}>{t("setupValue", { done: setup.done, total: setup.total })}</MomentFact>
        ) : (
          <MomentFact label={t("withoutLabel")}>{without.length}</MomentFact>
        )}
      </div>
      {setup && first ? (
        <p className="mx-6 mt-3 flex items-center justify-between gap-3 rounded-control bg-warning-subtle px-4 py-3 type-body text-foreground">
          {without.length === 1 ? tInvite("oneWithoutEmail", { name: first.displayName }) : tInvite("withoutEmail", { count: without.length })}
          {without.length === 1 ? (
            <Button size="sm" variant="outline" onClick={() => onAddEmail(first)}>{tInvite("addIt")}</Button>
          ) : null}
        </p>
      ) : null}
      <div className="grid gap-2 p-6">
        {sending ? (
          <Button size="lg" className="w-full" disabled>
            <Spinner aria-hidden className="size-4" />
            {t("sendingButton")}
          </Button>
        ) : setup?.next ? (
          <>
            <Button size="lg" className="w-full" onClick={onNext}>
              {t("next", { step: setup.next })}
              <ArrowRight className="size-4 rtl:rotate-180" />
            </Button>
            <Button size="lg" variant="ghost" className="w-full" onClick={onSeeInvited}>{t("seeInvited")}</Button>
          </>
        ) : (
          <Button size="lg" className="w-full" onClick={onSeeInvited}>
            {t("seeInvited")}
            <ArrowRight className="size-4 rtl:rotate-180" />
          </Button>
        )}
      </div>
    </>
  );
}
