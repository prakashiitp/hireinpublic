"use client";

import { useEffect, useRef } from "react";

import { formatMeetingTimeUtc } from "@/lib/meetings/format";

function formatLocal(iso: string): string | null {
  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return null;

  const formatted = new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return zone ? `${formatted} (${zone})` : formatted;
}

/**
 * Renders a meeting instant in the viewer's own timezone after hydration. The
 * server output is an explicit UTC string, so the first paint is never wrong,
 * only less convenient. Both sides of a meeting therefore see their own clock.
 */
export function MeetingTime({ iso, className }: { iso: string; className?: string }) {
  const ref = useRef<HTMLTimeElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const local = formatLocal(iso);
    if (local) element.textContent = local;
  }, [iso]);

  return (
    <time ref={ref} dateTime={iso} className={className}>
      {formatMeetingTimeUtc(iso)}
    </time>
  );
}
