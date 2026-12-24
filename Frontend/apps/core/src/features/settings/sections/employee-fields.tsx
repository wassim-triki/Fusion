"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  EmployeeFieldArea,
  EmployeeFieldDefinitionDto,
  EmployeeFieldEditor,
  EmployeeFieldGalleryItemDto,
  EmployeeFieldType,
  FusionSettingsSection,
} from "@repo/api";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  cn,
} from "@repo/ds";
import { SettingsBlock, SettingsPage, SettingsSaveStatus } from "@repo/ds/shell";
import { useStagedSettings } from "@repo/api/react";
import { useSettingsConflictSaver } from "@repo/api/query";
import { Briefcase, CalendarDays, Eye, EyeOff, Home, LockKeyhole, Mail, MapPin, Phone, Plus, Tags, Type, UserRound, X, type IconComponent } from "@repo/ds/icons";
import { PageFailure } from "@repo/auth";
import { Monogram } from "@/features/people/components/workforce-ui";
import { useEmployeeFields, useUpdateEmployeeFields } from "@/features/settings/api/use-tenant-settings";
import { useCoreSettingsLabel } from "@/features/settings/core-settings";
import { useRefusal } from "@/i18n/words";
import { FieldsSkeleton } from "../section-skeletons";

type Audience = "Everyone" | "ManagersAndHr" | "YouAndHr" | "Hr" | "Hidden";

const AREAS: EmployeeFieldArea[] = ["About", "Personal"];
const AUDIENCES: Audience[] = ["Everyone", "ManagersAndHr", "YouAndHr", "Hr", "Hidden"];
const TYPES: EmployeeFieldType[] = ["Text", "Tags", "Date", "Email", "Phone", "Address", "Section"];
/** A small glyph per kind of field and per tab, so the list scans at a glance. */
const TYPE_ICONS: Record<EmployeeFieldType, IconComponent> = {
  Text: Type, Tags, Date: CalendarDays, Email: Mail, Phone, Address: MapPin, Section: Type,
};
const AREA_ICONS: Record<EmployeeFieldArea, IconComponent> = { About: UserRound, Personal: Home, Job: Briefcase };

/** A tab's band across the list: its glyph and its name. */
function Band({ area }: { area: EmployeeFieldArea }) {
  const t = useTranslations("settings.employeeFields");
  const Icon = AREA_ICONS[area];
  return (
    <h2 className="flex items-center gap-2 border-y border-border bg-inlay px-surface py-2.5 type-label text-muted-foreground">
      <Icon aria-hidden className="size-4" />
      {t(`areas.${area}`)}
    </h2>
  );
}

const COLUMNS = "grid grid-cols-[minmax(0,1fr)_170px_170px_88px_40px] items-center gap-4 max-sm:grid-cols-[11rem_minmax(0,1fr)_2rem] max-sm:gap-x-2 max-sm:gap-y-1.5 max-sm:py-2.5";

export function audienceOf(field: EmployeeFieldDefinitionDto): Audience {
  if (!field.visible) return "Hidden";
  if (field.visibleToEmployee && field.visibleToManager) return "Everyone";
  if (field.visibleToManager) return "ManagersAndHr";
  if (field.visibleToEmployee) return "YouAndHr";
  return "Hr";
}

function withAudience(field: EmployeeFieldDefinitionDto, audience: Audience): EmployeeFieldDefinitionDto {
  return {
    ...field,
    visible: audience !== "Hidden",
    visibleToEmployee: audience === "Everyone" || audience === "YouAndHr",
    visibleToManager: audience === "Everyone" || audience === "ManagersAndHr",
  };
}

/**
 * Settings › Company › Fields (B-801): every field people have, by the tab it shows on, with who sees it, who changes
 * it and whether it's required, all changed in the row. Add field (in the header) offers the ready-made ones or a new one.
 */
export function EmployeeFieldsSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.employeeFields");
  const title = useCoreSettingsLabel()(section.id);
  const refusal = useRefusal();
  const editable = section.access === "manage";
  const query = useEmployeeFields();
  const update = useUpdateEmployeeFields();
  const [adding, setAdding] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const settle = useCallback(() => setFresh(null), []);

  const leavePending = useTranslations("ds.settings")("leavePending");
  const saved = query.data?.fields;
  const version = query.data?.version ?? null;
  const { mutateAsync } = update;
  const persist = useCallback(
    (next: EmployeeFieldDefinitionDto[]) =>
      mutateAsync({ expectedVersion: version, input: { fields: next.map(({ builtIn: _builtIn, sourceKey: _sourceKey, ...field }) => field) } }),
    [mutateAsync, version],
  );
  const staged = useStagedSettings(saved, persist, { onReload: () => void query.refetch(), leaveMessage: leavePending });
  const saver = useSettingsConflictSaver("core", [section.id], staged.conflict);
  const fields = staged.draft ?? [];

  const change = (key: string, next: (field: EmployeeFieldDefinitionDto) => EmployeeFieldDefinitionDto) =>
    staged.update((current) => current.map((field) => (field.key === key ? next(field) : field)));
  const remove = (key: string) => staged.update((current) => current.filter((field) => field.key !== key));
  const add = (field: EmployeeFieldDefinitionDto) => {
    staged.update((current) => [...current, field]);
    setAdding(false);
    setFresh(field.key);
  };

  if (query.error && !query.data) {
    return <SettingsPage title={title} wide><PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} /></SettingsPage>;
  }

  const taken = new Set(fields.map((field) => field.galleryKey).filter(Boolean));
  const nextOrder = (area: EmployeeFieldArea) => Math.max(0, ...fields.filter((field) => field.area === area).map((field) => field.sortOrder)) + 10;

  return (
    <SettingsPage
      title={title}
      lastChange={section.lastChange}
      setUpAt={section.setUpAt}
      viewOnly={!editable}
      wide
      loading={!saved}
      skeleton={<FieldsSkeleton />}
      action={editable ? { label: t("addField"), icon: <Plus aria-hidden className="size-4" />, onClick: () => setAdding(true) } : undefined}
    >
      <div className="overflow-hidden rounded-surface bg-card" {...staged.saveOn}>
        <div className={`${COLUMNS} h-12 px-surface type-label text-muted-foreground max-sm:hidden`}>
          <span>{t("field")}</span>
          <span>{t("seenBy")}</span>
          <span>{t("changedBy")}</span>
          <span>{t("required")}</span>
          <span />
        </div>
        {AREAS.map((area) => (
          <div key={area}>
            <Band area={area} />
            <ul className="divide-y divide-border">
              {fields.filter((field) => field.area === area).sort((a, b) => a.sortOrder - b.sortOrder).map((field) => (
                <FieldRow key={field.key} field={field} fresh={fresh === field.key} onSettled={settle} editable={editable} onChange={(next) => change(field.key, next)} onRemove={() => remove(field.key)} />
              ))}
            </ul>
          </div>
        ))}
        <Band area="Job" />
        <div className={`${COLUMNS} min-h-14 px-surface`}>
          <span className="flex items-center gap-3 type-label text-foreground max-sm:col-span-3"><LockKeyhole aria-hidden className="size-4 text-muted-foreground" />{t("jobRow")}</span>
          <span className="flex items-center gap-2 type-body text-muted-foreground"><Eye aria-hidden className="size-4" />{t("audience.Everyone")}</span>
          <span className="type-body text-muted-foreground">{t("jobEditors")}</span>
          <span />
          <span />
        </div>
      </div>

      <RecordsToComplete records={query.data?.recordsToComplete ?? []} />

      <AddField
        open={adding}
        onOpenChange={setAdding}
        readyMade={(query.data?.gallery ?? []).filter((item) => !taken.has(item.key))}
        onAdd={(field) => add({ ...field, sortOrder: nextOrder(field.area) })}
      />

      {editable && saved ? (
        <SettingsSaveStatus
          saving={staged.saving}
          savedCount={staged.savedCount}
          error={staged.error ? refusal(staged.error, t("notSaved")) : null}
          conflict={saver}
          conflictPending={staged.conflict && !saver}
          onRetry={staged.retry}
          onReload={staged.reload}
        />
      ) : null}
    </SettingsPage>
  );
}

function FieldRow({ field, fresh, onSettled, editable, onChange, onRemove }: {
  field: EmployeeFieldDefinitionDto;
  fresh: boolean;
  onSettled: () => void;
  editable: boolean;
  onChange: (next: (field: EmployeeFieldDefinitionDto) => EmployeeFieldDefinitionDto) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("settings.employeeFields");
  const custom = !field.builtIn;
  const TypeIcon = TYPE_ICONS[field.type];
  const audience = audienceOf(field);
  const SeenIcon = audience === "Hidden" ? EyeOff : Eye;
  // A field just added is lit for a moment and brought into view, so the eye finds where it landed.
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!fresh) return;
    row.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const timer = window.setTimeout(onSettled, 2200);
    return () => window.clearTimeout(timer);
  }, [fresh, onSettled]);
  return (
    <li ref={row} className={cn(COLUMNS, "max-sm:[&>*:nth-child(4)]:hidden max-sm:[&>*:nth-child(5)]:-order-1 max-sm:[&>*:nth-child(1)]:order-first min-h-14 px-surface transition-colors duration-700", fresh && "bg-primary-tint")}>
      <span className="flex min-w-0 items-center gap-3 max-sm:col-span-2">
        <TypeIcon aria-label={t(`types.${field.type}`)} className={cn("size-4 shrink-0", fresh ? "text-primary-ink" : "text-muted-foreground")} />
        <span className="truncate type-label text-foreground">{field.label}</span>
      </span>
      {editable ? (
        <Select value={audience} onValueChange={(next) => onChange((current) => withAudience(current, next as Audience))}>
          <SelectTrigger size="sm" aria-label={t("seenByField", { field: field.label })}>
            <SeenIcon aria-hidden className="size-4 text-muted-foreground" /><SelectValue />
          </SelectTrigger>
          <SelectContent>{AUDIENCES.map((value) => <SelectItem key={value} value={value}>{t(`audience.${value}`)}</SelectItem>)}</SelectContent>
        </Select>
      ) : (
        <span className="flex items-center gap-2 type-body text-foreground"><SeenIcon aria-hidden className="size-4 text-muted-foreground" />{t(`audience.${audience}`)}</span>
      )}
      {editable && custom ? (
        <Select value={field.changedBy} onValueChange={(editor) => onChange((current) => ({ ...current, changedBy: editor as EmployeeFieldEditor }))}>
          <SelectTrigger size="sm" aria-label={`${t("changedBy")}: ${field.label}`}><SelectValue /></SelectTrigger>
          <SelectContent>{(["Employee", "Hr"] as EmployeeFieldEditor[]).map((editor) => <SelectItem key={editor} value={editor}>{t(`editors.${editor}`)}</SelectItem>)}</SelectContent>
        </Select>
      ) : <span className="type-body text-foreground">{t(`editors.${field.changedBy}`)}</span>}
      {editable ? (
        <Switch aria-label={`${t("required")}: ${field.label}`} checked={field.required} onCheckedChange={(required) => onChange((current) => ({ ...current, required }))} />
      ) : <span className="type-body text-foreground">{t(field.required ? "yes" : "no")}</span>}
      {editable && custom ? (
        <Button variant="ghost" size="icon-sm" aria-label={`${t("remove")} ${field.label}`} onClick={onRemove}><X aria-hidden className="size-4" /></Button>
      ) : <span />}
    </li>
  );
}

/** Add field: the ready-made fields in one press each, or a new one named, placed and typed. */
function AddField({ open, onOpenChange, readyMade, onAdd }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  readyMade: EmployeeFieldGalleryItemDto[];
  onAdd: (field: EmployeeFieldDefinitionDto) => void;
}) {
  const t = useTranslations("settings.employeeFields");
  const [label, setLabel] = useState("");
  const [area, setArea] = useState<EmployeeFieldArea>("About");
  const [type, setType] = useState<EmployeeFieldType>("Text");
  const base = (where: EmployeeFieldArea) => ({
    id: null, area: where, visible: true, visibleToEmployee: true, visibleToManager: true, required: false, builtIn: false, sortOrder: 0, sourceKey: null,
  });
  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) setLabel("");
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-lg" aria-describedby={undefined}>
        <DialogHeader><DialogTitle>{t("addField")}</DialogTitle></DialogHeader>
        {readyMade.length ? (
          <div className="grid gap-2">
            <p className="type-label text-foreground">{t("readyMade")}</p>
            <div className="flex flex-wrap gap-2">
              {readyMade.map((item) => (
                <ReadyMade key={item.key} item={item}
                  onPick={() => { onAdd({ ...base(item.area), key: item.key, label: item.label, type: item.type, changedBy: item.changedBy, galleryKey: item.key }); close(false); }} />
              ))}
            </div>
          </div>
        ) : null}
        <form id="new-field" className="grid gap-3 border-t border-border pt-4" onSubmit={(event) => {
          event.preventDefault();
          if (!label.trim()) return;
          onAdd({ ...base(area), key: `custom-${globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Date.now()}`, label: label.trim(), type, changedBy: "Employee", galleryKey: null });
          close(false);
        }}>
          <p className="type-label text-foreground">{t("newField")}</p>
          <Input aria-label={t("field")} placeholder={t("field")} value={label} maxLength={100} onChange={(event) => setLabel(event.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select value={area} onValueChange={(next) => setArea(next as EmployeeFieldArea)}>
              <SelectTrigger aria-label={t("showsIn")}><SelectValue /></SelectTrigger>
              <SelectContent>{AREAS.map((value) => <SelectItem key={value} value={value}>{t(`areas.${value}`)}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={type} onValueChange={(next) => setType(next as EmployeeFieldType)}>
              <SelectTrigger aria-label={t("fieldType")}><SelectValue /></SelectTrigger>
              <SelectContent>{TYPES.map((value) => <SelectItem key={value} value={value}>{t(`types.${value}`)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </form>
        <DialogFooter>
          <Button variant="ghost" onClick={() => close(false)}>{t("cancel")}</Button>
          <Button type="submit" form="new-field" disabled={!label.trim()}>{t("add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReadyMade({ item, onPick }: { item: EmployeeFieldGalleryItemDto; onPick: () => void }) {
  const Icon = TYPE_ICONS[item.type];
  return (
    <Button variant="outline" size="sm" title={item.description} onClick={onPick}>
      <Icon aria-hidden className="size-4 text-muted-foreground" />
      {item.label}
    </Button>
  );
}

function RecordsToComplete({ records }: { records: { employeeKey: string; displayName: string; missing: string[] }[] }) {
  const t = useTranslations("settings.employeeFields");
  if (!records.length) return null;
  return (
    <SettingsBlock title={t("recordsToComplete")} meta={<span className="tabular-nums text-muted-foreground">{records.length}</span>}>
      <ul className="-mx-surface -mb-surface divide-y divide-border border-t border-border">
        {records.slice(0, 8).map((person) => (
          <li key={person.employeeKey}>
            <Link href={`/people/${person.employeeKey}`} className="flex min-h-14 items-center gap-3 px-surface hover:bg-inlay">
              <Monogram name={person.displayName} size="sm" />
              <span className="min-w-0 flex-1 truncate type-label text-foreground">{person.displayName}</span>
              <span className="max-w-[50%] truncate type-body text-muted-foreground">{person.missing.join(", ")}</span>
            </Link>
          </li>
        ))}
      </ul>
    </SettingsBlock>
  );
}
