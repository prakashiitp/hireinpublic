import { WorkspaceNav } from "@/components/layout/workspace-nav";
import { requireRole } from "@/lib/auth/authorization";

const links = [
  { href: "/recruiter", label: "Overview" },
  { href: "/recruiter/discover", label: "Discover" },
  { href: "/recruiter/shortlist", label: "Shortlist" },
  { href: "/recruiter/meetings", label: "Meetings" },
  { href: "/recruiter/profile", label: "Profile" },
  { href: "/recruiter/settings", label: "Settings" },
] as const;

export default async function RecruiterLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireRole("recruiter", "/recruiter");

  return (
    <>
      <div className="border-b border-line bg-surface">
        <div className="shell flex flex-col gap-3 py-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-mono text-[10px] tracking-[0.16em] text-accent uppercase">
              Recruiter workspace
            </p>
            <p className="text-sm text-muted">
              {profile.display_name ?? `@${profile.handle ?? "recruiter"}`}
              {profile.company ? ` · ${profile.company}` : ""}
            </p>
          </div>

          <WorkspaceNav links={links} label="Recruiter workspace" overviewHref="/recruiter" />
        </div>
      </div>

      {children}
    </>
  );
}
