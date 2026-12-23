"use client";

import { SearchMark } from "@repo/ds";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { toast } from "@repo/ds/toast";
import { ArrowLeft, Check, MoreHorizontal, Plus, ShieldCheck, X } from "@repo/ds/icons";
import {
  RECOMMENDED_ADMINISTRATORS,
  type AdministratorCandidateDto,
  type AdministratorHistoryItemDto,
  type FusionSettingsSection,
  type InvitedAdministratorDto,
  type TenantAdministratorDto,
} from "@repo/api";
import { useTenantSummary } from "@repo/api/query";
import { useAuth, PageFailure } from "@repo/auth";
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
  Dialog,
  DialogContent,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Input,
  Label,
  Skeleton,
} from "@repo/ds";
import { formatDate } from "@repo/ds/lib/dates";
import {
  problemTypeOf,
  useAddAdministrator,
  useAdministratorCandidates,
  useAdministratorHistory,
  useCancelInvitedAdministrator,
  useInvitedAdministrators,
  useRemoveAdministrator,
  useTenantAdministrators,
} from "@/features/tenant-access/api/use-tenant-access";
import { useRoles } from "@/features/settings/api/use-core-access";
import { useSettingsSay, type Say } from "@/features/settings/say";
import { ProviderMark } from "@repo/auth";
import { confirmThroughProvider, takeConfirmation } from "@/features/settings/sso/confirmation";
import { useSsoSettings } from "@/features/settings/sso/use-sso";
import { useBreadcrumbLabel } from "@repo/ds/shell";
import { usePeopleDirectory } from "@/features/people/api/use-people-directory";
import { PersonFace } from "../../people/components/workforce-ui";

// The drawing's 48px faces (between the DS's lg and xl).
const FACE = "size-12 text-base";

function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

function isToday(value: string): boolean {
  return new Date(value).toDateString() === new Date().toDateString();
}

function useDay() {
  const locale = useLocale();
  const say = useSettingsSay();
  return (value: string) =>
    isToday(value) ? say("roles.administrators.today") : formatDate(value, { locale, year: "always" });
}

function employeeKeyOf(employeeId: string): string {
  return `E-${employeeId.replace(/-/g, "").toUpperCase()}`;
}

/** Job titles by employee id, from the people directory, for the line under a name. */
function useJobs() {
  const directory = usePeopleDirectory();
  return useMemo(() => {
    const jobs = new Map((directory.data?.people ?? []).map((person) => [person.employeeKey, person.jobTitle]));
    return (employeeId: string | null) => (employeeId ? (jobs.get(employeeKeyOf(employeeId)) ?? null) : null);
  }, [directory.data]);
}

// ── Who ──

function Slot({
  name,
  employeeId,
  job,
  line,
  menu,
  fresh,
}: {
  name: string;
  employeeId: string | null;
  job: string | null;
  line: string;
  menu?: ReactNode;
  fresh?: boolean;
}) {
  return (
    <li className={cn("flex min-h-[92px] items-center gap-3.5 rounded-control bg-inlay p-4", fresh && "animate-in fade-in-0 zoom-in-95 duration-300")}>
      <PersonFace employeeId={employeeId} name={name} className={FACE} />
      <div className="grid min-w-0 flex-1">
        <p className="truncate type-label text-foreground">{name}</p>
        {job ? <p className="truncate type-meta text-muted-foreground">{job}</p> : null}
        <p className="line-clamp-2 type-meta text-muted-foreground">{line}</p>
      </div>
      {menu}
    </li>
  );
}

function SlotMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={label}>
          <MoreHorizontal aria-hidden className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-72">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AddSlot({ second, company, onAdd, say }: { second: boolean; company: string; onAdd: () => void; say: Say }) {
  return (
    <li className="flex min-h-[92px] items-center gap-3.5 rounded-control border-[1.5px] border-dashed border-input p-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-inlay text-muted-foreground">
        <Plus aria-hidden className="size-[18px]" />
      </span>
      <div className="grid min-w-0 flex-1">
        <p className="type-label text-foreground">{second ? say("roles.administrators.second") : say("roles.administrators.another")}</p>
        <p className="type-meta text-muted-foreground">
          {company ? say("roles.administrators.neverLockedOut", { company }) : say("roles.administrators.neverLockedOutPlain")}
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onAdd}>
        {say("roles.administrators.add")}
      </Button>
    </li>
  );
}

// ── History ──

function historyLine(item: AdministratorHistoryItemDto, company: string, say: Say): string {
  const values = { person: item.personName, actor: item.actorName ?? say("changeHistory.someone"), company };
  switch (item.kind) {
    case "activation":
      return say("roles.administrators.history.first", values);
    case "recovery":
      return say("roles.administrators.history.recovered", values);
    case "invitation":
      return say(item.actorName ? "roles.administrators.history.invited" : "roles.administrators.history.invitedPlain", values);
    case "removed":
      return say("roles.administrators.history.removed", values);
    case "stepped-down":
      return say("roles.administrators.history.steppedDown", values);
    default:
      return say("roles.administrators.history.added", values);
  }
}

/** History as quiet lines under the page: a face, the sentence, the day. */
function History({ items, company, say }: { items: AdministratorHistoryItemDto[]; company: string; say: Say }) {
  const day = useDay();
  return (
    <ol className="grid">
      {items.map((item, index) => (
        <li key={`${item.at}-${index}`} className="flex min-h-10 items-center gap-2.5 border-t border-border type-body">
          <PersonFace name={item.kind === "stepped-down" || !item.actorName ? item.personName : item.actorName} size="xs" className="size-[22px]" />
          <span className="min-w-0 flex-1 text-foreground">{historyLine(item, company, say)}</span>
          <span className="shrink-0 type-meta text-muted-foreground">{day(item.at)}</span>
        </li>
      ))}
    </ol>
  );
}

// ── Adding one: a modal ──

function AddModal({ open, onOpenChange, onAdded, say }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded: (candidate: AdministratorCandidateDto) => void;
  say: Say;
}) {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<AdministratorCandidateDto | null>(null);
  const [password, setPassword] = useState("");
  const query = search.trim();
  const candidates = useAdministratorCandidates(query, open);
  const add = useAddAdministrator();
  const jobOf = useJobs();
  // B-191: an administrator who signs in only through a provider confirms through it instead of a password.
  const sso = useSsoSettings(open);
  const viaProvider = sso.data ? !sso.data.you.hasPassword : false;
  const confirmWith = sso.data?.you.confirmWith ?? [];
  const providerLabel = (key: string) =>
    key === "microsoft" ? "Microsoft" : key === "google" ? "Google" : (sso.data?.connection?.displayName ?? key);
  const choosable = (candidate: AdministratorCandidateDto) => candidate.signsIn || (candidate.invited && Boolean(candidate.employeeId));
  const keyOf = (candidate: AdministratorCandidateDto) => candidate.userId && candidate.userId !== EMPTY ? candidate.userId : `invited:${candidate.employeeId}`;

  const reset = () => {
    setSearch("");
    setPicked(null);
    setPassword("");
    add.reset();
  };
  const close = (next: boolean) => {
    if (!next) reset();
    onOpenChange(next);
  };
  const request = (candidate: AdministratorCandidateDto) =>
    candidate.invited ? { userId: EMPTY, employeeId: candidate.employeeId! } : { userId: candidate.userId };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!picked || !password) return;
    add
      .mutateAsync({ ...request(picked), password })
      .then(() => {
        onAdded(picked);
        close(false);
      })
      .catch(() => undefined);
  };

  const problem = add.error ? problemTypeOf(add.error) : null;
  const failure =
    problem === "password-incorrect"
      ? say("roles.administrators.passwordIncorrect")
      : problem === "password-locked"
        ? say("roles.administrators.passwordLocked")
        : problem === "not-eligible"
          ? say("roles.administrators.notEligible")
          : add.error
            ? say("roles.administrators.notAdded")
            : null;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent showCloseButton={false} className="gap-0 p-0 sm:max-w-[520px]">
        <form onSubmit={submit} className="grid gap-[18px] p-6">
          <div className="flex items-center gap-3">
            <DialogTitle className="min-w-0 flex-1 type-section-title">{say("roles.administrators.addTitle")}</DialogTitle>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={say("roles.cancel")} onClick={() => close(false)}>
              <X aria-hidden className="size-4" />
            </Button>
          </div>

          <label className="flex h-9 w-full items-center gap-2 rounded-control border border-border bg-inlay px-2.5 text-muted-foreground focus-within:ring-2 focus-within:ring-ring">
            <SearchMark busy={Boolean(query) && candidates.isFetching} className="size-4" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={say("roles.administrators.find")}
              aria-label={say("roles.administrators.find")}
              className="min-w-0 flex-1 bg-transparent type-control text-foreground outline-none placeholder:text-muted-foreground"
            />
          </label>

          {/* eslint-disable-next-line no-restricted-syntax -- the drawing's person picker (D-137): a face, the job and whether they sign in or are invited; OptionCards has neither */}
          <div role="radiogroup" aria-label={say("roles.administrators.addTitle")} className="grid max-h-[300px] gap-1.5 overflow-y-auto">
            {candidates.isLoading && !candidates.data
              ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-[52px] w-full rounded-control" />)
              : null}
            {candidates.data && candidates.data.length === 0 ? (
              <p className="py-2 type-body text-muted-foreground">{say("roles.nobodyFound")}</p>
            ) : null}
            {(candidates.data ?? []).map((candidate) => {
              const key = keyOf(candidate);
              const on = picked !== null && keyOf(picked) === key;
              const can = choosable(candidate);
              const job = jobOf(candidate.employeeId);
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={!can}
                  onClick={() => setPicked(candidate)}
                  className={cn(
                    "flex min-h-[52px] items-center gap-2.5 rounded-control border px-3 py-2 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default disabled:opacity-50",
                    on ? "border-primary-ring bg-primary-tint" : "border-transparent hover:bg-inlay"
                  )}
                >
                  <PersonFace employeeId={candidate.employeeId} name={candidate.name} size="sm" className="size-[30px]" />
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate type-label text-foreground">{candidate.name}</span>
                    <span className="truncate type-meta text-muted-foreground">
                      {candidate.invited ? (candidate.email ?? job ?? "") : (job ?? "")}
                    </span>
                  </span>
                  <span className={cn("shrink-0 type-meta", can ? "text-foreground" : "text-muted-foreground")}>
                    {candidate.invited ? say("roles.administrators.invitedNotYet") : say("roles.administrators.signsInAlone")}
                  </span>
                  {on ? <Check aria-hidden className="size-4 shrink-0 text-primary-ink" /> : null}
                </button>
              );
            })}
          </div>

          <div className="grid gap-1.5">
            {viaProvider ? (
              confirmWith.map((key) => (
                <Button
                  key={key}
                  type="button"
                  variant="outline"
                  className="h-11 w-full"
                  disabled={!picked}
                  onClick={() =>
                    picked && void confirmThroughProvider(key, { action: "addAdministrator", ...request(picked), name: picked.name })
                  }
                >
                  <ProviderMark provider={key} label={providerLabel(key)} />
                  {say("sso.confirm.with", { provider: providerLabel(key) })}
                </Button>
              ))
            ) : (
              <>
                <Label htmlFor="admin-password" className="type-meta text-muted-foreground">{say("roles.administrators.yourPassword")}</Label>
                <Input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-invalid={problem === "password-incorrect" || undefined}
                />
              </>
            )}
            {failure ? <p role="alert" className="type-meta text-destructive">{failure}</p> : null}
          </div>

          <div className="flex items-center gap-2">
            <span className="flex-1 type-meta text-muted-foreground">{say("roles.administrators.recorded")}</span>
            <Button type="button" variant="ghost" onClick={() => close(false)}>{say("roles.cancel")}</Button>
            <Button pending={add.isLoading} writes type="submit" className={viaProvider ? "hidden" : undefined} disabled={!picked || !password || add.isLoading}>
              {picked ? say("roles.administrators.make", { name: firstName(picked.name) }) : say("roles.administrators.makeSomeone")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const EMPTY = "00000000-0000-0000-0000-000000000000";

// ── The page ──

/** Settings › Roles › Administrators (D-137): one full-width page of who, what they can do, then history as quiet lines. */
export function AdministratorsPage({ section }: { section: FusionSettingsSection }) {
  const say = useSettingsSay();
  const { user } = useAuth();
  const company = useTenantSummary().data?.name ?? "";
  const administrators = useTenantAdministrators();
  const invited = useInvitedAdministrators();
  const history = useAdministratorHistory();
  const roles = useRoles();
  const remove = useRemoveAdministrator();
  const cancel = useCancelInvitedAdministrator();
  const jobOf = useJobs();
  const day = useDay();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<TenantAdministratorDto | null>(null);
  const [cancelling, setCancelling] = useState<InvitedAdministratorDto | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const name = say("roles.administrators.name");

  // Back from confirming through the provider: add the administrator that was chosen (B-191).
  const confirmedAdd = useAddAdministrator();
  const resumed = useRef(false);
  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    const back = takeConfirmation();
    if (!back || back.pending?.action !== "addAdministrator") return;
    const pending = back.pending;
    if (!back.confirmed) {
      toast.error(say("sso.errors.confirmFailed"));
      return;
    }
    confirmedAdd
      .mutateAsync({ userId: pending.userId, employeeId: pending.employeeId, sso: true })
      .then(() => {
        setFresh(pending.userId);
        toast.success(say("roles.administrators.added", { name: pending.name }));
      })
      .catch(() => toast.error(say("roles.administrators.notAdded")));
  }, [confirmedAdd, say]);
  useBreadcrumbLabel("administrators", name);

  const list = administrators.data ?? [];
  const waiting = invited.data ?? [];
  const canManage = section.access === "manage" && list.some((item) => item.userId === user?.userId);
  const removingMe = removing?.userId === user?.userId;
  const areas = roles.data?.areas ?? [];

  const lineOf = (administrator: TenantAdministratorDto) => {
    const since = isToday(administrator.accessEstablishedAt)
      ? say("roles.administrators.sinceToday")
      : say("roles.administrators.since", { date: day(administrator.accessEstablishedAt) });
    const how =
      administrator.addedByKind === "activation"
        ? say("roles.administrators.setUp", { company })
        : administrator.addedByKind === "recovery"
          ? say("roles.administrators.restored")
          : administrator.addedByName
            ? say("roles.administrators.addedBy", { name: firstName(administrator.addedByName) })
            : null;
    return how ? `${how.charAt(0).toUpperCase()}${how.slice(1)}, ${since.charAt(0).toLowerCase()}${since.slice(1)}` : since;
  };

  const header = (
    <>
      <Link
        href="/settings/roles"
        className="mb-3 inline-flex items-center gap-1.5 rounded-control-sm type-meta text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden className="size-3.5 rtl:rotate-180" />
        {say("roles.back")}
      </Link>
      <div className="mb-[26px] flex flex-wrap items-center gap-3">
        <h1 className="type-page-title">{name}</h1>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 type-meta text-foreground">
          <ShieldCheck aria-hidden className="size-3.5" />
          {company ? say("roles.administrators.everythingAt", { company }) : say("roles.administrators.everything")}
        </span>
      </div>
    </>
  );

  if (administrators.error && !administrators.data) {
    return (
      <div className="mx-auto w-full max-w-[1240px] px-6 pt-8 pb-16">
        {header}
        <PageFailure error={administrators.error} onRetry={() => void administrators.refetch()} headingLevel={2} />
      </div>
    );
  }

  const slots = list.length + waiting.length;
  return (
    <div className="mx-auto w-full max-w-[1240px] px-6 pt-8 pb-16">
      {header}
      <div className="grid gap-5">
        <section aria-labelledby="admins-who" className="grid gap-4 rounded-surface bg-card px-[22px] py-5">
          <h2 id="admins-who" className="type-section-title">{say("roles.administrators.who")}</h2>
          {administrators.data ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((administrator) => (
                <Slot
                  key={administrator.membershipId}
                  name={administrator.name}
                  employeeId={administrator.employeeId}
                  job={jobOf(administrator.employeeId)}
                  line={lineOf(administrator)}
                  fresh={fresh === administrator.userId}
                  menu={
                    canManage ? (
                      <SlotMenu label={say("roles.administrators.more", { name: administrator.name })}>
                        <DropdownMenuItem variant="destructive" disabled={Boolean(administrator.blockedReason)} onSelect={() => setRemoving(administrator)}>
                          {administrator.userId === user?.userId ? say("roles.administrators.stepDown") : say("roles.administrators.remove")}
                        </DropdownMenuItem>
                        {administrator.blockedReason ? (
                          <p className="px-2 pt-1 pb-1.5 type-meta text-muted-foreground">{say("roles.administrators.keepOne")}</p>
                        ) : null}
                      </SlotMenu>
                    ) : null
                  }
                />
              ))}
              {waiting.map((person) => (
                <Slot
                  key={`invited-${person.employeeId}`}
                  name={person.name}
                  employeeId={person.employeeId}
                  job={jobOf(person.employeeId)}
                  line={
                    person.chosenByName
                      ? `${say("roles.administrators.invitedSlot")} · ${say("roles.administrators.chosenBy", { name: firstName(person.chosenByName) })}`
                      : say("roles.administrators.invitedSlot")
                  }
                  fresh={fresh === `invited:${person.employeeId}`}
                  menu={
                    canManage ? (
                      <SlotMenu label={say("roles.administrators.more", { name: person.name })}>
                        <DropdownMenuItem variant="destructive" onSelect={() => setCancelling(person)}>
                          {say("roles.administrators.cancelInvited")}
                        </DropdownMenuItem>
                      </SlotMenu>
                    ) : null
                  }
                />
              ))}
              {canManage ? (
                <AddSlot second={slots < RECOMMENDED_ADMINISTRATORS} company={company} onAdd={() => setAdding(true)} say={say} />
              ) : null}
            </ul>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="h-[92px] rounded-control" />
              <Skeleton className="h-[92px] rounded-control" />
            </div>
          )}
        </section>

        <section aria-labelledby="admins-what" className="grid gap-3.5 rounded-surface bg-card px-[22px] py-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="admins-what" className="type-section-title">{say("roles.administrators.whatTheyCanDo")}</h2>
            <span className="ms-auto type-meta text-muted-foreground">{say("roles.administrators.line")}</span>
          </div>
          <ul className="flex flex-wrap gap-1.5">
            {areas.map((area) => (
              <li key={area.id} className="inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-inlay px-2.5 type-meta text-foreground">
                <Check aria-hidden className="size-3.5 text-muted-foreground" />
                {say(`roles.areas.${area.id}.label`)}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="admins-history" className="grid">
          <h2 id="admins-history" className="pb-1.5 type-meta text-muted-foreground">{say("roles.administrators.historyTitle")}</h2>
          {history.data ? (
            history.data.length ? <History items={history.data} company={company} say={say} /> : null
          ) : history.error ? (
            <PageFailure error={history.error} onRetry={() => void history.refetch()} size="card" title={say("roles.administrators.historyDidNotLoad")} />
          ) : (
            <Skeleton className="h-20 rounded-control" />
          )}
        </section>
      </div>

      {canManage ? (
        <>
          <AddModal
            open={adding}
            onOpenChange={setAdding}
            onAdded={(candidate) => {
              setFresh(candidate.invited ? `invited:${candidate.employeeId}` : candidate.userId);
              toast.success(
                candidate.invited
                  ? say("roles.administrators.addedInvited", { name: candidate.name })
                  : say("roles.administrators.added", { name: candidate.name })
              );
            }}
            say={say}
          />
          <AlertDialog open={Boolean(removing)} onOpenChange={(open) => { if (!open) { setRemoving(null); remove.reset(); } }}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {removingMe ? say("roles.administrators.stepDownTitle") : say("roles.administrators.removeTitle", { name: removing?.name ?? "" })}
                </AlertDialogTitle>
                <AlertDialogDescription>{say("roles.administrators.removeBody")}</AlertDialogDescription>
              </AlertDialogHeader>
              {remove.error ? (
                <p role="alert" className="type-meta text-destructive">
                  {problemTypeOf(remove.error) === "too-few-administrators" ? say("roles.administrators.keepOne") : say("roles.administrators.notRemoved")}
                </p>
              ) : null}
              <AlertDialogFooter>
                <AlertDialogCancel>{say("roles.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={remove.isLoading}
                  onClick={(event) => {
                    event.preventDefault();
                    if (!removing) return;
                    remove
                      .mutateAsync({ membershipId: removing.membershipId, version: removing.version })
                      .then(() => setRemoving(null))
                      .catch(() => undefined);
                  }}
                >
                  {removingMe ? say("roles.administrators.stepDown") : say("roles.administrators.remove")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <AlertDialog open={Boolean(cancelling)} onOpenChange={(open) => { if (!open) { setCancelling(null); cancel.reset(); } }}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{say("roles.administrators.cancelTitle", { name: cancelling?.name ?? "" })}</AlertDialogTitle>
                <AlertDialogDescription>{say("roles.administrators.cancelBody")}</AlertDialogDescription>
              </AlertDialogHeader>
              {cancel.error ? <p role="alert" className="type-meta text-destructive">{say("roles.administrators.notCancelled")}</p> : null}
              <AlertDialogFooter>
                <AlertDialogCancel>{say("roles.cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  disabled={cancel.isLoading}
                  onClick={(event) => {
                    event.preventDefault();
                    if (!cancelling) return;
                    cancel.mutateAsync(cancelling.employeeId).then(() => setCancelling(null)).catch(() => undefined);
                  }}
                >
                  {say("roles.administrators.cancelInvited")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}
    </div>
  );
}
