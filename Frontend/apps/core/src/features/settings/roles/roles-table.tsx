"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { Plus, ShieldCheck } from "@repo/ds/icons";
import { RECOMMENDED_ADMINISTRATORS, type FusionSettingsSection, type RoleAreaDto, type RoleSummaryDto } from "@repo/api";
import { Button, cn, Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, Input, Label } from "@repo/ds";
import { SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import { useCreateRole, useRoles } from "@/features/settings/api/use-core-access";
import { useSaveFailure, useSettingsSay, type Say } from "@/features/settings/say";
import { cellOf, toCells } from "./role-model";
import { ADMINISTRATORS_PATH } from "./paths";
import { conditionWords, useRuleValues } from "./role-words";
import { PageFailure } from "@repo/auth";
import { SETUP_SPOTS } from "@/features/guide/setup-tours";
import { PersonFace } from "../../people/components/workforce-ui";
import { RolesCardsSkeleton } from "../section-skeletons";

const CARD = "rounded-surface bg-card outline-none transition-colors hover:ring-1 hover:ring-input focus-visible:ring-2 focus-visible:ring-ring";

function Faces({ role, size = "size-6" }: { role: RoleSummaryDto; size?: string }) {
  if (!role.faces.length) return null;
  return (
    <span className="flex shrink-0">
      {role.faces.map((face, index) => (
        <PersonFace key={face.userId} employeeId={face.employeeId} name={face.name} size="xs" className={cn(size, "ring-2 ring-card", index > 0 && "-ms-2")} />
      ))}
    </span>
  );
}

/** Who has a role, in the card's corner: faces, then how they come to have it and how many (never "Protected"). */
function Who({ role, names, say }: { role: RoleSummaryDto; names: Map<string, string>; say: Say }) {
  let how: string;
  switch (role.holderKind) {
    case "everyone":
      how = say("roles.holders.everyone");
      break;
    case "team":
      how = say("roles.holders.team");
      break;
    case "rule": {
      const [first, ...rest] = conditionWords(role.conditions, names, say);
      how = first ? (rest.length ? `${first} + ${rest.length}` : first) : say("roles.holders.summaryRule");
      break;
    }
    default:
      how = say("roles.holders.chosen");
  }
  const nobody = role.holderCount === 0;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <Faces role={role} />
      <span className="grid min-w-0">
        <b className="truncate type-label text-foreground">{nobody ? say("roles.list.nobodyYet") : how}</b>
        <small className="truncate type-meta text-muted-foreground tabular-nums">
          {nobody ? say("roles.list.administratorsDoIt") : say("roles.people", { count: role.holderCount })}
        </small>
      </span>
    </span>
  );
}

function AdministratorsCard({ role, say }: { role: RoleSummaryDto; say: Say }) {
  const locale = useLocale();
  const firstNames = role.faces.map((face) => (role.faces.length > 1 ? face.name.split(/\s+/)[0] ?? face.name : face.name));
  return (
    <Link href={ADMINISTRATORS_PATH} data-tour={SETUP_SPOTS.rolesAdmins} className={cn(CARD, "flex flex-wrap items-center gap-x-[18px] gap-y-2 px-[22px] py-4 md:col-span-2")}>
      <span className="type-section-title text-foreground">{say("roles.administrators.name")}</span>
      <span className="flex min-w-0 items-center gap-2">
        <Faces role={role} />
        <span className="grid min-w-0">
          <b className="truncate type-label text-foreground">{new Intl.ListFormat(locale, { type: "conjunction" }).format(firstNames)}</b>
          {role.holderCount < RECOMMENDED_ADMINISTRATORS ? (
            <small className="type-meta text-muted-foreground">{say("roles.list.secondRecommended")}</small>
          ) : null}
        </span>
      </span>
      <span className="ms-auto flex items-center gap-2 type-body text-muted-foreground">
        <ShieldCheck aria-hidden className="size-4" />
        <b className="font-semibold text-foreground">{say("roles.administrators.everything")}</b>
        {say("roles.administrators.line")}
      </span>
    </Link>
  );
}

function RoleCard({ role, areas, names, say, tour }: { role: RoleSummaryDto; areas: RoleAreaDto[]; names: Map<string, string>; say: Say; tour?: string }) {
  const cells = toCells(role.cells);
  const lines = areas
    .filter((area) => !area.administratorsOnly)
    .map((area) => ({ area, cell: cellOf(cells, area.id) }))
    .filter(({ cell }) => cell.level !== "none");
  return (
    <Link href={`/settings/roles/${role.id}`} data-tour={tour} className={cn(CARD, "grid content-start gap-3 px-[22px] py-[18px]")}>
      <span className="flex min-w-0 items-center gap-3">
        <span className="truncate type-section-title text-foreground" title={role.name}>{role.name}</span>
        <span className="ms-auto flex min-w-0 justify-end">
          <Who role={role} names={names} say={say} />
        </span>
      </span>
      <span className="grid gap-x-7 gap-y-[7px] border-t border-border pt-3 sm:grid-cols-2">
        {lines.length ? (
          lines.map(({ area, cell }) => (
            <span key={area.id} className="flex min-w-0 items-center gap-3 type-meta">
              <span className="truncate text-muted-foreground">{say(`roles.areas.${area.id}.label`)}</span>
              <span className="ms-auto whitespace-nowrap text-foreground">
                <b className="font-semibold">{say(`roles.levels.${cell.level}`)}</b>
                {cell.reach ? ` · ${say(`roles.reaches.${cell.reach}`)}` : null}
              </span>
            </span>
          ))
        ) : (
          <span className="type-meta text-muted-foreground">{say("roles.list.noAccess")}</span>
        )}
      </span>
    </Link>
  );
}

function NewRoleDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const say = useSettingsSay();
  const failure = useSaveFailure();
  const router = useRouter();
  const [name, setName] = useState("");
  const create = useCreateRole({ onSuccess: (role) => router.push(`/settings/roles/${role.role.id}`) });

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
            <Input id="new-role-name" value={name} maxLength={100} autoFocus onChange={(event) => setName(event.target.value)} />
            {create.error ? <p role="alert" className="type-meta text-destructive">{failure(create.error, say("roles.notCreated"))}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {say("roles.cancel")}
            </Button>
            <Button writes type="submit" disabled={!name.trim() || create.isLoading}>
              {say("roles.create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Settings › Roles: Administrators on top, then a card per role saying who has it and what it can do (D-135). */
export function RolesSettings({ section }: { section: FusionSettingsSection }) {
  const say = useSettingsSay();
  const sectionName = useSettingsSectionName();
  const title = sectionName(section);
  const editable = section.access === "manage";
  const roles = useRoles();
  const { names } = useRuleValues();
  const [creating, setCreating] = useState(false);

  if (roles.error && !roles.data) {
    return (
      <SettingsPage title={title} studio>
        <PageFailure error={roles.error} onRetry={() => void roles.refetch()} />
      </SettingsPage>
    );
  }

  let cards: ReactNode = null;
  if (roles.data) {
    const administrators = roles.data.roles.find((role) => role.isAdministrators);
    cards = (
      <div className="grid gap-4 md:grid-cols-2">
        {administrators ? <AdministratorsCard role={administrators} say={say} /> : null}
        {roles.data.roles
          .filter((role) => !role.isAdministrators)
          .map((role, index) => (
            <RoleCard key={role.id} role={role} areas={roles.data!.areas} names={names} say={say} tour={index === 0 ? SETUP_SPOTS.rolesRole : undefined} />
          ))}
      </div>
    );
  }

  return (
    <SettingsPage
      title={title}
      studio
      loading={!roles.data}
      skeleton={<RolesCardsSkeleton />}
      lastChange={section.lastChange}
      setUpAt={section.setUpAt}
      viewOnly={!editable}
      aside={
        editable ? (
          <Button variant="outline" data-tour={SETUP_SPOTS.rolesNew} onClick={() => setCreating(true)}>
            <Plus aria-hidden className="size-4" />
            {say("roles.newRole")}
          </Button>
        ) : null
      }
    >
      {cards}
      {editable ? <NewRoleDialog open={creating} onOpenChange={setCreating} /> : null}
    </SettingsPage>
  );
}
