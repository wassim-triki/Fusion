"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { newClientId, type DirectoryPersonDto } from "@repo/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@repo/ds/components/ui/dialog";
import { Textarea } from "@repo/ds/components/ui/textarea";
import { AsyncButton } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { PersonInitials } from "@repo/performance-ui";
import { Search } from "@repo/ds/icons";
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
        <DialogHeader className="px-6 pt-6">
          <DialogTitle className="type-meta text-muted-foreground">{t("praiseSomeone")}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3.5 px-6 pt-4 pb-6">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("who")}>
            {people.map((person) => {
              const on = chosen.includes(person.employeeId);
              return (
                <button
                  key={person.employeeId}
                  type="button"
                  // eslint-disable-next-line no-restricted-syntax -- several people can be praised at once; each face is its own toggle
                  aria-pressed={on}
                  onClick={() => toggle(person.employeeId)}
                  className={cn(
                    "inline-flex items-center gap-[7px] rounded-full bg-inlay py-[3px] pe-3 ps-[3px] type-label text-foreground transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    on && "ring-[1.5px] ring-inset ring-primary",
                  )}
                >
                  <PersonInitials name={person.displayName} id={person.employeeId} size="xs" />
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
                  }}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setSearching(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-inlay px-3 py-[3px] type-label text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Search className="size-[15px]" aria-hidden />
                {t("anyone")}
              </button>
            )}
          </div>
          {/* eslint-disable-next-line no-restricted-syntax -- the company's values as pills, the chosen one in the brand, as drawn */}
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("value")}>
            {(values.data ?? []).map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={value === v.id}
                onClick={() => setValue(v.id)}
                className={cn(
                  "rounded-full px-[13px] py-1.5 type-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  value === v.id ? "bg-primary font-semibold text-primary-foreground" : "bg-inlay text-muted-foreground hover:text-foreground",
                )}
              >
                {v.name}
              </button>
            ))}
          </div>
          <Textarea
            voice="narrative"
            aria-label={t("whatTheyDid")}
            placeholder={name ? t("whatDidNameDo", { name }) : t("whatDidTheyDo")}
            className="min-h-24 resize-y"
            maxLength={PRAISE_MAX}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
          />
          {give.error ? <p className="type-body text-destructive" role="alert">{give.error.message}</p> : null}
        </div>
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t border-border bg-popover px-6 py-4">
          <span className="type-meta text-muted-foreground">
            {name ? t("managerHears", { name }) : picked.length > 1 ? t("managersHear") : t("everyoneSees")}
          </span>
          <AsyncButton className="ms-auto" pending={give.isLoading} disabled={!ready} onClick={send}>
            {t("sendPraise")}
          </AsyncButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}
