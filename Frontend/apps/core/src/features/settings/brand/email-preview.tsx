"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { createCompanyBrandApi, createPlatformApiClient } from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { Skeleton } from "@repo/ds";
import type { BrandDraftView } from "@repo/auth/brand-previews";

/**
 * The invitation email exactly as Identity renders it for the draft, addressed to the viewer, with the draft logo
 * put where the email carries its own.
 */
export function EmailPreview({
  draft,
  label,
  failedLabel,
}: {
  draft: BrandDraftView;
  label: string;
  failedLabel: string;
}) {
  const locale = useLocale();
  const [request, setRequest] = useState({ name: draft.name, color: draft.color, language: draft.language, hasLogo: Boolean(draft.logoSrc) });
  useEffect(() => {
    // Typing a name shouldn't send a request per key.
    const timer = window.setTimeout(
      () => setRequest({ name: draft.name, color: draft.color, language: draft.language, hasLogo: Boolean(draft.logoSrc) }),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [draft.name, draft.color, draft.language, draft.logoSrc]);

  const preview = useApiQuery(
    ["company-brand", "email-preview", request, locale],
    (signal) => createCompanyBrandApi(createPlatformApiClient()).emailPreview(request, signal),
    { placeholderData: (previous) => previous },
  );
  const html = preview.data
    ? preview.data.html.replaceAll(`cid:${preview.data.logoContentId}`, draft.logoSrc ?? "")
    : null;

  return (
    <div className="flex flex-col gap-2">
      {preview.data ? (
        <p className="truncate type-label" dir={draft.language === "ar" ? "rtl" : "ltr"}>{preview.data.subject}</p>
      ) : (
        <Skeleton className="h-4 w-72" />
      )}
      {html ? (
        <iframe
          title={label}
          srcDoc={html}
          sandbox=""
          className="h-[640px] w-full rounded-inset border border-border bg-white"
        />
      ) : preview.error ? (
        <p role="alert" className="grid h-[640px] place-items-center rounded-inset border border-border type-body text-muted-foreground">
          {failedLabel}
        </p>
      ) : (
        <Skeleton className="h-[640px] w-full rounded-inset" />
      )}
    </div>
  );
}
