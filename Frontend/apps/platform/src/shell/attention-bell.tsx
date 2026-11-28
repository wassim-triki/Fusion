"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Bell } from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ds/components/ui/popover";
import { canAccessPlatform, useAuth } from "@repo/auth";
import { CompanyTile } from "@/features/companies/company-tile";
import { groupOf, markOf } from "@/features/companies/model";
import { useCompanies } from "@/features/companies/queries";
import { companyHref } from "@/features/companies/routes";

/** Platform's bell, framed like the tenant apps' one: the companies that need Fusion's team, each opening its page. */
export function AttentionBell() {
  const t = useTranslations("frame.bell");
  const sub = useTranslations("home.sub");
  const { user } = useAuth();
  const companies = useCompanies(canAccessPlatform(user));
  const [open, setOpen] = useState(false);
  const needs = (companies.data ?? []).filter(
    (company) => !company.sandbox && groupOf(company) === "needs"
  );
  const label =
    needs.length > 0 ? t("labelSome", { count: needs.length }) : t("label");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          className="relative text-muted-foreground"
        >
          <Bell className="size-4" aria-hidden />
          {needs.length > 0 ? (
            <span className="absolute top-1 inset-e-1 size-2 rounded-full bg-primary ring-2 ring-background" />
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-96 max-w-[calc(100vw-2rem)] gap-0 p-0"
      >
        <div className="flex h-12 items-center border-b border-border px-4">
          <h2 className="type-panel-title text-foreground">{t("title")}</h2>
        </div>
        {needs.length === 0 ? (
          <p className="px-4 py-6 type-body-secondary text-muted-foreground">
            {t("none")}
          </p>
        ) : (
          <ul className="grid gap-0.5 p-1.5">
            {needs.map((company) => {
              const mark = markOf(company);
              return (
                <li key={company.tenantId}>
                  <Link
                    href={companyHref(company.tenantId)}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-inset px-2.5 py-2 hover:bg-accent"
                  >
                    <CompanyTile company={company} />
                    <span className="grid min-w-0">
                      <span className="truncate type-body">{company.name}</span>
                      <span
                        className={
                          mark?.tone === "bad"
                            ? "truncate type-meta text-destructive"
                            : "truncate type-meta text-muted-foreground"
                        }
                      >
                        {mark && mark.kind !== "Paused" ? sub(mark.kind) : ""}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
