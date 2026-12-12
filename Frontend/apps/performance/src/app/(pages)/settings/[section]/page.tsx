"use client";

import { use } from "react";
import { PerformanceSettingsSectionHost } from "@/features/settings/section-host";
import { CompetenciesSettings } from "@/features/settings/sections/competencies";
import {
  PlanningSettings,
  ReviewsSettings,
} from "@/features/settings/sections/cycle-sections";
import { RatingScaleSettings } from "@/features/settings/sections/rating-scale";

/** One Performance settings section, shown once the server says the person may see it. */
export default function SettingsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section: id } = use(params);
  return (
    <PerformanceSettingsSectionHost
      id={id}
      render={(section) => {
        switch (section.id) {
          case "rating-scale":
            return <RatingScaleSettings section={section} />;
          case "competencies":
            return <CompetenciesSettings section={section} />;
          case "reviews":
            return <ReviewsSettings section={section} />;
          default:
            return <PlanningSettings section={section} />;
        }
      }}
    />
  );
}
