"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { ArrivingPerson, CompanyArrivals } from "@repo/api/query";
import { usePersonPhoto } from "@repo/api/photo";
import { AROUND_SPOTS, FIRST_YEAR_HREF } from "@repo/auth";
import { Button, cn } from "@repo/ds";
import { personInitials } from "@repo/ds/components/ui/person-avatar";
import { ArrowRight, Bell, Check } from "@repo/ds/icons";
import { CompanyLine } from "./home-band";

const INVITE_HREF = "/core/people/invite";
const INVITED_HREF = "/core/people?layout=cards&fusion=invited";

/** Where a company stands on its way into Fusion: nobody invited, on their way, coming in, a last few, everyone. */
export type ArrivalStage = "uninvited" | "onTheirWay" | "comingIn" | "lastFew" | "everyone";

export function arrivalStage({ total, here, waiting, uninvited }: Pick<CompanyArrivals, "total" | "here" | "waiting" | "uninvited">): ArrivalStage {
  const left = waiting + uninvited;
  if (left === 0) return "everyone";
  if (waiting === 0) return "uninvited";
  if (here <= 1) return "onTheirWay";
  return uninvited === 0 && left / total <= 0.2 ? "lastFew" : "comingIn";
}

/**
 * Whether the administrator's Home leads with the company arriving: from the end of setup until its first year. A
 * company without Performance has no year to go on to, so it stops once nearly everyone is in.
 */
export function leadsWithArrival(arrivals: CompanyArrivals, firstYear: boolean): boolean {
  if (!arrivals.known || arrivals.total < 2) return false;
  return firstYear || (arrivals.waiting + arrivals.uninvited) / arrivals.total > 0.1;
}

/**
 * The administrator's Home once the company is set up (B-756): the band, with everyone in the company as a crowd around
 * the viewer. A face takes the company's colour when that person first comes into Fusion, while the page is open too.
 */
export function ArrivalBand({ arrivals, selfId, sub, title, firstYear, canInvite }: {
  arrivals: CompanyArrivals;
  selfId: string | null | undefined;
  sub: string;
  title: string;
  /** Offers the company's first performance year. */
  firstYear: boolean;
  /** May send invitations and reminders. */
  canInvite: boolean;
}) {
  const t = useTranslations("home.arrival");
  const stage = arrivalStage(arrivals);
  const arrived = useJustArrived(arrivals.people, selfId);
  const left = arrivals.waiting + arrivals.uninvited;
  const year = firstYear ? (
    <Button asChild variant={canInvite && stage === "uninvited" ? "outline" : "default"}>
      <a href={FIRST_YEAR_HREF}>{t("firstYear")}<ArrowRight data-icon="inline-end" className="rtl:rotate-180" aria-hidden /></a>
    </Button>
  ) : null;
  return (
    <section data-tour={AROUND_SPOTS.today} aria-labelledby="home-band-title"
      className="grid overflow-hidden rounded-surface bg-card px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:ps-11 lg:pe-6">
      <div className="flex min-w-0 flex-col pt-8 pb-8">
        <CompanyLine sub={sub} />
        <div className="grid gap-4 py-10">
          <h1 id="home-band-title" className="type-display text-[2.5rem] leading-[1.1] text-foreground">{title}</h1>
          <p aria-live="polite" className="font-editorial text-2xl text-balance text-foreground">
            {t(`stage.${stage}`, { here: arrivals.here, total: arrivals.total, left })}
          </p>
          {arrived.length ? (
            <ul className="flex flex-wrap gap-2">
              {arrived.map((person) => (
                <li key={person.id} className="inline-flex items-center gap-2 rounded-full bg-primary-tint py-1 ps-1 pe-3 text-[13.5px] font-medium text-foreground">
                  <span aria-hidden className="grid size-6 place-items-center rounded-full bg-primary text-[0.5625rem] font-semibold text-primary-foreground">{personInitials(person.name)}</span>
                  {t("arrived", { name: person.name })}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canInvite && stage === "uninvited" ? <Button asChild><a href={INVITE_HREF}>{t("invite", { count: left })}</a></Button> : null}
          {year}
          {canInvite && stage === "lastFew" ? <Remind count={arrivals.waiting} remind={arrivals.remind} quiet={Boolean(year)} /> : null}
          {stage === "onTheirWay" || stage === "comingIn" ? (
            <Button asChild variant="outline"><a href={INVITED_HREF}>{t("who")}</a></Button>
          ) : null}
        </div>
      </div>
      <Crowd people={arrivals.people} selfId={selfId} label={t("crowd", { here: arrivals.here, total: arrivals.total })} />
    </section>
  );
}

/** Sends the waiting invitations again, and says how many went; `quiet` when the first year leads beside it. */
function Remind({ count, remind, quiet }: { count: number; remind: CompanyArrivals["remind"]; quiet?: boolean }) {
  const t = useTranslations("home.arrival");
  const [state, setState] = useState<"idle" | "busy" | "failed" | number>("idle");
  if (typeof state === "number")
    return (
      <span role="status" className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-success">
        <Check aria-hidden className="size-4" />{t("reminded", { count: state })}
      </span>
    );
  return (
    <>
      <Button writes variant={quiet ? "outline" : "default"} disabled={state === "busy"}
        onClick={() => {
          setState("busy");
          remind().then((result) => setState(result.reminded > 0 ? result.reminded : "failed"), () => setState("failed"));
        }}>
        <Bell data-icon="inline-start" aria-hidden />{t("remind", { count })}
      </Button>
      {state === "failed" ? <span role="alert" className="order-last basis-full type-meta text-destructive">{t("remindFailed")}</span> : null}
    </>
  );
}

/** Who came in since the page opened, the latest first; a few of them. */
function useJustArrived(people: ArrivingPerson[], selfId: string | null | undefined): ArrivingPerson[] {
  const known = useRef<Set<string> | null>(null);
  const [arrived, setArrived] = useState<ArrivingPerson[]>([]);
  useEffect(() => {
    if (!people.length) return;
    const here = people.filter((person) => person.here && person.id !== selfId);
    const before = known.current;
    known.current = new Set(here.map((person) => person.id));
    if (!before) return;
    const fresh = here.filter((person) => !before.has(person.id));
    if (fresh.length) setArrived((current) => [...fresh, ...current].slice(0, 3));
  }, [people, selfId]);
  return arrived;
}

/** The crowd is drawn on a 600 × 460 stage and scales with its column. */
const STAGE = { width: 600, height: 460, rx: 286, ry: 218 };
/** How much of the crowd's ground its faces cover. */
const COVER = 0.6;
/** The viewer stands larger, on the ground of this many faces. */
const SELF_ROOM = 5;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

const scatter = (id: string) => {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
};

export interface CrowdSpot {
  person: ArrivingPerson;
  x: number;
  y: number;
  size: number;
  self: boolean;
}

/**
 * Everyone's place: the viewer in the middle, people who lead others next, then everyone else scattered, so nobody moves
 * when someone comes in. Faces shrink as the company grows; a small company stays gathered instead of spreading out.
 */
export function crowdSpots(people: ArrivingPerson[], selfId: string | null | undefined): CrowdSpot[] {
  const self = people.find((person) => person.id === selfId);
  const others = people
    .filter((person) => person !== self)
    .sort((a, b) => b.reports - a.reports || scatter(a.id) - scatter(b.id));
  const room = self ? SELF_ROOM : 0;
  const count = others.length + room;
  if (!count) return [];
  const ground = STAGE.rx * STAGE.ry;
  const size = Math.min(60, Math.sqrt((4 * COVER * ground) / count));
  const spread = Math.min(1, Math.sqrt((count * size * size) / (4 * COVER * ground)));
  const spots = others.map((person, index) => {
    const reach = Math.sqrt((index + room + 0.5) / count) * spread;
    const angle = index * GOLDEN;
    return {
      person,
      x: STAGE.width / 2 + Math.cos(angle) * reach * (STAGE.rx - size / 2),
      y: STAGE.height / 2 + Math.sin(angle) * reach * (STAGE.ry - size / 2),
      size,
      self: false,
    };
  });
  const all = self ? [{ person: self, x: STAGE.width / 2, y: STAGE.height / 2, size: Math.min(76, size * 2), self: true }, ...spots] : spots;
  makeRoom(all);
  return all;
}

/** Nudges touching faces apart, the viewer staying put, so every one of them can be read. */
function makeRoom(spots: CrowdSpot[]) {
  for (let round = 0; round < 40; round++) {
    let moved = false;
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) {
        const a = spots[i]!;
        const b = spots[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        // The viewer's ring needs a little more.
        const apart = (a.size + b.size) / 2 + (a.self ? 10 : 2);
        const far = Math.hypot(dx, dy) || 1;
        if (far >= apart) continue;
        moved = true;
        const push = apart - far;
        const mine = a.self ? 0 : 0.5;
        a.x -= (dx / far) * push * mine;
        a.y -= (dy / far) * push * mine;
        b.x += (dx / far) * push * (1 - mine);
        b.y += (dy / far) * push * (1 - mine);
      }
    for (const spot of spots) {
      const reach = Math.hypot((spot.x - STAGE.width / 2) / (STAGE.width / 2 - spot.size / 2), (spot.y - STAGE.height / 2) / (STAGE.height / 2 - spot.size / 2));
      if (reach <= 1) continue;
      spot.x = STAGE.width / 2 + (spot.x - STAGE.width / 2) / reach;
      spot.y = STAGE.height / 2 + (spot.y - STAGE.height / 2) / reach;
    }
    if (!moved) return;
  }
}

/** Full in the middle, gone at the rim. */
const FADE = "radial-gradient(closest-side, #000 45%, transparent 100%)";

const share = (value: number, of: number) => `${(value / of) * 100}%`;

function Crowd({ people, selfId, label }: { people: ArrivingPerson[]; selfId: string | null | undefined; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<ReadonlySet<string>>(() => new Set());
  const spots = useMemo(() => crowdSpots(people, selfId), [people, selfId]);
  const [over, setOver] = useState<CrowdSpot | null>(null);
  const drawn = useRef<Map<string, boolean> | null>(null);

  useEffect(() => {
    const faces = root.current?.querySelectorAll<HTMLElement>("[data-person]");
    if (!faces?.length) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(new Set(spots.map(({ person }) => person.id)));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.filter((entry) => entry.isIntersecting);
      if (!seen.length) return;
      for (const { target } of seen) observer.unobserve(target);
      setVisible((current) => new Set([...current, ...seen.map(({ target }) => (target as HTMLElement).dataset.person!)]));
    });
    for (const face of faces) observer.observe(face);
    return () => observer.disconnect();
  }, [spots]);

  // The crowd gathers outwards from the viewer once; afterwards only someone coming in moves.
  useEffect(() => {
    if (!spots.length || !root.current) return;
    const before = drawn.current;
    drawn.current = new Map(spots.map((spot) => [spot.person.id, spot.person.here]));
    for (const [index, spot] of spots.entries()) {
      const face = root.current.querySelector<HTMLElement>(`[data-person="${spot.person.id}"]`);
      if (!before)
        face?.animate?.(
          [{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1.15)", opacity: 1, offset: 0.7 }, { transform: "scale(1)", opacity: 1 }],
          { duration: 420, delay: 80 + (index / spots.length) * 900, easing: "ease-out", fill: "backwards" },
        );
      else if (spot.person.here && before.get(spot.person.id) === false) {
        face?.animate?.([{ transform: "scale(1)" }, { transform: "scale(2.4)", offset: 0.35 }, { transform: "scale(1)" }], { duration: 1100, easing: "cubic-bezier(.2,.8,.3,1)" });
        face?.querySelector("[data-ring]")?.animate?.(
          [{ transform: "scale(1)", opacity: 0.8 }, { transform: "scale(5)", opacity: 0 }],
          { duration: 1200, iterations: 2, easing: "ease-out" },
        );
      }
    }
  }, [spots]);

  return (
    // The crowd sits behind its column, never sizing the band: it bleeds past the edges and fades out towards them.
    <div className="relative min-h-72 min-w-0 lg:min-h-0">
      <div ref={root} role="img" aria-label={label} onMouseLeave={() => setOver(null)}
        className="@container absolute top-1/2 left-1/2 w-full max-w-[640px] -translate-x-1/2 -translate-y-1/2"
        style={{ aspectRatio: `${STAGE.width} / ${STAGE.height}` }}>
        <div className="absolute inset-0" style={{ maskImage: FADE, WebkitMaskImage: FADE }}>
          {spots.map((spot) => (
            <Face key={spot.person.id} spot={spot} onOver={setOver} loadPhoto={visible.has(spot.person.id)} />
          ))}
        </div>
        {over ? (
          <span className="pointer-events-none absolute z-20 grid -translate-x-1/2 -translate-y-full justify-items-center rounded-control-sm bg-popover px-3 py-1.5 text-center whitespace-nowrap text-popover-foreground shadow-md"
            style={{ left: `clamp(90px, ${share(over.x, STAGE.width)}, calc(100% - 90px))`, top: `calc(${share(over.y - over.size / 2, STAGE.height)} - 6px)` }}>
            <b className="text-[13px] font-semibold">{over.person.name}</b>
            {over.person.job ? <span className="text-xs">{over.person.job}</span> : null}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function Face({ spot, onOver, loadPhoto }: { spot: CrowdSpot; onOver: (spot: CrowdSpot) => void; loadPhoto: boolean }): ReactNode {
  const { person, self } = spot;
  const photo = usePersonPhoto(loadPhoto ? person.id : null);
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const unit = (px: number) => `${(px / STAGE.width) * 100}cqw`;
  const style: CSSProperties = {
    left: share(spot.x - spot.size / 2, STAGE.width),
    top: share(spot.y - spot.size / 2, STAGE.height),
    width: unit(spot.size),
    height: unit(spot.size),
    fontSize: unit(spot.size * 0.36),
  };
  return (
    // Pointer only: the people list, one button away, is the crowd's keyboard path.
    <a href={`/core/people/${encodeURIComponent(person.key)}`} tabIndex={-1} aria-hidden data-person={person.id} data-here={person.here || undefined}
      onMouseEnter={() => onOver(spot)} style={style}
      className={cn(
        "absolute grid place-items-center rounded-full font-semibold tracking-tight select-none transition-colors duration-500 hover:z-10 hover:ring-2 hover:ring-foreground/60",
        person.here ? "z-[5] bg-primary text-primary-foreground" : person.invited ? "bg-primary-tint text-primary-ink" : "border border-border bg-inlay text-muted-foreground",
        self && "shadow-[0_0_0_4px_var(--card),0_0_0_6px_var(--primary)]",
      )}>
      {spot.size >= 18 ? personInitials(person.name) : null}
      {photo && photo !== failedPhoto ? (
        <span className="pointer-events-none absolute inset-0.5 overflow-hidden rounded-full bg-inherit">
          <Image src={photo} alt="" fill unoptimized className="object-cover" onError={() => setFailedPhoto(photo)} />
        </span>
      ) : null}
      <span data-ring aria-hidden className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary opacity-0" />
    </a>
  );
}
