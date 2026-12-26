"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * profiles.role i account_roles.role prijavljenog korisnika. Dok se ne učitaju
 * (ili ako upit ne uspije) oba su null. Služi samo odabiru sučelja.
 */
export function useAccountRoles(userId, loading, parentLinking) {
  const [roles, setRoles] = useState(null);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;

    async function readRoles() {
      try {
        const supabase = createClient();
        const [profile, account] = await Promise.all([
          supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
          parentLinking
            ? supabase.from("account_roles").select("role").eq("user_id", userId).maybeSingle()
            : null,
        ]);
        if (active) setRoles({
          userId,
          profileRole: profile.error ? null : profile.data?.role,
          accountRole: account && !account.error ? account.data?.role : null,
        });
      } catch {
        if (active) setRoles(null);
      }
    }

    readRoles();
    return () => { active = false; };
  }, [userId, parentLinking]);

  const current = !loading && userId && roles?.userId === userId ? roles : null;
  return { profileRole: current?.profileRole ?? null, accountRole: current?.accountRole ?? null };
}
