"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { FusionSettingsSection, ValueUsageDto } from "@repo/api";
import { Button, Input, cn } from "@repo/ds";
import { AsyncButton, Said, SettingsPage, useSettingsSectionName } from "@repo/ds/shell";
import { dateFormatter } from "@repo/ds/lib/dates";
import { Pencil, Plus, X } from "@repo/ds/icons";
import { PageFailure } from "@repo/auth";
import { PersonInitials } from "@repo/performance-ui";
import { useCompanyValueCommands, useValuesUsage } from "@/features/performance/api/use-conversations";
import { dayMonth, firstName } from "@/features/performance/components/year/year-words";
import { useRefreshSettingsSections } from "../api";
import { useSaveFailure } from "../say";

const MAX_VALUES = 12;

/**
 * Settings › Values (D-36, B-430): the company's short list praise names, each as a card with how often praise named
 * it this year, month by month, and the latest praise that did. A company starts with four starter values; each change
 * saves at once. Removing a value takes it off the list, and praise already given keeps its name.
 */
export function ValuesSettings({ section }: { section: FusionSettingsSection }) {
  const t = useTranslations("settings.values");
  const locale = useLocale();
  const title = useSettingsSectionName()(section);
  const editable = section.access === "manage";
  const usage = useValuesUsage();
  const commands = useCompanyValueCommands();
  const refresh = useRefreshSettingsSections();
  const failure = useSaveFailure();
  const [adding, setAdding] = useState("");
  const error = failure(commands.add.error ?? commands.rename.error ?? commands.remove.error, t("notSaved"));

  if (usage.error && !usage.data) {
    return (
      <SettingsPage title={title}>
        <PageFailure error={usage.error} onRetry={() => void usage.refetch()} headingLevel={2} />
      </SettingsPage>
    );
  }
  const data = usage.data;
  const list = data?.values ?? [];
  const full = list.length >= MAX_VALUES;
  const monthName = dateFormatter({ month: "short" }, locale);
  const months = (data?.months ?? []).map((first) => monthName.format(new Date(Number(first.slice(0, 4)), Number(first.slice(5, 7)) - 1, 1)));
  const peak = Math.max(1, ...list.flatMap((value) => value.months));
  const add = async () => {
    const name = adding.trim();
    if (!name) return;
    await commands.add.mutateAsync(name).then(() => { setAdding(""); refresh(); }).catch(() => undefined);
  };

  return (
    <SettingsPage title={title} lastChange={section.lastChange} setUpAt={section.setUpAt} viewOnly={!editable} loading={!data} wide
      aside={data ? <span className="type-body text-muted-foreground">{t("since", { count: data.total, day: dayMonth(data.from, locale) })}</span> : undefined}>
      <section className="grid gap-5">
        {list.length === 0 ? <p className="type-body-secondary text-muted-foreground">{t("none")}</p> : null}
        <ul className="grid grid-cols-2 gap-4">
          {list.map((value) => (
            <ValueCard key={value.id} value={value} months={months} peak={peak} editable={editable} onChanged={refresh} />
          ))}
        </ul>
        {editable ? (
          full ? (
            <p className="type-meta text-muted-foreground">{t("full")}</p>
          ) : (
            <form className="flex flex-wrap items-center gap-2.5" onSubmit={(event) => { event.preventDefault(); void add(); }}>
              <Input aria-label={t("add")} placeholder={t("placeholder")} maxLength={60} value={adding} onChange={(event) => setAdding(event.target.value)} className="max-w-xs" />
              <AsyncButton type="submit" variant="outline" pending={commands.add.isLoading} disabled={!adding.trim()}>
                <Plus className="size-4" data-icon="inline-start" /> {t("add")}
              </AsyncButton>
              <span className="type-meta text-muted-foreground">{t("hint")}</span>
            </form>
          )
        ) : null}
        {error ? <p className="type-body text-destructive" role="alert">{error}</p> : null}
      </section>
    </SettingsPage>
  );
}

function ValueCard({ value, months, peak, editable, onChanged }: {
  value: ValueUsageDto;
  months: string[];
  peak: number;
  editable: boolean;
  onChanged: () => void;
}) {
  const t = useTranslations("settings.values");
  const locale = useLocale();
  const commands = useCompanyValueCommands();
  const [name, setName] = useState<string | null>(null);
  const named = value.count > 0;
  const latest = value.latest;
  return (
    <li className={cn("grid content-start gap-3.5 rounded-surface px-[22px] py-5", named ? "bg-card" : "border-[1.5px] border-dashed border-muted-foreground/40")}>
      {name !== null ? (
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            void commands.rename.mutateAsync({ id: value.id, name: name.trim() }).then(() => { setName(null); onChanged(); }).catch(() => undefined);
          }}
        >
          <Input autoFocus aria-label={t("rename", { name: value.name })} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
          <AsyncButton type="submit" size="sm" pending={commands.rename.isLoading} disabled={!name.trim()}>{t("save")}</AsyncButton>
          <Button type="button" size="sm" variant="ghost" onClick={() => setName(null)}>{t("cancel")}</Button>
        </form>
      ) : (
        <div className="flex items-center gap-1">
          <h2 className="min-w-0 flex-1 truncate type-section-title text-foreground">{value.name}</h2>
          {editable ? (
            <>
              <Button size="icon-sm" variant="ghost" aria-label={t("rename", { name: value.name })} onClick={() => setName(value.name)}>
                <Pencil className="size-4" />
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label={t("remove", { name: value.name })} disabled={commands.remove.isLoading}
                onClick={() => void commands.remove.mutateAsync(value.id).then(onChanged).catch(() => undefined)}>
                <X className="size-4" />
              </Button>
            </>
          ) : null}
        </div>
      )}
      {named ? (
        <>
          <div className="flex items-end gap-[18px]">
            <div className="grid gap-1">
              <span className="type-metric-md text-foreground">{value.count}</span>
              <span className="type-meta text-muted-foreground">{t("named", { count: value.count })}</span>
            </div>
            <div className="grid min-w-0 flex-1 gap-1" aria-hidden>
              <div className="flex h-[38px] items-end gap-1">
                {value.months.map((count, i) => (
                  <i key={i} className="block min-h-0.5 flex-1 rounded-detail bg-primary/70" style={{ height: `${Math.max(6, (count / peak) * 100)}%` }} />
                ))}
              </div>
              <div className="flex justify-between type-meta text-muted-foreground">
                {months.map((month, i) => <span key={i}>{month}</span>)}
              </div>
            </div>
          </div>
          {latest ? (
            <div className="grid gap-2 rounded-inset bg-inlay px-3.5 py-3">
              <Said>{latest.message}</Said>
              <span className="flex items-center gap-2 type-meta text-muted-foreground">
                <PersonInitials name={latest.authorName} id={latest.authorEmployeeId} size="xs" />
                {t("to", {
                  author: latest.authorName,
                  names: latest.recipientNames.map((n) => firstName(n)).join(", "),
                  day: dayMonth(latest.givenAt, locale),
                })}
              </span>
            </div>
          ) : null}
        </>
      ) : (
        <span className="type-body text-muted-foreground">{t("notNamed")}</span>
      )}
    </li>
  );
}
