"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LoginScreen } from "@/components/auth/LoginScreen";
import Loading from "@/app/loading";

interface AuthGateProps {
  children: React.ReactNode;
}

export function AuthGate({ children }: AuthGateProps) {
  const router = useRouter();
  const pathname = usePathname();
  // null = loading, false = not authed, true = authed
  const [authed, setAuthed] = useState<boolean | null>(null);

  const isPublicRoute = pathname?.startsWith("/create-workspace");

  useEffect(() => {
    const isAuth = localStorage.getItem("site_auth") === "true";
    setAuthed(isAuth);

    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      if (response.status === 401) {
        const url =
          typeof args[0] === "string" ? args[0] : (args[0] as Request).url;
        if (!url.includes("/api/auth") && !url.includes("/api/workspaces")) {
          localStorage.removeItem("site_auth");
          localStorage.removeItem("site_role");
          localStorage.removeItem("site_custom_workspace");
          localStorage.removeItem("site_workspace_name");
          setAuthed(false);
        }
      }
      return response;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  if (isPublicRoute) {
    return <>{children}</>;
  }

  if (authed === null) {
    return <Loading />;
  }

  if (!authed) {
    return (
      <LoginScreen
        onSuccess={() => {
          setAuthed(true);
          router.refresh();
        }}
      />
    );
  }

  return <>{children}</>;
}
