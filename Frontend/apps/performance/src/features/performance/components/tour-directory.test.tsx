// @vitest-environment happy-dom
import type { ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { expect, it } from "vitest";
import { IntlTestProvider } from "@repo/ds/testing";
import { TOUR_DIRECTORY } from "@repo/auth";
import { frenchMessages } from "@/test/intl";
import { useGoalsTour } from "./goals/goals-tour";
import { useScreenTours } from "./screen-tours";

it("Performance's screen tours are each in Learn Fusion's list with the steps they declare (B-521)", () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlTestProvider locale="fr" messages={frenchMessages}>
      {children}
    </IntlTestProvider>
  );
  const declared = renderHook(() => [useGoalsTour(), ...useScreenTours()], {
    wrapper,
  }).result.current.filter((tour) => tour.offer);
  const listed = TOUR_DIRECTORY.filter(
    (entry) => entry.module === "performance"
  );
  expect(declared.map((tour) => tour.id).sort()).toEqual(
    listed.map((entry) => entry.id).sort()
  );
  for (const tour of declared)
    expect(tour.steps.length, tour.id).toBe(
      listed.find((entry) => entry.id === tour.id)!.steps
    );
});
