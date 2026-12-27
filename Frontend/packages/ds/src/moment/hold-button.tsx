"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../components/ui/button";
import { Spinner } from "../components/ui/spinner";
import { cn } from "../lib/utils";

const HOLD_MS = 1200;

/**
 * Press and hold to confirm something final (results out, invitations sent): the fill runs while held, letting go
 * early stops it, Enter or Space held does the same. While the act runs it stays filled with a spinner.
 */
export function HoldButton({ label, icon, disabled, pending, onHolding, onHeld, className, ...rest }: {
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  pending?: boolean;
  /** The press starting and ending, for what the page shows meanwhile. */
  onHolding?: (holding: boolean) => void;
  onHeld: () => void;
  className?: string;
  "aria-label"?: string;
  title?: string;
  "data-tour"?: string;
}) {
  const [held, setHeld] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const off = disabled || pending;
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setHeld(false);
    if (held) onHolding?.(false);
  };
  const start = () => {
    if (off || timer.current) return;
    setHeld(true);
    onHolding?.(true);
    timer.current = setTimeout(() => {
      timer.current = null;
      setHeld(false);
      onHolding?.(false);
      onHeld();
    }, HOLD_MS);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return (
    <Button size="lg" disabled={off} {...rest}
      className={cn("relative justify-center overflow-hidden select-none touch-none", className)}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onKeyDown={(event) => { if ((event.key === "Enter" || event.key === " ") && !event.repeat) { event.preventDefault(); start(); } }}
      onKeyUp={(event) => { if (event.key === "Enter" || event.key === " ") stop(); }}
      onContextMenu={(event) => event.preventDefault()}>
      <i aria-hidden className={cn("absolute inset-0 origin-left bg-black/15 ease-linear rtl:origin-right",
        held || pending ? "scale-x-100 transition-transform" : "scale-x-0 transition-none")} style={{ transitionDuration: held ? `${HOLD_MS}ms` : undefined }} />
      <span className="relative inline-flex items-center gap-2">
        {pending ? <Spinner aria-hidden className="size-4" /> : icon}
        {label}
      </span>
    </Button>
  );
}
