"use client";

import { BrandStyle } from "@repo/ds/brand";
import { useSelectedLayoutSegment } from "next/navigation";

export function ShellBrandStyle({ cookie }: { cookie: string | undefined }) {
  const segment = useSelectedLayoutSegment();
  const inApp = segment === null || segment === "settings";

  // Start with a fresh stylesheet when crossing between the app and public routes.
  return <BrandStyle key={inApp ? "app" : "public"} cookie={inApp ? cookie : undefined} />;
}
