import { AppHeader, type HeaderViewer } from "@/components/layout/app-header";
import { getSessionProfile } from "@/lib/auth/authorization";

function metadataText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function SiteHeader() {
  const { user, profile } = await getSessionProfile();

  let viewer: HeaderViewer = null;

  if (user) {
    const metadata = user.user_metadata ?? {};
    const emailName = user.email?.split("@")[0] ?? null;
    const metadataAvatar = metadataText(metadata.avatar_url);

    viewer = {
      displayName:
        profile?.display_name ??
        metadataText(metadata.full_name) ??
        metadataText(metadata.name) ??
        metadataText(metadata.user_name) ??
        emailName,
      email: user.email ?? null,
      avatarUrl:
        profile?.avatar_url ?? (metadataAvatar?.startsWith("https://") ? metadataAvatar : null),
      handle: profile?.handle ?? null,
      role: profile?.role ?? null,
      roleReady: Boolean(profile?.role_selected_at && profile?.onboarding_completed_at),
      isPublic: Boolean(profile?.is_public),
    };
  }

  return <AppHeader viewer={viewer} />;
}
