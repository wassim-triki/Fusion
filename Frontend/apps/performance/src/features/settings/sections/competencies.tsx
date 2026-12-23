"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import { Archive, Check, FileSpreadsheet, Pencil, Plus, Sparkles, Trash2, Upload, X } from "@repo/ds/icons";
import {
  ApiError,
  type CompetencyDto,
  type ExpectationSource,
  type FusionSettingsSection,
  type JobFamilyDto,
} from "@repo/api";
import { usePhotos } from "@repo/api/photo";
import { Button, cn, Dialog, DialogContent, DialogTitle, Input, Label, Spinner, Textarea } from "@repo/ds";
import { formatDate } from "@repo/ds/lib/dates";
import { SettingsPage, StatusBadge, useSettingsSaveToast, useSettingsSectionName } from "@repo/ds/shell";
import { ValueDot, VALUE_TONE, type ValueTone } from "@repo/performance-ui";
import { PageFailure } from "@repo/auth";
import {
  useCompetenciesByJob,
  useCompetencyExpectationMutations,
  useCompetencyMutations,
} from "@/features/performance/api/use-performance";
import { buildShellUrl } from "@/lib/shell-url";
import { useRefreshSettingsSections } from "../api";
import { sectionShape } from "../section-skeletons";

/** What most companies rate, offered while a company has few of its own (B-696); words in `settings.competencies.suggested`. */
const SUGGESTED = ["expertise", "delivery", "communication", "problemSolving", "leadingOthers"] as const;

/** A failed save: the conflict by its status, other refusals as the service wrote them in English, else `fallback`. */
function message(error: unknown, fallback: string, conflict: string, english: boolean): string | null {
  if (!error) return null;
  if (error instanceof ApiError && error.status === 409) return conflict;
  return english && error instanceof ApiError && error.status < 500 && error.errors[0] ? error.errors[0] : fallback;
}

type CellKey = `${string}:${string}`;
const keyOf = (competencyId: string, levelId: string): CellKey => `${competencyId}:${levelId}`;

/** Words proposed for a cell and not saved yet: drafted from the jobs or read from the company's file. */
interface Proposal {
  text: string;
  source: Exclude<ExpectationSource, "Written">;
}

interface FileRead {
  name: string;
  read: number;
  of: number;
  unread: string[];
}

const initialsOf = (name: string) => name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]).join("");

/** A level's people as stacked faces, its first three by name, then the headcount. */
function Faces({ level }: { level: JobFamilyDto["levels"][number] }) {
  const t = useTranslations("settings.competencies");
  const photos = usePhotos(level.faces.map((face) => face.photoUrl));
  return (
    <span className="inline-flex items-center gap-2 type-meta text-muted-foreground" title={level.faces.map((face) => face.displayName).join(", ")}>
      {level.faces.length ? (
        <span aria-hidden className="flex -space-x-1">
          {level.faces.map((face) => {
            const photo = photos.get(face.photoUrl ?? "");
            return (
              <span key={face.employeeId} className="grid size-[26px] shrink-0 place-items-center overflow-hidden rounded-full bg-inlay text-[9px] font-bold tracking-tight text-foreground ring-2 ring-card">
                {photo ? <Image src={photo} alt="" width={26} height={26} unoptimized className="size-full object-cover" /> : initialsOf(face.displayName)}
              </span>
            );
          })}
        </span>
      ) : null}
      {t("people", { count: level.people })}
    </span>
  );
}

/**
 * An empty cell (D-94, B-696): faint stripes; on hover, Write it or let Fusion draft just this one from the family's jobs,
 * saved as drafted and rewritten like any other. No "Not set".
 */
function EmptyCell({ onWrite, onDraft, drafting = false, label, draftLabel }: {
  onWrite?: () => void;
  onDraft?: () => void;
  drafting?: boolean;
  label: string;
  draftLabel?: string;
}) {
  const t = useTranslations("settings.competencies");
  const stripes = "bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--muted-foreground)_15%,transparent)_0_1.5px,transparent_1.5px_8px)]";
  if (!onWrite) return <div aria-label={label || undefined} className={cn("min-h-[58px] rounded-inset", stripes)} />;
  const pill = "inline-flex items-center gap-1.5 rounded-full bg-card py-1 ps-2 pe-3 type-meta-strong text-foreground shadow-[inset_0_0_0_1px_var(--border)] outline-none hover:bg-section focus-visible:ring-2 focus-visible:ring-ring";
  if (drafting)
    return (
      <div className={cn("grid min-h-[58px] place-items-center rounded-inset", stripes)}>
        <span className={cn(pill, "text-muted-foreground")}>
          <Spinner aria-hidden className="size-3.5" />
          {t("drafting")}
        </span>
      </div>
    );
  return (
    <div className={cn("group flex min-h-[58px] flex-wrap items-center justify-center gap-1.5 rounded-inset p-2", stripes)}>
      <button type="button" onClick={onWrite} aria-label={label} className={cn(pill, "opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100")}>
        <Plus aria-hidden className="size-3.5" />
        {t("write")}
      </button>
      {onDraft ? (
        <button type="button" onClick={onDraft} aria-label={draftLabel} className={cn(pill, "opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100")}>
          <Sparkles aria-hidden className="size-3.5 text-[var(--identity-4)]" />
          {t("draftOne")}
        </button>
      ) : null}
    </div>
  );
}

/**
 * A competency added in place (B-696): a new row at the matrix's foot, its name typed where it will read; Enter adds it,
 * Escape leaves. Its cells wait striped for the words, written or drafted.
 */
function NewCompetencyRow({ tone, levels, onSaved, onCancel }: { tone: string; levels: number; onSaved: (id: string) => void; onCancel: () => void }) {
  const t = useTranslations("settings.competencies");
  const english = useLocale() === "en";
  const { create } = useCompetencyMutations();
  const track = useSettingsSaveToast();
  const [name, setName] = useState("");
  const save = () => {
    if (!name.trim() || create.isLoading) return;
    void track(create.mutateAsync({ name: name.trim() })).then(
      (made) => onSaved(made.id),
      (error) => toast.error(message(error, t("notSaved"), t("conflict"), english) ?? t("notSaved"))
    );
  };
  return (
    <>
      <div role="rowheader" className="grid content-start gap-2 rounded-inset bg-inlay/60 px-3 py-2.5">
        <span className="flex items-center gap-2.5">
          <span aria-hidden className={cn("size-2.5 shrink-0 rounded-[4px]", tone)} />
          <input
            autoFocus
            aria-label={t("name")}
            placeholder={t("newName")}
            value={name}
            maxLength={160}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") save();
              else if (event.key === "Escape") onCancel();
            }}
            className="w-full min-w-0 bg-transparent font-editorial text-[16px] leading-snug font-medium text-foreground outline-none placeholder:text-muted-foreground/60"
          />
        </span>
        <span className="flex items-center gap-1 ps-4">
          <Button size="sm" writes disabled={!name.trim() || create.isLoading} onClick={save}>
            {create.isLoading ? <Spinner aria-hidden className="size-3.5" /> : null}
            {t("addIt")}
          </Button>
          <Button size="sm" variant="ghost" onClick={onCancel}>
            {t("cancel")}
          </Button>
        </span>
      </div>
      {Array.from({ length: Math.max(levels, 1) }, (_, index) => (
        <div key={index} role="cell" className="grid min-w-0">
          <EmptyCell label="" />
        </div>
      ))}
    </>
  );
}

/**
 * A competency's row name (B-696): the name is all it is. Click renames it in place (Enter keeps, Escape leaves); × takes
 * it away in one click: deleted when nothing rated it yet, archived when reviews did, so their history keeps it.
 */
function CompetencyName({ item, tone, editable, onChanged }: { item: CompetencyDto; tone: string; editable: boolean; onChanged: () => void }) {
  const t = useTranslations("settings.competencies");
  const english = useLocale() === "en";
  const { update, archive, remove } = useCompetencyMutations();
  const track = useSettingsSaveToast();
  const [name, setName] = useState<string | null>(null);
  const busy = update.isLoading || archive.isLoading || remove.isLoading;
  const failed = (error: unknown) => toast.error(message(error, t("notSaved"), t("conflict"), english) ?? t("notSaved"));
  const rename = () => {
    const next = name?.trim();
    setName(null);
    if (!next || next === item.name) return;
    void track(update.mutateAsync({ id: item.id, expectedVersion: item.version, name: next })).then(onChanged, failed);
  };
  const takeAway = () => {
    const args = { id: item.id, expectedVersion: item.version };
    void (item.firstUsedAt ? archive.mutateAsync(args) : remove.mutateAsync(args)).then(() => {
      toast.success(t("removed", { name: item.name }));
      onChanged();
    }, failed);
  };
  const text = "font-editorial text-[16px] leading-snug font-medium text-foreground";
  return (
    <div role="rowheader" className="group/name grid content-start pe-1 pt-3">
      <span className="flex items-start gap-2.5">
        <span aria-hidden className={cn("mt-[7px] size-2.5 shrink-0 rounded-[4px]", tone)} />
        {name !== null ? (
          <input
            autoFocus
            aria-label={t("rename", { name: item.name })}
            value={name}
            maxLength={160}
            onChange={(event) => setName(event.target.value)}
            onBlur={rename}
            onKeyDown={(event) => {
              if (event.key === "Enter") rename();
              else if (event.key === "Escape") setName(null);
            }}
            className={cn(text, "w-full min-w-0 rounded-inset bg-inlay px-1.5 -mx-1.5 outline-none")}
          />
        ) : editable ? (
          <>
            <button type="button" title={t("rename", { name: item.name })} onClick={() => setName(item.name)} className={cn(text, "flex-1 text-start hover:underline")}>
              {item.name}
            </button>
            <button
              type="button"
              disabled={busy}
              aria-label={t("remove", { name: item.name })}
              onClick={takeAway}
              className="-me-1 grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground opacity-0 transition-opacity group-hover/name:opacity-100 hover:bg-inlay hover:text-destructive focus-visible:opacity-100"
            >
              {busy ? <Spinner aria-hidden className="size-3.5" /> : <X aria-hidden className="size-4" />}
            </button>
          </>
        ) : (
          <span className={text}>{item.name}</span>
        )}
      </span>
    </div>
  );
}

/** A cell open for writing: Enter saves, Shift+Enter breaks a line, Escape leaves it as it was. */
function CellEditor({ initial, label, onSave, onCancel }: { initial: string; label: string; onSave: (text: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(initial);
  const done = useRef(false);
  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    if (save && text.trim() !== initial.trim()) onSave(text);
    else onCancel();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  };
  return (
    <Textarea
      autoFocus
      aria-label={label}
      value={text}
      maxLength={500}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={onKeyDown}
      onBlur={() => finish(true)}
      className="min-h-[58px] resize-none rounded-inset bg-field px-3.5 py-3 font-editorial text-[14.5px] leading-[1.45]"
    />
  );
}

/** Settings › Competencies (D-41, D-94, D-101): what each job asks, family by family, one competency at a time as a ladder. */
export function CompetenciesSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.competencies");
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const query = useCompetenciesByJob();
  const refresh = useRefreshSettingsSections();
  const { save, draft, read } = useCompetencyExpectationMutations();
  const { create } = useCompetencyMutations();
  const track = useSettingsSaveToast();
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [proposals, setProposals] = useState<Record<CellKey, Proposal>>({});
  const [file, setFile] = useState<FileRead | null>(null);
  const [drafted, setDrafted] = useState(false);
  const [drafting, setDrafting] = useState<ReadonlySet<CellKey>>(new Set());
  const [editing, setEditing] = useState<CellKey | null>(null);
  const [compId, setCompId] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  const [adding, setAdding] = useState(false);
  const [own, setOwn] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const data = query.data;
  // Opens on the family with the most people: where expectations matter to most reviews.
  const family = data?.families.find((item) => item.id === familyId)
    ?? data?.families.reduce<JobFamilyDto | null>((most, item) => (!most || item.people > most.people ? item : most), null) ?? null;
  const competencies = data?.competencies ?? [];

  // A new family starts clean: proposals belong to the family they were made for.
  useEffect(() => {
    setProposals({});
    setFile(null);
    setDrafted(false);
    setEditing(null);
  }, [family?.id]);

  if (query.error && !data) {
    return (
      <SettingsPage title={title}>
        <PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }

  const written = new Map(
    (data?.expectations ?? []).filter((item) => item.familyId === family?.id).map((item) => [keyOf(item.competencyId, item.levelId), item.text])
  );
  const levels = family?.levels ?? [];
  const pendingDrafts = Object.entries(proposals).filter(([, item]) => item.source === "Drafted");
  const pendingFile = Object.entries(proposals).filter(([, item]) => item.source === "File");
  const emptyCount = competencies.length * levels.length - written.size;
  const intro = editable && !started && (data?.expectations.length ?? 0) === 0;

  const write = (cells: { key: CellKey; text: string | null; source: ExpectationSource }[]) => {
    if (!family) return Promise.resolve();
    setProposals((current) => {
      const next = { ...current };
      for (const cell of cells) delete next[cell.key];
      return next;
    });
    return track(
      save.mutateAsync({
        familyId: family.id,
        cells: cells.map(({ key, text, source }) => {
          const [competencyId, levelId] = key.split(":") as [string, string];
          return { competencyId, levelId, text, source };
        }),
      })
    ).catch(() => toast.error(t("notSavedCell")));
  };

  const runDraft = async (target: JobFamilyDto | null = family) => {
    if (!target) return;
    setStarted(true);
    setFamilyId(target.id);
    try {
      const result = await draft.mutateAsync({ familyId: target.id });
      setProposals(Object.fromEntries(result.cells.map((cell) => [keyOf(cell.competencyId, cell.levelId), { text: cell.text, source: "Drafted" }])));
      setDrafted(true);
      if (result.cells.length === 0) toast(t("nothingDrafted"));
    } catch {
      toast.error(t("draftFailed"));
    }
  };

  // One empty cell drafted from the family's jobs and saved as drafted (B-696): the AI as a shortcut where HR points.
  const draftCell = async (key: CellKey) => {
    if (!family) return;
    const [competencyId, levelId] = key.split(":") as [string, string];
    setDrafting((current) => new Set(current).add(key));
    try {
      const result = await draft.mutateAsync({ familyId: family.id, cell: { competencyId, levelId } });
      const text = result.cells.find((cell) => cell.competencyId === competencyId && cell.levelId === levelId)?.text;
      if (text) await write([{ key, text, source: "Drafted" }]);
      else toast(t("nothingDrafted"));
    } catch {
      toast.error(t("draftFailed"));
    } finally {
      setDrafting((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  };

  const readFile = async (chosen: File | undefined) => {
    if (!chosen || !family) return;
    setStarted(true);
    try {
      const result = await read.mutateAsync({ familyId: family.id, file: chosen });
      setProposals(Object.fromEntries(result.cells.map((cell) => [keyOf(cell.competencyId, cell.levelId), { text: cell.text, source: "File" }])));
      setFile({ name: result.fileName ?? chosen.name, read: result.cells.length, of: result.of, unread: result.unread });
    } catch (error) {
      toast.error(error instanceof ApiError && error.errors[0] && error.status === 400 ? error.errors[0] : t("fileFailed"));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  };

  const writeFirstEmpty = () => {
    setStarted(true);
    const first = competencies.flatMap((c) => levels.map((l) => keyOf(c.id, l.id))).find((key) => !written.has(key));
    if (first) {
      setCompId(first.split(":")[0] ?? null);
      setEditing(first);
    }
  };

  const hiddenFile = (
    <input
      ref={fileInput}
      type="file"
      accept=".xlsx,.csv"
      className="hidden"
      aria-hidden
      tabIndex={-1}
      onChange={(event) => void readFile(event.target.files?.[0])}
    />
  );

  const families = data?.families ?? [];
  const levelCount = new Set(families.flatMap((item) => item.levels.map((level) => level.id))).size;
  const active = data?.competencies ?? [];
  const openIndex = Math.max(0, active.findIndex((item) => item.id === compId));
  const current = active[openIndex] ?? null;
  const toneOf = (index: number) => VALUE_TONE[((index % 5) + 1) as ValueTone];

  // The company's competencies as names, then what most companies use and this one doesn't yet, one click each, and its own
  // (B-696): Fusion suggests, HR picks; the ladder is drafted after.
  const taken = new Set(active.map((item) => item.name.trim().toLowerCase()));
  const suggestions = SUGGESTED.map((key) => ({ name: t(`suggested.${key}`) })).filter((item) => !taken.has(item.name.toLowerCase()));
  const addSuggested = (item: { name: string }) =>
    void track(create.mutateAsync({ name: item.name })).then(
      (made) => {
        setCompId(made.id);
        void refresh();
      },
      () => toast.error(t("notAdded", { name: item.name }))
    );
  const chip = "inline-flex items-center gap-2 rounded-control px-3.5 py-2 transition-colors";
  const names = (
    <div className="flex flex-wrap items-center gap-2">
      {active.map((item, index) => (
        <span key={item.id} className={cn(chip, "bg-inlay font-editorial text-[15.5px] font-medium text-foreground")}>
          <span aria-hidden className={cn("size-2.5 shrink-0 rounded-[4px]", toneOf(index).fill)} />
          {item.name}
        </span>
      ))}
      {suggestions.map((item) => (
        <button
          key={item.name}
          type="button"
          disabled={create.isLoading}
          onClick={() => addSuggested(item)}
          className={cn(chip, "border border-dashed border-border type-meta-strong text-muted-foreground hover:border-foreground/30 hover:text-foreground")}
        >
          <Plus aria-hidden className="size-4" />
          {item.name}
        </button>
      ))}
      {own !== null ? (
        <input
          autoFocus
          aria-label={t("name")}
          placeholder={t("newName")}
          value={own}
          maxLength={160}
          onChange={(event) => setOwn(event.target.value)}
          onBlur={() => setOwn(null)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && own.trim()) {
              addSuggested({ name: own.trim() });
              setOwn(null);
            } else if (event.key === "Escape") setOwn(null);
          }}
          className={cn(chip, "w-44 bg-inlay font-editorial text-[15.5px] font-medium text-foreground outline-none placeholder:text-muted-foreground/60")}
        />
      ) : (
        <button type="button" onClick={() => setOwn("")} className={cn(chip, "type-meta-strong text-primary-ink hover:underline")}>
          <Plus aria-hidden className="size-4" />
          {t("yourOwn")}
        </button>
      )}
    </div>
  );


  // A rung's words: written, drafted (Apply or dismiss), read from the file (use it), being written, or the striped empty.
  const words = (competency: CompetencyDto, levelId: string, levelLabel: string) => {
    const key = keyOf(competency.id, levelId);
    const label = t("cell", { competency: competency.name, level: levelLabel });
    const text = written.get(key);
    if (editing === key)
      return (
        <CellEditor
          key={key}
          initial={text ?? proposals[key]?.text ?? ""}
          label={label}
          onCancel={() => setEditing(null)}
          onSave={(value) => {
            setEditing(null);
            void write([{ key, text: value, source: "Written" }]);
          }}
        />
      );
    if (text !== undefined)
      return (
        <div className="group relative flex min-h-[58px] animate-in items-center rounded-inset bg-inlay px-3.5 py-3 fade-in-0">
          <span className="min-w-0 flex-1 font-editorial text-[14.5px] leading-[1.45] text-foreground">{text}</span>
          {editable ? (
            <button
              type="button"
              aria-label={t("rewrite", { competency: competency.name, level: levelLabel })}
              onClick={() => setEditing(key)}
              className="absolute end-1.5 top-1.5 rounded-control-sm bg-inlay p-1.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:bg-card hover:text-foreground focus-visible:opacity-100"
            >
              <Pencil aria-hidden className="size-4" />
            </button>
          ) : null}
        </div>
      );
    const proposal = proposals[key];
    if (proposal?.source === "Drafted")
      return (
        // A drafted cell reads like a written one, tinted and marked; Apply and dismiss wait on hover, as the pencil does.
        <div className="group relative flex min-h-[58px] animate-in items-center rounded-inset bg-[color-mix(in_oklab,var(--identity-4)_10%,var(--card))] px-3.5 py-3 shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--identity-4)_30%,transparent)] fade-in-0">
          <span className="min-w-0 flex-1 font-editorial text-[14.5px] leading-[1.45] text-foreground">{proposal.text}</span>
          <Sparkles aria-label={t("drafted")} className="absolute end-2 top-2 size-3.5 text-[var(--identity-4)] transition-opacity group-focus-within:opacity-0 group-hover:opacity-0" />
          <span className="absolute end-1.5 top-1.5 flex items-center gap-0.5 rounded-control-sm bg-card p-0.5 opacity-0 shadow-[inset_0_0_0_1px_var(--border)] transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            <button
              type="button"
              aria-label={t("applyCell", { competency: competency.name, level: levelLabel })}
              title={t("apply")}
              onClick={() => void write([{ key, text: proposal.text, source: "Drafted" }])}
              className="rounded-control-sm p-1 text-foreground hover:bg-section"
            >
              <Check aria-hidden className="size-4" />
            </button>
            <button
              type="button"
              aria-label={t("dismiss", { competency: competency.name, level: levelLabel })}
              onClick={() => setProposals(({ [key]: _gone, ...rest }) => rest)}
              className="rounded-control-sm p-1 text-muted-foreground hover:bg-section hover:text-foreground"
            >
              <X aria-hidden className="size-4" />
            </button>
          </span>
        </div>
      );
    if (proposal?.source === "File")
      return (
        <button
          type="button"
          title={t("useThisOne")}
          aria-label={t("useCell", { competency: competency.name, level: levelLabel })}
          onClick={() => void write([{ key, text: proposal.text, source: "File" }])}
          className="min-h-[58px] animate-in rounded-inset bg-[color-mix(in_oklab,var(--identity-2)_9%,var(--card))] px-3.5 py-3 text-start font-editorial text-[14.5px] leading-[1.45] text-foreground shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--identity-2)_30%,transparent)] fade-in-0 hover:shadow-[inset_0_0_0_1.5px_var(--identity-2)]"
        >
          {proposal.text}
        </button>
      );
    return (
      <EmptyCell
        label={label}
        draftLabel={t("draftCell", { competency: competency.name, level: levelLabel })}
        drafting={drafting.has(key)}
        onDraft={editable && data?.canDraft ? () => void draftCell(key) : undefined}
        onWrite={
          editable
            ? () => {
                setStarted(true);
                setEditing(key);
              }
            : undefined
        }
      />
    );
  };

  const headerAction = () => {
    if (!editable || !family) return null;
    if (file) {
      if (pendingFile.length === 0)
        return (
          <span className="inline-flex items-center gap-1.5 type-meta-strong text-success">
            <Check aria-hidden className="size-4" />
            {t("frameworkIn")}
          </span>
        );
      return (
        <>
          <span className="inline-flex items-center gap-2 rounded-control-sm bg-inlay px-3 py-1.5 type-meta-strong text-foreground">
            <FileSpreadsheet aria-hidden className="size-4 text-[var(--identity-2)]" />
            {file.name}
            <span className="font-medium text-muted-foreground">{t("readOf", { read: file.read, of: file.of })}</span>
          </span>
          <Button
            writes
            size="sm"
            disabled={save.isLoading}
            onClick={() => void write(pendingFile.map(([key, item]) => ({ key: key as CellKey, text: item.text, source: "File" as const })))}
          >
            {t("useAll", { count: pendingFile.length })}
          </Button>
        </>
      );
    }
    if (drafted)
      return pendingDrafts.length ? (
        <>
          <span className="type-meta text-muted-foreground">{t("draftsToLook", { count: pendingDrafts.length })}</span>
          <Button
            writes
            size="sm"
            disabled={save.isLoading}
            onClick={() => void write(pendingDrafts.map(([key, item]) => ({ key: key as CellKey, text: item.text, source: "Drafted" as const })))}
          >
            {t("applyAll", { count: pendingDrafts.length })}
          </Button>
        </>
      ) : emptyCount === 0 ? (
        <span className="inline-flex items-center gap-1.5 type-meta-strong text-success">
          <Check aria-hidden className="size-4" />
          {t("everyLevelSet")}
        </span>
      ) : null;
    return (
      <>
        <Button variant="ghost" size="sm" disabled={read.isLoading} onClick={() => fileInput.current?.click()}>
          {read.isLoading ? <Spinner aria-hidden className="size-4" /> : <Upload aria-hidden className="size-4" />}
          {t("fromFile")}
        </Button>
      </>
    );
  };

  // The family as one matrix (B-696): competencies down, levels across, each cell what that level asks. Read like the
  // competency matrix HR knows; a name renames or removes, a cell is written in place.
  const matrix = (
    <div className="min-w-0 overflow-x-auto">
      <div
        role="table"
        aria-label={t("familyByLevel", { family: family?.label ?? "" })}
        className="grid gap-2"
        style={{ gridTemplateColumns: `minmax(140px, 170px) repeat(${Math.max(levels.length, 1)}, minmax(160px, 1fr))` }}
      >
        <span aria-hidden />
        {levels.map((level) => (
          <div key={level.id} role="columnheader" className="grid content-end gap-1 px-1 pb-1">
            <b className="type-subsection-title text-foreground">{level.label}</b>
            <Faces level={level} />
          </div>
        ))}
        {active.map((competency, index) => (
          <Fragment key={competency.id}>
            <CompetencyName item={competency} tone={toneOf(index).fill} editable={editable} onChanged={() => void refresh()} />
            {levels.map((level) => (
              <div key={level.id} role="cell" className="grid min-w-0">
                {words(competency, level.id, level.label)}
              </div>
            ))}
          </Fragment>
        ))}
        {adding ? (
          <NewCompetencyRow
            tone={toneOf(active.length).fill}
            levels={levels.length}
            onCancel={() => setAdding(false)}
            onSaved={(id) => {
              setAdding(false);
              setCompId(id);
              void refresh();
            }}
          />
        ) : null}
      </div>
      {editable && !adding ? (
        <Button size="sm" className="mt-3 w-fit" onClick={() => setAdding(true)}>
          <Plus aria-hidden className="size-4" />
          {t("add")}
        </Button>
      ) : null}
    </div>
  );

  // The open competency as a ladder: its name, then each level with who holds it and its words at full width.
  const ladder = (ghost = false) => {
    if (!current) return null;
    const tone = toneOf(openIndex);
    return (
      <div className={cn("grid min-w-0 gap-[18px]", ghost && "pointer-events-none opacity-50")} aria-hidden={ghost || undefined}>
        <div className="grid gap-1.5">
          <h3 className="flex items-center gap-3 font-editorial text-[26px] leading-tight font-medium text-foreground">
            <span aria-hidden className={cn("size-3.5 shrink-0 rounded-[5px]", tone.fill)} />
            {current.name}
          </h3>
        </div>
        <ol className="grid gap-2">
          {levels.map((level) => (
            <li key={level.id} className="grid gap-x-[18px] gap-y-1.5 sm:grid-cols-[150px_minmax(0,1fr)]">
              <div className="grid content-start gap-1 sm:pt-3.5">
                <b className="type-subsection-title text-foreground">{level.label}</b>
                <Faces level={level} />
              </div>
              {ghost ? <EmptyCell label="" /> : words(current, level.id, level.label)}
            </li>
          ))}
        </ol>
      </div>
    );
  };

  let body;
  if (!data) body = null;
  else if (families.length === 0)
    body = (
      <section className="flex flex-col gap-3 rounded-surface bg-card p-surface">
        <h2 className="type-section-title text-foreground">{t("byJob")}</h2>
        <p className="type-body-secondary text-muted-foreground">{t("noFamilies")}</p>
        <a href={buildShellUrl("/core/organization/jobs").toString()} className="w-fit type-meta-strong text-primary-ink hover:underline">
          {t("openJobs")}
        </a>
      </section>
    );
  else if (intro)
    body = (
      <section className="flex flex-col gap-5 rounded-surface bg-card p-surface">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="type-section-title text-foreground">{t("byJob")}</h2>
          <span className="ms-auto type-meta text-muted-foreground">{t("fromCore", { families: families.length, levels: levelCount })}</span>
        </div>
        {editable ? names : null}
        {active.length ? (
          <div className="flex flex-wrap gap-2.5">
            {data.canDraft ? (
              <Button writes disabled={draft.isLoading} onClick={() => void runDraft()}>
                {draft.isLoading ? <Spinner aria-hidden className="size-4" /> : <Sparkles aria-hidden className="size-4" />}
                {t("draftFromJobs")}
              </Button>
            ) : null}
            <Button variant="outline" disabled={read.isLoading} onClick={() => fileInput.current?.click()}>
              {read.isLoading ? <Spinner aria-hidden className="size-4" /> : <Upload aria-hidden className="size-4" />}
              {t("ownFramework")}
            </Button>
            <Button variant="outline" onClick={writeFirstEmpty}>
              <Pencil aria-hidden className="size-4" />
              {t("writeThem")}
            </Button>
          </div>
        ) : null}
        {active.length ? ladder(true) : null}
      </section>
    );
  else
    body = (
      <section className="flex flex-col gap-5 rounded-surface bg-card p-[26px]">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="type-section-title text-foreground">{t("familyByLevel", { family: family?.label ?? "" })}</h2>
          <div className="ms-auto flex flex-wrap items-center gap-2">{headerAction()}</div>
        </div>
        {file?.unread.length && pendingFile.length ? (
          <p className="-mt-3 type-meta text-muted-foreground">{t("notRead", { names: file.unread.join(", ") })}</p>
        ) : null}
        <div className="grid gap-5">
          <nav aria-label={t("families")} className="flex flex-wrap gap-1.5">
            {families.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={item.id === family?.id ? "true" : undefined}
                onClick={() => setFamilyId(item.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 type-label transition-colors",
                  item.id === family?.id
                    ? "bg-foreground text-background"
                    : "bg-inlay text-foreground hover:bg-foreground/10"
                )}
              >
                <span>{item.label}</span>
                <span className="tabular-nums opacity-60">{item.people}</span>
              </button>
            ))}
          </nav>
          {active.length === 0 ? (
            <div className="grid gap-3">
              <p className="type-body-secondary text-muted-foreground">{t("empty")}</p>
              {editable ? names : null}
            </div>
          ) : (
            matrix
          )}
        </div>
      </section>
    );

  return (
    <SettingsPage title={title} lastChange={section.lastChange} setUpAt={section.setUpAt} viewOnly={!editable} loading={query.isLoading} {...sectionShape("competencies")}>
      {hiddenFile}
      {body}
    </SettingsPage>
  );
}
