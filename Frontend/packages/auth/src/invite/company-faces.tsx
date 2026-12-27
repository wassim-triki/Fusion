"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import type { PeopleDirectoryPersonDto } from "@repo/api";
import { usePhotos } from "@repo/api/query";
import { Input, PersonAvatar, cn } from "@repo/ds";
import { Check, Minus, Search } from "@repo/ds/icons";
import type { Invite } from "./use-invite";

interface Division {
  key: string;
  name: string;
  people: PeopleDirectoryPersonDto[];
}

interface Column {
  height: number;
  rows: Division[][];
}

/** Four full rows of faces per division; a bigger one counts the rest. */
const MOST_FACES = 68;
const PER_ROW = 17;
/** Divisions this small share a line, two by two. */
const SMALL = 7;

/** The people by division, under the leader just below the top of the company (the top under themselves), leads first. */
function divisionsOf(people: PeopleDirectoryPersonDto[], everybody: PeopleDirectoryPersonDto[], managers: PeopleDirectoryPersonDto[]): Division[] {
  const byKey = new Map(everybody.map((person) => [person.employeeKey, person]));
  const leads = new Set(managers.map((person) => person.employeeKey));
  const divisions = new Map<string, Division>();
  for (const person of people) {
    let at = person;
    for (let depth = 0; depth < 64; depth++) {
      const up = at.manager ? byKey.get(at.manager.employeeKey) : undefined;
      if (!up || !up.manager || !byKey.has(up.manager.employeeKey)) break;
      at = up;
    }
    const found = divisions.get(at.employeeKey);
    if (found) found.people.push(person);
    else divisions.set(at.employeeKey, { key: at.employeeKey, name: at.unitName ?? at.displayName, people: [person] });
  }
  for (const division of divisions.values())
    division.people.sort((a, b) => Number(leads.has(b.employeeKey)) - Number(leads.has(a.employeeKey)));
  return [...divisions.values()].sort((a, b) => b.people.length - a.people.length);
}

/** Two columns of about the same height, the biggest divisions first. */
function columnsOf(divisions: Division[]) {
  const columns: [Column, Column] = [{ height: 0, rows: [] }, { height: 0, rows: [] }];
  const small = divisions.filter((division) => division.people.length <= SMALL);
  const rows = divisions.filter((division) => division.people.length > SMALL).map((division) => [division]);
  for (let i = 0; i < small.length; i += 2) rows.push(small.slice(i, i + 2));
  for (const row of rows) {
    const column = columns[0].height <= columns[1].height ? columns[0] : columns[1];
    column.rows.push(row);
    column.height += 1.5 + Math.ceil(Math.min(row[0]!.people.length, MOST_FACES) / PER_ROW);
  }
  return columns.map((column) => column.rows).filter((column) => column.length);
}

/**
 * The company face by face (B-780): whoever the pick reaches is lit, as it changes. Choosing people happens right here,
 * by face, by division or by a search that dims the rest. While the send is held, the lit faces lift one after another.
 */
export function CompanyFaces({ invite }: { invite: Invite }) {
  const t = useTranslations("auth.invite");
  const { groups, everybody, reached, holding, toggle } = invite;
  const choosing = invite.who === "Chosen";
  const [q, setQ] = useState("");
  const [tip, setTip] = useState<{ name: string; x: number; y: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  const divisions = useMemo(() => divisionsOf(groups.sendable, everybody, groups.managers), [groups.sendable, groups.managers, everybody]);
  const lit = useMemo(() => new Set(reached.map((person) => person.employeeKey)), [reached]);
  const words = choosing ? q.trim().toLowerCase() : "";
  const found = useMemo(
    () => words
      ? new Set(groups.sendable
        .filter((person) => [person.displayName, person.unitName, person.place, person.jobTitle].some((value) => value?.toLowerCase().includes(words)))
        .map((person) => person.employeeKey))
      : null,
    [groups.sendable, words],
  );
  const columns = useMemo(
    () => columnsOf(divisions).map((column) => column.map((row) => row.map((division) => {
      // A big division shows its first faces; a search brings whoever it finds among them.
      const first = found && division.people.length > MOST_FACES
        ? [...division.people].sort((a, b) => Number(found.has(b.employeeKey)) - Number(found.has(a.employeeKey)))
        : division.people;
      return { ...division, shown: first.slice(0, MOST_FACES) };
    }))),
    [divisions, found],
  );
  const photos = usePhotos(columns.flat(2).flatMap((division) => division.shown.map((person) => person.photoUrl)));

  // Held: a lift running through the lit faces, stopped where it is when the button is let go.
  useEffect(() => {
    if (!holding || !box.current) return;
    const lifts = [...box.current.querySelectorAll<HTMLElement>("[data-lit]")].map((face, i, all) =>
      face.animate?.(
        [{ transform: "none" }, { transform: "translateY(-9px) scale(1.12)", offset: 0.4 }, { transform: "none" }],
        { duration: 650, delay: (i / all.length) * 550, easing: "cubic-bezier(.2,.8,.2,1)" },
      ));
    return () => lifts.forEach((lift) => lift?.cancel());
  }, [holding]);

  const nameAt = (face: HTMLElement | null) => {
    const name = face?.dataset.face;
    if (!name || !box.current) return setTip(null);
    const at = face.getBoundingClientRect();
    const frame = box.current.getBoundingClientRect();
    setTip({ name, x: at.left + at.width / 2 - frame.left, y: at.top - frame.top });
  };

  return (
    <div ref={box} className="relative grid gap-3 rounded-control bg-inlay px-5 pt-3.5 pb-4"
      onMouseOver={(event) => nameAt((event.target as HTMLElement).closest<HTMLElement>("[data-face]"))} onMouseLeave={() => setTip(null)}
      onFocus={(event) => nameAt((event.target as HTMLElement).closest<HTMLElement>("[data-face]"))} onBlur={() => setTip(null)}>
      {choosing ? (
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-72">
            <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder={t("find")} aria-label={t("find")} className="ps-9" />
          </div>
          {found?.size === 0 ? <span role="status" className="type-body text-foreground">{t("nobody")}</span> : null}
        </div>
      ) : null}
      <div className="grid items-start gap-x-8 gap-y-2.5 lg:grid-cols-2">
        {columns.map((column, index) => (
          <div key={index} className="grid min-w-0 gap-2.5">
            {column.map((row) => (
              <div key={row[0]!.key} className={cn("grid items-start gap-6", row.length > 1 && "grid-cols-2")}>
                {row.map((division) => {
                  const on = division.people.filter((person) => lit.has(person.employeeKey)).length;
                  const name = <span className="truncate">{division.name}</span>;
                  return (
                    <div key={division.key} role="group" aria-label={division.name} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-1">
                      {choosing ? (
                        <button type="button" role="checkbox" aria-checked={on === division.people.length ? true : on ? "mixed" : false} onClick={() => toggle(division.people)}
                          className="flex min-h-[26px] min-w-0 items-center gap-2 rounded-detail text-start type-label text-foreground outline-none hover:text-primary-ink focus-visible:ring-2 focus-visible:ring-ring">
                          <span aria-hidden className={cn("grid size-[18px] shrink-0 place-items-center rounded-detail text-primary-foreground transition-colors",
                            on ? "bg-primary" : "ring-[1.5px] ring-foreground/35 ring-inset")}>
                            {on === division.people.length ? <Check className="size-3" strokeWidth={2.8} /> : on ? <Minus className="size-3" strokeWidth={2.8} /> : null}
                          </span>
                          {name}
                        </button>
                      ) : (
                        <span className="flex min-h-[26px] min-w-0 items-center type-label text-foreground">{name}</span>
                      )}
                      <span className="font-editorial text-xl leading-[26px] font-medium text-foreground">{on || ""}</span>
                      <div className="col-span-2 flex flex-wrap gap-y-1 pe-1">
                        {division.shown.map((person, i) => {
                          const isOn = lit.has(person.employeeKey);
                          const missed = Boolean(found && !found.has(person.employeeKey));
                          const face = (
                            <PersonAvatar name={person.displayName} photo={person.photoUrl ? photos.get(person.photoUrl) : null} size="xs"
                              className={cn("size-[23px] ring-[1.5px] ring-inlay transition-colors duration-300",
                                isOn ? "bg-[color-mix(in_oklab,var(--primary)_26%,var(--card))] text-primary-ink dark:bg-[color-mix(in_oklab,var(--primary)_26%,var(--card))]" : "bg-card text-muted-foreground dark:bg-card")} />
                          );
                          const style = { transitionDelay: `${choosing ? 0 : Math.min(i * 6, 400)}ms` } as CSSProperties;
                          const place = cn("-me-[2.5px] block rounded-full transition-[opacity,scale] duration-300 ease-emphasized",
                            isOn ? "scale-100 opacity-100" : choosing ? "scale-[0.92] opacity-85" : "scale-[0.82] opacity-45", missed && "opacity-20");
                          return choosing ? (
                            <button key={person.employeeKey} type="button" role="checkbox" aria-checked={isOn} aria-label={person.displayName} disabled={missed}
                              data-face={person.displayName} data-lit={isOn || undefined} style={style} onClick={() => toggle([person])}
                              className={cn(place, "relative outline-none hover:z-[2] hover:scale-[1.18] focus-visible:z-[2] focus-visible:ring-2 focus-visible:ring-ring")}>
                              {face}
                            </button>
                          ) : (
                            <span key={person.employeeKey} data-face={person.displayName} data-lit={isOn || undefined} style={style} className={place}>{face}</span>
                          );
                        })}
                        {division.people.length > division.shown.length ? (
                          <span className="ms-2 type-label leading-[23px] text-foreground tabular-nums">+{division.people.length - division.shown.length}</span>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      </div>
      {tip ? (
        <span aria-hidden style={{ left: tip.x, top: tip.y - 6 }}
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-control-sm bg-foreground px-2.5 py-1 type-label whitespace-nowrap text-background shadow-overlay">
          {tip.name}
        </span>
      ) : null}
    </div>
  );
}
