"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@repo/ds/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@repo/ds/components/ui/dropdown-menu";
import { ArrowLeft, CalendarRange, Check, ChevronsUpDown } from "@repo/ds/icons";
import { useFormat } from "@repo/ds/lib/use-format";
import { useWorkspaceContext } from "../../api/use-workspace";
import { isCycleAddress, withCycle } from "@/lib/performance-routes";
import { fullDay } from "./year-words";

/**
 * Which year Performance shows is picked on the Year page's title, and nowhere else (B-435): the top bar carries no
 * year. The pick travels with every page as `?cycle=`.
 */
export function YearPicker({ selectedId }: { selectedId: string }) {
  const t = useTranslations("common.YearPicker");
  const format = useFormat();
  const router = useRouter();
  const cycles = useWorkspaceContext().data?.cycles ?? [];
  if (cycles.length < 2) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="inline-flex size-9 shrink-0 items-center justify-center rounded-control text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={t("switchYear")}
      >
        <ChevronsUpDown className="size-5" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-72">
        {cycles.map((option) => (
          <DropdownMenuItem key={option.id} onSelect={() => router.push(withCycle("/", option.id))} className="items-start gap-2.5">
            <Check className={option.id === selectedId ? "mt-0.5 size-4" : "mt-0.5 size-4 opacity-0"} aria-hidden />
            <span className="min-w-0">
              <span className="block truncate text-foreground">{option.name}</span>
              <span className="block type-meta text-muted-foreground">
                {t(`state.${option.state}`)}, {format.range(option.startDate, option.endDate)}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Looking at a year that has ended while another runs (B-435): a band across the top of the page says so, with the
 * way back to the running year. The Year page's own title says which year it is, so it has none.
 */
export function PastYearBand() {
  const t = useTranslations("common.YearPicker");
  const locale = useLocale();
  const pathname = usePathname() ?? "";
  const context = useWorkspaceContext();
  const selected = context.data?.selected ?? null;
  const running = context.data?.cycles.find((cycle) => cycle.state === "Active") ?? null;
  const path = pathname.replace(/^\/performance/, "") || "/";
  if (!selected || !running || selected.state !== "Closed" || selected.id === running.id || path === "/") return null;
  return (
    <div className="mx-auto w-full max-w-6xl px-6 pt-6">
      <div className="flex items-center gap-3.5 rounded-inset bg-primary/[0.14] px-4 py-3">
        <CalendarRange className="size-[18px] shrink-0 text-primary-ink" aria-hidden />
        <span className="type-body text-foreground">
          {t.rich("ended", { name: selected.name, day: fullDay(selected.endDate, locale), b: (chunks) => <b className="font-semibold">{chunks}</b> })}
        </span>
        <Button asChild variant="outline" size="sm" className="ms-auto">
          <Link href={withCycle(isCycleAddress(path) ? "/" : path, running.id)}>
            <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
            {t("backTo", { name: running.name })}
          </Link>
        </Button>
      </div>
    </div>
  );
}
