"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { createCompanyBrandApi, createPlatformApiClient, type BrandEmailPreviewRequest, type CompanyBrandLookRequest } from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { Skeleton } from "@repo/ds";
import type { BrandDraftView } from "@repo/auth/brand-previews";

/**
 * The invitation email exactly as Identity renders it for the draft, addressed to the viewer, with the draft logo
 * put where the email carries its own, under the inbox line: who it's from and its subject.
 */
export function EmailPreview({
  draft,
  look,
  label,
  failedLabel,
}: {
  draft: BrandDraftView;
  /** The draft look; without one, the saved look renders. */
  look?: CompanyBrandLookRequest;
  label: string;
  failedLabel: string;
}) {
  const locale = useLocale();
  const wanted: BrandEmailPreviewRequest = { name: draft.name, color: draft.color, language: draft.language, hasLogo: Boolean(draft.logoSrc), look };
  const key = JSON.stringify(wanted);
  const [request, setRequest] = useState(wanted);
  useEffect(() => {
    // Typing shouldn't send a request per key.
    const timer = window.setTimeout(() => setRequest(JSON.parse(key) as BrandEmailPreviewRequest), 300);
    return () => window.clearTimeout(timer);
  }, [key]);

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
        <div className="grid min-w-0 gap-0.5" dir={draft.language === "ar" ? "rtl" : "ltr"}>
          {preview.data.sender ? <p className="truncate type-control-strong">{preview.data.sender}</p> : null}
          <p className="truncate type-body text-muted-foreground">{preview.data.subject}</p>
        </div>
      ) : (
        <Skeleton className="h-10 w-72" />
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
