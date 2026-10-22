import Link from "next/link";

import { WorkspaceNav } from "@/components/layout/workspace-nav";
import { requireRole } from "@/lib/auth/authorization";

const links = [
  { href: "/candidate", label: "Overview" },
  { href: "/candidate/profile", label: "Profile" },
  { href: "/candidate/projects", label: "Projects" },
  { href: "/candidate/evidence", label: "Skills & evidence" },
  { href: "/candidate/tasks", label: "Work log" },
  { href: "/candidate/meetings", label: "Meetings" },
  { href: "/candidate/settings", label: "Settings" },
] as const;

export default async function CandidateLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireRole("candidate", "/candidate");

  return (
    <>
      <div className="border-b border-line bg-surface">
        <div className="shell flex flex-col gap-3 py-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="font-mono text-[10px] tracking-[0.16em] text-accent uppercase">
              Candidate workspace
            </p>
            <p className="text-sm text-muted">
              {profile.handle ? `@${profile.handle}` : "Profile setup incomplete"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <WorkspaceNav links={links} label="Candidate workspace" overviewHref="/candidate" />
            {profile.handle ? (
              <Link
                href={`/${profile.handle}`}
                className="rounded-xs border border-line-strong px-3 py-2 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
              >
                View public profile
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {children}
    </>
  );
}
