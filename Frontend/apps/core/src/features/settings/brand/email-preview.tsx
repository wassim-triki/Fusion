"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { createCompanyBrandApi, createPlatformApiClient, type BrandEmailPreviewRequest, type CompanyBrandLookRequest } from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import { Skeleton, cn } from "@repo/ds";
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
  name,
  short,
}: {
  draft: BrandDraftView;
  /** The draft look; without one, the saved look renders. */
  look?: CompanyBrandLookRequest;
  label: string;
  failedLabel: string;
  /** Shows the viewer's name, which the preview is addressed to, as the field it is for every recipient (B-606). */
  name?: { from: string; to: string };
  /** Fitted to the email's own height, for a dialog. */
  short?: boolean;
}) {
  const locale = useLocale();
  const frame = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState<number | null>(null);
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
  const logoed = preview.data
    ? preview.data.html.replaceAll(`cid:${preview.data.logoContentId}`, draft.logoSrc ?? "")
    : null;
  const field = name ? name.to.replace(/[<>&"]/g, "") : "";
  const html = logoed && name
    ? logoed.replace(name.from, `<span style="background:#E3EAFC;color:#1D4ED8;border-radius:4px;padding:0 5px;font-weight:600">${field}</span>`)
    : logoed;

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
          ref={frame}
          title={label}
          srcDoc={html}
          // Same origin but no scripts: only so a short preview can read the email's own height.
          sandbox={short ? "allow-same-origin" : ""}
          onLoad={() => {
            // The email's card and the layout's 18px stage around it, the same on every side.
            const card = short ? frame.current?.contentDocument?.querySelector(".email-card") : null;
            if (card) setHeight(Math.ceil(card.getBoundingClientRect().bottom) + 18);
          }}
          style={short && height ? { height } : undefined}
          className={cn("w-full rounded-inset border border-border bg-white", short ? "mx-auto h-[27rem] max-w-[578px]" : "h-[640px]")}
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
