"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import { Briefcase, X } from "@repo/ds/icons";
import type { ChangePersonRef, OpenRoleStatus, OrgChartOpenRoleDto } from "@repo/api";
import { Segmented } from "@repo/ds/choice";
import { Button, DatePicker } from "@repo/ds";
import { useRefusal } from "@/i18n/words";
import { JobPicker, PlacePicker } from "@/features/catalog/components/catalog-pickers";
import { Block, Footer, PersonPicker, UnitEditor } from "@/features/people/changes/change-panel";
import { useOpenRoleMutations } from "../api/use-org-chart";

/** What the chart previews while the panel is open: the dashed card in the chosen manager's line. */
export interface OpenRoleDraft {
  managerKey: string;
  jobTitle: string;
  unitName: string | null;
  targetStartDate: string | null;
  status: OpenRoleStatus;
}

const STATUSES: OpenRoleStatus[] = ["Open", "OnHold", "Filled", "Closed"];
const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const firstName = (name: string) => name.split(" ")[0] ?? name;
const b = (chunks: ReactNode) => <b className="font-semibold text-foreground">{chunks}</b>;

/**
 * Adds an open role under a manager, or edits one, in the chart's panel slot. The chart shows the dashed card
 * where it will sit while the panel is open.
 */
export function OpenRolePanel({
  editing, manager, unit: managerUnit, onDraft, onClose,
}: {
  /** The role being edited; null adds a new one. */
  editing: OrgChartOpenRoleDto | null;
  /** The manager the role reports to (the selected person, or the role's manager). */
  manager: ChangePersonRef;
  /** The manager's unit, the default for a new role. */
  unit: { id: string; name: string } | null;
  onDraft: (draft: OpenRoleDraft | null) => void;
  onClose: () => void;
}) {
  const t = useTranslations("orgChart.role");
  const refusal = useRefusal();
  const { create, update } = useOpenRoleMutations();
  const today = iso(new Date());

  const [job, setJob] = useState<{ id: string; title: string } | null>(
    editing?.jobId ? { id: editing.jobId, title: editing.jobTitle } : null);
  const [placeId, setPlaceId] = useState<string | null>(editing?.placeId ?? null);
  const jobTitle = job?.title ?? "";
  const [reportsTo, setReportsTo] = useState<ChangePersonRef | null>(manager);
  const [unit, setUnit] = useState<{ id: string; name: string } | null>(
    editing?.unit ? { id: editing.unit.id, name: editing.unit.name } : managerUnit);
  const [start, setStart] = useState<string>(editing?.targetStartDate ?? "");
  const [status, setStatus] = useState<OpenRoleStatus>(editing?.status ?? "Open");
  // Filled (B-287): who took the role and the day they start in it; the picker offers people working that day.
  const [filledOn, setFilledOn] = useState<string>(editing?.filledOn ?? editing?.targetStartDate ?? today);
  const [filledBy, setFilledBy] = useState<ChangePersonRef | null>(null);
  const filling = status === "Filled";
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onDraft(reportsTo ? { managerKey: reportsTo.employeeKey, jobTitle: jobTitle.trim(), unitName: unit?.name ?? null, targetStartDate: start || null, status } : null);
  }, [onDraft, reportsTo, jobTitle, unit, start, status]);
  useEffect(() => () => onDraft(null), [onDraft]);

  const saving = create.isLoading || update.isLoading;
  const ready = Boolean(reportsTo && unit && job) && (!filling || Boolean(filledBy && filledOn)) && !saving;
  const save = async () => {
    if (!reportsTo || !unit || !job) return;
    setError(null);
    const request = {
      jobId: job.id, placeId, managerKey: reportsTo.employeeKey, orgUnitId: unit.id, targetStartDate: start || null, status,
      ...(filling && filledBy ? { filledByKey: filledBy.employeeKey, filledOn } : {}),
    };
    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, request });
        toast.success(status === "Filled" ? t("saved.filled", { title: job.title, name: filledBy?.displayName ?? "" })
          : status === "Closed" ? t("saved.closed", { title: job.title })
          : t("saved.updated"));
      } else {
        await create.mutateAsync(request);
        toast.success(t("saved.added", { title: job.title, name: firstName(reportsTo.displayName) }));
      }
      onClose();
    } catch (caught) {
      setError(refusal(caught, t("failed")));
    }
  };

  const name = reportsTo ? firstName(reportsTo.displayName) : "";
  const summary = status === "Filled" || status === "Closed" ? t("summary.leaves")
    : status === "OnHold" ? t.rich("summary.onHold", { name, b })
    : t.rich("summary.open", { name, b });

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-start gap-3.5 border-b px-[22px] pb-4 pt-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-control bg-primary-tint text-primary"><Briefcase className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="type-meta text-muted-foreground">{editing ? t("kind") : t("new")}</p>
          <h2 className="truncate text-lg font-semibold leading-snug">{jobTitle.trim() || (editing ? editing.jobTitle : t("untitled"))}</h2>
          {reportsTo ? <p className="truncate type-meta text-muted-foreground">{t("inTeam", { name: reportsTo.displayName })}</p> : null}
        </div>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t("close")} onClick={onClose}><X className="size-4" /></Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-[22px] pb-4 pt-1.5">
        <Block title={t("jobTitle")}>
          <JobPicker value={job?.id ?? null} onChange={(next) => setJob({ id: next.id, title: next.title })} />
        </Block>
        <Block title={t("place")} aside={t("optional")}>
          <PlacePicker value={placeId} onChange={(next) => setPlaceId(next?.id ?? null)} />
        </Block>
        <Block title={t("reportsTo")}>
          <PersonPicker date={today} value={reportsTo} onChange={setReportsTo} />
        </Block>
        <Block title={t("unit")}>
          <UnitEditor date={today} value={unit?.id ?? ""} onChange={setUnit} />
        </Block>
        <Block title={t("targetStart")} aside={start ? (
          <Button type="button" size="sm" variant="ghost" onClick={() => setStart("")}>{t("clear")}</Button>
        ) : t("optional")}>
          <DatePicker value={start} min={editing?.targetStartDate && editing.targetStartDate < today ? editing.targetStartDate : today}
            onChange={(next) => setStart(next ?? "")} placeholder={t("pickDate")} />
        </Block>
        <Block title={t("statusLabel")}>
          <Segmented
            variant="field"
            label={t("statusLabel")}
            value={status}
            onChange={setStatus}
            options={(editing ? STATUSES : STATUSES.slice(0, 2)).map((option) => ({ value: option, label: t(`status.${option}`) }))}
          />
        </Block>
        {filling ? (
          <>
            <Block title={t("starts")}>
              <DatePicker value={filledOn} onChange={(next) => setFilledOn(next ?? today)} placeholder={t("pickDate")} />
            </Block>
            <Block title={t("filledBy")}>
              <PersonPicker date={filledOn} value={filledBy} onChange={setFilledBy} />
            </Block>
          </>
        ) : null}
        {error ? <p role="alert" className="pt-2 type-body text-destructive">{error}</p> : null}
      </div>
      <Footer summary={summary}>
        <Button type="button" variant="ghost" onClick={onClose}>{t("cancel")}</Button>
        <Button writes type="button" pending={saving} disabled={!ready} onClick={() => void save()}>
          {editing ? t("saveEdit") : t("save")}
        </Button>
      </Footer>
    </div>
  );
}
