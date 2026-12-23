import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, readToken, writeToken } from "./api";
import type { User } from "./types";

type Session = {
  ready: boolean;
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (body: Record<string, string>) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (user: User | null) => void;
};

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  async function refresh() {
    const token = await readToken();
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const data = await api<{ user: User }>("/api/mobile/auth/me");
      setUser(data.user);
    } catch {
      await writeToken(null);
      setUser(null);
    }
  }

  useEffect(() => {
    refresh().finally(() => setReady(true));
  }, []);

  const value = useMemo<Session>(
    () => ({
      ready,
      user,
      setUser,
      refresh,
      async signIn(email, password) {
        const data = await api<{ token: string; user: User }>("/api/mobile/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        await writeToken(data.token);
        setUser(data.user);
      },
      async signUp(body) {
        const data = await api<{ token: string; user: User }>("/api/mobile/auth/signup", {
          method: "POST",
          body: JSON.stringify(body),
        });
        await writeToken(data.token);
        setUser(data.user);
      },
      async signOut() {
        try {
          await api("/api/mobile/auth/logout", { method: "POST" });
        } finally {
          await writeToken(null);
          setUser(null);
        }
      },
    }),
    [ready, user],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Session is missing.");
  return value;
}
