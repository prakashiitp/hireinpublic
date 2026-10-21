import { evidenceSourceLabels } from "@/lib/evidence/format";
import type { EvidenceSource } from "@/lib/supabase/database.types";

export function EvidenceSourceBadge({ source }: { source: EvidenceSource }) {
  return (
    <span className="border border-line-strong px-2 py-1 font-mono text-[10px] tracking-[0.12em] text-muted uppercase">
      {evidenceSourceLabels[source]}
    </span>
  );
}
