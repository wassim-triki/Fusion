"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useApiQuery } from "@repo/api/query";
import { AppBreadcrumb } from "@repo/ds/shell";
import { usePlatformNav } from "@/shell/navigation/use-platform-nav";
import { listCompanies } from "@/features/companies/api";
import { companyKeys } from "@/features/companies/queries";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNLINKED = new Set(["companies"]);

export function PlatformBreadcrumb() {
  const pathname = usePathname();
  const nav = usePlatformNav();
  const t = useTranslations("frame");
  const activePath = pathname.replace(/^\/platform/, "") || "/";
  const tenantId = activePath.split("/").find((segment) => UUID.test(segment));

  // A read of the companies list the sidebar and the page already load (`enabled: false`), so the company's name
  // replaces its id as soon as it arrives without a second request.
  const { data: companies } = useApiQuery(
    companyKeys.list,
    (signal) => listCompanies(signal),
    { enabled: false }
  );
  const company = companies?.find((item) => item.tenantId === tenantId);

  const overrides = new Map<string, string>([
    ["open", t("breadcrumb.open")],
    ["activity", t("breadcrumb.activity")],
    ["companies", t("nav.companies")],
  ]);
  if (tenantId && company) overrides.set(tenantId, company.name);

  return (
    <AppBreadcrumb
      appName="Platform"
      pathname={activePath}
      navItems={nav.items}
      overrides={overrides}
      unlinked={UNLINKED}
    />
  );
}
