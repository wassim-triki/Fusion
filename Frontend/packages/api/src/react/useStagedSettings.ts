"use client";

import { useCallback, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from "react";
import { ApiError } from "../types";

/**
 * How many values differ between two settings snapshots: every leaf that changed counts once. A list of records
 * (rating levels) counts per record; a list of plain values (groups turned off) counts as one value. Keys in
 * `ignore` (a version, a computed field) never count.
 */
export function countChanges(saved: unknown, draft: unknown, ignore: readonly string[] = []): number {
  if (Object.is(saved, draft)) return 0;
  const isObject = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value);
  if (Array.isArray(saved) && Array.isArray(draft) && saved.length === draft.length && saved.every(isObject) && draft.every(isObject)) {
    return saved.reduce<number>((count, item, index) => count + countChanges(item, draft[index], ignore), 0);
  }
  if (isObject(saved) && isObject(draft)) {
    const keys = new Set([...Object.keys(saved), ...Object.keys(draft)]);
    let count = 0;
    for (const key of keys) {
      if (!ignore.includes(key)) count += countChanges(saved[key], draft[key], ignore);
    }
    return count;
  }
  return JSON.stringify(saved) === JSON.stringify(draft) ? 0 : 1;
}

/** A save refused because someone else saved the section first. */
export function isConflict(error: unknown): boolean {
  return error instanceof ApiError && error.status === 409;
}

export interface StagedSettings<T> {
  /** The values on screen: the edit, else the saved values. */
  draft: T | undefined;
  /** Edits the values; they save themselves a moment later. */
  update: (change: (draft: T) => T) => void;
  /** An edit waits to be saved, or is being saved. */
  pending: boolean;
  saving: boolean;
  /** Goes up by one each time a save lands. */
  savedCount: number;
  /** The last save that landed: the values before it and what it saved, to say what it changed. */
  lastSave: { from: T; to: T } | null;
  /** Someone else saved first; the edit is kept until the person reloads. */
  conflict: boolean;
  /** Any other failure of the last save; saving waits for `retry` or the next edit. */
  error: unknown;
  retry: () => void;
  /** Drops the edit and loads what was saved. */
  reload: () => void;
  /** On the page's frame: leaving a field or pressing Enter saves at once. */
  saveOn: { onBlur: (event: FocusEvent) => void; onKeyDown: (event: KeyboardEvent) => void };
}

export interface UseStagedSettingsOptions<T> {
  /** Keys that never count as a change (a version). */
  ignore?: readonly string[];
  /** Fetches the saved values again, used by `reload`. */
  onReload?: () => unknown;
  /** Asked before leaving while a save is pending. */
  leaveMessage?: string;
  /** Whether the edit can be saved yet (a level still unnamed); saving waits until it can. */
  ready?: (draft: T) => boolean;
}

const DEFAULT_LEAVE_MESSAGE = "Leave now? Your last change isn't saved yet.";
const SAVE_DELAY_MS = 700;

/**
 * One company settings section that saves as you go (B-697): the page shows `draft` and edits with `update`; the
 * edit saves itself a moment after the last change, at once on Enter or leaving a field. A save waits until the
 * saved values have come back, so the next one carries their version. Leaving while a save is pending asks first.
 */
export function useStagedSettings<T>(
  saved: T | undefined,
  save: (draft: T) => Promise<unknown>,
  options: UseStagedSettingsOptions<T> = {},
): StagedSettings<T> {
  const [edit, setEdit] = useState<T | null>(null);
  const [saving, setSaving] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [savedCount, setSavedCount] = useState(0);
  const [now, setNow] = useState(0);
  // The edit last saved, and the saved values it was sent against: until those change, the next save waits.
  const [landed, setLanded] = useState<{ edit: T; against: T | undefined } | null>(null);
  const [lastSave, setLastSave] = useState<{ from: T; to: T } | null>(null);

  const draft = edit ?? saved;
  const waiting = landed !== null && landed.against === saved;
  const changed = edit !== null && saved !== undefined && edit !== landed?.edit && countChanges(saved, edit, options.ignore) > 0;
  const { ready } = options;
  const canSave = changed && !saving && !waiting && !conflict && !error && (ready ? ready(edit as T) : true);

  // The saved values came back: an edit nobody touched since is now what's saved.
  if (landed && landed.against !== saved) {
    setLanded(null);
    if (edit === landed.edit) setEdit(null);
  }

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (!canSave || edit === null) return;
    const sending = edit;
    const against = saved;
    const timer = window.setTimeout(async () => {
      setSaving(true);
      try {
        await saveRef.current(sending);
        setLanded({ edit: sending, against });
        if (against !== undefined) setLastSave({ from: against, to: sending });
        setSavedCount((count) => count + 1);
      } catch (failure) {
        if (isConflict(failure)) setConflict(true);
        else setError(failure);
      } finally {
        setSaving(false);
      }
    }, now ? 0 : SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [canSave, edit, saved, now]);
  if (now && !changed) setNow(0);

  const update = useCallback(
    (change: (current: T) => T) => {
      setError(null);
      setNow(0);
      setEdit((current) => {
        const base = current ?? saved;
        return base === undefined ? current : change(base);
      });
    },
    [saved],
  );

  const retry = useCallback(() => setError(null), []);

  const { onReload } = options;
  const reload = useCallback(() => {
    setEdit(null);
    setLanded(null);
    setConflict(false);
    setError(null);
    onReload?.();
  }, [onReload]);

  const flush = useCallback(() => setNow((value) => value + 1), []);
  const saveOn = {
    onBlur: flush,
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === "Enter") flush();
    },
  };

  const pending = (changed && !conflict) || saving;
  useLeaveGuard(pending, options.leaveMessage ?? DEFAULT_LEAVE_MESSAGE);

  return { draft, update, pending, saving, savedCount, lastSave, conflict, error, retry, reload, saveOn };
}

/** While `active`, closing the tab or following a link away asks first. */
export function useLeaveGuard(active: boolean, message: string) {
  useEffect(() => {
    if (!active) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.("a[href]");
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target === "_blank") return;
      const next = new URL(anchor.href, window.location.href);
      if (next.origin === window.location.origin && next.pathname === window.location.pathname) return;
      if (!window.confirm(message)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", click, true);
    };
  }, [active, message]);
}
