"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Search } from "@repo/ds/icons";
import { Kbd } from "@repo/ds";
import { cn } from "@repo/ds/lib/utils";
import { canAccessPlatform, useAuth } from "@repo/auth";
import { CompanyTile } from "@/features/companies/company-tile";
import { useCompanies } from "@/features/companies/queries";
import { companyHref } from "@/features/companies/routes";
import { groupOf, markOf } from "@/features/companies/model";

/** The top bar's search on Platform, where Core HR and Performance search people: finds a company and opens it. */
export function CompanySearch() {
  const t = useTranslations("frame.search");
  const sub = useTranslations("home.sub");
  const router = useRouter();
  const { user } = useAuth();
  const companies = useCompanies(canAccessPlatform(user));
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [mac, setMac] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Ctrl/⌘ K anywhere, like the tenant apps' search.
  useEffect(() => {
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const q = query.trim().toLocaleLowerCase();
  const listed = (companies.data ?? []).filter(
    (company) => company.standing !== "Archived" && !company.sandbox
  );
  // Before anything is typed: the companies that need the team first, then the rest.
  const matches = (
    q
      ? listed.filter((company) => company.name.toLocaleLowerCase().includes(q))
      : [...listed].sort(
          (a, b) =>
            Number(groupOf(b) === "needs") - Number(groupOf(a) === "needs") ||
            a.name.localeCompare(b.name)
        )
  ).slice(0, 6);
  const go = (tenantId: string) => {
    setOpen(false);
    setQuery("");
    router.push(companyHref(tenantId));
  };

  return (
    <div className={cn("relative w-72", open ? "max-sm:absolute max-sm:inset-x-2 max-sm:top-1.5 max-sm:z-10 max-sm:w-auto" : "max-sm:w-8")}>
      <label
        className={cn(
          "flex h-9 items-center gap-2 rounded-control border border-border bg-card px-3 text-muted-foreground",
          !open && "max-sm:relative max-sm:justify-center max-sm:border-transparent max-sm:bg-transparent max-sm:px-0"
        )}
      >
        <Search aria-hidden="true" className="size-4 shrink-0" />
        <input
          ref={input}
          role="combobox"
          aria-expanded={open && matches.length > 0}
          aria-controls="company-search-list"
          aria-label={t("label")}
          placeholder={t("placeholder")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 120)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => Math.min(index + 1, matches.length - 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => Math.max(index - 1, 0));
            } else if (event.key === "Enter" && matches[active]) {
              go(matches[active].tenantId);
            } else if (event.key === "Escape") {
              setOpen(false);
            }
          }}
          className={cn(
            "w-full border-0 bg-transparent type-control text-foreground outline-none placeholder:text-muted-foreground",
            !open && "max-sm:absolute max-sm:inset-0 max-sm:opacity-0"
          )}
        />
        <Kbd className="shrink-0 max-sm:hidden">{mac ? "⌘ K" : "Ctrl K"}</Kbd>
      </label>
      {open && (q || matches.length > 0) ? (
        <ul
          id="company-search-list"
          role="listbox"
          className="absolute end-0 top-11 z-50 grid w-[26rem] max-w-[calc(100vw-1rem)] gap-0.5 rounded-surface border border-border bg-popover p-1.5 shadow-lg"
        >
          {matches.length === 0 ? (
            <li className="px-2.5 py-2 type-body-secondary text-muted-foreground">
              {t("none", { query: query.trim() })}
            </li>
          ) : (
            matches.map((company, index) => (
              <li
                key={company.tenantId}
                role="option"
                aria-selected={index === active}
                onMouseDown={(event) => {
                  event.preventDefault();
                  go(company.tenantId);
                }}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-inset px-2 py-1.5 type-body",
                  index === active && "bg-accent"
                )}
              >
                <CompanyTile company={company} size="xs" />
                <span className="truncate">{company.name}</span>
                {(() => {
                  const mark = markOf(company);
                  return mark && mark.kind !== "Paused" ? (
                    <span className="ms-auto shrink-0 type-meta text-muted-foreground">
                      {sub(mark.kind)}
                    </span>
                  ) : null;
                })()}
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
