"use client";

import type { CSSProperties, ReactNode } from "react";
import { ImageUp, Upload } from "@repo/ds/icons";
import type { CompanyCoverKind, CompanyCoverLayout, CompanyCoverPattern, CompanyEmailHeader, CompanySidebarStyle } from "@repo/api";
import { Button, cn } from "@repo/ds";
import { OptionCards, Segmented } from "@repo/ds/choice";

/**
 * The small menus that open beside a part of Brand's preview (B-591): each choice drawn, the company colour in it
 * (the menu sits inside the preview's colour scope).
 */
function PartMenu({ title, done, onDone, children }: { title: string; done: string; onDone: () => void; children: ReactNode }) {
  return (
    <div role="dialog" aria-label={title} className="grid w-[320px] gap-3 rounded-surface bg-popover p-3.5 text-popover-foreground shadow-lg ring-1 ring-border">
      <div className="flex items-center justify-between gap-3">
        <p className="type-control-strong">{title}</p>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {done}
        </Button>
      </div>
      {children}
    </div>
  );
}

function Swatches<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; picture: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <OptionCards
      label={label}
      value={value}
      onChange={onChange}
      indicator={false}
      className="grid-cols-3 sm:grid-cols-3"
      options={options.map((option) => ({
        value: option.value,
        label: option.label,
        preview: (
          <span aria-hidden className="relative block h-10 overflow-hidden rounded-detail">
            {option.picture}
          </span>
        ),
      }))}
    />
  );
}

interface Words {
  title: string;
  done: string;
  onDone: () => void;
}

const LINES = (
  <>
    <i className="absolute start-1.5 top-2 h-1 w-3/5 rounded-full bg-current opacity-70" />
    <i className="absolute start-1.5 top-4 h-1 w-2/5 rounded-full bg-current opacity-40" />
  </>
);

export function SidebarMenu({
  value,
  onChange,
  labels,
  ...menu
}: Words & { value: CompanySidebarStyle; onChange: (value: CompanySidebarStyle) => void; labels: Record<CompanySidebarStyle, string> }) {
  const strip = (className: string, style?: CSSProperties) => (
    <span className="absolute inset-0 bg-card">
      <span className={cn("absolute inset-y-0 start-0 w-[34%]", className)} style={style}>
        {LINES}
      </span>
    </span>
  );
  return (
    <PartMenu {...menu}>
      <Swatches
        label={menu.title}
        value={value}
        onChange={onChange}
        options={[
          { value: "graphite", label: labels.graphite, picture: strip("bg-[#24252d] text-white") },
          { value: "tinted", label: labels.tinted, picture: strip("text-white", { background: "color-mix(in oklab, var(--primary) 30%, #24252d)" }) },
          { value: "filled", label: labels.filled, picture: strip("bg-primary text-primary-foreground") },
        ]}
      />
    </PartMenu>
  );
}

/** A cover as the menu shows it: one value for Fusion's, the colour, each pattern and the photo. */
export type CoverChoice = "none" | "band" | CompanyCoverPattern | "photo";

export function coverChoice(cover: CompanyCoverKind, pattern: CompanyCoverPattern): CoverChoice {
  return cover === "pattern" ? pattern : cover;
}

const PATTERN_STYLE: Record<CompanyCoverPattern, CSSProperties> = {
  dots: { backgroundImage: "radial-gradient(circle, rgb(255 255 255 / 0.4) 1.5px, transparent 2px)", backgroundSize: "9px 9px" },
  lines: { backgroundImage: "repeating-linear-gradient(135deg, rgb(255 255 255 / 0.22) 0 3px, transparent 3px 9px)" },
  waves: {
    backgroundImage:
      "radial-gradient(ellipse at 50% 130%, rgb(0 0 0 / 0.22) 0 40%, transparent 41%), radial-gradient(ellipse at 15% 120%, rgb(255 255 255 / 0.25) 0 45%, transparent 46%)",
  },
};

export function CoverMenu({
  value,
  onChange,
  layout,
  onLayout,
  photo,
  photoState,
  onUpload,
  labels,
  ...menu
}: Words & {
  value: CoverChoice;
  onChange: (value: CoverChoice) => void;
  layout: CompanyCoverLayout;
  onLayout: (value: CompanyCoverLayout) => void;
  photo: string | null;
  /** What the photo row says: its hint, that one is needed, or that the file wasn't a photo. */
  photoState: { text: string; wrong: boolean };
  onUpload: () => void;
  labels: Record<CoverChoice | "form" | "beside" | "behind" | "upload" | "replace", string>;
}) {
  const fill = (style?: CSSProperties, children?: ReactNode) => (
    <span className="absolute inset-0 bg-primary" style={style}>
      {children}
    </span>
  );
  return (
    <PartMenu {...menu}>
      <Swatches
        label={menu.title}
        value={value}
        onChange={onChange}
        options={[
          {
            value: "none",
            label: labels.none,
            // Fusion's own cover: a dot field that fades out from the middle, as the sign-in draws it.
            picture: fill(undefined, (
              <i
                className="absolute inset-0"
                style={{
                  backgroundImage: "radial-gradient(circle, rgb(255 255 255 / 0.55) 1px, transparent 1.4px)",
                  backgroundSize: "6px 6px",
                  maskImage: "radial-gradient(closest-side, black 20%, transparent)",
                }}
              />
            )),
          },
          { value: "band", label: labels.band, picture: fill() },
          { value: "dots", label: labels.dots, picture: fill(PATTERN_STYLE.dots) },
          { value: "lines", label: labels.lines, picture: fill(PATTERN_STYLE.lines) },
          { value: "waves", label: labels.waves, picture: fill(PATTERN_STYLE.waves) },
          {
            value: "photo",
            label: labels.photo,
            picture: photo ? (
              <img src={photo} alt="" className="absolute inset-0 size-full object-cover" />
            ) : (
              <span className="absolute inset-0 grid place-items-center bg-linear-160 from-[#c9b79c] to-[#4b5563] text-white">
                <ImageUp className="size-4" />
              </span>
            ),
          },
        ]}
      />
      {value === "photo" ? (
        <div className="flex items-center gap-3">
          {photo ? (
            // The photo itself replaces it, like the logo: a click picks a new file, hover shows how.
            <button
              type="button"
              aria-label={labels.replace}
              onClick={onUpload}
              className="group/photo relative h-12 w-20 shrink-0 overflow-hidden rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <img src={photo} alt="" className="size-full object-cover" />
              <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition-opacity group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100">
                <Upload className="size-4" />
              </span>
            </button>
          ) : (
            <Button type="button" variant="outline" size="sm" onClick={onUpload}>
              <Upload />
              {labels.upload}
            </Button>
          )}
          <p className={cn("type-meta", photoState.wrong ? "text-destructive" : "text-muted-foreground")}>{photoState.text}</p>
        </div>
      ) : null}
      <div className="flex items-center justify-between gap-3">
        <span className="type-meta text-muted-foreground">{labels.form}</span>
        <Segmented
          variant="field"
          label={labels.form}
          size="sm"
          value={layout}
          onChange={onLayout}
          options={[
            { value: "beside", label: labels.beside },
            { value: "behind", label: labels.behind },
          ]}
        />
      </div>
    </PartMenu>
  );
}

export function HeaderMenu({
  value,
  onChange,
  labels,
  ...menu
}: Words & { value: CompanyEmailHeader; onChange: (value: CompanyEmailHeader) => void; labels: Record<CompanyEmailHeader, string> }) {
  const card = (top: ReactNode) => (
    <span className="absolute inset-0 bg-white">
      {top}
      <i className="absolute inset-x-2 bottom-4 h-1 rounded-full bg-[#d5d5df]" />
      <i className="absolute start-2 bottom-2 h-1 w-3/5 rounded-full bg-[#e4e4ec]" />
    </span>
  );
  return (
    <PartMenu {...menu}>
      <Swatches
        label={menu.title}
        value={value}
        onChange={onChange}
        options={[
          { value: "left", label: labels.left, picture: card(<i className="absolute start-2 top-2 h-2.5 w-6 rounded-full bg-primary" />) },
          { value: "center", label: labels.center, picture: card(<i className="absolute inset-x-0 top-2 mx-auto h-2.5 w-6 rounded-full bg-primary" />) },
          { value: "band", label: labels.band, picture: card(<i className="absolute inset-x-0 top-0 h-4 bg-primary" />) },
        ]}
      />
    </PartMenu>
  );
}
