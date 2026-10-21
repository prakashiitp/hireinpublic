import { NextResponse, type NextRequest } from "next/server";

import { isValidHandle, normalizeHandle } from "@/lib/validation/profile";

/**
 * Permanent alias for shared profile links. The canonical public URL is
 * `/{handle}`; this route only normalizes and redirects.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ handle: string }> },
) {
  const { handle: raw } = await params;
  const handle = normalizeHandle(raw);

  if (!isValidHandle(handle)) {
    return new NextResponse("Profile not found", { status: 404 });
  }

  return NextResponse.redirect(new URL(`/${encodeURIComponent(handle)}`, request.url), 308);
}
