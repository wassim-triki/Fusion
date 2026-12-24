"use client";

import { useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "@repo/ds/toast";
import {
  AlertTriangle,
  Check,
  Lock,
} from "@repo/ds/icons";
import { cn } from "@repo/ds/lib/utils";
import { Button } from "@repo/ds/components/ui/button";
import { AsyncButton } from "@repo/ds/shell";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { Input } from "@repo/ds/components/ui/input";
import { Switch } from "@repo/ds/components/ui/switch";
import { MODULES } from "@/features/companies/model";
import { useCompanies } from "@/features/companies/queries";
import { companyHref } from "@/features/companies/routes";
import { failureCode, type TenantModule } from "@/features/tenants/api";
import {
  useProvisionableModules,
  useProvisionTenant,
} from "@/features/tenants/queries";
import {
  DEFAULT_ON,
  freeVariant,
  isTaken,
  nameFromEmail,
  slugOf,
  splitName,
  validate,
  type OpenDraft,
  type OpenErrors,
} from "./model";
import { MODULE_ICONS } from "./module-icons";
import { OpenPreview, type PreviewView } from "./preview";

/** Tunisia, where every company starts (the explorer's foot line); the company changes it later. */
const TIME_ZONE = "Africa/Tunis";

const EMPTY: OpenDraft = {
  name: "",
  modules: DEFAULT_ON,
  admin: "",
  email: "",
};

/** Which field a refusal from Identity belongs to; anything else is said at the button. */
const FIELD_OF: Record<string, keyof OpenErrors> = {
  "provisioning.name_invalid": "name",
  "provisioning.duplicate_name": "name",
  "provisioning.administrator_email_invalid": "email",
};

/**
 * Opening a company (B-562, explorer `B-556-platform-explorer.html`, "open"): decide on the left, see their first
 * day, sign-in and invitation on the right; after Open, the company's page. Logo and colour are the company's own to
 * set, its administrator's first step, so everything here is still in Fusion's look.
 */
export function OpenPage() {
  const [draft, setDraft] = useState<OpenDraft>(EMPTY);
  const router = useRouter();
  // After Open, the company's own page carries the handover (B-766).
  return <OpenForm draft={draft} setDraft={setDraft} onOpened={(tenantId) => router.push(companyHref(tenantId))} />;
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
  const [view, setView] = useState<PreviewView>("insights");
  const [touched, setTouched] = useState<Partial<Record<keyof OpenErrors, true>>>({});
  const [refused, setRefused] = useState<OpenErrors>({});
  const [adminTyped, setAdminTyped] = useState(false);
  const keyRef = useRef<{ signature: string; key: string } | null>(null);
  const companies = useCompanies();
  const catalogue = useProvisionableModules();

  const name = draft.name.trim();
  const first = splitName(draft.admin).first;
  const provision = useProvisionTenant(onOpened, (error) => {
    const field = FIELD_OF[failureCode(error) ?? ""];
    if (field) {
      setRefused({
        [field]: field === "name" ? "taken" : "emailInvalid",
      });
      return;
    }
    toast.error(t("failed", { name }));
  });

  // Opening or opened: the list already holds this very company, so its name isn't checked against it (B-858).
  const opening = provision.isLoading || Boolean(provision.data);
  const known = opening ? [] : companies.data ?? [];
  const found = validate(draft, known);
  const errors: OpenErrors = { ...refused };
  for (const field of Object.keys(touched) as (keyof OpenErrors)[])
    if (found[field]) errors[field] = found[field];
  const taken = isTaken(name, known);

  const offered = MODULES.filter((module) =>
    catalogue.data?.some((entry) => entry.module === module.module)
  );
  const mandatory = (module: TenantModule) =>
    catalogue.data?.find((entry) => entry.module === module)?.mandatory ?? false;

  function set<K extends keyof OpenDraft>(key: K, value: OpenDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setRefused((current) => {
      const field = key as keyof OpenErrors;
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function submit() {
    if (opening) return;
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
    <div className="grid content-start gap-[22px] px-10 pt-[30px] pb-14 max-sm:grid-cols-1 max-sm:px-4 max-sm:pt-5">
      <h1 className="type-page-title">{t("title")}</h1>
      <div className="grid grid-cols-[560px_minmax(0,1fr)] items-start gap-8 max-sm:grid-cols-1">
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
            <div className="flex items-baseline justify-between">
              <span className="type-control-strong">{t("modules")}</span>
              <span className="type-meta text-muted-foreground tabular-nums">
                {t("modulesOn", {
                  on: offered.filter((m) => mandatory(m.module) || draft.modules.includes(m.module)).length,
                  all: offered.length,
                })}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 max-sm:grid-cols-1">
              {offered.map((module) => {
                const fixed = mandatory(module.module);
                const on = fixed || draft.modules.includes(module.module);
                const Icon = MODULE_ICONS[module.module];
                return (
                  <label
                    key={module.module}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-control p-3.5 transition-colors",
                      on ? "bg-primary/10 ring-1 ring-primary/40" : "bg-inlay hover:bg-inlay/70",
                      fixed && "cursor-default"
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-9 shrink-0 place-items-center rounded-detail transition-colors",
                        on ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground"
                      )}
                    >
                      <Icon className="size-[18px]" />
                    </span>
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="type-label">{module.name}</span>
                      <span className="truncate type-meta text-muted-foreground">
                        {t(`moduleLine.${module.module}`)}
                      </span>
                    </span>
                    {fixed ? (
                      <Lock aria-label={t("always")} className="size-4 text-muted-foreground" />
                    ) : (
                      <Switch
                        checked={on}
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
                    )}
                  </label>
                );
              })}
            </div>
          </Group>

          <Group>
            <span className="type-control-strong">{t("admin")}</span>
            <div className="grid grid-cols-[1fr_1.4fr] gap-2.5 max-sm:grid-cols-1">
              <Input
                aria-label={t("adminName")}
                placeholder={t("adminName")}
                autoComplete="off"
                value={draft.admin}
                aria-invalid={Boolean(errors.admin)}
                onChange={(event) => {
                  setAdminTyped(event.target.value.trim() !== "");
                  set("admin", event.target.value);
                }}
              />
              <Input
                type="email"
                aria-label={t("adminEmail")}
                placeholder={t("adminEmail")}
                autoComplete="off"
                value={draft.email}
                aria-invalid={Boolean(errors.email)}
                onChange={(event) => {
                  set("email", event.target.value);
                  if (!adminTyped) set("admin", nameFromEmail(event.target.value));
                }}
                onBlur={() =>
                  draft.email.trim() && setTouched((current) => ({ ...current, email: true }))
                }
              />
            </div>
            {problem("admin")}
            {problem("email")}
          </Group>

          <div className="flex items-center gap-3 border-t border-border px-surface py-[18px] max-sm:flex-wrap">
            <AsyncButton
              type="submit"
              pending={opening} disabled={taken || !catalogue.data}
            >
              {opening
                ? t("opening", { name })
                : name && first
                  ? t("open", { name, first })
                  : t("openPlain")}
            </AsyncButton>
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
    <div className="grid gap-3 border-t border-border px-surface py-5 first:border-t-0 max-sm:grid-cols-1">
      {children}
    </div>
  );
}

/** The route's pending shape: the form's groups on the left, the preview on the right. */
export function OpenSkeleton() {
  return (
    <div className="grid content-start gap-[22px] px-10 pt-[30px] pb-14 max-sm:grid-cols-1 max-sm:px-4 max-sm:pt-5">
      <Skeleton className="h-10 w-64" />
      <div className="grid grid-cols-[560px_minmax(0,1fr)] items-start gap-8 max-sm:grid-cols-1">
        <div className="grid rounded-surface bg-card">
          <Group>
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-[52px] rounded-control" />
          </Group>
          <Group>
            <Skeleton className="h-4 w-24" />
            <div className="grid grid-cols-2 gap-2.5 max-sm:grid-cols-1">
              {[0, 1, 2, 3, 4, 5].map((tile) => (
                <Skeleton key={tile} className="h-[60px] rounded-control" />
              ))}
            </div>
          </Group>
          <Group>
            <Skeleton className="h-4 w-36" />
            <div className="grid grid-cols-[1fr_1.4fr] gap-2.5 max-sm:grid-cols-1">
              <Skeleton className="h-10 rounded-control" />
              <Skeleton className="h-10 rounded-control" />
            </div>
          </Group>
          <div className="flex items-center gap-3 border-t border-border px-surface py-[18px] max-sm:flex-wrap">
            <Skeleton className="h-10 w-48 rounded-control" />
          </div>
        </div>
        {/* The preview: its three views, then the picture. */}
        <div className="grid gap-3.5">
          <Skeleton className="h-8 w-full rounded-control" />
          <Skeleton className="aspect-[16/10] w-full rounded-surface" />
        </div>
      </div>
    </div>
  );
}
