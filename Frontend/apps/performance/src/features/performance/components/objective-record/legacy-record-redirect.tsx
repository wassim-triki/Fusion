"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { objectiveHref } from "@/lib/performance-routes";
import { parseObjectiveMode, parseObjectiveRef, withObjectiveRef } from "./objective-ref";

/**
 * A page addressed with `?cycle=&objective=[&mode=record]` opens that record over itself, exactly as opening it
 * in context does. Older links use it, and so does landing on a record's own address (RecordLanding).
 */
export function LegacyRecordRedirect() {
  const router = useRouter();
  const params = useSearchParams();
  const ref = parseObjectiveRef(params);
  const pathname = usePathname();
  const target = ref ? objectiveHref(ref, parseObjectiveMode(params)) : null;
  const home = `${pathname}${withObjectiveRef(params, null)}`;

  useEffect(() => {
    if (!target) return;
    // The page without the record stays in history, so closing the record (Back) returns to it. Two router
    // navigations in a row drop the first, so the address is rewritten in place (null state: Next syncs it).
    window.history.replaceState(null, "", `/performance${home}`);
    router.push(target, { scroll: false });
  }, [router, target, home]);

  return null;
}
