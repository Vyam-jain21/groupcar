"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  Car,
  Phone,
  ShieldCheck,
  ArrowRight,
  Loader2,
  Sparkles,
  KeyRound,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "/dashboard";

  const { loginWithPhone, quickDemoLogin } = useAuth();

  const [step, setStep] = useState<"PHONE" | "OTP">("PHONE");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Send OTP handler
  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setError("Please enter a valid 10-digit Indian mobile number.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: cleanPhone }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not send OTP.");
      }

      setStep("OTP");
      if (data.devOtp && process.env.NODE_ENV !== "production") {
        setDevOtpHint(data.devOtp);
      }
      setSuccessMsg(
        process.env.NODE_ENV !== "production"
          ? "Verification OTP sent! Check console or use code 123456."
          : "Verification OTP sent! Please check your mobile phone."
      );
    } catch (err: any) {
      setError(err.message || "Failed to send OTP.");
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP handler
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length < 6) {
      setError("Please enter the 6-digit OTP code.");
      return;
    }

    setLoading(true);
    setError(null);

    const result = await loginWithPhone(phone, otp, name);
    if (result.success) {
      router.push(redirectUrl);
    } else {
      setError(result.message);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-8 rounded-3xl border border-gray-200 shadow-xl">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-navy-900 text-white flex items-center justify-center mx-auto shadow-md">
            <Car className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-black text-navy-900 tracking-tight">
            Welcome to Group<span className="text-blue-600">Car</span>
          </h2>
          <p className="text-xs text-gray-500">
            Sign in with your mobile number to browse, join and manage group deals
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* STEP 1: PHONE NUMBER */}
        {step === "PHONE" ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                Mobile Number
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 font-bold text-xs">
                  +91
                </div>
                <input
                  type="tel"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
                  placeholder="98765 43210"
                  required
                  className="w-full pl-12 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                Full Name (Optional for first-time login)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rahul Verma"
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-sm font-semibold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
              />
            </div>

            <button
              type="submit"
              disabled={loading || phone.length !== 10}
              className="w-full py-3.5 bg-navy-900 hover:bg-blue-600 disabled:opacity-60 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating OTP...</span>
                </>
              ) : (
                <>
                  <span>Send Verification Code</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        ) : (
          /* STEP 2: OTP VERIFICATION */
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="text-center pb-1">
              <span className="text-xs text-gray-500">
                Code sent to <strong className="text-navy-900">+91 {phone}</strong>
              </span>
              <button
                type="button"
                onClick={() => setStep("PHONE")}
                className="text-xs text-blue-600 font-bold ml-2 hover:underline"
              >
                Change
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider text-center">
                Enter 6-Digit OTP
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder={process.env.NODE_ENV !== "production" ? "123456" : "••••••"}
                autoFocus
                required
                className="w-full text-center tracking-[0.5em] text-2xl font-black py-3 bg-gray-50 border border-gray-200 rounded-xl text-navy-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition"
              />
            </div>

            {process.env.NODE_ENV !== "production" && devOtpHint && (
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-center text-xs text-blue-800">
                <strong>Development Code:</strong> <span className="font-mono font-bold text-blue-900">{devOtpHint}</span> (or demo code <strong>123456</strong>)
              </div>
            )}

            <button
              type="submit"
              disabled={loading || otp.length < 6}
              className="w-full py-3.5 bg-navy-900 hover:bg-blue-600 disabled:opacity-60 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <span>Verify & Log In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}

        {/* 1-Click Demo Login Shortcuts (Disabled in production) */}
        {process.env.NODE_ENV !== "production" && (
          <div className="pt-6 border-t border-gray-200 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-gray-400 uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Instant Demo Accounts</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => quickDemoLogin("BUYER")}
                className="p-2.5 rounded-xl border border-gray-200 hover:border-blue-500 hover:bg-blue-50/50 text-left transition"
              >
                <div className="font-bold text-gray-800">Rahul Verma</div>
                <div className="text-[10px] text-blue-600 font-medium">Buyer (Demo)</div>
              </button>

              <button
                type="button"
                onClick={() => quickDemoLogin("DEALER_ROHTAK")}
                className="p-2.5 rounded-xl border border-gray-200 hover:border-purple-500 hover:bg-purple-50/50 text-left transition"
              >
                <div className="font-bold text-gray-800">Tata Rohtak</div>
                <div className="text-[10px] text-purple-600 font-medium">Dealer Showroom</div>
              </button>

              <button
                type="button"
                onClick={() => quickDemoLogin("DEALER_DELHI")}
                className="p-2.5 rounded-xl border border-gray-200 hover:border-purple-500 hover:bg-purple-50/50 text-left transition"
              >
                <div className="font-bold text-gray-800">Hyundai Delhi</div>
                <div className="text-[10px] text-purple-600 font-medium">Dealer Showroom</div>
              </button>

              <button
                type="button"
                onClick={() => quickDemoLogin("ADMIN")}
                className="p-2.5 rounded-xl border border-red-200 hover:bg-red-50 text-left transition"
              >
                <div className="font-bold text-red-900">Platform Admin</div>
                <div className="text-[10px] text-red-600 font-medium">Operations</div>
              </button>
            </div>
          </div>
        )}

        <div className="text-center">
          <p className="text-[11px] text-gray-400">
            By signing in, you agree to GroupCar's Terms of Service and Privacy Policy.
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs">Loading login portal...</div>}>
      <LoginContent />
    </Suspense>
  );
}
