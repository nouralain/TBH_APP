"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, endLocalSession, hasSession, onSessionChange, startSession } from "./api";
import type { Profile } from "./types";

type Auth = {
  /** false until localStorage was read (avoid redirecting during hydration) */
  ready: boolean;
  loggedIn: boolean;
  profile: Profile | null;
  /** call after a successful login: the API has already set the cookies */
  signIn: () => void;
  /** logs out on the server too; `redirectTo` is where protected pages send the user afterwards */
  signOut: (options?: { allDevices?: boolean; redirectTo?: string }) => Promise<void>;
  /** local-only logout (account already deleted) */
  endSession: (redirectTo: string) => void;
  /** set by signOut / endSession: an intentional logout, not an expired session */
  exitTo: string | null;
  reloadProfile: () => Promise<void>;
  setProfile: (profile: Profile) => void;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [exitTo, setExitTo] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      const has = hasSession();
      setLoggedIn(has);
      if (!has) setProfile(null);
    };
    sync();
    setReady(true);
    return onSessionChange(sync);
  }, []);

  const reloadProfile = useCallback(async () => {
    try {
      const { data } = await api<Profile>("/api/users/profile");
      setProfile(data);
    } catch {
      // 401 already ended the session inside api(); other errors keep the last profile
    }
  }, []);

  useEffect(() => {
    if (loggedIn) {
      setExitTo(null);
      reloadProfile();
    }
  }, [loggedIn, reloadProfile]);

  const signIn = useCallback(() => startSession(), []);

  const endSession = useCallback((redirectTo: string) => {
    setExitTo(redirectTo);
    endLocalSession();
  }, []);

  const signOut = useCallback(
    async ({ allDevices = false, redirectTo = "/login" }: { allDevices?: boolean; redirectTo?: string } = {}) => {
      try {
        await api("/api/users/logout", { method: "POST", body: allDevices ? { allDevices: true } : {} });
      } catch {
        // the server session may already be gone; we log out locally anyway.
        // only the server can delete the cookies, so ask it to (best effort)
        await api("/api/auth/clear-session", { method: "POST", auth: false }).catch(() => {});
      }
      endSession(redirectTo);
    },
    [endSession],
  );

  return (
    <AuthContext.Provider value={{ ready, loggedIn, profile, signIn, signOut, endSession, exitTo, reloadProfile, setProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
};
