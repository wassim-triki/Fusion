"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Segmented } from "@repo/ds/choice";
import type { PeopleInFusion, PeopleSignInState } from "@repo/api";
import { CORE_SPOTS } from "@/features/guide/screen-tours";
import { LayoutGrid, List } from "@repo/ds/icons";

export type PeopleLayout = "table" | "cards";

/** The In Fusion filter (D-133): its three answers, as the address and the server name them. */
export const IN_FUSION: { slug: "not-invited" | "invited" | "signs-in"; server: PeopleInFusion }[] = [
  { slug: "not-invited", server: "NotInvited" },
  { slug: "invited", server: "Invited" },
  { slug: "signs-in", server: "SignsIn" },
];

/** Which answer a sign-in state falls under; no work email counts as not invited, an expired invitation as invited. */
export function inFusionOf(state: PeopleSignInState | null | undefined) {
  if (state === "NotInvited" || state === "NoEmail") return "not-invited";
  if (state === "Invited" || state === "Expired") return "invited";
  return state === "SignsIn" ? "signs-in" : null;
}

/** What a search and its filters asked for, as the words "Nobody matches" ends with. */
export function askedFor(query: string, labels: (string | null | undefined)[]) {
  return [query.trim() ? `“${query.trim()}”` : null, ...labels].filter(Boolean).join(" · ");
}

/** HR switches People between the table and the cards everyone else sees; the choice lives in the address. */
export function LayoutSwitch({ value }: { value: PeopleLayout }) {
  const t = useTranslations("people.layout");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return (
    <span data-tour={CORE_SPOTS.peopleLayout} className="inline-flex">
    <Segmented
      size="sm"
      label={t("label")}
      value={value}
      onChange={(next) => {
        const params = new URLSearchParams(searchParams.toString());
        if (next === "cards") params.set("layout", "cards");
        else params.delete("layout");
        params.delete("page");
        router.replace(params.size ? `${pathname}?${params}` : pathname, { scroll: false });
      }}
      options={[
        { value: "cards", label: t("cards"), icon: <LayoutGrid aria-hidden /> },
        { value: "table", label: t("table"), icon: <List aria-hidden /> },
      ]}
    />
    </span>
  );
}
