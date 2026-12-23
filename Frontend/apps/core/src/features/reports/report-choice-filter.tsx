"use client";

import { useCallback, useState } from "react";
import type {
  ReportDefinition,
  ReportOptionDto,
  createCoreReportsApi,
} from "@repo/api";
import { useApiQuery } from "@repo/api/query";
import {
  FilterFieldChip,
  type DataTableFilterField,
} from "@repo/ds/data-table";

type ReportsApi = ReturnType<typeof createCoreReportsApi>;

/**
 * A choice filter whose values are searched on the server when its menu opens (B-255), within the
 * report's dates and the viewer's reach, instead of arriving whole with every run.
 */
export function ReportChoiceFilter({
  api,
  definition,
  field,
  label,
  person,
  word = (value) => value,
  selected,
  chosen,
  disabled,
  onChange,
}: {
  api: ReportsApi;
  definition: ReportDefinition;
  field: string;
  label: string;
  /** Values are employee keys, labelled by name. */
  person: boolean;
  /** A stored value in words, where the two differ. */
  word?: (value: string) => string;
  selected: string[];
  /** Names for people the filter already picked. */
  chosen: ReportOptionDto[];
  disabled: boolean;
  onChange: (values: string[]) => void;
}) {
  // null until the menu first opens; filters, fields and grouping don't change a field's choices.
  const [query, setQuery] = useState<string | null>(null);
  const { measure, mode, from, to, interval, groupBy } = definition;
  const scope: ReportDefinition = {
    measure,
    mode,
    from,
    to,
    interval,
    groupBy,
    filters: [],
    fields: [],
  };
  const found = useApiQuery(
    [
      "reports",
      "options",
      measure,
      mode,
      from,
      to,
      interval,
      groupBy,
      field,
      query,
    ],
    useCallback(
      (signal: AbortSignal) => api.options(scope, field, query ?? "", signal),
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `scope` is rebuilt from these each render
      [api, measure, mode, from, to, interval, groupBy, field, query]
    ),
    { enabled: query !== null, placeholderData: (previous) => previous }
  );

  const matches = found.data?.options ?? [];
  const known = person
    ? [
        ...matches,
        ...chosen.filter((c) => !matches.some((m) => m.value === c.value)),
      ]
    : matches;
  const missing = selected.filter(
    (value) => !known.some((option) => option.value === value)
  );
  const options = person
    ? peopleOptions(known)
    : known.map((option) => ({ value: option.value, label: word(option.label) }));
  options.push(...missing.map((value) => ({ value, label: word(value) })));

  const chip: DataTableFilterField<unknown> = {
    id: field,
    label,
    type: "options",
    maxSelections: 100,
    options,
    search: {
      onQuery: setQuery,
      total: found.data?.total,
      // Also before the first request leaves, and while a new search is out: never "no options" too soon.
      loading: query === null || found.isFetching,
    },
  };
  return (
    <FilterFieldChip
      disabled={disabled}
      field={chip}
      value={selected}
      onChange={(next) => onChange(Array.isArray(next) ? next : [])}
    />
  );
}

/** People sharing a name read with their job, and with their key when that still repeats. */
function peopleOptions(people: ReportOptionDto[]) {
  const names = new Map<string, number>();
  const pairs = new Map<string, number>();
  const pair = (p: ReportOptionDto) => JSON.stringify([p.label, p.detail]);
  for (const p of people) {
    names.set(p.label, (names.get(p.label) ?? 0) + 1);
    pairs.set(pair(p), (pairs.get(pair(p)) ?? 0) + 1);
  }
  return people.map((p) => ({
    value: p.value,
    label:
      (names.get(p.label) ?? 0) > 1
        ? [
            p.label,
            p.detail,
            (pairs.get(pair(p)) ?? 0) > 1 || !p.detail ? p.value : null,
          ]
            .filter(Boolean)
            .join(" · ")
        : p.label,
  }));
}
