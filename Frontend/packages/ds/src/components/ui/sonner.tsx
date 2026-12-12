"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { InfoIcon, TriangleAlertIcon, OctagonXIcon } from "../../icons";
import { useDirection } from "./direction";
import { Spinner } from "./spinner";

// A done save reads at a glance: the check is a filled disc in the outcome's colour, cut out in the toast's own fill.
// The icon set has no filled glyphs, so it is drawn here.
const FilledCheck = () => (
  <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
    <circle cx="12" cy="12" r="10" fill="currentColor" />
    <path d="m7.75 12.25 2.75 2.75 5.75-6" fill="none" stroke="var(--normal-bg)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const Toaster = ({ dir, ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()
  const direction = useDirection(dir === "auto" ? undefined : dir)

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      dir={dir ?? direction}
      position={direction === "rtl" ? "bottom-left" : "bottom-right"}
      className="toaster group"
      icons={{
        success: <FilledCheck />,
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Spinner aria-hidden />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast rounded-surface!",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
