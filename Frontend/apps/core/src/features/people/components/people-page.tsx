"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ds";
import { PageContainer, PageHeader } from "@repo/ds/shell";
import { canImportCoreEmployees, canManageCoreEmployees, canManageWorkforceAccess, useAuth } from "@repo/auth";
import { ChevronDown, Plus, Upload, UserRoundPlus } from "@repo/ds/icons";
import { canAccessEmployeeRoster } from "@/lib/employee-roster-access";
import { useInvitationPlan } from "../api/use-people-directory";
import { PeopleDirectory } from "./people-directory";
import { CORE_SPOTS } from "@/features/guide/screen-tours";
import { PeopleTable } from "./people-table";

/** People (D-13, D-28): a table for HR, portrait cards for everyone else; HR can switch to the cards. */
export default function PeoplePage() {
  const t = useTranslations("people.page");
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const isHr = canAccessEmployeeRoster(user);
  const canAdd = canManageCoreEmployees(user);
  const canImport = canImportCoreEmployees(user);
  const canInvite = canManageWorkforceAccess(user);
  const layout = isHr && searchParams.get("layout") !== "cards" ? "table" : "cards";
  const toInvite = useInvitationPlan(canInvite).data?.notSignedIn ?? 0;

  // Inviting leads while most people aren't in Fusion yet (D-134); after that it sits beside Add.
  const actions = (total: number | null) => (
    <div data-tour={CORE_SPOTS.peopleAdd} className="flex items-center gap-2">
      {canAdd ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button writes variant="outline">
              <Plus className="size-4" aria-hidden /> {t("add")} <ChevronDown className="size-4" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem asChild>
              <Link href="/people/add"><Plus className="size-4" aria-hidden /> {t("addOne")}</Link>
            </DropdownMenuItem>
            {canImport ? (
              <DropdownMenuItem asChild>
                <Link href="/import"><Upload className="size-4" aria-hidden /> {t("import")}</Link>
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {canInvite && toInvite > 0 ? (
        <Button asChild writes variant={toInvite * 2 >= (total ?? 0) ? "default" : "outline"}>
          <Link href="/people/invite"><UserRoundPlus className="size-4" aria-hidden /> {t("invite", { count: toInvite })}</Link>
        </Button>
      ) : null}
    </div>
  );

  const header = (count: number | null) => (
    <PageHeader
      title={t("title")}
      description={count === null ? undefined : t("count", { count })}
      actions={canAdd || canInvite ? actions(count) : undefined}
    />
  );

  return (
    <PageContainer width="wide" className="pb-12">
      {layout === "table" ? <PeopleTable header={header} /> : <PeopleDirectory canSwitch={isHr} header={header} />}
    </PageContainer>
  );
}
