import type { ReactNode } from "react";
import { cn } from "@repo/ds";
import { ChevronRight } from "@repo/ds/icons";

/** "Goals ›": where a Home card leads, in the brand's ink. */
export function HomeLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-primary-ink hover:underline"
    >
      {children}
      <ChevronRight aria-hidden className="size-3.5 rtl:rotate-180" />
    </a>
  );
}

/**
 * A Home card as drawn (B-378): the title in the editorial face with a quiet meta beside it and a link at the end, all
 * inside the card. `lg` is Needs you's size; `flush` lets rows run edge to edge under a hairline.
 */
export function HomeCard({
  id,
  title,
  meta,
  link,
  flush,
  size = "md",
  className,
  children,
}: {
  id?: string;
  title: ReactNode;
  meta?: ReactNode;
  link?: ReactNode;
  flush?: boolean;
  size?: "md" | "lg";
  className?: string;
  children: ReactNode;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section
      id={id}
      data-slot="section"
      aria-labelledby={headingId}
      className={cn(
        "overflow-hidden rounded-surface bg-card",
        !flush && "grid gap-3.5 px-[22px] py-5",
        className
      )}
    >
      <div
        className={cn(
          "flex min-w-0 items-baseline gap-2.5 max-sm:flex-wrap max-sm:gap-y-1",
          flush &&
            (size === "lg"
              ? "mx-surface border-b border-border pt-5 pb-3"
              : "border-b border-border px-[22px] pt-5 pb-3")
        )}
      >
        <h2
          id={headingId}
          className={cn(
            "font-editorial font-medium text-foreground",
            size === "lg" ? "text-[21px]" : "text-[19px]"
          )}
        >
          {title}
        </h2>
        {meta !== undefined && meta !== null ? (
          <span className="type-meta text-[13px] text-muted-foreground">
            {meta}
          </span>
        ) : null}
        {link ? <span className="ms-auto">{link}</span> : null}
      </div>
      {children}
    </section>
  );
}
