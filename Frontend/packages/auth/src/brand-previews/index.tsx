"use client";

import Image from "next/image";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Bell, BookOpen, Camera, Clock, Home, MapPin, Search, Sparkles, Settings, TrendingUp, Users } from "@repo/ds/icons";
import type { CompanyLanguage } from "@repo/api";
import { SignInFrame, fillCompany, type SignInCover } from "../components/signin-page";
import authAr from "../messages/ar.json";
import authEn from "../messages/en.json";
import authFr from "../messages/fr.json";
import { Button, PersonAvatar } from "@repo/ds";
import { brandCss, previewScope, type SidebarStyle } from "@repo/ds/brand";
import { cn } from "@repo/ds/lib/utils";
import { HOME_PREVIEW_TEXT, WELCOME_PREVIEW_TEXT } from "./preview-text";

/** The brand as the studio has it now, saved or not. */
export interface BrandDraftView {
  name: string;
  color: string | null;
  language: CompanyLanguage;
  /** What to show as the logo: the draft's data URL or the saved address; null without one. */
  logoSrc: string | null;
  welcomeLine: string | null;
  /** The welcome message every joiner opens on (B-516), and who it's from. */
  message?: string;
  messageAuthor?: string;
  /** The rest of the brand the previews draw (B-585); absent is Fusion's. */
  look?: BrandLookView;
}

export interface BrandLookView {
  sidebarStyle: SidebarStyle;
  cover: SignInCover;
  /** Sign-in's heading with `{company}` still to fill; null keeps Fusion's. */
  signInHeadline: string | null;
}

/** What Brand's preview lets an administrator click to change (D-143); the screens mark each with data-brand-part. */
export type BrandPart = "logo" | "name" | "welcome" | "color" | "message" | "sidebar" | "cover" | "headline";
/** Brand's preview marks each part it can change; a click picks that part's control beside the preview. */
export interface PartPicker {
  labels: Partial<Record<BrandPart, string>>;
  active: BrandPart | null;
  onPick: (part: BrandPart) => void;
}

interface Spot {
  part: BrandPart;
  left: number;
  top: number;
  width: number;
  height: number;
}

const SIGN_IN_TEXT = { en: authEn.auth.signIn, fr: authFr.auth.signIn, ar: authAr.auth.signIn };
const WIDTH = 1440;
const HEIGHT = 900;

/**
 * A screen at 1440×900, scaled to the preview's width, in the draft's colour and direction. The draft colour is
 * scoped to this frame, so the rest of the page keeps the saved brand until the save. With editors, each part the
 * screen marks gets a dashed outline you click to change it right there: the preview is the page (D-143).
 */
function ScaledScreen({ draft, label, editors, children }: { draft: BrandDraftView; label: string; editors?: PartPicker; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [spots, setSpots] = useState<Spot[]>([]);
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const parts = Object.keys(editors?.labels ?? {}).join();
  const look = JSON.stringify(draft.look ?? null);

  useEffect(() => {
    const element = outer.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / WIDTH);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Where each marked part sits on the scaled screen; measured again whenever the screen or the draft's text moves it.
  useLayoutEffect(() => {
    const box = outer.current?.getBoundingClientRect();
    if (!box || !inner.current || !parts) {
      setSpots([]);
      return;
    }
    const wanted = new Set(parts.split(","));
    setSpots(
      [...inner.current.querySelectorAll<HTMLElement>("[data-brand-part]")]
        .filter((element) => wanted.has(element.dataset.brandPart ?? ""))
        .map((element) => {
          const rect = element.getBoundingClientRect();
          return { part: element.dataset.brandPart as BrandPart, left: rect.left - box.left, top: rect.top - box.top, width: rect.width, height: rect.height };
        })
    );
  }, [scale, parts, draft.name, draft.welcomeLine, draft.logoSrc, draft.language, draft.message, look]);

  return (
    <div ref={outer} className="relative w-full overflow-hidden rounded-inset border border-border bg-background" style={{ height: HEIGHT * scale }}>
      <style>{brandCss(draft.color, previewScope(id), draft.look?.sidebarStyle)}</style>
      <div
        ref={inner}
        role="img"
        aria-label={label}
        data-brand-preview={id}
        dir={draft.language === "ar" ? "rtl" : "ltr"}
        lang={draft.language}
        inert
        className="absolute bg-background text-foreground"
        style={{ left: 0, top: 0, width: WIDTH, height: HEIGHT, transform: `scale(${scale})`, transformOrigin: "0 0" }}
      >
        {children}
      </div>
      {spots.map((spot) => {
        const name = editors?.labels[spot.part];
        if (!name) return null;
        const active = editors?.active === spot.part;
        return (
          <button
            key={spot.part}
            type="button"
            aria-label={name}
            aria-current={active || undefined}
            onClick={() => editors?.onPick(spot.part)}
            className={cn(
              "group/part absolute rounded-control outline-dashed outline-[1.5px] outline-offset-4 outline-primary transition-colors hover:bg-primary/10 focus-visible:bg-primary/10",
              active && "bg-primary/10 outline-2 outline-solid"
            )}
            style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }}
          >
            <span
              aria-hidden
              className={cn(
                "pointer-events-none absolute -start-1.5 rounded-full bg-primary px-2 text-[11px] leading-5 font-semibold whitespace-nowrap text-primary-foreground transition-opacity",
                active ? "opacity-100" : "opacity-0 group-hover/part:opacity-100 group-focus-visible/part:opacity-100",
                spot.top < 28 ? "top-full mt-2" : "-top-7"
              )}
            >
              {name}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Mark({ draft, className }: { draft: BrandDraftView; className?: string }) {
  return draft.logoSrc ? (
    <Image src={draft.logoSrc} alt="" width={64} height={64} unoptimized className={cn("bg-card object-contain", className)} />
  ) : (
    <span className={cn("grid place-items-center bg-primary font-bold text-primary-foreground", className)}>
      {draft.name.trim().charAt(0).toUpperCase() || "F"}
    </span>
  );
}

/** The sidebar every preview of Home shares, graphite like the app's and in the company's sidebar style: its mark and name, and its modules. */
function PreviewSidebar({ draft }: { draft: BrandDraftView }) {
  const text = HOME_PREVIEW_TEXT[draft.language];
  const nav = [
    { icon: Home, label: text.home, active: true },
    { icon: Users, label: text.core },
    { icon: TrendingUp, label: text.performance },
    { icon: BookOpen, label: text.learning },
  ];
  return (
    <aside data-brand-part="sidebar" className="graphite-panel dark flex w-[264px] shrink-0 flex-col border-e border-sidebar-border bg-sidebar px-3 pt-4 text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-1 pb-4">
        <span data-brand-part="logo" className="inline-flex shrink-0">
          <Mark draft={draft} className="size-9 rounded-detail text-base" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span data-brand-part="name" className="truncate text-sm font-semibold">{draft.name || "–"}</span>
          <span className="text-xs text-muted-foreground">Fusion</span>
        </span>
      </div>
      {nav.map(({ icon: Icon, label: item, active }) => (
        <span
          key={item}
          className={cn("flex h-9 items-center gap-2.5 rounded-control px-2.5 text-sm", active ? "bg-inlay font-semibold text-foreground" : "text-muted-foreground")}
        >
          <Icon className={cn("size-4", active && "text-primary-ink")} />
          {item}
        </span>
      ))}
      <span className="mt-auto mb-4 flex h-9 items-center gap-2.5 px-2.5 text-sm text-muted-foreground">
        <Settings className="size-4" />
        {text.settings}
      </span>
    </aside>
  );
}

/**
 * The welcome as a joiner opens on it (B-516): the company's mark, their name, HR's message and who it's from, beside
 * a plainly sample person. The message is the part you click to write.
 */
export function WelcomePreview({ draft, label, editors }: { draft: BrandDraftView; label: string; editors?: PartPicker }) {
  const text = WELCOME_PREVIEW_TEXT[draft.language];
  const [name, job, unit, place, since] = text.person;
  const message = draft.message?.trim() ?? "";
  return (
    <ScaledScreen draft={draft} label={label} editors={editors}>
      <div className="flex h-full">
        <PreviewSidebar draft={draft} />
        <main className="flex-1 px-9 pt-8">
          <section className="grid min-h-[470px] grid-cols-[minmax(0,1fr)_346px] gap-8 rounded-surface bg-card p-[30px] ps-[36px]">
            <div className="flex min-w-0 flex-col gap-6">
              <div className="flex items-center gap-3">
                <Mark draft={draft} className="size-10 rounded-detail text-base" />
                <div>
                  <p className="type-label">{draft.name || "–"}</p>
                  <p className="type-meta text-muted-foreground">{text.onFusion}</p>
                </div>
              </div>
              <h1 className="font-editorial text-[2.375rem] leading-tight font-medium">{text.hello(name.split(" ")[0]!)}</h1>
              <div className="grid gap-3.5">
                <p data-brand-part="message" className="max-w-[560px] font-editorial text-[1.1875rem] leading-relaxed whitespace-pre-line">
                  {message ? `“${message}”` : text.fallback}
                </p>
                {message ? (
                  <div className="flex items-center gap-3">
                    <PersonAvatar name={draft.messageAuthor || "–"} photo={null} size="sm" />
                    <div>
                      <p className="type-label">{draft.messageAuthor}</p>
                      <p className="type-meta text-muted-foreground">{text.forEveryone(draft.name)}</p>
                    </div>
                  </div>
                ) : null}
              </div>
              <div className="mt-auto flex items-center gap-3">
                <span className="inline-flex gap-1">
                  <i className="h-1.5 w-7 rounded-full bg-primary" />
                  <i className="h-1.5 w-7 rounded-full border border-border bg-inlay" />
                  <i className="h-1.5 w-7 rounded-full border border-border bg-inlay" />
                </span>
                <span className="type-meta text-muted-foreground">{text.step}</span>
                <span className="ms-auto px-3 type-label text-muted-foreground">{text.notNow}</span>
                <span className="inline-flex">
                  <Button>{text.next}<ArrowRight data-icon="inline-end" className="rtl:rotate-180" /></Button>
                </span>
              </div>
            </div>
            <div className="grid place-items-center rounded-inset bg-inlay p-6">
              <div className="grid justify-items-center gap-3 text-center">
                <span className="relative">
                  <PersonAvatar name={name} photo={null} size="2xl" />
                  <span className="absolute -end-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full border border-border bg-popover">
                    <Camera className="size-3.5" />
                  </span>
                </span>
                <p className="font-editorial text-[1.625rem] leading-tight">{name}</p>
                <p className="type-body">{job} · {unit}</p>
                <div className="flex gap-4 type-meta text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{place}</span>
                  <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" />{since}</span>
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>
    </ScaledScreen>
  );
}

/** Home as a person in the company sees it, filled with plainly sample people and work (B-341): every part in the brand. */
export function HomePreview({ draft, label, editors }: { draft: BrandDraftView; label: string; editors?: PartPicker }) {
  const text = HOME_PREVIEW_TEXT[draft.language];
  const date = new Intl.DateTimeFormat(draft.language, { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const [me, joiner] = text.people;
  return (
    <ScaledScreen draft={draft} label={label} editors={editors}>
      <div className="flex h-full">
        <PreviewSidebar draft={draft} />
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 shrink-0 items-center gap-4 border-b border-border px-10">
            <span className="flex h-10 w-[420px] items-center gap-2.5 rounded-control border border-input bg-card px-3.5 type-body text-muted-foreground">
              <Search className="size-4" />
              {text.search}
            </span>
            <span className="ms-auto rounded-full bg-inlay px-3 py-1 type-meta font-medium text-muted-foreground">{text.sample}</span>
            <span className="relative grid size-10 place-items-center rounded-full bg-inlay">
              <Bell className="size-4" />
              <i className="absolute end-2 top-2 size-2 rounded-full bg-primary" />
            </span>
            <PersonAvatar name={me} photo={null} size="sm" />
          </header>
          <div className="flex flex-col gap-6 px-10 pt-8">
            <div className="flex flex-col gap-1.5">
              <p className="type-meta text-muted-foreground">{date}</p>
              <h1 className="font-editorial text-4xl font-medium tracking-tight">{text.morning(me.split(" ")[0]!)}</h1>
            </div>
            <div className="grid grid-cols-4 gap-4">
              {text.stats.map(([name, value, note], index) => (
                <section key={name} className={cn("flex flex-col gap-1 rounded-surface p-5", index === 0 ? "bg-primary text-primary-foreground" : "bg-card")}>
                  <p className={cn("type-label", index === 0 ? "opacity-80" : "text-muted-foreground")}>{name}</p>
                  <p className="font-editorial text-4xl font-medium tabular-nums">{value}</p>
                  <p className={cn("type-meta", index === 0 ? "opacity-80" : "text-primary-ink")}>{note}</p>
                </section>
              ))}
            </div>
            <div className="grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)] gap-5">
              <section className="relative flex flex-col gap-4 overflow-hidden rounded-surface bg-primary/12 p-6">
                <i aria-hidden className="absolute -end-16 -top-16 size-56 rounded-full bg-primary/15" />
                <i aria-hidden className="absolute end-20 -bottom-20 size-40 rounded-full bg-primary/10" />
                <p className="type-eyebrow text-primary-ink">{text.today}</p>
                <div className="flex items-center gap-4">
                  <PersonAvatar name={joiner} photo={null} size="lg" />
                  <div>
                    <h2 className="font-editorial text-2xl font-medium">{text.joins}</h2>
                    <p className="type-meta text-muted-foreground">{text.joinerRole}</p>
                  </div>
                </div>
                <div className="mt-auto flex gap-2">
                  <span data-brand-part="color" className="inline-flex">
                    <Button>{text.welcome}</Button>
                  </span>
                  <Button variant="outline" className="bg-card">{text.seeProfile}</Button>
                </div>
              </section>
              <section className="flex flex-col gap-4 rounded-surface bg-card p-6">
                <p className="type-label text-muted-foreground">{text.goals}</p>
                <div className="flex items-center gap-5">
                  <span className="relative grid size-24 place-items-center rounded-full" style={{ background: "conic-gradient(var(--primary) 0 75%, var(--inlay) 75% 100%)" }}>
                    <span className="grid size-[76px] place-items-center rounded-full bg-card font-editorial text-2xl tabular-nums">3/4</span>
                  </span>
                  <p className="type-body">{text.goalsDone}</p>
                </div>
                <div className="mt-auto grid gap-2">
                  <p className="type-label">{text.reviews}</p>
                  <div className="flex gap-1.5">
                    {text.reviewsSteps.map((step, index) => (
                      <span key={step} className="flex flex-1 flex-col gap-1.5">
                        <i className={cn("h-1.5 rounded-full", index === 0 ? "bg-primary" : "bg-inlay")} />
                        <span className="type-meta text-muted-foreground">{step}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </section>
              <section className="flex flex-col gap-3 rounded-surface bg-card p-6">
                <h2 className="type-section-title">{text.out}</h2>
                {text.outPeople.map(([person, why]) => (
                  <span key={person} className="flex items-center gap-3">
                    <PersonAvatar name={person} photo={null} size="sm" />
                    <span className="grid">
                      <span className="type-label">{person}</span>
                      <span className="type-meta text-muted-foreground">{why}</span>
                    </span>
                  </span>
                ))}
              </section>
            </div>
            <div className="grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)_minmax(0,1fr)] gap-5">
              <section className="flex flex-col gap-3 rounded-surface bg-card p-6">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-primary-ink" />
                  <p className="type-eyebrow text-primary-ink">{text.news}</p>
                </div>
                <h2 className="font-editorial text-xl font-medium">{text.newsTitle}</h2>
                <p className="type-body text-muted-foreground">{text.newsBody}</p>
                <span className="inline-flex items-center gap-1.5 type-label text-primary-ink">
                  {text.readMore}
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </span>
              </section>
              <section className="flex flex-col gap-4 rounded-surface bg-card p-6">
                <h2 className="type-section-title">{text.yourTeam}</h2>
                <div className="grid grid-cols-2 gap-3">
                  {text.people.map((person) => (
                    <span key={person} className="flex items-center gap-2.5">
                      <PersonAvatar name={person} photo={null} size="sm" />
                      <span className="type-body">{person.split(" ")[0]}</span>
                    </span>
                  ))}
                </div>
              </section>
              <section className="flex flex-col gap-3 rounded-surface bg-card p-6">
                <h2 className="type-section-title">{text.comingUp}</h2>
                {text.upcoming.map(([item, when]) => (
                  <p key={item} className="flex items-center gap-3 type-body">
                    <span className="grid h-10 w-12 shrink-0 place-items-center rounded-detail bg-primary/12 type-meta font-semibold text-primary-ink tabular-nums">
                      {when}
                    </span>
                    {item}
                  </p>
                ))}
              </section>
            </div>
          </div>
        </main>
      </div>
    </ScaledScreen>
  );
}

/** The company's sign-in page: the real frame, with the form drawn still. */
export function SignInPreview({ draft, label, editors }: { draft: BrandDraftView; label: string; editors?: PartPicker }) {
  const text = SIGN_IN_TEXT[draft.language];
  const field = (name: string) => (
    <div className="flex flex-col gap-2">
      <span className="type-label">{name}</span>
      <span className="h-11 rounded-control border border-input bg-card" />
    </div>
  );
  return (
    <ScaledScreen draft={draft} label={label} editors={editors}>
      <SignInFrame
        brand={{ name: draft.name || "–", logoUrl: draft.logoSrc, welcomeLine: draft.welcomeLine, color: draft.color, cover: draft.look?.cover }}
        className="h-full"
      >
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 data-brand-part="headline" className="type-page-title">
              {draft.look?.signInHeadline ? fillCompany(draft.look.signInHeadline, draft.name) : text.title}
            </h1>
            <p className="type-body text-muted-foreground">{text.to.replace("{company}", draft.name)}</p>
          </div>
          {field(text.email)}
          <span data-brand-part="color" className="flex">
            <Button size="lg" className="h-11 w-full">{text.continue}</Button>
          </span>
        </div>
      </SignInFrame>
    </ScaledScreen>
  );
}
