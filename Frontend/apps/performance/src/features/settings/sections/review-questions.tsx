"use client";

import { useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Archive, ChevronRight, GripVertical, Plus, Trash2 } from "@repo/ds/icons";
import { ApiError, type ReviewQuestionAudience, type ReviewQuestionDto } from "@repo/api";
import { cn } from "@repo/ds";
import { Spinner } from "@repo/ds/components/ui/spinner";
import { formatDate } from "@repo/ds/lib/dates";
import { useSettingsSaveToast } from "@repo/ds/shell";
import { useReviewQuestionCommands, useReviewQuestions } from "@/features/performance/api/use-review-work";
import { useRefreshSettingsSections } from "../api";
import { PageFailure } from "@repo/auth";

/** Who answers, in order; each audience's words are `questions.audiences.<audience>`. */
const AUDIENCES: readonly ReviewQuestionAudience[] = ["Person", "Manager", "Peer"];

type QuestionsT = ReturnType<typeof useTranslations<"settings.questions">>;
type Commands = ReturnType<typeof useReviewQuestionCommands>;

/** One card of the Reviews page: its serif title, then its rows. */
export function ReviewsCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-1 rounded-surface bg-card px-2 pb-2 pt-5">
      <h2 className="px-3 pb-3 type-section-title text-foreground">{title}</h2>
      {children}
    </section>
  );
}

/** A failed change: the conflict by its status, other refusals as the service wrote them in English, else a plain line. */
function useFailure(): (error: unknown) => string {
  const t: QuestionsT = useTranslations("settings.questions");
  const english = useLocale() === "en";
  return (error) => {
    if (error instanceof ApiError && error.status === 409) return t("conflict");
    return english && error instanceof ApiError && error.status < 500 && error.errors[0] ? error.errors[0] : t("notSaved");
  };
}

/** Runs a change under the page's save toast; a refusal comes back as one line for the page. */
function useRun(onSaved: () => void, onError: (message: string) => void) {
  const track = useSettingsSaveToast();
  const failure = useFailure();
  return (action: Promise<unknown>) => track(action).then(onSaved, (error: unknown) => { onError(failure(error)); throw error; });
}

/** Row actions: shown on the row's hover, or when one is focused. */
const ROW_ACTION =
  "grid size-8 shrink-0 place-items-center rounded-control-sm text-muted-foreground opacity-0 transition-[opacity,color,background-color] hover:bg-inlay focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/row:opacity-100";

/** A question's number, in a small well. */
const NUMBER = "grid size-8 shrink-0 place-items-center rounded-full bg-inlay type-control tabular-nums text-muted-foreground";

/** The words as they read, and the field to change them in: one click, then Enter or leaving it saves; Escape keeps them. */
const QUESTION_FIELD =
  "min-w-0 flex-1 rounded-control-sm bg-transparent px-2 py-1.5 -mx-2 type-body text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:bg-inlay/60 focus:bg-inlay";

function QuestionRow({ question, number, editable, commands, run }: {
  question: ReviewQuestionDto;
  number: number;
  editable: boolean;
  commands: Commands;
  run: (action: Promise<unknown>) => Promise<unknown>;
}) {
  const t = useTranslations("settings.questions");
  const locale = useLocale();
  const [text, setText] = useState(question.text);
  // New words from the server (a save, someone else) replace the field's; Escape sets cancel so the blur after it keeps the old words.
  const [seen, setSeen] = useState(question.text);
  if (seen !== question.text) {
    setSeen(question.text);
    setText(question.text);
  }
  const cancel = useRef(false);
  // Removing or archiving: the row's action turns into a spinner until the row goes.
  const [removing, setRemoving] = useState(false);
  const removeWith = (action: () => Promise<unknown>) => {
    setRemoving(true);
    void run(action()).catch(() => setRemoving(false));
  };
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: question.id, disabled: !editable });
  const inUse = Boolean(question.firstUsedAt);
  const used = question.roundCount
    ? t("inRounds", { count: question.roundCount })
    : inUse ? t("inUseSince", { date: formatDate(question.firstUsedAt, { locale }) }) : null;
  const save = () => {
    const next = text.trim();
    if (cancel.current || !next || next === question.text) {
      cancel.current = false;
      setText(question.text);
      return;
    }
    void run(commands.update.mutateAsync({ id: question.id, text: next, version: question.version })).catch(() => setText(question.text));
  };

  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("group/row flex min-h-12 items-center gap-2 px-3 py-1", isDragging && "relative z-10 rounded-control bg-card shadow-overlay")}>
      {/* Its place in the order; on hover the number becomes the handle to drag it, as on the rating scale. */}
      {editable ? (
        <button type="button" aria-label={t("move", { text: question.text })} {...attributes} {...listeners}
          className={cn(NUMBER, "group/grip cursor-grab touch-none transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing")}>
          <span className="group-hover/row:hidden group-focus-visible/grip:hidden">{number}</span>
          <GripVertical className="hidden size-4 group-hover/row:block group-focus-visible/grip:block" aria-hidden />
        </button>
      ) : (
        <span className={NUMBER}>{number}</span>
      )}
      {editable ? (
        <input aria-label={t("question")} value={text} maxLength={300} className={QUESTION_FIELD}
          onChange={(event) => setText(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
            else if (event.key === "Escape") {
              cancel.current = true;
              event.currentTarget.blur();
            }
          }} />
      ) : (
        <span className="min-w-0 flex-1 px-2 type-body text-foreground">{question.text}</span>
      )}
      {used ? <span className="shrink-0 type-meta text-muted-foreground">{used}</span> : null}
      {editable ? (
        removing ? (
          <span className={cn(ROW_ACTION, "opacity-100")}><Spinner aria-hidden /></span>
        ) : inUse ? (
          <button type="button" aria-label={t("archive", { text: question.text })} className={cn(ROW_ACTION, "hover:text-foreground")}
            onClick={() => removeWith(() => commands.archive.mutateAsync({ id: question.id, version: question.version }))}>
            <Archive className="size-4" aria-hidden />
          </button>
        ) : (
          <button type="button" aria-label={t("delete", { text: question.text })} className={cn(ROW_ACTION, "hover:text-destructive")}
            onClick={() => removeWith(() => commands.remove.mutateAsync({ id: question.id, version: question.version }))}>
            <Trash2 className="size-4" aria-hidden />
          </button>
        )
      ) : null}
    </li>
  );
}

/** The last row: a field that adds its words on Enter or leaving it, and stays for the next one. */
function AddQuestion({ audience, commands, run }: { audience: ReviewQuestionAudience; commands: Commands; run: (action: Promise<unknown>) => Promise<unknown> }) {
  const t = useTranslations("settings.questions");
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const add = () => {
    const next = text.trim();
    if (!next || adding) return;
    setText("");
    setAdding(true);
    void run(commands.create.mutateAsync({ text: next, audience })).catch(() => setText(next)).finally(() => setAdding(false));
  };
  return (
    <li className="flex min-h-12 items-center gap-2 px-3 py-1">
      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-border text-muted-foreground">
        {adding ? <Spinner aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
      </span>
      <input aria-label={t(`newQuestion.${audience}`)} placeholder={t("addQuestion")} value={text} maxLength={300} className={QUESTION_FIELD}
        onChange={(event) => setText(event.target.value)}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key === "Enter") add();
          else if (event.key === "Escape") setText("");
        }} />
    </li>
  );
}

/** One audience's questions in their order: drag a row by its grip (or its grip and the arrow keys) to move it. */
function AudienceCard({ audience, list, editable, commands, run }: {
  audience: ReviewQuestionAudience;
  list: ReviewQuestionDto[];
  editable: boolean;
  commands: Commands;
  run: (action: Promise<unknown>) => Promise<unknown>;
}) {
  const t = useTranslations("settings.questions");
  const saved = list.map((q) => q.id);
  // The order as dropped, held until the saved order comes back, so a row doesn't jump back while it saves.
  const [ids, setIds] = useState(saved);
  const [seen, setSeen] = useState(saved.join());
  if (seen !== saved.join()) {
    setSeen(saved.join());
    setIds(saved);
  }
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const byId = new Map(list.map((q) => [q.id, q]));
  const move = ({ active, over }: DragEndEvent) => {
    const from = ids.indexOf(String(active.id));
    const to = over ? ids.indexOf(String(over.id)) : -1;
    if (from === -1 || to === -1 || from === to) return;
    const next = arrayMove(ids, from, to);
    setIds(next);
    void run(commands.reorder.mutateAsync({ audience, ids: next })).catch(() => setIds(saved));
  };

  return (
    <ReviewsCard title={t(`audiences.${audience}`)}>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={move}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul className="flex flex-col">
            {ids.map((id) => {
              const question = byId.get(id);
              return question ? <QuestionRow key={id} question={question} number={ids.indexOf(id) + 1} editable={editable} commands={commands} run={run} /> : null;
            })}
            {editable ? <AddQuestion audience={audience} commands={commands} run={run} /> : null}
          </ul>
        </SortableContext>
      </DndContext>
    </ReviewsCard>
  );
}

/**
 * The Reviews page's questions: the company's library, one card per who answers. Questions used in a round archive;
 * unused ones delete. Each change saves by itself, apart from the page's other settings.
 */
export function ReviewQuestions({ editable }: { editable: boolean }) {
  const t = useTranslations("settings.questions");
  const query = useReviewQuestions();
  const commands = useReviewQuestionCommands();
  const refresh = useRefreshSettingsSections();
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const run = useRun(() => {
    setError(null);
    void refresh();
  }, setError);
  const questions = query.data ?? [];
  const active = (audience: ReviewQuestionAudience) =>
    questions.filter((q) => q.audience === audience && q.state === "Active").sort((a, b) => a.sortOrder - b.sortOrder);
  const archived = questions.filter((q) => q.state === "Archived");

  if (query.error && !query.data) return <PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} />;
  // After the questions load, never on the server: the drag areas' ids would differ between the two.
  if (!query.data) return null;

  return (
    <>
      {error ? <p role="alert" className="type-meta text-destructive">{error}</p> : null}
      {AUDIENCES.map((audience) => (
        <AudienceCard key={audience} audience={audience} list={active(audience)} editable={editable} commands={commands} run={run} />
      ))}
      {archived.length > 0 ? (
        <div className="flex flex-col gap-2">
          <button type="button" aria-expanded={showArchived} onClick={() => setShowArchived((value) => !value)}
            className="inline-flex w-fit items-center gap-2 type-meta-strong text-muted-foreground hover:text-foreground">
            <Archive aria-hidden className="size-3.5" />
            {t("archived", { count: archived.length })}
            <ChevronRight aria-hidden className={cn("size-3.5 transition-transform", showArchived && "rotate-90")} />
          </button>
          {showArchived ? (
            <ul className="divide-y divide-border overflow-hidden rounded-surface border border-dashed border-border">
              {archived.map((question) => (
                <li key={question.id} className="flex items-center gap-3 px-5 py-3 type-body text-muted-foreground">
                  <span className="flex-1">{question.text}</span>
                  <span className="type-meta">{t(`audiences.${question.audience}`)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
