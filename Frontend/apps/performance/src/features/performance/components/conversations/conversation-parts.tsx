"use client";

import Link from "next/link";
import type { FeedbackSubjectDto } from "@repo/api";
import { cn } from "@repo/ds/lib/utils";
import { AboutTag } from "@repo/performance-ui";
import { useTranslations } from "next-intl";
import { useFormat } from "@repo/ds/lib/use-format";

/** Paths from the server carry the app's base path; the router adds it itself. */
export function inApp(href: string) {
  return href.replace(/^\/performance/, "") || "/";
}

export function firstName(name: string | null | undefined): string {
  return (name ?? "").split(/\s+/)[0] || "They";
}

/** What feedback or a request is about: a goal (a link when it has a record) or a competency, as a plain tag. */
export function SubjectChip({ subject, link = false, className }: { subject: FeedbackSubjectDto; link?: boolean; className?: string }) {
  const goal = subject.kind !== "Competency";
  const tag = <AboutTag kind={goal ? "goal" : "competency"} label={subject.label} className={className} />;
  return link && goal && subject.href ? <Link href={inApp(subject.href)} className="max-w-full hover:underline">{tag}</Link> : tag;
}

