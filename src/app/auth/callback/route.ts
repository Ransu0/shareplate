import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/* Email confirmation / magic link landing: exchange the PKCE code for a session. */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/onboarding";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/onboarding";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const verifiedUrl = new URL("/email-verified", url.origin);
      verifiedUrl.searchParams.set("next", next);
      return NextResponse.redirect(verifiedUrl);
    }
  }

  return NextResponse.redirect(new URL("/login?error=link", url.origin));
}
