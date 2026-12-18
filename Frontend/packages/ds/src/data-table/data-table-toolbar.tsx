"use client";

import type { RowData } from "@tanstack/react-table";
import { X } from "../icons";
import { SearchMark } from "../components/ui/spinner";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

const SEARCH_SETTLE_MS = 250;
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "../components/ui/input-group";
import { cn } from "../lib/utils";
import type { DataTableModel } from "./use-data-table";

/*
 * Every toolbar control is the same object: 32px tall, control radius, the same border. Search and
 * filter chips differ only in what they hold.
 */

export function DataTableSearch<TData extends RowData>({
  model,
  placeholder,
  label,
  className,
  busy = false,
}: {
  model: DataTableModel<TData>;
  /** A server-side search's own fetch (B-631); the wait while typing settles is known here already. */
  busy?: boolean;
  placeholder?: string;
  /** Accessible name; defaults to the placeholder without its ellipsis. */
  label?: string;
  className?: string;
}) {
  const t = useTranslations("ds.table");
  const { value: applied, query, apply } = model.search;
  // The typed text lives here, not in the table: each key redraws this box only, and the list once, when the search
  // is applied after typing settles (250 cards redrawn per key made People's search lag).
  const [value, setText] = useState(applied);
  const typed = useRef(applied);
  useEffect(() => {
    // An outside change (Clear, back navigation) resets the box.
    if (applied !== typed.current) { typed.current = applied; setText(applied); }
  }, [applied]);
  useEffect(() => {
    if (value === typed.current && value === applied) return;
    const commit = () => { typed.current = value; apply(value); };
    if (value === "") return commit();
    const timer = setTimeout(commit, SEARCH_SETTLE_MS);
    return () => clearTimeout(timer);
  }, [value, applied, apply]);
  const setValue = setText;
  // Spins from the key until the results show (B-631): the pause before applying, then the host's own fetch.
  const searching = Boolean(value.trim()) && (value.trim() !== query.trim() || busy);
  const hint = placeholder ?? t("search");
  // The toolbar's controls share one surface and one height: white with a line, like its filters and view switch.
  return (
    <InputGroup className={cn("h-control-sm w-full bg-card dark:bg-card", className)}>
      <InputGroupAddon>
        <SearchMark busy={searching} />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.preventDefault();
            setValue("");
          }
        }}
        placeholder={hint}
        aria-label={label ?? hint.replace(/…$/, "")}
        className="[&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-xs"
            aria-label={t("clearSearch")}
            onClick={() => setValue("")}
          >
            <X aria-hidden />
          </InputGroupButton>
        </InputGroupAddon>
      ) : null}
    </InputGroup>
  );
}
