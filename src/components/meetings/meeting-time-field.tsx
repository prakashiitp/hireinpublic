"use client";

import { useState } from "react";

/**
 * A `datetime-local` input plus the absolute instant it represents. Browsers
 * interpret a bare datetime value in the user's own timezone; we convert it to
 * ISO once, so the server never has to guess which clock was meant.
 */
export function MeetingTimeField({
  id,
  label = "Date and time",
  error,
}: {
  id: string;
  label?: string;
  error?: string;
}) {
  const [iso, setIso] = useState("");

  return (
    <div>
      <label htmlFor={id} className="font-mono text-[10px] tracking-[0.14em] text-faint uppercase">
        {label}
      </label>

      <input
        id={id}
        type="datetime-local"
        onChange={(event) => {
          const value = event.target.value;
          const parsed = value ? new Date(value) : null;

          setIso(parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : "");
        }}
        className="mt-2 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink focus:border-accent"
      />

      <input type="hidden" name="startsAt" value={iso} />

      <p className="mt-1.5 text-xs leading-5 text-faint">
        Pick a time in your own timezone. Each side sees it on their own clock.
      </p>

      {error ? (
        <p role="alert" className="mt-1.5 text-xs leading-5 text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}
