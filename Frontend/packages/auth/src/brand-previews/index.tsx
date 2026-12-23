"use client";

import Image from "next/image";

import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Bell, BookOpen, Camera, ChartNoAxesColumn, Clock, Coffee, FileText, Home, MapPin, MessageSquare, Pencil, Plus, RotateCcw, Search, Settings, TrendingUp, Users } from "@repo/ds/icons";
import type { CompanyLanguage } from "@repo/api";
import { SignInFrame, type SignInCover } from "../components/signin-page";
import { ProviderMark } from "../sso";
import authAr from "../messages/ar.json";
import authEn from "../messages/en.json";
import authFr from "../messages/fr.json";
import { Button } from "@repo/ds";
import { FusionLockup, brandCss, previewScope, readableText, type SidebarStyle } from "@repo/ds/brand";
import { cn } from "@repo/ds/lib/utils";
import { BRAND_WORDS, INSIGHTS_PREVIEW_TEXT, PREVIEW_FRAME_TEXT, WELCOME_PREVIEW_TEXT } from "./preview-text";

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
  /** The company's modules, so the sidebar lists only what its people will get; absent lists them all. */
  modules?: readonly string[];
  /** The rest of the brand the previews draw (B-585); absent is Fusion's. */
  look?: BrandLookView;
}

/** Texts keep `{company}` and `{first}` still to fill; null keeps Fusion's words. */
export interface BrandLookView {
  sidebarStyle: SidebarStyle;
  cover: SignInCover;
  signInHeadline: string | null;
  joinHeading?: string | null;
  emailHeader?: "left" | "center" | "band";
  emailSender?: string | null;
  invitationSubject?: string | null;
  invitationHeading?: string | null;
  invitationIntro?: string | null;
  invitationButton?: string | null;
  emailFooter?: string | null;
}

/** What Brand's editor lets an administrator change where it shows (B-591); the screens mark each with data-brand-part. */
export type BrandPart =
  | "sidebar"
  | "cover"
  | "headline"
  | "welcome"
  | "join"
  | "message"
  | "sender"
  | "subject"
  | "header"
  | "heading"
  | "intro"
  | "button"
  | "footer";
export type BrandToken = "first" | "company";

/** A text typed on the page: how long it may be, which names it may carry, and what it shows while empty. */
export interface PartText {
  max: number;
  tokens: BrandToken[];
  multiline?: boolean;
  placeholder?: string;
}

/**
 * The preview as the editor (B-591): every part named in `labels` gets a dashed outline and a pencil. Picking a text
 * part makes it typeable where it shows, with a bar beside it; picking any other part opens `menu` beside it.
 */
export interface PartEditor {
  labels: Partial<Record<BrandPart, string>>;
  active: BrandPart | null;
  onPick: (part: BrandPart | null) => void;
  texts: Partial<Record<BrandPart, PartText>>;
  /** The typed text with its names as `{first}` and `{company}`; "" is Fusion's words. */
  onText: (part: BrandPart, value: string) => void;
  menu?: ReactNode;
  bar: Record<BrandToken | "reset", string>;
}

interface Spot {
  part: BrandPart;
  left: number;
  top: number;
  width: number;
  height: number;
}

interface EditState {
  editor?: PartEditor;
  editing: BrandPart | null;
  reset: number;
  values: Record<BrandToken, string>;
}

const EditContext = createContext<EditState | null>(null);
const SIGN_IN_TEXT = { en: authEn.auth.signIn, fr: authFr.auth.signIn, ar: authAr.auth.signIn };
const SSO_TEXT = { en: authEn.auth.sso, fr: authFr.auth.sso, ar: authAr.auth.sso };
const PROVIDER_LABELS = { microsoft: "Microsoft", google: "Google" } as const;
const WIDTH = 1440;
const HEIGHT = 900;
const TOKEN_EVENT = "brand-token";
/** Identity's email card in Fusion yellow, for a company that kept Fusion's colour. */
const EMAIL_ACCENT = "#ffe600";
const EMAIL_FONT = "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** A key that moves when the draft does, without carrying an uploaded image's whole data URL. */
const draftKey = (draft: BrandDraftView) =>
  JSON.stringify(draft, (_, value: unknown) => (typeof value === "string" && value.length > 300 ? value.length : value));

/** Where the menu or bar goes beside a part: the first side with room, kept inside the preview. */
function place(spot: Spot, width: number, height: number, boxWidth: number, boxHeight: number, text: boolean) {
  const gap = 12;
  const edge = 8;
  const right = { left: spot.left + spot.width + gap, top: spot.top, fits: spot.left + spot.width + gap + width <= boxWidth - edge };
  const left = { left: spot.left - width - gap, top: spot.top, fits: spot.left - width - gap >= edge };
  const below = { left: spot.left, top: spot.top + spot.height + gap, fits: spot.top + spot.height + gap + height <= boxHeight - edge };
  const above = { left: spot.left, top: spot.top - height - gap, fits: spot.top - height - gap >= edge };
  const chosen = (text ? [right, above, below, left] : [right, below, left, above]).find((side) => side.fits) ?? {
    left: spot.left + gap,
    top: spot.top + gap,
  };
  return {
    left: Math.round(Math.min(Math.max(chosen.left, edge), Math.max(edge, boxWidth - width - edge))),
    top: Math.round(Math.min(Math.max(chosen.top, edge), Math.max(edge, boxHeight - height - edge))),
  };
}

const contains = (outer: Spot, inner: Spot) =>
  outer.left <= inner.left && outer.top <= inner.top && outer.left + outer.width >= inner.left + inner.width && outer.top + outer.height >= inner.top + inner.height;

/**
 * A screen at 1440×900, scaled to the preview's width, in the draft's colour and direction. The draft colour is
 * scoped to this frame, so the rest of the page keeps the saved brand until the save. With an editor, the screen is
 * where the brand is changed (B-591).
 */
function ScaledScreen({ draft, label, editors, children }: { draft: BrandDraftView; label: string; editors?: PartEditor; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const tools = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [toolsAt, setToolsAt] = useState<{ left: number; top: number } | null>(null);
  const [reset, setReset] = useState(0);
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const parts = Object.keys(editors?.labels ?? {}).join();
  const key = draftKey(draft);
  const active = editors?.active ?? null;
  const editing = active && editors?.texts[active] ? active : null;
  const words = BRAND_WORDS[draft.language];
  const dir = draft.language === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    const element = outer.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / WIDTH);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Where each marked part sits on the scaled screen; measured again whenever the screen or the draft moves it.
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
        // The big parts first, so the small ones inside them stay clickable on top.
        .sort((a, b) => b.width * b.height - a.width * a.height)
    );
  }, [scale, parts, key, active, reset]);

  const activeSpot = spots.find((spot) => spot.part === active);
  const hasTools = Boolean(activeSpot && (editing || editors?.menu));
  useLayoutEffect(() => {
    const element = tools.current;
    const box = outer.current;
    if (!activeSpot || !element || !box) {
      setToolsAt(null);
      return;
    }
    const next = place(activeSpot, element.offsetWidth, element.offsetHeight, box.clientWidth, box.clientHeight, Boolean(editing));
    setToolsAt((current) => (current && current.left === next.left && current.top === next.top ? current : next));
  });

  // Escape closes a menu; a text closes itself.
  useEffect(() => {
    if (!active || editing || !editors) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") editors.onPick(null);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [active, editing, editors]);

  const editedSpot = editing ? activeSpot : undefined;
  return (
    <div
      ref={outer}
      className="relative w-full overflow-hidden rounded-inset border border-border bg-background"
      style={{ height: HEIGHT * scale }}
      onMouseDown={(event) => {
        if (!active || !editors) return;
        if ((event.target as HTMLElement).closest("[data-brand-tools], [data-brand-spot], [data-brand-edit]")) return;
        editors.onPick(null);
      }}
    >
      <style>{brandCss(draft.color, previewScope(id), draft.look?.sidebarStyle)}</style>
      <EditContext.Provider value={{ editor: editors, editing, reset, values: { first: words.first, company: draft.name || "–" } }}>
        <div
          ref={inner}
          role={editing ? undefined : "img"}
          aria-label={label}
          data-brand-preview={id}
          dir={dir}
          lang={draft.language}
          inert={!editing}
          className="absolute bg-background text-foreground"
          style={{ left: 0, top: 0, width: WIDTH, height: HEIGHT, transform: `scale(${scale})`, transformOrigin: "0 0" }}
        >
          {children}
        </div>
      </EditContext.Provider>
      {editors
        ? spots.map((spot) => {
            const name = editors.labels[spot.part];
            const picked = active === spot.part;
            if (!name || (picked && editing)) return null;
            const inside = spot.height > 160 || spot.top < 30;
            return (
              <button
                key={spot.part}
                type="button"
                data-brand-spot
                aria-label={name}
                aria-expanded={picked}
                onClick={() => editors.onPick(picked ? null : spot.part)}
                className={cn(
                  // At rest the pencil badge alone says "editable"; hover tints and outlines the part, picked keeps the outline.
                  "group/part absolute rounded-control outline-2 outline-offset-2 outline-transparent transition-[background-color,outline-color] hover:bg-primary/15 hover:outline-primary focus-visible:outline-primary",
                  picked && "bg-transparent outline-primary hover:bg-transparent",
                  editedSpot && contains(spot, editedSpot) && "pointer-events-none"
                )}
                style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }}
              >
                <span
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute rounded-full bg-primary px-2 text-[11px] leading-5 font-semibold whitespace-nowrap text-primary-foreground transition-opacity",
                    picked ? "opacity-100" : "opacity-0 group-hover/part:opacity-100 group-focus-visible/part:opacity-100",
                    inside ? "start-2 top-2" : spot.top < 28 ? "-start-1.5 top-full mt-2" : "-start-1.5 -top-7"
                  )}
                >
                  {name}
                </span>
                {picked ? null : (
                  <span
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute grid size-6 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm",
                      inside ? "end-2.5 top-2.5" : "-end-8 top-0"
                    )}
                  >
                    <Pencil className="size-3.5" />
                  </span>
                )}
              </button>
            );
          })
        : null}
      {editors && hasTools && active ? (
        <div
          ref={tools}
          data-brand-tools
          data-brand-preview={id}
          className="absolute z-20"
          style={toolsAt ?? { left: 0, top: 0, visibility: "hidden" }}
        >
          {editing ? (
            <TextBar
              part={editing}
              editor={editors}
              onToken={(token) =>
                inner.current?.querySelector(`[data-brand-edit="${editing}"]`)?.dispatchEvent(new CustomEvent(TOKEN_EVENT, { detail: token }))
              }
              onReset={() => {
                editors.onText(editing, "");
                setReset((count) => count + 1);
              }}
            />
          ) : (
            editors.menu
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Beside a text being typed: its names to put in, and the way back to Fusion's words. */
function TextBar({ part, editor, onToken, onReset }: { part: BrandPart; editor: PartEditor; onToken: (token: BrandToken) => void; onReset: () => void }) {
  const spec = editor.texts[part];
  return (
    <div
      role="toolbar"
      aria-label={editor.labels[part]}
      onMouseDown={(event) => event.preventDefault()}
      className="flex items-center gap-1 rounded-control bg-popover p-1 whitespace-nowrap text-popover-foreground shadow-lg ring-1 ring-border"
    >
      {spec?.tokens.map((token) => (
        <Button key={token} type="button" size="sm" variant="ghost" onClick={() => onToken(token)}>
          <Plus />
          {editor.bar[token]}
        </Button>
      ))}
      <Button type="button" size="sm" variant="ghost" className="text-muted-foreground" onClick={onReset}>
        <RotateCcw />
        {editor.bar.reset}
      </Button>
    </div>
  );
}

/** A company's text with its names in place. */
function fillWords(text: string, values: Record<BrandToken, string>) {
  return text.replace(/\{(first|company)\}/g, (_, token: BrandToken) => values[token]);
}

/** What a typed text holds: its words, with each name as `{first}` or `{company}` and each line break as one. */
function serialize(node: Node): string {
  let out = "";
  node.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) out += child.textContent ?? "";
    else if (child instanceof HTMLElement && child.dataset.token) out += `{${child.dataset.token}}`;
    else if (child instanceof HTMLElement && child.dataset.tail !== undefined) return;
    else if (child.nodeName === "BR") out += "\n";
    else if (child.nodeName === "DIV" || child.nodeName === "P") out += (out ? "\n" : "") + serialize(child);
    else out += serialize(child);
  });
  return out.replace(/\u00a0/g, " ");
}

function pill(token: BrandToken, label: string) {
  const element = document.createElement("span");
  element.contentEditable = "false";
  element.dataset.token = token;
  element.className = "mx-px inline-block rounded-detail bg-primary/20 px-1.5 text-[0.92em] leading-snug";
  element.textContent = label;
  return element;
}

/** The text as the page types it: words, line breaks and each name as a pill. */
function nodesOf(text: string, labels: Record<BrandToken, string>): Node[] {
  return text.split(/(\{(?:first|company)\}|\n)/).flatMap((piece): Node[] => {
    if (!piece) return [];
    if (piece === "\n") return [document.createElement("br")];
    const token = /^\{(first|company)\}$/.exec(piece)?.[1] as BrandToken | undefined;
    return [token ? pill(token, labels[token]) : document.createTextNode(piece)];
  });
}

function insertAtCaret(element: HTMLElement, nodes: Node[]) {
  const selection = window.getSelection();
  let range = selection?.rangeCount ? selection.getRangeAt(0) : null;
  if (!range || !element.contains(range.commonAncestorContainer)) {
    range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
  }
  range.deleteContents();
  const fragment = document.createDocumentFragment();
  nodes.forEach((node) => fragment.appendChild(node));
  const last = nodes[nodes.length - 1];
  range.insertNode(fragment);
  if (last) range.setStartAfter(last);
  range.collapse(true);
  selection?.removeAllRanges();
  selection?.addRange(range);
}

/**
 * A text the company may write in place of Fusion's. Shown filled in; in Brand's editor, picked, it is typed right
 * where it shows, its names as pills. Fusion's words are where the typing starts; an empty text shows them again.
 */
function Words({
  part,
  value,
  fusion,
  empty,
  as = "span",
  bare = false,
  className,
}: {
  part: BrandPart;
  value: string | null | undefined;
  /** Fusion's words, with their names still to fill; none when Fusion writes nothing there. */
  fusion?: string;
  /** What shows instead while there's nothing to show. */
  empty?: ReactNode;
  as?: "span" | "p" | "h1";
  /** Its container carries the mark instead (the sign-in welcome line). */
  bare?: boolean;
  className?: string;
}) {
  const state = useContext(EditContext);
  const editor = state?.editor;
  const spec = editor?.texts[part];
  const editing = Boolean(spec) && state?.editing === part;
  const ref = useRef<HTMLSpanElement>(null);
  const latest = useRef({ editor, spec, fusion });
  useLayoutEffect(() => {
    latest.current = { editor, spec, fusion };
  });
  const Tag = as as "span";
  const mark = bare ? {} : { "data-brand-part": part };

  useLayoutEffect(() => {
    const element = ref.current;
    if (!editing || !element) return;
    const labels = { first: latest.current.editor?.bar.first ?? "", company: latest.current.editor?.bar.company ?? "" };
    element.replaceChildren(...nodesOf(value || fusion || "", labels));
    element.focus({ preventScroll: true });
    insertAtCaret(element, []);
    const length = () => serialize(element).length - (window.getSelection()?.toString().length ?? 0);
    const changed = () => {
      const { editor: now, spec: rules, fusion: words } = latest.current;
      let raw = serialize(element);
      if (!rules?.multiline) raw = raw.replace(/\n/g, " ");
      now?.onText(part, raw === (words ?? "") ? "" : raw);
    };
    const room = (adding: number) => (latest.current.spec?.max ?? Infinity) - length() >= adding;
    const beforeInput = (event: InputEvent) => {
      if (event.inputType.startsWith("insert") && !room(event.data?.length ?? 1)) event.preventDefault();
    };
    const paste = (event: ClipboardEvent) => {
      event.preventDefault();
      let text = event.clipboardData?.getData("text/plain") ?? "";
      if (!latest.current.spec?.multiline) text = text.replace(/[\r\n]+/g, " ");
      text = text.slice(0, Math.max(0, (latest.current.spec?.max ?? Infinity) - length()));
      if (!text) return;
      insertAtCaret(element, [document.createTextNode(text)]);
      changed();
    };
    const key = (event: KeyboardEvent) => {
      const close = () => latest.current.editor?.onPick(null);
      if (event.key === "Escape" || event.key === "Tab") {
        event.preventDefault();
        close();
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (!latest.current.spec?.multiline) return close();
        if (!room(1)) return;
        const lineBreak = document.createElement("br");
        insertAtCaret(element, [lineBreak]);
        // A break at the very end needs one more to show its empty line; that one isn't part of the text.
        if (!lineBreak.nextSibling) {
          const tail = document.createElement("br");
          tail.dataset.tail = "";
          element.appendChild(tail);
        }
        changed();
      } else if ((event.ctrlKey || event.metaKey) && ["b", "i", "u"].includes(event.key.toLowerCase())) {
        event.preventDefault();
      }
    };
    const token = (event: Event) => {
      const name = (event as CustomEvent<BrandToken>).detail;
      if (!room(name.length + 3)) return;
      element.focus({ preventScroll: true });
      insertAtCaret(element, [pill(name, labels[name]), document.createTextNode("\u00a0")]);
      changed();
    };
    element.addEventListener("input", changed);
    element.addEventListener("beforeinput", beforeInput);
    element.addEventListener("paste", paste);
    element.addEventListener("keydown", key);
    element.addEventListener(TOKEN_EVENT, token);
    return () => {
      element.removeEventListener("input", changed);
      element.removeEventListener("beforeinput", beforeInput);
      element.removeEventListener("paste", paste);
      element.removeEventListener("keydown", key);
      element.removeEventListener(TOKEN_EVENT, token);
    };
    // The text is set once per edit (and per reset to Fusion's words); from then on the typing owns it.
  }, [editing, state?.reset]);

  if (editing && spec) {
    return (
      <Tag
        key="edit"
        ref={ref}
        {...mark}
        data-brand-edit={part}
        role="textbox"
        aria-label={editor?.labels[part]}
        aria-multiline={spec.multiline || undefined}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={spec.placeholder}
        className={cn(className, "cursor-text whitespace-pre-wrap caret-primary outline-none empty:before:opacity-70 empty:before:content-[attr(data-placeholder)]")}
      />
    );
  }
  const text = value || fusion;
  const shown = text ? fillWords(text, state?.values ?? { first: "", company: "" }) : (empty ?? (spec?.placeholder ? <span className="opacity-70">{spec.placeholder}</span> : null));
  if (!shown) return null;
  return (
    <Tag key="show" {...mark} className={className}>
      {shown}
    </Tag>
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

/** The sidebar every app preview shares, graphite like the app's and in the company's sidebar style: its mark and name, and its modules. */
function PreviewSidebar({ draft, on }: { draft: BrandDraftView; on: "home" | "insights" }) {
  const text = PREVIEW_FRAME_TEXT[draft.language];
  const has = (module: string) => !draft.modules || draft.modules.includes(module);
  const nav = [
    { icon: Home, label: text.home, active: on === "home" },
    { icon: ChartNoAxesColumn, label: text.insights, active: on === "insights" },
    { icon: Users, label: text.core },
    ...(has("Performance") ? [{ icon: TrendingUp, label: text.performance }] : []),
    ...(has("Learning") ? [{ icon: BookOpen, label: text.learning }] : []),
  ];
  return (
    <aside data-brand-part="sidebar" className="graphite-panel dark flex w-[264px] shrink-0 flex-col border-e border-sidebar-border bg-sidebar px-3 pt-4 text-sidebar-foreground">
      <div className="flex items-center gap-2.5 px-1 pb-4">
        <span className="inline-flex shrink-0">
          <Mark draft={draft} className="size-9 rounded-detail text-base" />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold">{draft.name || "–"}</span>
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

function PreviewTopbar({ draft, title }: { draft: BrandDraftView; title: string }) {
  const text = PREVIEW_FRAME_TEXT[draft.language];
  // As the app's top bar: where you are on the left; search, the bell and you on the right.
  return (
    <header className="flex h-16 shrink-0 items-center gap-3 border-b border-border px-8">
      <span className="type-label text-foreground">{title}</span>
      <span className="ms-auto flex h-10 w-[360px] items-center gap-2.5 rounded-control border border-input bg-card px-3.5 type-body text-muted-foreground">
        <Search className="size-4" />
        <span className="min-w-0 flex-1 truncate">{text.search}</span>
        <kbd className="rounded-detail bg-inlay px-1.5 text-[11px] font-medium">Ctrl K</kbd>
      </span>
      <span className="relative grid size-10 place-items-center rounded-full">
        <Bell className="size-4" />
        <i className="absolute end-2.5 top-2.5 size-2 rounded-full bg-primary" />
      </span>
      <Face name={text.me} className="size-9 text-xs" />
    </header>
  );
}

/**
 * The welcome a joiner opens on (B-516), drawn as the real one (`home-welcome.tsx`): the company's mark and name, HR's
 * message and who it's from, the joiner's card; under it, as on the real Home, their week and the company around them,
 * all in the draft's language (B-778).
 */
export function WelcomePreview({ draft, label, editors }: { draft: BrandDraftView; label: string; editors?: PartEditor }) {
  const text = WELCOME_PREVIEW_TEXT[draft.language];

  const message = draft.message?.trim() ?? "";
  const today = new Date();
  const weekday = new Intl.DateTimeFormat(draft.language, { weekday: "short", day: "numeric" });
  return (
    <ScaledScreen draft={draft} label={label} editors={editors}>
      <div className="flex h-full">
        <PreviewSidebar draft={draft} on="home" />
        <main className="flex min-w-0 flex-1 flex-col">
          <PreviewTopbar draft={draft} title={PREVIEW_FRAME_TEXT[draft.language].home} />
          <div className="mx-auto flex w-full max-w-[1150px] flex-col gap-[22px] px-10 pt-8">
            <section className="grid min-h-[404px] grid-cols-[minmax(0,1fr)_346px] gap-8 rounded-surface bg-card p-[30px] ps-[36px]">
              <div className="flex min-w-0 flex-col gap-6">
                <div className="flex items-center gap-3">
                  <Mark draft={draft} className="size-10 rounded-detail text-base" />
                  <div className="min-w-0">
                    <p className="type-label">{draft.name || "–"}</p>
                    <p className="type-meta text-muted-foreground">{text.onFusion}</p>
                  </div>
                </div>
                <h1 className="type-display text-[2.375rem] leading-tight text-foreground">{text.hello(draft.name || "–", text.me.first)}</h1>
                <div className="grid gap-3.5">
                  <p className="max-w-[560px] font-editorial text-[1.1875rem] leading-relaxed whitespace-pre-line text-foreground">
                    {message ? "“" : null}
                    <Words part="message" value={draft.message} empty={text.fallback} />
                    {message ? "”" : null}
                  </p>
                  {message ? (
                    <div className="flex items-center gap-3">
                      <Face name={draft.messageAuthor ?? ""} className="size-8" />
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
                  </span>
                  <span className="type-meta text-muted-foreground">{text.step}</span>
                  <span className="ms-auto px-3 type-label text-muted-foreground">{text.notNow}</span>
                  <span className="inline-flex">
                    <Button asChild>
                      <span>
                        {text.next}
                        <ArrowRight data-icon="inline-end" className="rtl:rotate-180" />
                      </span>
                    </Button>
                  </span>
                </div>
              </div>
              <div className="grid min-w-0 place-items-center rounded-inset bg-inlay p-6">
                <div className="grid justify-items-center gap-3 text-center">
                  <span className="relative">
                    <Face name={text.me.name} className="size-28 text-2xl" />
                    <span className="absolute -end-0.5 -bottom-0.5 grid size-7 place-items-center rounded-full border border-border bg-popover text-foreground">
                      <Camera className="size-3.5" />
                    </span>
                  </span>
                  <p className="font-editorial text-[1.625rem] leading-tight text-foreground">{text.me.name}</p>
                  <p className="type-body text-foreground">{text.me.job}</p>
                  <div className="flex gap-4 type-meta text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{text.me.place}</span>
                    <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" />{text.me.newHere}</span>
                  </div>
                </div>
              </div>
            </section>
            <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-[22px]">
            <section className="grid content-start gap-3.5 rounded-surface bg-card px-[22px] py-5">
              <h2 className="font-editorial text-[19px] font-medium text-foreground">{text.week}</h2>
              <ol className="relative grid grid-cols-7 pb-1">
                <span aria-hidden className="absolute inset-x-0 top-[34px] h-0.5 rounded-full bg-muted" />
                {Array.from({ length: 7 }, (_, index) => {
                  const moment = text.moments.find((item) => item.day === index);
                  return (
                  <li key={index} className="relative grid content-start justify-items-center">
                    <span className={cn("h-[22px] text-[11.5px] whitespace-nowrap", index === 0 ? "font-semibold text-primary-ink" : "text-muted-foreground")}>
                      {index === 0 ? text.today : weekday.format(new Date(today.getFullYear(), today.getMonth(), today.getDate() + index))}
                    </span>
                    {index === 0 ? (
                      <span aria-hidden className="relative z-10 mt-[7px] size-2.5 rounded-full bg-primary shadow-[0_0_0_4px_color-mix(in_oklab,var(--primary)_22%,transparent)]" />
                    ) : (
                      <span aria-hidden className="relative z-10 mt-[9px] size-1.5 rounded-full bg-muted" />
                    )}
                    {moment ? (
                      <span className="mt-1.5 grid justify-items-center gap-1.5 text-center">
                        <span aria-hidden className="h-3.5 w-[1.5px] bg-muted" />
                        <span className="grid size-10 place-items-center rounded-full bg-inlay text-muted-foreground">
                          {moment.day === 1 ? <MessageSquare className="size-[18px]" /> : <Coffee className="size-[18px]" />}
                        </span>
                        <span className="text-[13px] leading-tight font-semibold text-foreground">{moment.title}</span>
                        <span className="text-xs text-muted-foreground">{moment.when}</span>
                      </span>
                    ) : null}
                  </li>
                  );
                })}
              </ol>
            </section>
            <section className="grid content-start gap-4 rounded-surface bg-card px-[22px] py-5">
              <h2 className="truncate font-editorial text-[19px] font-medium text-foreground">{text.around(draft.name || "–")}</h2>
              <div className="grid gap-4">
                <ul className="grid content-start">
                  {text.people.map((person) => (
                    <li key={person.name} className="flex min-w-0 items-center gap-2.5 border-t border-border py-2.5 first:border-t-0 first:pt-0">
                      <Face name={person.name} className="size-8" />
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] text-foreground">{person.title}</span>
                        <small className="block truncate text-xs text-muted-foreground">{person.sub}</small>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="grid content-start gap-2 rounded-inset bg-inlay p-4">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Face name={text.praise.from} className="size-8" />
                    <span className="flex min-w-0 items-center gap-1.5 truncate type-label text-foreground">
                      {text.praise.from}
                      <ArrowRight className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-180" />
                      {text.praise.to}
                    </span>
                  </span>
                  <p className="font-editorial text-[15px] leading-snug text-foreground">“{text.praise.words}”</p>
                </div>
              </div>
            </section>
            </div>
          </div>
        </main>
      </div>
    </ScaledScreen>
  );
}

/** Neutral initials, like the app's avatars: colour is for kinds, not people. */
function Face({ name, className }: { name: string; className?: string }) {
  // Arabic letters join, so two initials read as one odd word there: one letter for an Arabic name.
  const arabic = /[\u0600-\u06FF]/.test(name);
  const initials = arabic ? name.charAt(0) : name.split(" ").map((part) => part.charAt(0)).slice(0, 2).join("");
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full border border-foreground/15 bg-muted text-[11px] font-semibold text-muted-foreground", className)}>
      {initials}
    </span>
  );
}

/** The headcount through the year so far, one point a month: the line the People tab opens on. */
const HEADCOUNT = [236, 238, 237, 241, 243, 242, 239, 244, 246, 245, 247, 248];
/** Joined and left by month, the flows card's two bars. */
const FLOWS = [[4, 1], [3, 2], [1, 2], [5, 1], [3, 1], [1, 2], [2, 5], [6, 1], [3, 1], [1, 2], [2, 1], [0, 0]];

/**
 * Insights as HR opens it, on its People tab (B-778): the year's headline, line, figures, flows and places, in the
 * company's colour and the draft's language.
 */
export function InsightsPreview({ draft, label, editors }: { draft: BrandDraftView; label: string; editors?: PartEditor }) {
  const frame = PREVIEW_FRAME_TEXT[draft.language];
  const text = INSIGHTS_PREVIEW_TEXT[draft.language];
  const year = new Date().getFullYear();
  const month = new Intl.DateTimeFormat(draft.language, { month: "short" });
  const width = 1000;
  const height = 150;
  const low = 230;
  const high = 252;
  const point = (value: number, index: number) => [(index / (HEADCOUNT.length - 1)) * width, height - ((value - low) / (high - low)) * height] as const;
  const line = HEADCOUNT.map((value, index) => point(value, index).join(",")).join(" ");
  const [lastX, lastY] = point(HEADCOUNT[HEADCOUNT.length - 1]!, HEADCOUNT.length - 1);
  const tallest = Math.max(...FLOWS.flat());
  const tabs = [
    { icon: Users, label: text.people, active: true },
    { icon: ChartNoAxesColumn, label: text.performance },
    { icon: FileText, label: text.reports },
  ];
  return (
    <ScaledScreen draft={draft} label={label} editors={editors}>
      <div className="flex h-full">
        <PreviewSidebar draft={draft} on="insights" />
        <main className="flex min-w-0 flex-1 flex-col">
          <PreviewTopbar draft={draft} title={frame.insights} />
          <div className="mx-auto flex w-full max-w-[1150px] flex-col gap-5 px-10 pt-8">
            <header className="grid gap-3">
              <h1 className="type-page-title">{frame.insights}</h1>
              <nav className="flex gap-1">
                {tabs.map(({ icon: Icon, label: tab, active }) => (
                  <span key={tab} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 type-label", active ? "bg-primary-tint font-semibold text-primary-ink" : "text-muted-foreground")}>
                    <Icon className={cn("size-4", active ? "text-primary-ink" : "text-muted-foreground")} />
                    {tab}
                  </span>
                ))}
              </nav>
            </header>
            <section className="grid gap-5 pt-2">
              <div className="grid gap-3">
                <p className="type-eyebrow text-primary-ink">{text.soFar(year)}</p>
                <h2 className="type-moment">
                  {text.headline[0]}
                  <em className="text-primary-ink not-italic">{text.headline[1]}</em>
                  {text.headline[2]}
                </h2>
              </div>
              <div className="grid gap-2">
                <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="h-[150px] w-full overflow-visible" aria-hidden>
                  <polygon points={`0,${height} ${line} ${width},${height}`} className="fill-primary/12" />
                  <polyline points={line} fill="none" vectorEffect="non-scaling-stroke" className="stroke-primary" strokeWidth={2.5} strokeLinejoin="round" />
                  <circle cx={lastX} cy={lastY} r={5} vectorEffect="non-scaling-stroke" className="fill-primary" />
                </svg>
                <div className="flex justify-between text-[11.5px] text-muted-foreground">
                  {HEADCOUNT.map((_, index) => <span key={index}>{month.format(new Date(year, index, 1))}</span>)}
                </div>
              </div>
              <div className="grid grid-cols-4 border-t border-border pt-5">
                {text.figures.map((figure, index) => (
                  <div key={figure.what} className={cn("min-w-0 border-border pe-4", index < 3 && "border-e", index > 0 && "ps-6")}>
                    <span className="block type-moment-figure">{figure.value}</span>
                    <span className="mt-1.5 block type-label font-medium">{figure.what}</span>
                    {index < 2 ? (
                      <span className="mt-2.5 flex -space-x-1.5">
                        {text.faces.slice(index * 2, index * 2 + 4).map((name) => <Face key={name} name={name} className="size-6 text-[9px] ring-2 ring-background" />)}
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </section>
            <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4">
              <section className="flex min-w-0 flex-col gap-5 rounded-surface bg-card p-surface">
                <div className="flex items-center gap-4">
                  <h2 className="type-section-title">{text.flows}</h2>
                  <span className="ms-auto flex items-center gap-1.5 type-meta text-muted-foreground"><i className="size-2.5 rounded-full bg-primary" />{text.joined}</span>
                  <span className="flex items-center gap-1.5 type-meta text-muted-foreground"><i className="size-2.5 rounded-full bg-foreground/25" />{text.left}</span>
                </div>
                <div className="flex h-28 items-end justify-between gap-2">
                  {FLOWS.map(([joined, left], index) => (
                    <span key={index} className="flex h-full flex-1 items-end justify-center gap-0.5">
                      <i className="w-2.5 rounded-t-full bg-primary" style={{ height: `${(joined! / tallest) * 100}%` }} />
                      <i className="w-2.5 rounded-t-full bg-foreground/25" style={{ height: `${(left! / tallest) * 100}%` }} />
                    </span>
                  ))}
                </div>
              </section>
              <section className="flex min-w-0 flex-col gap-5 rounded-surface bg-card p-surface">
                <h2 className="type-section-title">{text.places}</h2>
                <div className="grid gap-4">
                  {text.placeRows.map((place) => (
                    <span key={place.name} className="grid gap-2">
                      <span className="flex items-center justify-between type-label">
                        <span className="text-foreground">{place.name}</span>
                        <span className="font-semibold text-foreground">{place.count}</span>
                      </span>
                      <span className="h-2 overflow-hidden rounded-full bg-muted">
                        <i className="block h-full rounded-full bg-primary" style={{ width: `${(place.count / 248) * 100}%` }} />
                      </span>
                    </span>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>
    </ScaledScreen>
  );
}

/**
 * The company's sign-in page, or with `join` the page its invitation opens: the real frame, with the form drawn still,
 * Microsoft and Google above the email as Fusion's own sign-in offers them.
 */
export function SignInPreview({ draft, label, editors, join = false }: { draft: BrandDraftView; label: string; editors?: PartEditor; join?: boolean }) {
  const text = SIGN_IN_TEXT[draft.language];
  const sso = SSO_TEXT[draft.language];
  const words = BRAND_WORDS[draft.language];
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
        welcome={editors?.labels.welcome ? <Words part="welcome" value={draft.welcomeLine} bare /> : undefined}
        className="h-full"
      >
        {join ? (
          <div className="flex flex-col gap-5">
            <Words as="h1" part="join" value={draft.look?.joinHeading} fusion={words.join} className="type-page-title text-foreground" />
            {field(words.password)}
            {field(words.confirm)}
            <span className="flex">
              <Button asChild size="lg" className="h-11 w-full"><span>{words.activate}</span></Button>
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <Words as="h1" part="headline" value={draft.look?.signInHeadline} fusion={text.title} className="type-page-title" />
              <p className="type-body text-muted-foreground">{text.to.replace("{company}", draft.name)}</p>
            </div>
            {(["microsoft", "google"] as const).map((provider) => (
              <span key={provider} className="flex">
                <Button asChild size="lg" variant="outline" className="h-11 w-full text-sm">
                  <span>
                    <ProviderMark provider={provider} label={PROVIDER_LABELS[provider]} />
                    {sso.continueWith.replace("{provider}", PROVIDER_LABELS[provider])}
                  </span>
                </Button>
              </span>
            ))}
            <span className="flex items-center gap-3 type-meta text-muted-foreground">
              <i className="h-px flex-1 bg-border" />
              {text.or}
              <i className="h-px flex-1 bg-border" />
            </span>
            {field(text.email)}
            <span className="flex">
              <Button asChild size="lg" className="h-11 w-full"><span>{text.continue}</span></Button>
            </span>
          </div>
        )}
      </SignInFrame>
    </ScaledScreen>
  );
}

/**
 * The invitation a new person receives, drawn after Identity's email (`FusionEmailLayout`) under its inbox line: who
 * it's from and its subject, the company's top, its words and button, and its footer.
 */
export function InvitationEmailPreview({ draft, label, editors }: { draft: BrandDraftView; label: string; editors?: PartEditor }) {
  const words = BRAND_WORDS[draft.language];
  const look = draft.look;
  const header = look?.emailHeader ?? "left";
  const center = header === "center";
  const accent = draft.color && /^#[0-9a-f]{6}$/i.test(draft.color) ? draft.color : EMAIL_ACCENT;
  const ink = readableText(accent).text;
  const until = new Intl.DateTimeFormat(draft.language, { day: "numeric", month: "short" }).format(Date.now() + 7 * 86_400_000);
  const company = draft.name || "–";
  const logo = (size: number) =>
    draft.logoSrc ? (
      <Image src={draft.logoSrc} alt="" width={size} height={size} unoptimized className="shrink-0 rounded-detail object-contain" style={{ width: size, height: size }} />
    ) : null;
  return (
    <ScaledScreen draft={draft} label={label} editors={editors}>
      <div className="flex h-full flex-col bg-[#eef1f6] text-[#1b2230]" style={{ fontFamily: EMAIL_FONT }}>
        <div className="flex h-16 shrink-0 items-center gap-6 border-b border-[#dcdce4] bg-white px-10 text-[17px]">
          <Words part="sender" value={look?.emailSender} fusion={words.sender} className="max-w-72 truncate font-semibold" />
          <Words part="subject" value={look?.invitationSubject} fusion={words.subject} className="min-w-0 truncate text-[#2e2e38]" />
          <span className="ms-auto shrink-0 text-[15px] text-[#8a8a99]">{words.now}</span>
        </div>
        <div className="flex-1 overflow-hidden px-6 pt-10" style={{ zoom: 1.3 }}>
          <div className="mx-auto w-[648px] overflow-hidden rounded-inset bg-white">
            <div data-brand-part="header">
              {header === "band" ? (
                <div className="flex items-center gap-3.5 px-[43px] py-5 text-[18px] font-bold" style={{ background: accent, color: ink }}>
                  {logo(38)}
                  {company}
                </div>
              ) : (
                <div className={cn("mx-[43px] flex items-center gap-3 pt-[34px] pb-5", center ? "justify-center" : "border-b border-[#eceef2]")}>
                  {logo(43)}
                  <span className="text-[17px] font-bold">{company}</span>
                  {center ? null : <FusionLockup tone="full" className="ms-auto h-6 w-24 shrink-0" />}
                </div>
              )}
            </div>
            <div className={cn("px-[43px] pt-7", center && "text-center")}>
              <Words as="h1" part="heading" value={look?.invitationHeading} fusion={words.heading} className="block font-[Charter,'Sitka_Text',Cambria,Georgia,serif] text-[28px] leading-[1.2] font-normal tracking-[-0.01em]" />
              <Words as="p" part="intro" value={look?.invitationIntro} fusion={words.intro} className="mt-3 block text-[16px] leading-[1.6] whitespace-pre-line text-[#4b5563]" />
            </div>
            <div className="px-[43px] pt-[26px]">
              <div data-brand-part="button" className="rounded-control px-5 py-4 text-center text-[16px] font-bold" style={{ background: accent, color: ink }}>
                <Words part="button" value={look?.invitationButton} fusion={words.button} bare />
              </div>
              <p className="mt-3.5 text-center text-[14px] text-[#545e70]">{words.expires(until)}</p>
            </div>
            <div className="mx-[43px] mt-7 border-t border-[#eceef2] pt-5 pb-[34px] text-[13px] leading-normal text-[#6b7280]">
              <p>
                {words.copyLink}
                <br />
                <span className="underline underline-offset-2">https://fusion…/join</span>
              </p>
              <p className="mt-1.5">{fillWords(words.reason, { first: words.first, company })}</p>
              <Words as="p" part="footer" value={look?.emailFooter} className="mt-1.5 block whitespace-pre-line" />
              <p className="mt-4">{words.sentWith}</p>
            </div>
          </div>
        </div>
      </div>
    </ScaledScreen>
  );
}
