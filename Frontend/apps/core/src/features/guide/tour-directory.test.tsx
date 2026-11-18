import type { ComponentProps, ReactNode } from "react";
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { IntlTestProvider } from "@repo/ds/testing";
import { TOUR_DIRECTORY, type Tour } from "@repo/auth";
import { arabicMessages, frenchMessages } from "@/test/intl";
import { loadCoreMessages } from "@/i18n/messages";
import dsEn from "@repo/ds/messages/en.json";
import authEn from "@repo/auth/messages/en.json";
import { useHowToTours } from "./how-to-tours";
import { useScreenTours } from "./screen-tours";

const englishMessages = {
  ...dsEn,
  ...authEn,
  ...(await loadCoreMessages("en")),
};

function tours(
  locale: string,
  messages: ComponentProps<typeof IntlTestProvider>["messages"]
): Tour[] {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <IntlTestProvider locale={locale} messages={messages}>
      {children}
    </IntlTestProvider>
  );
  return renderHook(() => [...useScreenTours(), ...useHowToTours()], {
    wrapper,
  }).result.current;
}

describe("Core HR's tours in Learn Fusion and Ask Fusion (B-521)", () => {
  it("are each in the shared list with the steps they declare", () => {
    const listed = TOUR_DIRECTORY.filter((entry) => entry.module === "core");
    const declared = tours("en", englishMessages);
    expect(declared.map((tour) => tour.id).sort()).toEqual(
      listed.map((entry) => entry.id).sort()
    );
    for (const tour of declared)
      expect(tour.steps.length, tour.id).toBe(
        listed.find((entry) => entry.id === tour.id)!.steps
      );
  });

  it("change someone's manager reads in French and Arabic", () => {
    for (const [locale, messages] of [
      ["fr", frenchMessages],
      ["ar", arabicMessages],
    ] as const) {
      const howTo = tours(locale, messages).find(
        (tour) => tour.id === "core.change-manager"
      )!;
      for (const step of howTo.steps)
        expect(step.title, locale).not.toContain("frame.tours");
      expect(howTo.steps[0]!.leads).toBe(true);
    }
  });
});
