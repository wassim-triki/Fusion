"use client";

import type { ComponentProps } from "react";
import { Button } from "../components/ui/button";

/**
 * A button that starts an asynchronous change: the shared `Button`, whose `pending` shows the spinner before
 * the label (B-887). While changes are locked it stays greyed with the reason (`writes`, B-220); pass
 * `writes={false}` for one that only reads.
 */
export function AsyncButton({ writes = true, ...props }: ComponentProps<typeof Button> & { pending: boolean }) {
  return <Button writes={writes} {...props} />;
}
