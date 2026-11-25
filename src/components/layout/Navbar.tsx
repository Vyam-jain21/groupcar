"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useCity } from "@/context/CityContext";
import {
  Car,
  MapPin,
  ChevronDown,
  User,
  LogOut,
  LayoutDashboard,
  ShieldAlert,
  Building2,
  Sparkles,
  Menu,
  X,
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const { user, logout, quickDemoLogin } = useAuth();
  const { selectedCity, setIsCityModalOpen } = useCity();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: "Home", href: "/" },
    { label: "Explore Deals", href: "/deals" },
    { label: "How It Works", href: "/how-it-works" },
    { label: "For Dealers", href: "/for-dealers" },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-gray-200 shadow-sm">
      {/* Top Banner Notice */}
      {process.env.NODE_ENV !== "production" && (
        <div className="bg-navy-900 text-white text-[11px] py-1 px-4 text-center font-medium tracking-wide flex items-center justify-center gap-2">
          <span className="bg-savings-600 text-white px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider">
            Demo Environment
          </span>
          <span>
            Sample verified dealerships & group campaigns in Rohtak & Delhi NCR. OTP code is logged in console & preset to <strong>123456</strong>.
          </span>
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-10 h-10 rounded-xl bg-navy-900 flex items-center justify-center text-white shadow-md shadow-navy-900/20 group-hover:bg-blue-600 transition">
              <Car className="w-6 h-6" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-extrabold tracking-tight text-navy-900">
                  Group<span className="text-blue-600">Car</span>
                </span>
                <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 bg-blue-100 text-blue-700 rounded">
                  India
                </span>
              </div>
              <span className="text-[9px] text-gray-500 font-medium -mt-1 tracking-wider uppercase">
                Buy Together. Save Together.
              </span>
            </div>
          </Link>

          {/* Center Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                    isActive
                      ? "text-blue-600 bg-blue-50/80"
                      : "text-gray-600 hover:text-navy-900 hover:bg-gray-100/60"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Action Tools */}
        <div className="hidden md:flex items-center gap-3">
          {/* City Selector Pill */}
          <button
            onClick={() => setIsCityModalOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-300 bg-gray-50 hover:bg-gray-100 text-gray-700 text-xs font-semibold shadow-xs transition"
          >
            <MapPin className="w-3.5 h-3.5 text-blue-600" />
            <span>{selectedCity ? selectedCity.name : "Select City"}</span>
            <ChevronDown className="w-3 h-3 text-gray-400" />
          </button>

          {/* Quick Role Switcher for Evaluators (Disabled in production) */}
          {process.env.NODE_ENV !== "production" && (
            <div className="relative">
              <button
                onClick={() => setDemoMenuOpen(!demoMenuOpen)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition"
                title="Fast switch between roles for demo"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Switch Role</span>
                <ChevronDown className="w-3 h-3 text-amber-700" />
              </button>

              {demoMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-2 z-50 animate-in fade-in slide-in-from-top-1"
                  onMouseLeave={() => setDemoMenuOpen(false)}
                >
                  <div className="px-3 py-1 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    Quick Demo Sign-In
                  </div>
                  <button
                    onClick={() => {
                      quickDemoLogin("BUYER");
                      setDemoMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center justify-between"
                  >
                    <span>Buyer (Rahul Verma)</span>
                    <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 rounded">Buyer</span>
                  </button>
                  <button
                    onClick={() => {
                      quickDemoLogin("DEALER_ROHTAK");
                      setDemoMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center justify-between"
                  >
                    <span>Rohtak Tata Dealer</span>
                    <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 rounded">Dealer</span>
                  </button>
                  <button
                    onClick={() => {
                      quickDemoLogin("DEALER_DELHI");
                      setDemoMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center justify-between"
                  >
                    <span>Delhi Hyundai Dealer</span>
                    <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 rounded">Dealer</span>
                  </button>
                  <button
                    onClick={() => {
                      quickDemoLogin("ADMIN");
                      setDemoMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 flex items-center justify-between"
                  >
                    <span>Platform Admin</span>
                    <span className="text-[10px] bg-red-100 text-red-800 px-1.5 rounded font-bold">Admin</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* User Session / Login Button */}
          {user ? (
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 shadow-xs transition"
              >
                <div className="w-7 h-7 rounded-lg bg-navy-900 text-white flex items-center justify-center font-bold text-xs">
                  {user.name.charAt(0)}
                </div>
                <div className="text-left hidden lg:block">
                  <div className="text-xs font-bold text-gray-900 leading-tight">{user.name}</div>
                  <div className="text-[10px] text-blue-600 font-semibold">{user.role}</div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>

              {profileDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-gray-200 py-1.5 z-50 animate-in fade-in"
                  onMouseLeave={() => setProfileDropdownOpen(false)}
                >
                  <div className="px-3 py-2 border-b border-gray-100">
                    <div className="text-xs font-bold text-gray-900">{user.name}</div>
                    <div className="text-[11px] text-gray-500">+91 {user.phone}</div>
                  </div>

                  {user.role === "BUYER" && (
                    <Link
                      href="/dashboard"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      <LayoutDashboard className="w-4 h-4 text-blue-600" />
                      <span>My Deals & Bookings</span>
                    </Link>
                  )}

                  {user.role === "DEALER" && (
                    <Link
                      href="/dealer/dashboard"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      <Building2 className="w-4 h-4 text-purple-600" />
                      <span>Dealer Portal</span>
                    </Link>
                  )}

                  {user.role === "ADMIN" && (
                    <Link
                      href="/admin"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <ShieldAlert className="w-4 h-4 text-red-600" />
                      <span>Admin Control Panel</span>
                    </Link>
                  )}

                  <div className="border-t border-gray-100 my-1" />

                  <button
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-gray-600 hover:text-red-600 hover:bg-gray-50"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-700 hover:text-navy-900 hover:bg-gray-100 transition"
              >
                Log In
              </Link>
              <Link
                href="/login?tab=signup"
                className="px-4 py-2 rounded-xl text-xs font-bold bg-navy-900 hover:bg-blue-600 text-white shadow-sm transition"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu toggle */}
        <div className="flex md:hidden items-center gap-2">
          <button
            onClick={() => setIsCityModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-gray-200 text-xs font-semibold text-gray-700"
          >
            <MapPin className="w-3 h-3 text-blue-600" />
            <span>{selectedCity?.name || "City"}</span>
          </button>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-gray-600 hover:text-gray-900"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 py-4 space-y-3">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block text-sm font-semibold text-gray-700 py-1.5"
            >
              {link.label}
            </Link>
          ))}
          <div className="border-t border-gray-100 pt-3">
            {user ? (
              <div className="space-y-2">
                <div className="text-xs font-bold text-gray-900">{user.name} ({user.role})</div>
                <Link
                  href={user.role === "ADMIN" ? "/admin" : user.role === "DEALER" ? "/dealer/dashboard" : "/dashboard"}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block text-xs font-semibold text-blue-600"
                >
                  Go to {user.role === "ADMIN" ? "Admin" : user.role === "DEALER" ? "Dealer" : "Buyer"} Dashboard
                </Link>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  className="text-xs text-red-600 font-semibold"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="block text-center w-full py-2 bg-navy-900 text-white rounded-xl text-xs font-bold"
              >
                Log In with Phone OTP
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
