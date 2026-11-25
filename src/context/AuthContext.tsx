"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { UserSession } from "@/types";

interface AuthContextType {
  user: UserSession | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  loginWithPhone: (phone: string, otp: string, name?: string) => Promise<{ success: boolean; message: string }>;
  quickDemoLogin: (role: "BUYER" | "DEALER_ROHTAK" | "DEALER_DELHI" | "ADMIN") => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.session || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const loginWithPhone = async (phone: string, otp: string, name?: string) => {
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otp, name }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUser(data.user);
        return { success: true, message: "Login successful!" };
      }
      return { success: false, message: data.message || "Invalid OTP" };
    } catch (err: any) {
      return { success: false, message: err.message || "Login failed" };
    }
  };

  const quickDemoLogin = async (role: "BUYER" | "DEALER_ROHTAK" | "DEALER_DELHI" | "ADMIN") => {
    if (process.env.NODE_ENV === "production") {
      console.error("quickDemoLogin is disabled in production.");
      return;
    }
    let phone = "9123456789";
    if (role === "DEALER_ROHTAK") phone = "9888888888";
    if (role === "DEALER_DELHI") phone = "9777777777";
    if (role === "ADMIN") phone = "9999999999";

    const res = await loginWithPhone(phone, "123456");
    if (res.success) {
      window.location.reload();
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.location.href = "/";
  };

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, loginWithPhone, quickDemoLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
