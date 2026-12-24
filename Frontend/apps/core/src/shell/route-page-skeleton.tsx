"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { getCorePathname, getRoutePageSkeleton } from "./route-skeletons";

/** Presentation only: never mounts the protected page or starts its queries. */
export function CoreRouteSkeleton({ label }: { label?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <div aria-busy aria-label={label}>
      {getRoutePageSkeleton(getCorePathname(pathname), params)}
    </div>
  );
}
