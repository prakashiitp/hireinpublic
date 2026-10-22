import { requireRole } from "@/lib/auth/authorization";

export default async function CandidateLayout({ children }: { children: React.ReactNode }) {
  await requireRole("candidate", "/candidate");

  return <>{children}</>;
}
