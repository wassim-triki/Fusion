"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "@repo/ds/toast";
import { ArrowRight, Check, Search, TriangleAlert } from "@repo/ds/icons";
import type { ChangeRequestDto, PeopleHomeAddressDto } from "@repo/api";
import { Button, Input, Skeleton, Textarea } from "@repo/ds";
import { FilterChips } from "@repo/ds/choice";
import { PageContainer, PageHeader, Said } from "@repo/ds/shell";
import { useFormat } from "@repo/ds/lib/use-format";
import { PageFailure } from "@repo/auth";
import { useRefusal } from "@/i18n/words";
import { useChangeRequests, useChangeRights, useRequestDecisions } from "@/features/people/changes/use-changes";
import { RequestSheet, RequestStatus } from "./request-sheet";
import { requestDay, useRequestWords } from "./request-words";
import { PersonFace } from "../people/components/workforce-ui";

type View = "waiting" | "asked" | "answered";
const VIEWS: View[] = ["waiting", "asked", "answered"];

const addressLine = (address: PeopleHomeAddressDto | null | undefined) =>
  [address?.street, [address?.postalCode, address?.city].filter(Boolean).join(" "), address?.country].filter(Boolean).join(", ");

const DAY = 86_400_000;
const daysFromToday = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const today = new Date();
  return Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / DAY);
};

/** Its weekday and how far off: "Tuesday, in 17 days". */
function useWhen() {
  const locale = useLocale();
  return (iso: string) => {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
    return `${weekday}, ${new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(daysFromToday(iso), "day")}`;
  };
}

function useAgo() {
  const locale = useLocale();
  return (iso: string) => {
    const days = Math.round((Date.parse(iso) - Date.now()) / DAY);
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(days, "day");
  };
}

/** What the request moves from and to, as the planned change's card shows it (D-139). */
function useFromTo() {
  const t = useTranslations("changes.requests");
  return (request: ChangeRequestDto): [string, string] | null => {
    const c = request.change;
    if (request.kind === "HomeAddress" && request.address) return [addressLine(request.address.from) || t("none"), addressLine(request.address.to)];
    if (request.kind === "EndEmployment") return [[request.person.jobTitle, request.person.unit].filter(Boolean).join(", ") || t("none"), t("leaves")];
    if (!c) return null;
    if (c.titleChanged || c.unitChanged) {
      const from = [c.titleChanged ? c.titleFrom : null, c.unitChanged ? c.unitFrom : null].filter(Boolean).join(", ");
      const to = [c.titleChanged ? c.titleTo : null, c.unitChanged ? c.unitTo : null].filter(Boolean).join(", ");
      return [from || t("none"), to];
    }
    if (c.managerChanged) return [c.managerFrom?.displayName ?? t("noManager"), c.managerTo?.displayName ?? t("noManager")];
    if (c.locationChanged) return [c.locationFrom ?? t("none"), c.locationTo ?? t("none")];
    return null;
  };
}

/** A request as the planned change's card (D-139), answered in place: Approve says what happens, Decline asks why here. */
function RequestCard({ request }: { request: ChangeRequestDto }) {
  const t = useTranslations("changes.requests");
  const format = useFormat();
  const refusal = useRefusal();
  const words = useRequestWords()(request);
  const fromTo = useFromTo()(request);
  const when = useWhen();
  const ago = useAgo();
  const { approve, decline, withdraw } = useRequestDecisions();
  const [declining, setDeclining] = useState(false);
  const [why, setWhy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const busy = approve.isLoading || decline.isLoading || withdraw.isLoading;
  const asker = request.requestedBy.displayName;
  const askerFirst = asker.split(" ")[0] ?? asker;
  const day = requestDay(request);
  const date = format.date(day);
  const address = request.kind === "HomeAddress";

  const act = async (run: () => Promise<unknown>, done: string) => {
    setError(null);
    try {
      await run();
      toast.success(done);
    } catch (caught) {
      setError(refusal(caught, t("actionFailed")));
    }
  };

  return (
    <section className="grid grid-rows-[auto_auto_1fr_auto] gap-3.5 rounded-surface bg-card px-6 py-[22px]">
      <div className="flex items-start gap-3.5">
        <PersonFace employeeId={request.person.employeeId} name={request.person.displayName} className="size-11" />
        <div className="grid min-w-0 gap-0.5">
          <h2 className="font-editorial text-xl font-medium leading-tight text-balance">{words.title}</h2>
          {address ? (
            <p className="type-meta text-muted-foreground">{t("askedOn", { date: format.date(request.requestedAt) })}</p>
          ) : (
            <p className="type-meta text-muted-foreground">
              {t.rich(request.kind === "EndEmployment" ? "lastDayOn" : "fromOn", { date, when: when(day), b: (chunks) => <b className="font-semibold text-foreground">{chunks}</b> })}
            </p>
          )}
        </div>
      </div>

      {fromTo ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-control bg-inlay px-3 py-1.5 type-meta">{fromTo[0]}</span>
          <ArrowRight aria-hidden className="size-4 text-muted-foreground rtl:rotate-180" />
          <span className="rounded-control bg-primary-tint px-3 py-1.5 type-meta font-medium text-primary-ink">{fromTo[1]}</span>
        </div>
      ) : <span />}

      <div className="grid content-start gap-2">
        {request.description ? <Said className="font-editorial text-base italic">{request.description}</Said> : null}
        {request.note ? <p className="type-meta text-muted-foreground">{request.note}</p> : null}
        {request.stale ? (
          <p role="alert" className="flex gap-2 rounded-inset bg-warning-subtle px-3 py-2.5 type-meta text-warning">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />{request.stale}
          </p>
        ) : null}
      </div>

      {declining ? (
        <div className="grid gap-2 border-t pt-3.5">
          <label htmlFor={`why-${request.id}`} className="font-editorial text-[1.0625rem] font-medium">{t("declineTitle")}</label>
          <Textarea id={`why-${request.id}`} autoFocus rows={3} maxLength={500} value={why} onChange={(event) => setWhy(event.target.value)}
            placeholder={t("declinePlaceholder")} className="resize-none" />
          {error ? <p role="alert" className="type-meta text-destructive">{error}</p> : null}
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={() => { setDeclining(false); setWhy(""); setError(null); }}>{t("back")}</Button>
            <span className="flex-1" />
            <Button pending={busy} writes type="button" variant="outline" disabled={!why.trim() || busy}
              onClick={() => void act(() => decline.mutateAsync({ id: request.id, reason: why.trim() }), t("declined", { name: askerFirst }))}>
              {t("declineTell", { name: askerFirst })}
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-2 border-t pt-3.5">
          {error ? <p role="alert" className="type-meta text-destructive">{error}</p> : null}
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex min-w-0 items-center gap-2 type-meta text-muted-foreground">
              <PersonFace employeeId={request.requestedBy.employeeId} name={asker} className="size-[22px] text-[9px]" />
              <span className="truncate">{t("asks", { name: askerFirst, when: ago(request.requestedAt) })}</span>
            </span>
            <span className="flex-1" />
            {request.canDecide ? (
              <>
                <Button type="button" variant="outline" disabled={busy} onClick={() => setDeclining(true)}>{t("decline")}</Button>
                <Button pending={busy} writes type="button" disabled={busy || Boolean(request.stale)}
                  onClick={() => void act(() => approve.mutateAsync(request.id), address ? t("approvedAddress") : t("approved", { date }))}>
                  <Check className="size-4" aria-hidden />
                  {address ? t("approveAddress") : request.kind === "EndEmployment" ? t("approveLastDay", { date }) : t("approveOn", { date })}
                </Button>
              </>
            ) : request.canWithdraw ? (
              <Button pending={busy} writes type="button" variant="outline" disabled={busy}
                onClick={() => void act(() => withdraw.mutateAsync(request.id), t("withdrawn"))}>{t("withdraw")}</Button>
            ) : (
              <RequestStatus request={request} />
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** One answered request: who, what, how it was answered, by whom and when; it opens the request. */
function AnsweredRow({ request, onOpen }: { request: ChangeRequestDto; onOpen: () => void }) {
  const t = useTranslations("changes.requests");
  const format = useFormat();
  const words = useRequestWords()(request);
  const by = request.decidedBy?.displayName.split(" ")[0];
  return (
    <li className="border-t first:border-t-0">
      <button type="button" onClick={onOpen}
        className="flex min-h-12 w-full items-center gap-3 py-2 text-start outline-none focus-visible:underline">
        <PersonFace employeeId={request.person.employeeId} name={request.person.displayName} className="size-7 text-[11px]" />
        <span className="min-w-0 flex-1 truncate type-body">{words.title}</span>
        <RequestStatus request={request} />
        <span className="hidden w-40 shrink-0 text-end type-meta text-muted-foreground sm:block">
          {by ? t("byOn", { name: by, date: format.date(request.decidedAt ?? request.requestedAt) }) : format.date(request.decidedAt ?? request.requestedAt)}
        </span>
      </button>
    </li>
  );
}

/**
 * Changes and approvals (B-179, D-139): filters instead of tabs; each request a card answered in place; what was
 * answered lately underneath. The sheet stays for links from Home and notifications (`?request=`).
 */
export function ChangesPage() {
  const t = useTranslations("changes.requests");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const rights = useChangeRights();
  const words = useRequestWords();
  const asked = params.get("view");
  const pending = useChangeRequests("pending");
  const decided = useChangeRequests("decided");
  const [q, setQ] = useState("");

  const mine = (pending.data ?? []).filter((request) => request.requestedBy.employeeId === rights.employeeId && request.canWithdraw);
  const forYou = (pending.data ?? []).filter((request) => request.canDecide);
  const view: View = VIEWS.includes(asked as View) ? (asked as View) : forYou.length === 0 && mine.length > 0 && !rights.approve ? "asked" : "waiting";
  const matches = (request: ChangeRequestDto) => {
    const words_ = q.trim().toLowerCase();
    return !words_ || [request.person.displayName, words(request).title, request.requestedBy.displayName].some((value) => value.toLowerCase().includes(words_));
  };
  const cards = (view === "waiting" ? forYou : mine).filter(matches);
  const answered = (decided.data ?? []).filter(matches);

  const go = (next: Record<string, string | null>) => {
    const search = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    router.replace(search.size ? `${pathname}?${search}` : pathname, { scroll: false });
  };
  const open = (id: string | null) => go({ request: id });

  const list = view === "answered" ? decided : pending;
  const answeredList = (rows: ChangeRequestDto[], title?: string) =>
    rows.length ? (
      <section className="grid gap-1">
        {title ? <h2 className="type-meta text-muted-foreground">{title}</h2> : null}
        <ul className="grid">{rows.map((request) => <AnsweredRow key={request.id} request={request} onOpen={() => open(request.id)} />)}</ul>
      </section>
    ) : null;

  return (
    <PageContainer width="wide" className="space-y-6 pb-12">
      <PageHeader title={t("title")} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-[270px]">
          <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder={t("find")} aria-label={t("find")} className="ps-9" />
        </div>
        <FilterChips
          type="single"
          label={t("title")}
          value={view}
          onChange={(next) => go({ view: next === "waiting" ? null : next })}
          options={[
            ...(rights.approve || forYou.length ? [{ value: "waiting" as const, label: t("waitingForYou"), count: pending.data ? forYou.length : undefined }] : []),
            { value: "asked" as const, label: t("askedByYou"), count: pending.data ? mine.length : undefined },
            { value: "answered" as const, label: t("answered"), count: decided.data?.length },
          ]}
        />
      </div>

      {list.error && !list.data ? (
        <PageFailure error={list.error} onRetry={() => void list.refetch()} />
      ) : !list.data ? (
        <div className="grid gap-5 lg:grid-cols-2"><Skeleton className="h-64 rounded-surface" /><Skeleton className="h-64 rounded-surface" /></div>
      ) : view === "answered" ? (
        answered.length ? (
          <div className="rounded-surface bg-card px-6 py-3">{answeredList(answered)}</div>
        ) : (
          <p className="pt-5 font-editorial text-[1.625rem] font-medium">{q.trim() ? t("noMatch", { what: q.trim() }) : t("emptyAnswered")}</p>
        )
      ) : cards.length ? (
        <>
          <div className="grid items-stretch gap-5 lg:grid-cols-2">{cards.map((request) => <RequestCard key={request.id} request={request} />)}</div>
          {answeredList(answered.slice(0, 4), t("answeredLately"))}
        </>
      ) : (
        <>
          <p className="pb-1.5 pt-5 font-editorial text-[1.625rem] font-medium">
            {q.trim() ? t("noMatch", { what: q.trim() }) : view === "waiting" ? t("nothingWaits") : t("nothingAsked")}
          </p>
          {answeredList(answered.slice(0, 6), t("answeredLately"))}
        </>
      )}

      <RequestSheet id={params.get("request")} onClose={() => open(null)} />
    </PageContainer>
  );
}
