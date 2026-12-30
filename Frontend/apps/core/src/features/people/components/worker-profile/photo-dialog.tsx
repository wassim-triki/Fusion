"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  PersonAvatar,
} from "@repo/ds";
import { usePhoto } from "@repo/api/query";
import { ImageUp } from "@repo/ds/icons";
import { CropWindow, Framed, renderCrop, type Crop } from "@repo/ds/image";
import { toast } from "@repo/ds/toast";
import { useRefusal } from "@/i18n/words";
import { tourStepDone } from "@repo/auth";
import { FIRST_WEEK_SPOTS } from "@/features/guide/first-week-tours";
import { usePhotoMutations } from "../../api/use-people";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024;
/** The saved photo is OUTPUT pixels square. */
const OUTPUT = 512;

/** Change a person's photo: choose an image, position and zoom it in a round window, save it as a 512px square. */
export function PhotoDialog({
  open,
  onOpenChange,
  employeeKey,
  displayName,
  photoUrl,
  isSelf,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeKey: string;
  displayName: string;
  photoUrl: string | null;
  isSelf: boolean;
}) {
  const t = useTranslations("profile.photo");
  const refusal = useRefusal();
  const current = usePhoto(photoUrl, "original");
  const { upload, remove } = usePhotoMutations(employeeKey);
  const input = useRef<HTMLInputElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const [error, setError] = useState<string | null>(null);
  const busy = upload.isLoading || remove.isLoading;

  // The chosen file's object URL lives as long as the image does.
  useEffect(() => () => {
    if (image) URL.revokeObjectURL(image.src);
  }, [image]);

  useEffect(() => {
    if (open) return;
    setImage(null);
    setError(null);
  }, [open]);

  const choose = (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!TYPES.includes(file.type)) return setError(t("wrongType"));
    if (file.size > MAX_BYTES) return setError(t("tooLarge"));
    const next = new Image();
    next.onload = () => {
      setImage(next);
      setCrop({ zoom: 1, x: 0, y: 0 });
    };
    next.onerror = () => {
      URL.revokeObjectURL(next.src);
      setError(t("unreadable"));
    };
    next.src = URL.createObjectURL(file);
  };

  const save = async () => {
    if (!image) return;
    setError(null);
    try {
      await upload.mutateAsync(await renderCrop(image, crop, OUTPUT, "image/webp"));
      toast.success(t("saved"));
      tourStepDone(FIRST_WEEK_SPOTS.photo);
      onOpenChange(false);
    } catch (caught) {
      setError(refusal(caught, t("failed")));
    }
  };

  const removePhoto = async () => {
    setError(null);
    try {
      await remove.mutateAsync();
      toast.success(t("removed"));
      onOpenChange(false);
    } catch (caught) {
      setError(refusal(caught, t("failed")));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="sm:max-w-md" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{isSelf ? t("titleSelf") : t("title", { name: displayName })}</DialogTitle>
        </DialogHeader>

        <input
          ref={input}
          type="file"
          accept={TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        {image ? (
          <div className="grid justify-items-center gap-4 py-2">
            <CropWindow image={image} crop={crop} onCrop={setCrop} shape="round" label={t("position")} zoomLabel={t("zoom")} />

            <div className="flex w-full items-center gap-3 border-t pt-4">
              {[64, 32, 24].map((size) => (
                <span key={size} aria-hidden className="relative shrink-0 overflow-hidden rounded-full bg-inlay" style={{ width: size, height: size }}>
                  <Framed image={image} crop={crop} size={size} />
                </span>
              ))}
              <div className="ms-auto text-end">
                <Button variant="link" size="sm" className="h-auto p-0" onClick={() => input.current?.click()}>
                  {t("chooseAnother")}
                </Button>
                <p className="type-meta text-muted-foreground">{t("hint")}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid justify-items-center gap-4 py-4">
            <PersonAvatar name={displayName} photo={current} size="profile" className="border-2" />
            <Button variant="outline" onClick={() => input.current?.click()}>
              <ImageUp className="size-4" aria-hidden /> {t("choose")}
            </Button>
            <p className="type-meta text-muted-foreground">{t("hint")}</p>
          </div>
        )}

        {error ? (
          <p role="alert" className="type-meta text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter className="items-center sm:justify-between">
          {photoUrl ? (
            <Button variant="ghost" className="text-destructive hover:text-destructive" pending={remove.isLoading} disabled={busy} onClick={() => void removePhoto()}>
              {t("remove")}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button pending={upload.isLoading} writes disabled={!image || busy} onClick={() => void save()}>
              {upload.isLoading ? t("saving") : t("save")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
