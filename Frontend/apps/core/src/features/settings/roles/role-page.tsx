"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, ChevronDown, Lock, MoreHorizontal, Plus, X } from "@repo/ds/icons";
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
import { Segmented } from "@repo/ds/choice";
import { canManageTenantAdministration, startViewAs, useAuth, PageFailure } from "@repo/auth";
import { LastChange, ViewOnlyBadge } from "@repo/ds/shell";
import { useDeleteRole, useRole, useRoleCandidates, useSaveRole } from "@/features/settings/api/use-core-access";
import { useSaveFailure, useSettingsSay, type Say } from "@/features/settings/say";
import { useBreadcrumbLabel } from "@repo/ds/shell";
import { cellOf, cellsToSave, changedAreas, levelsOf, reachesOf, setCell, toCells, type Cells } from "./role-model";
import { ADMINISTRATORS_PATH } from "./paths";
import { useRuleValues, type RuleValue, type RuleValues } from "./role-words";
import { PersonFace } from "../../people/components/workforce-ui";

const GROUPS = ["core", "performance", "company"] as const;
const KINDS: RoleConditionKind[] = ["department", "job", "place", "unit"];
const FACES = 8;

/** Someone chosen by name: an account, or someone only invited (D-137) whose role starts when they join. */
interface ChosenPerson {
  userId: string;
  employeeId: string | null;
  name: string;
  invited: boolean;
}

const keyOf = (person: { userId: string; employeeId: string | null; invited: boolean }) =>
  person.invited ? `invited:${person.employeeId}` : person.userId;

/** What one save sends, kept as the page's draft. */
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

function sameDraft(a: Draft, b: Draft, areas: RoleAreaDto[]): boolean {
  const key = (draft: Draft) =>
    JSON.stringify({
      name: draft.name,
      cells: cellsToSave(areas, draft.cells),
      holderKind: draft.holderKind,
      conditions: [...draft.conditions].map((condition) => `${condition.kind}:${condition.targetId}`).sort(),
      chosen: draft.chosen.map(keyOf).sort(),
    });
  return key(a) === key(b);
}

// The drawing's chip language (B-216): picks are 30px, condition chips and add buttons 32px, both plain-rounded
// below the radius roles.
// eslint-disable-next-line no-restricted-syntax -- the drawing's pick radius
const PICK = "inline-flex h-[30px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[10px] border border-border bg-inlay ps-2.5 pe-[9px]";
// eslint-disable-next-line no-restricted-syntax -- the drawing's condition chip radius
const CHIP = "inline-flex h-8 max-w-full items-stretch overflow-hidden rounded-[11px] border border-border bg-inlay type-control text-foreground";
// eslint-disable-next-line no-restricted-syntax -- the drawing's add button radius
const ADD = "inline-flex h-8 shrink-0 items-center gap-[5px] rounded-[11px] border border-dashed border-input px-2.5 type-control text-muted-foreground outline-none transition-colors hover:border-ring hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-expanded:text-foreground";
const SEGMENT = "inline-flex min-w-0 items-center gap-1.5 border-s border-border px-2.5 first:border-s-0";

function Pick({
  label,
  value,
  shown,
  options,
  onChange,
  flash,
}: {
  label: string;
  value: string;
  /** What the pick reads when it differs from the option's menu label. */
  shown?: string;
  /** A line under an option's label in the menu, saying what it means. */
  options: { value: string; label: string; detail?: string }[];
  onChange: (value: string) => void;
  flash?: boolean;
}) {
  const current = shown ?? options.find((option) => option.value === value)?.label ?? value;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        className={cn(
          PICK,
          "type-control-strong text-foreground outline-none transition-colors hover:border-input focus-visible:ring-2 focus-visible:ring-ring aria-expanded:border-input",
          flash && "animate-pick-flash"
        )}
      >
        {current}
        <ChevronDown aria-hidden className="size-[13px] text-muted-foreground" />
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

// ── What it can do: a track per area ──

function Track({
  area,
  cell,
  role,
  editable,
  flash,
  onChange,
  say,
}: {
  area: RoleAreaDto;
  cell: RoleCellDto;
  role: string;
  editable: boolean;
  flash: boolean;
  onChange: (cell: RoleCellDto) => void;
  say: Say;
}) {
  const label = say(`roles.areas.${area.id}.label`);
  const what = say(`roles.areas.${area.id}.what`);
  const reaches = reachesOf(area, cell.level);
  const chooseLevel = (level: RoleLevel) => {
    const options = reachesOf(area, level);
    const reach = options.length === 0 ? null : options.includes(cell.reach as RoleReach) ? cell.reach : options[options.length - 1]!;
    onChange({ areaId: area.id, level, reach });
  };

  return (
    <div className={cn("grid content-start gap-2.5 rounded-control bg-inlay px-4 py-3.5", flash && "animate-pick-flash")}>
      <div className="flex min-h-[30px] flex-wrap items-center gap-2">
        <b className="type-label text-foreground">{label}</b>
        {cell.level !== "none" && cell.reach ? (
          <span className="ms-auto flex items-center gap-1.5 type-meta">
            <span className="text-muted-foreground">{say("roles.for")}</span>
            {editable && reaches.length > 1 ? (
              <Pick
                label={say("roles.reachOf", { what })}
                value={cell.reach}
                options={reaches.map((reach) => ({
                  value: reach,
                  label: say(`roles.reaches.${reach}`),
                  detail: say(`roles.reachDetails.${reach}`),
                }))}
                onChange={(reach) => onChange({ ...cell, reach: reach as RoleReach })}
              />
            ) : (
              <span className={cn(PICK, "type-control-strong text-foreground")}>{say(`roles.reaches.${cell.reach}`)}</span>
            )}
          </span>
        ) : null}
      </div>
      <Segmented<RoleLevel>
        tone="quiet"
        size="sm"
        label={say("roles.levelOf", { role, what })}
        value={cell.level}
        disabled={!editable}
        className="justify-self-start bg-card"
        options={levelsOf(area).map((level) => ({ value: level, label: say(`roles.levels.${level}`) }))}
        onChange={chooseLevel}
      />
    </div>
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
  if (!editable) return <span className={SEGMENT}>{shown}</span>;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={say("roles.addValue", { kind: kindWord })}
        className={cn(SEGMENT, "outline-none hover:bg-card focus-visible:bg-card aria-expanded:bg-card")}
      >
        {shown}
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

function RemoveSegment({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onRemove}
      className="inline-flex items-center border-s border-border px-2 text-muted-foreground outline-none hover:bg-card hover:text-foreground focus-visible:bg-card"
    >
      <X aria-hidden className="size-[13px]" />
    </button>
  );
}

/** "+ Someone": people who sign in, and people only invited, whose role starts when they join. */
function PersonPicker({ taken, onPick, say }: { taken: Set<string>; onPick: (person: ChosenPerson) => void; say: Say }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const candidates = useRoleCandidates(search, open);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={ADD}>
        <Plus aria-hidden className="size-[13px]" />
        {say("roles.someone")}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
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
                  <span className="truncate">{candidate.name}</span>
                  <span className="ms-auto truncate type-meta text-muted-foreground">
                    {candidate.invited ? say("roles.invitedStarts") : candidate.email}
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

const HOLDER_KINDS = ["everyone", "team", "rule", "chosen"] as const;

/** Who has it, as one full-width band (D-136): the rule as a sentence with its faces, then the people added by name. */
function WhoHasIt({
  detail,
  draft,
  editable,
  dirtyHolders,
  values,
  names,
  onChange,
  say,
}: {
  detail: RoleDetailDto;
  draft: Draft;
  editable: boolean;
  dirtyHolders: boolean;
  values: RuleValues;
  names: Map<string, string>;
  onChange: (change: Partial<Draft>) => void;
  say: Say;
}) {
  const [showAll, setShowAll] = useState(false);
  const kindsInRule = KINDS.filter((kind) => draft.conditions.some((condition) => condition.kind === kind));
  const holding = detail.holders.filter((holder) => !holder.invited);
  const taken = new Set(draft.chosen.map(keyOf));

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

  const kindPick = editable ? (
    <Pick
      label={say("roles.holderKind", { kind: say(`roles.holders.${draft.holderKind}`) })}
      value={draft.holderKind}
      options={HOLDER_KINDS.map((kind) => ({ value: kind, label: say(`roles.holders.${kind}`) }))}
      onChange={(kind) => setKind(kind as RoleHolderKind)}
    />
  ) : (
    <span className={cn(PICK, "type-control-strong text-foreground")}>{say(`roles.holders.${draft.holderKind}`)}</span>
  );

  const rule = draft.holderKind === "rule" ? (
    <>
      {kindsInRule.map((kind, index) => {
        const inKind = draft.conditions.filter((condition) => condition.kind === kind).map((condition) => condition.targetId);
        const kindName = say(`roles.conditionKinds.${kind}`);
        return (
          <span key={kind} className="inline-flex max-w-full items-center gap-2">
            {index > 0 ? <span className="type-control text-muted-foreground">{say("roles.and")}</span> : null}
            <span className={CHIP}>
              <span className={cn(SEGMENT, "text-muted-foreground")}>{kindName}</span>
              <span className={cn(SEGMENT, "text-muted-foreground")}>{say("roles.is")}</span>
              <ValueToggle kind={kind} values={values[kind]} chosen={inKind} editable={editable} names={names} onToggle={(id) => toggleValue(kind, id)} say={say} />
              {editable ? (
                <RemoveSegment
                  label={say("roles.remove", { name: kindName })}
                  onRemove={() => onChange({ conditions: draft.conditions.filter((condition) => condition.kind !== kind) })}
                />
              ) : null}
            </span>
          </span>
        );
      })}
      {editable && kindsInRule.length < KINDS.length ? (
        <DropdownMenu>
          <DropdownMenuTrigger className={ADD}>
            <Plus aria-hidden className="size-[13px]" />
            {say("roles.condition")}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {KINDS.filter((kind) => !kindsInRule.includes(kind)).map((kind) => (
              <ValueMenu key={kind} kind={kind} values={values[kind]} say={say}
                onPick={(targetId) => onChange({ conditions: [...draft.conditions, { kind, targetId }] })} />
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </>
  ) : null;

  const more = holding.length - FACES;
  const faces = holding.length ? (
    <span className={cn("flex items-center gap-2", dirtyHolders && "opacity-60")}>
      <span className="flex">
        {holding.slice(0, FACES).map((holder, index) => (
          <PersonFace key={holder.userId} employeeId={holder.employeeId} name={holder.name} size="sm" className={cn("size-7 text-[10px] ring-2 ring-card", index > 0 && "-ms-2")} />
        ))}
      </span>
      <button
        type="button"
        aria-expanded={showAll}
        onClick={() => setShowAll((value) => !value)}
        className="rounded-control-sm type-meta text-muted-foreground tabular-nums outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {showAll ? say("roles.hideThem") : more > 0 ? say("roles.andMore", { count: more }) : say("roles.showThem")}
      </button>
    </span>
  ) : null;

  return (
    <section aria-labelledby="role-holders" className="grid gap-3.5 rounded-surface bg-card px-[22px] py-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="role-holders" className="type-section-title">{say("roles.whoHasIt")}</h2>
        <span className="ms-auto type-meta text-muted-foreground tabular-nums">
          {dirtyHolders ? say("roles.updatesOnSave") : say("roles.peopleToday", { count: holding.length })}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 type-body">
        {kindPick}
        {rule}
        <span className="text-foreground">{say("roles.hasIt")}</span>
        {faces}
      </div>

      {draft.holderKind !== "everyone" && (editable || draft.chosen.length > 0) ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="type-meta text-muted-foreground">{draft.holderKind === "chosen" ? say("roles.byName") : say("roles.also")}</span>
          {draft.chosen.map((person) => (
            <span key={keyOf(person)} className={CHIP}>
              <span className={SEGMENT}>
                <PersonFace employeeId={person.employeeId} name={person.name} size="xs" className="size-5" />
                <b className="truncate font-semibold">{person.name}</b>
                {person.invited ? <span className="truncate type-meta text-muted-foreground">{say("roles.invitedStarts")}</span> : null}
              </span>
              {editable ? (
                <RemoveSegment
                  label={say("roles.remove", { name: person.name })}
                  onRemove={() => onChange({ chosen: draft.chosen.filter((item) => keyOf(item) !== keyOf(person)) })}
                />
              ) : null}
            </span>
          ))}
          {editable ? <PersonPicker taken={taken} say={say} onPick={(person) => onChange({ chosen: [...draft.chosen, person] })} /> : null}
        </div>
      ) : null}

      {showAll ? (
        <ul className="grid gap-x-6 gap-y-2 border-t border-border pt-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {holding.map((holder) => (
            <li key={holder.userId} className="flex min-w-0 items-center gap-2">
              <PersonFace employeeId={holder.employeeId} name={holder.name} size="xs" />
              <span className="truncate type-body text-foreground">{holder.name}</span>
              <span className="ms-auto shrink-0 type-meta text-muted-foreground">
                {[holder.byRule ? say("roles.byRule") : null, holder.isChosen ? say("roles.chosenTag") : null].filter(Boolean).join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

// ── The page ──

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

function Frame({ back, title, meta, aside, children }: { back: string; title: ReactNode; meta?: ReactNode; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-6 pt-8 pb-16">
      <Link href="/settings/roles" className="mb-3 inline-flex items-center gap-1.5 rounded-control-sm type-meta text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <ArrowLeft aria-hidden className="size-3.5 rtl:rotate-180" />
        {back}
      </Link>
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <h1 className="type-page-title">{title}</h1>
          {meta}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 pt-2">{aside}</div>
      </header>
      {children}
    </div>
  );
}

function RoleEditor({ roleId, section }: { roleId: string; section: FusionSettingsSection }) {
  const say = useSettingsSay();
  const failure = useSaveFailure();
  const router = useRouter();
  const role = useRole(roleId);
  const save = useSaveRole(roleId);
  const remove = useDeleteRole(roleId, { onSuccess: () => router.push("/settings/roles") });
  const { values, names } = useRuleValues();
  const detail = role.data;
  useBreadcrumbLabel(roleId, detail ? (detail.role.isAdministrators ? say("roles.administrators.name") : detail.role.name) : undefined);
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

  useEffect(() => {
    setDraft(saved);
  }, [saved]);
  useEffect(() => {
    if (detail?.role.isAdministrators) router.replace(ADMINISTRATORS_PATH);
  }, [detail?.role.isAdministrators, router]);
  useEffect(() => () => {
    if (flashTimer.current) clearTimeout(flashTimer.current);
  }, []);

  if (role.error && !detail) {
    return (
      <PageFailure
        error={role.error}
        onRetry={() => void role.refetch()}
        back={{ href: "/core/settings/roles", label: say("roles.title") }}
      />
    );
  }

  if (!detail || !draft || !saved) {
    return (
      <Frame back={say("roles.back")} title={<Skeleton className="h-9 w-48" />}>
        <div className="grid gap-5">
          <Skeleton className="h-36 w-full rounded-surface" />
          <Skeleton className="h-[26rem] w-full rounded-surface" />
        </div>
      </Frame>
    );
  }

  const areas = detail.areas;
  const roleName = draft.name;
  const dirty = !sameDraft(draft, saved, areas);
  const dirtyHolders =
    draft.holderKind !== saved.holderKind
    || JSON.stringify(draft.conditions) !== JSON.stringify(saved.conditions)
    || JSON.stringify(draft.chosen.map(keyOf)) !== JSON.stringify(saved.chosen.map(keyOf));
  const update = (change: Partial<Draft>) => setDraft((current) => (current ? { ...current, ...change } : current));
  const changeCell = (cell: RoleCellDto) => {
    const next = setCell(areas, draft.cells, cell);
    const moved = changedAreas(draft.cells, next).filter((id) => id !== cell.areaId);
    update({ cells: next });
    if (moved.length) {
      setFlash(new Set(moved));
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlash(new Set()), 1600);
    }
  };
  const stale = save.error instanceof ApiError && save.error.status === 409;
  const chosen = draft.holderKind === "everyone" ? [] : draft.chosen;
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
    ? detail.holders.find((holder) => !holder.invited && holder.employeeId && holder.userId !== user?.userId) ?? null
    : null;
  const seeAsItem = seeAs ? (
    <DropdownMenuItem
      disabled={opening}
      onSelect={() => {
        setOpening(true);
        setSeeAsFailed(false);
        startViewAs(seeAs.userId, `/core/settings/roles/${roleId}`).catch(() => {
          setOpening(false);
          setSeeAsFailed(true);
        });
      }}
    >
      {say("roles.seeAs", { name: seeAs.name })}
    </DropdownMenuItem>
  ) : null;
  const custom = editable && !detail.role.isBuiltIn;
  const menu =
    seeAsItem || custom ? (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={say("roles.more")}>
            <MoreHorizontal aria-hidden className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {seeAsItem}
          {custom ? <DropdownMenuItem onSelect={() => setRenaming(true)}>{say("roles.rename")}</DropdownMenuItem> : null}
          {custom ? <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(true)}>{say("roles.delete")}</DropdownMenuItem> : null}
        </DropdownMenuContent>
      </DropdownMenu>
    ) : null;

  const actions = editable ? (
    <>
      {dirty ? <span className="type-meta text-muted-foreground">{say("roles.unsaved")}</span> : null}
      {dirty ? (
        <Button variant="ghost" disabled={save.isLoading} onClick={() => { save.reset(); setDraft(saved); }}>
          {say("roles.discard")}
        </Button>
      ) : null}
      <Button disabled={!dirty || save.isLoading || (draft.holderKind === "rule" && draft.conditions.length === 0)} onClick={submit}>
        {save.isLoading ? say("roles.saving") : say("roles.save")}
      </Button>
      {menu}
    </>
  ) : (
    <>
      {section.access !== "manage" ? <ViewOnlyBadge /> : null}
      {menu}
    </>
  );

  const tracks = GROUPS.flatMap((group) => areas.filter((area) => area.group === group && !area.administratorsOnly));
  const locked = areas.filter((area) => area.administratorsOnly);

  return (
    <Frame
      back={say("roles.back")}
      title={roleName}
      meta={section.lastChange ? <LastChange change={section.lastChange} /> : null}
      aside={actions}
    >
      {seeAsFailed ? <p role="alert" className="-mt-4 mb-6 type-body text-destructive">{say("roles.seeAsFailed")}</p> : null}
      {save.error ? (
        <div role="alert" className="-mt-4 mb-6 flex flex-wrap items-center gap-3 type-body text-destructive">
          {stale ? say("roles.stale") : failure(save.error, say("roles.notSaved"))}
          {stale ? (
            <Button variant="outline" size="sm" onClick={() => { save.reset(); void role.refetch(); }}>
              {say("roles.reload")}
            </Button>
          ) : null}
        </div>
      ) : null}

      {detail.role.isAdministrators ? null : (
        <div className="grid gap-5">
          <WhoHasIt
            detail={detail}
            draft={draft}
            editable={editable}
            dirtyHolders={dirtyHolders}
            values={values}
            names={names}
            onChange={update}
            say={say}
          />
          <section aria-labelledby="role-areas" className="grid gap-4 rounded-surface bg-card px-[22px] py-5">
            <h2 id="role-areas" className="type-section-title">{say("roles.whatItCanDo", { role: roleName })}</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {tracks.map((area) => (
                <Track
                  key={area.id}
                  area={area}
                  cell={cellOf(draft.cells, area.id)}
                  role={roleName}
                  editable={editable}
                  flash={flash.has(area.id)}
                  onChange={changeCell}
                  say={say}
                />
              ))}
            </div>
            {locked.length ? (
              <p className="flex items-center gap-1.5 type-meta text-muted-foreground">
                <Lock aria-hidden className="size-3.5" />
                {say("roles.lockedAreas", { areas: locked.map((area) => say(`roles.areas.${area.id}.label`)).join(", ") })}
              </p>
            ) : null}
          </section>
        </div>
      )}

      {editable ? (
        <>
          <RenameDialog open={renaming} name={draft.name} onOpenChange={setRenaming} onRename={(name) => update({ name })} say={say} />
          <AlertDialog open={deleting} onOpenChange={setDeleting}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{say("roles.deleteTitle", { role: draft.name })}</AlertDialogTitle>
                <AlertDialogDescription>{say("roles.deleteBody", { count: detail.holders.filter((holder) => !holder.invited).length })}</AlertDialogDescription>
              </AlertDialogHeader>
              {remove.error ? <p role="alert" className="type-meta text-destructive">{failure(remove.error, say("roles.notDeleted"))}</p> : null}
              <AlertDialogFooter>
                <AlertDialogCancel>{say("roles.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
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
    </Frame>
  );
}

/** Settings › Roles › one role (D-136): who has it on top, then each area as a track of its levels and whose records. */
export function RolePage({ roleId, section }: { roleId: string; section: FusionSettingsSection }) {
  return <RoleEditor roleId={roleId} section={section} />;
}
