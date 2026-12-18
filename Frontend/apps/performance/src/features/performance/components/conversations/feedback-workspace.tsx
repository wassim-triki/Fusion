"use client";

import { FeedSkeleton } from "@/shell/workspace-skeletons";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { FeedbackDto, FeedbackRequestRowDto, FeedbackSummaryDto, FeedbackView, PraiseDto } from "@repo/api";
import { useAuth } from "@repo/auth";
import { Button } from "@repo/ds/components/ui/button";
import { KindMark, KIND_TEXT, PageContainer, StatusBadge, Said } from "@repo/ds/shell";
import { cn } from "@repo/ds/lib/utils";
import { AboutTag, PersonInitials, RequestPanel } from "@repo/performance-ui";
import { CalendarDays, ChevronDown, ChevronRight, Clapping, EyeOff, MessagesSquare } from "@repo/ds/icons";
import { useFeedbackList, useFeedbackRequests, useFeedbackSummary, useOneOnOnes, usePraisePage } from "../../api/use-conversations";
import { usePersonSummary } from "../../api/use-performance";

import { formatDay } from "../one-on-ones/one-on-one-lib";
import { ContentUnavailable } from "../content-unavailable";
import type { PickedColleague } from "./colleague-picker";
import { FeedbackComposer, RequestComposer, type FixedObjective } from "./composers";
import { SubjectChip, firstName } from "./conversation-parts";
import { AddToNextOneOnOne, FeedbackDrawer, PraiseDrawer } from "./drawers";
import { PraiseComposer } from "./praise-composer";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";
import { PERFORMANCE_SPOTS } from "../screen-tours";
import { useLanding } from "@/lib/use-landing";

type Composing = { kind: "feedback"; to?: string } | { kind: "request"; objective?: FixedObjective; to?: string } | { kind: "praise"; to?: string } | null;
type Person = { id: string; name: string };

/** Feedback and praise as one stream: each entry keeps its kind, who said it, to whom and when. */
type Entry =
  | { kind: "feedback"; id: string; at: string; from: Person; to: Person; item: FeedbackDto }
  | { kind: "praise"; id: string; at: string; from: Person; to: Person[]; item: PraiseDto };

const fromFeedback = (f: FeedbackDto): Entry => ({
  kind: "feedback", id: f.id, at: f.sentAt, from: { id: f.author.id, name: f.author.name ?? "" }, to: { id: f.receiver.id, name: f.receiver.name ?? "" }, item: f,
});
const fromPraise = (p: PraiseDto): Entry => ({
  kind: "praise", id: p.id, at: p.givenAt, from: { id: p.author.id, name: p.author.name ?? "" }, to: p.recipients.map((r) => ({ id: r.id, name: r.name ?? "" })), item: p,
});
const newestFirst = (a: Entry, b: Entry) => b.at.localeCompare(a.at);

/**
 * Feedback (B-548): what's asked of you, your team one person at a time, what you got; beside it, the people to thank
 * and what you asked. Praise and feedback share the page and stay told apart by their mark. Feedback, praise and
 * requests open in drawers; the open-in-address entries (`?feedback=`, `?praise=`, `?request=`, `?give=`,
 * `?compose=ask|praise&to=`) keep landing from notifications and other modules.
 */
export function FeedbackWorkspace() {
  const tr = useTranslations("conversations.FeedbackWorkspace");
  const format = useFormat();
  const { user } = useAuth();
  const me = user?.employeeId ?? "";
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const feedbackId = params.get("feedback");
  const praiseId = params.get("praise");
  const requestId = params.get("request");
  // `?give=<employeeId>` opens feedback for that person: the person page's "Give feedback" lands here (B-180).
  const giveTo = params.get("give");
  // `?compose=ask&to=<employeeId>` starts a request for that person: the top bar search lands here (B-211).
  const composeTo = params.get("to") ?? undefined;
  const [composing, setComposing] = useState<Composing>(
    giveTo
      ? { kind: "feedback", to: giveTo }
      : params.get("compose") === "ask"
        ? { kind: "request", to: composeTo }
        : params.get("compose") === "praise"
          ? { kind: "praise", to: composeTo }
          : null,
  );
  const summary = useFeedbackSummary();
  const requests = useFeedbackRequests();
  const received = useFeedbackList({ view: "received", before: null, limit: 50 });
  const praisedMe = usePraisePage({ scope: "forMe", limit: 20 });
  const praisedByMe = usePraisePage({ scope: "byMe", limit: 20 });
  const oneOnOnes = useOneOnOnes();
  const reports = [...(oneOnOnes.data?.reports ?? []), ...(oneOnOnes.data?.startWithReports ?? [])].map((r) => ({ id: r.with.employeeId, name: r.with.displayName ?? "" }));
  const managesPeople = reports.length > 0;
  const team = useFeedbackList({ view: "team", before: null, limit: 50 }, managesPeople);
  const teamPraise = usePraisePage({ scope: "team", limit: 20 }, managesPeople);

  const update = (next: Record<string, string | null>) => {
    const query = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(next)) {
      if (value === null) query.delete(key);
      else query.set(key, value);
    }
    query.delete("compose");
    const text = query.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  };
  const open = (entry: Entry) => update(entry.kind === "praise" ? { praise: entry.id } : { feedback: entry.id });
  // A notification lands on its quote; one that isn't on the page opens in the drawer.
  useLanding("feedback", Boolean(received.data) && (!managesPeople || Boolean(team.data)), (id) => update({ feedback: id }));
  const ask = (objective?: FixedObjective) => setComposing({ kind: "request", objective });
  const praise = (to?: string) => setComposing({ kind: "praise", to });

  const waiting = requests.data?.toAnswer.filter((r) => r.state === "Open" && r.myStatus === "Waiting") ?? [];
  const loaded = Boolean(requests.data && received.data);
  const forYou = [...(received.data?.items ?? []).map(fromFeedback), ...(praisedMe.data?.items ?? []).map(fromPraise)].sort(newestFirst);
  const nothing = loaded && waiting.length === 0 && forYou.length === 0 && requests.data!.mine.length === 0;
  const teamEntries = [...(team.data?.items ?? []).map(fromFeedback), ...(teamPraise.data?.items ?? []).map(fromPraise)].sort(newestFirst);
  const thanks = toThank({ me, managesPeople, team: team.data?.items ?? [], received: received.data?.items ?? [], praised: praisedByMe.data?.items ?? [] });

  return (
    <PageContainer width="wide">
      <div className="mx-auto grid max-w-[1120px] gap-[18px]">
        <header className="flex flex-wrap items-end gap-3 pt-2">
          <h1 className="type-display text-foreground">{tr("feedback")}</h1>
          <div className="ms-auto flex flex-wrap items-center gap-2" data-tour={PERFORMANCE_SPOTS.feedbackGive}>
            <Button variant="outline" onClick={() => praise()}>
              <Clapping data-icon="inline-start" className={KIND_TEXT.praise} aria-hidden />
              {tr("givePraise")}
            </Button>
            <Button variant="outline" onClick={() => setComposing({ kind: "feedback" })}>{tr("giveFeedback")}</Button>
            <Button onClick={() => ask()}>{tr("askForFeedback")}</Button>
          </div>
        </header>
        {requests.error ? (
          <ContentUnavailable error={requests.error} onRetry={requests.refetch} />
        ) : received.error ? (
          <ContentUnavailable error={received.error} onRetry={received.refetch} />
        ) : !loaded ? (
          <FeedSkeleton />
        ) : (
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
            <div className="grid min-w-0 gap-[18px]">
              {nothing ? <NothingYet summary={summary.data} onAsk={ask} /> : null}
              {waiting.length > 0 ? (
                <Card id="to-answer" title={tr("waitingOnYou")} meta={waiting.length} tour={PERFORMANCE_SPOTS.feedbackAsked}>
                  <ul className="grid divide-y divide-border">
                    {waiting.map((row) => <ToAnswer key={row.id} row={row} onAnswer={() => update({ request: row.id })} />)}
                  </ul>
                </Card>
              ) : null}
              {managesPeople ? (
                <Card id="your-team" title={tr("yourTeam")} meta={tr("people", { count: reports.length })} flush>
                  {team.error ? (
                    <div className="px-6"><ContentUnavailable error={team.error} onRetry={team.refetch} /></div>
                  ) : !team.data ? (
                    <div className="px-6"><FeedSkeleton /></div>
                  ) : (
                    <Team people={reports} entries={teamEntries} onOpen={open} onPraise={praise} onFeedback={(id) => setComposing({ kind: "feedback", to: id })} />
                  )}
                </Card>
              ) : null}
              {forYou.length > 0 ? (
                <Card id="for-you" title={tr("forYou")}>
                  <ShowSome items={forYou} first={managesPeople ? 3 : 5} render={(e) => <Said1 key={e.id} entry={e} onOpen={open} />} />
                </Card>
              ) : null}
            </div>
            <aside className="grid gap-6 lg:sticky lg:top-[4.5rem]">
              {thanks.length > 0 ? (
                <div>
                  <h2 className="mb-3.5 type-section-title text-foreground">{tr("sayThanks")}</h2>
                  <ul className="grid gap-3.5">
                    {thanks.map((row) => (
                      <li key={row.person.id} className="grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3">
                        <PersonInitials name={row.person.name} id={row.person.id} />
                        <span className="grid min-w-0">
                          <span className="truncate type-label text-foreground">{row.person.name}</span>
                          <span className="type-body text-foreground">
                            {row.answered
                              ? row.helped ? tr("answeredName", { name: firstName(row.helped.name), day: formatDay(row.at, format.locale) }) : tr("answeredYou", { day: formatDay(row.at, format.locale) })
                              : tr("helpedName", { name: firstName(row.helped?.name), day: formatDay(row.at, format.locale) })}
                          </span>
                        </span>
                        <Button size="sm" variant="outline" onClick={() => praise(row.person.id)}>
                          <Clapping data-icon="inline-start" className={KIND_TEXT.praise} aria-hidden />
                          {tr("praise")}
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {thanks.length > 0 && requests.data!.mine.length > 0 ? <div className="h-px bg-border" /> : null}
              <YouAsked rows={requests.data!.mine} openId={requestId} onOpen={(id) => update({ request: id })} />
            </aside>
          </div>
        )}
      </div>
      <FeedbackDrawer feedbackId={feedbackId} onClose={() => update({ feedback: null })} />
      <PraiseDrawer praiseId={praiseId} onClose={() => update({ praise: null })} />
      <RequestPanel requestId={requestId} onClose={() => update({ request: null })} />
      {composing?.kind === "feedback" ? (
        composing.to ? (
          <FeedbackTo employeeId={composing.to} onClose={() => setComposing(null)} />
        ) : (
          <FeedbackComposer onClose={() => setComposing(null)} />
        )
      ) : null}
      {composing?.kind === "request" ? (
        <ComposeFor employeeId={composing.to}>
          {(people) => (
            <RequestComposer objective={composing.objective} people={people} onClose={() => setComposing(null)} onSent={(id) => update({ request: id })} />
          )}
        </ComposeFor>
      ) : null}
      {composing?.kind === "praise" ? (
        <ComposeFor employeeId={composing.to}>
          {(people) => <PraiseComposer to={people?.[0]} onClose={() => setComposing(null)} />}
        </ComposeFor>
      ) : null}
    </PageContainer>
  );
}

/**
 * Who to thank: for a manager, colleagues whose shared feedback helped someone on the team; for anyone, those who
 * answered your questions. Newest first, one row a person, three at most; someone you've praised since drops off.
 */
function toThank({ me, managesPeople, team, received, praised }: { me: string; managesPeople: boolean; team: FeedbackDto[]; received: FeedbackDto[]; praised: PraiseDto[] }) {
  const source = [
    ...(managesPeople ? team.filter((f) => f.visibility === "Shared") : []),
    ...received.filter((f) => f.requestId),
  ].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const rows: { person: Person; helped: Person | null; answered: boolean; at: string }[] = [];
  for (const f of source) {
    const author = f.author;
    if (!author.name || author.id === me || rows.some((r) => r.person.id === author.id)) continue;
    if (praised.some((p) => p.givenAt > f.sentAt && p.recipients.some((r) => r.id === author.id))) continue;
    const toMe = f.receiver.id === me;
    rows.push({ person: { id: author.id, name: author.name }, helped: toMe ? null : { id: f.receiver.id, name: f.receiver.name ?? "" }, answered: Boolean(f.requestId), at: f.sentAt });
    if (rows.length === 3) break;
  }
  return rows;
}

/** A section of the page: its title and count inside the frame (`flush` lets rows run edge to edge). */
function Card({ id, title, meta, tour, flush = false, children }: { id: string; title: string; meta?: ReactNode; tour?: string; flush?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} data-tour={tour} className={cn("rounded-surface bg-card", flush ? "pt-5 pb-3" : "px-6 py-5")}>
      <div className={cn("mb-3 flex items-baseline gap-2.5", flush && "px-6")}>
        <h2 id={`${id}-title`} className="type-section-title text-foreground">{title}</h2>
        {meta !== undefined ? <span className="type-meta tabular-nums text-muted-foreground">{meta}</span> : null}
      </div>
      {children}
    </section>
  );
}

/** The first few, then the rest on request. */
function ShowSome<T>({ items, first, render }: { items: T[]; first: number; render: (item: T) => ReactNode }) {
  const t = useTranslations("conversations.FeedbackWorkspace");
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, first);
  return (
    <>
      <ul className="grid">{shown.map(render)}</ul>
      {items.length > shown.length ? (
        <button type="button" onClick={() => setAll(true)} className="mt-2 type-control-strong text-foreground hover:underline">
          {t("showMore", { count: items.length - shown.length })}
        </button>
      ) : null}
    </>
  );
}

/** An entry's mark in its kind's hue, named for those who can't tell colour apart. */
function EntryMark({ kind, small = false }: { kind: Entry["kind"]; small?: boolean }) {
  const t = useTranslations("conversations.FeedbackWorkspace");
  return <KindMark kind={kind} size={small ? "xs" : "md"} label={kind === "praise" ? t("praiseKind") : t("feedbackKind")} />;
}

/** One thing said: its mark, who said it (and to whom), what about, their words; shared feedback can go on the next 1:1. */
function Said1({ entry, showTo = false, onOpen }: { entry: Entry; showTo?: boolean; onOpen: (entry: Entry) => void }) {
  const format = useFormat();
  const t = useTranslations("conversations.FeedbackWorkspace");
  const tc = useTranslations("conversations.FeedbackCard");
  const feedback = entry.kind === "feedback" ? entry.item : null;
  return (
    <li id={`${entry.kind}-${entry.id}`} className="group grid scroll-mt-24 grid-cols-[30px_minmax(0,1fr)_auto] items-start gap-3.5 border-t border-border py-3.5 first:border-t-0 first:pt-1">
      <EntryMark kind={entry.kind} />
      <button type="button" onClick={() => onOpen(entry)} className="grid min-w-0 gap-2 rounded-control text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex flex-wrap items-center gap-x-[7px] gap-y-1">
          <PersonInitials name={entry.from.name} id={entry.from.id} size="xs" />
          <span className="type-label text-foreground">{entry.from.name || tc("aColleague")}</span>
          {showTo ? (
            <>
              <span className="type-meta text-muted-foreground">{tc("to")}</span>
              <span className="type-label text-foreground">{(entry.kind === "praise" ? entry.to : [entry.to]).map((p) => p.name).join(", ")}</span>
            </>
          ) : null}
          <span className="type-meta text-muted-foreground">{formatDay(entry.at, format.locale)}</span>
          {feedback?.subject ? <SubjectChip subject={feedback.subject} className="ms-2 max-w-80" /> : null}
          {entry.kind === "praise" ? <AboutTag kind="value" label={entry.item.value.name} className="ms-2" /> : null}
          {feedback?.visibility === "ManagerOnly" ? (
            <span className="inline-flex items-center gap-1 type-meta-strong text-foreground"><EyeOff className="size-3.5" aria-hidden />{t("managerOnly")}</span>
          ) : null}
        </span>
        <Said as="span" className="line-clamp-4">{entry.item.message}</Said>
      </button>
      <span className="opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
        {feedback ? <AddToNextOneOnOne feedback={feedback} /> : null}
      </span>
    </li>
  );
}

/** Your team one person at a time: the latest thing said, how much of each kind, opening in place to all of it. */
function Team({
  people,
  entries,
  onOpen,
  onPraise,
  onFeedback,
}: {
  people: Person[];
  entries: Entry[];
  onOpen: (entry: Entry) => void;
  onPraise: (id: string) => void;
  onFeedback: (id: string) => void;
}) {
  const t = useTranslations("conversations.FeedbackWorkspace");
  const about = (id: string) => entries.filter((e) => (e.kind === "praise" ? e.to.some((p) => p.id === id) : e.to.id === id));
  // Manager-only feedback can be addressed to you about someone who isn't your report: they get a row too.
  const extra = entries.flatMap((e) => (e.kind === "feedback" ? [e.to] : [])).filter((p, i, all) => !people.some((r) => r.id === p.id) && all.findIndex((x) => x.id === p.id) === i);
  const rows = [...people, ...extra]
    .map((person) => ({ person, said: about(person.id) }))
    .sort((a, b) => (b.said[0]?.at ?? "").localeCompare(a.said[0]?.at ?? "") || a.person.name.localeCompare(b.person.name));
  const [open, setOpen] = useState<string | null>(rows[0]?.said.length ? rows[0].person.id : null);
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 6);
  return (
    <>
      <ul className="grid">
        {shown.map(({ person, said }) => (
          <TeamRow
            key={person.id}
            person={person}
            said={said}
            open={open === person.id}
            onToggle={() => setOpen((current) => (current === person.id ? null : person.id))}
            onOpen={onOpen}
            onPraise={() => onPraise(person.id)}
            onFeedback={() => onFeedback(person.id)}
          />
        ))}
      </ul>
      {rows.length > shown.length ? (
        <button type="button" onClick={() => setAll(true)} className="mx-6 mt-2 type-control-strong text-foreground hover:underline">
          {t("showMore", { count: rows.length - shown.length })}
        </button>
      ) : null}
    </>
  );
}

function TeamRow({
  person,
  said,
  open,
  onToggle,
  onOpen,
  onPraise,
  onFeedback,
}: {
  person: Person;
  said: Entry[];
  open: boolean;
  onToggle: () => void;
  onOpen: (entry: Entry) => void;
  onPraise: () => void;
  onFeedback: () => void;
}) {
  const t = useTranslations("conversations.FeedbackWorkspace");
  const format = useFormat();
  const last = said[0];
  const feedback = said.filter((e) => e.kind === "feedback").length;
  const praise = said.length - feedback;
  const name = firstName(person.name);
  return (
    <li className="border-t border-border first:border-t-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className={cn(
          "grid w-full grid-cols-[36px_minmax(0,1fr)_auto_56px_18px] items-center gap-3.5 px-6 py-3 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
          !open && "hover:bg-inlay/50",
        )}
      >
        <PersonInitials name={person.name} id={person.id} size="lg" className={cn("size-9", !last && "opacity-55")} />
        <span className="grid min-w-0 gap-[3px]">
          <span className="truncate type-label text-foreground">{person.name}</span>
          {open ? null : last ? (
            <span className="flex min-w-0 items-center gap-2">
              <EntryMark kind={last.kind} small />
              <span className="truncate type-body text-foreground">{firstName(last.from.name)}: “{last.item.message}”</span>
            </span>
          ) : (
            <span className="type-body text-muted-foreground">{t("nothingYetAbout")}</span>
          )}
        </span>
        <span className="flex gap-3 type-meta-strong tabular-nums text-foreground">
          {feedback ? <span className="inline-flex items-center gap-[5px]" title={t("feedbackCount", { count: feedback })}><MessagesSquare className={cn("size-4", KIND_TEXT.feedback)} aria-hidden />{feedback}</span> : null}
          {praise ? <span className="inline-flex items-center gap-[5px]" title={t("praiseCount", { count: praise })}><Clapping className={cn("size-4", KIND_TEXT.praise)} aria-hidden />{praise}</span> : null}
        </span>
        <span className="text-end type-meta-strong tabular-nums text-foreground">{last ? formatDay(last.at, format.locale) : ""}</span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open ? (
        <div className="ps-[74px] pe-6 pb-4">
          {said.length > 0 ? <ul className="grid">{said.map((e) => <Said1 key={`${e.kind}-${e.id}`} entry={e} onOpen={onOpen} />)}</ul> : null}
          <div className={cn("flex flex-wrap gap-2", said.length > 0 && "border-t border-border pt-3")}>
            <Button size="sm" variant="outline" onClick={onPraise}>
              <Clapping data-icon="inline-start" className={KIND_TEXT.praise} aria-hidden />
              {t("praiseName", { name })}
            </Button>
            <Button size="sm" variant="ghost" onClick={onFeedback}>
              <MessagesSquare data-icon="inline-start" className={KIND_TEXT.feedback} aria-hidden />
              {t("giveFeedback")}
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** Someone new: nothing asked, nothing in, nothing sent; the goals that could use a first question. */
function NothingYet({ summary, onAsk }: { summary: FeedbackSummaryDto | undefined; onAsk: (objective?: FixedObjective) => void }) {
  const t = useTranslations("conversations.FeedbackWorkspace");
  const goals = summary?.askAbout ?? [];
  return (
    <section className="grid gap-4 rounded-surface bg-card p-surface">
      <h2 className="type-section-title text-foreground">{t("nothingYet")}</h2>
      {goals.length > 0 ? (
        <>
          <p className="type-label text-foreground">{t("askAboutOneOfYourGoals")}</p>
          <ul className="grid gap-2">
            {goals.map((goal) => (
              <li key={goal.objectiveId} className="flex items-center gap-3 rounded-control bg-inlay px-4 py-3">
                <Said as="span" className="min-w-0 flex-1 truncate">{goal.title}</Said>
                <Button writes size="sm" variant="outline" onClick={() => onAsk({ cycleId: goal.cycleId, objectiveId: goal.objectiveId, title: goal.title })}>
                  {t("askAboutIt")}
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/** A question asked of you: who asks, the question in their words, by when; Answer opens it in its panel. */
function ToAnswer({ row, onAnswer }: { row: FeedbackRequestRowDto; onAnswer: () => void }) {
  const format = useFormat();
  const t = useTranslations("conversations.AskedOfYou");
  return (
    <li className="grid grid-cols-[30px_minmax(0,1fr)_auto] items-start gap-3.5 py-3.5 first:pt-1 last:pb-1">
      <KindMark kind="ask" label={t("question")} />
      <div className="grid min-w-0 gap-1.5">
        <span className="flex flex-wrap items-center gap-x-[7px]">
          <PersonInitials name={row.requester.name} id={row.requester.id} size="xs" />
          <span className="type-label text-foreground">{row.requester.name}</span>
          <span className="type-meta text-muted-foreground">{t("asksYou")}</span>
        </span>
        <Said>{row.question}</Said>
        {row.subject ? <SubjectChip subject={row.subject} className="justify-self-start" /> : null}
      </div>
      <div className="flex items-center gap-3.5 whitespace-nowrap">
        <span className={cn("inline-flex items-center gap-1.5 type-meta-strong tabular-nums", row.overdue ? "text-destructive" : "text-foreground")}>
          <CalendarDays className="size-4" aria-hidden />
          {row.overdue ? t("overdue", { dueDate: format.date(row.dueDate) }) : t("by", { dueDate: format.date(row.dueDate) })}
        </span>
        <Button size="sm" onClick={onAnswer}>{t("answer")}</Button>
      </div>
    </li>
  );
}

/** What you asked: open questions first, each with who answered (faces, the waiting ones faded) and how many. */
function YouAsked({ rows, openId, onOpen }: { rows: FeedbackRequestRowDto[]; openId: string | null; onOpen: (id: string) => void }) {
  const t = useTranslations("conversations.RequestsTab");
  const ty = useTranslations("conversations.YourRequest");
  if (rows.length === 0) return null;
  const sorted = [...rows.filter((r) => r.state === "Open"), ...rows.filter((r) => r.state !== "Open")].slice(0, 4);
  return (
    <div>
      <h2 className="mb-3.5 type-section-title text-foreground">{t("whatYouAsked")}</h2>
      <ul className="grid gap-2">
        {sorted.map((row) => (
          <li key={row.id}>
            <button
              type="button"
              onClick={() => onOpen(row.id)}
              // eslint-disable-next-line no-restricted-syntax -- the row opens this request in the side panel; pressed marks the one open
              aria-pressed={openId === row.id}
              className={cn(
                "grid w-full gap-2.5 rounded-control bg-card px-3.5 py-3 text-start transition-colors hover:bg-inlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                openId === row.id && "ring-1 ring-primary-ring",
              )}
            >
              <span className="line-clamp-2 type-body text-foreground">{row.question}</span>
              <span className="flex items-center gap-2.5">
                <KindMark kind="ask" size="xs" />
                <span className="flex">
                  {(row.invitees ?? []).map((i, index) => (
                    <PersonInitials
                      key={i.person.id}
                      name={i.person.name}
                      id={i.person.id}
                      size="xs"
                      className={cn("ring-2 ring-card", index > 0 && "-ms-1", i.status !== "Answered" && "opacity-40")}
                    />
                  ))}
                </span>
                <span className={cn("type-meta-strong tabular-nums", row.state === "Open" && row.overdue ? "text-destructive" : "text-foreground")}>
                  {row.state === "Open" ? ty("ofAnswered", { answered: row.answered, invited: row.invited }) : ty("closed")}
                </span>
                <ChevronRight className="ms-auto size-4 text-muted-foreground rtl:-scale-x-100" aria-hidden />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One piece of feedback as its person and their words; the subject and provenance stay quiet beside them. */
export function FeedbackCard({
  feedback,
  view,
  onOpen,
  hideSubject = false,
}: {
  feedback: FeedbackDto;
  view: FeedbackView;
  onOpen: (id: string) => void;
  /** Where the list is already about one subject (an objective's record). */
  hideSubject?: boolean;
}) {
  const format = useFormat();
  const t = useTranslations("conversations.FeedbackCard");
  const person = view === "given" ? feedback.receiver : feedback.author;
  const subject = hideSubject ? null : feedback.subject;
  return (
    <li>
      <button
        type="button"
        id={`feedback-${feedback.id}`}
        onClick={() => onOpen(feedback.id)}
        className="flex w-full scroll-mt-24 flex-col gap-3.5 rounded-surface bg-card p-surface text-start transition-colors hover:bg-inlay/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex w-full items-center gap-3">
          <PersonInitials name={person.name} id={person.id} />
          <span className="min-w-0 flex-1">
            <span className="block truncate type-label text-foreground">
              {view === "team" ? (
                <>
                  {feedback.author.name} <span className="text-muted-foreground">{t("to")}</span> {feedback.receiver.name}
                </>
              ) : view === "given" ? (
                <>
                  <span className="text-muted-foreground">{t("to2")}</span> {feedback.receiver.name}
                </>
              ) : (
                feedback.author.name ?? t("aColleague")
              )}
            </span>
            <span className="block type-meta text-muted-foreground">{formatDay(feedback.sentAt, format.locale)}</span>
          </span>
          {feedback.visibility === "ManagerOnly" ? <StatusBadge tone="neutral">{t("managerOnly")}</StatusBadge> : null}
          {subject ? <SubjectChip subject={subject} className="hidden max-w-60 sm:inline-flex" /> : null}
        </span>
        <Said as="span" className="line-clamp-4">{feedback.message}</Said>
        {subject ? <SubjectChip subject={subject} className="sm:hidden" /> : null}
        {feedback.requestQuestion ? (
          <span className="block truncate type-meta text-muted-foreground">{t("answerTo", { requestQuestion: feedback.requestQuestion })}</span>
        ) : null}
      </button>
    </li>
  );
}

/** A composer started for one person: waits for their name, then opens with them chosen. */
function ComposeFor({ employeeId, children }: { employeeId?: string; children: (people: PickedColleague[] | undefined) => ReactNode }) {
  const person = usePersonSummary(employeeId ?? "", null, Boolean(employeeId));
  if (!employeeId) return <>{children(undefined)}</>;
  if (person.isLoading && !person.data) return null;
  const data = person.data;
  return <>{children(data?.displayName ? [{ employeeId: data.employeeId, displayName: data.displayName, subtitle: data.jobTitle }] : undefined)}</>;
}

function FeedbackTo({ employeeId, onClose }: { employeeId: string; onClose: () => void }) {
  const person = usePersonSummary(employeeId);
  if (person.isLoading && !person.data) return null;
  const data = person.data;
  return (
    <FeedbackComposer
      receiver={data?.displayName ? { employeeId: data.employeeId, displayName: data.displayName, subtitle: data.jobTitle } : undefined}
      onClose={onClose}
    />
  );
}
