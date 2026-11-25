import React from "react";
import Link from "next/link";
import {
  Building2,
  Users2,
  TrendingUp,
  FileCheck2,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  PhoneCall,
  CheckCircle2,
} from "lucide-react";

export default function ForDealersPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-16">
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-100 text-purple-800 text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5 text-purple-600" />
          <span>Automotive Dealership Partnership Network</span>
        </div>
        <h1 className="text-4xl sm:text-5xl font-black text-navy-900 tracking-tight">
          Partner with GroupCar to Sell More Cars in Bulk
        </h1>
        <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
          Cut your showroom customer acquisition cost to zero. Receive pre-vetted batches of 15 to 25 verified buyers with committed booking deposits in your local territory.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="p-8 rounded-3xl bg-white border border-gray-200 shadow-premium space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
            <Users2 className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-black text-navy-900">Pre-Qualified Local Demand</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Every buyer in a GroupCar campaign has paid a non-trivial refundable deposit. No time wasters, tire kickers, or unqualified walk-in haggling.
          </p>
        </div>

        <div className="p-8 rounded-3xl bg-white border border-gray-200 shadow-premium space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
            <TrendingUp className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-black text-navy-900">Clear Inventory Faster</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            Have high factory allocations for specific variants? Launch a targeted group campaign in your city and secure 15-20 deliveries within 30 days.
          </p>
        </div>

        <div className="p-8 rounded-3xl bg-white border border-gray-200 shadow-premium space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-black text-navy-900">100% Dealership Controlled</h3>
          <p className="text-xs text-gray-600 leading-relaxed">
            You set the minimum price quotation, validity, and covered units. Physical delivery, vehicle registration, and final invoice remain completely under your showroom.
          </p>
        </div>
      </div>

      {/* Onboarding Steps */}
      <div className="p-8 sm:p-12 rounded-3xl bg-gray-50 border border-gray-200 space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-black text-navy-900">How Dealerships Join GroupCar</h2>
          <p className="text-xs text-gray-500">Three simple steps to start receiving bulk car orders</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div className="p-5 rounded-2xl bg-white border border-gray-200 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 font-bold flex items-center justify-center">
              1
            </div>
            <h4 className="font-extrabold text-navy-900 text-sm">Submit Dealership Profile</h4>
            <p className="text-gray-600">
              Provide your authorized OEM franchise certificate, showroom location, and primary sales manager details.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-gray-200 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 font-bold flex items-center justify-center">
              2
            </div>
            <h4 className="font-extrabold text-navy-900 text-sm">Quote on Forming Groups</h4>
            <p className="text-gray-600">
              Review live groups in your city on the Dealer Dashboard and submit competitive wholesale pricing based on vehicle allotment.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-gray-200 space-y-2">
            <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 font-bold flex items-center justify-center">
              3
            </div>
            <h4 className="font-extrabold text-navy-900 text-sm">Receive Customer Allotments</h4>
            <p className="text-gray-600">
              When target buyers join, receive customer contact details, invite them for showroom inspection, and complete vehicle registration.
            </p>
          </div>
        </div>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/login"
            className="px-8 py-3.5 bg-navy-900 hover:bg-blue-600 text-white font-extrabold text-xs rounded-xl shadow-md transition"
          >
            Access Dealer Portal Login
          </Link>
          <a
            href="mailto:dealers@groupcar.in"
            className="px-6 py-3.5 border border-gray-300 hover:bg-white text-gray-700 font-bold text-xs rounded-xl transition"
          >
            Contact Dealership Relations Team
          </a>
        </div>
      </div>
    </div>
  );
}
