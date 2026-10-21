import type { EvidenceSource } from "@/lib/supabase/database.types";

export const evidenceSourceLabels: Record<EvidenceSource, string> = {
  self_reported: "Self-reported",
  imported: "Imported",
  verified: "Verified",
};

export function formatEvidenceSource(value: EvidenceSource): string {
  return evidenceSourceLabels[value] ?? "Self-reported";
}
