"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, Lock, MoreHorizontal, Plus, Shield, Team, UserCheck, Users, Workflow, X } from "@repo/ds/icons";
import {
  ApiError,
  type FusionSettingsSection,
  type RoleAreaDto,
  type RoleCellDto,
  type RoleConditionDto,
  type RoleConditionKind,
  type RoleDetailDto,
  type RoleHolderKind,
  type RoleLevel,
  type RoleReach,
} from "@repo/api";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  cn,
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Input,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Skeleton,
} from "@repo/ds";
import { canManageTenantAdministration, startViewAs, useAuth, PageFailure } from "@repo/auth";
import {
  RecordPanel,
  RecordPanelBody,
  RecordPanelFooter,
  RecordPanelHeader,
  RecordPanelMark,
  useBreadcrumbLabel,
  ViewOnlyBadge,
} from "@repo/ds/shell";
import { useDeleteRole, useRole, useRoleCandidates, useSaveRole } from "@/features/settings/api/use-core-access";
import { useSaveFailure, useSettingsSay, type Say } from "@/features/settings/say";
import { cellOf, cellsToSave, changedAreas, levelsOf, reachesOf, setCell, toCells, type Cells } from "./role-model";
import { ADMINISTRATORS_PATH } from "./paths";
import { useRuleValues, type RuleValue, type RuleValues } from "./role-words";
import { PersonFace } from "../../people/components/workforce-ui";

const GROUPS = ["core", "performance", "company"] as const;
const KINDS: RoleConditionKind[] = ["unit", "job", "place"];
const HOLDER_KINDS = ["everyone", "team", "rule", "chosen"] as const;
const FACES = 6;

/** The mark of how people come to hold a role, in the panel's header and the table's chip. */
export const HOLDER_ICON: Record<RoleHolderKind, typeof Users> = { everyone: Users, team: Team, rule: Workflow, chosen: UserCheck };

/** Someone chosen by name: an account, or someone only invited (D-137) whose role starts when they join. */
interface ChosenPerson {
  userId: string;
  employeeId: string | null;
  name: string;
  invited: boolean;
}

/** Someone the role reaches who has no account yet (invited, or in Core HR only) comes with an empty user id. */
const NO_ACCOUNT = "00000000-0000-0000-0000-000000000000";
const personKey = (holder: { userId: string; employeeId: string | null }) => holder.employeeId ?? holder.userId;

const keyOf = (person: { userId: string; employeeId: string | null; invited: boolean }) =>
  person.invited ? `invited:${person.employeeId}` : person.userId;

/** What one save sends, kept as the panel's draft. */
interface Draft {
  name: string;
  cells: Cells;
  holderKind: RoleHolderKind;
  conditions: RoleConditionDto[];
  chosen: ChosenPerson[];
}

function draftOf(detail: RoleDetailDto): Draft {
  return {
    name: detail.role.name,
    cells: toCells(detail.role.cells),
    holderKind: detail.role.holderKind,
    conditions: detail.role.conditions,
    chosen: detail.holders
      .filter((holder) => holder.isChosen)
      .map((holder) => ({ userId: holder.userId, employeeId: holder.employeeId, name: holder.name, invited: holder.invited })),
  };
}

const holdersKey = (draft: Draft) =>
  JSON.stringify({
    holderKind: draft.holderKind,
    conditions: draft.conditions.map((condition) => `${condition.kind}:${condition.targetId}`).sort(),
    chosen: draft.chosen.map(keyOf).sort(),
  });

// A word in a sentence that opens a choice (the drawing's inline pick): inlay at rest, tinted with a ring and a dot
// once it differs from what's saved.
// eslint-disable-next-line no-restricted-syntax -- the drawing's inline pick radius
const WORD = "inline-flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-[9px] bg-inlay px-2 align-middle font-sans type-control-strong text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-accent";
const WORD_CHANGED = "bg-primary-tint text-primary-ink ring-1 ring-primary/60 hover:bg-primary-tint aria-expanded:bg-primary-tint";
// The last row of a list in the panel: a dashed "+" and what it adds.
const ADD_ROW = "flex h-12 w-full items-center gap-3 rounded-control px-2.5 text-start type-control font-semibold text-primary-ink outline-none transition-colors hover:bg-card focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-card";

function Word({
  label,
  value,
  options,
  onChange,
  changed,
  flash,
  editable,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; detail?: string }[];
  onChange: (value: string) => void;
  changed?: boolean;
  flash?: boolean;
  editable: boolean;
}) {
  const current = options.find((option) => option.value === value)?.label ?? value;
  if (!editable) return <b className="font-semibold text-foreground">{current}</b>;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={label} className={cn(WORD, changed && WORD_CHANGED, flash && "animate-pick-flash")}>
        {changed ? <span aria-hidden className="size-1.5 rounded-full bg-primary" /> : null}
        {current}
        <ChevronDown aria-hidden className="size-3 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-40">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.detail ? (
                <span className="flex flex-col gap-0.5 py-0.5">
                  <span>{option.label}</span>
                  <span className="type-meta text-muted-foreground">{option.detail}</span>
                </span>
              ) : (
                option.label
              )}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ── What they may do: a sentence per area ──

function AreaSentence({
  area,
  cell,
  before,
  role,
  editable,
  flash,
  onChange,
  say,
}: {
  area: RoleAreaDto;
  cell: RoleCellDto;
  before: RoleCellDto;
  role: string;
  editable: boolean;
  flash: boolean;
  onChange: (cell: RoleCellDto) => void;
  say: Say;
}) {
  const what = say(`roles.areas.${area.id}.what`);
  const reaches = reachesOf(area, cell.level);
  const chooseLevel = (level: RoleLevel) => {
    const options = reachesOf(area, level);
    const reach = options.length === 0 ? null : options.includes(cell.reach as RoleReach) ? cell.reach : options[options.length - 1]!;
    onChange({ areaId: area.id, level, reach });
  };
  return (
    <li className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-editorial text-[17px] leading-8 text-foreground">
      <Word
        label={say("roles.levelOf", { role, what })}
        value={cell.level}
        editable={editable}
        changed={cell.level !== before.level}
        flash={flash}
        options={levelsOf(area).map((level) => ({ value: level, label: say(`roles.levels.${level}`) }))}
        onChange={(level) => chooseLevel(level as RoleLevel)}
      />
      <span>{what}</span>
      {cell.reach ? (
        <>
          <span className="text-muted-foreground">{say("roles.for")}</span>
          <Word
            label={say("roles.reachOf", { what })}
            value={cell.reach}
            editable={editable && reaches.length > 1}
            changed={cell.reach !== before.reach}
            flash={flash}
            options={reaches.map((reach) => ({ value: reach, label: say(`roles.reaches.${reach}`), detail: say(`roles.reachDetails.${reach}`) }))}
            onChange={(reach) => onChange({ ...cell, reach: reach as RoleReach })}
          />
        </>
      ) : null}
    </li>
  );
}

// ── Who has it ──

/** The values a condition matches, toggled in one list; the last one out removes the condition. */
function ValueToggle({
  kind,
  values,
  chosen,
  editable,
  names,
  onToggle,
  say,
}: {
  kind: RoleConditionKind;
  values: RuleValue[];
  chosen: string[];
  editable: boolean;
  names: Map<string, string>;
  onToggle: (id: string) => void;
  say: Say;
}) {
  const [open, setOpen] = useState(false);
  const kindWord = say(`roles.conditionKinds.${kind}`).toLowerCase();
  const shown = (
    <>
      {chosen.map((id, index) => (
        <span key={id} className="inline-flex min-w-0 items-center gap-1.5">
          {index > 0 ? <span className="text-muted-foreground">{say("roles.or")}</span> : null}
          <b className="truncate font-semibold">{names.get(id) ?? say("roles.unknownValue")}</b>
        </span>
      ))}
    </>
  );
  if (!editable) return <span className="inline-flex min-w-0 items-center gap-1.5">{shown}</span>;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={say("roles.addValue", { kind: kindWord })}
        className={cn(WORD, "max-w-full min-w-0 gap-1.5 bg-card hover:bg-accent")}
      >
        {shown}
        <ChevronDown aria-hidden className="size-3 shrink-0 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-0">
        <Command>
          <CommandInput placeholder={say("roles.findValue", { kind: kindWord })} />
          <CommandList>
            <CommandEmpty>{say("roles.noValues")}</CommandEmpty>
            {values.map((value) => (
              <CommandItem key={value.id} value={`${value.name} ${value.detail ?? ""} ${value.id}`} onSelect={() => onToggle(value.id)}>
                <span className="truncate">{value.name}</span>
                {value.detail ? <span className="ms-auto truncate type-meta text-muted-foreground">{value.detail}</span> : null}
                <Check aria-hidden className={cn("size-3.5 shrink-0", value.detail ? "" : "ms-auto", chosen.includes(value.id) ? "opacity-100" : "opacity-0")} />
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** "+ Add someone": people who sign in, and people only invited, whose role starts when they join. */
function PersonPicker({ taken, onPick, say }: { taken: Set<string>; onPick: (person: ChosenPerson) => void; say: Say }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const candidates = useRoleCandidates(search, open);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={ADD_ROW}>
        <AddMark />
        {say("roles.addSomeone")}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
        <Command shouldFilter={false}>
          <CommandInput placeholder={say("roles.findPerson")} value={search} onValueChange={setSearch} />
          <CommandList>
            {candidates.data && candidates.data.length === 0 ? <CommandEmpty>{say("roles.nobodyFound")}</CommandEmpty> : null}
            {(candidates.data ?? [])
              .map((candidate) => ({ ...candidate, key: keyOf(candidate) }))
              .filter((candidate) => !taken.has(candidate.key))
              .map((candidate) => (
                <CommandItem
                  key={candidate.key}
                  value={candidate.key}
                  onSelect={() => {
                    onPick({ userId: candidate.userId, employeeId: candidate.employeeId, name: candidate.name, invited: candidate.invited });
                    setOpen(false);
                  }}
                >
                  <PersonFace employeeId={candidate.employeeId} name={candidate.name} size="xs" />
                  <span className="shrink-0">{candidate.name}</span>
                  <span className="min-w-0 flex-1 truncate text-end type-meta text-muted-foreground">
                    {candidate.invited ? say("roles.invited") : candidate.email}
                  </span>
                </CommandItem>
              ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** "+ Condition": a kind, then its value, in one menu. */
function ValueMenu({ kind, values, onPick, say }: { kind: RoleConditionKind; values: RuleValue[]; onPick: (id: string) => void; say: Say }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <DropdownMenuItem onSelect={(event) => { event.preventDefault(); setOpen(true); }}>
          {say(`roles.conditionKinds.${kind}`)}
        </DropdownMenuItem>
      </PopoverTrigger>
      <PopoverContent side="right" align="start" className="w-72 p-0">
        <Command>
          <CommandInput placeholder={say("roles.findValue", { kind: say(`roles.conditionKinds.${kind}`).toLowerCase() })} />
          <CommandList>
            <CommandEmpty>{say("roles.noValues")}</CommandEmpty>
            {values.map((value) => (
              <CommandItem key={value.id} value={`${value.name} ${value.detail ?? ""} ${value.id}`} onSelect={() => { onPick(value.id); setOpen(false); }}>
                <span className="truncate">{value.name}</span>
                {value.detail ? <span className="ms-auto truncate type-meta text-muted-foreground">{value.detail}</span> : null}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Who has it, as sentences: how people come to hold it (and the rule), the people added by name, then the faces. */
function WhoHasIt({
  detail,
  draft,
  saved,
  editable,
  values,
  names,
  onChange,
  say,
}: {
  detail: RoleDetailDto;
  draft: Draft;
  saved: Draft;
  editable: boolean;
  values: RuleValues;
  names: Map<string, string>;
  onChange: (change: Partial<Draft>) => void;
  say: Say;
}) {
  const [showAll, setShowAll] = useState(false);
  const kindsInRule = KINDS.filter((kind) => draft.conditions.some((condition) => condition.kind === kind));
  const holding = detail.holders.filter((holder) => !holder.invited);
  const taken = new Set(draft.chosen.map(keyOf));
  const dirty = holdersKey(draft) !== holdersKey(saved);

  const setKind = (kind: RoleHolderKind) =>
    onChange({
      holderKind: kind,
      conditions: kind === "rule" ? draft.conditions : [],
      chosen: kind === "everyone" ? [] : draft.chosen,
    });
  const toggleValue = (kind: RoleConditionKind, targetId: string) => {
    const has = draft.conditions.some((condition) => condition.kind === kind && condition.targetId === targetId);
    onChange({
      conditions: has
        ? draft.conditions.filter((condition) => !(condition.kind === kind && condition.targetId === targetId))
        : [...draft.conditions, { kind, targetId }],
    });
  };

  const t = useTranslations("settings.roles.panel");
  const first = holding[0];

  const addPerson = (person: ChosenPerson) => onChange({ chosen: [...draft.chosen, person] });
  const removePerson = (person: ChosenPerson) => onChange({ chosen: draft.chosen.filter((item) => keyOf(item) !== keyOf(person)) });
  const byName = draft.holderKind === "chosen" || draft.holderKind === "team" || draft.holderKind === "rule";

  return (
    <section aria-label={say("roles.whoHasIt")} className="grid gap-4">
      <h3 className="type-section-title">{say("roles.whoHasIt")}</h3>
      <AccessRow kind={draft.holderKind} editable={editable} changed={draft.holderKind !== saved.holderKind} onChange={setKind} say={say} />

      {draft.holderKind === "rule" && (editable || draft.conditions.length > 0) ? (
        // The rule: one condition per row, its values chosen in place, then the way to add the next.
        <ul aria-label={say("roles.holders.rule")} className="grid gap-0.5 rounded-control bg-inlay p-1.5">
          {kindsInRule.map((kind, index) => {
            const inKind = draft.conditions.filter((condition) => condition.kind === kind).map((condition) => condition.targetId);
            const kindName = say(`roles.conditionKinds.${kind}`);
            return (
              <li key={kind} className="flex min-h-12 min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-2.5 py-1.5 type-body">
                <b className="font-semibold">{index > 0 ? `${say("roles.and")} ${kindName.toLowerCase()}` : kindName}</b>
                <span>{say("roles.is")}</span>
                <ValueToggle kind={kind} values={values[kind]} chosen={inKind} editable={editable} names={names} onToggle={(id) => toggleValue(kind, id)} say={say} />
                {editable ? (
                  <Button size="icon" variant="ghost" className="ms-auto size-8" aria-label={say("roles.remove", { name: kindName })}
                    onClick={() => onChange({ conditions: draft.conditions.filter((condition) => condition.kind !== kind) })}>
                    <X aria-hidden className="size-4" />
                  </Button>
                ) : null}
              </li>
            );
          })}
          {editable && kindsInRule.length < KINDS.length ? (
            <li>
              <DropdownMenu>
                <DropdownMenuTrigger className={ADD_ROW}>
                  <AddMark />
                  {say("roles.addCondition")}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  {KINDS.filter((kind) => !kindsInRule.includes(kind)).map((kind) => (
                    <ValueMenu key={kind} kind={kind} values={values[kind]} say={say}
                      onPick={(targetId) => onChange({ conditions: [...draft.conditions, { kind, targetId }] })} />
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ) : null}
        </ul>
      ) : null}

      {/* Who holds it today by rule, everyone or team: the faces, opened into the list. By name, the list says it. */}
      {draft.holderKind !== "chosen" && !dirty && first ? (
        <div className="grid gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-expanded={showAll}
              aria-label={showAll ? say("roles.hideThem") : say("roles.showThem")}
              onClick={() => setShowAll((value) => !value)}
              className="flex shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {holding.slice(0, FACES).map((holder, index) => (
                <PersonFace key={personKey(holder)} employeeId={holder.employeeId} name={holder.name} size="sm"
                  className={cn("ring-2 ring-popover", index === 0 ? "size-10" : "-ms-2.5 size-8 self-center opacity-80")} />
              ))}
            </button>
            <p className="min-w-0 type-body text-foreground">
              {t.rich("holding", { name: first.name, count: holding.length - 1, b: (chunks: ReactNode) => <b className="font-semibold">{chunks}</b> })}
            </p>
          </div>
          {showAll ? (
            <ul className="grid gap-2 rounded-control bg-inlay px-3.5 py-3">
              {holding.map((holder) => (
                <li key={personKey(holder)} className="flex min-w-0 items-center gap-2">
                  <PersonFace employeeId={holder.employeeId} name={holder.name} size="xs" />
                  <span className="truncate type-body">{holder.name}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
      {byName && (editable || draft.chosen.length > 0) ? (
        // People by name: the role's whole list when chosen, else the ones added on top of the rule (B-756).
        <div className="grid gap-2">
          {draft.holderKind !== "chosen" ? <span className="type-label text-foreground">{say("roles.alsoByName")}</span> : null}
          <ul className="grid gap-0.5 rounded-control bg-inlay p-1.5">
            {draft.chosen.map((person) => (
              <li key={keyOf(person)} className="flex h-12 min-w-0 items-center gap-3 px-2.5">
                <PersonFace employeeId={person.employeeId} name={person.name} size="sm" className="size-8" />
                <b className="truncate type-body font-semibold">{person.name}</b>
                {person.invited ? <span className="truncate type-body text-muted-foreground">{say("roles.invitedStarts")}</span> : null}
                {editable ? (
                  <Button size="icon" variant="ghost" className="ms-auto size-8" aria-label={say("roles.remove", { name: person.name })} onClick={() => removePerson(person)}>
                    <X aria-hidden className="size-4" />
                  </Button>
                ) : null}
              </li>
            ))}
            {editable ? <li><PersonPicker taken={taken} say={say} onPick={addPerson} /></li> : null}
          </ul>
        </div>
      ) : null}

    </section>
  );
}

/**
 * How people come to hold the role, as one row (the way a shared file says its general access): the kind's mark, the
 * kind as the choice, and what it means today in plain words. The list under it says who.
 */
function AccessRow({ kind, editable, changed, onChange, say }: {
  kind: RoleHolderKind;
  editable: boolean;
  changed: boolean;
  onChange: (kind: RoleHolderKind) => void;
  say: Say;
}) {
  const Mark = HOLDER_ICON[kind];
  const name = say(`roles.holders.${kind}`);
  return (
    <div className="flex min-w-0 items-center gap-3.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-tint text-primary-ink [&_svg]:size-5"><Mark aria-hidden /></span>
      <div className="min-w-0">
        {editable ? (
          <DropdownMenu>
            <DropdownMenuTrigger aria-label={say("roles.holderKind", { kind: name })}
              className={cn("-ms-2 inline-flex h-8 items-center gap-1.5 rounded-control-sm px-2 type-label text-foreground outline-none transition-colors hover:bg-inlay focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-inlay", changed && "text-primary-ink")}>
              {name}
              <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuRadioGroup value={kind} onValueChange={(value) => onChange(value as RoleHolderKind)}>
                {HOLDER_KINDS.map((option) => {
                  const OptionMark = HOLDER_ICON[option];
                  return (
                    <DropdownMenuRadioItem key={option} value={option}>
                      <OptionMark aria-hidden className="size-4 shrink-0" />
                      {say(`roles.holders.${option}`)}
                    </DropdownMenuRadioItem>
                  );
                })}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <b className="type-label text-foreground">{name}</b>
        )}
      </div>
    </div>
  );
}

/** The dashed "+" that starts an add row, shared by every list in the panel. */
function AddMark() {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-dashed border-primary/50">
      <Plus aria-hidden className="size-4" />
    </span>
  );
}

function RenameDialog({ open, name, onOpenChange, onRename, say }: { open: boolean; name: string; onOpenChange: (open: boolean) => void; onRename: (name: string) => void; say: Say }) {
  const [value, setValue] = useState(name);
  useEffect(() => setValue(name), [name, open]);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (value.trim()) {
      onRename(value.trim());
      onOpenChange(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{say("roles.renameTitle", { role: name })}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="role-name">{say("roles.name")}</Label>
            <Input id="role-name" value={value} maxLength={100} autoFocus onChange={(event) => setValue(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>{say("roles.cancel")}</Button>
            <Button writes type="submit" disabled={!value.trim()}>{say("roles.renameAction")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PanelSkeleton({ onClose, say }: { onClose: () => void; say: Say }) {
  return (
    <>
      <RecordPanelHeader mark={<Skeleton className="size-11 rounded-control" />} title={<Skeleton className="h-6 w-32" />} onClose={onClose} closeLabel={say("roles.panel.close")} />
      <RecordPanelBody>
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-10 w-56" />
        {[0, 1, 2, 3].map((line) => <Skeleton key={line} className="h-7 w-full" />)}
      </RecordPanelBody>
    </>
  );
}

/**
 * One role, opened over the roles table (B-656): who has it and what they may do, as sentences whose words are the
 * choices. Edits preview in the table's column through `onPreview` until they're saved or undone.
 */
export function RolePanel({
  roleId,
  section,
  onClose,
  onPreview,
}: {
  roleId: string;
  section: FusionSettingsSection;
  onClose: () => void;
  onPreview: (cells: Cells | null) => void;
}) {
  const say = useSettingsSay();
  const failure = useSaveFailure();
  const router = useRouter();
  const role = useRole(roleId);
  const save = useSaveRole(roleId);
  const remove = useDeleteRole(roleId, { onSuccess: onClose });
  const { values, names } = useRuleValues();
  const detail = role.data;
  useBreadcrumbLabel(roleId, detail?.role.name);
  const editable = section.access === "manage" && Boolean(detail) && !detail!.role.isAdministrators && !detail!.role.isLocked;

  const saved = useMemo(() => (detail ? draftOf(detail) : null), [detail]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [flash, setFlash] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { user } = useAuth();
  const [opening, setOpening] = useState(false);
  const [seeAsFailed, setSeeAsFailed] = useState(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setDraft(saved), [saved]);
  useEffect(() => {
    if (detail?.role.isAdministrators) router.replace(ADMINISTRATORS_PATH);
  }, [detail?.role.isAdministrators, router]);
  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
  }, []);
  const moved = draft && saved ? changedAreas(saved.cells, draft.cells) : [];
  useEffect(() => {
    onPreview(moved.length && draft ? draft.cells : null);
  }, [moved.length, draft, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);

  if (role.error && !detail) {
    return (
      <RecordPanel>
        <RecordPanelHeader mark={<RecordPanelMark><Users /></RecordPanelMark>} eyebrow={say("roles.panel.eyebrow")} title={say("roles.title")} onClose={onClose} closeLabel={say("roles.panel.close")} />
        <RecordPanelBody>
          <PageFailure error={role.error} onRetry={() => void role.refetch()} headingLevel={2} />
        </RecordPanelBody>
      </RecordPanel>
    );
  }
  if (!detail || !draft || !saved) {
    return (
      <RecordPanel>
        <PanelSkeleton onClose={onClose} say={say} />
      </RecordPanel>
    );
  }

  const areas = detail.areas;
  const holdersChanged = holdersKey(draft) !== holdersKey(saved);
  const changes = moved.length + (holdersChanged ? 1 : 0) + (draft.name !== saved.name ? 1 : 0);
  const update = (change: Partial<Draft>) => setDraft((current) => (current ? { ...current, ...change } : current));
  const changeCell = (cell: RoleCellDto) => {
    const next = setCell(areas, draft.cells, cell);
    const linked = changedAreas(draft.cells, next).filter((id) => id !== cell.areaId);
    update({ cells: next });
    if (linked.length) {
      setFlash(new Set(linked));
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(new Set()), 1600);
    }
  };
  const stale = save.error instanceof ApiError && save.error.status === 409;
  const chosen = draft.holderKind === "everyone" ? [] : draft.chosen;
  // Who it will reach once saved: the people chosen, plus today's holders by rule while the rule stands. A new rule
  // or kind is counted by the server, so the button then just says Save.
  const chosenPeople = chosen.map(personKey);
  const ruleStands = draft.holderKind === detail.role.holderKind && JSON.stringify(draft.conditions) === JSON.stringify(saved.conditions);
  const holding =
    draft.holderKind === "chosen"
      ? chosenPeople.length
      : ruleStands
        ? new Set([...detail.holders.filter((holder) => holder.byRule).map(personKey), ...chosenPeople]).size
        : 0;
  const submit = () =>
    save.mutate({
      version: detail.role.version,
      input: {
        name: draft.name,
        description: detail.role.description,
        cells: cellsToSave(areas, draft.cells),
        holderKind: draft.holderKind,
        conditions: draft.holderKind === "rule" ? draft.conditions : [],
        chosenUserIds: chosen.filter((person) => !person.invited).map((person) => person.userId),
        chosenInvitedEmployeeIds: chosen.filter((person) => person.invited && person.employeeId).map((person) => person.employeeId!),
      },
    });

  // See Fusion as one of the role's holders, never yourself. Administrators only; the server decides and records it.
  const seeAs = canManageTenantAdministration(user)
    ? detail.holders.find((holder) => holder.userId !== NO_ACCOUNT && holder.employeeId && holder.userId !== user?.userId) ?? null
    : null;
  const custom = editable && !detail.role.isBuiltIn;
  const menu =
    seeAs || custom ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={say("roles.more")}>
            <MoreHorizontal aria-hidden className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {seeAs ? (
            <DropdownMenuItem
              disabled={opening}
              onSelect={() => {
                setOpening(true);
                setSeeAsFailed(false);
                startViewAs(seeAs.userId, `/core/settings/roles?role=${roleId}`).catch(() => {
                  setOpening(false);
                  setSeeAsFailed(true);
                });
              }}
            >
              {say("roles.seeAs", { name: seeAs.name })}
            </DropdownMenuItem>
          ) : null}
          {custom ? <DropdownMenuItem onSelect={() => setRenaming(true)}>{say("roles.rename")}</DropdownMenuItem> : null}
          {custom ? <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>{say("roles.delete")}</DropdownMenuItem> : null}
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  const allowed = GROUPS.flatMap((group) => areas.filter((area) => area.group === group && !area.administratorsOnly));
  const can = allowed.filter((area) => cellOf(draft.cells, area.id).level !== "none");
  const cannot = allowed.filter((area) => cellOf(draft.cells, area.id).level === "none");
  const locked = areas.filter((area) => area.administratorsOnly);

  return (
    <RecordPanel aria-label={draft.name}>
      <RecordPanelHeader
        mark={<RecordPanelMark><Shield /></RecordPanelMark>}
        eyebrow={say("roles.panel.eyebrow")}
        title={<span className="text-2xl">{draft.name}</span>}
        onClose={onClose}
        closeLabel={say("roles.panel.close")}
      />
      <RecordPanelBody className="gap-6">
        <WhoHasIt detail={detail} draft={draft} saved={saved} editable={editable} values={values} names={names} onChange={update} say={say} />

        <section aria-label={say("roles.whatItCanDo", { role: draft.name })} className="grid gap-3 border-t border-border pt-6">
          <h3 className="type-section-title">
            {say("roles.panel.theyCan")}
          </h3>
          {can.length ? (
            <ul className="grid gap-1">
              {can.map((area) => (
                <AreaSentence
                  key={area.id}
                  area={area}
                  cell={cellOf(draft.cells, area.id)}
                  before={cellOf(saved.cells, area.id)}
                  role={draft.name}
                  editable={editable}
                  flash={flash.has(area.id)}
                  onChange={changeCell}
                  say={say}
                />
              ))}
            </ul>
          ) : (
            <p className="type-body text-muted-foreground">{say("roles.list.noAccess")}</p>
          )}
          {cannot.length ? (
            <div className="grid gap-2 pt-2">
              <h4 className="type-label text-foreground">{say("roles.panel.cannot")}</h4>
              <ul className="grid gap-0.5 rounded-control bg-inlay p-1.5">
                {cannot.map((area) => (
                  <li key={area.id}>
                    {editable ? (
                      <button
                        type="button"
                        className={ADD_ROW}
                        onClick={() => {
                          const level = levelsOf(area).find((candidate) => candidate !== "none")!;
                          const reaches = reachesOf(area, level);
                          changeCell({ areaId: area.id, level, reach: reaches[0] ?? null });
                        }}
                      >
                        <AddMark />
                        {say(`roles.areas.${area.id}.label`)}
                      </button>
                    ) : (
                      <span className="flex h-12 items-center px-2.5 type-body text-foreground">{say(`roles.areas.${area.id}.label`)}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {locked.length ? (
            <p className="flex items-center gap-1.5 pt-1 type-meta text-muted-foreground">
              <Lock aria-hidden className="size-3.5" />
              {say("roles.lockedAreas", { areas: locked.map((area) => say(`roles.areas.${area.id}.label`)).join(", ") })}
            </p>
          ) : null}
        </section>

        {seeAsFailed ? <p role="alert" className="type-body text-destructive">{say("roles.seeAsFailed")}</p> : null}
        {save.error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 type-body text-destructive">
            {stale ? say("roles.stale") : failure(save.error, say("roles.notSaved"))}
            {stale ? (
              <Button variant="outline" size="sm" onClick={() => { save.reset(); void role.refetch(); }}>
                {say("roles.reload")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </RecordPanelBody>

      {editable || menu || section.access !== "manage" ? (
        <RecordPanelFooter>
          {menu}
          {section.access !== "manage" ? <ViewOnlyBadge /> : null}
          {editable ? (
            <>
              <span className="ms-auto type-meta text-muted-foreground tabular-nums">
                {changes ? say("roles.panel.changes", { count: changes }) : null}
              </span>
              {changes ? (
                <Button variant="ghost" disabled={save.isLoading} onClick={() => { save.reset(); setDraft(saved); }}>
                  {say("roles.panel.undo")}
                </Button>
              ) : null}
              <Button pending={save.isLoading} writes disabled={!changes || save.isLoading || (draft.holderKind === "rule" && draft.conditions.length === 0)} onClick={submit}>
                {save.isLoading ? say("roles.saving") : say("roles.panel.saveFor", { count: holding })}
              </Button>
            </>
          ) : null}
        </RecordPanelFooter>
      ) : null}

      {editable ? (
        <>
          <RenameDialog open={renaming} name={draft.name} onOpenChange={setRenaming} onRename={(name) => update({ name })} say={say} />
          <AlertDialog open={deleting} onOpenChange={setDeleting}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{say("roles.deleteTitle", { role: draft.name })}</AlertDialogTitle>
                <AlertDialogDescription>{say("roles.deleteBody", { count: holding })}</AlertDialogDescription>
              </AlertDialogHeader>
              {remove.error ? <p role="alert" className="type-meta text-destructive">{failure(remove.error, say("roles.notDeleted"))}</p> : null}
              <AlertDialogFooter>
                <AlertDialogCancel>{say("roles.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  pending={remove.isLoading}
                  onClick={(event) => {
                    event.preventDefault();
                    remove.mutate();
                  }}
                >
                  {say("roles.delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}
    </RecordPanel>
  );
}
