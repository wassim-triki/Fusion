"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, Menu } from "../icons";
import { cn } from "../lib/utils";
import { Button } from "../components/ui/button";
import { Kbd } from "../components/ui/kbd";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../components/ui/tooltip";

/** One choice for every app's sidebar: folded to icons or open (D-04). */
const COLLAPSED_KEY = "fusion.nav.collapsed";

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** A count: a number when open, a dot on the rail, nothing at zero. */
export function SidebarCount({ value, collapsed }: { value?: number; collapsed: boolean }) {
  if (!value) return null;
  if (collapsed) {
    return <span aria-hidden className="absolute top-1 inset-e-1 size-1.5 rounded-full bg-foreground" />;
  }
  return (
    <span className="ms-auto inline-grid h-5 min-w-[22px] place-items-center rounded-detail bg-inlay px-1.5 text-[11.5px] font-semibold tabular-nums text-foreground ring-1 ring-inset ring-border">
      {value}
    </span>
  );
}

/** On the rail a row is its icon alone, so its name moves to a tooltip. */
export function withSidebarTooltip(collapsed: boolean, label: string, node: ReactNode) {
  if (!collapsed) return node;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{node}</TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );
}

export function sidebarRowClass(active: boolean, collapsed: boolean, disabled = false) {
  return cn(
    "relative flex items-center gap-3 rounded-control px-2.5 py-2 text-sm font-medium transition-colors",
    active ? "bg-inlay text-foreground" : "text-muted-foreground hover:bg-inlay/60 hover:text-foreground",
    disabled && "cursor-not-allowed opacity-40 hover:bg-transparent",
    collapsed && "justify-center",
  );
}

export function SidebarActiveMark({ active }: { active: boolean }) {
  return active ? <span className="absolute top-1/2 -inset-s-3 h-[22px] w-1 -translate-y-1/2 rounded-full bg-primary" /> : null;
}

export function SidebarDivider() {
  return <div className="mx-1 my-2.5 h-px bg-border" />;
}

const MARK =
  "grid size-9 shrink-0 place-items-center overflow-hidden rounded-detail bg-primary text-base font-bold text-primary-foreground";

/**
 * A small sidebar: on the folded rail the mark turns into it on hover, and its pane slides open to say what the click
 * does (B-250).
 */
function PaneIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden className="size-5">
      <rect x="1.5" y="2.5" width="17" height="15" rx="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect
        x="4.2"
        y="5.2"
        height="9.6"
        rx="1.3"
        fill="currentColor"
        className="w-[1.6px] transition-[width] duration-200 group-hover/mark:w-[6.5px] group-focus-visible/mark:w-[6.5px]"
      />
    </svg>
  );
}

/** The fold's name with its shortcut, for both tooltips. */
function FoldHint({ label }: { label: string }) {
  const [mac, setMac] = useState(false);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform)), []);
  return (
    <span className="flex items-center gap-2">
      {label}
      <Kbd>{mac ? "⌘" : "Ctrl"} B</Kbd>
    </span>
  );
}

const OPEN_MENU_EVENT = "fusion:open-menu";

/** On a phone the sidebar is out of the way; this button in the top bar opens it over the page (B-871). */
export function PhoneMenuButton() {
  const t = useTranslations("ds.sidebar");
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={t("expand")}
      className="-ms-1 shrink-0 text-muted-foreground sm:hidden"
      onClick={() => window.dispatchEvent(new Event(OPEN_MENU_EVENT))}
    >
      <Menu aria-hidden className="size-5" />
    </Button>
  );
}

export interface SidebarFrameProps {
  /** What fills the square at the top: a company's logo or initial, or Fusion's own symbol. */
  mark: ReactNode;
  /** Overrides the square's yellow ground, for a mark that brings its own. */
  markClassName?: string;
  title: ReactNode;
  subtitle: ReactNode;
  /** The navigation's accessible name. */
  label: string;
  /** The navigation, given whether the sidebar is folded to its icons. */
  children: (collapsed: boolean) => ReactNode;
  /** Under the navigation (D-93), given the same. */
  foot?: (collapsed: boolean) => ReactNode;
}

/**
 * Every app's sidebar frame: the graphite panel, the mark and name at the top, the fold tab and Ctrl+B, the rail
 * below 1024px, and the folded choice remembered across apps. On a phone it opens over the page from the top bar's
 * menu button instead. The app brings its own rows (B-595).
 */
export function SidebarFrame({ mark, markClassName, title, subtitle, label, children, foot }: SidebarFrameProps) {
  const t = useTranslations("ds.sidebar");
  const locale = useLocale();
  const [collapsed, setCollapsed] = useState(false);
  // The width animates only for a click, not when a page opens already collapsed.
  const [animate, setAnimate] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);

  // Ctrl+B (⌘B) folds or opens it from anywhere but a text field, where the keys belong to the writing.
  const collapsedRef = useRef(collapsed);
  const chooseRef = useRef<(next: boolean) => void>(() => undefined);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || event.key.toLowerCase() !== "b") return;
      if ((event.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
      event.preventDefault();
      chooseRef.current(!collapsedRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    // At tablet widths a full navigation column turns a record into a narrow reading pane; the rail keeps
    // every destination with a dedicated expand control.
    const query = window.matchMedia("(max-width: 1023px)");
    // On a phone the menu opens over the page, always whole.
    const phone = window.matchMedia("(max-width: 639px)");
    const handleChange = () => {
      setCollapsed(!phone.matches && (query.matches || readCollapsed()));
      if (!phone.matches) setPhoneOpen(false);
    };
    handleChange();
    query.addEventListener("change", handleChange);
    phone.addEventListener("change", handleChange);
    return () => {
      query.removeEventListener("change", handleChange);
      phone.removeEventListener("change", handleChange);
    };
  }, []);

  useEffect(() => {
    const open = () => setPhoneOpen(true);
    window.addEventListener(OPEN_MENU_EVENT, open);
    return () => window.removeEventListener(OPEN_MENU_EVENT, open);
  }, []);
  useEffect(() => {
    if (!phoneOpen) return;
    panel.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPhoneOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phoneOpen]);

  // Anyone can keep the navigation as icons (D-04); the choice follows them from page to page and app to app.
  const choose = (next: boolean) => {
    setAnimate(true);
    setCollapsed(next);
    try {
      window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
    } catch {
      // Storage off: the choice lasts for this page.
    }
  };
  useEffect(() => {
    collapsedRef.current = collapsed;
    chooseRef.current = choose;
  });

  return (
    <TooltipProvider delayDuration={300}>
      {phoneOpen ? <div aria-hidden className="fixed inset-0 z-[60] animate-in bg-black/40 fade-in-0 sm:hidden" onClick={() => setPhoneOpen(false)} /> : null}
      <aside
        ref={panel}
        tabIndex={-1}
        // Going somewhere puts the phone's menu away.
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setPhoneOpen(false);
        }}
        data-collapsed={collapsed}
        lang={locale}
        aria-label={label}
        className={cn(
          "graphite-panel dark relative flex h-dvh shrink-0 flex-col border-e border-sidebar-border bg-sidebar text-sidebar-foreground outline-none",
          animate && "transition-[width] duration-200",
          collapsed ? "w-[68px]" : "w-[264px]",
          "max-sm:fixed max-sm:inset-y-0 max-sm:start-0 max-sm:z-[60] max-sm:w-[248px]",
          phoneOpen ? "max-sm:animate-in max-sm:slide-in-from-left-10 max-sm:fade-in-0 rtl:max-sm:slide-in-from-right-10" : "max-sm:hidden",
        )}
      >
        {/* The mark and name. Open, a tab on the sidebar's edge folds it; folded, the mark opens it (B-250). */}
        <div className={cn("flex items-center gap-2.5 pt-4 pb-3", collapsed ? "justify-center" : "ps-4")}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={() => choose(false)}
                  aria-label={t("expand")}
                  aria-expanded={false}
                  className={cn(MARK, markClassName, "group/mark relative outline-none focus-visible:ring-2 focus-visible:ring-ring")}
                >
                  {mark}
                  <span
                    aria-hidden
                    className="absolute inset-0 grid place-items-center bg-inlay text-foreground opacity-0 transition-opacity duration-150 group-hover/mark:opacity-100 group-focus-visible/mark:opacity-100"
                  >
                    <PaneIcon />
                  </span>
                </button>
              </TooltipTrigger>
              <TooltipContent side="right">
                <FoldHint label={t("expand")} />
              </TooltipContent>
            </Tooltip>
          ) : (
            <>
              <span aria-hidden className={cn(MARK, markClassName)}>
                {mark}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold leading-tight">{title}</span>
                <span className="truncate text-xs text-muted-foreground">{subtitle}</span>
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => (phoneOpen ? setPhoneOpen(false) : choose(true))}
                    aria-label={t("collapse")}
                    aria-expanded
                    className="group/tab grid h-[30px] w-[22px] shrink-0 place-items-center rounded-s-control border border-e-0 border-border bg-inlay text-muted-foreground transition-[width,color] duration-150 hover:w-[26px] hover:text-foreground focus-visible:w-[26px] focus-visible:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ChevronLeft aria-hidden className="size-3.5 transition-transform duration-150 group-hover/tab:-translate-x-px rtl:rotate-180" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <FoldHint label={t("collapse")} />
                </TooltipContent>
              </Tooltip>
            </>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-3">{children(collapsed)}</nav>
        {foot ? <div className="shrink-0 px-3 pt-1 pb-3 empty:hidden">{foot(collapsed)}</div> : null}
      </aside>
    </TooltipProvider>
  );
}
