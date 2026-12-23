"use client";

import { Fragment, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { Plus, ShieldCheck } from "@repo/ds/icons";
import {
  type FusionSettingsSection,
  type RoleAreaDto,
  type RoleCellDto,
  type RoleReach,
  type RoleSummaryDto,
} from "@repo/api";
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetTitle,
} from "@repo/ds";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import {
  useCreateRole,
  useRole,
  useRoles,
} from "@/features/settings/api/use-core-access";
import {
  useSaveFailure,
  useSettingsSay,
  type Say,
} from "@/features/settings/say";
import { cellOf, toCells, type Cells } from "./role-model";
import { ADMINISTRATORS_PATH } from "./paths";
import { RolePanel } from "./role-panel";
import { PageFailure } from "@repo/auth";
import { SETUP_SPOTS } from "@/features/guide/setup-tours";
import { PersonFace } from "../../people/components/workforce-ui";
import { RolesTableSkeleton } from "../section-skeletons";

const GROUPS = ["core", "performance", "company"] as const;
const ROLES_PATH = "/settings/roles";
const FACES = 4;

const REACHES: RoleReach[] = ["self", "team", "unit", "everyone"];

/** Whose records, as four equal steps filled up to the reach: themselves, their team, their unit, everyone. */
function ReachSteps({ reach }: { reach: RoleReach | null }) {
  if (!reach) return null;
  const rank = REACHES.indexOf(reach);
  return (
    <span aria-hidden className="flex shrink-0 gap-0.5">
      {REACHES.map((step, index) => (
        <span
          key={step}
          className={cn(
            "size-[7px] rounded-detail",
            index <= rank ? "bg-primary" : "bg-foreground/10"
          )}
        />
      ))}
    </span>
  );
}

function Cell({ cell, say }: { cell: RoleCellDto; say: Say }) {
  if (cell.level === "none")
    return <span className="text-muted-foreground/50">–</span>;
  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <ReachSteps reach={cell.reach} />
      <b className="font-semibold text-foreground">
        {say(`roles.levels.${cell.level}`)}
      </b>
      {cell.reach ? (
        <span className="text-muted-foreground">
          {say(`roles.reaches.${cell.reach}`)}
        </span>
      ) : null}
    </span>
  );
}

/**
 * A role's column head, two lines every column keeps (B-656): its name and the people who have it.
 * Administrators open their own page; any other role opens in the panel.
 */
function RoleHeader({
  role,
  say,
  selected,
  hovered,
  tour,
  editable,
  onOpen,
}: {
  role: RoleSummaryDto;
  say: Say;
  selected: boolean;
  hovered: boolean;
  tour?: string;
  editable: boolean;
  onOpen: () => void;
}) {
  const locale = useLocale();
  const administrators = role.isAdministrators;
  const firstNames = role.faces.map((face) =>
    role.faces.length > 1 ? (face.name.split(/\s+/)[0] ?? face.name) : face.name
  );
  const people = role.holderCount
    ? administrators
      ? new Intl.ListFormat(locale, { type: "conjunction" }).format(firstNames)
      : say("roles.people", { count: role.holderCount })
    : say("roles.list.nobodyYet");
  return (
    <Link
      href={
        administrators ? ADMINISTRATORS_PATH : `${ROLES_PATH}?role=${role.id}`
      }
      scroll={false}
      onClick={(event) => {
        if (administrators || event.metaKey || event.ctrlKey || event.shiftKey)
          return;
        event.preventDefault();
        onOpen();
      }}
      data-tour={tour}
      aria-current={selected ? "true" : undefined}
      className="grid min-w-0 grid-rows-[28px_24px] items-center justify-items-center gap-2 text-center rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        className={cn(
          "max-w-full truncate font-editorial text-xl leading-tight transition-colors",
          selected || hovered ? "text-primary-ink" : "text-foreground"
        )}
        title={role.name}
      >
        {administrators ? say("roles.administrators.name") : role.name}
      </span>
      {!role.holderCount && editable ? (
        <span className="flex items-center gap-2 type-body text-primary-ink">
          <span
            aria-hidden
            className="grid size-6 place-items-center rounded-full border border-dashed border-primary/60"
          >
            <Plus className="size-3.5" />
          </span>
          {say("roles.table.choosePeople")}
        </span>
      ) : (
        <span className="flex min-w-0 max-w-full items-center gap-2">
          {role.faces.length ? (
            <span className="flex shrink-0">
              {role.faces.slice(0, FACES).map((face, index) => (
                <PersonFace
                  key={face.employeeId ?? face.userId}
                  employeeId={face.employeeId}
                  name={face.name}
                  size="xs"
                  className={cn("ring-2 ring-card", index > 0 && "-ms-1.5")}
                />
              ))}
            </span>
          ) : null}
          <span
            className={cn(
              "truncate type-body tabular-nums",
              role.holderCount ? "text-foreground" : "text-muted-foreground"
            )}
          >
            {people}
          </span>
        </span>
      )}
    </Link>
  );
}

/** Every role side by side (B-656): a column per role, a row per area, grouped by module. */
function RolesMatrix({
  roles,
  areas,
  openRoleId,
  preview,
  editable,
  onOpen,
  onWarm,
  say,
}: {
  editable: boolean;
  onOpen: (roleId: string) => void;
  /** A role the pointer is on, loaded ahead so its panel opens filled. */
  onWarm: (roleId: string) => void;
  roles: RoleSummaryDto[];
  areas: RoleAreaDto[];
  openRoleId: string | null;
  preview: Cells | null;
  say: Say;
}) {
  const router = useRouter();
  const rows = GROUPS.map((group) => ({
    group,
    areas: areas.filter(
      (area) => area.group === group && !area.administratorsOnly
    ),
  })).filter((row) => row.areas.length);
  const rowCount = rows.reduce((sum, row) => sum + row.areas.length + 1, 0);
  const cells = new Map(roles.map((role) => [role.id, toCells(role.cells)]));
  const firstRole = roles.find((role) => !role.isAdministrators);
  const open = (role: RoleSummaryDto) =>
    role.isAdministrators ? router.push(ADMINISTRATORS_PATH) : onOpen(role.id);
  // A column lights as one under the pointer, so it reads as one thing to open; the open role's stays lit.
  const [hovered, setHovered] = useState<string | null>(null);
  const tint = (role: RoleSummaryDto) =>
    role.id === openRoleId
      ? "bg-primary-tint/60"
      : role.id === hovered
        ? "bg-primary-tint/30"
        : "";
  const enter = (role: RoleSummaryDto) => {
    setHovered(role.id);
    onWarm(role.id);
  };

  return (
    <div className="overflow-x-auto rounded-surface bg-card">
      <table
        className="w-full min-w-[760px] border-collapse type-body"
        onPointerLeave={() => setHovered(null)}
      >
        <thead>
          <tr className="align-top">
            <th
              scope="col"
              className="w-[230px] px-[22px] pt-5 pb-4 text-start align-middle font-normal"
            >
              <span className="sr-only">{say("roles.table.what")}</span>
              <ul
                aria-hidden
                className="grid gap-1.5 type-meta text-muted-foreground"
              >
                {REACHES.map((reach) => (
                  <li key={reach} className="flex items-center gap-2">
                    <ReachSteps reach={reach} />
                    {say(`roles.reaches.${reach}`)}
                  </li>
                ))}
              </ul>
            </th>
            {roles.map((role) => (
              <th
                key={role.id}
                scope="col"
                data-tour={
                  role.isAdministrators ? SETUP_SPOTS.rolesAdmins : undefined
                }
                onPointerEnter={() => enter(role)}
                onFocus={() => onWarm(role.id)}
                className={cn(
                  "min-w-[180px] cursor-pointer px-4 pt-5 pb-4 text-center font-normal transition-colors",
                  tint(role)
                )}
              >
                <RoleHeader
                  role={role}
                  say={say}
                  selected={role.id === openRoleId}
                  hovered={role.id === hovered}
                  tour={role === firstRole ? SETUP_SPOTS.rolesRole : undefined}
                  editable={editable}
                  onOpen={() => onOpen(role.id)}
                />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <Fragment key={row.group}>
              <tr>
                <th
                  scope="colgroup"
                  className="border-t border-border px-[22px] pt-5 pb-2 text-start type-label font-semibold text-foreground"
                >
                  {say(`roles.groups.${row.group}`)}
                </th>
                {roles.map((role) =>
                  role.isAdministrators ? (
                    rowIndex === 0 ? (
                      <td
                        key={role.id}
                        rowSpan={rowCount}
                        onClick={() => open(role)}
                        onPointerEnter={() => enter(role)}
                        className={cn(
                          "cursor-pointer border-t border-border px-5 text-center align-middle transition-colors",
                          tint(role)
                        )}
                      >
                        <span className="inline-flex items-center gap-2 type-body text-foreground">
                          <ShieldCheck
                            aria-hidden
                            className="size-4 text-muted-foreground"
                          />
                          <b className="font-semibold">
                            {say("roles.administrators.everything")}
                          </b>
                        </span>
                      </td>
                    ) : null
                  ) : (
                    <td
                      key={role.id}
                      onPointerEnter={() => enter(role)}
                      className={cn(
                        "border-t border-border transition-colors",
                        tint(role)
                      )}
                    />
                  )
                )}
              </tr>
              {row.areas.map((area) => (
                <tr
                  key={area.id}
                  className="border-t border-border/50 first:border-t-0"
                >
                  <th
                    scope="row"
                    className="px-[22px] py-2 text-start font-normal whitespace-nowrap text-muted-foreground"
                  >
                    {say(`roles.areas.${area.id}.label`)}
                  </th>
                  {roles
                    .filter((role) => !role.isAdministrators)
                    .map((role) => {
                      const saved = cellOf(cells.get(role.id) ?? {}, area.id);
                      const shown =
                        role.id === openRoleId && preview
                          ? cellOf(preview, area.id)
                          : saved;
                      const changed =
                        shown.level !== saved.level ||
                        shown.reach !== saved.reach;
                      return (
                        <td
                          key={role.id}
                          onClick={() => open(role)}
                          onPointerEnter={() => enter(role)}
                          className={cn(
                            "cursor-pointer px-4 py-1 transition-colors",
                            tint(role)
                          )}
                        >
                          <span
                            className={cn(
                              "-mx-2 flex justify-center rounded-control-sm px-2 py-1",
                              changed && "ring-1 ring-primary"
                            )}
                          >
                            <Cell cell={shown} say={say} />
                          </span>
                        </td>
                      );
                    })}
                </tr>
              ))}
            </Fragment>
          ))}
          <tr aria-hidden>
            <td colSpan={roles.length + 1} className="h-3" />
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function NewRoleDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (roleId: string) => void;
}) {
  const say = useSettingsSay();
  const failure = useSaveFailure();
  const [name, setName] = useState("");
  const create = useCreateRole({
    onSuccess: (role) => {
      onOpenChange(false);
      onCreated(role.role.id);
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) create.mutate({ name: name.trim() });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle>{say("roles.newRole")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-role-name">{say("roles.name")}</Label>
            <Input
              id="new-role-name"
              value={name}
              maxLength={100}
              autoFocus
              onChange={(event) => setName(event.target.value)}
            />
            {create.error ? (
              <p role="alert" className="type-meta text-destructive">
                {failure(create.error, say("roles.notCreated"))}
              </p>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              {say("roles.cancel")}
            </Button>
            <Button pending={create.isLoading}
              writes
              type="submit"
              disabled={!name.trim() || create.isLoading}
            >
              {say("roles.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Settings › Roles (B-656): every role side by side, a column per role and a row per area. A column opens its role
 * in a panel over the table (`?role=`), whose edits preview in the column until saved.
 */
export function RolesSettings({ section }: { section: FusionSettingsSection }) {
  const say = useSettingsSay();
  const [openRoleId, setOpenRoleId] = useState<string | null>(
    useSearchParams().get("role")
  );
  const sectionName = useSettingsSectionName();
  const title = sectionName(section);
  const editable = section.access === "manage";
  const roles = useRoles();
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<Cells | null>(null);
  const [warm, setWarm] = useState("");
  useRole(warm);
  // Opening a role is page state; the address only records it (`?role=`) so a link or a reload opens it too. A null
  // history state keeps Next from treating it as a navigation (memory: replaceState(null) for Next).
  const show = (roleId: string | null) => {
    setOpenRoleId(roleId);
    const url = new URL(window.location.href);
    if (roleId) url.searchParams.set("role", roleId);
    else url.searchParams.delete("role");
    window.history.replaceState(null, "", url);
  };
  const close = () => show(null);

  if (roles.error && !roles.data) {
    return (
      <SettingsPage title={title} studio>
        <PageFailure error={roles.error} onRetry={() => void roles.refetch()} />
      </SettingsPage>
    );
  }

  const ordered = roles.data
    ? [
        ...roles.data.roles.filter((role) => !role.isAdministrators),
        ...roles.data.roles.filter((role) => role.isAdministrators),
      ]
    : [];
  const openName =
    ordered.find((role) => role.id === openRoleId)?.name ?? title;

  // The panel sits outside the page's loading gate: a link or a return to `?role=` opens it at once, over the table's
  // skeleton, instead of after the whole table has loaded.
  return (
    <>
      <SettingsPage
        title={title}
        studio
        loading={!roles.data}
        skeleton={<RolesTableSkeleton />}
        lastChange={section.lastChange}
        setUpAt={section.setUpAt}
        viewOnly={!editable}
        action={
          editable
            ? {
                label: say("roles.newRole"),
                icon: <Plus aria-hidden className="size-4" />,
                tour: SETUP_SPOTS.rolesNew,
                onClick: () => setCreating(true),
              }
            : undefined
        }
      >
        {roles.data ? (
          <RolesMatrix
            roles={ordered}
            areas={roles.data.areas}
            openRoleId={openRoleId}
            preview={preview}
            editable={editable}
            onOpen={show}
            onWarm={(id) => {
              if (
                id !== warm &&
                !roles.data?.roles.find((role) => role.id === id)
                  ?.isAdministrators
              )
                setWarm(id);
            }}
            say={say}
          />
        ) : null}
      </SettingsPage>
      <Sheet
        open={Boolean(openRoleId)}
        onOpenChange={(next) => {
          if (!next) close();
        }}
      >
        <SheetContent
          side="right"
          showCloseButton={false}
          overlayClassName="bg-black/25 supports-backdrop-filter:backdrop-blur-none"
          className="gap-0 overflow-hidden rounded-s-surface p-0 data-[side=right]:w-[480px] data-[side=right]:sm:max-w-[480px]"
        >
          <SheetTitle className="sr-only">{openName}</SheetTitle>
          {openRoleId ? (
            <RolePanel
              key={openRoleId}
              roleId={openRoleId}
              section={section}
              onClose={close}
              onPreview={setPreview}
            />
          ) : null}
        </SheetContent>
      </Sheet>
      {editable ? (
        <NewRoleDialog
          open={creating}
          onOpenChange={setCreating}
          onCreated={show}
        />
      ) : null}
    </>
  );
}
