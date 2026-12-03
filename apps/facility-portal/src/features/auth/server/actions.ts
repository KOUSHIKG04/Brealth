"use server";

import type { LoginState } from "../types/actions";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { getFacilityAccess } from "@/server/auth/facilityAccess";
import { invitationReturnToken } from "../utils/returnPath";

export async function signIn(
  _previous: LoginState,
  formData: FormData
): Promise<LoginState> {
  if (!getSupabaseConfig()) {
    return {
      error:
        "Portal connection is not configured. Ask your administrator to set it up.",
    };
  }

  const email = formData.get("email");
  const password = formData.get("password");

  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.includes("@") ||
    !password
  ) {
    return { error: "Enter a valid email address and password." };
  }

  const client = await createClient();

  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error)
    return { error: "Sign-in failed. Check your credentials and try again." };

  // Invitees return to their invitation instead of facility registration.
  const invitationToken = invitationReturnToken(formData.get("next"));
  if (invitationToken) redirect("/invite/" + invitationToken);

  const access = await getFacilityAccess();
  redirect(access.approved ? "/dashboard" : "/facility-verification");
}

export async function signOut() {
  if (getSupabaseConfig()) {
    const client = await createClient();
    await client.auth.signOut();
  }
  redirect("/login");
}

export async function logout(_previous: LoginState): Promise<LoginState> {
  void _previous;

  try {
    const client = await createClient();
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) return { error: "Could not log out. Please try again." };
  } catch {
    return { error: "Could not log out. Check your connection and try again." };
  }
  redirect("/login");
}
