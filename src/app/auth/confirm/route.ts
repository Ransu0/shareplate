import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Cross-browser email confirmation.
 *
 * The confirmation email points here with a token_hash. Unlike the PKCE
 * callback flow, this does not depend on the browser that started signup.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const nextParam = url.searchParams.get("next") ?? "/onboarding";
  const next =
    nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/onboarding";

  if (tokenHash && type === "email") {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "email",
    });

    if (!error) {
      const verifiedUrl = new URL("/email-verified", url.origin);
      verifiedUrl.searchParams.set("next", next);
      return NextResponse.redirect(verifiedUrl);
    }
  }

  return NextResponse.redirect(new URL("/login?error=link", url.origin));
}
