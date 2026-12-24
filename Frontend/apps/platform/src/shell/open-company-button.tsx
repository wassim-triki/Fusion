"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Plus } from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import { OPEN_COMPANY_HREF } from "@/features/companies/routes";

/** Opening a company is the platform team's main job, so it sits in the top bar on every page. */
export function OpenCompanyButton() {
  const t = useTranslations("frame.nav");
  return (
    <Button size="sm" asChild>
      <Link href={OPEN_COMPANY_HREF} aria-label={t("open")}>
        <Plus data-icon="inline-start" />
        <span className="max-sm:hidden">{t("open")}</span>
      </Link>
    </Button>
  );
}
