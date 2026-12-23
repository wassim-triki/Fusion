import type { ReactNode } from "react";

/** A labelled section: its title over its content, the record's repeating rhythm. */
export function RecordSection({ label, action, children }: { label: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <h3 className="type-section-title text-foreground">{label}</h3>
        {action}
      </div>
      <div className="mt-3 empty:hidden">{children}</div>
    </section>
  );
}

/** The plain content surface sections place their body on. */
export const RECORD_SURFACE = "rounded-surface bg-popover p-4 dark:bg-card";
