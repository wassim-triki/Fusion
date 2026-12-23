"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useGuidance } from "@repo/api/query";
import { AskFusionMark, ListChecks } from "@repo/ds/icons";
import {
  placeCard,
  TourCard,
  TourFinished,
  TourSpot,
  type Box,
  type TourDid,
} from "@repo/ds/tour";
import { useAuth } from "../auth-context";
import { useViewAs } from "../view-as";
import {
  anchorSelector,
  MAX_TOUR_STEPS,
  onStartTour,
  onTourStepDone,
  serverTourBoard,
  setTourBoard,
  subscribeTourBoard,
  TOUR_FROM_PARAM,
  TOUR_PARAM,
  tourBoard,
  type Tour,
  type TourOrigin,
} from "./tour-model";

/** How long a tour waits for its first spot to render before giving up. */
const FIRST_SPOT_WAIT_MS = 15_000;
/** How long an offer waits for a missing first spot (not this person's) once another spot is drawn. */
const OFFER_SETTLE_MS = 1500;
const POLL_MS = 120;
const SPOT_PAD = 4;
const FINISHED_FOR_MS = 6000;
const OPEN_DIALOG = '[role="dialog"][data-state="open"], [role="alertdialog"]';
const PAGE_SKELETON = "main [data-slot='skeleton']";
const CONTROL_REGIONS = '[data-tour-obstacle], [data-oc-overlay], [role="listbox"]';

interface Run {
  tour: Tour;
  /** The declared steps whose spot is on the page, by index. */
  present: number[];
  /** Position in `present`. */
  at: number;
  did?: TourDid;
  /** Started from Ask Fusion's Show me: its card says so. */
  origin?: TourOrigin;
  /** The page it began on: a step that leads away picks up on the next one. */
  path: string;
}

/**
 * The declared steps this run counts: those on the page, those on earlier pages (before `fromStep`, with a step leading
 * away between them and it), and those after a step that leads away (on the pages to come).
 */
export function presentSteps(
  steps: Tour["steps"],
  fromStep: number,
  onPage: (anchor: string) => boolean
): number[] {
  const present: number[] = [];
  let ahead = false;
  steps.forEach((step, index) => {
    const counted =
      onPage(step.anchor) ||
      (index < fromStep
        ? steps.slice(index, fromStep).some((item) => item.leads)
        : ahead);
    if (!counted) return;
    present.push(index);
    if (index >= fromStep && step.leads) ahead = true;
  });
  return present;
}

const noSubscription = () => () => {};
const find = (anchor: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(anchorSelector(anchor))).find((element) => {
    const { width, height } = element.getBoundingClientRect();
    return width > 0 && height > 0 && !["hidden", "collapse"].includes(getComputedStyle(element).visibility);
  }) ?? null;

interface OfferedProgress {
  id: string;
  path: string;
  step: number;
}

function rememberOffer(key: string, run: Run) {
  if (!run.tour.offer) return;
  const progress: OfferedProgress = { id: run.tour.id, path: run.path, step: run.present[run.at]! };
  try {
    sessionStorage.setItem(key, JSON.stringify(progress));
  } catch {
    // The tour can still run when browser storage is unavailable.
  }
}

function takeOfferedProgress(key: string): OfferedProgress | null {
  try {
    const stored = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    return stored ? JSON.parse(stored) as OfferedProgress : null;
  } catch {
    return null;
  }
}

/**
 * The tour runner (B-512): runs the tours a module hands it on their pages, one step at a time, the spot on the real
 * element and the card beside it. A step whose spot isn't on the page is left out; a waiting step moves on when the
 * screen says the real thing is done. Esc or × closes. Progress is the person's own (B-512's record), so a tour picks
 * up after a full page load, in this app or another, and isn't offered again once finished or closed.
 */
export function Tours({ tours }: { tours: Tour[] }) {
  const { user } = useAuth();
  const t = useTranslations("auth.tours");
  const viewing = useViewAs();
  const enabled = Boolean(user?.tenantId) && !viewing;
  const { guidance, pending, update } = useGuidance({ enabled });
  const pathname = usePathname();
  // Next renders the new page before the address changes: the address is read once it has.
  const [address, setAddress] = useState("");
  useLayoutEffect(() => setAddress(window.location.pathname), [pathname]);
  const resumeKey = `fusion:offered-tour:${user?.tenantId}:${user?.userId}`;
  const onClient = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  );
  const [run, setRun] = useState<Run | null>(null);
  const [finished, setFinished] = useState<string | null>(null);
  const guidanceRef = useRef(guidance);
  const toursRef = useRef(tours);
  const runRef = useRef(run);
  const starting = useRef<() => void>(() => {});
  const arrived = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (run?.tour.offer && guidanceRef.current.tours[run.tour.id] && !guidance.tours[run.tour.id]) {
      starting.current();
      takeOfferedProgress(resumeKey);
      runRef.current = null;
      setRun(null);
    } else {
      runRef.current = run;
    }
    guidanceRef.current = guidance;
    toursRef.current = tours;
  });
  const save = update;

  const begin = useCallback(
    (tour: Tour, from: number, origin?: TourOrigin, automatic = false) => {
      starting.current();
      const steps = tour.steps.slice(0, tour.maxSteps ?? MAX_TOUR_STEPS);
      const started = Date.now();
      const path = window.location.pathname;
      const check = () => {
        if (path !== window.location.pathname || (automatic && guidanceRef.current.toursOff)) {
          window.clearInterval(timer);
          return;
        }
        // Saved on a step that leads away, then a full page load to where it led: the next step is this page's.
        const fromStep = tour.followSpots
          ? (steps[from] && find(steps[from].anchor))
            ? from
            : steps.findIndex((step) => find(step.anchor))
          : steps[from]?.leads && steps[from + 1] && !find(steps[from]!.anchor) && find(steps[from + 1]!.anchor)
            ? from + 1
            : from;
        // The step it starts on decides when the page is drawn: other spots (a tab) can render before the data does.
        const ready = tour.offer && !tour.followSpots && from === 0
          ? steps.some((step) => find(step.anchor))
          : steps[fromStep] && find(steps[fromStep].anchor);
        if (!ready && Date.now() - started < FIRST_SPOT_WAIT_MS) return;
        window.clearInterval(timer);
        const present = tour.followSpots
          ? steps.map((_, index) => index)
          : presentSteps(steps, fromStep, (anchor) => Boolean(find(anchor)));
        const at = present.findIndex((index) => index >= fromStep);
        if (fromStep < 0 || at < 0) {
          if (tour.offer) takeOfferedProgress(resumeKey);
          save((current) => current.active?.tour === tour.id ? { ...current, active: null } : current);
          return;
        }
        const next = { tour, present, at, origin, path };
        runRef.current = next;
        rememberOffer(resumeKey, next);
        setRun(next);
        setTourBoard({ offer: null, running: tour.id });
        save((current) => ({
          ...current,
          tours: {
            ...current.tours,
            [tour.id]:
              current.tours[tour.id]?.state === "finished"
                ? current.tours[tour.id]!
                : { state: "seen", at: new Date().toISOString() },
          },
          active: { tour: tour.id, step: present[at]! },
        }));
      };
      const timer = window.setInterval(check, POLL_MS);
      starting.current = () => window.clearInterval(timer);
      if (tour.offer && tourBoard().offer?.tour === tour.id) check();
    },
    [resumeKey, save]
  );

  useEffect(() => () => starting.current(), []);

  const runsHere = (tour: Tour) => tour.path.test(window.location.pathname);

  const autoId = tours.find((tour) => tour.auto)?.id;
  useLayoutEffect(() => {
    if (!enabled || pending) {
      starting.current();
      if (!enabled && runRef.current) {
        runRef.current = null;
        setRun(null);
      }
      return;
    }
    const url = new URL(window.location.href);
    const firstArrival = arrived.current === null;
    const newPage = arrived.current !== url.pathname;
    arrived.current = url.pathname;
    if (newPage) starting.current();
    const asked = url.searchParams.get(TOUR_PARAM);
    if (asked) {
      const origin =
        url.searchParams.get(TOUR_FROM_PARAM) === "ask" ? "ask" : undefined;
      url.searchParams.delete(TOUR_PARAM);
      url.searchParams.delete(TOUR_FROM_PARAM);
      window.history.replaceState(window.history.state, "", url);
      const tour = toursRef.current.find((item) => item.id === asked);
      if (tour && runsHere(tour)) {
        begin(tour, 0, origin);
        return;
      }
    }
    const current = runRef.current;
    if (current) {
      if (current.path === url.pathname) return;
      const step = current.present[current.at]!;
      if (current.tour.steps[step]?.leads && runsHere(current.tour)) {
        begin(current.tour, step + 1, current.origin);
        return;
      }
      if (current.tour.offer || !runsHere(current.tour)) {
        runRef.current = null;
        setRun(null);
        if (current.tour.offer) {
          takeOfferedProgress(resumeKey);
          save((saved) => saved.active?.tour === current.tour.id
            ? { ...saved, active: null }
            : saved);
        }
        if (current.did && current.at === current.present.length - 1)
          setFinished(current.tour.finished);
      }
      return;
    }
    const active = guidanceRef.current.active;
    const tour = active
      ? toursRef.current.find((item) => item.id === active.tour)
      : undefined;
    if (newPage) {
      const saved = takeOfferedProgress(resumeKey);
      if (firstArrival && saved) {
        const offered = toursRef.current.find((item) => item.offer && item.id === saved.id);
        const reload = (performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload";
        if (offered && runsHere(offered) &&
          (saved.path === url.pathname ? reload : offered.steps[saved.step]?.leads)) {
          begin(offered, saved.step);
          return;
        }
      }
      if (tour && active && !tour.offer && runsHere(tour)) {
        begin(tour, active.step);
        return;
      }
    }
    const auto = guidanceRef.current.toursOff
      ? undefined
      : toursRef.current.find((item) => item.auto && !guidanceRef.current.tours[item.id] && runsHere(item));
    if (auto) begin(auto, 0, undefined, true);
  }, [enabled, pending, pathname, begin, autoId, resumeKey, save]);

  useEffect(() => {
    if (!enabled) return;
    return onStartTour((id, origin) => {
      const tour = toursRef.current.find((item) => item.id === id);
      if (tour && runsHere(tour)) begin(tour, 0, origin);
    });
  }, [enabled, begin]);

  const following = run?.tour.followSpots ? run.tour : null;
  useEffect(() => {
    if (!following) return;
    let timer: number | undefined;
    const sync = (settled = false) => {
      const current = runRef.current;
      if (!current || current.tour !== following || current.did || !runsHere(following)) return;
      if (find(following.steps[current.present[current.at]!]!.anchor)) {
        window.clearTimeout(timer);
        timer = undefined;
        return;
      }
      const at = current.present.findIndex((index) => find(following.steps[index]!.anchor));
      if (at < 0) return;
      // Give the current spot a chance to remount before treating its absence as a screen change.
      if (!settled) {
        timer ??= window.setTimeout(() => {
          timer = undefined;
          sync(true);
        }, POLL_MS);
        return;
      }
      const next = { ...current, at };
      runRef.current = next;
      setRun(next);
      rememberOffer(resumeKey, next);
      save((saved) => ({
        ...saved,
        active: { tour: following.id, step: current.present[at]! },
      }));
    };
    const observer = new MutationObserver(() => sync());
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-tour"] });
    sync();
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [following, resumeKey, save]);

  useEffect(
    () =>
      onTourStepDone((anchor, detail) => {
        const current = runRef.current;
        const step = current
          ? current.tour.steps[current.present[current.at]!]
          : undefined;
        if (!current || !step?.wait || step.anchor !== anchor) return;
        const next = {
          ...current,
          did: {
            title: step.did?.title ?? step.title,
            note: step.did?.note,
            ...detail,
          },
        };
        runRef.current = next;
        setRun(next);
        // The last step done is the tour done, kept now: the page may leave right after (Send, Launch).
        if (current.at === current.present.length - 1) {
          if (current.tour.offer) takeOfferedProgress(resumeKey);
          save((saved) => ({
            ...saved,
            tours: {
              ...saved.tours,
              [current.tour.id]: {
                state: "finished",
                at: new Date().toISOString(),
              },
            },
            active: null,
          }));
        }
      }),
    [resumeKey, save]
  );

  const finish = useCallback(
    (tour: Tour) => {
      runRef.current = null;
      if (tour.offer) takeOfferedProgress(resumeKey);
      setRun(null);
      setFinished(tour.finished);
      save((current) => ({
        ...current,
        tours: {
          ...current.tours,
          [tour.id]: { state: "finished", at: new Date().toISOString() },
        },
        active: null,
      }));
    },
    [resumeKey, save]
  );

  const close = useCallback(
    (tour: Tour) => {
      starting.current();
      runRef.current = null;
      if (tour.offer) takeOfferedProgress(resumeKey);
      setRun(null);
      save((current) => ({
        ...current,
        tours: {
          ...current.tours,
          [tour.id]:
            current.tours[tour.id]?.state === "finished"
              ? current.tours[tour.id]!
              : { state: "closed", at: new Date().toISOString() },
        },
        active: null,
      }));
    },
    [resumeKey, save]
  );

  // Keep the observer for this page and tour through changes to unrelated guidance or definition identities.
  const offerTour = onClient && enabled && !pending && !run && !guidance.toursOff
    ? tours.find((tour) => tour.offer && !guidance.tours[tour.id] && tour.path.test(address))
    : undefined;
  const offerId = offerTour?.id;
  const offerName = offerTour?.offer;
  useLayoutEffect(() => {
    if (!offerId || !offerName) return;
    const path = window.location.pathname;
    const started = Date.now();
    let timer: number | undefined;
    let previous = "";
    let changed = started;
    let dismissed = false;
    const dismiss = () => {
      const tour = toursRef.current.find((item) => item.id === offerId);
      if (!tour || window.location.pathname !== path) return;
      dismissed = true;
      observer.disconnect();
      window.clearTimeout(timer);
      setTourBoard({ offer: null });
      close(tour);
    };
    const check = () => {
      timer = undefined;
      const tour = toursRef.current.find((item) => item.id === offerId);
      if (dismissed || !tour || window.location.pathname !== path || runRef.current) return;
      const steps = tour.steps.slice(0, tour.maxSteps ?? MAX_TOUR_STEPS);
      const onPage = presentSteps(steps, 0, (anchor) => Boolean(find(anchor)));
      const now = Date.now();
      const key = onPage.join(",");
      if (key !== previous) {
        previous = key;
        changed = now;
      }
      const current = tourBoard().offer;
      if (now - changed < POLL_MS || (!current && now - started < FIRST_SPOT_WAIT_MS &&
        ((!tour.followSpots && document.querySelector(PAGE_SKELETON)) ||
          (!onPage.includes(0) && now - started < OFFER_SETTLE_MS)))) {
        schedule();
        return;
      }
      const count = tour.followSpots && onPage.length
        ? 1 + steps.slice(0, -1).filter((step) => step.leads).length
        : onPage.length;
      if (count && current?.steps !== count)
        setTourBoard({ offer: { tour: offerId, name: offerName, steps: count, dismiss } });
      if (!count && current) setTourBoard({ offer: null });
    };
    const schedule = () => { timer ??= window.setTimeout(check, POLL_MS); };
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ["data-tour", "hidden", "class"],
    });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.clearTimeout(timer);
      setTourBoard({ offer: null });
    };
  }, [offerId, offerName, address, close]);

  // Learn Fusion's "On this page": this app's tours whose pages include this one.
  const hereKey = onClient
    ? tours
        .filter((tour) => tour.path.test(address))
        .map((tour) => tour.id)
        .join(" ")
    : "";
  useEffect(() => {
    setTourBoard({ here: hereKey ? hereKey.split(" ") : [] });
  }, [hereKey, pathname]);
  useEffect(() => () => setTourBoard({ here: [] }), []);

  const runningId = run?.tour.id ?? null;
  useEffect(() => {
    setTourBoard({ running: runningId });
  }, [runningId]);
  useEffect(() => () => setTourBoard({ running: null }), []);

  const go = (to: number) => {
    if (!run) return;
    if (to >= run.present.length) return finish(run.tour);
    if (to < 0) return;
    const next = { ...run, at: to, did: undefined };
    runRef.current = next;
    setRun(next);
    rememberOffer(resumeKey, next);
    save((current) => ({
      ...current,
      active: { tour: run.tour.id, step: run.present[to]! },
    }));
  };

  useEffect(() => {
    if (!finished) return;
    const timer = window.setTimeout(() => setFinished(null), FINISHED_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [finished]);

  useEffect(() => {
    if (!run) return;
    const onKey = (event: KeyboardEvent) => {
      // A dialog over the page takes its own Esc.
      if (
        event.key !== "Escape" ||
        (run.tour.followSpots && event.defaultPrevented) ||
        document.querySelector(OPEN_DIALOG)
      )
        return;
      close(run.tour);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, close]);

  if (!onClient || (!run && !finished)) return null;
  const visibleRun = run && (!run.tour.offer || run.path === window.location.pathname);
  return createPortal(
    <>
      {visibleRun ? (
        <Step
          key={run.tour.followSpots ? `${run.tour.id}:${run.at}` : run.tour.id}
          run={run}
          onGo={go}
          onClose={() => close(run.tour)}
          askLabel={t("fromAsk")}
        />
      ) : null}
      {finished ? (
        <TourFinished
          title={finished}
          note={t("findInHelp")}
          onClose={() => setFinished(null)}
        />
      ) : null}
    </>,
    document.body
  );
}

function Step({
  run,
  onGo,
  onClose,
  askLabel,
}: {
  run: Run;
  onGo: (to: number) => void;
  onClose: () => void;
  askLabel: string;
}) {
  const step = run.tour.steps[run.present[run.at]!]!;
  const next = run.tour.steps[run.present[run.at + 1] ?? -1];
  const { box, obstacles } = useSpot(step.anchor, `${run.tour.id}:${run.at}`, run.tour.followSpots);
  const card = useRef<HTMLDivElement>(null);
  const focusedStep = useRef<string | null>(null);
  const [size, setSize] = useState({ width: 336, height: 160 });

  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    if (width !== size.width || height !== size.height)
      setSize({ width, height });
  });

  const done = Boolean(run.did);
  const visible = Boolean(box);
  useEffect(() => {
    const stage = `${run.at}:${done}`;
    if (!visible || (run.tour.followSpots && focusedStep.current === stage)) return;
    card.current?.focus({ preventScroll: true });
    focusedStep.current = stage;
  }, [run.at, run.tour.followSpots, done, visible]);

  if (!box) return null;
  const previous = run.present
    .slice(0, run.at)
    .map((index) => Boolean(run.tour.steps[index]?.leads))
    .lastIndexOf(true);
  const nextBoundary = run.present.findIndex((index, at) => at >= run.at && run.tour.steps[index]?.leads);
  const screenStart = run.tour.followSpots ? previous + 1 : 0;
  const screenEnd = run.tour.followSpots && nextBoundary >= 0 ? nextBoundary + 1 : run.present.length;
  const rtl = document.documentElement.dir === "rtl";
  const place = placeCard(
    box,
    size,
    { width: window.innerWidth, height: window.innerHeight },
    rtl,
    obstacles
  );
  const controls = find(step.anchor)?.closest("[data-tour-controls]");
  const top = controls && controls.getAttribute("data-tour-controls") !== "regions"
    ? clearOfControls(controls, place, size)
    : place.top;
  return (
    <>
      <TourSpot box={box} round={step.round} dim={run.tour.dim} />
      <TourCard
        ref={card}
        step={run.at - screenStart + 1}
        total={screenEnd - screenStart}
        title={step.title}
        body={step.body}
        mode={step.wait ? (run.did ? "did" : "wait") : "point"}
        waitLabel={step.wait}
        did={run.did}
        from={
          run.origin === "ask" ? (
            <>
              <AskFusionMark aria-hidden />
              {askLabel}
            </>
          ) : run.tour.from ? (
            <>
              <ListChecks aria-hidden />
              {run.tour.from}
            </>
          ) : undefined
        }
        nextTitle={next?.title}
        style={{ top, left: place.left }}
        onNext={() => onGo(run.at + 1)}
        onBack={
          run.tour.steps[run.present[run.at - 1] ?? -1]?.leads
            ? undefined
            : () => onGo(run.at - 1)
        }
        onWaitBack={
          run.tour.followSpots && step.leads && run.at > 0 && !run.tour.steps[run.present[run.at - 1]!]!.leads
            ? () => onGo(run.at - 1)
            : undefined
        }
        // A step that leads away has nothing on this page to skip to; one that follows the page waits for its Next.
        onSkip={step.leads ? (run.tour.followSpots ? undefined : onClose) : () => onGo(run.at + 1)}
        onClose={onClose}
      />
    </>
  );
}

/** Keep an adjacent card clear of controls on a screen with several editable spots. */
function clearOfControls(
  controls: Element,
  place: { top: number; left: number },
  size: { width: number; height: number }
): number {
  const gap = 4;
  const obstacles = Array.from(
    controls.querySelectorAll('button, [role="slider"], [role="textbox"]'),
    (element) => element.getBoundingClientRect()
  ).filter((rect) => rect.left < place.left + size.width && rect.right > place.left);
  const candidates = [place.top, ...obstacles.flatMap(({ top, bottom }) => [top - size.height - gap, bottom + gap])];
  return candidates
    .sort((a, b) => Math.abs(a - place.top) - Math.abs(b - place.top))
    .find((top) => top >= 16 && top + size.height <= window.innerHeight - 16 &&
      obstacles.every((rect) => top >= rect.bottom + gap || top + size.height <= rect.top - gap)
    ) ?? place.top;
}

const NO_SPOT: { box: Box | null; obstacles: Box[] } = { box: null, obstacles: [] };

function sameBox(a: Box | undefined | null, b: Box): boolean {
  return a?.top === b.top && a.left === b.left && a.width === b.width && a.height === b.height;
}

/** Where the step's spot and nearby controls are on screen, following scroll and layout. */
function useSpot(anchor: string, key: string, followSpots = false) {
  const [spot, setSpot] = useState(NO_SPOT);

  useEffect(() => {
    let frame = 0;
    let observed: HTMLElement | null = null;
    const measure = () => {
      // Keep the pending frame: a page that animates every frame would otherwise put this off until it stops.
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        // A dialog the step opened (Make a change's sheet) has the page: the spot and card wait behind it.
        const covered = Boolean(document.querySelector(OPEN_DIALOG));
        const element = find(anchor);
        if (observed !== element) {
          if (observed) observer.unobserve(observed);
          if (element) observer.observe(element);
          observed = element;
        }
        const rect = covered ? undefined : element?.getBoundingClientRect();
        if (!rect || (rect.width === 0 && rect.height === 0)) {
          setSpot(NO_SPOT);
          return;
        }
        const box = {
          top: rect.top - SPOT_PAD,
          left: rect.left - SPOT_PAD,
          width: rect.width + SPOT_PAD * 2,
          height: rect.height + SPOT_PAD * 2,
        };
        const regions = element?.closest('[data-tour-controls="regions"]');
        const obstacles = regions ? Array.from(
          regions.querySelectorAll(CONTROL_REGIONS),
          (control) => control.getBoundingClientRect()
        ).filter((control) => control.width > 0 && control.height > 0) : [];
        setSpot((current) =>
          sameBox(current.box, box) && current.obstacles.length === obstacles.length &&
            obstacles.every((obstacle, index) => sameBox(current.obstacles[index], obstacle))
            ? current
            : { box, obstacles }
        );
      });
    };

    const element = find(anchor);
    if (element) {
      const rect = element.getBoundingClientRect();
      if (rect.top < 64 || rect.bottom > window.innerHeight - 180)
        element.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    measure();
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    const mutations = followSpots ? new MutationObserver(measure) : undefined;
    mutations?.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-state", "data-tour"] });
    // Layout moves that fire no event (data arriving above the spot).
    const settle = window.setInterval(measure, 400);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
      observer.disconnect();
      mutations?.disconnect();
      window.clearInterval(settle);
    };
  }, [anchor, key, followSpots]);

  return spot;
}

/** What the sidebar's foot offers on this page and which tour runs (B-518). */
export function useTourBoard() {
  return useSyncExternalStore(subscribeTourBoard, tourBoard, serverTourBoard);
}
