import Link from "next/link";
import { Check, Lock } from "lucide-react";

import { chooseRole } from "@/app/onboarding/actions";
import { roleDescriptions, roleLabels, USER_ROLES } from "@/lib/roles";
import type { UserRole } from "@/lib/supabase/database.types";

const roleHighlights: Record<UserRole, readonly string[]> = {
  candidate: [
    "Public profile at /your-handle",
    "Projects, skills, achievements and a work log",
    "Meeting requests from recruiters",
  ],
  recruiter: [
    "Discover candidates through public work",
    "Private shortlist with notes",
    "Request and manage meetings",
  ],
};

export function RoleChoice({
  suggested,
  availableRoles = USER_ROLES,
  emailIdentity,
}: {
  suggested: UserRole | null;
  availableRoles?: readonly UserRole[];
  emailIdentity: boolean;
}) {
  return (
    <div className="mt-10 space-y-6">
      <p className="border border-line bg-surface px-4 py-3 text-sm leading-6 text-muted">
        Your account type is permanent. It decides which workspace, routes and permissions you get,
        so choose carefully.
      </p>

      {!emailIdentity ? (
        <div className="flex gap-3 border border-accent/40 bg-accent/10 px-4 py-3 text-sm leading-6 text-ink">
          <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
          <p>
            Hiring accounts must use email/password sign-in. This GitHub account can continue as a
            candidate. To hire, sign out and{" "}
            <Link
              href="/sign-up?role=recruiter"
              className="underline underline-offset-4 hover:text-accent"
            >
              create a recruiter account with email
            </Link>
            .
          </p>
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        {USER_ROLES.filter((role) => availableRoles.includes(role)).map((role) => (
          <form
            key={role}
            action={chooseRole}
            className="flex flex-col border border-line bg-raised p-6"
          >
            <input type="hidden" name="role" value={role} />

            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-2xl text-ink">{roleLabels[role]}</h2>
              {suggested === role ? (
                <span className="border border-accent/40 bg-accent/10 px-2 py-1 text-[11px] font-medium tracking-[0.12em] text-accent uppercase">
                  Suggested
                </span>
              ) : null}
            </div>

            <p className="mt-3 text-sm leading-6 text-muted">{roleDescriptions[role]}</p>

            <ul className="mt-5 flex-1 space-y-2 text-sm text-ink">
              {roleHighlights[role].map((item) => (
                <li key={item} className="flex gap-2">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-verified" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <button
              type="submit"
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xs border border-line-strong bg-canvas px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
            >
              Continue as a {roleLabels[role].toLowerCase()}
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}
