import React from "react";
import Link from "next/link";
import { Car, ShieldCheck, HeartHandshake, PhoneCall, Mail } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-navy-900 text-gray-300 pt-14 pb-10 border-t border-navy-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-navy-800">
          {/* Brand info */}
          <div className="space-y-4 md:col-span-1">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white">
                <Car className="w-6 h-6" />
              </div>
              <span className="text-2xl font-extrabold tracking-tight text-white">
                Group<span className="text-blue-400">Car</span>
              </span>
            </div>
            <p className="text-xs text-gray-400 leading-relaxed">
              India's premier automotive group-buying platform. Bringing buyers in the same city together to unlock negotiated dealership prices.
            </p>
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold bg-emerald-950/40 p-2.5 rounded-lg border border-emerald-900/50">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>100% Refundable Booking Deposits</span>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white tracking-wider uppercase">Marketplace</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/deals" className="hover:text-white transition">
                  Explore Live Deals
                </Link>
              </li>
              <li>
                <Link href="/deals?status=UNLOCKED" className="hover:text-white transition">
                  Unlocked Deals
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-white transition">
                  How GroupCar Works
                </Link>
              </li>
              <li>
                <Link href="/for-dealers" className="hover:text-white transition">
                  Dealership Partnerships
                </Link>
              </li>
            </ul>
          </div>

          {/* Active Cities */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white tracking-wider uppercase">Active Cities</h4>
            <ul className="space-y-2 text-xs">
              <li className="flex items-center justify-between">
                <span>Rohtak, Haryana</span>
                <span className="text-[10px] bg-blue-900/60 text-blue-300 px-1.5 py-0.5 rounded">Active</span>
              </li>
              <li className="flex items-center justify-between">
                <span>Delhi, Delhi NCR</span>
                <span className="text-[10px] bg-blue-900/60 text-blue-300 px-1.5 py-0.5 rounded">Active</span>
              </li>
              <li className="flex items-center justify-between">
                <span>Gurugram, Haryana</span>
                <span className="text-[10px] bg-emerald-900/60 text-emerald-300 px-1.5 py-0.5 rounded">Launching</span>
              </li>
              <li className="flex items-center justify-between text-gray-500">
                <span>Noida, UP</span>
                <span className="text-[10px] bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded">Coming Soon</span>
              </li>
            </ul>
          </div>

          {/* Compliance & Support */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-white tracking-wider uppercase">Support & Trust</h4>
            <div className="space-y-2 text-xs text-gray-400">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-blue-400" />
                <span>support@groupcar.in</span>
              </div>
              <div className="flex items-center gap-2">
                <PhoneCall className="w-3.5 h-3.5 text-blue-400" />
                <span>+91 99999 99999 (Mon-Sat 10am-7pm)</span>
              </div>
              <div className="flex items-center gap-2">
                <HeartHandshake className="w-3.5 h-3.5 text-blue-400" />
                <span>Authorized Dealership Network</span>
              </div>
            </div>
          </div>
        </div>

        {/* Mandatory Regulatory & Business Disclaimer */}
        <div className="py-6 border-b border-navy-800/80 text-[11px] text-gray-400 leading-relaxed space-y-2">
          <p>
            <strong className="text-gray-200">Important Business Principle:</strong> GroupCar is a marketplace technology platform and group-buying facilitator. GroupCar does not sell, hold inventory, broker or own motor vehicles. Customers complete the actual vehicle purchase, invoicing, remaining balance payment, state RTO registration, insurance issuance and physical delivery directly with the authorized brand dealership.
          </p>
          <p>
            <strong className="text-gray-200">Price Confirmation Notice:</strong> Displayed indicative group prices are subject to written dealership quotation confirmation. Booking amounts (e.g. ₹5,000) collected on GroupCar represent fully refundable campaign security deposits held subject to campaign achievement.
          </p>
          <p>
            <strong className="text-amber-400">DEMO ENVIRONMENT NOTICE:</strong> This application is running with realistic Indian sample data for evaluation and demonstration purposes. All car deals, showroom quotations and numbers are simulated.
          </p>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500">
          <p>© {new Date().getFullYear()} GroupCar Technologies India Private Limited. All rights reserved.</p>
          <div className="flex items-center gap-4 mt-3 sm:mt-0">
            <span>Privacy Policy</span>
            <span>•</span>
            <span>Terms of Service</span>
            <span>•</span>
            <span>Refund & Cancellation Policy</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
