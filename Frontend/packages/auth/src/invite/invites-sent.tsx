"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { PeopleDirectoryPersonDto } from "@repo/api";
import { usePhotos, useTenantSummary } from "@repo/api/query";
import { Button } from "@repo/ds";
import { DialogDescription, DialogTitle } from "@repo/ds/components/ui/dialog";
import { Spinner } from "@repo/ds/components/ui/spinner";
import { ArrowRight, Mail } from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { MomentDialog, MomentFact, MomentStage, useCountUp } from "@repo/ds/moment";
import type { InviteMoment } from "./use-invite";

/**
 * The moment after the send (same grammar as the year's launch): the people it reached pop in around the mail, the count
 * ticks up, when the reminder goes (or when they go out, planned) and how far the company's setup is, then the way on.
 */
export function InvitesSent({ moment, ...rest }: {
  moment: InviteMoment | null;
  /** Who it couldn't reach for lack of a work email. */
  without: PeopleDirectoryPersonDto[];
  /** On with the setup: its end when this was the last step. */
  onSetup: () => void;
  /** To who's invited; the setup's own step leaves it out. */
  onSeeInvited?: () => void;
}) {
  const leave = rest.onSeeInvited ?? rest.onSetup;
  return (
    <MomentDialog open={Boolean(moment)} onClose={moment?.sending ? () => {} : leave}>
      {moment ? <Moment moment={moment} {...rest} /> : null}
    </MomentDialog>
  );
}

/** The dialog's inside, mounted as it opens, so the count and the burst start with it. */
function Moment({ moment, without, onSetup, onSeeInvited }: Omit<Parameters<typeof InvitesSent>[0], "moment"> & { moment: InviteMoment }) {
  const t = useTranslations("auth.invite.sentMoment");
  const tInvite = useTranslations("auth.invite");
  const locale = useLocale();
  const company = useTenantSummary().data?.name ?? "";
  const { sending, count, people, plannedFor, remindOn, setup } = moment;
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
  const [waited] = useState(sending);
  const counted = useCountUp(count, 500, 900);
  const landed = waited ? count : counted;
  const day = dateFormatter({ day: "numeric", month: "short" }, locale);
  const first = without[0];

  return (
    <>
      <MomentStage faces={faces} icon={<Mail className="size-10" />} waiting={sending} />
      <div className="px-8 pt-6 text-center">
        <DialogTitle className="type-display text-foreground tabular-nums">
          {sending ? t("sending", { count }) : plannedFor ? t("planned", { count: landed }) : t("title", { count: landed })}
        </DialogTitle>
        <DialogDescription aria-live="polite" className="sr-only">{sending ? t("sendingTold") : t("told")}</DialogDescription>
      </div>
      <div className="mx-6 mt-6 grid grid-cols-2 gap-3">
        {plannedFor ? (
          <MomentFact label={t("goesOutLabel")}>{day.format(plannedFor)}</MomentFact>
        ) : (
          <MomentFact label={t("reminderLabel")}>{remindOn ? day.format(remindOn) : t("noReminder")}</MomentFact>
        )}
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
            <Button asChild size="sm" variant="outline"><a href={`/core/people/${first.employeeKey}?tab=personal`}>{tInvite("addIt")}</a></Button>
          ) : null}
        </p>
      ) : null}
      <div className="grid gap-2 p-6">
        {sending ? (
          <Button size="lg" className="w-full" disabled>
            <Spinner aria-hidden className="size-4" />
            {t("sendingButton")}
          </Button>
        ) : (
          <>
            {setup || !onSeeInvited ? (
              <Button size="lg" className="w-full" onClick={onSetup}>
                {setup && setup.done < setup.total ? t("home") : t("finish")}
                <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
              </Button>
            ) : null}
            {onSeeInvited ? (
              <Button size="lg" variant={setup ? "ghost" : "default"} className="w-full" onClick={onSeeInvited}>
                {t("seeInvited")}
                {setup ? null : <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />}
              </Button>
            ) : null}
          </>
        )}
      </div>
    </>
  );
}
