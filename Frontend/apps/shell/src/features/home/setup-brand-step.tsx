"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Pencil } from "@repo/ds/icons";
import { Button, Input, Skeleton, cn } from "@repo/ds";
import { BrandColorPicker } from "@repo/ds/brand";
import { Segmented } from "@repo/ds/choice";
import { BRAND_LANGUAGES, BrandLogoControl, useBrandStudio, type BrandScreen, type BrandStudio } from "@repo/auth/brand-studio";

/** The screens the company sees itself on, where each sits in the scene (in % of the scene) and how big. */
const SCENE: { screen: BrandScreen; x: number; y: number; scale: number; z: number }[] = [
  { screen: "welcome", x: 41, y: 27, scale: 0.56, z: 1 },
  { screen: "signin", x: 3, y: 4, scale: 0.6, z: 2 },
  { screen: "email", x: 6, y: 57, scale: 0.38, z: 3 },
];
const PICKER_ORDER: BrandScreen[] = ["signin", "welcome", "email"];
/** How long a screen takes to come forward; its parts become editable once it has. */
const SETTLE_MS = 520;

/**
 * Step 1 on the first-day Home (B-780): the whole brand made here, with Settings' studio. What shows everywhere
 * (logo, name, colour, language) sits above the company's screens; a screen picked comes forward and its parts are
 * changed where they show. Saving is the step done, even when Fusion's look is kept (B-779).
 */
export function BrandStep({ heading }: { heading: string }) {
  const t = useTranslations("home.setup.brand");
  const s = useTranslations("auth.brandStudio");
  const studio = useBrandStudio({ editable: true });
  const [focus, setFocus] = useState<BrandScreen | null>(null);
  const [joining, setJoining] = useState(false);
  const { draft } = studio;

  if (!draft) return <BrandStepSkeleton />;

  const look = (next: BrandScreen | null) => {
    studio.setActive(null);
    setJoining(false);
    setFocus(next);
  };
  const disabled = studio.saving;
  const label = "type-label font-semibold text-foreground";

  return (
    <>
      <StageHead title={heading}>
        {studio.dirty ? (
          <Button type="button" variant="ghost" disabled={disabled} onClick={studio.discard}>
            {s("discard")}
          </Button>
        ) : null}
        <Button writes type="button" disabled={disabled || !studio.nameValid || studio.photoMissing} onClick={() => void studio.submit(true)}>
          {studio.saving ? s("saving") : t("save")}
        </Button>
      </StageHead>
      {studio.error ? (
        <p role="alert" className="-mt-2 type-body text-destructive">
          {s("notSaved")}
        </p>
      ) : null}
      <BrandLogoControl studio={studio} size="lg">
        <Input
          aria-label={s("name")}
          value={draft.name}
          maxLength={100}
          disabled={disabled}
          aria-invalid={!studio.nameValid}
          onChange={(event) => studio.set({ name: event.target.value })}
          className="-ms-2.5 h-auto max-w-[460px] border-transparent bg-transparent px-2.5 py-1 font-editorial text-[1.75rem]! leading-tight font-medium shadow-none hover:bg-inlay focus-visible:bg-inlay"
        />
        {studio.nameValid ? null : <span className="type-meta text-destructive">{s("nameTooShort")}</span>}
      </BrandLogoControl>
      <div className="grid gap-x-10 gap-y-5 border-y border-border py-5 lg:grid-cols-[auto_minmax(0,1fr)]">
        <div className="grid content-start gap-2.5">
          <p className={label}>{s("color")}</p>
          <BrandColorPicker value={draft.color} logoColors={studio.logoColors} onPick={studio.pickColor} disabled={disabled} />
        </div>
        <div className="grid content-start gap-2.5">
          <p className={label}>{s("language")}</p>
          <Segmented
            variant="field"
            label={s("language")}
            value={draft.language}
            disabled={disabled}
            fill
            onChange={(language) => studio.set({ language })}
            options={BRAND_LANGUAGES.map((option) => ({ value: option.value, label: <span lang={option.value}>{option.label}</span> }))}
          />
        </div>
      </div>
      <div className="grid gap-3 rounded-surface bg-inlay p-3">
        <div className="flex flex-wrap items-center gap-3">
          <Segmented<BrandScreen | "all">
            label={s("screens")}
            value={focus ?? "all"}
            onChange={(next) => look(next === "all" ? null : next)}
            options={[
              { value: "all", label: t("all") },
              ...PICKER_ORDER.map((screen) => ({ value: screen, label: studio.screenName[screen] })),
            ]}
          />
          {focus === "signin" ? (
            <Segmented
              label={studio.screenName.signin}
              value={joining ? "join" : "signin"}
              className="ms-auto"
              onChange={(next) => {
                studio.setActive(null);
                setJoining(next === "join");
              }}
              options={[
                { value: "signin", label: s("signInPage") },
                { value: "join", label: s("joinPage") },
              ]}
            />
          ) : null}
        </div>
        <BrandScene studio={studio} focus={focus} joining={joining} onFocus={look} />
      </div>
      {studio.files}
    </>
  );
}

/**
 * The company's screens in its draft brand. At rest they lie together, each a click away; the one picked slides
 * forward to fill the scene while the others fall back, and once it has settled its parts can be changed.
 */
function BrandScene({ studio, focus, joining, onFocus }: { studio: BrandStudio; focus: BrandScreen | null; joining: boolean; onFocus: (screen: BrandScreen | null) => void }) {
  const t = useTranslations("home.setup.brand");
  const [settled, setSettled] = useState<BrandScreen | null>(null);
  const [hover, setHover] = useState<BrandScreen | null>(null);
  const { active } = studio;

  useEffect(() => {
    setSettled(null);
    if (!focus) return;
    const timer = setTimeout(() => setSettled(focus), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [focus]);

  // Escape steps back to every screen once nothing on the focused one is open.
  useEffect(() => {
    if (!focus || active) return;
    const back = (event: KeyboardEvent) => {
      if (event.key === "Escape") onFocus(null);
    };
    document.addEventListener("keydown", back);
    return () => document.removeEventListener("keydown", back);
  }, [focus, active, onFocus]);

  return (
    // The scene is laid out left to right in every language; each screen keeps its own direction.
    <div dir="ltr" className="relative aspect-[16/10] w-full overflow-hidden rounded-inset">
      {SCENE.map((place) => {
        const picked = focus === place.screen;
        const hidden = focus !== null && !picked;
        const style: CSSProperties = {
          left: 0,
          zIndex: picked ? 10 : place.z,
          transform: picked ? "translate(0, 0) scale(1)" : `translate(${place.x}%, ${place.y}%) scale(${hidden ? place.scale * 0.92 : place.scale})`,
          opacity: hidden ? 0 : 1,
        };
        return (
          <div
            key={place.screen}
            style={style}
            className={cn(
              "absolute top-0 w-full origin-top-left transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
              hidden && "pointer-events-none",
              !focus && "drop-shadow-xl",
            )}
          >
            {studio.draw(place.screen, { editors: settled === place.screen ? studio.editorFor(place.screen, joining) : undefined, joining: picked && joining })}
            {focus ? null : (
              <button
                type="button"
                aria-label={t("edit", { screen: studio.screenName[place.screen] })}
                onClick={() => onFocus(place.screen)}
                onMouseEnter={() => setHover(place.screen)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(place.screen)}
                onBlur={() => setHover(null)}
                className="absolute inset-0 cursor-pointer rounded-inset ring-primary outline-none transition-shadow hover:ring-[6px] focus-visible:ring-[6px]"
              />
            )}
          </div>
        );
      })}
      {SCENE.map((place) => (
        <EditChip key={place.screen} shown={!focus && hover === place.screen} style={{ left: `calc(${place.x}% + 12px)`, top: `calc(${place.y}% + 12px)`, zIndex: 20 }}>
          {t("edit", { screen: studio.screenName[place.screen] })}
        </EditChip>
      ))}
    </div>
  );
}

function EditChip({ shown, style, children }: { shown: boolean; style: CSSProperties; children: ReactNode }) {
  return (
    <span
      aria-hidden
      style={style}
      className={cn(
        "pointer-events-none absolute flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 type-label font-semibold text-primary-foreground shadow-lg transition-[opacity,transform] duration-200",
        shown ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
      )}
    >
      <Pencil className="size-3.5" />
      {children}
    </span>
  );
}

/** The open step's head: its name, then what can be done, the main action last. */
export function StageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <h2 className="font-editorial text-[1.875rem] leading-tight font-medium text-foreground">{title}</h2>
      {children ? <div className="ms-auto flex flex-wrap gap-2">{children}</div> : null}
    </div>
  );
}

export function BrandStepSkeleton() {
  return (
    <div className="grid gap-6">
      <div className="flex items-center gap-5">
        <Skeleton className="size-[88px] rounded-control" />
        <div className="grid gap-3">
          <Skeleton className="h-8 w-72" />
          <Skeleton className="h-6 w-56" />
        </div>
      </div>
      <Skeleton className="h-16 rounded-control" />
      <Skeleton className="aspect-[16/10] w-full rounded-surface" />
    </div>
  );
}
