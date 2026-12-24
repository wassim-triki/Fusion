"use client";

import { useCallback, useMemo, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { FusionSettingsSection, ProvisioningSettingsDto } from "@repo/api";
import { useSettingsConflictSaver } from "@repo/api/query";
import { useStagedSettings } from "@repo/api/react";
import { Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Switch } from "@repo/ds";
import { Segmented } from "@repo/ds/choice";
import { SettingsBlock, SettingsPage, SettingsSaveStatus, useSettingsSectionName } from "@repo/ds/shell";
import { PageFailure } from "@repo/auth";
import { useAccessProfiles } from "@/features/settings/api/use-core-access";
import { useProvisioningSettings, useUpdateProvisioningSettings } from "@/features/settings/api/use-tenant-settings";
import { sayInEnglish, useSaveFailure, useSettingsSay, type Say } from "@/features/settings/say";
import { SingleSignOnBlock } from "@/features/settings/sso/single-sign-on";
import { SignInSkeleton } from "../section-skeletons";

/** Each choice's words are `invitations.reinvite.<value>` in the catalogue. */
const REINVITE = ["RefreshExisting", "KeepExisting"] as const;

/** The built-in role new accounts get when none is chosen: a role's name, as the tenant's data holds it. */
const DEFAULT_ROLE = "Employee";

/** What saving does, from what changed. `roleName` is null while the chosen role isn't known. */
export function invitationsConsequence(
  saved: ProvisioningSettingsDto,
  draft: ProvisioningSettingsDto,
  roleName: string | null,
  say: Say = sayInEnglish
): string {
  const said = (key: string, values?: Record<string, string | number>) => say(`invitations.consequence.${key}`, values);
  const sentences: string[] = [];
  if (saved.inviteExpiryDays !== draft.inviteExpiryDays) sentences.push(said("expiry", { count: draft.inviteExpiryDays }));
  if (saved.resendCooldownHours !== draft.resendCooldownHours) sentences.push(said("cooldown", { count: draft.resendCooldownHours }));
  if (saved.defaultAccessProfileId !== draft.defaultAccessProfileId)
    sentences.push(roleName ? said("role", { role: roleName }) : said("chosenRole"));
  if (saved.remindAfterDays !== draft.remindAfterDays)
    sentences.push(draft.remindAfterDays > 0 ? said("remind", { count: draft.remindAfterDays }) : said("noRemind"));
  if (saved.inviteJoinersOnFirstDay !== draft.inviteJoinersOnFirstDay)
    sentences.push(said(draft.inviteJoinersOnFirstDay ? "firstDay" : "noFirstDay"));
  if (saved.pendingInviteBehavior !== draft.pendingInviteBehavior)
    sentences.push(said(draft.pendingInviteBehavior === "KeepExisting" ? "keep" : "fresh"));
  return sentences.join(" ");
}

/** A number typed inside a sentence; read-only, it's the number in bold. */
function Amount({ id, label, value, min, max, editable, onChange }: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  editable: boolean;
  onChange: (value: number) => void;
}) {
  if (!editable) return <b className="font-semibold">{value}</b>;
  return (
    <Input
      id={id}
      aria-label={label}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={Number.isFinite(value) ? value : ""}
      onChange={(event) => onChange(event.target.valueAsNumber)}
      className="mx-1 inline-flex h-control-sm w-16 text-center font-semibold tabular-nums"
    />
  );
}

/** One rule, said as a sentence with its numbers in it. */
function Rule({ children, end }: { children: ReactNode; end?: ReactNode }) {
  return (
    <div className="flex min-h-16 items-center gap-6 px-surface py-3 max-sm:flex-wrap max-sm:gap-x-4 max-sm:gap-y-2">
      <p className="min-w-0 flex-1 max-sm:min-w-32 type-body text-foreground">{children}</p>
      {end}
    </div>
  );
}

/**
 * Settings › Sign-in (B-804): how people get in (single sign-on, ready to connect) and the invitation rules, each said
 * as the sentence it is, with its number typed in place.
 */
export function SignInSettings({ section }: { section: FusionSettingsSection }) {
  const say = useSettingsSay();
  const leavePending = useTranslations("ds.settings");
  const failure = useSaveFailure();
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const query = useProvisioningSettings();
  const profiles = useAccessProfiles();
  const update = useUpdateProvisioningSettings();
  const saved = query.data?.provisioning;
  const version = query.data?.version ?? null;
  const { mutateAsync } = update;
  const save = useCallback(
    (draft: ProvisioningSettingsDto) => mutateAsync({ expectedVersion: version, input: { provisioning: draft } }),
    [mutateAsync, version]
  );
  const staged = useStagedSettings(saved, save, {
    onReload: () => void query.refetch(),
    leaveMessage: leavePending("leavePending"),
  });
  const saver = useSettingsConflictSaver("core", [section.id], staged.conflict);
  const draft = staged.draft;
  const roles = useMemo(() => (profiles.data ?? []).filter((role) => role.name !== DEFAULT_ROLE), [profiles.data]);
  const roleName = (id: string | null) => (id ? profiles.data?.find((profile) => profile.id === id)?.name ?? "–" : DEFAULT_ROLE);

  if (query.error && !query.data) {
    return (
      <SettingsPage title={title}>
        <PageFailure error={query.error} onRetry={() => void query.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }

  const set = (change: Partial<ProvisioningSettingsDto>) => staged.update((current) => ({ ...current, ...change }));
  const parts = (key: string, count: number) => say(key, { count, n: "\u0000" }).split("\u0000");

  return (
    <SettingsPage title={title} lastChange={section.lastChange} setUpAt={section.setUpAt} viewOnly={!editable} loading={!draft} skeleton={<SignInSkeleton />}>
      {draft ? (
        <>
          <SingleSignOnBlock />

          <SettingsBlock title={say("invitations.title")}>
            <div className="-mx-surface -mb-surface divide-y divide-border border-t border-border" {...staged.saveOn}>
              <Rule>
                {parts("invitations.rule.expires", draft.inviteExpiryDays)[0]}
                <Amount id="invite-expiry" label={say("invitations.expiresAfterInDays")} value={draft.inviteExpiryDays} min={1} max={90}
                  editable={editable} onChange={(value) => set({ inviteExpiryDays: value })} />
                {parts("invitations.rule.expires", draft.inviteExpiryDays)[1]}
              </Rule>
              <Rule>
                {draft.remindAfterDays > 0 || editable ? (
                  <>
                    {parts("invitations.rule.remind", draft.remindAfterDays)[0]}
                    <Amount id="invite-remind" label={say("invitations.remindInDays")} value={draft.remindAfterDays} min={0} max={30}
                      editable={editable} onChange={(value) => set({ remindAfterDays: value })} />
                    {parts("invitations.rule.remind", draft.remindAfterDays)[1]}
                  </>
                ) : say("invitations.consequence.noRemind")}
              </Rule>
              <Rule>
                {parts("invitations.rule.cooldown", draft.resendCooldownHours)[0]}
                <Amount id="invite-cooldown" label={say("invitations.cooldownInHours")} value={draft.resendCooldownHours} min={0} max={720}
                  editable={editable} onChange={(value) => set({ resendCooldownHours: value })} />
                {parts("invitations.rule.cooldown", draft.resendCooldownHours)[1]}
              </Rule>
              <Rule end={editable ? (
                <Switch id="invite-first-day" aria-label={say("invitations.firstDay")} checked={draft.inviteJoinersOnFirstDay}
                  onCheckedChange={(checked) => set({ inviteJoinersOnFirstDay: checked })} />
              ) : null}>
                {say(draft.inviteJoinersOnFirstDay ? "invitations.consequence.firstDay" : "invitations.consequence.noFirstDay")}
              </Rule>
              <Rule end={editable ? (
                <Select value={draft.defaultAccessProfileId ?? "default"}
                  onValueChange={(value) => set({ defaultAccessProfileId: value === "default" ? null : value })}>
                  <SelectTrigger id="invite-role" aria-label={say("invitations.role")} size="sm" className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent align="end">
                    <SelectItem value="default">{DEFAULT_ROLE}</SelectItem>
                    {roles.map((role) => <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              ) : <b className="font-semibold">{roleName(draft.defaultAccessProfileId)}</b>}>
                {say("invitations.role")}
              </Rule>
              <Rule end={editable ? (
                <Segmented size="sm" label={say("invitations.reinviteTitle")} value={draft.pendingInviteBehavior}
                  onChange={(value) => set({ pendingInviteBehavior: value })}
                  options={REINVITE.map((option) => ({ value: option, label: say(`invitations.reinvite.${option}.label`) }))} />
              ) : (
                <b className="font-semibold">
                  {(REINVITE as readonly string[]).includes(draft.pendingInviteBehavior)
                    ? say(`invitations.reinvite.${draft.pendingInviteBehavior}.label`)
                    : draft.pendingInviteBehavior}
                </b>
              )}>
                {say("invitations.reinviteTitle")}
              </Rule>
            </div>
          </SettingsBlock>

          {editable && saved ? (
            <SettingsSaveStatus
              saving={staged.saving}
              savedCount={staged.savedCount}
              error={failure(staged.error, say("invitations.notSaved"))}
              conflict={saver}
              conflictPending={staged.conflict && !saver}
              onRetry={staged.retry}
              onReload={staged.reload}
            />
          ) : null}
        </>
      ) : null}
    </SettingsPage>
  );
}
