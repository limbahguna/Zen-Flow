import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import supabase from "../lib/supabase";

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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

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

  return (
    <AuthContext.Provider value={{ session, user, loading, signIn, signUp, signOut }}>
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
