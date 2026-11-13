"use client";

import {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type OverridesMap = Map<string, string>;

interface BreadcrumbOverridesContextType {
  overrides: OverridesMap;
  setOverride: (segment: string, label: string) => void;
  clearOverride: (segment: string) => void;
}

const BreadcrumbOverridesContext =
  createContext<BreadcrumbOverridesContextType | null>(null);

export function BreadcrumbOverridesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [overrides, setOverrides] = useState<OverridesMap>(new Map());

  const setOverride = useCallback((segment: string, label: string) => {
    setOverrides((prev) => new Map(prev).set(segment, label));
  }, []);

  const clearOverride = useCallback((segment: string) => {
    setOverrides((prev) => {
      const next = new Map(prev);
      next.delete(segment);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ overrides, setOverride, clearOverride }),
    [overrides, setOverride, clearOverride]
  );

  return (
    <BreadcrumbOverridesContext.Provider value={value}>
      {children}
    </BreadcrumbOverridesContext.Provider>
  );
}

/**
 * Register a page's own label for a path segment (a record's id → its name), shown in the top bar's breadcrumb
 * (D-119). Cleared when the component unmounts; outside a provider (a test, a preview) it does nothing.
 */
export function useBreadcrumbLabel(segment: string, label: string | undefined) {
  const ctx = useContext(BreadcrumbOverridesContext);
  const setOverride = ctx?.setOverride;
  const clearOverride = ctx?.clearOverride;

  useEffect(() => {
    if (!setOverride || !clearOverride || !segment || !label) return;
    setOverride(segment, label);
    return () => clearOverride(segment);
  }, [clearOverride, label, segment, setOverride]);
}

export function useBreadcrumbOverridesMap(): OverridesMap {
  const ctx = useContext(BreadcrumbOverridesContext);
  return ctx?.overrides ?? new Map();
}
