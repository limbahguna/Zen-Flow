import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import supabase from "../lib/supabase";
import {
  GUEST_MODE_EVENT,
  disableGuestMode,
  enableGuestMode,
  isGuestModeEnabled,
} from "../lib/guestMode";

export type SignUpOutcome = "signed_in" | "confirmation_required" | "already_registered";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error: any; outcome?: SignUpOutcome }>;
  signOut: () => Promise<{ error: any }>;
  /** True when nobody is signed in and the user chose "Continue without an account". */
  isGuest: boolean;
  continueAsGuest: () => void;
  leaveGuestMode: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestFlag, setGuestFlag] = useState<boolean>(() => isGuestModeEnabled());

  useEffect(() => {
    const refresh = () => setGuestFlag(isGuestModeEnabled());
    window.addEventListener(GUEST_MODE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(GUEST_MODE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    // Use onAuthStateChange as the single source of truth for initial session.
    // Supabase always fires this once on mount — with INITIAL_SESSION (existing
    // storage session or null) or SIGNED_IN (OAuth hash token detected and
    // exchanged). Relying solely on this event prevents a race where
    // getSession() returns null before the hash is processed, causing a
    // premature redirect to /auth.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      // Signing in ends guest mode; guest entries stay on the device until imported.
      if (session?.user && isGuestModeEnabled()) disableGuestMode();
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: "https://kindease.app/auth",
      },
    });
    if (error) return { error };
    if (Array.isArray(data.user?.identities) && data.user.identities.length === 0) {
      return { error: null, outcome: "already_registered" as const };
    }
    if (!data.session) {
      return { error: null, outcome: "confirmation_required" as const };
    }
    return { error: null, outcome: "signed_in" as const };
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    return { error };
  };

  const continueAsGuest = () => {
    enableGuestMode();
    setGuestFlag(true);
  };

  const leaveGuestMode = () => {
    disableGuestMode();
    setGuestFlag(false);
  };

  const isGuest = !user && guestFlag;

  return (
    <AuthContext.Provider
      value={{ session, user, loading, signIn, signUp, signOut, isGuest, continueAsGuest, leaveGuestMode }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
