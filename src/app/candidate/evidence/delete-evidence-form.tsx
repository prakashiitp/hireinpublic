"use client";

import type { FormEvent } from "react";

import { deleteAchievement, deleteSkill } from "@/app/candidate/evidence/actions";

const buttonClass =
  "inline-flex min-h-9 items-center justify-center rounded-xs border border-accent/40 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10";

function confirmDelete(message: string, event: FormEvent<HTMLFormElement>) {
  if (!window.confirm(message)) {
    event.preventDefault();
  }
}

export function DeleteSkillForm({ skillId }: { skillId: string }) {
  return (
    <form
      action={deleteSkill}
      onSubmit={(event) =>
        confirmDelete(
          "Delete this skill? Its evidence links will also be removed. This cannot be undone.",
          event,
        )
      }
    >
      <input type="hidden" name="id" value={skillId} />
      <button type="submit" className={buttonClass}>
        Delete
      </button>
    </form>
  );
}

export function DeleteAchievementForm({ achievementId }: { achievementId: string }) {
  return (
    <form
      action={deleteAchievement}
      onSubmit={(event) =>
        confirmDelete(
          "Delete this achievement? It will also be removed from any linked skills. This cannot be undone.",
          event,
        )
      }
    >
      <input type="hidden" name="id" value={achievementId} />
      <button type="submit" className={buttonClass}>
        Delete
      </button>
    </form>
  );
}
