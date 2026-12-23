"use client";

import { tourStepDone } from "@repo/auth";
import { CORE_SPOTS } from "@/features/guide/screen-tours";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "@repo/ds/toast";
import { QuickPicks } from "@repo/ds/choice";
import { Button, DatePicker, DateRangePicker, PersonAvatar, Skeleton, Spinner, Textarea, cn } from "@repo/ds";
import { RecordPanelHeader, StatusBadge } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import type {
  ChangeApprovalType,
  ChangePersonRef,
  ChangeRequestActorRef,
  ManagerOptionDto,
  PeopleProfileDto,
  WorkforceChangeDto,
} from "@repo/api";
import { ArrowRight, Sparkles, Undo2 } from "@repo/ds/icons";
import { useCompanyWorkWeek, usePhotoByKey } from "@repo/api/query";
import { useRefusal } from "@/i18n/words";
import { JobPicker, PlacePicker } from "@/features/catalog/components/catalog-pickers";
import { useCompanyLists, useJobMutations, useJobs } from "@/features/catalog/api/use-catalog";
import { useOrganizationHierarchy } from "@/features/organization/api/use-organization";
import { usePeopleProfile } from "../api/use-people";
import { ManagerPicker, OrganizationPicker, flattenOrg } from "../components/workforce-pickers";
import { Monogram, PersonFace } from "../components/workforce-ui";
import {
  useApprovalSettings,
  useCancelChange,
  useChangeDraft,
  useChangeMutations,
  useChangeRights,
  useProposeChange,
  useEndEmploymentPreview,
  useManagerOptions,
} from "./use-changes";

export type ChangeKind = "job" | "end" | "start" | "leave";

/** What the chart previews while the panel is open: where the person (and their team) will sit. */
export interface ChangeDraft {
  managerKey: string | null;
  teamManagerKey: string | null;
  /** The day it would take effect. */
  date: string;
}

const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const todayIso = () => iso(new Date());
const firstOfNextMonth = () => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 1)); };
const lastOfMonth = () => { const d = new Date(); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
const addDay = (value: string) => { const [y, m, d] = value.split("-").map(Number); return iso(new Date(y!, m! - 1, d! + 1)); };
const firstName = (name: string) => name.split(" ")[0] ?? name;

/**
 * One panel for every change to a person, opened where they are: a sheet on the profile and People, the person
 * panel's slot on the chart. It shows the result before saving, and saving names its date.
 */
export function ChangePanel({
  employeeKey, kind, editing, initialManagerKey, onClose, onDraft, onSaved, onOpenChange,
}: {
  employeeKey: string;
  kind: ChangeKind;
  /** A scheduled change to replace; its values fill the panel. */
  editing?: WorkforceChangeDto | null;
  /** The manager a chart drop chose. */
  initialManagerKey?: string | null;
  onClose: () => void;
  onDraft?: (draft: ChangeDraft) => void;
  /** A job change was saved, or `asked` for when it waits for approval; the chart keeps a saved one's preview until it reads it back. */
  onSaved?: (asked: boolean) => void;
  /** Opens a change the person already has (a picked date clashes with it). */
  onOpenChange?: (change: WorkforceChangeDto) => void;
}) {
  const profile = usePeopleProfile(employeeKey);
  const t = useTranslations("changes");
  const rights = useChangeRights();
  const person = profile.data;
  const title = kind === "end" ? t("kind.end") : kind === "start" ? t("kind.start") : kind === "leave" ? t("kind.leave")
    : rights.people ? t("kind.change") : rights.propose ? t("kind.propose") : t("kind.manager");

  return (
    <div className="flex h-full min-h-0 flex-col">
      <RecordPanelHeader
        mark={person ? <Monogram name={person.identity.displayName} photoUrl={person.identity.photoUrl} size="lg" /> : <Skeleton className="size-11 rounded-full" />}
        // One line, as drawn (B-640 A): "Propose a change for Yasmine".
        title={person ? t("lean.titleFor", { action: title, name: person.identity.displayName.split(" ")[0] ?? person.identity.displayName }) : <Skeleton className="h-5 w-48" />}
        meta={person && kind === "start" ? t("start.former", { title: person.work?.jobTitle ?? "" }) : null}
        onClose={onClose}
        closeLabel={t("close")}
      />
      {!person ? (
        <div className="grid gap-3 p-[22px]"><Skeleton className="h-12" /><Skeleton className="h-24" /><Skeleton className="h-10" /></div>
      ) : kind === "end" ? (
        <EndForm person={person} editing={editing ?? null} onClose={onClose} />
      ) : kind === "start" ? (
        <StartForm person={person} editing={editing ?? null} onClose={onClose} />
      ) : kind === "leave" ? (
        <LeaveForm person={person} editing={editing ?? null} onClose={onClose} />
      ) : (
        <JobForm person={person} editing={editing ?? null} initialManagerKey={initialManagerKey ?? null} onClose={onClose} onDraft={onDraft} onSaved={onSaved}
          onOpenChange={onOpenChange} reportingOnly={!rights.people && !rights.propose} />
      )}
    </div>
  );
}

// --- Job change -----------------------------------------------------------------------------------

type Fact = "unit" | "title" | "location" | "employmentType" | "reason" | "manager" | "date";
type Picked = { id: string; name: string };
/** A part of the change the sentence can fill. */
type Part = "job" | "unit" | "place" | "employmentType" | "reason" | "date" | "manager";

/** How long typing pauses before Fusion drafts the sentence. */
const DRAFT_PAUSE_MS = 900;

/**
 * A change of job, described in a sentence and drafted from the company's own jobs and reasons (D-15): the draft is
 * the request, each part editable. HR's changes apply on their date; a manager's waits for approval when the company
 * asks for it on that type of change.
 */
function JobForm({
  person, editing, initialManagerKey, onClose, onDraft, onSaved, onOpenChange, reportingOnly,
}: {
  person: PeopleProfileDto;
  editing: WorkforceChangeDto | null;
  initialManagerKey: string | null;
  onClose: () => void;
  onDraft?: (draft: ChangeDraft) => void;
  onSaved?: (asked: boolean) => void;
  onOpenChange?: (change: WorkforceChangeDto) => void;
  reportingOnly: boolean;
}) {
  const t = useTranslations("changes");
  const format = useFormat();
  const refusal = useRefusal();
  const rights = useChangeRights();
  const key = person.identity.employeeKey;
  const employeeId = person.identity.employeeId;
  const { changeJob, editChange } = useChangeMutations(key);
  const propose = useProposeChange(key);
  const draft = useChangeDraft(key);
  const cancel = useCancelChange();
  const d = editing?.details;
  // HR and proposers describe the change, new or edited (D-145); a new one goes through the one door that decides
  // whether it waits, an edit and a reporting admin's change keep theirs.
  const describes = rights.people || rights.propose;
  const proposes = !editing && describes;

  const [date, setDate] = useState(editing?.effectiveDate ?? todayIso());
  const [chosen, setChosen] = useState<ChangePersonRef | null>(d?.managerChanged ? d.managerTo : null);
  const [noManager, setNoManager] = useState(Boolean(d?.managerChanged && !d.managerTo));
  const [teamStays, setTeamStays] = useState(d?.teamOutcome === "Stays");
  const [teamManager, setTeamManager] = useState<ChangePersonRef | null>(d?.teamOutcome === "Stays" ? d.teamManager : null);
  const [unit, setUnit] = useState<{ id: string; name: string } | null>(d?.unitChanged && d.unitToId ? { id: d.unitToId, name: d.unitTo ?? "" } : null);
  // An edit starts from the change's picks; undefined is "unchanged", a null place is "no place".
  const [job, setJob] = useState<(Picked & { level?: string | null }) | null>(d?.titleChanged && d.jobToId ? { id: d.jobToId, name: d.titleTo ?? "" } : null);
  const [place, setPlace] = useState<Picked | null | undefined>(
    d?.locationChanged ? (d.placeToId ? { id: d.placeToId, name: d.locationTo ?? "" } : null) : undefined);
  const [employmentType, setEmploymentType] = useState<Picked | null>(
    d?.employmentTypeChanged && d.employmentTypeId ? { id: d.employmentTypeId, name: d.employmentType ?? "" } : null);
  const [reasonId, setReasonId] = useState<string | null>(d?.reasonId ?? null);
  const [note, setNote] = useState(editing?.note ?? "");
  const [said, setSaid] = useState("");
  const [read, setRead] = useState<"nothing" | "leaving" | null>(null);
  // A job the sentence names that the company doesn't have yet; adding it fills the job.
  const [missingJob, setMissingJob] = useState<string | null>(null);
  const jobMutations = useJobMutations();
  // Parts the person set themselves are never redrafted; the ones AI filled carry a sparkle.
  const byHand = useRef(new Set<Part>());
  const [byAi, setByAi] = useState<ReadonlySet<Part>>(new Set());
  const lastRead = useRef("");
  const readSeq = useRef(0);
  const [open, setOpen] = useState<Fact | null>(null);
  const [error, setError] = useState<string | null>(null);

  const approvals = useApprovalSettings(describes);
  const lists = useCompanyLists(!reportingOnly);
  const jobs = useJobs(describes);
  const addMissingJob = async () => {
    if (!missingJob) return;
    setError(null);
    try {
      const created = await jobMutations.create.mutateAsync({ title: missingJob });
      setJob({ id: created.id, name: created.title, level: created.level?.label ?? null });
      setMissingJob(null);
    } catch (caught) {
      setError(refusal(caught, t("facts.addJobFailed")));
    }
  };
  const reasons = (lists.data?.find((list) => list.id === "change-reasons")?.values ?? []).filter((value) => !value.isRetired || value.id === reasonId);
  const employmentTypes = (lists.data?.find((list) => list.id === "employment-types")?.values ?? [])
    .filter((value) => !value.isRetired || value.id === employmentType?.id || value.id === person.employment.employmentTypeId);

  // A chart drop names the new manager by key; look them up once.
  const dropped = useManagerOptions(date, initialManagerKey ?? "", employeeId);
  useEffect(() => {
    if (!initialManagerKey || chosen) return;
    const match = dropped.data?.find((option) => option.employeeKey === initialManagerKey);
    if (match) setChosen(toRef(match));
  }, [initialManagerKey, dropped.data, chosen]);

  const current = person.primaryManager;
  const work = person.work;
  const managerChanged = noManager ? Boolean(current) : Boolean(chosen && chosen.employeeKey !== current?.employeeKey);
  const unitChanged = Boolean(unit && unit.id !== work?.orgUnitId);
  const titleChanged = job !== null && job.id !== work?.jobId;
  const locationChanged = place !== undefined && (place?.id ?? null) !== (work?.placeId ?? null);
  const employmentTypeChanged = employmentType !== null && employmentType.id !== person.employment.employmentTypeId;
  const anything = managerChanged || unitChanged || titleChanged || locationChanged || employmentTypeChanged;
  const teamShown = person.directReportCount > 0 && (managerChanged || unitChanged);
  const isToday = date === todayIso();

  const levelOf = (jobId: string | null | undefined) => jobs.data?.find((item) => item.id === jobId)?.level?.label ?? null;
  const levelFrom = levelOf(work?.jobId);
  const levelTo = titleChanged ? (job?.level ?? levelOf(job?.id)) : null;

  // The parts of this change the company wants approved; HR's own never wait.
  const touched: ChangeApprovalType[] = [
    ...(unitChanged || titleChanged || employmentTypeChanged ? (["job"] as const) : []),
    ...(managerChanged || (teamShown && teamStays) ? (["manager"] as const) : []),
    ...(locationChanged ? (["place"] as const) : []),
  ];
  const required = new Set(approvals.data?.types.filter((type) => type.required).map((type) => type.type) ?? []);
  const waiting = touched.filter((type) => required.has(type));
  const waits = proposes && !rights.people && waiting.length > 0;
  const approvers = (approvals.data?.approvers ?? []).filter((approver) => approver.employeeId !== rights.employeeId);

  useEffect(() => {
    onDraft?.({
      managerKey: managerChanged ? (noManager ? null : chosen?.employeeKey ?? null) : current?.employeeKey ?? null,
      teamManagerKey: teamShown && teamStays ? (teamManager?.employeeKey ?? current?.employeeKey ?? null) : null,
      date,
    });
  }, [onDraft, managerChanged, noManager, chosen, current, teamShown, teamStays, teamManager, date]);

  // A new change has to come after the last one already planned for the person (the server says the same on save).
  const latest = person.comingUp
    .filter((item) => item.kind !== "Leave" && item.id !== editing?.id && item.status === "Scheduled")
    .map((item) => item.effectiveDate)
    .sort()
    .at(-1);
  const clash = latest && date <= latest ? person.comingUp.find((item) => item.effectiveDate === latest && item.kind !== "Leave") ?? null : null;

  const setByHand = (part: Part) => {
    byHand.current.add(part);
    if (part === "job") setMissingJob(null);
    setByAi((parts) => { const next = new Set(parts); next.delete(part); return next; });
  };

  // Drafts the sentence into every part the person hasn't set by hand; an answer to an older sentence is dropped.
  const readIt = async (text: string) => {
    const sentence = text.trim();
    if (!sentence || sentence === lastRead.current) return;
    lastRead.current = sentence;
    const seq = ++readSeq.current;
    setError(null);
    try {
      const result = await draft.mutateAsync(sentence);
      if (seq !== readSeq.current) return;
      if (result.kind === "end") { setRead("leaving"); return; }
      if (!result.understood) { setRead("nothing"); return; }
      setRead(null);
      const hand = byHand.current;
      const ai = new Set<Part>();
      const fill = (part: Part, found: boolean, apply: () => void) => {
        if (hand.has(part)) return;
        apply();
        if (found && result.usedAi) ai.add(part);
      };
      const newJob = Boolean(result.jobId && result.jobId !== work?.jobId);
      const newUnit = Boolean(result.orgUnitId && result.orgUnitId !== work?.orgUnitId);
      const newPlace = Boolean(result.placeId && result.placeId !== work?.placeId);
      fill("date", Boolean(result.date), () => setDate(result.date ?? todayIso()));
      fill("job", newJob, () => {
        setJob(newJob ? { id: result.jobId!, name: result.jobTitle ?? "", level: result.jobLevel } : null);
        setMissingJob(newJob ? null : result.missingJob);
      });
      fill("unit", newUnit, () => setUnit(newUnit ? { id: result.orgUnitId!, name: result.orgUnitName ?? "" } : null));
      fill("place", newPlace, () => setPlace(newPlace ? { id: result.placeId!, name: result.placeName ?? "" } : undefined));
      fill("reason", Boolean(result.reasonId), () => setReasonId(result.reasonId ?? null));
      // "Joins Thomas's team": the sentence names who they'll report to.
      const newManager = Boolean(result.managerEmployeeId && result.managerEmployeeKey && result.managerEmployeeKey !== current?.employeeKey);
      fill("manager", newManager, () => {
        if (!newManager) return;
        setChosen({ employeeId: result.managerEmployeeId!, employeeKey: result.managerEmployeeKey!, displayName: result.managerName ?? "" });
        setNoManager(false);
      });
      setByAi(ai);
    } catch (caught) {
      if (seq === readSeq.current) setError(refusal(caught, t("describe.failed")));
    }
  };
  const readLatest = useRef(readIt);
  readLatest.current = readIt;

  // Fusion drafts once typing pauses; Enter drafts at once.
  useEffect(() => {
    if (!describes || said.trim().length < 6) return;
    const timer = window.setTimeout(() => void readLatest.current(said), DRAFT_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [describes, said]);

  const save = async () => {
    setError(null);
    const request = {
      effectiveDate: date,
      managerEmployeeId: managerChanged && !noManager ? chosen?.employeeId ?? null : null,
      removeManager: managerChanged && noManager,
      team: teamShown ? { stays: teamStays, managerEmployeeId: teamStays ? teamManager?.employeeId ?? null : null } : null,
      orgUnitId: unitChanged ? unit!.id : null,
      jobId: titleChanged ? job!.id : null,
      placeId: locationChanged ? place?.id ?? null : null,
      removePlace: locationChanged && place === null,
      employmentTypeId: employmentTypeChanged ? employmentType!.id : null,
      reasonId,
      note: note.trim() || null,
    };
    try {
      let done: string | null = null;
      let asked = false;
      if (proposes) {
        const result = await propose.mutateAsync({ job: request, description: said.trim() || null });
        if (result.request) {
          asked = true;
          done = t("request.sent", { name: firstName(person.identity.displayName) });
          toast.success(done);
        } else if (result.change) done = announce(result.change);
      } else {
        done = announce(editing
          ? await editChange.mutateAsync({ id: editing.id, request: { job: request } })
          : await changeJob.mutateAsync(request));
      }
      // Ask Fusion's how-to waits on this (B-521).
      tourStepDone(CORE_SPOTS.personChange, { item: done ?? undefined });
      onSaved?.(asked);
      onClose();
    } catch (caught) {
      setError(refusal(caught, t("failed")));
    }
  };

  const announce = (saved: WorkforceChangeDto): string => {
    if (!isToday) {
      const scheduled = t("saved.scheduled", { date: format.date(date) });
      toast.success(scheduled);
      return scheduled;
    }
    const message = saved.details.managerChanged && saved.details.managerTo
      ? t("saved.job", { name: person.identity.displayName, manager: saved.details.managerTo.displayName })
      : t("saved.jobOnly", { name: person.identity.displayName });
    toast.success(message, { action: { label: t("saved.undo"), onClick: () => void cancel.mutateAsync(saved.id).then(() => toast.success(t("saved.undone"))) } });
    return message;
  };

  const busy = changeJob.isLoading || editChange.isLoading || propose.isLoading;
  const blocked = clash ? t("clash.pickAfter", { date: format.date(clash.effectiveDate) })
    : missingJob && !anything ? t.rich("blocked.missingJob", { title: missingJob, b })
    : !anything ? t("blocked.nothing")
    : noManager === false && managerChanged && !chosen ? t("blocked.manager")
    : null;
  const managerValue: ChangePersonRef | null = chosen ?? (current ? { employeeId: current.employeeId ?? "", employeeKey: current.employeeKey, displayName: current.displayName } : null);

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pb-4 pt-1.5">
        {describes ? (
          <section className="grid gap-2.5 py-3.5">
            {/* B-641 B: a serif title with Fusion's badge beside it; the badge says when Fusion reads. */}
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="change-say" className="font-editorial text-[17px] leading-snug text-foreground">{t("lean.what")}</label>
              <span role="status" aria-live="polite"
                className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 type-meta font-medium",
                  read ? "bg-warning-subtle text-warning" : "bg-[color-mix(in_oklab,var(--identity-4)_14%,var(--card))] text-(--identity-4)")}>
                {draft.isLoading ? <><Spinner className="size-3" />{t("lean.readingShort")}</>
                  : read ? t(`describe.read.${read}`)
                  : <><Sparkles className="size-3" aria-hidden />{t("lean.badge")}</>}
              </span>
            </div>
            <div className={cn("rounded-inset border bg-field p-3.5 transition-[border-color,box-shadow] focus-within:ring-2 focus-within:ring-ring dark:bg-inlay",
              draft.isLoading ? "border-(--identity-4) shadow-[0_0_0_3px_color-mix(in_oklab,var(--identity-4)_15%,transparent)]" : "border-input")}>
              <Textarea
                id="change-say"
                value={said}
                onChange={(event) => { setSaid(event.target.value); setRead(null); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void readIt(said); }
                }}
                placeholder={t("lean.placeholder", { name: firstName(person.identity.displayName) })}
                rows={2}
                maxLength={400}
                className="min-h-[44px] resize-none border-0 bg-transparent p-0 shadow-none focus-visible:ring-0 dark:bg-transparent"
              />
            </div>
          </section>
        ) : null}

        {reportingOnly ? null : (
          <Block title={anything ? t("lean.changes") : describes ? t("describe.theChange") : t("facts.title")}>
            <div className="grid [&:has([data-open])>[data-row]:not([data-open])]:opacity-45">
              {draft.isLoading && !anything ? (
                <div aria-hidden className="grid gap-2.5 py-1">
                  {[0, 1, 2].map((row) => (
                    <div key={row} className="grid grid-cols-[92px_minmax(0,1fr)] items-center gap-2.5">
                      <Skeleton className="h-3 w-16" />
                      <Skeleton className="h-4 animate-pulse bg-[color-mix(in_oklab,var(--identity-4)_18%,var(--card))]" style={{ width: `${70 - row * 15}%` }} />
                    </div>
                  ))}
                </div>
              ) : null}
              {/* The move first (B-640 A): who they leave, who they join, from when. */}
              {managerChanged && chosen && current && !noManager ? (
                <MovePicture from={current} fromUnit={work?.organizationName ?? null} to={chosen} toUnit={unitChanged ? unit!.name : null}
                  who={person.identity} date={date} drafted={byAi.has("manager")} />
              ) : null}

              {managerChanged || open === "manager" ? (
                <FactRow label={t("reportsTo")} question={t("lean.ask.manager", { name: firstName(person.identity.displayName) })} current={current?.displayName ?? t("facts.none")}
                  next={managerChanged ? (noManager ? t("noManager") : chosen?.displayName ?? null) : null}
                  drafted={byAi.has("manager")}
                  open={open === "manager"} onOpen={() => setOpen("manager")}
                  onUndo={() => { setByHand("manager"); setChosen(null); setNoManager(false); setOpen(null); }} onDone={() => setOpen(null)}>
                  <div className="grid gap-1.5">
                    <PersonPicker date={date} forEmployee={employeeId} value={managerValue} onChange={(next) => { setChosen(next); setNoManager(false); setByHand("manager"); setOpen(null); }} />
                    {current ? (
                      <button type="button" className="justify-self-start type-meta text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                        onClick={() => { setByHand("manager"); setNoManager(true); setChosen(null); setOpen(null); }}>
                        {t("noManager")}
                      </button>
                    ) : null}
                  </div>
                </FactRow>
              ) : null}
              {titleChanged || open === "title" ? (
              <FactRow label={describes ? t("facts.title") : t("facts.jobTitle")} question={t("lean.ask.job", { name: firstName(person.identity.displayName) })} current={work?.jobTitle ?? t("facts.none")} next={titleChanged ? job!.name : null}
                drafted={byAi.has("job")}
                open={open === "title"} onOpen={() => setOpen("title")} onUndo={() => { setByHand("job"); setJob(null); setOpen(null); }} onDone={() => setOpen(null)}>
                <JobPicker value={job?.id ?? work?.jobId ?? null} onChange={(next) => { setByHand("job"); setJob({ id: next.id, name: next.title, level: next.level?.label ?? null }); setOpen(null); }} />
              </FactRow>
              ) : null}
              {missingJob && !titleChanged ? (
                <div className="grid min-h-[34px] grid-cols-[84px_minmax(0,1fr)] items-center gap-2.5 py-1 animate-in fade-in-0 duration-300">
                  <span aria-hidden />
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-inlay py-1.5 pe-1.5 ps-3">
                    <span className="min-w-0 type-meta">{t.rich("facts.missingJob", { title: missingJob, b })}</span>
                    {rights.jobs ? (
                      <Button pending={jobMutations.create.isLoading} writes type="button" size="sm" variant="outline" disabled={jobMutations.create.isLoading} onClick={() => void addMissingJob()}>
                        {t("facts.addJob")}
                      </Button>
                    ) : <span className="type-meta text-muted-foreground">{t("facts.askForJob")}</span>}
                  </div>
                </div>
              ) : null}
              {titleChanged && levelTo && levelFrom !== levelTo ? (
                <FactRow fixed label={t("facts.level")} current={levelFrom ?? t("facts.none")} next={levelTo} drafted={byAi.has("job")} open={false} onOpen={() => undefined} onUndo={() => undefined}>
                  {null}
                </FactRow>
              ) : null}
              {unitChanged || open === "unit" ? (
              <FactRow label={t("facts.unit")} question={t("lean.ask.unit")} current={work?.organizationName ?? t("facts.none")} next={unitChanged ? unit!.name : null}
                drafted={byAi.has("unit")}
                open={open === "unit"} onOpen={() => setOpen("unit")} onUndo={() => { setByHand("unit"); setUnit(null); setOpen(null); }} onDone={() => setOpen(null)}>
                <UnitEditor date={date} value={unit?.id ?? work?.orgUnitId ?? ""} onChange={(next) => { setByHand("unit"); setUnit(next); setOpen(null); }} />
              </FactRow>
              ) : null}
              {locationChanged || open === "location" ? (
              <FactRow label={t("facts.location")} question={t("lean.ask.place", { name: firstName(person.identity.displayName) })} current={work?.location ?? t("facts.none")} next={locationChanged ? (place?.name ?? t("facts.none")) : null}
                drafted={byAi.has("place")}
                open={open === "location"} onOpen={() => setOpen("location")} onUndo={() => { setByHand("place"); setPlace(undefined); setOpen(null); }} onDone={() => setOpen(null)}>
                <PlacePicker value={place === undefined ? work?.placeId ?? null : place?.id ?? null}
                  onChange={(next) => { setByHand("place"); setPlace(next ? { id: next.id, name: next.name } : null); setOpen(null); }} />
              </FactRow>
              ) : null}
              {employmentTypeChanged || open === "employmentType" ? (
              <FactRow label={t("facts.employmentType")} question={t("lean.ask.type")} current={person.employment.employmentType ?? t("facts.none")} next={employmentTypeChanged ? employmentType!.name : null}
                drafted={byAi.has("employmentType")}
                open={open === "employmentType"} onOpen={() => setOpen("employmentType")}
                onUndo={() => { setByHand("employmentType"); setEmploymentType(null); setOpen(null); }} onDone={() => setOpen(null)}>
                <QuickPicks
                  label={t("facts.employmentType")}
                  value={employmentType?.id ?? person.employment.employmentTypeId ?? ""}
                  onPick={(value) => {
                    setByHand("employmentType");
                    const picked = employmentTypes.find((item) => item.id === value);
                    setEmploymentType(picked ? { id: picked.id, name: picked.label } : null);
                    setOpen(null);
                  }}
                  options={employmentTypes.map((value) => ({ value: value.id, label: value.label }))}
                />
              </FactRow>
              ) : null}
              {describes && reasons.length > 0 && (reasonId || open === "reason") ? (
                <FactRow label={t("facts.reason")} question={t("lean.ask.reason")} current={reasons.find((value) => value.id === reasonId)?.label ?? t("facts.none")} next={null}
                  drafted={byAi.has("reason")}
                  open={open === "reason"} onOpen={() => setOpen("reason")} onUndo={() => undefined} onDone={() => setOpen(null)}>
                  <QuickPicks
                    label={t("facts.reason")}
                    value={reasonId ?? ""}
                    onPick={(value) => { setByHand("reason"); setReasonId(value === reasonId ? null : value); setOpen(null); }}
                    options={reasons.map((value) => ({ value: value.id, label: value.label }))}
                  />
                </FactRow>
              ) : null}
              {describes && (anything || open === "date") ? (
                <FactRow label={t("when.from")} question={t("lean.ask.date")} current="" next={format.date(date, { weekday: true, year: "always" })} keepNext
                  drafted={byAi.has("date")}
                  open={open === "date"} onOpen={() => setOpen("date")} onUndo={() => setOpen(null)} onDone={() => setOpen(null)}>
                  <DateChoice label={t("when.from")} value={date} onChange={(next) => { setByHand("date"); setDate(next); }} options={[todayIso(), firstOfNextMonth()]} />
                </FactRow>
              ) : null}
              {describes && clash ? <Clash person={person} change={clash} onOpen={onOpenChange} /> : null}
              {(() => {
                // What stays as it is, one chip each; a chip opens that part to change it (B-640).
                const same: { fact: Fact; label: string }[] = [
                  ...(!managerChanged && open !== "manager" ? [{ fact: "manager" as const, label: current ? t("lean.reportsTo", { name: current.displayName }) : t("reportsTo") }] : []),
                  ...(!titleChanged && open !== "title" ? [{ fact: "title" as const, label: work?.jobTitle ?? t("facts.jobTitle") }] : []),
                  ...(!unitChanged && open !== "unit" ? [{ fact: "unit" as const, label: work?.organizationName ?? t("facts.unit") }] : []),
                  ...(!locationChanged && open !== "location" ? [{ fact: "location" as const, label: work?.location ?? t("facts.location") }] : []),
                  ...(!employmentTypeChanged && open !== "employmentType" ? [{ fact: "employmentType" as const, label: person.employment.employmentType ?? t("facts.employmentType") }] : []),
                  ...(describes && reasons.length > 0 && !reasonId && open !== "reason" ? [{ fact: "reason" as const, label: t("facts.reason") }] : []),
                ];
                const chips = (
                  <div className={cn("flex flex-wrap gap-1.5", !anything && !open && "justify-center")}>
                    {same.map((item) => (
                      <button key={item.fact} type="button" onClick={() => setOpen(item.fact)}
                        className="max-w-full truncate rounded-full bg-inlay px-3 py-1 [[data-empty]_&]:bg-card type-meta text-foreground outline-none transition-colors hover:bg-primary-tint hover:text-primary-ink focus-visible:ring-2 focus-visible:ring-ring">
                        {item.label}
                      </button>
                    ))}
                  </div>
                );
                // Nothing yet: one dashed box saying so, the parts inside it to start from (B-640 A).
                if (!anything && !open && draft.isLoading) return null;
                if (!anything && !open) return (
                  <div data-empty className="grid justify-items-center gap-1 rounded-inset border-[1.5px] border-dashed border-muted-foreground/40 bg-field px-4 py-5 text-center dark:bg-inlay">
                    <span className="font-editorial text-[17px] text-foreground">{t("lean.nothing")}</span>
                    <span className="type-meta text-muted-foreground">{describes ? t("lean.nothingSay") : t("lean.nothingHand")}</span>
                    <div className="mt-2.5">{chips}</div>
                  </div>
                );
                return same.length ? (
                  <div className="mt-3 grid gap-1.5">
                    <span className="font-editorial text-[15px] text-muted-foreground">{t("lean.stays")}</span>
                    {chips}
                  </div>
                ) : null;
              })()}
            </div>
          </Block>
        )}

        {reportingOnly ? (
        <Block
          title={t("reportsTo")}
          aside={current && !noManager ? (
            <button type="button" className="type-meta text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => { setNoManager(true); setChosen(null); }}>
              {t("noManager")}
            </button>
          ) : undefined}
        >
          {noManager ? (
            <div className="flex min-h-[46px] items-center justify-between gap-3 rounded-control border px-3">
              <span className="type-label">{t("noManager")}</span>
              <Button type="button" size="icon-sm" variant="ghost" aria-label={t("facts.undo")} title={t("facts.undo")} onClick={() => setNoManager(false)}><Undo2 className="size-4" /></Button>
            </div>
          ) : (
            <div className="grid gap-1.5">
              <PersonPicker date={date} forEmployee={employeeId} value={managerValue} onChange={(next) => { setChosen(next); setNoManager(false); setByHand("manager"); }} />
              <p className="flex items-center gap-2 type-meta text-muted-foreground">
                {managerChanged && current ? (
                  <>
                    <span>{t("managerWas", { name: current.displayName })}</span>
                    <button type="button" className="font-semibold text-foreground underline-offset-4 hover:underline" onClick={() => setChosen(null)}>{t("facts.undo")}</button>
                  </>
                ) : current ? t("managerToday") : null}
              </p>
            </div>
          )}
        </Block>
        ) : null}

        {teamShown ? (
          <Block title={t("team.title", { name: firstName(person.identity.displayName) })} aside={t("team.count", { count: person.directReportCount })}>
            <div className="grid gap-2">
              <Option on={!teamStays} onSelect={() => setTeamStays(false)} label={t("team.along", { name: firstName(person.identity.displayName) })}>
                {!teamStays ? (
                  <div className="mt-1.5 flex items-center gap-2.5">
                    <Stack names={person.directReports.map((report) => report.displayName)} />
                    <span className="type-meta text-muted-foreground">
                      {person.directReportCount > 3
                        ? t("team.names", { names: person.directReports.slice(0, 3).map((r) => firstName(r.displayName)).join(", "), count: person.directReportCount - 3 })
                        : person.directReports.map((r) => firstName(r.displayName)).join(", ")}
                    </span>
                  </div>
                ) : null}
              </Option>
              <Option on={teamStays} onSelect={() => setTeamStays(true)} label={work ? t("team.stays", { unit: work.organizationName }) : t("team.staysNoUnit")}>
                {teamStays ? (
                  <div className="mt-1 grid gap-1">
                    <span className="type-meta text-muted-foreground">{t("team.reportsTo")}</span>
                    <PersonPicker
                      date={date}
                      value={teamManager ?? (current ? { employeeId: "", employeeKey: current.employeeKey, displayName: current.displayName } : null)}
                      onChange={setTeamManager}
                      excludeKey={person.identity.employeeKey}
                    />
                  </div>
                ) : null}
              </Option>
            </div>
          </Block>
        ) : null}

        {describes && !reportingOnly ? null : (
          <>
            <WhenBlock label={t("when.from")} value={date} onChange={setDate} options={[todayIso(), firstOfNextMonth()]} />
            {clash ? <Clash person={person} change={clash} onOpen={onOpenChange} /> : null}
          </>
        )}

        {describes ? (
          <Block>
            <label htmlFor="change-note" className="font-editorial text-[17px] leading-snug">
              {waits && approvers[0] ? t("request.noteFor", { name: firstName(approvers[0].displayName) }) : t("request.note")}{" "}
              <span className="font-normal text-muted-foreground">{t("request.optional")}</span>
            </label>
            <Textarea id="change-note" value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={1000} className="resize-none dark:bg-inlay" />
          </Block>
        ) : null}

        {error ? <p role="alert" className="pt-2 type-body text-destructive">{error}</p> : null}
      </div>
      <ApplyFooter
        blocked={blocked}
        date={date}
        waits={waits ? approvers : null}
        nobody={proposes && !rights.people && !waits}
        team={teamShown && teamStays ? person.directReportCount : 0}
      >
        <Button writes type="button" pending={busy} disabled={blocked !== null} onClick={() => void save()}>
          {waits ? t("request.send") : isToday ? t("action.save") : t("action.schedule", { date: format.date(date) })}
        </Button>
      </ApplyFooter>
    </>
  );
}

/** A picked date that isn't after the person's last planned change: said at once, with the way to that change. */
function Clash({ person, change, onOpen }: { person: PeopleProfileDto; change: WorkforceChangeDto; onOpen?: (change: WorkforceChangeDto) => void }) {
  const t = useTranslations("changes.clash");
  const format = useFormat();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-control bg-warning-subtle px-3 py-2 type-meta text-foreground">
      <span>{t("taken", { name: firstName(person.identity.displayName), date: format.date(change.effectiveDate) })}</span>
      {onOpen ? (
        <button type="button" className="font-semibold text-primary-ink underline-offset-4 hover:underline" onClick={() => onOpen(change)}>
          {t("open")}
        </button>
      ) : null}
    </div>
  );
}


// --- End of employment ----------------------------------------------------------------------------

function EndForm({ person, editing, onClose }: { person: PeopleProfileDto; editing: WorkforceChangeDto | null; onClose: () => void }) {
  const t = useTranslations("changes");
  const format = useFormat();
  const refusal = useRefusal();
  const key = person.identity.employeeKey;
  const { endEmployment, editChange } = useChangeMutations(key);
  const [lastDay, setLastDay] = useState(editing?.details.lastDay ?? lastOfMonth());
  const [bulk, setBulk] = useState<ChangePersonRef | null | undefined>(undefined);
  const [overrides, setOverrides] = useState<Record<string, ChangePersonRef | "none">>(() =>
    Object.fromEntries((editing?.details.reassigned ?? []).map((item) => [item.person.employeeId, item.manager ?? "none"])));
  const [changing, setChanging] = useState<string | null>(null);
  const [note, setNote] = useState(editing?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const preview = useEndEmploymentPreview(key, lastDay);
  const reports = preview.data?.reports ?? [];
  const toMove = reports.filter((report) => report.outcome === "Reassign");
  const target = bulk === undefined ? preview.data?.defaultManager ?? null : bulk;
  const targetOf = (id: string) => overrides[id] ?? target;
  const missing = toMove.some((report) => !targetOf(report.person.employeeId));
  const boundary = addDay(lastDay);
  const isDefault = Boolean(target && preview.data?.defaultManager && target.employeeKey === preview.data.defaultManager.employeeKey);
  const dropOverride = (id: string) => setOverrides(({ [id]: _dropped, ...rest }) => rest);

  const save = async () => {
    setError(null);
    const request = {
      lastDay,
      note: note.trim() || null,
      reports: toMove.map((report) => {
        const to = targetOf(report.person.employeeId);
        return { employeeId: report.person.employeeId, managerEmployeeId: to && to !== "none" ? to.employeeId : null };
      }),
    };
    try {
      if (editing) await editChange.mutateAsync({ id: editing.id, request: { end: request } });
      else await endEmployment.mutateAsync(request);
      toast.success(t("saved.ended", { name: person.identity.displayName, date: format.date(lastDay) }));
      onClose();
    } catch (caught) {
      setError(refusal(caught, t("failed")));
    }
  };

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pb-4 pt-1.5">
        <WhenBlock label={t("when.lastDay")} value={lastDay} onChange={setLastDay} options={[todayIso(), lastOfMonth()]} />

        {preview.isLoading ? <div className="py-3"><Skeleton className="h-24" /></div> : reports.length ? (
          // One choice sends them all to one manager; any one can then go elsewhere (D-145).
          <Block title={toMove.length ? t("end.goTo", { count: toMove.length }) : t("end.reportsGoTo")}>
            {toMove.length ? (
              <div className="grid gap-1">
                <PersonPicker date={boundary} value={target} onChange={setBulk} excludeKey={key} />
                {isDefault ? <span className="type-meta text-muted-foreground">{t("end.theirManager", { name: firstName(person.identity.displayName) })}</span> : null}
              </div>
            ) : null}
            <div>
              {reports.map((report) => {
                const id = report.person.employeeId;
                const own = overrides[id];
                const to = targetOf(id);
                return (
                  <div key={id} className="grid gap-1.5 border-b py-2 last:border-b-0">
                    <div className="flex min-h-9 items-center gap-2.5">
                      <Monogram name={report.person.displayName} size="sm" />
                      <span className="min-w-0 truncate type-label font-semibold">{report.person.displayName}</span>
                      {report.outcome === "Reassign" ? (
                        <>
                          {own ? (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-tint px-2 py-0.5 text-[12px] font-medium text-primary-ink">
                              <ArrowRight className="size-3 rtl:rotate-180" aria-hidden />
                              {own === "none" ? t("noManager") : own.displayName}
                            </span>
                          ) : (
                            <span className="inline-flex min-w-0 items-center gap-1 truncate type-meta text-muted-foreground">
                              <ArrowRight className="size-3 shrink-0 rtl:rotate-180" aria-hidden />
                              {to && to !== "none" ? firstName(to.displayName) : t("end.nobodyYet")}
                            </span>
                          )}
                          <button
                            type="button"
                            className="ms-auto shrink-0 type-meta font-semibold text-primary-ink underline-offset-4 hover:underline"
                            onClick={() => (own ? dropOverride(id) : setChanging(changing === id ? null : id))}
                          >
                            {own ? t("facts.undo") : t("facts.change")}
                          </button>
                        </>
                      ) : (
                        <StatusBadge tone="danger" className="ms-auto">
                          {report.outcome === "LeavesFirst" ? t("end.leavesFirst") : t("end.movesFirst")}
                        </StatusBadge>
                      )}
                    </div>
                    {changing === id && !own ? (
                      <PersonPicker
                        compact
                        allowNone
                        date={boundary}
                        forEmployee={id}
                        value={null}
                        onChange={(next) => { setOverrides((all) => ({ ...all, [id]: next ?? "none" })); setChanging(null); }}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Block>
        ) : null}

        {preview.data?.dottedLinesEnding.length ? (
          <Block title={t("end.endsOn", { date: format.date(lastDay) })}>
            <div className="grid gap-2">
              {preview.data.dottedLinesEnding.map((line) => (
                <Effect key={`${line.person.employeeId}-${line.manager.employeeId}`} icon={<DottedMark />}>
                  {t("end.dottedLine", { person: line.person.displayName, manager: line.manager.displayName })}
                </Effect>
              ))}
            </div>
          </Block>
        ) : null}

        <Block title={t("end.noteForHr")}>
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} aria-label={t("end.noteForHr")} placeholder={t("end.optional")} rows={2} maxLength={1000} className="resize-none" />
        </Block>

        {error ? <p role="alert" className="pt-2 type-body text-destructive">{error}</p> : null}
      </div>
      <ApplyFooter blocked={null} date={lastDay} title={t("summary.lastDayPlain", { date: format.date(lastDay, { weekday: true }) })}
        sub={toMove.length ? t("summary.reportsMovePlain", { count: toMove.length, date: format.date(boundary) }) : null}>
        <Button pending={endEmployment.isLoading || editChange.isLoading} writes type="button" variant="destructive" disabled={missing || preview.isLoading || endEmployment.isLoading || editChange.isLoading} onClick={() => void save()}>
          {t("action.end", { date: format.date(lastDay) })}
        </Button>
      </ApplyFooter>
    </>
  );
}

// --- Start employment (rehire) --------------------------------------------------------------------

function StartForm({ person, editing, onClose }: { person: PeopleProfileDto; editing: WorkforceChangeDto | null; onClose: () => void }) {
  const t = useTranslations("changes");
  const format = useFormat();
  const refusal = useRefusal();
  const key = person.identity.employeeKey;
  const { startEmployment, editChange } = useChangeMutations(key);
  const d = editing?.details;
  const [date, setDate] = useState(editing?.effectiveDate ?? todayIso());
  const [manager, setManager] = useState<ChangePersonRef | null>(d?.managerTo ?? null);
  const [unit, setUnit] = useState<{ id: string; name: string } | null>(
    d?.unitToId ? { id: d.unitToId, name: d.unitTo ?? "" } : person.work?.orgUnitId ? { id: person.work.orgUnitId, name: person.work.organizationName } : null);
  const [jobId, setJobId] = useState<string | null>(d?.jobToId ?? person.work?.jobId ?? null);
  const [placeId, setPlaceId] = useState<string | null>(d ? d.placeToId ?? null : person.work?.placeId ?? null);
  const lists = useCompanyLists(true);
  const employmentTypes = (lists.data?.find((list) => list.id === "employment-types")?.values ?? [])
    .filter((value) => !value.isRetired || value.id === d?.employmentTypeId);
  const [employmentTypeId, setEmploymentTypeId] = useState<string | null>(d?.employmentTypeId ?? null);
  const [error, setError] = useState<string | null>(null);
  const isToday = date === todayIso();

  const save = async () => {
    setError(null);
    const request = { startDate: date, orgUnitId: unit!.id, jobId: jobId!, placeId,
      managerEmployeeId: manager?.employeeId ?? null, employmentTypeId };
    try {
      if (editing) await editChange.mutateAsync({ id: editing.id, request: { join: request } });
      else await startEmployment.mutateAsync(request);
      toast.success(t("saved.started", { name: person.identity.displayName, date: format.date(date) }));
      onClose();
    } catch (caught) {
      setError(refusal(caught, t("failed")));
    }
  };

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pb-4 pt-1.5">
        <Block title={t("reportsTo")}>
          <PersonPicker date={date} value={manager} onChange={setManager} excludeKey={key} />
        </Block>
        <Block title={t("facts.title")}>
          <div className="grid gap-3">
            <label className="grid gap-1"><span className="type-meta text-muted-foreground">{t("facts.unit")}</span>
              <UnitEditor date={date} value={unit?.id ?? ""} onChange={setUnit} /></label>
            <div className="grid gap-1"><span className="type-meta text-muted-foreground">{t("facts.jobTitle")}</span>
              <JobPicker value={jobId} onChange={(next) => setJobId(next.id)} /></div>
            <div className="grid gap-1"><span className="type-meta text-muted-foreground">{t("facts.location")}</span>
              <PlacePicker value={placeId} onChange={(next) => setPlaceId(next?.id ?? null)} /></div>
            <div className="grid gap-1"><span className="type-meta text-muted-foreground">{t("facts.employmentType")}</span>
              <QuickPicks label={t("facts.employmentType")} value={employmentTypeId ?? ""} onPick={setEmploymentTypeId}
                options={employmentTypes.map((value) => ({ value: value.id, label: value.label }))} /></div>
          </div>
        </Block>
        <WhenBlock label={t("when.starts")} value={date} onChange={setDate} options={[todayIso()]} />
        <Block>
          <div className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-2.5">
            <span className="type-meta text-muted-foreground">{t("start.workerId")}</span>
            <span className="type-code text-sm">{person.identity.employeeNumber}</span>
            <span className="type-meta text-muted-foreground">{t("start.kept")}</span>
          </div>
        </Block>
        {error ? <p role="alert" className="pt-2 type-body text-destructive">{error}</p> : null}
      </div>
      <Footer summary={manager
        ? t.rich("summary.joins", { manager: manager.displayName, date: format.date(date), b })
        : t.rich("summary.joinsNoManager", { date: format.date(date), b })}>
        <Button type="button" variant="ghost" onClick={onClose}>{t("action.cancel")}</Button>
        <Button pending={startEmployment.isLoading || editChange.isLoading} writes type="button" disabled={!unit || !jobId || startEmployment.isLoading || editChange.isLoading} onClick={() => void save()}>
          {isToday ? t("action.save") : t("action.schedule", { date: format.date(date) })}
        </Button>
      </Footer>
    </>
  );
}

// --- Leave ----------------------------------------------------------------------------------------

const DAY_MS = 86_400_000;
const dayOf = (value: string) => { const [y, m, d] = value.split("-").map(Number); return new Date(Date.UTC(y!, m! - 1, d!)); };
const isoUtc = (date: Date) => date.toISOString().slice(0, 10);
/** The Monday on or after a day, and the Friday of its week. */
const mondayFrom = (value: string) => { const day = dayOf(value); while (day.getUTCDay() !== 1) day.setUTCDate(day.getUTCDate() + 1); return isoUtc(day); };
const plusDays = (value: string, days: number) => isoUtc(new Date(dayOf(value).getTime() + days * DAY_MS));

/** Working days from the first day to the last, and the first working day after it, in the company's week (0 = Sunday). */
function leaveSpan(from: string, until: string, week: readonly number[]) {
  const works = (day: Date) => week.length === 0 || week.includes(day.getUTCDay());
  let count = 0;
  for (let day = dayOf(from); day <= dayOf(until); day = new Date(day.getTime() + DAY_MS)) if (works(day)) count += 1;
  let back = new Date(dayOf(until).getTime() + DAY_MS);
  while (!works(back)) back = new Date(back.getTime() + DAY_MS);
  return { count, back: isoUtc(back) };
}

/**
 * Leave (B-229): a type from the company's Leave types, a first day and a last day off, or "Not known yet". HR's
 * leave applies at once; a manager's waits when the company approves leave. Editing changes it in place: once it has
 * started, only its type and last day move (an earlier last day ends it early).
 */
function LeaveForm({ person, editing, onClose }: { person: PeopleProfileDto; editing: WorkforceChangeDto | null; onClose: () => void }) {
  const t = useTranslations("changes");
  const format = useFormat();
  const refusal = useRefusal();
  const rights = useChangeRights();
  const key = person.identity.employeeKey;
  const { editChange } = useChangeMutations(key);
  const propose = useProposeChange(key);
  const approvals = useApprovalSettings(!editing);
  const week = useCompanyWorkWeek().data?.workingDays ?? [1, 2, 3, 4, 5];
  const lists = useCompanyLists(true);
  const today = todayIso();
  const started = Boolean(editing && editing.effectiveDate <= today);

  const [typeId, setTypeId] = useState<string | null>(editing?.details.leaveTypeId ?? null);
  const types = (lists.data?.find((list) => list.id === "leave-types")?.values ?? [])
    .filter((value) => !value.isRetired || value.id === editing?.details.leaveTypeId);
  const nextMonday = mondayFrom(addDay(today));
  const [from, setFrom] = useState(editing?.effectiveDate ?? nextMonday);
  const [until, setUntil] = useState<string | null>(editing ? editing.lastDay ?? null : plusDays(nextMonday, 4));
  const [note, setNote] = useState(editing?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (!typeId && types[0]) setTypeId(types[0].id); }, [typeId, types]);

  const earliestUntil = started ? plusDays(today, -1) > from ? plusDays(today, -1) : from : from;
  // A length as a chip (D-145): the last working day of one or two weeks from the first day.
  const works = (value: string) => week.length === 0 || week.includes(dayOf(value).getUTCDay());
  const weeksFrom = (count: number) => { let day = plusDays(from, count * 7 - 1); while (!works(day) && day > from) day = plusDays(day, -1); return day; };
  const lengths = [
    { value: weeksFrom(1), label: t("leave.oneWeek") },
    { value: weeksFrom(2), label: t("leave.twoWeeks") },
  ].filter((option) => option.value >= earliestUntil);
  const span = until && until >= from ? leaveSpan(from, until, week) : null;
  const required = new Set(approvals.data?.types.filter((type) => type.required).map((type) => type.type) ?? []);
  const describes = !editing && (rights.people || rights.propose);
  const waits = describes && !rights.people && required.has("leave");
  const approvers = (approvals.data?.approvers ?? []).filter((approver) => approver.employeeId !== rights.employeeId);
  const busy = propose.isLoading || editChange.isLoading;
  const valid = Boolean(typeId) && (until === null || until >= earliestUntil);

  const save = async () => {
    setError(null);
    const request = { leaveTypeId: typeId!, from, until, note: note.trim() || null };
    try {
      if (editing) {
        await editChange.mutateAsync({ id: editing.id, request: { leave: request } });
        toast.success(t("leave.changed"));
      } else {
        const result = await propose.mutateAsync({ leave: request });
        if (result.request) toast.success(t("request.sent", { name: firstName(person.identity.displayName) }));
        else toast.success(t("leave.saved", { name: firstName(person.identity.displayName), date: format.date(from) }));
      }
      onClose();
    } catch (caught) {
      setError(refusal(caught, t("failed")));
    }
  };

  return (
    <>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pb-4 pt-1.5">
        <Block title={t("leave.type")}>
          {lists.isLoading ? <Skeleton className="h-9" /> : types.length === 0 ? (
            <p className="type-meta text-muted-foreground">{t("leave.noTypes")}</p>
          ) : (
            <QuickPicks label={t("leave.type")} value={typeId ?? ""} onPick={setTypeId}
              options={types.map((value) => ({ value: value.id, label: value.label }))} />
          )}
        </Block>
        <Block title={t("leave.when")}>
          {started ? (
            <>
              <p className="type-meta text-muted-foreground">{t("leave.started", { date: format.date(from) })}</p>
              <DatePicker value={until ?? undefined} min={earliestUntil} onChange={(next) => { if (next) setUntil(next); }} aria-label={t("leave.until")} placeholder={t("when.otherDate")} />
            </>
          ) : (
            <DateRangePicker
              aria-label={t("leave.when")}
              value={{ from, to: until ?? undefined }}
              min={today}
              onChange={(next) => {
                if (next.from) setFrom(next.from);
                setUntil(next.to ?? null);
              }}
            />
          )}
          <QuickPicks label={t("leave.length")} value={until ?? "open"} onPick={(next) => setUntil(next === "open" ? null : next)}
            options={[...lengths, { value: "open", label: t("leave.notKnown") }]} />
          <p className="type-meta text-muted-foreground">
            {span ? t("leave.days", { count: span.count, back: format.date(span.back, { weekday: true }) }) : until === null ? t("leave.open") : null}
          </p>
        </Block>
        <Block>
          <label htmlFor="leave-note" className="type-label font-semibold">
            {t("request.note")} <span className="font-normal text-muted-foreground">{t("request.optional")}</span>
          </label>
          <Textarea id="leave-note" value={note} onChange={(event) => setNote(event.target.value)} rows={2} maxLength={1000} className="resize-none" />
        </Block>
        {error ? <p role="alert" className="pt-2 type-body text-destructive">{error}</p> : null}
      </div>
      <ApplyFooter blocked={null} date={from} waits={waits ? approvers : null} nobody={describes && !rights.people && !waits} leave>
        <Button writes type="button" pending={busy} disabled={!valid} onClick={() => void save()}>
          {waits ? t("request.send") : editing ? t("leave.save") : from === today ? t("action.save") : t("action.schedule", { date: format.date(from) })}
        </Button>
      </ApplyFooter>
    </>
  );
}

// --- Parts ----------------------------------------------------------------------------------------

const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

function toRef(option: ManagerOptionDto): ChangePersonRef {
  return { employeeId: option.employeeId, employeeKey: option.employeeKey, displayName: option.displayName };
}

export function Block({ title, aside, children }: { title?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="grid gap-2.5 border-t py-3.5 first:border-t-0">
      {title ? (
        <div className="flex items-center justify-between gap-2.5">
          <h3 className="font-editorial text-[17px] leading-snug text-foreground">{title}</h3>
          {typeof aside === "string" ? <span className="type-meta text-muted-foreground">{aside}</span> : aside}
        </div>
      ) : null}
      {children}
    </section>
  );
}

function Option({ on, onSelect, label, children }: { on: boolean; onSelect: () => void; label: string; children?: ReactNode }) {
  return (
    <div
      role="radio"
      aria-checked={on}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(event) => { if (event.key === " " || event.key === "Enter") { event.preventDefault(); onSelect(); } }}
      className={cn("grid cursor-pointer grid-cols-[18px_minmax(0,1fr)] items-start gap-2.5 rounded-control border px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-ring",
        on && "border-primary bg-primary-tint")}
    >
      <i className={cn("mt-0.5 size-4 rounded-full border-[1.5px] border-muted-foreground/60", on && "border-[5px] border-primary")} />
      <div className="min-w-0" onClick={on ? (event) => event.stopPropagation() : undefined}>
        <b className="block type-label font-semibold">{label}</b>
        {children}
      </div>
    </div>
  );
}

function Stack({ names }: { names: string[] }) {
  return (
    <span className="flex shrink-0">
      {names.slice(0, 5).map((name, index) => (
        <Monogram key={`${name}-${index}`} name={name} size="sm" className={cn("size-6 text-[9px] ring-2 ring-popover", index > 0 && "-ms-1.5")} />
      ))}
    </span>
  );
}

/** A fact's label; a sparkle when AI filled it from the sentence. */
function FactLabel({ label, changed = false }: { label: string; changed?: boolean; drafted?: boolean }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1 type-meta text-muted-foreground", changed && "text-primary-ink")}>
      <span className="truncate">{label}</span>
    </span>
  );
}

type MovedPerson = { employeeKey: string; displayName: string };

function Face({ person, size }: { person: MovedPerson; size: "sm" | "lg" }) {
  return <PersonAvatar name={person.displayName} photo={usePhotoByKey(person.employeeKey)} size={size} />;
}

/** The move (B-640 A): the manager they leave, them, the manager they join, and from when. */
function MovePicture({ from, fromUnit, to, toUnit, who, date, drafted }: {
  from: MovedPerson; fromUnit: string | null; to: MovedPerson; toUnit: string | null; who: MovedPerson; date: string; drafted: boolean;
}) {
  const t = useTranslations("changes.lean");
  const format = useFormat();
  const side = (person: MovedPerson, unit: string | null) => (
    <span className="grid min-w-0 justify-items-center gap-1.5 text-center">
      <Face person={person} size="lg" />
      <span className="max-w-full truncate type-label font-semibold">{person.displayName}</span>
      {unit ? <span className="max-w-full truncate type-meta text-muted-foreground">{unit}</span> : null}
    </span>
  );
  return (
    <div className="mb-2 grid gap-3 rounded-inset bg-inlay p-4 animate-in fade-in-0 duration-300">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {side(from, fromUnit)}
        <span className="grid justify-items-center gap-1 text-primary-ink" aria-hidden>
          <Face person={who} size="sm" />
          <ArrowRight className="size-5 rtl:rotate-180" />
        </span>
        {side(to, toUnit)}
      </div>
      <span className={cn("justify-self-center rounded-full px-3 py-1 type-meta font-medium",
        drafted ? "bg-[color-mix(in_oklab,var(--identity-4)_16%,var(--card))] text-(--identity-4)" : "bg-card text-foreground")}>
        {t("from", { date: format.date(date, { weekday: true }) })}
      </span>
    </div>
  );
}

/** One job fact: as it is, or struck through with the new value in bold; the chevron opens its editor in place. */
function FactRow({
  label, current, next, open, onOpen, onUndo, onDone, fixed = false, drafted = false, keepNext = false, question, children,
}: {
  label: string;
  current: string;
  next: string | null;
  open: boolean;
  onOpen: () => void;
  onUndo: () => void;
  onDone?: () => void;
  /** Follows from another part (a job's level): shown, not changed here. */
  fixed?: boolean;
  /** AI filled it from the sentence. */
  drafted?: boolean;
  /** A value with no "before" (the day it applies): shown plain, never struck. */
  keepNext?: boolean;
  /** What the open panel asks ("Who will Clara report to?"). */
  question?: string;
  children: ReactNode;
}) {
  const t = useTranslations("changes.facts");
  const value = (
    <span className="min-w-0 text-[13.5px] leading-snug">
      {next && !keepNext ? <s className="me-1.5 text-muted-foreground">{current}</s> : null}
      <span className={next ? "font-semibold" : undefined}>{next ?? current}</span>
      {/* Filled from the sentence: Fusion's twinkle beside the value (user, 2026-12-04). */}
      {drafted && next ? <Sparkles role="img" aria-label={t("filledFromSentence")} className="ms-1.5 inline size-3.5 -translate-y-px text-(--identity-4)"><title>{t("filledFromSentence")}</title></Sparkles> : null}
    </span>
  );
  // One row of the change (B-640 A). Change opens it into a panel under it (B-642 A): the question, today's value, the
  // editor, then Keep (when it changed) and Done; the other rows dim meanwhile.
  return (
    <div data-row="" data-open={open || undefined} className="border-t border-border py-2 transition-opacity first:border-t-0">
      <div className="grid min-h-[40px] grid-cols-[92px_minmax(0,1fr)_auto] items-center gap-2.5">
        <FactLabel label={label} />
        {value}
        {fixed || open ? <span /> : (
          <button type="button" onClick={onOpen}
            className="type-meta font-semibold text-primary-ink underline-offset-4 outline-none hover:underline focus-visible:rounded-control focus-visible:ring-2 focus-visible:ring-ring">
            {t("change")}
          </button>
        )}
      </div>
      {open ? (
        <div className="mt-1.5 mb-1 grid gap-3 rounded-inset bg-inlay p-3.5 animate-in fade-in-0 slide-in-from-top-1 duration-200">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <span className="font-editorial text-[15px] leading-snug text-foreground">{question ?? label}</span>
            {!keepNext && current ? <span className="type-meta text-muted-foreground">{t("today", { value: current })}</span> : null}
          </div>
          <div className="min-w-0">{children}</div>
          <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
            {next && !keepNext ? (
              <button type="button" onClick={onUndo} className="type-meta text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:rounded-control focus-visible:ring-2 focus-visible:ring-ring">
                {t("keep", { value: current })}
              </button>
            ) : <span />}
            {onDone ? <Button type="button" size="sm" onClick={onDone}>{t("done")}</Button> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function UnitEditor({ date, value, onChange }: { date: string; value: string; onChange: (unit: { id: string; name: string }) => void }) {
  const hierarchy = useOrganizationHierarchy(date);
  const roots = useMemo(() => hierarchy.data?.roots ?? [], [hierarchy.data]);
  const units = useMemo(() => flattenOrg(roots), [roots]);
  if (hierarchy.isLoading) return <Skeleton className="h-11" />;
  return (
    <OrganizationPicker roots={roots} value={value} invalid={false} onChange={(id) => {
      const unit = units.find((item) => item.id === id);
      if (unit) onChange({ id: unit.id, name: unit.name });
    }} />
  );
}

/** Today, a second common date, or any date from today on (no back-dating here). */
function WhenBlock({ label, value, onChange, options }: { label: string; value: string; onChange: (date: string) => void; options: string[] }) {
  return (
    <Block title={label}>
      <DateChoice label={label} value={value} onChange={onChange} options={options} />
    </Block>
  );
}

function DateChoice({ label, value, onChange, options }: { label: string; value: string; onChange: (date: string) => void; options: string[] }) {
  const t = useTranslations("changes.when");
  const format = useFormat();
  const today = todayIso();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="w-44">
        <DatePicker value={value} min={today} onChange={(next) => { if (next) onChange(next); }} placeholder={t("otherDate")} />
      </div>
      <QuickPicks
        label={label}
        value={value}
        onPick={onChange}
        options={options.map((option) => ({ value: option, label: option === today ? t("today") : format.date(option) }))}
      />
    </div>
  );
}

function Effect({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[22px_minmax(0,1fr)] gap-2 text-[13px] text-muted-foreground">
      <span className="mt-0.5 text-muted-foreground/80">{icon}</span>
      <span>{children}</span>
    </div>
  );
}

export function DottedMark() {
  return (
    <svg viewBox="0 0 22 22" width="16" height="16" aria-hidden>
      <path d="M11 2v18" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2.5 3" fill="none" />
    </svg>
  );
}

export function Footer({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <footer className="flex items-center gap-2.5 border-t bg-popover px-[22px] py-3.5">
      <p className="min-w-0 flex-1 type-meta text-muted-foreground">{summary}</p>
      {children}
    </footer>
  );
}

/**
 * The panel's foot (D-145): when the change applies and whether someone approves it first, said before the click,
 * beside the one action. `blocked` says what is missing instead.
 */
export function ApplyFooter({
  blocked, date, waits = null, nobody = false, team = 0, leave = false, title, sub, children,
}: {
  blocked: ReactNode | null;
  date: string;
  /** Who approves it, when it waits; null when it applies on its own. */
  waits?: ChangeRequestActorRef[] | null;
  /** A manager's change no one approves: said, so they know it applies as it is. */
  nobody?: boolean;
  /** Reports who change with the person. */
  team?: number;
  leave?: boolean;
  /** Replaces the "Applies on …" line (an end of employment names its last day). */
  title?: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("changes.apply");
  const format = useFormat();
  const day = format.date(date, { weekday: true });
  const line = (top: ReactNode, below: ReactNode) => (
    <span className="grid min-w-0 flex-1">
      <b className="truncate type-label font-semibold text-foreground">{top}</b>
      {below ? <span className="truncate type-meta text-muted-foreground">{below}</span> : null}
    </span>
  );
  return (
    <footer className="flex items-center gap-3 border-t bg-popover px-[22px] py-3.5">
      {blocked ? (
        <p className="min-w-0 flex-1 type-meta text-muted-foreground">{blocked}</p>
      ) : waits ? (
        <>
          {waits.length ? (
            <span className="flex shrink-0">
              {waits.slice(0, 2).map((approver, index) => (
                <PersonFace key={`${approver.displayName}-${index}`} employeeId={approver.employeeId} name={approver.displayName} size="sm" className={cn("ring-2 ring-popover", index > 0 && "-ms-2")} />
              ))}
            </span>
          ) : null}
          {line(
            waits.length === 0 ? t("waitsUnknown")
              : waits.length === 1 ? t("waits", { name: firstName(waits[0]!.displayName) })
              : waits.length === 2 ? t("waitsTwo", { name: firstName(waits[0]!.displayName), other: firstName(waits[1]!.displayName) })
              : t("waitsMany", { name: firstName(waits[0]!.displayName), count: waits.length - 1 }),
            t("then", { date: day })
          )}
        </>
      ) : (
        line(
          title ?? (date === todayIso() ? t("today") : t("on", { date: day })),
          sub ?? (nobody ? (leave ? t("nobodyLeave") : t("nobody")) : team > 0 ? t("withTeam", { count: team }) : null)
        )
      )}
      {children}
    </footer>
  );
}

/**
 * Picks who someone reports to: a server search of the people they may report to on the date. Shows the chosen
 * person even when the current search doesn't list them.
 */
export function PersonPicker({
  date, value, onChange, forEmployee, excludeKey, compact = false, allowNone = false,
}: {
  date: string;
  value: ChangePersonRef | null;
  onChange: (person: ChangePersonRef | null) => void;
  forEmployee?: string;
  excludeKey?: string;
  compact?: boolean;
  allowNone?: boolean;
}) {
  const t = useTranslations("changes");
  const [search, setSearch] = useState("");
  const options = useManagerOptions(date, search, forEmployee);
  const listed = useMemo(() => {
    const found = (options.data ?? []).filter((option) => option.employeeKey !== excludeKey);
    if (!value || found.some((option) => option.employeeKey === value.employeeKey)) return found;
    return [{ employeeId: value.employeeId || value.employeeKey, employeeKey: value.employeeKey, employeeNumber: "", displayName: value.displayName,
      jobTitle: "", organizationName: "", organizationPath: "", availability: "Available", openRoles: 0 }, ...found];
  }, [options.data, value, excludeKey]);
  const selectedId = value ? listed.find((option) => option.employeeKey === value.employeeKey)?.employeeId ?? "" : "";
  return (
    <div className={cn("grid min-w-0 gap-1", compact && "[&_button]:min-h-[34px] [&_button]:w-full [&_button]:min-w-0 [&_button]:overflow-hidden [&_button]:py-1 [&_button]:text-[13px]")}>
      <ManagerPicker
        options={listed}
        value={selectedId}
        onChange={(id) => { const option = listed.find((item) => item.employeeId === id); if (option) onChange(toRef(option)); }}
        loading={options.isLoading}
        invalid={false}
        onQueryChange={setSearch}
      />
      {allowNone ? (
        <button type="button" className="justify-self-start type-meta text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100" onClick={() => onChange(null)}>
          {t("chooseNoManager")}
        </button>
      ) : null}
    </div>
  );
}
