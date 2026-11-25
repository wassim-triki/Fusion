"use client";

import { useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertTriangle, Check, Upload } from "@repo/ds/icons";
import { Button } from "@repo/ds/components/ui/button";
import { Input } from "@repo/ds/components/ui/input";
import { Switch } from "@repo/ds/components/ui/switch";
import { cn } from "@repo/ds/lib/utils";
import { MODULES } from "@/features/companies/model";
import { useCompanies } from "@/features/companies/queries";
import { failureCode, type TenantModule } from "@/features/tenants/api";
import {
  useProvisionableModules,
  useProvisionTenant,
} from "@/features/tenants/queries";
import { Handover } from "./handover";
import {
  DEFAULT_ON,
  freeVariant,
  isTaken,
  LOGO_MAX_BYTES,
  NO_COLOUR,
  slugOf,
  splitName,
  SWATCHES,
  validate,
  type OpenDraft,
  type OpenErrors,
} from "./model";
import { BrandMark, OpenPreview, type PreviewView } from "./preview";

/** Tunisia, where every company starts (the explorer's foot line); the company changes it later. */
const TIME_ZONE = "Africa/Tunis";

const EMPTY: OpenDraft = {
  name: "",
  colour: NO_COLOUR,
  logo: null,
  modules: DEFAULT_ON,
  admin: "",
  email: "",
};

/** Which field a refusal from Identity belongs to; anything else is said at the button. */
const FIELD_OF: Record<string, keyof OpenErrors> = {
  "provisioning.name_invalid": "name",
  "provisioning.duplicate_name": "name",
  "provisioning.administrator_email_invalid": "email",
  "provisioning.logo_invalid": "logo",
};

/**
 * Opening a company (B-562, explorer `B-556-platform-explorer.html`, "open"): decide on the left, see their first
 * day, sign-in and invitation on the right; after Open the same page becomes the live handover.
 */
export function OpenPage() {
  const [draft, setDraft] = useState<OpenDraft>(EMPTY);
  const [opened, setOpened] = useState<string | null>(null);

  if (opened)
    return (
      <Handover
        tenantId={opened}
        draft={draft}
        onAnother={() => {
          setDraft(EMPTY);
          setOpened(null);
        }}
      />
    );
  return <OpenForm draft={draft} setDraft={setDraft} onOpened={setOpened} />;
}

function OpenForm({
  draft,
  setDraft,
  onOpened,
}: {
  draft: OpenDraft;
  setDraft: (update: (draft: OpenDraft) => OpenDraft) => void;
  onOpened: (tenantId: string) => void;
}) {
  const t = useTranslations("provisioning");
  const [view, setView] = useState<PreviewView>("day");
  const [touched, setTouched] = useState<Partial<Record<keyof OpenErrors, true>>>({});
  const [refused, setRefused] = useState<OpenErrors>({});
  const keyRef = useRef<{ signature: string; key: string } | null>(null);
  const companies = useCompanies();
  const catalogue = useProvisionableModules();
  const known = companies.data ?? [];

  const name = draft.name.trim();
  const first = splitName(draft.admin).first;
  const found = validate(draft, known);
  const errors: OpenErrors = { ...refused };
  for (const field of Object.keys(touched) as (keyof OpenErrors)[])
    if (found[field]) errors[field] = found[field];
  const taken = isTaken(name, known);

  const provision = useProvisionTenant(onOpened, (error) => {
    const field = FIELD_OF[failureCode(error) ?? ""];
    if (field) {
      setRefused({
        [field]: field === "name" ? "taken" : field === "logo" ? "logoInvalid" : "emailInvalid",
      });
      return;
    }
    toast.error(t("failed", { name }), { description: t("failedDescription") });
  });

  const offered = MODULES.filter((module) =>
    catalogue.data?.some((entry) => entry.module === module.module)
  );
  const mandatory = (module: TenantModule) =>
    catalogue.data?.find((entry) => entry.module === module)?.mandatory ?? false;

  function set<K extends keyof OpenDraft>(key: K, value: OpenDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setRefused((current) => {
      const field = key === "colour" ? null : (key as keyof OpenErrors);
      if (!field || !current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function chooseLogo(file: File | undefined) {
    if (!file) return;
    if (file.type !== "image/png" || file.size > LOGO_MAX_BYTES) {
      setRefused((current) => ({ ...current, logo: "logoInvalid" }));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set("logo", String(reader.result));
    reader.readAsDataURL(file);
  }

  function submit() {
    if (provision.isLoading) return;
    const problems = validate(draft, known);
    setTouched({ name: true, admin: true, email: true });
    if (Object.keys(problems).length > 0 || !catalogue.data) return;
    const { first: firstName, last } = splitName(draft.admin);
    const input = {
      name,
      timeZone: TIME_ZONE,
      modules: draft.modules.filter((module) => !mandatory(module)),
      administratorEmail: draft.email.trim(),
      administratorFirstName: firstName,
      administratorLastName: last || undefined,
      brandColor: draft.colour === NO_COLOUR ? undefined : draft.colour,
      logoPng: draft.logo ?? undefined,
    };
    // One key per distinct request: an honest retry reuses it, an edited one gets a new one.
    const signature = JSON.stringify(input);
    if (keyRef.current?.signature !== signature)
      keyRef.current = { signature, key: crypto.randomUUID() };
    provision.mutate({ ...input, idempotencyKey: keyRef.current.key });
  }

  const problem = (field: keyof OpenErrors) =>
    errors[field] ? (
      <p role="alert" className="type-meta text-destructive">
        {t(`problems.${errors[field]}`)}
      </p>
    ) : null;

  return (
    <div className="grid content-start gap-[22px] px-10 pt-[30px] pb-14">
      <h1 className="type-page-title">{t("title")}</h1>
      <div className="grid grid-cols-[560px_minmax(0,1fr)] items-start gap-8">
        <form
          noValidate
          className="grid rounded-surface bg-card"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Group>
            <label htmlFor="open-name" className="type-control-strong">
              {t("name")}
            </label>
            <Input
              id="open-name"
              autoComplete="off"
              value={draft.name}
              aria-invalid={Boolean(errors.name)}
              onChange={(event) => set("name", event.target.value)}
              onBlur={() => name && setTouched((current) => ({ ...current, name: true }))}
              className="h-[52px] px-3.5 text-xl font-medium"
            />
            {name ? (
              <div className="flex flex-wrap items-center gap-2 type-meta text-muted-foreground">
                <span className="type-code text-foreground">{slugOf(name)}</span>
                {taken ? (
                  <>
                    <span className="inline-flex items-center gap-1.5 font-semibold text-destructive">
                      <AlertTriangle className="size-[13px]" />
                      {t("address.taken")}
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => set("name", freeVariant(name, known))}
                    >
                      {t("address.use", { name: freeVariant(name, known) })}
                    </Button>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-success">
                    <Check className="size-[13px]" />
                    {t("address.free")}
                  </span>
                )}
              </div>
            ) : null}
            {/* A name the list already knows is said on the address line; a refusal Identity found is said here. */}
            {errors.name && !(errors.name === "taken" && taken) ? problem("name") : null}
          </Group>

          <Group>
            <span className="type-control-strong">{t("brand")}</span>
            <div className="flex items-center gap-3.5">
              <BrandMark
                name={name || "?"}
                colour={draft.colour}
                logo={draft.logo}
                size={56}
                className="rounded-control"
              />
              <Button type="button" size="sm" variant="outline" asChild>
                <label className="cursor-pointer">
                  <Upload data-icon="inline-start" />
                  {draft.logo ? t("changeLogo") : t("addLogo")}
                  <input
                    type="file"
                    accept="image/png"
                    hidden
                    onChange={(event) => {
                      chooseLogo(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />
                </label>
              </Button>
              {draft.logo ? (
                <Button type="button" size="sm" variant="ghost" onClick={() => set("logo", null)}>
                  {t("removeLogo")}
                </Button>
              ) : null}
              <div className="ms-auto flex flex-wrap items-center gap-2">
                {SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={t("colour", { value: swatch })}
                    aria-pressed={draft.colour === swatch}
                    onClick={() => set("colour", swatch)}
                    className={cn(
                      "size-[26px] cursor-pointer rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]",
                      draft.colour === swatch &&
                        "shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--foreground)]"
                    )}
                    style={{ background: swatch }}
                  />
                ))}
              </div>
            </div>
            {problem("logo")}
          </Group>

          <Group>
            <span className="type-control-strong">{t("modules")}</span>
            <div className="grid">
              {offered.map((module) => {
                const fixed = mandatory(module.module);
                const on = fixed || draft.modules.includes(module.module);
                return (
                  <label
                    key={module.module}
                    className="flex items-center gap-3 border-t border-border py-2.5 first:border-t-0"
                  >
                    <span className="flex-1">{module.name}</span>
                    {fixed ? (
                      <span className="type-meta text-muted-foreground">{t("always")}</span>
                    ) : null}
                    <Switch
                      checked={on}
                      disabled={fixed}
                      aria-label={module.name}
                      onCheckedChange={(checked) =>
                        set(
                          "modules",
                          checked
                            ? [...draft.modules, module.module]
                            : draft.modules.filter((entry) => entry !== module.module)
                        )
                      }
                    />
                  </label>
                );
              })}
            </div>
          </Group>

          <Group>
            <span className="type-control-strong">{t("admin")}</span>
            <div className="grid grid-cols-[1fr_1.4fr] gap-2.5">
              <Input
                aria-label={t("adminName")}
                placeholder={t("adminName")}
                autoComplete="off"
                value={draft.admin}
                aria-invalid={Boolean(errors.admin)}
                onChange={(event) => set("admin", event.target.value)}
              />
              <Input
                type="email"
                aria-label={t("adminEmail")}
                placeholder={t("adminEmail")}
                autoComplete="off"
                value={draft.email}
                aria-invalid={Boolean(errors.email)}
                onChange={(event) => set("email", event.target.value)}
                onBlur={() =>
                  draft.email.trim() && setTouched((current) => ({ ...current, email: true }))
                }
              />
            </div>
            {problem("admin")}
            {problem("email")}
          </Group>

          <div className="flex items-center gap-3 border-t border-border px-6 py-[18px]">
            <Button
              type="submit"
              disabled={taken || provision.isLoading || !catalogue.data}
            >
              {provision.isLoading
                ? t("opening", { name })
                : name && first
                  ? t("open", { name, first })
                  : t("openPlain")}
            </Button>
            <span className="type-meta text-muted-foreground">{t("startsFrom")}</span>
          </div>
        </form>
        <OpenPreview draft={draft} view={view} onView={setView} />
      </div>
    </div>
  );
}

function Group({ children }: { children: ReactNode }) {
  return (
    <div className="grid gap-3 border-t border-border px-6 py-5 first:border-t-0">
      {children}
    </div>
  );
}
