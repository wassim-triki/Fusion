"use client";

import { useState } from "react";
import { toast } from "@repo/ds/toast";
import { useTranslations } from "next-intl";
import { newClientId, type DirectoryPersonDto } from "@repo/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@repo/ds/components/ui/dialog";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton, KindMark } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { PersonInitials } from "@repo/performance-ui";
import { Clapping, Plus, Search, Star, Users, X } from "@repo/ds/icons";
import { useCompanyValues, useDeletePraise, useGivePraise, useNearPeople } from "../../api/use-conversations";
import { ColleaguePicker, type PickedColleague } from "./colleague-picker";
import { MAX_RECIPIENTS, PRAISE_MAX } from "./composers";
import { firstName } from "./conversation-parts";

type Person = Pick<PickedColleague, "employeeId" | "displayName">;

/** Praise someone: the people you work with one tap away, anyone else by search, a value, their words. */
export function PraiseComposer({ to, onClose }: { to?: Person; onClose: () => void }) {
  const t = useTranslations("conversations.PraiseWall");
  const near = useNearPeople();
  const values = useCompanyValues();
  const give = useGivePraise();
  const remove = useDeletePraise();
  const [id] = useState(newClientId);
  const [extra, setExtra] = useState<Person[]>(to ? [to] : []);
  const [chosen, setChosen] = useState<string[]>(to ? [to.employeeId] : []);
  const [value, setValue] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [searching, setSearching] = useState(false);
  // A composer opened for someone shows them chosen; "Add someone" brings the quick picks back.
  const [adding, setAdding] = useState(false);

  const people: Person[] = [
    ...(near.data ?? []).map((p: DirectoryPersonDto) => ({ employeeId: p.employeeId, displayName: p.displayName })),
    ...extra.filter((p) => !(near.data ?? []).some((n) => n.employeeId === p.employeeId)),
  ];
  const picked = people.filter((p) => chosen.includes(p.employeeId));
  const toggle = (employeeId: string) =>
    setChosen((current) => (current.includes(employeeId) ? current.filter((c) => c !== employeeId) : current.length < MAX_RECIPIENTS ? [...current, employeeId] : current));
  const ready = picked.length > 0 && value !== null && message.trim().length > 0;
  const name = picked.length === 1 ? firstName(picked[0]!.displayName) : null;

  const send = async () => {
    if (!value) return;
    const sent = await give.mutateAsync({ id, recipientEmployeeIds: picked.map((p) => p.employeeId), valueId: value, message: message.trim() }).catch(() => null);
    if (!sent) return;
    const names = picked.map((p) => firstName(p.displayName)).join(", ");
    toast.success(t("sentTo", { names }), {
      action: { label: t("undo"), onClick: () => void remove.mutateAsync(sent.id).catch(() => toast.error(t("couldNotUndo"))) },
    });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !give.isLoading) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] w-[min(40rem,calc(100vw-2rem))] max-w-none sm:max-w-none gap-0 overflow-y-auto p-0">
        <DialogHeader className="grid gap-4 px-6 pt-6">
          <div className="flex items-center gap-3 pe-8">
            <KindMark kind="praise" size="lg" />
            <DialogTitle className="type-section-title text-foreground">{name ? t("praiseName", { name }) : t("praiseSomeone")}</DialogTitle>
          </div>
          {picked.length > 0 && !adding ? (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("who")}>
              {picked.map((person) => (
                <span key={person.employeeId} className="inline-flex h-9 items-center gap-2 rounded-full bg-inlay ps-1 pe-1 type-label text-foreground">
                  <PersonInitials name={person.displayName} id={person.employeeId} size="sm" />
                  {person.displayName}
                  <button
                    type="button"
                    aria-label={t("remove", { name: firstName(person.displayName) })}
                    onClick={() => toggle(person.employeeId)}
                    className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </span>
              ))}
              {picked.length < MAX_RECIPIENTS ? (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 type-control-strong text-foreground hover:bg-inlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Plus className="size-4" aria-hidden />
                  {t("addSomeone")}
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("who")}>
              {people.map((person) => {
                const on = chosen.includes(person.employeeId);
                return (
                  <button
                    key={person.employeeId}
                    type="button"
                    // eslint-disable-next-line no-restricted-syntax -- several people can be praised at once; each face is its own toggle
                    aria-pressed={on}
                    onClick={() => { toggle(person.employeeId); setAdding(false); }}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-full bg-inlay ps-1 pe-3 type-label text-foreground transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      on && "ring-[1.5px] ring-inset ring-foreground",
                    )}
                  >
                    <PersonInitials name={person.displayName} id={person.employeeId} size="sm" />
                    {firstName(person.displayName)}
                  </button>
                );
              })}
              {searching ? (
                <div className="w-64">
                  <ColleaguePicker
                    value={null}
                    exclude={people.map((p) => p.employeeId)}
                    placeholder={t("searchAnyone")}
                    onChange={(person) => {
                      setExtra((current) => [...current, person]);
                      setChosen((current) => (current.length < MAX_RECIPIENTS ? [...current, person.employeeId] : current));
                      setSearching(false);
                      setAdding(false);
                    }}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearching(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 type-control-strong text-foreground hover:bg-inlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Search className="size-4" aria-hidden />
                  {t("anyone")}
                </button>
              )}
            </div>
          )}
        </DialogHeader>
        <div className="grid gap-5 px-6 pt-5 pb-6">
          <Textarea
            id={`${id}-words`}
            aria-label={t("whatTheyDid")}
            voice="narrative"
            placeholder={name ? t("whatDidNameDo", { name }) : t("whatDidTheyDo")}
            className="min-h-32 resize-y"
            maxLength={PRAISE_MAX}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          <div className="grid gap-2.5">
            <span id={`${id}-value`} className="type-label text-foreground">{t("whichValue")}</span>
            {/* eslint-disable-next-line no-restricted-syntax -- the company's values as choices, the chosen one in praise's hue */}
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-labelledby={`${id}-value`}>
              {(values.data ?? []).map((v) => {
                const on = value === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setValue(v.id)}
                    className={cn(
                      "inline-flex h-9 items-center gap-2 rounded-full px-3.5 type-control-strong transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      on ? "bg-kind-praise/15 text-foreground ring-[1.5px] ring-inset ring-kind-praise" : "bg-inlay text-foreground hover:bg-foreground/10",
                    )}
                  >
                    <Star className={cn("size-4", on ? "fill-current text-kind-praise" : "text-muted-foreground")} aria-hidden />
                    {v.name}
                  </button>
                );
              })}
            </div>
          </div>
          {give.error ? <p className="type-body text-destructive" role="alert">{give.error.message}</p> : null}
        </div>
        <div data-bottom-bar className="sticky bottom-0 flex flex-wrap items-center gap-3 bg-popover px-6 pt-1 pb-6">
          <span className="inline-flex items-center gap-2 type-body text-foreground">
            <Users className="size-4 text-muted-foreground" aria-hidden />
            {t("everyoneSees")}
          </span>
          <AsyncButton className="ms-auto" pending={give.isLoading} disabled={!ready} onClick={send}>
            <Clapping data-icon="inline-start" aria-hidden />
            {t("sendPraise")}
          </AsyncButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
