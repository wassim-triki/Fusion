"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  corePeopleQueryKeys,
  createCorePeopleApi,
  createPlatformApiClient,
  tenantSettingsPaths,
  tenantSettingsQueryKeys,
  type InvitationAudience,
  type PeopleDirectoryPersonDto,
  type ProvisioningSettingsResponseDto,
} from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { toast } from "@repo/ds/toast";
import { useAuth } from "../auth-context";
import { useCompanySetup } from "../company-setup";
import { canManageWorkforceAccess } from "../roles";
import { tourStepDone } from "../tours";
import { useInvitationMutations, useInvitationPlan } from "./invitations";

/** Where the invite's tour points; the board and the button carry these as `data-tour`. */
export const INVITE_SPOTS = { who: "invite.who", when: "invite.when", send: "invite.send" } as const;

export interface InviteMoment {
  sending: boolean;
  count: number;
  people: PeopleDirectoryPersonDto[];
  /** When it goes out, planned for later; null once sent. */
  plannedFor: Date | null;
  remindOn: Date | null;
  setup: { done: number; total: number } | null;
}

const DAY_MS = 86_400_000;
export const localDay = (day: Date) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;

/** Next Monday, as `YYYY-MM-DD` in the viewer's own calendar. */
function nextMonday() {
  const day = new Date();
  day.setDate(day.getDate() + ((8 - day.getDay()) % 7 || 7));
  return localDay(day);
}

/**
 * Inviting people (D-134, B-780), one for the setup's last step and the People page: who, when, and the send. The page
 * around it draws its own head with `InviteSend` and the rest with `InviteBoard`.
 */
export function useInvite() {
  const t = useTranslations("auth.invite");
  const { user, isLoading: authLoading } = useAuth();
  const allowed = canManageWorkforceAccess(user);
  const api = useMemo(() => {
    const client = createPlatformApiClient();
    return { client, people: createCorePeopleApi(client) };
  }, []);
  const plan = useInvitationPlan(allowed);
  const directory = useApiQuery(corePeopleQueryKeys.directory(), (signal) => api.people.directory(signal), { enabled: allowed });
  const provisioning = useApiQuery(
    tenantSettingsQueryKeys.provisioning(),
    (signal) => api.client.get<ProvisioningSettingsResponseDto>(tenantSettingsPaths.provisioning(), { signal }),
    { enabled: allowed },
  );
  const { send, cancel } = useInvitationMutations();
  const companySetup = useCompanySetup();
  const [who, setWho] = useState<InvitationAudience>("NotSignedIn");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [date, setDate] = useState(nextMonday);
  const [time, setTime] = useState("09:00");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set());
  const [holding, setHolding] = useState(false);
  const [moment, setMoment] = useState<InviteMoment | null>(null);

  const everybody = useMemo(() => directory.data?.people ?? [], [directory.data]);
  const joinersWait = (plan.data?.joinersOnFirstDay ?? 0) > 0;
  const groups = useMemo(() => {
    const leads = new Set(everybody.flatMap((person) => (person.manager ? [person.manager.employeeKey] : [])));
    const open = everybody.filter((person) => person.signIn && person.signIn.state !== "SignsIn" && person.employeeId);
    const sendable = open.filter((person) => person.signIn?.state !== "NoEmail");
    // Like the server's audience: when joiners wait for their first day, Everyone and Managers leave them out.
    const everyone = joinersWait ? sendable.filter((person) => !person.startingSoon) : sendable;
    return {
      sendable,
      everyone,
      managers: everyone.filter((person) => leads.has(person.employeeKey)),
      noEmail: open.filter((person) => person.signIn?.state === "NoEmail"),
    };
  }, [everybody, joinersWait]);

  // In the order they were picked: the newest face lands last on the card.
  const picked = useMemo(() => {
    const byId = new Map(groups.sendable.map((person) => [person.employeeId!, person]));
    return [...chosen].flatMap((id) => byId.get(id) ?? []);
  }, [chosen, groups.sendable]);
  const reached = who === "NotSignedIn" ? groups.everyone : who === "Managers" ? groups.managers : picked;
  const count = who === "NotSignedIn" ? plan.data?.notSignedIn ?? 0 : who === "Managers" ? plan.data?.managers ?? 0 : picked.length;

  const sendAt = when === "later" && date ? new Date(`${date}T${time}:00`) : null;
  const laterInvalid = when === "later" && (!sendAt || !Number.isFinite(sendAt.getTime()) || sendAt.getTime() <= Date.now());
  const remindAfter = provisioning.data?.provisioning.remindAfterDays ?? 0;
  const remindOn = remindAfter > 0 ? new Date((sendAt && !laterInvalid ? sendAt.getTime() : Date.now()) + remindAfter * DAY_MS) : null;

  /** Puts these people in, or takes them out when every one of them is already in. */
  const toggle = (people: PeopleDirectoryPersonDto[]) =>
    setChosen((current) => {
      const next = new Set(current);
      const ids = people.map((person) => person.employeeId!);
      const all = ids.every((id) => next.has(id));
      for (const id of ids) if (all) next.delete(id); else next.add(id);
      return next;
    });

  const submit = async () => {
    // The setup as it stands once these are out: the invite step is done whatever the read says yet.
    const steps = companySetup.guide.steps;
    const setup = companySetup.show && steps.length
      ? { done: steps.filter((step) => step.done || step.key === "invite").length, total: steps.length }
      : null;
    const shown = { people: reached, remindOn, setup };
    // Sent now, the moment opens at once and plays while they go out: no dead seconds on a big company (B-756).
    if (!sendAt) setMoment({ ...shown, sending: true, count, plannedFor: null });
    try {
      const result = await send.mutateAsync({
        audience: who,
        employeeIds: who === "Chosen" ? picked.map((person) => person.employeeId!) : null,
        sendAt: sendAt ? sendAt.toISOString() : null,
      });
      // Sent or planned, the setup tour's last step is done (B-514).
      tourStepDone(INVITE_SPOTS.send);
      if (result.scheduled) {
        setMoment({ ...shown, sending: false, count: result.scheduled.people, plannedFor: new Date(result.scheduled.sendAt) });
        return;
      }
      const sent = result.invited + result.linked;
      if (sent === 0 && result.notSent === 0) toast.error(t("failed"));
      else if (result.notSent > 0) toast.warning(t("sentSome", { count: sent, failed: result.notSent }));
      setMoment(sent > 0 ? { ...shown, sending: false, count: sent, plannedFor: null } : null);
    } catch {
      setMoment(null);
      toast.error(t("failed"));
    }
  };

  const loading = authLoading || (plan.isLoading && !plan.data) || (directory.isLoading && !directory.data);
  const failed = Boolean((plan.error && !plan.data) || (directory.error && !directory.data));
  return {
    allowed,
    loading,
    failed,
    retry: () => { void plan.refetch(); void directory.refetch(); },
    plan: plan.data,
    everybody,
    groups,
    picked,
    who, setWho,
    when, setWhen,
    date, setDate,
    time, setTime,
    sendAt,
    laterInvalid,
    remindOn,
    chosen,
    toggle,
    reached,
    count,
    holding, setHolding,
    sending: send.isLoading,
    canSend: allowed && !loading && !failed && Boolean(plan.data) && count > 0 && !laterInvalid,
    submit,
    cancel,
    moment,
    closeMoment: () => setMoment(null),
  };
}

export type Invite = ReturnType<typeof useInvite>;
