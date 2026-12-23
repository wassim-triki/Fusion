import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { IntlTestProvider } from "@repo/ds/testing";
import frame from "../../../messages/en/frame.json";
import { useScreenTours } from "./screen-tours";
import { useSetupTours } from "./setup-tours";

it("gives a screen's tour and the setup guide's tour of that screen their own ids", () => {
  const { result } = renderHook(() => [...useSetupTours(), ...useScreenTours()].map((tour) => tour.id), {
    wrapper: ({ children }: { children: ReactNode }) => <IntlTestProvider messages={{ frame }}>{children}</IntlTestProvider>,
  });
  expect(new Set(result.current).size).toBe(result.current.length);
});
