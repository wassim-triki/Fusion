"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../components/ui/dialog";
import { Skeleton } from "../components/ui/skeleton";
import { ImageUp } from "../icons";
import {
  CropWindow,
  Framed,
  clampCrop,
  minZoom,
  renderCrop,
  type Crop,
} from "./crop";
import { prepareLogo } from "./prepare-logo";

export const LOGO_TYPES =
  "image/png,image/jpeg,image/webp,image/svg+xml,image/gif";
const MAX_FILE = 10 * 1024 * 1024;

export type LogoSource = { file: File } | { src: string };

function load(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("unreadable"));
    image.src = src;
  });
}

/**
 * Places the logo with the profile photo editor (B-342): a rounded square over a checkerboard, drag to position, zoom
 * in or out, and where it shows beside it. Any image the browser reads is first made the square PNG Fusion stores.
 */
export function LogoDialog({
  source,
  onClose,
  onUse,
}: {
  source: LogoSource | null;
  onClose: () => void;
  onUse: (logo: { dataUrl: string; colors: string[] }) => void;
}) {
  const t = useTranslations("ds.logo");
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState<LogoSource | null>(source);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => setCurrent(source), [source]);

  useEffect(() => {
    if (!current) return;
    let live = true;
    setImage(null);
    setError(null);
    void (async () => {
      try {
        if ("file" in current && current.file.size > MAX_FILE)
          throw new Error("too-big");
        const src =
          "file" in current
            ? (await prepareLogo(current.file)).dataUrl
            : current.src;
        const next = await load(src);
        if (!live) return;
        setImage(next);
        setCrop(
          clampCrop(
            next,
            { zoom: Math.max(minZoom(next, true), 0.86), x: 0, y: 0 },
            true
          )
        );
      } catch (caught) {
        if (!live) return;
        const reason = caught instanceof Error ? caught.message : "";
        setError(
          reason === "too-big"
            ? t("logoTooBig")
            : reason === "too-large"
              ? t("logoTooLarge")
              : t("logoUnreadable")
        );
      }
    })();
    return () => {
      live = false;
    };
  }, [current, t]);

  const use = async () => {
    if (!image) return;
    setBusy(true);
    setError(null);
    try {
      onUse(await prepareLogo(await renderCrop(image, crop, 512, "image/png")));
      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error && caught.message === "too-large"
          ? t("logoTooLarge")
          : t("logoUnreadable")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={source !== null}
      onOpenChange={(open) => !open && !busy && onClose()}
    >
      <DialogContent className="sm:max-w-[640px]" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("placeLogo")}</DialogTitle>
        </DialogHeader>
        <input
          ref={input}
          type="file"
          accept={LOGO_TYPES}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) setCurrent({ file });
            event.target.value = "";
          }}
        />
        <div className="grid gap-6 sm:grid-cols-[280px_minmax(0,1fr)]">
          {image ? (
            <CropWindow
              image={image}
              crop={crop}
              onCrop={setCrop}
              shape="square"
              label={t("logoPosition")}
              zoomLabel={t("zoom")}
            />
          ) : (
            <Skeleton className="size-[280px] rounded-surface" />
          )}
          <div className="grid content-start gap-4">
            <p className="type-meta text-muted-foreground">{t("whereShows")}</p>
            {[
              { size: 36, radius: "rounded-detail", label: t("inSidebar") },
              { size: 64, radius: "rounded-control", label: t("inSignIn") },
            ].map(({ size, radius, label }) => (
              <div key={label} className="flex items-center gap-3">
                <span
                  aria-hidden
                  className={`relative shrink-0 overflow-hidden bg-card ${radius}`}
                  style={{ width: size, height: size }}
                >
                  {image ? (
                    <Framed image={image} crop={crop} size={size} />
                  ) : null}
                </span>
                <span className="type-body">{label}</span>
              </div>
            ))}
            <p className="type-meta text-muted-foreground">{t("logoHint")}</p>
          </div>
        </div>
        {error ? (
          <p role="alert" className="type-meta text-destructive">
            {error}
          </p>
        ) : null}
        <DialogFooter className="items-center sm:justify-between">
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <ImageUp />
            {t("chooseAnother")}
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" disabled={busy} onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button pending={busy} disabled={!image} onClick={() => void use()}>
              {t("useLogo")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
