"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, ArrowRight, Briefcase, CalendarDays, Clock, Copy, Crosshair, Mail, MapPin, MoreHorizontal, Pencil, UserRoundPlus, X } from "@repo/ds/icons";
import type { OrgChartOpenRoleDto, OrgChartPersonDto, WorkforceChangeDto } from "@repo/api";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Spinner, cn } from "@repo/ds";
import { RecordPanel, RecordPanelBody, RecordPanelGroup, recordPanelFloating } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import { CancelChangeDialog, changeDay, useDescribeChange } from "@/features/people/changes/coming-up";
import { chainOf, isPlaceholder, parentOf, sizeOf } from "../model/org-chart-model";
import { DivisionMark, Happening, OrgAvatar, type CardContext } from "./org-chart-cards";

/** The panel's width, and the room it takes from the stage with its step in from the edge. */
export const PANEL_WIDTH = 392;
export const PANEL_ROOM = PANEL_WIDTH + 12;

const FACES = 14;

/** The one side panel of the chart: a person, an open role or a unit, each from the same parts. */
export function ChartPanel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <RecordPanel data-oc-overlay data-oc-panel aria-label={label} style={{ width: PANEL_WIDTH }}
      className={cn(recordPanelFloating, "border-0 animate-in fade-in-0 slide-in-from-right-6 duration-300")}>
      {children}
    </RecordPanel>
  );
}

export function PanelHead({ mark, title, line, onClose, children }: {
  mark: ReactNode;
  title: string;
  line?: string | null;
  onClose: () => void;
  /** What you can do, under the name. */
  children?: ReactNode;
}) {
  const t = useTranslations("orgChart.panel");
  return (
    <header className="relative grid gap-[18px] px-[22px] pt-[22px] pb-5">
      <div className="flex items-center gap-4 pe-7">
        {mark}
        <div className="grid min-w-0 gap-0.5">
          <h2 className="font-editorial text-[23px] leading-[1.2] font-semibold text-pretty">{title}</h2>
          {line ? <p className="text-[14.5px] text-pretty">{line}</p> : null}
        </div>
      </div>
      {children}
      <Button type="button" variant="ghost" size="icon-sm" aria-label={t("close")} onClick={onClose} className="absolute end-3 top-3"><X className="size-4" /></Button>
    </header>
  );
}

export const PanelBody = ({ children }: { children: ReactNode }) => <RecordPanelBody className="gap-[26px] pt-1 pb-20">{children}</RecordPanelBody>;

/** A plain fact with its icon; no label, the fact says what it is. */
export function PanelFact({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-center gap-3 text-sm">
      <span className="grid w-[26px] shrink-0 place-items-center text-primary-ink [&>svg]:size-[18px]">{icon}</span>
      <span className="min-w-0 flex-1 break-words">{children}</span>
    </li>
  );
}

/** Someone's face as a way to them. */
function FaceButton({ id, size, ctx, onPick }: { id: string; size: number; ctx: CardContext; onPick: (id: string) => void }) {
  const name = ctx.tree.people.get(id)?.displayName;
  return (
    <button type="button" title={name} aria-label={name} onClick={() => onPick(id)}
      className="rounded-full outline-none transition-[scale] hover:scale-112 focus-visible:ring-2 focus-visible:ring-ring">
      <OrgAvatar id={id} size={size} ctx={ctx} />
    </button>
  );
}

export function FaceRow({ ids, count = ids.length, max = FACES, ctx, onPick, onMore }: {
  ids: string[];
  /** Everyone there is, when some aren't loaded. */
  count?: number;
  max?: number;
  ctx: CardContext;
  onPick: (id: string) => void;
  /** Opens the rest on the chart. */
  onMore?: () => void;
}) {
  const t = useTranslations("orgChart.panel");
  // The first with a photo, so the row reads as people; one place goes to the count when they don't all fit.
  const sorted = [...ids].sort((a, b) => Number(!ctx.tree.people.get(a)?.photoUrl) - Number(!ctx.tree.people.get(b)?.photoUrl));
  const shown = count > max ? sorted.slice(0, max - 1) : sorted;
  const rest = count - shown.length;
  return (
    <div className="flex flex-wrap gap-[9px]">
      {shown.map((id) => <FaceButton key={id} id={id} size={42} ctx={ctx} onPick={onPick} />)}
      {rest > 0 ? (
        <button type="button" disabled={!onMore} aria-label={t("restOfTeam", { count: rest })} onClick={onMore}
          className="grid size-[42px] place-items-center rounded-full bg-inlay text-sm font-semibold outline-none enabled:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
          +{rest}
        </button>
      ) : null}
    </div>
  );
}

/** The managers above someone, on one line down to theirs. */
function Upward({ chain, ctx, onPick }: { chain: string[]; ctx: CardContext; onPick: (id: string) => void }) {
  return (
    <div className="relative grid gap-0.5">
      {chain.length > 1 ? <span aria-hidden className="absolute start-[22px] top-6 bottom-8 w-[1.5px] bg-border" /> : null}
      {chain.map((id, index) => {
        const person = ctx.tree.people.get(id)!;
        const last = index === chain.length - 1;
        return (
          <button key={id} type="button" onClick={() => onPick(id)}
            className="relative -ms-2 flex min-w-0 items-center gap-3 rounded-control px-2 py-[5px] text-start outline-none hover:bg-inlay focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid w-[46px] shrink-0 place-items-center"><OrgAvatar id={id} size={last ? 46 : 32} ctx={ctx} /></span>
            <span className="grid min-w-0">
              <b className="truncate text-sm font-semibold">{person.displayName}</b>
              {last && person.jobTitle ? <span className="truncate text-[13px]">{person.jobTitle}</span> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Something about to happen to someone, on its own tint: where they go, when, and what you can do about it. */
function Ahead({ person, to, says, ctx, children }: { person: OrgChartPersonDto; to?: string | null; says: string; ctx: CardContext; children?: ReactNode }) {
  return (
    <section className="grid gap-3 rounded-surface bg-primary-tint px-4 py-[15px]">
      <div className="flex min-w-0 items-center gap-2.5 text-sm font-semibold">
        {to && ctx.tree.people.has(to) ? (
          <>
            <OrgAvatar id={person.employeeKey} size={40} ctx={ctx} />
            <ArrowRight aria-hidden className="size-4 shrink-0 rtl:rotate-180" />
            <OrgAvatar id={to} size={40} ctx={ctx} />
          </>
        ) : null}
        <span className="min-w-0 text-pretty">{says}</span>
      </div>
      {children}
    </section>
  );
}

function ComingChange({ change, person, canChange, ctx, onEdit, onSeeDay }: {
  change: WorkforceChangeDto;
  person: OrgChartPersonDto;
  canChange: boolean;
  ctx: CardContext;
  onEdit: (change: WorkforceChangeDto) => void;
  onSeeDay?: (day: string) => void;
}) {
  const t = useTranslations("orgChart.panel");
  const tc = useTranslations("changes.coming");
  const format = useFormat();
  const describe = useDescribeChange();
  const [cancelling, setCancelling] = useState(false);
  const leave = change.kind === "Leave";
  const canEdit = canChange && change.canEdit && (leave || change.canCancel);
  const canCancel = canChange && change.canCancel;
  const day = changeDay(change);
  return (
    <Ahead person={person} to={change.details.managerChanged ? change.details.managerTo?.employeeKey : null} says={describe(change)} ctx={ctx}>
      <div className="flex min-h-8 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="font-medium">{format.date(day, { weekday: true })}</span>
        {onSeeDay && change.status !== "InEffect" ? (
          <Button type="button" variant="link" size="sm" className="h-8 px-1" onClick={() => onSeeDay(change.effectiveDate)}>{t("seeDay")}</Button>
        ) : null}
        {canEdit || canCancel ? (
          <span className="ms-auto flex">
            {canEdit ? (
              <Button writes type="button" variant="ghost" size="icon-sm" title={leave ? (change.canCancel ? tc("changeLeave") : tc("endEarly")) : tc("edit")}
                aria-label={leave ? (change.canCancel ? tc("changeLeave") : tc("endEarly")) : tc("edit")} onClick={() => onEdit(change)}><Pencil className="size-4" /></Button>
            ) : null}
            {canCancel ? (
              <Button writes type="button" variant="ghost" size="icon-sm" title={leave ? tc("cancelLeave") : tc("cancel")} aria-label={leave ? tc("cancelLeave") : tc("cancel")}
                onClick={() => setCancelling(true)}><X className="size-4" /></Button>
            ) : null}
          </span>
        ) : null}
      </div>
      {cancelling ? <CancelChangeDialog change={change} onClose={() => setCancelling(false)} /> : null}
    </Ahead>
  );
}

export function PersonPanel({
  person, ctx, showCentre, profileHref, coming, canChangeLines, canChangeAll, canAddRole, canInvite, inviting,
  onInvite, onAddRole, onChangeJob, onEdit, onClose, onGoTo, onCentre, onSeeDay, onCopyEmail,
}: {
  person: OrgChartPersonDto;
  ctx: CardContext;
  showCentre: boolean;
  profileHref: string | null;
  /** Their coming changes, to edit or cancel. */
  coming: WorkforceChangeDto[];
  canChangeLines: boolean;
  canChangeAll: boolean;
  canAddRole: boolean;
  /** They aren't in Fusion yet and the viewer may invite them. */
  canInvite: boolean;
  inviting: boolean;
  onInvite: () => void;
  onAddRole: () => void;
  onChangeJob: () => void;
  onEdit: (change: WorkforceChangeDto) => void;
  onClose: () => void;
  onGoTo: (id: string) => void;
  onCentre: (id: string) => void;
  /** Moves the chart to a day; absent where the date can't move. */
  onSeeDay?: (day: string) => void;
  onCopyEmail: (person: OrgChartPersonDto) => void;
}) {
  const t = useTranslations("orgChart.panel");
  const tc = useTranslations("changes");
  const { tree } = ctx;
  const id = person.employeeKey;
  const first = person.displayName.split(" ")[0] ?? person.displayName;
  const chain = chainOf(tree, id);
  const manager = parentOf(tree, id);
  const flag = tree.flags.get(id);
  const people = (of: string) => (tree.kids.get(of) ?? []).filter((kid) => !isPlaceholder(kid) && !tree.ghosts.has(kid));
  const team = people(id);
  const mates = manager ? people(manager).filter((kid) => kid !== id) : [];
  const dotted = person.dottedLineManagerKeys.filter((key) => tree.people.has(key));
  const size = sizeOf(tree, id);
  const direct = Math.max(person.directCount, team.length);
  const { unit } = person;
  return (
    <ChartPanel label={person.displayName}>
      <PanelHead mark={<OrgAvatar id={id} size={76} ctx={ctx} />} title={person.displayName} line={person.jobTitle} onClose={onClose}>
        {canInvite || profileHref || canChangeLines || showCentre || canAddRole ? (
          <div className="flex flex-wrap items-center gap-2">
            {canInvite ? (
              <Button pending={inviting} writes disabled={inviting} onClick={onInvite}>
                {inviting ? <Spinner className="size-4" /> : <UserRoundPlus className="size-4" />}{t("invite", { name: first })}
              </Button>
            ) : null}
            {profileHref ? <Button asChild variant={canInvite ? "outline" : "default"}><Link href={profileHref}>{t("openProfile")}</Link></Button> : null}
            {canChangeLines && !canInvite ? (
              <Button variant="outline" onClick={onChangeJob}><ArrowLeftRight className="size-4" />{canChangeAll ? tc("menu.changeJob") : tc("menu.changeManager")}</Button>
            ) : null}
            {showCentre || canAddRole || (canChangeLines && canInvite) ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label={t("more")}><MoreHorizontal className="size-4" /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {canChangeLines && canInvite ? (
                    <DropdownMenuItem onSelect={onChangeJob}><ArrowLeftRight className="size-4" />{canChangeAll ? tc("menu.changeJob") : tc("menu.changeManager")}</DropdownMenuItem>
                  ) : null}
                  {showCentre ? <DropdownMenuItem onSelect={() => onCentre(id)}><Crosshair className="size-4" />{t("around", { name: first })}</DropdownMenuItem> : null}
                  {canAddRole ? <DropdownMenuItem onSelect={onAddRole}><Briefcase className="size-4" />{t("addRole")}</DropdownMenuItem> : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </div>
        ) : null}
      </PanelHead>
      <PanelBody>
        {flag?.waiting ? (
          <Ahead person={person} to={flag.managerKey} says={t("movesTo", { name: tree.people.get(flag.managerKey ?? "")?.displayName ?? "" })} ctx={ctx}>
            <span className="flex items-center gap-2 text-sm font-medium">
              <Clock aria-hidden className="size-4 text-primary-ink" />{flag.waiting.by ? t("waitingFor", { name: flag.waiting.by }) : t("waiting")}
            </span>
          </Ahead>
        ) : null}
        {coming.map((change) => (
          <ComingChange key={change.id} change={change} person={person} ctx={ctx} onEdit={onEdit} onSeeDay={onSeeDay}
            canChange={change.details.isReportingOnly ? canChangeLines : canChangeAll} />
        ))}
        {!coming.length && !flag?.waiting && (flag || person.leave?.now) ? <div><Happening person={person} tree={tree} /></div> : null}
        {chain.length ? <RecordPanelGroup title={t("reportsTo")}><Upward chain={chain} ctx={ctx} onPick={onGoTo} /></RecordPanelGroup> : null}
        {dotted.length ? <RecordPanelGroup title={t("alsoReportsTo")}>
          {dotted.map((key) => <Upward key={key} chain={[key]} ctx={ctx} onPick={onGoTo} />)}
        </RecordPanelGroup> : null}
        {size ? (
          <RecordPanelGroup title={size > direct ? t("leadsAll", { count: size, direct }) : t("leads", { count: size })}>
            <FaceRow ids={team} count={direct} max={21} ctx={ctx} onPick={onGoTo} onMore={() => onCentre(id)} />
          </RecordPanelGroup>
        ) : null}
        <ul className="grid gap-3">
          {unit ? (
            <PanelFact icon={<DivisionMark tree={tree} person={person} size={26} />}>
              {unit.divisionName && unit.divisionName !== unit.name ? t("unitIn", { unit: unit.name, division: unit.divisionName }) : unit.name}
            </PanelFact>
          ) : null}
          {person.workLocation ? <PanelFact icon={<MapPin />}>{person.workLocation}</PanelFact> : null}
          {person.startYear ? <PanelFact icon={<CalendarDays />}>{t("since", { year: String(person.startYear) })}</PanelFact> : null}
          {person.workEmail ? (
            <PanelFact icon={<Mail />}>
              <button type="button" title={t("copyEmail")} onClick={() => onCopyEmail(person)}
                className="group flex max-w-full items-center gap-2 rounded-control-sm text-start outline-none hover:text-primary-ink focus-visible:ring-2 focus-visible:ring-ring">
                <span className="truncate">{person.workEmail}</span>
                <Copy aria-hidden className="size-4 shrink-0 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
              </button>
            </PanelFact>
          ) : null}
        </ul>
        {mates.length ? (
          <RecordPanelGroup title={t("worksWith")}>
            <FaceRow ids={mates} ctx={ctx} onPick={onGoTo} onMore={() => onCentre(id)} />
          </RecordPanelGroup>
        ) : null}
      </PanelBody>
    </ChartPanel>
  );
}

/** An open role: what it is, whose team it joins, where and when; people admins edit it. */
export function RolePanel({ role, ctx, canEdit, onEdit, onClose, onGoTo }: {
  role: OrgChartOpenRoleDto;
  ctx: CardContext;
  canEdit: boolean;
  onEdit: (role: OrgChartOpenRoleDto) => void;
  onClose: () => void;
  onGoTo: (id: string) => void;
}) {
  const t = useTranslations("orgChart");
  const format = useFormat();
  const manager = ctx.tree.people.get(role.managerKey);
  return (
    <ChartPanel label={role.jobTitle}>
      <PanelHead onClose={onClose} title={role.jobTitle} line={role.status === "OnHold" ? t("role.onHold") : t("role.kind")}
        mark={<span className="oc-well" style={{ ["--z" as string]: "72px" }}><Briefcase /></span>}>
        {canEdit ? <div><Button onClick={() => onEdit(role)}>{t("role.edit")}</Button></div> : null}
      </PanelHead>
      <PanelBody>
        {manager ? (
          <RecordPanelGroup title={t("role.willReportTo")}>
            <Upward chain={[...chainOf(ctx.tree, manager.employeeKey), manager.employeeKey]} ctx={ctx} onPick={onGoTo} />
          </RecordPanelGroup>
        ) : null}
        <ul className="grid gap-3">
          {role.unit ? <PanelFact icon={manager ? <DivisionMark tree={ctx.tree} person={{ ...manager, unit: role.unit }} size={26} /> : <Briefcase />}>{role.unit.name}</PanelFact> : null}
          {role.targetStartDate ? <PanelFact icon={<CalendarDays />}>{t("role.openFrom", { date: format.date(role.targetStartDate, { year: "always" }) })}</PanelFact> : null}
        </ul>
      </PanelBody>
    </ChartPanel>
  );
}
