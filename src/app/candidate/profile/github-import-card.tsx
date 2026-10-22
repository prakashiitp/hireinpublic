"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { ExternalLink, Loader2 } from "lucide-react";

import {
  importGitHubProfile,
  previewGitHubProfile,
  type GitHubPreviewState,
} from "@/app/candidate/profile/actions";
import { GitHubMark } from "@/components/ui/github-mark";

const initialState: GitHubPreviewState = { status: "idle" };

function ImportButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xs bg-accent px-5 py-3 text-sm font-medium text-canvas transition-colors hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-60"
    >
      {pending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
      {pending ? "Importing…" : "Import selected fields"}
    </button>
  );
}

export function GitHubImportCard({ suggestedUsername }: { suggestedUsername: string | null }) {
  const [state, formAction, isPending] = useActionState(previewGitHubProfile, initialState);
  const preview = state.preview;

  return (
    <section
      aria-labelledby="github-import-heading"
      className="border border-line bg-surface p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="font-mono text-[10px] tracking-[0.16em] text-faint uppercase">
            Optional import
          </p>
          <h2
            id="github-import-heading"
            className="mt-2 flex items-center gap-2 font-display text-2xl text-ink"
          >
            <GitHubMark className="size-5 text-muted" />
            Bring in your GitHub profile
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted">
            Preview the public details GitHub holds, then choose exactly which fields to copy. Your
            repositories, activity and followers are not imported, and nothing is saved or published
            until you review it.
          </p>
        </div>
        <span className="border border-line-strong px-2 py-1 font-mono text-[9px] tracking-[0.12em] text-muted uppercase">
          Consent first
        </span>
      </div>

      <form action={formAction} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <label htmlFor="github-username" className="block text-sm font-medium text-ink">
            GitHub username
          </label>
          <input
            id="github-username"
            name="username"
            type="text"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            maxLength={39}
            defaultValue={state.username ?? suggestedUsername ?? ""}
            placeholder="octocat"
            className="mt-2 w-full rounded-xs border border-line-strong bg-canvas px-3 py-2.5 text-sm text-ink transition-colors outline-none placeholder:text-faint focus:border-accent"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xs border border-line-strong bg-raised px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : null}
          {isPending ? "Reading GitHub…" : "Preview profile"}
        </button>
      </form>

      {state.status === "error" && state.message ? (
        <p
          role="alert"
          className="mt-5 border border-accent/40 bg-accent/10 px-4 py-3 text-sm leading-6 text-ink"
        >
          {state.message}
        </p>
      ) : null}

      {preview ? (
        <div className="mt-6 border-t border-line pt-6">
          <div className="flex flex-wrap items-center gap-4">
            {preview.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- validated GitHub https URL.
              <img
                src={preview.avatarUrl}
                alt=""
                width={56}
                height={56}
                referrerPolicy="no-referrer"
                className="size-14 border border-line-strong object-cover"
              />
            ) : null}
            <div className="min-w-0">
              <p className="text-sm font-medium text-ink">{preview.name ?? `@${preview.login}`}</p>
              <p className="mt-1 text-xs text-muted">
                @{preview.login}
                {preview.publicRepos !== null
                  ? ` · ${preview.publicRepos} public repositor${preview.publicRepos === 1 ? "y" : "ies"}`
                  : ""}
              </p>
              <a
                href={preview.profileUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-2 inline-flex items-center gap-1.5 text-xs text-accent underline-offset-4 hover:underline"
              >
                Open GitHub profile
                <ExternalLink aria-hidden="true" className="size-3" />
              </a>
            </div>
          </div>

          <form action={importGitHubProfile} className="mt-6">
            <input type="hidden" name="username" value={preview.login} />
            <fieldset>
              <legend className="text-sm font-medium text-ink">Choose what to import</legend>
              <p className="mt-1 text-xs leading-5 text-faint">
                Only checked fields are written. You can edit everything afterwards.
              </p>
              <div className="mt-4 grid gap-3">
                {preview.fields.map((field) => (
                  <label
                    key={field.key}
                    className="flex cursor-pointer items-start gap-3 border border-line bg-raised p-4"
                  >
                    <input
                      type="checkbox"
                      name="fields"
                      value={field.key}
                      defaultChecked
                      className="mt-1 size-4 shrink-0 accent-[var(--color-accent)]"
                    />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-2">
                        <span className="text-sm font-medium text-ink">{field.label}</span>
                        <span className="font-mono text-[9px] tracking-[0.12em] text-faint uppercase">
                          from GitHub
                        </span>
                      </span>
                      <span className="mt-1 block text-sm leading-6 break-words whitespace-pre-line text-muted">
                        {field.value}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {preview.skipped.length > 0 ? (
              <div className="mt-4 border border-line px-4 py-3">
                <p className="text-xs font-medium text-ink">Not imported</p>
                <ul className="mt-2 space-y-1 text-xs leading-5 text-muted">
                  {preview.skipped.map((field) => (
                    <li key={`${field.label}-${field.reason}`}>
                      <span className="text-ink">{field.label}:</span> {field.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <ImportButton />
              <p className="text-xs leading-5 text-faint">
                Importing does not publish your profile. Save and publish separately.
              </p>
            </div>
          </form>
        </div>
      ) : null}
    </section>
  );
}
