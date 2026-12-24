"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  ApiError,
  askAssistant,
  assistantKeys,
  createAssistantApi,
  createConversationsApi,
  createCoreChangesApi,
  createCorePeopleApi,
  createPlatformApiClient,
  visibleFusionModules,
  type AssistantBlock,
  type AssistantChangeDraft,
  type AssistantPraiseDraft,
  type AssistantQuote,
  type AssistantEvent,
  type AssistantLookupKind,
  type AssistantLookupState,
  type AssistantPersonRow,
  type AssistantStartDto,
} from "@repo/api";
import { useApiQuery, useAroundTheCompany, useFusionSearch } from "@repo/api/query";
import { usePhoto } from "@repo/api/photo";
import { useFusionViewer } from "@repo/api/react";
import { Button, PersonAvatar, cn } from "@repo/ds";
import { FilterChips } from "@repo/ds/choice";
import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  AskFusionMark,
  BarChart3,
  Check,
  ChevronRight,
  CircleCheck,
  CornerDownLeft,
  Eye,
  History,
  Info,
  Loader2,
  MessageSquareText,
  OneOnOnes,
  Plus,
  RotateCcw,
  Route,
  Send,
  Star,
  Target,
  Team,
  Undo2,
  UserRound,
  X,
  type IconComponent,
} from "@repo/ds/icons";
import { dateFormatter } from "@repo/ds/lib/dates";
import { useAuth } from "../auth-context";
import { canAccessCoreSettings, canViewCoreReports } from "../roles";
import { useViewAs } from "../view-as";
import { tourEntry, type TourEntry } from "../tours/directory";
import { takeTour, useLearnFusion } from "../tours/learn";
import { useTourBoard } from "../tours/tours";
import { AROUND_SPOTS } from "../tours/tour-model";
import {
  buildSuggestions,
  canAskFusion,
  firstNameOf,
  groupRows,
  helloStorageKey,
  localToday,
  onOpenAskFusion,
  pickHello,
  suggestionRights,
  type Suggestion,
} from "./ask-fusion-model";
import { ICON_HUE, SEARCH_HUES, buildResults, searchPages, searchRights, type SearchIcon, type SearchItem, type SearchText } from "./top-bar-search-model";

interface LookupLine {
  id: string;
  kind: AssistantLookupKind;
  state: AssistantLookupState;
  subject: string | null;
  count: number | null;
  faces: { name: string; photoUrl: string | null }[];
}

type Answer = Extract<AssistantEvent, { type: "answer" }>;

interface Turn {
  id: number;
  question: string;
  lookups: LookupLine[];
  answer: Answer | null;
  error: "off" | "unavailable" | "busy" | "aiBusy" | "failed" | null;
  /** When the AI's allowance is used up: minutes until it frees up, as the provider said. */
  retryInMinutes?: number | null;
}

const SUGGESTION_ICONS: Record<"history" | "goal" | "chart" | "team" | "oneOnOne" | "go", IconComponent> = {
  history: History, goal: Target, chart: BarChart3, team: Team, oneOnOne: OneOnOnes, go: ChevronRight,
};

const PAGE_ICONS: Partial<Record<SearchIcon, IconComponent>> = { oneOnOne: OneOnOnes, goal: Target, team: Team, report: BarChart3, praise: Star, chart: Team };

const STATUS_TONE: Record<string, string> = {
  OffTrack: "text-destructive",
  AtRisk: "text-primary-ink",
  OnTrack: "text-success",
};

/** A translator for keys built at run time (lookup kinds, states, suggestion ids); apps that type their keys strictly can't check those. */
type Words = ((key: string, values?: Record<string, string | number>) => string) & { has: (key: string) => boolean };

function useWords(namespace: "auth.assistant" | "auth.search"): Words {
  return useTranslations(namespace as never) as unknown as Words;
}

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Ask Fusion (B-147): a round bubble in the corner that opens a floating window on every page (Ctrl/⌘ J), with a hello
 * above it when someone has a moment today. It answers from the company's own data within what the asker may see, shows
 * each lookup as it runs, then the answer as real rows, bars or a timeline. With answers off it still finds people and pages.
 */
export function AskFusion() {
  const { viewer } = useFusionViewer();
  const viewing = useViewAs();
  if (!viewer?.tenantId || !canAskFusion(viewer, Boolean(viewing))) return null;
  return <AskFusionLauncher tenantId={viewer.tenantId} userId={viewer.userId} />;
}

const noSubscription = () => () => {};

function AskFusionLauncher({ tenantId, userId }: { tenantId: string; userId: string }) {
  const t = useWords("auth.assistant");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  // Show me (B-521): the window steps aside while its tour runs, the conversation kept; the bubble brings it back.
  const [aside, setAside] = useState(false);
  const [pending, setPending] = useState<string | null>(null);
  const [helloHidden, setHelloHidden] = useState(true);
  const onClient = useSyncExternalStore(noSubscription, () => true, () => false);
  const today = localToday();
  const around = useAroundTheCompany();
  const status = useAssistantStart("", tenantId, userId, true);
  const hello = useMemo(() => pickHello(around.data ?? [], today), [around.data, today]);

  // Home already carries these moments on its own line, so the hello stays off it (B-532); setting the company up
  // (the import, then inviting people) keeps its corner for its own actions (B-756).
  const pathname = usePathname();
  useEffect(() => {
    const path = window.location.pathname;
    const quiet = path === "/" || path.startsWith("/core/import") || path.startsWith("/core/people/invite");
    setHelloHidden(quiet || browserStorage()?.getItem(helloStorageKey(tenantId, userId)) === today);
  }, [tenantId, userId, today, pathname]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        setAside(false);
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    const stop = onOpenAskFusion((question) => {
      setOpen(true);
      setAside(false);
      if (question?.trim()) setPending(question.trim());
    });
    return () => {
      window.removeEventListener("keydown", onKey);
      stop();
    };
  }, []);

  const hideHello = () => {
    setHelloHidden(true);
    try {
      browserStorage()?.setItem(helloStorageKey(tenantId, userId), today);
    } catch {
      // Storage blocked: the hello simply comes back on the next page.
    }
  };

  const day = (date: string) => dateFormatter({ weekday: "long", timeZone: "UTC" }, locale).format(new Date(`${date.slice(0, 10)}T00:00:00Z`));
  const momentLine = (moment: (typeof hello)[number], short: boolean) => {
    const name = firstNameOf(moment.displayName);
    const isToday = moment.date.slice(0, 10) === today;
    if (moment.kind === "Joins") return isToday ? t("hello.joinsToday", { name }) : t(short ? "hello.joinsOnShort" : "hello.joinsOn", { name, day: day(moment.date) });
    return isToday
      ? t("hello.yearsToday", { name, years: moment.years ?? 1 })
      : t(short ? "hello.yearsOnShort" : "hello.yearsOn", { name, years: moment.years ?? 1, day: day(moment.date) });
  };
  const showHello = !open && !helloHidden && hello.length > 0 && status.data?.answers === "on";
  // Once a day: seen on one page, it doesn't follow HR onto the next.
  useEffect(() => {
    if (!showHello) return;
    try {
      browserStorage()?.setItem(helloStorageKey(tenantId, userId), today);
    } catch {
      // Storage blocked: the hello comes back on the next page.
    }
  }, [showHello, tenantId, userId, today]);

  // The top bar's blurred header is a containing block for `fixed` children, so the bubble, its hello and the window
  // are drawn on the body to sit in the screen's corner (B-507). Nothing to draw on the server.
  if (!onClient) return null;
  return createPortal(
    <>
      {showHello ? (
        <div
          className="fixed bottom-[5.75rem] end-6 max-sm:end-4 z-40 flex w-[18.25rem] items-center gap-2.5 rounded-surface rounded-ee-detail border border-border bg-popover py-2.5 pe-2 ps-2.5 text-popover-foreground shadow-overlay animate-in fade-in-0 zoom-in-90 slide-in-from-bottom-2 duration-300 ease-emphasized [animation-delay:350ms] [animation-fill-mode:both]"
        >
          <button
            type="button"
            className="flex min-w-0 flex-1 items-center gap-2.5 text-start"
            onClick={() => {
              hideHello();
              setOpen(true);
              setPending(t("suggest.anniversaries"));
            }}
          >
            <Faces faces={hello.map((m) => ({ name: m.displayName, photoUrl: m.photoUrl }))} />
            <span className="min-w-0 flex-1 text-[0.84375rem] leading-snug">
              {momentLine(hello[0]!, false)}
              {hello[1] ? <small className="block text-xs text-muted-foreground">{momentLine(hello[1], true)}</small> : null}
            </span>
          </button>
          <Button variant="ghost" size="icon-sm" aria-label={t("hello.dismiss")} onClick={hideHello}>
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      ) : null}

      {open ? (
        <AskFusionWindow
          tenantId={tenantId}
          userId={userId}
          pending={pending}
          onPendingTaken={() => setPending(null)}
          onClose={() => setOpen(false)}
          aside={aside}
          onStepAside={() => setAside(true)}
        />
      ) : null}

      <button
        type="button"
        aria-label={open && !aside ? t("close") : t("openLabel")}
        aria-expanded={open && !aside}
        data-tour={AROUND_SPOTS.ask}
        data-bottom-bar
        onClick={() => {
          if (aside) return setAside(false);
          setOpen((value) => !value);
        }}
        className="fixed bottom-6 end-6 max-sm:end-4 max-sm:bottom-4 z-50 grid size-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_20px_-8px_oklch(0_0_0/0.55),0_2px_6px_-2px_oklch(0_0_0/0.4)] transition-transform duration-[var(--duration-fast)] hover:scale-[1.06] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {open && !aside ? (
          <X key="close" aria-hidden className="size-[1.625rem] animate-in spin-in-90 zoom-in-75 duration-200 ease-emphasized" />
        ) : (
          <AskFusionMark key="mark" aria-hidden className="size-[1.625rem] animate-in zoom-in-75 duration-200 ease-emphasized" />
        )}
        {open && aside ? (
          <span aria-hidden className="absolute -end-0.5 -top-0.5 size-3.5 rounded-full bg-success ring-3 ring-background" />
        ) : null}
      </button>
    </>,
    document.body,
  );
}

function useAssistantStart(page: string, tenantId: string, userId: string, enabled: boolean) {
  const api = useMemo(() => createAssistantApi(createPlatformApiClient()), []);
  return useApiQuery<AssistantStartDto>(assistantKeys.start(tenantId, userId, page), (signal) => api.start(page, signal), {
    enabled, retry: false, staleTime: 60_000,
  });
}

function AskFusionWindow({
  tenantId,
  userId,
  pending,
  onPendingTaken,
  onClose,
  aside,
  onStepAside,
}: {
  tenantId: string;
  userId: string;
  pending: string | null;
  onPendingTaken: () => void;
  onClose: () => void;
  aside: boolean;
  onStepAside: () => void;
}) {
  const t = useWords("auth.assistant");
  const locale = useLocale();
  const { user } = useAuth();
  const [page] = useState(() => (typeof window === "undefined" ? "/" : window.location.pathname));
  const start = useAssistantStart(page, tenantId, userId, true);
  const around = useAroundTheCompany();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [working, setWorking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const nextId = useRef(1);
  const today = localToday();
  const answers = start.data?.answers;
  const context = start.data?.context ?? null;
  const rights = useMemo(() => suggestionRights(user), [user]);
  const learn = useLearnFusion();
  const tours = useMemo(() => learn.all.map((entry) => ({ id: entry.id, about: entry.about })), [learn.all]);
  const { here } = useTourBoard();
  const showMe = useCallback(
    (entry: TourEntry) => {
      onStepAside();
      takeTour(entry, here.includes(entry.id), "ask");
    },
    [onStepAside, here],
  );
  const longDay = useCallback(
    (date: string) => dateFormatter({ day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }, locale).format(new Date(`${date.slice(0, 10)}T00:00:00Z`)),
    [locale],
  );
  const shortDay = useCallback(
    (date: string) => dateFormatter({ day: "numeric", month: "short", timeZone: "UTC" }, locale).format(new Date(`${date.slice(0, 10)}T00:00:00Z`)),
    [locale],
  );
  const suggestions = useMemo(
    () => buildSuggestions(context, rights, around.data ?? [], today, shortDay),
    [context, rights, around.data, today, shortDay],
  );

  const ask = useCallback((question: string) => {
    const q = question.trim();
    if (!q) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = nextId.current++;
    const history = turns.filter((turn) => turn.answer).slice(-6).map((turn) => ({ question: turn.question, answer: turn.answer!.text }));
    setTurns((list) => [...list, { id, question: q, lookups: [], answer: null, error: null }]);
    setText("");
    setWorking(true);
    const update = (change: (turn: Turn) => Turn) => setTurns((list) => list.map((turn) => (turn.id === id ? change(turn) : turn)));
    void askAssistant({ question: q, page, history, tours }, (event) => {
      if (event.type === "lookup") {
        update((turn) => {
          const line: LookupLine = { id: event.id, kind: event.kind, state: event.state, subject: event.subject, count: event.count, faces: event.faces ?? [] };
          const at = turn.lookups.findIndex((item) => item.id === event.id);
          return { ...turn, lookups: at < 0 ? [...turn.lookups, line] : turn.lookups.map((item, i) => (i === at ? { ...item, ...line, subject: line.subject ?? item.subject } : item)) };
        });
      } else if (event.type === "answer") {
        update((turn) => ({ ...turn, answer: event }));
      } else {
        update((turn) => ({ ...turn, error: event.code, retryInMinutes: event.retryInMinutes ?? null }));
      }
    }, controller.signal)
      .catch(() => update((turn) => ({ ...turn, error: "unavailable" })))
      .finally(() => {
        if (abortRef.current === controller) setWorking(false);
      });
  }, [page, turns, tours]);

  useEffect(() => {
    if (pending && answers === "on") {
      ask(pending);
      onPendingTaken();
    } else if (pending && answers) {
      setText(pending);
      onPendingTaken();
    }
  }, [pending, answers, ask, onPendingTaken]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    if (aside) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, aside]);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: "smooth" });
  }, [turns]);

  const answering = answers === "on";
  const firstTurns = turns.length === 0;

  return (
    <section
      aria-label={t("title")}
      hidden={aside}
      className="fixed bottom-24 end-6 max-sm:end-4 z-50 flex max-h-[min(48.75rem,calc(100vh-8rem))] w-[27.5rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-surface border border-border bg-popover text-popover-foreground shadow-overlay animate-in fade-in-0 zoom-in-[0.985] slide-in-from-bottom-1 duration-200 ease-emphasized"
    >
      <header className="flex items-center gap-2.5 border-b border-border py-3.5 pe-3.5 ps-[1.125rem]">
        <AskFusionMark aria-hidden className="size-[1.375rem] shrink-0" />
        <h2 className="text-base font-medium leading-snug">{t("title")}</h2>
        {context ? (
          <span className="inline-flex h-[1.625rem] min-w-0 items-center gap-1.5 rounded-full bg-inlay pe-2.5 ps-[3px] text-[0.78125rem] text-muted-foreground">
            <Face name={context.name} photoUrl={context.photoUrl} className="size-5 text-[0.5rem]" />
            <span className="truncate">{context.name}</span>
          </span>
        ) : null}
        <span className="flex-1" />
        <Button variant="ghost" size="icon-sm" aria-label={t("close")} onClick={onClose}>
          <X aria-hidden className="size-4" />
        </Button>
      </header>

      <div ref={bodyRef} className="grid min-h-0 flex-1 content-start gap-4 overflow-auto px-[1.125rem] pb-[1.125rem] pt-4">
        {start.isLoading ? (
          <div className="grid gap-2" aria-busy>
            {[0.7, 0.55, 0.62].map((w) => <div key={w} className="h-11 rounded-inset bg-foreground/[0.06]" style={{ width: `${w * 100}%` }} />)}
          </div>
        ) : !answering ? (
          <Finder state={answers ?? "unavailable"} query={text} onGo={onClose} />
        ) : (
          <>
            {firstTurns ? (
              <Suggestions suggestions={suggestions} onAsk={ask} longDay={longDay} />
            ) : null}
            {turns.map((turn, index) => (
              <TurnView
                key={turn.id}
                turn={turn}
                last={index === turns.length - 1}
                onAsk={ask}
                onGo={onClose}
                onShowMe={showMe}
                listed={learn.all}
                longDay={longDay}
                shortDay={shortDay}
                today={today}
              />
            ))}
          </>
        )}
      </div>

      <footer className="border-t border-border bg-popover p-3">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (answering && !working) ask(text);
          }}
          className={cn(
            "flex min-h-[2.875rem] items-center gap-2 rounded-control border border-input bg-field pe-[7px] ps-3.5 text-sm transition-colors focus-within:border-primary/40",
          )}
        >
          <input
            ref={inputRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={500}
            aria-label={t("composer")}
            placeholder={answering ? t("placeholder") : t("findPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
          />
          {answering ? (
            <button
              type="submit"
              aria-label={t("send")}
              disabled={!text.trim() || working}
              className={cn(
                "ms-auto grid size-8 shrink-0 place-items-center rounded-control-sm bg-muted text-muted-foreground transition-colors",
                text.trim() && !working && "bg-primary text-primary-foreground",
              )}
            >
              {working ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <ArrowUp aria-hidden className="size-4" />}
            </button>
          ) : null}
        </form>
      </footer>
    </section>
  );
}

function Suggestions({ suggestions, onAsk, longDay }: { suggestions: Suggestion[]; onAsk: (q: string) => void; longDay: (d: string) => string }) {
  const t = useWords("auth.assistant");
  const words = (s: Suggestion) => t(`suggest.${s.id}`, { ...s.values, date: typeof s.values.date === "string" ? longDay(s.values.date) : "" });
  return (
    <div className="-mx-2.5 -my-1.5 grid gap-0.5">
      {suggestions.map((s) => {
        const Icon = s.end.kind === "icon" ? SUGGESTION_ICONS[s.end.icon] : null;
        return (
          <button
            key={s.id}
            type="button"
            onClick={() => onAsk(words(s))}
            className="flex min-h-[2.875rem] items-center gap-3 rounded-inset px-2.5 py-2 text-start text-sm transition-colors hover:bg-accent"
          >
            <span className="min-w-0 flex-1">{words(s)}</span>
            <span className="inline-flex shrink-0 items-center gap-1.5 text-[0.78125rem] text-muted-foreground">
              {s.end.kind === "faces" ? <Faces faces={s.end.faces} more={s.end.more} /> : null}
              {s.end.kind === "text" ? s.end.text : null}
              {Icon ? <Icon aria-hidden className="size-4" /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function TurnView({
  turn,
  last,
  onAsk,
  onGo,
  onShowMe,
  listed,
  longDay,
  shortDay,
  today,
}: {
  turn: Turn;
  last: boolean;
  onAsk: (q: string) => void;
  onGo: () => void;
  onShowMe: (entry: TourEntry) => void;
  /** The tours the asker can take: an answer's tour is offered only when it's one of them. */
  listed: TourEntry[];
  longDay: (d: string) => string;
  shortDay: (d: string) => string;
  today: string;
}) {
  const t = useWords("auth.assistant");
  const { viewer } = useFusionViewer();
  const answer = turn.answer;
  return (
    <article className="grid gap-4">
      <div className="flex items-start gap-2.5 text-[0.84375rem] leading-snug text-muted-foreground">
        <PersonAvatar name={viewer?.fullName ?? ""} size="xs" className="-mt-0.5" />
        <span>{turn.question}</span>
      </div>

      {!answer && !turn.error ? <Lookups lines={turn.lookups} /> : null}

      {turn.error ? (
        <div className="grid gap-3">
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            {turn.error === "aiBusy" && turn.retryInMinutes && turn.retryInMinutes > 1 ? t("errors.aiBusyFor", { minutes: turn.retryInMinutes }) : t(`errors.${turn.error}`)}
          </p>
          {last && turn.error !== "off" ? (
            <div><Button variant="outline" size="sm" onClick={() => onAsk(turn.question)}><RotateCcw aria-hidden />{t("tryAgain")}</Button></div>
          ) : null}
        </div>
      ) : null}

      {answer ? (
        <>
          {answer.blocks.some((b) => b.kind === "figure") ? null : <p className="text-[0.9375rem] leading-normal">{answer.text}</p>}
          {answer.blocks.map((block, i) => (
            <BlockView key={i} block={block} text={answer.text} onGo={onGo} longDay={longDay} shortDay={shortDay} today={today} />
          ))}
          {answer.tour && listed.some((entry) => entry.id === answer.tour) ? (
            <ShowMeRow entry={tourEntry(answer.tour)!} pages={answer.pages} onShowMe={onShowMe} onGo={onGo} />
          ) : answer.pages.length ? (
            <PageRows ids={answer.pages} onGo={onGo} />
          ) : null}
          {answer.lookedAt.length ? (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Eye aria-hidden className="size-3.5 shrink-0" />
              <span>{t("lookedAt", { what: lookedAtWords(answer.lookedAt, t), date: shortDay(answer.asOf) })}</span>
            </p>
          ) : null}
          {last && answer.followups.length ? (
            <div className="flex flex-wrap gap-1.5">
              {answer.followups.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => onAsk(f)}
                  className="inline-flex h-7 items-center gap-1.5 rounded-control-sm border border-border px-2.5 text-[0.8rem] transition-colors hover:bg-accent"
                >
                  <Plus aria-hidden className="size-3.5 text-muted-foreground" />
                  {f}
                </button>
              ))}
            </div>
          ) : null}
        </>
      ) : null}
    </article>
  );
}

function lookedAtWords(items: Answer["lookedAt"], t: Words): string {
  const names = [...new Set(items.map((item) => t(`seen.${item.kind}`, { subject: item.subject ?? "" })))];
  return names.join(", ");
}

/** Lookups whose line names what they read once it's known ("Aicha's job history"); a plain line until then. */
const NAMED_LOOKUPS = new Set<AssistantLookupKind>(["person", "history", "count", "moments", "goals", "texts", "roles"]);
const DRAFT_LOOKUPS = new Set<AssistantLookupKind>(["draftChange", "draftPraise"]);

function Lookups({ lines }: { lines: LookupLine[] }) {
  const t = useWords("auth.assistant");
  const allDone = lines.length > 0 && lines.every((line) => line.state !== "running");
  const faces = lines.flatMap((line) => line.faces).slice(0, 12);
  const row = (key: string, label: string, state: AssistantLookupState, end?: string) => (
    <div key={key} className="flex items-center gap-2.5 text-[0.8125rem] animate-in fade-in-0 duration-150">
      <span className="grid size-4 shrink-0 place-items-center">
        {state === "running"
          ? <Loader2 aria-hidden className="size-4 animate-spin text-muted-foreground" />
          : state === "done" ? <CircleCheck aria-hidden className="size-4 text-success animate-in zoom-in-50 duration-200" />
            : <Info aria-hidden className="size-4 text-muted-foreground" />}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {end ? <span className="shrink-0 text-muted-foreground animate-in fade-in-0">{end}</span> : null}
    </div>
  );
  // A module that plugs in a kind this window has no words for reads as "A lookup", never a raw key.
  const label = (line: LookupLine) => {
    const kind = t.has(`lookups.${line.kind}`) ? line.kind : "unknown";
    return !line.subject && NAMED_LOOKUPS.has(kind) ? t(`lookups.${kind}Any`) : t(`lookups.${kind}`, { subject: line.subject ?? "" });
  };
  return (
    <div className="grid gap-2" aria-live="polite">
      {lines.length === 0 ? row("think", t("lookups.thinking"), "running") : null}
      {lines.map((line) => row(
        line.id,
        label(line),
        line.state,
        line.state === "running" ? undefined
          : line.state === "done" ? (DRAFT_LOOKUPS.has(line.kind) ? t("lookups.checked") : line.count != null ? t("lookups.found", { count: line.count }) : undefined)
            : t(`lookups.${line.state}`),
      ))}
      {allDone ? row("compose", t("lookups.composing"), "running") : null}
      {faces.length ? (
        <div className="flex flex-wrap gap-1 pt-1">
          {faces.map((face, i) => (
            <span key={`${face.name}-${i}`} className="animate-in fade-in-0 slide-in-from-bottom-1.5 zoom-in-90 duration-300 ease-emphasized [animation-fill-mode:both]" style={{ animationDelay: `${i * 80}ms` }}>
              <Face name={face.name} photoUrl={face.photoUrl} size="sm" />
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function BlockView({
  block,
  text,
  onGo,
  longDay,
  shortDay,
  today,
}: {
  block: AssistantBlock;
  text: string;
  onGo: () => void;
  longDay: (d: string) => string;
  shortDay: (d: string) => string;
  today: string;
}) {
  switch (block.kind) {
    case "people":
      return <PeopleRows rows={block.people} onGo={onGo} shortDay={shortDay} today={today} />;
    case "figure":
      return <Figure block={block} text={text} onGo={onGo} />;
    case "timeline":
      return <Timeline block={block} onGo={onGo} longDay={longDay} today={today} />;
    case "goals":
      return <Goals block={block} onGo={onGo} />;
    case "meetings":
      return <Meetings block={block} onGo={onGo} longDay={longDay} />;
    case "quotes":
      return <Quotes block={block} onGo={onGo} shortDay={shortDay} />;
    case "change":
      return <ChangeDraft block={block} onGo={onGo} shortDay={shortDay} today={today} />;
    case "praise":
      return <PraiseDraft block={block} onGo={onGo} />;
  }
}

type ChangeOutcome = { state: "made" | "sent" | "failed"; changeId?: string; requestId?: string; message?: string };

function apiMessage(error: unknown): string | undefined {
  return error instanceof ApiError && error.status < 500 ? error.errors[0] : undefined;
}

/**
 * A change of manager drafted by Ask Fusion (C3), ported from explorer 2: each person checked by Core HR's rules, both
 * teams before and after, then one Confirm that sends each checked request to Core HR's own propose, and Undo after.
 */
function ChangeDraft({ block, onGo, shortDay, today }: { block: AssistantChangeDraft; onGo: () => void; shortDay: (d: string) => string; today: string }) {
  const t = useWords("auth.assistant");
  const locale = useLocale();
  const api = useMemo(() => {
    const client = createPlatformApiClient();
    return { changes: createCoreChangesApi(client), people: createCorePeopleApi(client) };
  }, []);
  const [phase, setPhase] = useState<"checked" | "saving" | "done" | "undoing" | "undone">("checked");
  const [outcomes, setOutcomes] = useState<Record<string, ChangeOutcome>>({});
  const [undoFailed, setUndoFailed] = useState<string | null>(null);
  const doable = block.items.filter((item) => item.state !== "refused" && item.request);
  const allApproval = doable.length > 0 && doable.every((item) => item.state === "approval");
  const weekday = dateFormatter({ weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }, locale).format(new Date(`${block.date}T00:00:00Z`));
  const made = Object.values(outcomes).filter((outcome) => outcome.state !== "failed");
  const undoable = block.items.filter((item) => item.canUndo && outcomes[item.person.employeeKey] && outcomes[item.person.employeeKey]!.state !== "failed");

  const confirm = async () => {
    setPhase("saving");
    const next: Record<string, ChangeOutcome> = {};
    // One after another: each move changes the teams the next one is checked against.
    for (const item of doable) {
      try {
        const result = await api.changes.propose(item.person.employeeKey, item.request!);
        next[item.person.employeeKey] = result.change ? { state: "made", changeId: result.change.id } : { state: "sent", requestId: result.request?.id };
      } catch (error) {
        next[item.person.employeeKey] = { state: "failed", message: apiMessage(error) };
      }
    }
    setOutcomes(next);
    setPhase("done");
  };

  const undo = async () => {
    setPhase("undoing");
    setUndoFailed(null);
    for (const item of undoable) {
      const outcome = outcomes[item.person.employeeKey]!;
      try {
        if (outcome.changeId) await api.people.cancelChange(outcome.changeId);
        else if (outcome.requestId) await api.changes.withdraw(outcome.requestId);
      } catch (error) {
        setUndoFailed(apiMessage(error) ?? t("change.undoFailed"));
        setPhase("done");
        return;
      }
    }
    setPhase("undone");
  };

  const rowState = (item: AssistantChangeDraft["items"][number]) => {
    const outcome = outcomes[item.person.employeeKey];
    if (phase === "undone" && outcome && outcome.state !== "failed") return <span className="text-[0.8125rem] text-muted-foreground">{t("change.undone")}</span>;
    if (outcome?.state === "failed") return <span className="max-w-[11rem] text-end text-[0.78125rem] leading-snug text-destructive">{outcome.message ?? t("change.failed")}</span>;
    if (outcome?.state === "made") return <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-success"><CircleCheck aria-hidden className="size-4" />{block.date > today ? t("change.scheduled") : t("change.made")}</span>;
    if (outcome?.state === "sent") return <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground"><Send aria-hidden className="size-4" />{t("change.sent")}</span>;
    if (phase === "saving" && item.state !== "refused") return <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground"><Loader2 aria-hidden className="size-4 animate-spin" />{t("change.saving")}</span>;
    if (item.state === "refused") return <span className="max-w-[11rem] text-end text-[0.78125rem] leading-snug text-muted-foreground">{item.message ?? t("change.refused")}</span>;
    if (item.state === "approval") return <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground"><Info aria-hidden className="size-4" />{t("change.approval")}</span>;
    return <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-success"><Check aria-hidden className="size-4" />{t("change.ready")}</span>;
  };

  const sentOnly = made.length > 0 && made.every((outcome) => outcome.state === "sent");
  return (
    <div className="grid gap-4">
      {phase === "done" || phase === "undoing" ? (
        made.length ? (
          <div className="flex items-center gap-2.5 animate-in fade-in-0 duration-200">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success-subtle text-success"><Check aria-hidden className="size-4" /></span>
            <div>
              <div className="text-base font-medium leading-snug">
                {sentOnly ? t("change.doneSent") : block.date > today ? t("change.doneScheduled", { day: weekday }) : t("change.doneMade", { day: weekday })}
              </div>
              <div className="text-[0.8125rem] text-muted-foreground">{t("change.doneMeta", { count: made.length })}</div>
            </div>
          </div>
        ) : null
      ) : null}
      {phase === "undone" ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><RotateCcw aria-hidden className="size-4" />{t("change.undoneTitle")}</p>
      ) : null}

      <div className="overflow-hidden rounded-menu border border-border">
        <div className="flex items-center gap-2.5 px-3.5 pb-2.5 pt-3">
          <b className="text-sm font-semibold">{t("change.title")}</b>
          <span className="ms-auto text-[0.8125rem] text-muted-foreground">{t("change.from", { day: weekday })}</span>
        </div>
        <div className="flex items-center gap-2 px-3.5 pb-3 text-[0.8125rem]">
          {block.from ? (
            <>
              <Face name={block.from.name} photoUrl={block.from.photoUrl} size="xs" />
              <span className="truncate">{block.from.name}</span>
              <ArrowRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            </>
          ) : null}
          <Face name={block.to.name} photoUrl={block.to.photoUrl} size="xs" />
          <span className="truncate">{block.to.name}</span>
        </div>
        <div className="border-t border-border px-3.5 py-1">
          {block.items.map((item) => (
            <div key={item.person.employeeKey} className="-mx-1.5 flex min-h-12 items-center gap-3 px-1.5 py-1.5">
              <Face name={item.person.name} photoUrl={item.person.photoUrl} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm leading-snug">{item.person.name}</div>
                <div className="truncate text-[0.78125rem] leading-snug text-muted-foreground">{[item.person.jobTitle, item.person.unit].filter(Boolean).join(", ")}</div>
              </div>
              <span className="shrink-0">{rowState(item)}</span>
            </div>
          ))}
        </div>
        {block.reach.length ? (
          <div className="grid gap-2 border-t border-border px-3.5 pb-3 pt-2.5">
            {block.reach.map((team, index) => (
              <div key={team.name} className="flex items-center gap-2.5 text-[0.8125rem]">
                <span className="w-28 shrink-0 truncate text-muted-foreground">{t("change.team", { name: firstNameOf(team.name) })}</span>
                <span className="flex min-w-0 -space-x-1.5 rtl:space-x-reverse">
                  {team.faces.map((face, i) => <Face key={`${face.name}-${i}`} name={face.name} photoUrl={face.photoUrl} size="xs" className="ring-2 ring-popover" />)}
                  {index === 0 ? team.joining.map((face, i) => (
                    <span
                      key={`new-${face.name}-${i}`}
                      className={cn("rounded-full ring-2 ring-popover", phase === "done" && "animate-in fade-in-0 zoom-in-75 duration-300 [animation-fill-mode:both]")}
                      style={{ animationDelay: `${120 + i * 110}ms` }}
                    >
                      <Face name={face.name} photoUrl={face.photoUrl} size="xs" className="outline outline-[1.5px] outline-offset-1 outline-primary/60" />
                    </span>
                  )) : null}
                </span>
                <span className="ms-auto shrink-0 font-semibold">
                  <span className="font-normal text-muted-foreground">{team.before} → </span>{team.after}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {undoFailed ? <p className="text-sm text-destructive">{undoFailed}</p> : null}
      <div className="flex flex-wrap gap-2">
        {phase === "checked" || phase === "saving" ? (
          <>
            {doable.length ? (
              <Button size="sm" disabled={phase === "saving"} onClick={() => void confirm()}>
                {phase === "saving" ? <Loader2 aria-hidden className="animate-spin" /> : null}
                {allApproval ? t("change.confirmApproval", { count: doable.length }) : t("change.confirm", { count: doable.length, day: shortDay(block.date) })}
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={() => go(`/core/people/${encodeURIComponent(block.items[0]!.person.employeeKey)}`, onGo)}>{t("change.edit")}</Button>
          </>
        ) : phase === "done" || phase === "undoing" ? (
          <>
            <Button size="sm" variant="outline" onClick={() => go("/core/changes", onGo)}><ArrowUpRight aria-hidden />{t("change.seeChanges")}</Button>
            {undoable.length ? (
              <Button size="sm" variant="ghost" disabled={phase === "undoing"} onClick={() => void undo()}>
                {phase === "undoing" ? <Loader2 aria-hidden className="animate-spin" /> : <Undo2 aria-hidden />}{t("change.undo")}
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Praise Ask Fusion wrote for the asker to read, edit and post (D2); nothing is posted until they do. */
function PraiseDraft({ block, onGo }: { block: AssistantPraiseDraft; onGo: () => void }) {
  const t = useWords("auth.assistant");
  const api = useMemo(() => createConversationsApi(createPlatformApiClient()), []);
  const [message, setMessage] = useState(block.message);
  const [valueId, setValueId] = useState(block.valueId);
  const [phase, setPhase] = useState<"draft" | "posting" | "posted" | "undoing" | "undone">("draft");
  const [error, setError] = useState<string | null>(null);
  const [id] = useState(() => crypto.randomUUID());
  const names = block.people.map((person) => firstNameOf(person.name)).join(", ");

  const post = async () => {
    setPhase("posting");
    setError(null);
    try {
      await api.givePraise({ id, recipientEmployeeIds: block.people.map((person) => person.employeeId!).filter(Boolean), valueId, message: message.trim() });
      setPhase("posted");
    } catch (failure) {
      setError(apiMessage(failure) ?? t("praise.failed"));
      setPhase("draft");
    }
  };
  const undo = async () => {
    setPhase("undoing");
    try {
      await api.deletePraise(id);
      setPhase("undone");
    } catch (failure) {
      setError(apiMessage(failure) ?? t("change.undoFailed"));
      setPhase("posted");
    }
  };

  const editing = phase === "draft" || phase === "posting";
  return (
    <div className="grid gap-4">
      {phase === "posted" || phase === "undoing" ? (
        <div className="flex items-center gap-2.5 animate-in fade-in-0 duration-200">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-success-subtle text-success"><Check aria-hidden className="size-4" /></span>
          <div className="text-base font-medium leading-snug">{t("praise.posted", { names })}</div>
        </div>
      ) : null}
      {phase === "undone" ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><RotateCcw aria-hidden className="size-4" />{t("praise.undone")}</p> : null}
      <div className="overflow-hidden rounded-menu border border-border">
        <div className="flex items-center gap-2.5 px-3.5 pb-2.5 pt-3">
          <Star aria-hidden className="size-4 text-primary-ink" />
          <b className="text-sm font-semibold">{t("praise.title")}</b>
          <span className="flex min-w-0 -space-x-1.5 ms-auto rtl:space-x-reverse">
            {block.people.map((person) => <Face key={person.employeeKey} name={person.name} photoUrl={person.photoUrl} size="xs" className="ring-2 ring-popover" />)}
          </span>
          <span className="truncate text-[0.8125rem] text-muted-foreground">{names}</span>
        </div>
        <div className="border-t border-border px-3.5 py-3">
          {editing ? (
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={500}
              rows={3}
              aria-label={t("praise.message")}
              className="w-full resize-none rounded-control-sm border border-input bg-field px-3 py-2 text-sm leading-relaxed outline-none focus:border-primary/40"
            />
          ) : (
            <p className={cn("text-sm leading-relaxed", phase === "undone" && "text-muted-foreground line-through")}>{message}</p>
          )}
          <div className="mt-2.5">
            {editing ? (
              <FilterChips
                type="single"
                label={t("praise.value")}
                options={block.values.map((value) => ({ value: value.id, label: value.name }))}
                value={valueId}
                onChange={setValueId}
                disabled={phase === "posting"}
              />
            ) : (
              <span className="text-[0.8125rem] text-muted-foreground">{block.values.find((value) => value.id === valueId)?.name}</span>
            )}
          </div>
        </div>
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-wrap gap-2">
        {editing ? (
          <Button size="sm" disabled={phase === "posting" || !message.trim()} onClick={() => void post()}>
            {phase === "posting" ? <Loader2 aria-hidden className="animate-spin" /> : <Star aria-hidden />}{t("praise.post", { names })}
          </Button>
        ) : phase === "posted" || phase === "undoing" ? (
          <>
            <Button size="sm" variant="outline" onClick={() => go("/performance/feedback", onGo)}><ArrowUpRight aria-hidden />{t("praise.seeWall")}</Button>
            <Button size="sm" variant="ghost" disabled={phase === "undoing"} onClick={() => void undo()}>
              {phase === "undoing" ? <Loader2 aria-hidden className="animate-spin" /> : <Undo2 aria-hidden />}{t("change.undo")}
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function go(href: string, onGo: () => void) {
  onGo();
  window.location.assign(href);
}

function PeopleRows({ rows, onGo, shortDay, today }: { rows: AssistantPersonRow[]; onGo: () => void; shortDay: (d: string) => string; today: string }) {
  const t = useWords("auth.assistant");
  const { user } = useAuth();
  const praise = searchRights(user, true, false).performance;
  const groups = groupRows(rows, today);
  const weekday = (date: string) => shortDay(date);
  const open = (row: AssistantPersonRow) => row.employeeKey && go(`/core/people/${encodeURIComponent(row.employeeKey)}`, onGo);
  return (
    <div className="grid gap-3">
      {groups.map(({ group, rows: list }) => (
        <div key={group ?? "all"} className="grid gap-0.5">
          {group && group !== "today" ? <div className="py-1 text-xs text-muted-foreground">{t(`when.${group}`)}</div> : null}
          {list.map((row) => group === "today" && row.moment ? (
            <div key={row.employeeKey} className="-mx-3 flex items-center gap-3 rounded-inset bg-inlay px-3 py-2.5">
              <Face name={row.name} photoUrl={row.photoUrl} size="sm" />
              <button type="button" onClick={() => open(row)} className="min-w-0 flex-1 text-start">
                <div className="truncate text-sm leading-snug">{row.name}</div>
                <div className="truncate text-[0.78125rem] leading-snug text-muted-foreground">
                  {row.moment === "anniversary" ? t("rows.yearsToday", { years: row.years ?? 1, job: row.jobTitle ?? "" }) : row.moment === "joins" ? t("rows.joinsToday") : t("rows.backToday")}
                </div>
              </button>
              {praise && row.employeeId ? (
                <Button variant="outline" size="sm" onClick={() => go(`/performance/feedback?compose=praise&to=${encodeURIComponent(row.employeeId!)}`, onGo)}>
                  <Star aria-hidden />{t("rows.givePraise")}
                </Button>
              ) : null}
            </div>
          ) : (
            <button
              key={`${row.employeeKey}-${row.name}`}
              type="button"
              onClick={() => open(row)}
              className="-mx-2 flex min-h-[3.125rem] items-center gap-3 rounded-inset px-2 py-[0.4375rem] text-start transition-colors hover:bg-accent"
            >
              <Face name={row.name} photoUrl={row.photoUrl} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm leading-snug">{row.name}</span>
                <span className="block truncate text-[0.78125rem] leading-snug text-muted-foreground">{[row.jobTitle, row.unit].filter(Boolean).join(", ")}</span>
              </span>
              <span className="shrink-0 text-end">
                {row.moment && row.date ? (
                  <>
                    <span className="block text-[0.8125rem] font-semibold leading-tight">
                      {row.moment === "anniversary" ? t("rows.years", { years: row.years ?? 1 }) : t(`rows.${row.moment}`)}
                    </span>
                    <span className="block text-xs text-muted-foreground">{weekday(row.date)}</span>
                  </>
                ) : row.status ? (
                  <>
                    <span className="block text-[0.8125rem] font-semibold leading-tight">{row.progress ?? 0}%</span>
                    <span className={cn("block text-xs", STATUS_TONE[row.status] ?? "text-muted-foreground")}>{t.has(`status.${row.status}`) ? t(`status.${row.status}`) : row.status}</span>
                  </>
                ) : row.relation && row.relation !== "Self" ? (
                  <span className="whitespace-nowrap rounded-full bg-inlay px-2 py-px text-[0.71875rem] font-medium">{t(`relation.${row.relation}`)}</span>
                ) : null}
              </span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function Figure({ block, text, onGo }: { block: Extract<AssistantBlock, { kind: "figure" }>; text: string; onGo: () => void }) {
  const t = useWords("auth.assistant");
  const { user } = useAuth();
  const max = Math.max(1, ...block.bars.map((bar) => bar.value));
  const grouped = block.bars.some((bar) => bar.group);
  const sections = grouped
    ? [...new Set(block.bars.map((bar) => bar.group ?? ""))].map((group) => ({ group, bars: block.bars.filter((bar) => (bar.group ?? "") === group) }))
    : [{ group: "", bars: block.bars }];
  let index = 0;
  return (
    <div className="grid gap-4">
      <div className="flex items-baseline gap-2.5">
        <span className="text-4xl font-bold leading-none tracking-tight tabular-nums">{block.total}</span>
        <span className="text-sm text-muted-foreground">{t("figure.label", { count: block.bars.length, field: block.groupLabel.toLocaleLowerCase() })}</span>
      </div>
      <p className="-mt-2 text-[0.9375rem] leading-normal">{text}</p>
      <div className="grid gap-3.5">
        {sections.map(({ group, bars }) => (
          <div key={group || "all"} className="grid gap-1.5">
            {group ? (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{group}</span>
                <span className="tabular-nums">{bars.reduce((sum, bar) => sum + bar.value, 0)}</span>
              </div>
            ) : null}
            {bars.map((bar) => {
              const delay = index++ * 70;
              return (
                <div key={bar.label} className="grid min-h-[1.625rem] grid-cols-[8.25rem_minmax(0,1fr)_1.75rem] items-center gap-3">
                  <span className="truncate text-[0.8125rem]">{bar.label}</span>
                  <span className="h-2.5">
                    <span
                      className="block h-2.5 origin-left rounded-detail bg-chart-1/75 animate-in [--tw-enter-scale:0] duration-500 ease-emphasized [animation-fill-mode:both] rtl:origin-right"
                      style={{ width: `${(bar.value / max) * 100}%`, animationDelay: `${delay}ms` } as CSSProperties}
                    />
                  </span>
                  <span className="text-end text-[0.8125rem] font-semibold tabular-nums">{bar.value}</span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {canViewCoreReports(user) ? (
        <div>
          <Button variant="outline" onClick={() => go(`/core/insights/reports/headcount?groupBy=${encodeURIComponent(block.groupBy)}&on=${block.on}`, onGo)}>
            <ArrowUpRight aria-hidden />{t("openInReports")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const day = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));

function Timeline({ block, onGo, longDay, today }: { block: Extract<AssistantBlock, { kind: "timeline" }>; onGo: () => void; longDay: (d: string) => string; today: string }) {
  const t = useWords("auth.assistant");
  const t0 = day(block.start);
  const t1 = Math.max(day(today), t0 + 86_400_000);
  const x = (date: string) => Math.min(100, Math.max(0, ((day(date) - t0) / (t1 - t0)) * 100));
  const current = block.segments.at(-1);
  const shownManager = block.asked ? block.askedManager : current?.manager ?? null;
  const since = block.asked ? block.askedSince : current?.from;
  const years: number[] = [];
  for (let y = Number(block.start.slice(0, 4)) + 1; y <= Number(today.slice(0, 4)); y++) years.push(y);
  const ticks = years.length > 5 ? years.filter((_, i) => i % Math.ceil(years.length / 5) === 0) : years;
  const first = firstNameOf(block.person.name);
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-3">
        {shownManager ? <PersonAvatar name={shownManager} size="lg" /> : null}
        <div>
          <div className="text-base font-medium">{shownManager ?? t("timeline.noManager")}</div>
          {since ? <div className="text-xs text-muted-foreground">{t("timeline.since", { name: first, date: longDay(since) })}</div> : null}
        </div>
      </div>
      <div className="relative h-[5.75rem]">
        <div className="absolute inset-x-0 top-[1.875rem] flex h-[2.125rem] gap-[3px]">
          {block.segments.map((segment) => {
            const width = x(segment.to ?? today) - x(segment.from);
            return (
              <span
                key={segment.from}
                style={{ flexBasis: `${width}%` }}
                className={cn(
                  "flex min-w-0 shrink-0 items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-control-sm px-2 text-xs",
                  segment.manager ? "bg-foreground/[0.11] text-foreground" : "bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--foreground)_9%,var(--popover))_0_7px,color-mix(in_oklab,var(--foreground)_3%,var(--popover))_7px_14px)] text-muted-foreground",
                )}
              >
                {segment.manager ? <><PersonAvatar name={segment.manager} className="size-[1.375rem] text-[0.5rem]" />{segment.manager}</> : t("timeline.noManager")}
              </span>
            );
          })}
        </div>
        {block.asked ? (
          <div className="absolute top-0 grid -translate-x-1/2 justify-items-center rtl:translate-x-1/2" style={{ insetInlineStart: `${x(block.asked)}%` }}>
            <span className="whitespace-nowrap rounded-detail bg-primary px-[7px] py-0.5 text-xs font-semibold text-primary-foreground">{longDay(block.asked)}</span>
            <span className="h-10 w-0.5 bg-primary" />
          </div>
        ) : null}
        <div className="absolute inset-x-0 top-[4.5rem] h-4 text-[0.71875rem] text-muted-foreground">
          {ticks.map((y) => (
            <span key={y} className="absolute -translate-x-1/2 rtl:translate-x-1/2" style={{ insetInlineStart: `${x(`${y}-01-01`)}%` }}>{y}</span>
          ))}
          <span className="absolute end-0">{t("timeline.today")}</span>
        </div>
      </div>
      <div>
        <Button variant="outline" onClick={() => go(`/core/people/${encodeURIComponent(block.person.employeeKey)}?tab=job`, onGo)}>
          <ArrowRight aria-hidden className="rtl:rotate-180" />{t("timeline.openJob")}
        </Button>
      </div>
    </div>
  );
}

function Goals({ block, onGo }: { block: Extract<AssistantBlock, { kind: "goals" }>; onGo: () => void }) {
  const t = useWords("auth.assistant");
  return (
    <div className="grid gap-3">
      <div className="flex items-baseline gap-2.5">
        <span className="text-2xl font-semibold leading-none tabular-nums">{block.progress}%</span>
        <span className="text-sm text-muted-foreground">{block.person ? t("goals.theirs", { name: firstNameOf(block.person.name), cycle: block.cycleName }) : t("goals.yours", { cycle: block.cycleName })}</span>
      </div>
      <div className="grid gap-2">
        {block.goals.map((goal, i) => (
          <div key={i} className="grid gap-1">
            <div className="flex items-baseline justify-between gap-3 text-[0.8125rem]">
              <span className="min-w-0 truncate">{goal.title ?? t("goals.goal", { number: i + 1 })}</span>
              <span className={cn("shrink-0 text-xs", goal.status ? STATUS_TONE[goal.status] : "text-muted-foreground")}>
                {goal.status && t.has(`status.${goal.status}`) ? t(`status.${goal.status}`) : `${goal.progress}%`}
              </span>
            </div>
            <span className="h-1.5 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-chart-1/75" style={{ width: `${Math.min(100, goal.progress)}%` }} />
            </span>
          </div>
        ))}
      </div>
      <div>
        <Button variant="outline" onClick={() => go(block.person ? "/performance/goals?tab=unit" : "/performance/goals", onGo)}>
          <ArrowRight aria-hidden className="rtl:rotate-180" />{t(block.person ? "goals.openTeam" : "goals.openMine")}
        </Button>
      </div>
    </div>
  );
}

function Meetings({ block, onGo, longDay }: { block: Extract<AssistantBlock, { kind: "meetings" }>; onGo: () => void; longDay: (d: string) => string }) {
  const t = useWords("auth.assistant");
  const locale = useLocale();
  const time = (at: string) => dateFormatter({ hour: "numeric", minute: "2-digit" }, locale).format(new Date(at));
  return (
    <div className="grid gap-0.5">
      {block.meetings.map((m) => (
        <button
          key={m.seriesId}
          type="button"
          onClick={() => go(`/performance/one-on-ones/${encodeURIComponent(m.seriesId)}`, onGo)}
          className="-mx-2 flex min-h-[3.125rem] items-center gap-3 rounded-inset px-2 py-[0.4375rem] text-start transition-colors hover:bg-accent"
        >
          <PersonAvatar name={m.name} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm">{t("meetings.with", { name: m.name })}</span>
            <span className="block truncate text-[0.78125rem] text-muted-foreground">{m.jobTitle}</span>
          </span>
          <span className="shrink-0 text-end">
            {m.nextMeetingAt ? (
              <>
                <span className="block text-[0.8125rem] font-semibold">{longDay(m.nextMeetingAt)}</span>
                <span className="block text-xs text-muted-foreground">{time(m.nextMeetingAt)}</span>
              </>
            ) : <span className="text-xs text-muted-foreground">{t("meetings.none")}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

const QUOTE_ICONS: Record<AssistantQuote["kind"], IconComponent> = {
  goal: Target, update: Target, feedback: MessageSquareText, praise: Star, agenda: OneOnOnes, note: OneOnOnes,
  about: UserRound, change: ArrowLeftRight, request: ArrowLeftRight,
};

/** What people wrote (B-147 build 2b): each quote says what it is, who wrote it for whom, and opens where it lives. */
function Quotes({ block, onGo, shortDay }: { block: Extract<AssistantBlock, { kind: "quotes" }>; onGo: () => void; shortDay: (d: string) => string }) {
  const t = useWords("auth.assistant");
  return (
    <div className="grid gap-0.5">
      {block.quotes.map((q, index) => {
        const Icon = QUOTE_ICONS[q.kind] ?? MessageSquareText;
        const people = q.who && q.about
          ? t(q.kind === "change" || q.kind === "request" ? "quotes.byAbout" : "quotes.fromTo", { who: q.who, about: q.about })
          : (q.who ?? q.about);
        return (
          <button
            key={`${q.href}-${index}`}
            type="button"
            onClick={() => go(q.href, onGo)}
            className="-mx-2 flex items-start gap-3 rounded-inset px-2 py-2 text-start transition-colors hover:bg-accent"
          >
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-inlay text-muted-foreground">
              <Icon aria-hidden className="size-3.5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[0.78125rem] text-muted-foreground">
                {[t(`quotes.kind.${q.kind}`), people, q.date ? shortDay(q.date) : null].filter(Boolean).join(" · ")}
              </span>
              <span className="line-clamp-3 text-sm">{q.text}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function usePageWords(): SearchText {
  const t = useTranslations("auth.search");
  return useMemo<SearchText>(() => ({
    page: (id) => ({ label: t(`pages.${id}.label`), path: t(`pages.${id}.path`), keywords: t(`pages.${id}.keywords`) }),
    action: (id, name) => t(`actions.${id}`, { name: name ?? "" }),
    sub: {
      team: (count) => t("sub.team", { count }),
      place: (count) => t("sub.place", { count }),
      job: (count) => t("sub.job", { count }),
      objective: (_scope, yours) => (yours ? t("sub.yourObjective") : t("sub.objective")),
      oneOnOne: t("sub.oneOnOne"),
      reviewRound: t("sub.reviewRound"),
      cycle: t("sub.cycle"),
      report: t("sub.report"),
      chooseWho: t("sub.chooseWho"),
    },
    oneOnOneWith: (name) => t("oneOnOneWith", { name }),
    seeAll: (count, q) => t("seeAll", { count, q }),
  }), [t]);
}

/** A how-to's answer (B-521): Show me runs its tour on the real page, the window aside; beside it, its first page. */
function ShowMeRow({ entry, pages, onShowMe, onGo }: { entry: TourEntry; pages: string[]; onShowMe: (entry: TourEntry) => void; onGo: () => void }) {
  const t = useWords("auth.assistant");
  const { user } = useAuth();
  const words = usePageWords();
  const page = searchPages(user, searchRights(user, true, true)).find((item) => pages.includes(item.id));
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" onClick={() => onShowMe(entry)}>
        <Route aria-hidden />
        {t("showMe")}
      </Button>
      {page ? (
        <Button size="sm" variant="outline" onClick={() => go(page.href, onGo)}>
          <ArrowUpRight aria-hidden />
          {t("openPage", { page: words.page(page.id).label })}
        </Button>
      ) : null}
    </div>
  );
}

/** Pages the answer points to, only those the viewer can open (hide, don't deny). */
function PageRows({ ids, onGo }: { ids: string[]; onGo: () => void }) {
  const { user } = useAuth();
  const words = usePageWords();
  const pages = searchPages(user, searchRights(user, true, true)).filter((page) => ids.includes(page.id));
  if (!pages.length) return null;
  return (
    <div className="grid gap-0.5">
      {pages.map((page) => {
        const w = words.page(page.id);
        return <ThingRow key={page.id} icon={page.icon} label={w.label} sub={w.path} onClick={() => go(page.href, onGo)} />;
      })}
    </div>
  );
}

function ThingRow({ icon, label, sub, onClick }: { icon: SearchIcon; label: ReactNode; sub: string; onClick: () => void }) {
  const Icon = PAGE_ICONS[icon] ?? ChevronRight;
  const hue = ICON_HUE[icon];
  return (
    <button type="button" onClick={onClick} className="group -mx-2 flex min-h-[3.125rem] items-center gap-3 rounded-inset px-2 py-[0.4375rem] text-start transition-colors hover:bg-accent">
      <span
        style={hue ? ({ "--h": SEARCH_HUES[hue] } as CSSProperties) : undefined}
        className={cn("grid size-7 shrink-0 place-items-center rounded-detail bg-inlay text-muted-foreground", hue && "bg-[color:color-mix(in_oklab,var(--h)_15%,var(--inlay))] text-[color:var(--h)]")}
      >
        <Icon aria-hidden className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm">{label}</span>
        <span className="block truncate text-[0.78125rem] text-muted-foreground">{sub}</span>
      </span>
      <CornerDownLeft aria-hidden className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100" />
    </button>
  );
}

/** Answers off or unreachable: one quiet line, then people, teams and pages as the top bar's search finds them. */
function Finder({ state, query, onGo }: { state: "off" | "unavailable" | "on"; query: string; onGo: () => void }) {
  const t = useWords("auth.assistant");
  const ts = useWords("auth.search");
  const { user } = useAuth();
  const { viewer } = useFusionViewer();
  const words = usePageWords();
  const [settled, setSettled] = useState(query);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(query), 150);
    return () => clearTimeout(timer);
  }, [query]);
  const coreEntitled = visibleFusionModules(viewer).some((module) => module.key === "core");
  const performanceRight = searchRights(user, coreEntitled, false).performance;
  const q = settled.trim();
  const search = useFusionSearch(q, { open: true, core: coreEntitled, performance: performanceRight });
  const rights = searchRights(user, coreEntitled, search.core.data?.orgChart ?? false);
  const pages = searchPages(user, rights);
  const verbs = useMemo(() => ({ praise: ts("verbs.praise"), feedback: ts("verbs.feedback"), oneOnOne: ts("verbs.oneOnOne"), hire: ts("verbs.hire") }), [ts]);
  const results = q ? buildResults(q, "all", search.core.data, search.performance.data, pages, rights, verbs, words) : null;
  const groups = results?.groups.filter((group) => group.id === "people" || group.id === "pages" || group.id === "teams" || group.id === "do") ?? [];
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2 border-b border-border pb-3 text-[0.8125rem] text-muted-foreground">
        <Info aria-hidden className="size-4 shrink-0" />
        <span>{state === "off" ? t("off.line") : t("off.unavailable")}</span>
        {state === "off" && canAccessCoreSettings(user) ? (
          <button type="button" onClick={() => go("/core/settings/details", onGo)} className="ms-auto font-medium text-primary-ink hover:underline">{t("off.turnOn")}</button>
        ) : null}
      </div>
      {!q ? <p className="text-sm text-muted-foreground">{t("off.hint")}</p> : null}
      {groups.map((group) => (
        <div key={group.id} className="grid gap-0.5">
          <div className="py-1 text-xs text-muted-foreground">{ts(`groups.${group.id}`)}</div>
          {group.items.map((item: SearchItem) => item.kind === "person" ? (
            <button key={item.key} type="button" onClick={() => go(item.href, onGo)} className="-mx-2 flex min-h-[3.125rem] items-center gap-3 rounded-inset px-2 py-[0.4375rem] text-start transition-colors hover:bg-accent">
              <Face name={item.person.displayName} photoUrl={item.person.photoUrl} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{item.person.displayName}</span>
                <span className="block truncate text-[0.78125rem] text-muted-foreground">{[item.person.jobTitle, item.person.unitName].filter(Boolean).join(", ")}</span>
              </span>
              {item.person.relation && item.person.relation !== "Self" ? (
                <span className="whitespace-nowrap rounded-full bg-inlay px-2 py-px text-[0.71875rem] font-medium">{ts(`relation.${item.person.relation}`)}</span>
              ) : null}
            </button>
          ) : item.kind === "thing" ? (
            <ThingRow key={item.key} icon={item.icon} label={item.label} sub={item.sub} onClick={() => go(item.href, onGo)} />
          ) : item.kind === "allPeople" ? (
            <button key={item.key} type="button" onClick={() => go(item.href, onGo)} className="-mx-2 rounded-inset px-2 py-2 text-start text-sm text-muted-foreground hover:bg-accent">{item.label}</button>
          ) : null)}
        </div>
      ))}
      {q && results && groups.length === 0 && !search.core.isLoading ? (
        <p className="text-sm text-muted-foreground">{ts("nothing", { q })}</p>
      ) : null}
    </div>
  );
}

function Faces({ faces, more = 0 }: { faces: { name: string; photoUrl: string | null }[]; more?: number }) {
  return (
    <span className="inline-flex items-center">
      {faces.map((face, i) => (
        <span key={`${face.name}-${i}`} className={cn("rounded-full shadow-[0_0_0_2px_var(--popover)]", i > 0 && "-ms-1.5")}>
          <Face name={face.name} photoUrl={face.photoUrl} size="xs" />
        </span>
      ))}
      {more > 0 ? <span className="ms-1.5 text-xs text-muted-foreground">+{more}</span> : null}
    </span>
  );
}

/** A person's face with their photo when they have one, initials otherwise. */
function Face({ name, photoUrl, size, className }: { name: string; photoUrl: string | null; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const photo = usePhoto(photoUrl);
  return <PersonAvatar name={name} photo={photo} size={size} className={className} />;
}

