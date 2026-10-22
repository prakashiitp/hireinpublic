import { requireRole } from "@/lib/auth/authorization";

export default async function RecruiterLayout({ children }: { children: React.ReactNode }) {
  await requireRole("recruiter", "/recruiter");

  return <>{children}</>;
}
