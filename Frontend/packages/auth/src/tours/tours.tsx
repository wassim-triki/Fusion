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
  document.querySelector<HTMLElement>(anchorSelector(anchor));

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
  useEffect(() => {
    guidanceRef.current = guidance;
    toursRef.current = tours;
    runRef.current = run;
  });
  const save = update;

  const begin = useCallback(
    (tour: Tour, from: number, origin?: TourOrigin) => {
      starting.current();
      const steps = tour.steps.slice(0, MAX_TOUR_STEPS);
      const started = Date.now();
      const timer = window.setInterval(() => {
        // Saved on a step that leads away, then a full page load to where it led: the next step is this page's.
        const fromStep =
          steps[from]?.leads && steps[from + 1] && !find(steps[from]!.anchor) && find(steps[from + 1]!.anchor)
            ? from + 1
            : from;
        // The step it starts on decides when the page is drawn: other spots (a tab) can render before the data does.
        const ready = steps[fromStep]
          ? find(steps[fromStep].anchor)
          : steps.some((step) => find(step.anchor));
        if (!ready && Date.now() - started < FIRST_SPOT_WAIT_MS) return;
        window.clearInterval(timer);
        const present = presentSteps(steps, fromStep, (anchor) =>
          Boolean(find(anchor))
        );
        const at = present.findIndex((index) => index >= fromStep);
        if (at < 0) {
          save((current) => ({ ...current, active: null }));
          return;
        }
        setRun({
          tour,
          present,
          at,
          origin,
          path: window.location.pathname,
        });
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
      }, POLL_MS);
      starting.current = () => window.clearInterval(timer);
    },
    [save]
  );

  useEffect(() => () => starting.current(), []);

  const runsHere = (tour: Tour) => tour.path.test(window.location.pathname);

  // On arrival: a tour asked for in the address, else the one in progress.
  useEffect(() => {
    if (!enabled || pending) return;
    const url = new URL(window.location.href);
    const asked = url.searchParams.get(TOUR_PARAM);
    if (asked) {
      const origin =
        url.searchParams.get(TOUR_FROM_PARAM) === "ask" ? "ask" : undefined;
      url.searchParams.delete(TOUR_PARAM);
      url.searchParams.delete(TOUR_FROM_PARAM);
      window.history.replaceState(window.history.state, "", url);
      const tour = toursRef.current.find((item) => item.id === asked);
      if (tour && runsHere(tour)) begin(tour, 0, origin);
      return;
    }
    const current = runRef.current;
    const leading = current
      ? current.tour.steps[current.present[current.at]!]
      : undefined;
    // A step that leads away was done by going: the tour picks up on this page at the next step.
    if (
      current &&
      leading?.leads &&
      window.location.pathname !== current.path &&
      runsHere(current.tour)
    ) {
      begin(current.tour, current.present[current.at]! + 1, current.origin);
      return;
    }
    if (current) {
      if (!runsHere(current.tour)) {
        setRun(null);
        // The real thing done on the last step can lead away (Send, Launch): the tour ends there. Otherwise it
        // waits on its page for the person's return.
        if (current.did && current.at === current.present.length - 1)
          setFinished(current.tour.finished);
      }
      return;
    }
    const active = guidanceRef.current.active;
    const tour = active
      ? toursRef.current.find((item) => item.id === active.tour)
      : undefined;
    if (tour && active && runsHere(tour)) begin(tour, active.step);
  }, [enabled, pending, pathname, begin]);

  useEffect(() => {
    if (!enabled) return;
    return onStartTour((id, origin) => {
      const tour = toursRef.current.find((item) => item.id === id);
      if (tour && runsHere(tour)) begin(tour, 0, origin);
    });
  }, [enabled, begin]);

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
        if (current.at === current.present.length - 1)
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
      }),
    [save]
  );

  const finish = useCallback(
    (tour: Tour) => {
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
    [save]
  );

  const close = useCallback(
    (tour: Tour) => {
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
    [save]
  );

  // Show me around (B-518): a screen's own tour, at the sidebar's foot on the person's first visit, never started by
  // itself. Counted once the page is drawn, so the offer says how many steps this person will see.
  const { toursOff, tours: marks } = guidance;
  useEffect(() => {
    const tour =
      enabled && !pending && !run && !toursOff
        ? tours.find(
            (item) => item.offer && !marks[item.id] && runsHere(item)
          )
        : undefined;
    if (!tour) {
      setTourBoard({ offer: null });
      return;
    }
    const steps = tour.steps.slice(0, MAX_TOUR_STEPS);
    const started = Date.now();
    const timer = window.setInterval(() => {
      const waited = Date.now() - started;
      const count = steps.filter((step) => find(step.anchor)).length;
      if (
        !find(steps[0]!.anchor) &&
        !(count > 0 && waited > OFFER_SETTLE_MS) &&
        waited < FIRST_SPOT_WAIT_MS
      )
        return;
      window.clearInterval(timer);
      if (count > 0)
        setTourBoard({
          offer: {
            tour: tour.id,
            name: tour.offer!,
            steps: count,
            dismiss: () => {
              setTourBoard({ offer: null });
              close(tour);
            },
          },
        });
    }, POLL_MS);
    return () => {
      window.clearInterval(timer);
      setTourBoard({ offer: null });
    };
  }, [enabled, pending, run, toursOff, marks, tours, pathname, close]);

  // Learn Fusion's "On this page": this app's tours whose pages include this one.
  const hereKey = onClient
    ? tours
        .filter((tour) => tour.path.test(window.location.pathname))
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
    setRun({ ...run, at: to, did: undefined });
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
        document.querySelector(OPEN_DIALOG)
      )
        return;
      close(run.tour);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run, close]);

  if (!onClient || (!run && !finished)) return null;
  return createPortal(
    <>
      {run ? (
        <Step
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
  const box = useSpot(step.anchor, `${run.tour.id}:${run.at}`);
  const card = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 336, height: 160 });

  useLayoutEffect(() => {
    const element = card.current;
    if (!element) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    if (width !== size.width || height !== size.height)
      setSize({ width, height });
  });

  const done = Boolean(run.did);
  useEffect(() => {
    card.current?.focus({ preventScroll: true });
  }, [run.at, done]);

  if (!box) return null;
  const rtl = document.documentElement.dir === "rtl";
  const place = placeCard(
    box,
    size,
    { width: window.innerWidth, height: window.innerHeight },
    rtl
  );
  return (
    <>
      <TourSpot box={box} round={step.round} />
      <TourCard
        ref={card}
        step={run.at + 1}
        total={run.present.length}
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
        style={{ top: place.top, left: place.left }}
        onNext={() => onGo(run.at + 1)}
        onBack={
          run.tour.steps[run.present[run.at - 1] ?? -1]?.leads
            ? undefined
            : () => onGo(run.at - 1)
        }
        // A step that leads away has nothing on this page to skip to.
        onSkip={step.leads ? onClose : () => onGo(run.at + 1)}
        onClose={onClose}
      />
    </>
  );
}

/** Where the step's spot is on screen, padded, following scroll and layout; null while it isn't on the page. */
function useSpot(anchor: string, key: string): Box | null {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        // A dialog the step opened (Make a change's sheet) has the page: the spot and card wait behind it.
        const covered = Boolean(document.querySelector(OPEN_DIALOG));
        const rect = covered ? undefined : find(anchor)?.getBoundingClientRect();
        setBox((current) => {
          if (!rect || (rect.width === 0 && rect.height === 0)) return null;
          const next = {
            top: rect.top - SPOT_PAD,
            left: rect.left - SPOT_PAD,
            width: rect.width + SPOT_PAD * 2,
            height: rect.height + SPOT_PAD * 2,
          };
          return current &&
            current.top === next.top &&
            current.left === next.left &&
            current.width === next.width &&
            current.height === next.height
            ? current
            : next;
        });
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
    if (element) observer.observe(element);
    // Layout moves that fire no event (data arriving above the spot).
    const settle = window.setInterval(measure, 400);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
      observer.disconnect();
      window.clearInterval(settle);
    };
  }, [anchor, key]);

  return box;
}

/** What the sidebar's foot offers on this page and which tour runs (B-518). */
export function useTourBoard() {
  return useSyncExternalStore(subscribeTourBoard, tourBoard, serverTourBoard);
}
