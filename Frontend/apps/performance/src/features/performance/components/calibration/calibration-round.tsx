"use client";

import { Fragment, useState } from "react";
import { useTranslations } from "next-intl";
import type { CalibrationCardDto, CalibrationDto, CalibrationGoalsBand } from "@repo/api";
import { cn } from "@repo/ds";
import { ChevronDown } from "@repo/ds/icons";
import { Segmented } from "@repo/ds/choice";
import { PersonInitials } from "@repo/performance-ui";
import { firstName, useCaseWords } from "./flag-card";

/** A manager with fewer reviews than this has no average of their own here: too few to read a pattern, and too easy to work back. */
export const SMALL_TEAM = 3;
/** Past this many rows, the managers close to everyone's average and with nothing to look at fold into the everyone line. */
const FOLD_PAST = 14;
const CLOSE = 0.3;

interface Row {
  key: string;
  label: string;
  face: { name: string; id: string } | null;
  people: number;
  levels: number[];
  average: number | null;
  /** The flagged reviews in this row, open or looked at. */
  cards: CalibrationCardDto[];
}

/**
 * The whole round in one table (D-71, D-186): a row per manager, a column per level, the round's spread as the column
 * heads and each row's average beside its name, against the company's; the ratings to check sit as counts in their cell and
 * open there. The same table by goals reached puts each rating against them, marking only those that don't match.
 */
export function CalibrationRound({ data, onOpen }: { data: CalibrationDto; onOpen: (reviewId: string) => void }) {
  const t = useTranslations("calibration.Round");
  const words = useCaseWords(data.scale);
  const [by, setBy] = useState<"manager" | "goals">("manager");
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  const levels = [...data.scale].sort((a, b) => a.value - b.value);
  const everyone = data.everyoneAverage;
  const spread = levels.map((l) => data.spread.find((s) => s.value === l.value)?.count ?? 0);
  const most = Math.max(1, ...spread);
  const n = levels.length;

  const rows: Row[] = by === "manager" ? managerRows(data, t("smallTeams", { min: SMALL_TEAM })) : data.goals.map((g) => ({
    key: g.band, label: t(`band.${g.band}`), face: null, people: g.levels.reduce((a, b) => a + b, 0), levels: g.levels,
    average: averageOf(g.levels, levels.map((l) => l.value)),
    cards: data.flagged.filter((c) => c.flag.kind === "goals" && bandOf(c.where.grade) === g.band),
  }));
  const ranked = rows.filter((r) => r.face);
  const [top, bottom] = [ranked[0], ranked.at(-1)];
  const mismatched = data.flagged.filter((c) => c.flag.kind === "goals").length;
  const title = by === "goals" ? (mismatched ? t("goalsTitle", { count: mismatched }) : t("goalsPlain"))
    : top && bottom && words.one.format(top.average!) !== words.one.format(bottom.average!)
      ? t("managersTitle", { high: firstName(top.label), highAverage: words.one.format(top.average!), low: firstName(bottom.label), lowAverage: words.one.format(bottom.average!) })
      : t("managersPlain");

  // Folding keeps a long list readable: the rows that say something (far from everyone's, or with reviews to look at) stay.
  const foldable = by === "manager" && everyone !== null && rows.length > FOLD_PAST
    ? rows.filter((r) => r.face && r.average !== null && Math.abs(r.average - everyone) <= CLOSE && !r.cards.some((c) => !c.decision))
    : [];
  const shown = unfolded ? rows : rows.filter((r) => !foldable.includes(r));
  const above = shown.filter((r) => r.face && r.average !== null && everyone !== null && r.average >= everyone);
  const rest = shown.filter((r) => !above.includes(r));
  const columns = { gridTemplateColumns: `minmax(180px, 220px) minmax(150px, 180px) repeat(${n}, minmax(56px, 1fr)) 64px` };

  const flaggedAt = (row: Row, value: number) => row.cards.filter((c) => !c.decision && c.rating === value);
  const line = (row: Row) => {
    const expandable = row.cards.length > 0;
    const open = openRow === row.key;
    return (
      <Fragment key={row.key}>
        <div className="contents">
          <button type="button" disabled={!expandable} aria-expanded={expandable ? open : undefined} onClick={() => setOpenRow(open ? null : row.key)}
            className={cn("flex min-w-0 items-center gap-2.5 rounded-control px-2.5 py-1.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
              expandable && "hover:bg-inlay", open && "bg-inlay")}>
            {row.face ? <PersonInitials name={row.face.name} id={row.face.id} size="xs" /> : null}
            <b className="min-w-0 flex-1 truncate type-label text-foreground" title={row.label}>{row.label}</b>
          </button>
          <div className="flex items-center gap-3 pe-4">
            {row.average !== null ? (
              <>
                <b className="w-8 shrink-0 type-subsection-title tabular-nums text-foreground">{words.one.format(row.average)}</b>
                <span aria-hidden className="relative h-0.5 flex-1 rounded-full bg-border">
                  {everyone !== null ? <i className="absolute -top-[7px] h-4 w-0.5 rounded-full bg-muted-foreground/60" style={{ insetInlineStart: pos(everyone, levels[0]!.value, n) }} /> : null}
                  <i className="absolute -top-[5px] size-3 -translate-x-1/2 rounded-full bg-primary rtl:translate-x-1/2" style={{ insetInlineStart: pos(row.average, levels[0]!.value, n) }} />
                </span>
              </>
            ) : null}
          </div>
          {row.levels.map((count, i) => {
            const share = row.people ? count / row.people : 0;
            const flagged = flaggedAt(row, levels[i]!.value);
            return (
              <div key={levels[i]!.value} className="relative grid min-h-10 place-items-center rounded-nested type-subsection-title tabular-nums transition-colors"
                style={{ background: `color-mix(in oklab, var(--primary) ${Math.round(share * 72)}%, var(--inlay))`, color: share > 0.7 ? "var(--primary-foreground)" : undefined }}>
                <span aria-label={t("cell", { count, level: levels[i]!.label })}>{count || ""}</span>
                {flagged.length ? (
                  <button type="button" onClick={() => onOpen(flagged[0]!.reviewId)} title={t("toLookAt", { count: flagged.length })}
                    className="absolute -end-1.5 -top-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-warning px-1.5 type-meta-strong text-background ring-[3px] ring-card">
                    {flagged.length}
                  </button>
                ) : null}
              </div>
            );
          })}
          <span className="self-center text-center type-label tabular-nums text-foreground">{row.people}</span>
        </div>
        {open ? (
          <div className="grid gap-1 py-1 ps-6" style={{ gridColumn: "1 / -1" }}>
            {row.cards.map((card) => (
              <button key={card.reviewId} type="button" onClick={() => onOpen(card.reviewId)}
                className="flex items-center gap-3 rounded-control px-3 py-2 text-start hover:bg-inlay/60">
                <PersonInitials name={card.name} id={card.employeeId} size="sm" />
                <b className="type-label text-foreground">{card.name}</b>
                <span className="truncate type-body text-foreground">
                  {card.decision ? (card.decision.kept ? t("kept", { level: words.level(card.rating) }) : t("changed", { from: words.level(card.rating), to: words.level(card.decision.rating) })) : words.fact(card)}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </Fragment>
    );
  };

  return (
    <section className="grid gap-5 rounded-surface bg-card p-surface">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="type-section-title text-foreground">{title}</h2>
        <Segmented value={by} onChange={(v) => { setBy(v as "manager" | "goals"); setOpenRow(null); }} label={t("rows")}
          options={[{ value: "manager", label: t("byManager") }, { value: "goals", label: t("byGoals") }]} />
      </div>
      {rows.length === 0 ? (
        <p className="type-body text-foreground">{t("nothingIn")}</p>
      ) : (
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <div role="table" aria-label={by === "manager" ? t("byManager") : t("byGoals")} className="grid min-w-[860px] items-stretch gap-1.5" style={columns}>
            <span className="self-end px-2.5 pb-1 type-label text-foreground">{by === "manager" ? t("managers", { count: ranked.length }) : t("people", { count: spread.reduce((a, b) => a + b, 0) })}</span>
            <span className="self-end pb-1 type-label text-foreground">{t("average")}</span>
            {levels.map((l, i) => (
              <div key={l.value} className="grid content-end justify-items-center gap-1 pb-1">
                <b className="type-label tabular-nums text-foreground">{spread[i]}</b>
                <i aria-hidden className="block w-3/4 rounded-nested bg-primary/20" style={{ height: Math.max(3, (spread[i]! / most) * 56) }} />
                <span className="text-center type-meta leading-tight text-foreground">{l.label}</span>
              </div>
            ))}
            <span className="self-end pb-1 text-center type-meta text-foreground">{t("rated")}</span>

            {above.map(line)}
            {by === "manager" && everyone !== null ? (
              <div className="flex items-center gap-3 py-1.5" style={{ gridColumn: "1 / -1" }}>
                <i aria-hidden className="h-px flex-1 bg-muted-foreground/40" />
                {foldable.length ? (
                  <button type="button" aria-expanded={unfolded} onClick={() => setUnfolded((v) => !v)} className="flex items-center gap-1.5 type-label text-foreground hover:text-primary-ink">
                    {unfolded ? t("fold") : t("folded", { count: foldable.length, average: words.one.format(everyone) })}
                    <ChevronDown aria-hidden className={cn("size-4 transition-transform", unfolded && "rotate-180")} />
                  </button>
                ) : <span className="type-label text-foreground">{t("everyone", { average: words.one.format(everyone) })}</span>}
                <i aria-hidden className="h-px flex-1 bg-muted-foreground/40" />
              </div>
            ) : null}
            {rest.map(line)}
          </div>
        </div>
      )}
    </section>
  );
}

const pos = (value: number, lowest: number, n: number) => `${((value - lowest + 0.5) / n) * 100}%`;

function averageOf(counts: number[], values: number[]) {
  const people = counts.reduce((a, b) => a + b, 0);
  return people ? counts.reduce((sum, c, i) => sum + c * values[i]!, 0) / people : null;
}

function bandOf(grade: number | null): CalibrationGoalsBand {
  return grade === null ? "none" : grade >= 0.8 ? "high" : grade < 0.5 ? "low" : "mid";
}

/** A row per manager, highest average first; managers with too few reviews share one row at the bottom, without an average. */
function managerRows(data: CalibrationDto, smallLabel: string): Row[] {
  const big = data.managers.filter((m) => m.people >= SMALL_TEAM);
  const small = data.managers.filter((m) => m.people < SMALL_TEAM);
  const rows: Row[] = big.map((m) => ({
    key: m.employeeId, label: m.name, face: { name: m.name, id: m.employeeId }, people: m.people, levels: m.levels, average: m.average,
    cards: data.flagged.filter((c) => c.reviewerEmployeeId === m.employeeId),
  }));
  if (small.length) {
    const ids = new Set(small.map((m) => m.employeeId));
    rows.push({
      key: "small", label: smallLabel, face: null, people: small.reduce((n, m) => n + m.people, 0),
      levels: data.scale.map((_, i) => small.reduce((n, m) => n + (m.levels[i] ?? 0), 0)), average: null,
      cards: data.flagged.filter((c) => ids.has(c.reviewerEmployeeId)),
    });
  }
  return rows;
}
