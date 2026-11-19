"use client";

import { useState } from "react";
import { DEMO_EMAIL, fill, type Content } from "@/content";

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

type Ending = { kind: "opened"; name: string; email: string } | { kind: "closed" };

/**
 * Request a demo without a pipeline (D-154): with an inbox configured the visitor's email app opens with the request
 * written out and they send it; without one the form says nothing was sent. It never claims a request was received.
 */
export function DemoForm({ c, inbox = DEMO_EMAIL }: { c: Content["close"]; inbox?: string }) {
  const [error, setError] = useState("");
  const [ending, setEnding] = useState<Ending | null>(null);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    const name = value("name");
    const email = value("email");
    if (!name) return setError(c.errName);
    if (!EMAIL.test(email)) return setError(c.errEmail);
    setError("");
    if (!inbox) return setEnding({ kind: "closed" });

    const values = { name, email, company: value("company") || name, size: value("size") };
    const subject = encodeURIComponent(fill(c.mailSubject, values));
    const body = encodeURIComponent(fill(c.mailBody, values));
    window.location.href = `mailto:${inbox}?subject=${subject}&body=${body}`;
    setEnding({ kind: "opened", name: name.split(" ")[0] ?? name, email });
  }

  if (ending) {
    const opened = ending.kind === "opened";
    return (
      <div className="demo done" role="status">
        <span className={opened ? "ok" : "no"}>{opened ? c.openedLabel : c.closedLabel}</span>
        <h3 className="d h3">{opened ? fill(c.openedTitle, { name: ending.name }) : c.closedTitle}</h3>
        <p>{opened ? fill(c.openedText, { email: ending.email }) : c.closedText}</p>
        <button className="btn btn-g btn-s" type="button" onClick={() => setEnding(null)}>
          {c.again}
        </button>
      </div>
    );
  }

  return (
    <form className="demo" noValidate onSubmit={submit}>
      <div className="fields">
        <label>
          {c.name}
          <input name="name" autoComplete="name" placeholder={c.namePlaceholder} />
        </label>
        <label>
          {c.email}
          <input name="email" type="email" autoComplete="email" placeholder={c.emailPlaceholder} dir="ltr" />
        </label>
        <div className="pair">
          <label>
            {c.company}
            <input name="company" autoComplete="organization" />
          </label>
          <label>
            {c.people}
            <select name="size" defaultValue={c.sizes[1]}>
              {c.sizes.map((size) => (
                <option key={size}>{size}</option>
              ))}
            </select>
          </label>
        </div>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-y" type="submit">
          {c.submit}
        </button>
        <p className="fine">{c.fine}</p>
      </div>
    </form>
  );
}
