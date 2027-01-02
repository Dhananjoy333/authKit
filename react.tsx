import React, { createContext, useContext, useEffect, useState } from "react";

export interface User {
  user_id: string;
  email: string;
  username?: string | null;
  image?: string | null;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  avatar?: File | null;
}

export interface Context {
  user: User | null;
  api: string;
  login: (email: string, password: string) => Promise<User>;
  register: ({ name, email, password, avatar }: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<Context | null>(null);

export function AuthProvider({ api, children }: { api: string; children: React.ReactNode }) {
  const [user, setUser] = useState<User | undefined | null>(undefined);

  useEffect(() => {
    fetch(`${api}/me`, { credentials: "include" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setUser(data?.user ?? null))
      .catch(() => setUser(null));
  }, [api]);

  async function login(email: string, password: string) {
    const res = await fetch(`${api}/login`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Login failed");
    setUser(data.user);
    return data.user;
  }

  async function register({ name, email, password, avatar }: RegisterInput) {
    const formData = new FormData();
    if (avatar) formData.append("avatar", avatar);
    formData.append("userData", JSON.stringify({ name, email, password }));
    const res = await fetch(`${api}/register`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Registration failed");
    return data.user;
  }

  async function logout() {
    await fetch(`${api}/logout`, { method: "POST", credentials: "include" });
    setUser(null);
  }

  if (user === undefined) return null;

  return (
    <AuthContext.Provider value={{ user, api, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

export function SignedIn({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return user ? children : null;
}

export function SignedOut({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return !user ? children : null;
}
