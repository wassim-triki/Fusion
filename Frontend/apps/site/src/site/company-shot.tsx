"use client";

import { useState } from "react";
import { Screen, cropStyle } from "./screen";

/** The same Core HR page in Arabic or English, picked by the visitor. */
export function CompanyShot({ tabsLabel, altAr, altEn }: { tabsLabel: string; altAr: string; altEn: string }) {
  const [shown, setShown] = useState<"ar" | "en">("ar");
  return (
    <>
      <div className="lang-tabs" role="group" aria-label={tabsLabel}>
        <button type="button" aria-pressed={shown === "ar"} lang="ar" onClick={() => setShown("ar")}>
          العربية
        </button>
        <button type="button" aria-pressed={shown === "en"} lang="en" onClick={() => setShown("en")}>
          English
        </button>
      </div>
      <div className="shot">
        <div className="crop" style={cropStyle({ x: 0, y: 0, w: 1440, h: 740 })}>
          <Screen name="amira-ar-front" alt={altAr} hidden={shown !== "ar"} />
          <Screen name="amira-core-front" alt={altEn} hidden={shown !== "en"} />
        </div>
      </div>
    </>
  );
}
