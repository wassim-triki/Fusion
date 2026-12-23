"use client"

import { useTranslations } from "next-intl"
import { Toaster as Sonner } from "sonner"
import { useDirection } from "./direction";

const BOTTOM = "calc(var(--toast-bottom, 24px) + env(safe-area-inset-bottom, 0px))"
const OFFSET = { bottom: BOTTOM, left: "16px", right: "16px" }

/** Where Fusion's messages (`@repo/ds/toast`) appear: bottom centre, one at a time, over everything including an open dialog. */
function Toaster() {
  const t = useTranslations("ds.toast")
  const direction = useDirection()

  return (
    <Sonner
      dir={direction}
      position="bottom-center"
      visibleToasts={1}
      offset={OFFSET}
      mobileOffset={OFFSET}
      pauseWhenPageIsHidden
      containerAriaLabel={t("messages")}
      className="max-w-[calc(100vw-2rem)] font-sans!"
      style={{ "--width": "34rem" } as React.CSSProperties}
      toastOptions={{
        unstyled: true,
        // As wide as its words and centred. An open dialog switches the page's pointer events off; the pill keeps its own.
        className: "pointer-events-auto inset-x-0! mx-auto! h-auto! w-fit! max-w-full rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
      }}
    />
  )
}

export { Toaster }
