"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  Award,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  ChevronDown,
  Eye,
  FileCheck2,
  History,
  Home,
  ChartNoAxesColumn,
  List,
  ListChecks,
  Lock,
  Mail,
  MapPin,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Target,
  TriangleAlert,
  type IconComponent,
} from "../icons";
import { useCompanyColor } from "../brand/use-company-color";
import { cn } from "../lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "../components/ui/tooltip";
import { Skeleton } from "../components/ui/skeleton";
import {
  SidebarActiveMark as ActiveMark,
  SidebarCount as Count,
  SidebarDivider,
  SidebarFrame,
  sidebarRowClass as rowClass,
  withSidebarTooltip as withTooltip,
} from "./sidebar-frame";
import { FUSION_MODULE_ICONS } from "./modules";
import type {
  FusionSidebarModule,
  FusionSidebarProps,
  FusionSidebarRecord,
  FusionSidebarSettings,
  FusionSidebarSettingsGroup,
  ShellNavItem,
} from "./types";

/** Where Fusion Settings opens: Preferences, served by the shell. */
const SETTINGS_HREF = "/settings";

/** Where Insights opens (D-88): served by Core HR. */
const INSIGHTS_HREF = "/core/insights";

/** Each settings section's mark: same section, same icon wherever it is listed. */
const SETTINGS_SECTION_ICONS: Record<string, IconComponent> = {
  preferences: SlidersHorizontal,
  notifications: Bell,
  company: Building2,
  "employee-fields": ListChecks,
  lists: List,
  jobs: Briefcase,
  places: MapPin,
  roles: ShieldCheck,
  approvals: Stamp,
  invitations: Mail,
  "change-history": History,
  "rating-scale": BarChart3,
  competencies: Award,
  reviews: FileCheck2,
  planning: Target,
  ai: Sparkles,
};

function isItemActive(activePath: string, item: ShellNavItem): boolean {
  if (item.exact || item.href === "/") return activePath === item.href;
  return activePath === item.href || activePath.startsWith(`${item.href}/`);
}

/** The absolute paths of the modules' pages, which the shared hook counts work under. */
export function pagePaths(modules: readonly Pick<FusionSidebarModule, "href" | "items">[]): string[] {
  return modules.flatMap((module) => (module.items ?? []).map((item) => absolutePath(module.href, item.href)));
}

/** Absolute navigation path of a module-relative item, the key section counts use. */
function absolutePath(basePath: string, href: string): string {
  return href === "/" ? basePath || "/" : `${basePath}${href}`;
}

/** The company's logo, else its initial on its colour; Fusion's F before the company is known. */
function CompanyMark({ name, logoUrl }: { name?: string | null; logoUrl?: string | null }) {
  if (logoUrl) {
    return <img src={logoUrl} alt="" className="size-full bg-card object-contain" />;
  }
  return <>{name?.trim().charAt(0).toUpperCase() || "F"}</>;
}

function moduleIcon(module: Pick<FusionSidebarModule, "key" | "icon">) {
  return module.icon ?? FUSION_MODULE_ICONS[module.key] ?? Home;
}

/** Which module groups the person folded; open by default (D-45). */
const FOLDED_KEY = "fusion.nav.folded";

function readFolded(): string[] {
  try {
    const raw = window.localStorage.getItem(FOLDED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : [];
  } catch {
    return [];
  }
}

/**
 * The shell-owned Fusion sidebar (fusion-navigation): tenant brand, Home, then every module the person can enter as
 * a group that folds, its pages under it (D-45), Recent for the current module, and Settings at the end. Pure
 * presentation: each app passes the modules with their pages and the shared navigation state from
 * `useFusionNavigation` in `@repo/api/query`. Below 1024px, or on request, it collapses to an icon rail.
 */
export function FusionSidebar({
  mode = "module",
  settings,
  tenantName,
  tenantLogoUrl,
  brandColor,
  sidebarStyle,
  homeCount,
  insights = false,
  modules,
  currentModuleKey,
  basePath = "",
  activePath,
  sectionCounts = {},
  recent = [],
  showSettings = false,
  foot,
}: FusionSidebarProps) {
  const t = useTranslations("ds.sidebar");
  const [folded, setFolded] = useState<string[]>([]);
  // Settings opens on its own pages and stays as the person leaves it; folded elsewhere, so the modules lead.
  const [settingsOpen, setSettingsOpen] = useState(mode === "settings");
  useEffect(() => {
    if (mode === "settings") setSettingsOpen(true);
  }, [mode]);
  useCompanyColor(brandColor, sidebarStyle);
  const inSettings = mode === "settings";
  // Insights (D-88) is Fusion's one dashboard, beside Home rather than inside a module, though Core HR serves it.
  const onInsights = !inSettings && absolutePath(basePath, activePath).startsWith(INSIGHTS_HREF);
  const onHome = !currentModuleKey && !inSettings && !onInsights;


  useEffect(() => setFolded(readFolded()), []);

  const fold = (key: string, open: boolean) => {
    const next = open ? folded.filter((k) => k !== key) : [...folded.filter((k) => k !== key), key];
    setFolded(next);
    try {
      window.localStorage.setItem(FOLDED_KEY, JSON.stringify(next));
    } catch {
      // Storage off: the fold lasts for this page.
    }
  };

  return (
    <SidebarFrame
      mark={<CompanyMark name={tenantName} logoUrl={tenantLogoUrl} />}
      title={tenantName ?? <Skeleton className="h-3 w-28" />}
      subtitle="Fusion"
      label={t("navigation")}
      foot={foot}
    >
      {(collapsed) => (
            <>
              {/* Home, always first */}
              {withTooltip(
                collapsed,
                homeCount ? `${t("home")} ${homeCount}` : t("home"),
                <a href="/" aria-current={onHome ? "page" : undefined} aria-label={collapsed ? t("home") : undefined} className={rowClass(onHome, collapsed)}>
                  <ActiveMark active={onHome} />
                  <Home className="size-4 shrink-0" />
                  {!collapsed ? <span className="flex-1 truncate">{t("home")}</span> : null}
                  <Count value={homeCount} collapsed={collapsed} />
                </a>,
              )}

              {insights
                ? withTooltip(
                    collapsed,
                    t("insights"),
                    <a
                      href={INSIGHTS_HREF}
                      aria-current={onInsights ? "page" : undefined}
                      aria-label={collapsed ? t("insights") : undefined}
                      className={cn(rowClass(onInsights, collapsed), "mt-0.5")}
                    >
                      <ActiveMark active={onInsights} />
                      <ChartNoAxesColumn className="size-4 shrink-0" />
                      {!collapsed ? <span className="flex-1 truncate">{t("insights")}</span> : null}
                    </a>,
                  )
                : null}

              <SidebarDivider />

              {/* Every module as a group that folds, open by default (D-45); Around Fusion's first stop (B-583) */}
              <ul data-tour="nav.modules" className="flex flex-col gap-0.5">
                {modules.map((module) => (
                  <li key={module.key}>
                    <ModuleGroup
                      module={module}
                      current={module.key === currentModuleKey}
                      open={!folded.includes(module.key)}
                      onFold={(open) => fold(module.key, open)}
                      collapsed={collapsed}
                      activePath={activePath}
                      sectionCounts={sectionCounts}
                      recent={module.key === currentModuleKey ? recent : []}
                      basePath={basePath}
                    />
                  </li>
                ))}
              </ul>

              {showSettings ? (
                <>
                  <SidebarDivider />
                  <SettingsFold
                    settings={settings}
                    open={settingsOpen}
                    onFold={setSettingsOpen}
                    collapsed={collapsed}
                    activePath={absolutePath(basePath, activePath)}
                    basePath={basePath}
                  />
                </>
              ) : null}
            </>
          )}
    </SidebarFrame>
  );
}

/** A module's group: its name opens the module's front page; the chevron folds the pages under it. */
function ModuleGroup({
  module,
  current,
  open,
  onFold,
  collapsed,
  activePath,
  sectionCounts,
  recent,
  basePath,
}: {
  module: FusionSidebarModule;
  current: boolean;
  open: boolean;
  onFold: (open: boolean) => void;
  collapsed: boolean;
  activePath: string;
  sectionCounts: Record<string, number>;
  recent: FusionSidebarRecord[];
  basePath: string;
}) {
  const t = useTranslations("ds.sidebar");
  const Icon = moduleIcon(module);
  const items = module.items;
  const label = module.count ? `${module.label} ${module.count}` : module.label;
  // A module without pages (the other contributors') is one link.
  if (!items && !module.pending) {
    return withTooltip(
      collapsed,
      label,
      <a href={module.href} aria-label={collapsed ? module.label : undefined} className={rowClass(false, collapsed)}>
        <Icon className="size-4 shrink-0" />
        {!collapsed ? <span className="flex-1 truncate">{module.label}</span> : null}
        <Count value={module.count} collapsed={collapsed} />
      </a>,
    );
  }
  const head = collapsed ? (
    withTooltip(
      true,
      label,
      <a href={module.href} aria-label={module.label} className={cn(rowClass(false, true), current && "text-foreground")}>
        <Icon className="size-4 shrink-0" />
        <Count value={module.count} collapsed />
      </a>,
    )
  ) : (
    <div
      className={cn(
        "flex items-center gap-2 rounded-control py-1 ps-2.5 pe-1 text-sm",
        current || open ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
      )}
    >
      <a href={module.href} className="flex min-w-0 flex-1 items-center gap-3 rounded-detail py-1 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <Icon className="size-4 shrink-0" />
        <span className="flex-1 truncate">{module.label}</span>
      </a>
      {!open ? <Count value={module.count} collapsed={false} /> : null}
      <button
        type="button"
        onClick={() => onFold(!open)}
        aria-expanded={open}
        aria-label={open ? t("foldModule", { module: module.label }) : t("openModule", { module: module.label })}
        className="-me-1.5 grid size-7 shrink-0 place-items-center rounded-control-sm text-muted-foreground outline-none transition-colors hover:bg-inlay hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-150", !open && "-rotate-90 rtl:rotate-90")} />
      </button>
    </div>
  );
  return (
    <div>
      {head}
      {open ? (
        <div className={cn(!collapsed && "ps-3")}>
          {module.pending ? (
            <div aria-busy aria-label={t("loadingNavigation")} className="flex flex-col gap-0.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className={cn("flex items-center gap-3 px-2.5 py-2", collapsed && "justify-center")}>
                  <Skeleton className="size-4 shrink-0 rounded-detail" />
                  {!collapsed ? <Skeleton className="h-4 flex-1" /> : null}
                </div>
              ))}
            </div>
          ) : (
            <ul className="flex flex-col gap-0.5">
              {(items ?? []).map((item) => (
                <li key={item.href}>
                  <SectionItem
                    item={item}
                    active={current && isItemActive(activePath, item)}
                    collapsed={collapsed}
                    count={sectionCounts[absolutePath(module.href, item.href)]}
                    // Another module's page: a document load, since a client link would carry this app's basePath.
                    href={current ? undefined : absolutePath(module.href, item.href)}
                  />
                </li>
              ))}
            </ul>
          )}
          {recent.length > 0 && !collapsed ? (
            <div className="mt-1">
              <p className="px-2.5 pt-2 pb-1.5 type-eyebrow text-muted-foreground/70">{t("recent")}</p>
              <ul className="flex flex-col gap-0.5">
                {recent.map((record) => (
                  <li key={record.href}>
                    <RecentLink href={record.href} basePath={basePath}>
                      <span aria-hidden className="mt-1.5 size-1.5 shrink-0 rounded-full bg-muted-foreground/40" />
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm text-foreground/90">{record.label}</span>
                        <span className="truncate text-xs text-muted-foreground/70">{record.kind}</span>
                      </span>
                    </RecentLink>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function SectionItem({
  item,
  active,
  collapsed,
  count,
  href,
}: {
  item: ShellNavItem;
  active: boolean;
  collapsed: boolean;
  count?: number;
  /** An absolute address outside this app: a document load. */
  href?: string;
}) {
  const Icon = item.icon;
  const value = count || (typeof item.badge === "number" ? item.badge : undefined);
  const content = (
    <span className={rowClass(active, collapsed, item.disabled)}>
      <ActiveMark active={active} />
      <Icon className="size-4 shrink-0" />
      {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
      {!collapsed && item.disabled ? <Lock className="size-3.5 shrink-0 opacity-70" /> : null}
      {!item.disabled ? <Count value={value} collapsed={collapsed} /> : null}
    </span>
  );
  const target = item.navigateHref ?? item.href;
  const label = collapsed ? item.label : undefined;
  const node = item.disabled || item.pending ? (
    <div aria-disabled aria-label={label} className={item.pending ? "cursor-default" : undefined}>
      {content}
    </div>
  ) : item.shellRoute || href ? (
    // Leaves this app's basePath, so it is a document load by nature.
    <a href={href ?? target} aria-label={label} aria-current={active ? "page" : undefined}>
      {content}
    </a>
  ) : (
    <Link href={target} aria-label={label} aria-current={active ? "page" : undefined}>
      {content}
    </Link>
  );
  const tip = item.disabled && item.disabledReason ? item.disabledReason : value ? `${item.label} ${value}` : item.label;
  return collapsed || (item.disabled && item.disabledReason) ? (
    <Tooltip>
      <TooltipTrigger asChild>{node}</TooltipTrigger>
      <TooltipContent side="right">{tip}</TooltipContent>
    </Tooltip>
  ) : (
    node
  );
}

/** A record of this module stays a client navigation; anything else is a document load. */
function RecentLink({ href, basePath, children }: { href: string; basePath: string; children: ReactNode }) {
  const className = "flex items-start gap-3 rounded-control px-2.5 py-1.5 transition-colors hover:bg-inlay/60";
  if (basePath && (href === basePath || href.startsWith(`${basePath}/`) || href.startsWith(`${basePath}?`))) {
    return (
      <Link href={href.slice(basePath.length) || "/"} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

/**
 * Settings mode speaks the person's language. The You group, its sections and the Back place arrive from `@repo/api`
 * as `ds` message keys; a module's own groups arrive as product names and are shown as they are.
 */
function useSettingsLabel(): (label: string) => string {
  const t = useTranslations("ds");
  return (label) => {
    const key = label as Parameters<typeof t>[0];
    return t.has(key) ? t(key) : label;
  };
}

/**
 * A settings section's name in the person's language: the catalogue's name for a section id Fusion knows, else the
 * label the module sent (a section added on the server before its translation).
 */
export function useSettingsSectionName(): (section: { id: string; label: string }) => string {
  const t = useTranslations("ds.settings.sections");
  const label = useSettingsLabel();
  return (section) => {
    const key = section.id as Parameters<typeof t>[0];
    return t.has(key) ? t(key) : label(section.label);
  };
}

/** Settings as a group of the one sidebar (B-605): its name opens Preferences, the chevron folds its sections. */
function SettingsFold({
  settings,
  open,
  onFold,
  collapsed,
  activePath,
  basePath,
}: {
  settings?: FusionSidebarSettings;
  open: boolean;
  onFold: (open: boolean) => void;
  collapsed: boolean;
  activePath: string;
  basePath: string;
}) {
  const t = useTranslations("ds.sidebar");
  const locale = useLocale();
  const label = t("settings");
  const groups = settings?.groups ?? [];
  // The open section is the one whose address matches most of the path: Preferences (`/settings`) is not current on
  // Notifications (`/settings/notifications`).
  const current = groups
    .flatMap((group) => group.sections)
    .filter((section) => activePath === section.path || activePath.startsWith(`${section.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0]?.path;
  const head = collapsed ? (
    withTooltip(
      true,
      label,
      <a href={SETTINGS_HREF} aria-label={label} className={cn(rowClass(false, true), current && "text-foreground")}>
        <Settings className="size-4 shrink-0" />
      </a>,
    )
  ) : (
    <div
      className={cn(
        "flex items-center gap-2 rounded-control py-1 ps-2.5 pe-1 text-sm",
        current || open ? "font-semibold text-foreground" : "font-medium text-muted-foreground",
      )}
    >
      <a href={SETTINGS_HREF} className="flex min-w-0 flex-1 items-center gap-3 rounded-detail py-1 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <Settings className="size-4 shrink-0" />
        <span className="flex-1 truncate">{label}</span>
      </a>
      {groups.length ? (
        <button
          type="button"
          onClick={() => onFold(!open)}
          aria-expanded={open}
          aria-label={open ? t("foldModule", { module: label }) : t("openModule", { module: label })}
          className="-me-1.5 grid size-7 shrink-0 place-items-center rounded-control-sm text-muted-foreground outline-none transition-colors hover:bg-inlay hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown aria-hidden className={cn("size-4 transition-transform duration-150", !open && "-rotate-90 rtl:rotate-90")} />
        </button>
      ) : null}
    </div>
  );
  // Arriving on a settings page brings its section into view, only as far as needed; opening the group by hand
  // leaves the scroll where the person put it.
  const body = useRef<HTMLDivElement>(null);
  const shown = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!current || shown.current === current) return;
    shown.current = current;
    if (open) body.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
    // Only a new page scrolls, never a fold
  }, [current]);
  return (
    <div lang={locale}>
      {head}
      {open && groups.length ? (
        <div ref={body} data-tour="settings.sections" className={cn(!collapsed && "ps-3")}>
          {groups.map((group, index) => (
            <SettingsGroup key={group.key} group={group} first={index === 0} currentPath={current} basePath={basePath} collapsed={collapsed} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SettingsGroup({
  group,
  first,
  currentPath,
  basePath,
  collapsed,
}: {
  group: FusionSidebarSettingsGroup;
  first: boolean;
  currentPath: string | undefined;
  basePath: string;
  collapsed: boolean;
}) {
  const t = useTranslations("ds.settings");
  const label = useSettingsLabel();
  const sectionName = useSettingsSectionName();
  const groupLabel = label(group.label);
  return (
    <div
      className={cn(!first && "mt-2")}
      role="group"
      aria-label={group.viewOnly ? t("groupViewOnly", { group: groupLabel }) : groupLabel}
    >
      {!collapsed ? (
        <p className="flex items-center gap-1.5 px-2.5 pt-3 pb-1.5 type-eyebrow text-muted-foreground/70">
          {groupLabel}
          {group.viewOnly ? <Eye aria-label={t("viewOnly")} className="size-3.5" /> : null}
        </p>
      ) : !first ? (
        <div className="mx-2 my-2 h-px bg-border" />
      ) : null}
      {group.status === "loading" ? (
        <div aria-busy aria-label={t("loadingGroup", { group: groupLabel })} className="flex flex-col gap-0.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={cn("flex items-center gap-3 px-2.5 py-2", collapsed && "justify-center")}>
              <Skeleton className="size-4 shrink-0 rounded-detail" />
              {!collapsed ? <Skeleton className="h-4 flex-1" /> : null}
            </div>
          ))}
        </div>
      ) : group.status === "error" ? (
        withTooltip(
          collapsed,
          t("groupDidNotLoad", { group: groupLabel }),
          <div className={cn("flex items-start gap-3 px-2.5 py-2 text-sm text-muted-foreground", collapsed && "justify-center")}>
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            {!collapsed ? (
              <span className="flex flex-col items-start">
                <span>{t("didNotLoad")}</span>
                {group.retry ? (
                  <button
                    type="button"
                    onClick={group.retry}
                    className="rounded-detail font-semibold text-foreground outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {t("tryAgain")}
                  </button>
                ) : null}
              </span>
            ) : null}
          </div>,
        )
      ) : (
        <ul className="flex flex-col gap-0.5">
          {group.sections.map((section) => {
            const sectionLabel = sectionName(section);
            const active = section.path === currentPath;
            const Icon = SETTINGS_SECTION_ICONS[section.id] ?? Settings;
            const content = (
              <span className={rowClass(active, collapsed)}>
                <ActiveMark active={active} />
                <Icon className="size-4 shrink-0" />
                {!collapsed ? <span className="flex-1 truncate">{sectionLabel}</span> : null}
              </span>
            );
            const ariaLabel = collapsed ? sectionLabel : undefined;
            const sameApp = basePath !== "" && section.path.startsWith(`${basePath}/`);
            const link = sameApp ? (
              <Link href={section.path.slice(basePath.length)} aria-label={ariaLabel} aria-current={active ? "page" : undefined}>
                {content}
              </Link>
            ) : (
              // Another module, or the shell: a document load, as with the module switcher.
              <a href={section.path} aria-label={ariaLabel} aria-current={active ? "page" : undefined}>
                {content}
              </a>
            );
            return <li key={section.path}>{withTooltip(collapsed, sectionLabel, link)}</li>;
          })}
        </ul>
      )}
    </div>
  );
}
