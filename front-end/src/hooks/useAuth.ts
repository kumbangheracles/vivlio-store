"use client";
import { signOut, useSession } from "next-auth/react";
import { useEffect } from "react";
import useGlobalLoadingBar from "./useGlobalLoadingBar";

interface UseAuthOptions {
  required?: boolean;
  redirectTo?: string;
}

export function useAuth({
  required = false,
  redirectTo = "/auth/login",
}: UseAuthOptions = {}) {
  const { data: session, status } = useSession();
  const { handlePushRoute } = useGlobalLoadingBar();

  useEffect(() => {
    if (required && status === "unauthenticated") handlePushRoute(redirectTo);
  }, [required, status, redirectTo, handlePushRoute]);

  useEffect(() => {
    if (session?.error === "RefreshAccessTokenError") {
      signOut({ callbackUrl: redirectTo });
    }
  }, [session?.error, redirectTo]);

  console.log("data session: ", session);

  return {
    session,
    loading: status === "loading",
    authenticated: status === "authenticated",
    user: session?.user,
    accessToken: session?.accessToken,
  };
}

export function useRequireAuth(allowedRoles?: string[]) {
  const { session, user, loading, authenticated } = useAuth({ required: true });
  const { handlePushRoute } = useGlobalLoadingBar();

  useEffect(() => {
    if (loading || !authenticated || !allowedRoles) return;
    if (user?.role && !allowedRoles.includes(user.role)) {
      handlePushRoute("/unauthorized");
    }
  }, [loading, authenticated, user?.role, allowedRoles, handlePushRoute]);

  return { session, user, loading, authenticated };
}
