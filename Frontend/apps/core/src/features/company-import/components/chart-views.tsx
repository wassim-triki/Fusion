"use client";

import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Input } from "@repo/ds";
import { cn } from "@repo/ds/lib/utils";
import type { ChartJobDto, CheckDto, CompanyImportDto } from "@repo/api";
import { Check, ChevronRight } from "@repo/ds/icons";
import type { useImportChange } from "../api/use-company-import";
import { useCheckWords } from "./check-words";
import { Faces, Spark } from "./import-parts";

/** Seniority words a title starts or ends with, by rank; the title without it is the track (B-756). */
const LEVELS: [number, string[]][] = [
  [0, ["intern", "trainee", "stagiaire", "apprentice"]],
  [1, ["junior", "jr", "jr.", "graduate", "assistant", "associate"]],
  [3, ["senior", "sr", "sr.", "confirmé", "confirmée"]],
  [4, ["lead", "principal", "staff"]],
  [5, ["chief", "head"]],
];
const rankOf = (word: string) => LEVELS.find(([, words]) => words.includes(word.toLowerCase()))?.[0];

/** "Senior Site Engineer" → the Site Engineer track, rung Senior. A title with no seniority word is the track itself. */
function rung(title: string): { track: string; rank: number; word: string | null } {
  const words = title.trim().split(/\s+/);
  if (words.length > 1) {
    const first = rankOf(words[0]!);
    if (first !== undefined) return { track: words.slice(1).join(" "), rank: first, word: words[0]! };
    const last = rankOf(words.at(-1)!);
    if (last !== undefined) return { track: words.slice(0, -1).join(" "), rank: last, word: words.at(-1)! };
  }
  return { track: title, rank: 2, word: null };
}

/** The biggest tracks of a family show first; the rest wait behind one button. */
const FIRST = 12;

type Track = { key: string; jobs: (ChartJobDto & { word: string | null })[]; count: number; holders: string[] };

/**
 * What Fusion made of the job titles: the families it sorted them into, down the side, and the chosen family's jobs
 * as seniority tracks (Junior, the job, Senior), with who holds them. A job track moves to another family from its row;
 * a title that looks like another one is asked right where it sits (B-245, B-756).
 */
export function JobsGrid({ data, change, focus }: { data: CompanyImportDto; change: ReturnType<typeof useImportChange>; focus?: string | null }) {
  const t = useTranslations("companyImport.jobsView");
  const tc = useTranslations("companyImport.chart");
  const words = useCheckWords(data);
  const [naming, setNaming] = useState<string | null>(null);
  const [name, setName] = useState("");

  const families = useMemo(() => {
    const holders = (job: ChartJobDto) => data.chart.people.filter((person) => job.titles.includes(person.title)).map((person) => person.name);
    const map = new Map<string, ChartJobDto[]>();
    for (const job of data.chart.jobs) map.set(job.family ?? "", [...(map.get(job.family ?? "") ?? []), job]);
    return [...map.entries()].map(([family, jobs]) => {
      const tracks = new Map<string, Track>();
      for (const job of jobs) {
        const { track, word } = rung(job.title);
        const key = track.toLowerCase();
        const item = tracks.get(key) ?? { key, jobs: [], count: 0, holders: [] };
        item.jobs.push({ ...job, word });
        item.count += job.count;
        item.holders.push(...holders(job));
        tracks.set(key, item);
      }
      const sorted = [...tracks.values()]
        .map((track) => ({ ...track, jobs: track.jobs.sort((a, b) => rung(a.title).rank - rung(b.title).rank) }))
        .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
      return { family, tracks: sorted, jobs: jobs.length, people: jobs.reduce((sum, job) => sum + job.count, 0) };
    }).sort((a, b) => (a.family === "" ? 1 : b.family === "" ? -1 : b.people - a.people));
  }, [data.chart.jobs, data.chart.people]);

  /** Sent here by a question: open on the family it's in, everything shown, and bring it into view. */
  const home = focus ? families.find((item) => item.tracks.some((track) => track.jobs.some((job) => job.checks.includes(focus))))?.family ?? null : null;
  const [picked, setPicked] = useState<string | null>(home);
  const [open, setOpen] = useState<string | null>(home);
  useEffect(() => {
    if (focus) document.getElementById(`ask-${focus}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focus]);
  const current = families.find((item) => item.family === picked) ?? families[0];
  if (!current) return null;
  const all = open === current.family || current.tracks.length <= FIRST + 2;
  const names = families.map((item) => item.family).filter(Boolean);
  const widest = Math.max(...families.map((item) => item.people), 1);
  const named = families.length > 1 || current.family !== "";
  const label = (family: string) => family || (named ? tc("noFamily") : tc("allJobs"));
  const b = (chunks: ReactNode) => <b className="font-semibold tabular-nums">{chunks}</b>;
  const fact = (chunks: ReactNode) => <span className="rounded-control-sm bg-primary-tint px-2 whitespace-nowrap text-primary-ink [box-decoration-break:clone]">{chunks}</span>;

  const move = (track: Track, family: string | null) =>
    void change.run("family", async (api, version) => {
      let next: CompanyImportDto | undefined;
      for (const job of track.jobs) {
        next = await api.answer(data.id, next?.version ?? version, `family|${job.key}`, family);
      }
      return next!;
    });
  const saveName = (track: Track) => {
    if (name.trim()) move(track, name.trim());
    setNaming(null);
    setName("");
  };
  /** An open "one job or two?" about this track, asked once, on the bigger of its jobs. */
  const askedHere = (track: Track): CheckDto | undefined => data.checks.find((check) => check.answer === null && check.kind === "sameJob"
    && track.jobs.some((job) => job.checks.includes(check.key))
    && !families.some((family) => family.tracks.some((other) => other !== track && other.count > track.count && other.jobs.some((job) => job.checks.includes(check.key)))));

  return (
    <div className="grid gap-5">
      <p className="font-editorial text-[1.625rem] leading-[1.55] font-medium text-pretty text-foreground max-md:text-xl">
        <Spark className="me-2 inline size-5 align-[-0.125em]" />
        {t.rich(named ? "lead" : "leadNoFamilies", { titles: data.chart.jobs.length, families: names.length, f: fact })}
      </p>

      <div className="grid items-start gap-3 md:grid-cols-[17rem_minmax(0,1fr)]">
        <nav aria-label={t("families")} className="grid gap-0.5 rounded-surface bg-card p-2 md:sticky md:top-4">
          {families.map((item) => {
            const on = item === current;
            return (
              <button key={item.family} type="button" aria-current={on || undefined} onClick={() => setPicked(item.family)}
                className={cn("grid gap-2 rounded-control px-3 py-2.5 text-start transition-colors", on ? "bg-primary-tint" : "hover:bg-inlay")}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className={cn("truncate type-label font-semibold", on ? "text-primary-ink" : "text-foreground")}>{label(item.family)}</span>
                  <span className={cn("type-label tabular-nums", on ? "text-primary-ink" : "text-foreground")}>{item.people}</span>
                </span>
                <span className="h-1 overflow-hidden rounded-full bg-inlay" aria-hidden>
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(4, (item.people / widest) * 100)}%` }} />
                </span>
              </button>
            );
          })}
        </nav>

        <section className="grid content-start gap-3 rounded-surface bg-card px-3 pt-5 pb-3" aria-labelledby="jobs-family">
          <div className="px-3">
            <div className="grid gap-1">
              <h3 id="jobs-family" className="font-editorial text-2xl font-semibold text-foreground">{label(current.family)}</h3>
              <p className="type-body text-foreground">{t.rich("head", { jobs: current.jobs, people: current.people, b })}</p>
            </div>
          </div>

          <ul className="grid gap-0.5">
            {(all ? current.tracks : current.tracks.slice(0, FIRST)).map((track) => {
              const ask = askedHere(track);
              const others = ask ? data.chart.jobs.filter((job) => job.checks.includes(ask.key)) : [];
              return (
                <li key={track.key} className="grid gap-2">
                  {naming === track.key ? (
                    <form className="flex items-center gap-2 rounded-control bg-inlay px-3 py-2" onSubmit={(event) => { event.preventDefault(); saveName(track); }}>
                      <Input autoFocus value={name} maxLength={80} onChange={(event) => setName(event.target.value)} placeholder={tc("familyName")} aria-label={tc("familyName")} className="h-8 bg-card" />
                      <Button type="submit" size="sm" disabled={!name.trim() || change.pending !== null}>{tc("moveThere", { title: track.jobs.at(-1)!.title })}</Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setNaming(null)}>{tc("cancel")}</Button>
                    </form>
                  ) : (
                    <div className="group grid min-h-13 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 rounded-control px-3 py-2 transition-colors hover:bg-inlay">
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        {track.jobs.map((job, i) => (
                          <Fragment key={job.key}>
                            {i > 0 ? <ChevronRight className="size-3.5 text-muted-foreground" aria-hidden /> : null}
                            <span className="inline-flex items-baseline gap-1.5">
                              <span className="type-label font-semibold text-foreground">{track.jobs.length > 1 && job.word ? job.word : job.title}</span>
                              <span className="type-label tabular-nums text-muted-foreground">{job.count}</span>
                            </span>
                          </Fragment>
                        ))}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Faces names={track.holders.slice(0, 4)} size="sm" />
                        <span className="w-7 type-meta tabular-nums text-muted-foreground">{track.holders.length > 4 ? t("more", { count: track.holders.length - 4 }) : null}</span>
                      </span>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild disabled={change.pending !== null}>
                          <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100">{t("move")}</Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
                          <DropdownMenuLabel>{t("moveTo", { title: track.jobs.at(-1)!.title, count: track.jobs.length })}</DropdownMenuLabel>
                          {names.map((item) => (
                            <DropdownMenuItem key={item} onSelect={() => move(track, item)}>
                              {item === current.family ? <Check className="size-4" aria-hidden /> : <span className="size-4" />}
                              {item}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => { setName(""); setNaming(track.key); }}><span className="size-4" />{tc("newFamily")}</DropdownMenuItem>
                          {track.jobs.some((job) => job.family && !job.familySuggested) ? <DropdownMenuItem onSelect={() => move(track, null)}><span className="size-4" />{tc("fusionsFamily")}</DropdownMenuItem> : null}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                  {ask ? (
                    <div id={`ask-${ask.key}`} className="mx-3 mb-2 grid scroll-mt-24 gap-3 rounded-control bg-warning-subtle p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                      <p className="type-label text-pretty text-foreground">
                        <b className="font-semibold">{words.title(ask)}</b> {others.map((job) => `${job.title} (${job.count})`).join(t("or"))}
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {ask.options.map((option) => (
                          <Button key={option.key} variant={option.lean ? "default" : "outline"} className={option.lean ? undefined : "bg-card hover:bg-inlay"} pending={change.pending === `${ask.key}|${option.key}`} disabled={change.pending !== null}
                            onClick={() => void change.run(`${ask.key}|${option.key}`, (api, version) => api.answer(data.id, version, ask.key, option.key))}>
                            {option.lean ? <Spark className="text-current" /> : null}
                            {words.option(ask, option.key, option.label, option.from)}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {!all && current.tracks.length > FIRST + 2 ? (
            <Button variant="ghost" className="justify-self-start" onClick={() => setOpen(current.family)}>
              {t("rest", { count: current.tracks.length - FIRST })}
            </Button>
          ) : null}
        </section>
      </div>
    </div>
  );
}
