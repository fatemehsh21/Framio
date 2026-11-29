"use client";

import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";

export function RefreshSession() {
  useEffect(() => {
    // The browser receives the renewed cookie from the auth route handler.
    void authClient.getSession({ fetchOptions: { method: "POST" } }).catch(() => {
      // A later page render can retry while the original session is still valid.
    });
  }, []);

  return null;
}
