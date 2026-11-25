import React from "react";
import Link from "next/link";
import {
  Users,
  ShieldCheck,
  TrendingDown,
  Building2,
  FileCheck2,
  CreditCard,
  ArrowRight,
  Sparkles,
  HelpCircle,
} from "lucide-react";

export default function HowItWorksPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      {/* Hero Banner */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          <span>The Future of Buying New Cars in India</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-black text-navy-900 tracking-tight">
          How GroupCar Works
        </h1>
        <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
          Instead of negotiating alone against authorized showrooms, we aggregate verified buyers looking for the same car in the same city to unlock wholesale dealership pricing.
        </p>
      </div>

      {/* Detailed Steps */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="p-8 rounded-3xl bg-white border border-gray-200 shadow-premium space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-black text-2xl">
            01
          </div>
          <h3 className="text-xl font-black text-navy-900">Choose Car & Join Group</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Browse live deals in your city (e.g. Rohtak, Delhi). Select the car variant you want and place a ₹5,000 security deposit. This proves genuine purchase intent to dealerships.
          </p>
          <div className="pt-2 text-xs text-blue-700 font-semibold bg-blue-50/60 p-2.5 rounded-xl">
            🔒 100% Refundable if group target is not reached.
          </div>
        </div>

        <div className="p-8 rounded-3xl bg-white border border-gray-200 shadow-premium space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-black text-2xl">
            02
          </div>
          <h3 className="text-xl font-black text-navy-900">Group Unlocks Price</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            As more buyers in your city join, the target threshold (e.g. 15 or 20 buyers) is reached. The deal transactionally unlocks, and the authorized dealership issues the confirmed group quotation.
          </p>
          <div className="pt-2 text-xs text-emerald-800 font-semibold bg-emerald-50/60 p-2.5 rounded-xl">
            🎯 Average customer savings of ₹50,000 to ₹1,00,000.
          </div>
        </div>

        <div className="p-8 rounded-3xl bg-white border border-gray-200 shadow-premium space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-navy-900 text-white flex items-center justify-center font-black text-2xl">
            03
          </div>
          <h3 className="text-xl font-black text-navy-900">Direct Showroom Delivery</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Visit the authorized showroom in your city. Show your GroupCar booking confirmation, select your color, finalize paperwork, pay the remaining vehicle balance directly to the dealership, and drive home your new car!
          </p>
          <div className="pt-2 text-xs text-navy-900 font-semibold bg-gray-100 p-2.5 rounded-xl">
            🚗 Direct manufacturer warranty & state RTO registration.
          </div>
        </div>
      </div>

      {/* Important Principles */}
      <div className="p-8 sm:p-10 rounded-3xl bg-navy-900 text-white space-y-6">
        <h2 className="text-2xl font-black">Core GroupCar Consumer Guarantees</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-gray-300">
          <div className="flex gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <strong className="text-white block text-sm mb-1">Zero Financial Risk</strong>
              Your ₹5,000 booking deposit is held in a secure payment escrow. If a campaign does not meet the buyer threshold before the deadline, you receive an immediate 100% refund without deduction.
            </div>
          </div>

          <div className="flex gap-3">
            <Building2 className="w-5 h-5 text-blue-400 shrink-0" />
            <div>
              <strong className="text-white block text-sm mb-1">Authorized Dealerships Exclusively</strong>
              GroupCar does not own, inventory, or broker vehicles. All vehicle invoicing, delivery, and warranty coverage are provided directly by authorized dealer principals.
            </div>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="text-center pt-4">
        <Link
          href="/deals"
          className="inline-flex items-center gap-2 px-8 py-4 bg-navy-900 hover:bg-blue-600 text-white font-extrabold text-sm rounded-2xl shadow-xl transition"
        >
          <span>Find Active Deals in Your City</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
