"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { formatINR } from "@/lib/currency";
import { DealProgressBar } from "@/components/deals/DealProgressBar";
import { DealCountdown } from "@/components/deals/DealCountdown";
import {
  Car,
  Layers,
  Sparkles,
  TrendingDown,
  Clock,
  CheckCircle2,
  AlertCircle,
  Building2,
  Receipt,
  FileCheck,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  MapPin,
  ExternalLink,
} from "lucide-react";

export default function BuyerDashboardPage() {
  const { user } = useAuth();

  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refundReason, setRefundReason] = useState("");
  const [activeRefundBookingId, setActiveRefundBookingId] = useState<string | null>(null);
  const [refundSubmitting, setRefundSubmitting] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchBookings = async () => {
    try {
      const res = await fetch("/api/buyer/bookings");
      const data = await res.json();
      if (data.success && data.bookings) {
        setBookings(data.bookings);
      }
    } catch (err) {
      console.error("Failed to fetch bookings", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, []);

  const handleRequestRefund = async (bookingId: string) => {
    setRefundSubmitting(true);
    setActionMessage(null);
    try {
      const res = await fetch("/api/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, reason: refundReason || "Buyer requested refund on expired/cancelled deal." }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setActionMessage({ type: "success", text: "Refund request submitted! GroupCar admin will process it shortly." });
        setActiveRefundBookingId(null);
        setRefundReason("");
        fetchBookings();
      } else {
        setActionMessage({ type: "error", text: data.message || "Failed to submit refund." });
      }
    } catch (err: any) {
      setActionMessage({ type: "error", text: err.message || "An error occurred." });
    } finally {
      setRefundSubmitting(false);
    }
  };

  if (!user && !loading) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-3xl border border-gray-200 shadow-xl text-center space-y-4">
        <Car className="w-12 h-12 text-navy-900 mx-auto" />
        <h2 className="text-2xl font-black text-navy-900">Sign in to View Dashboard</h2>
        <p className="text-xs text-gray-500">Track your joined group campaigns, booking receipts, and deal statuses.</p>
        <Link
          href="/login?redirect=/dashboard"
          className="inline-block px-6 py-3 bg-navy-900 text-white rounded-xl text-xs font-bold"
        >
          Sign In with Phone OTP
        </Link>
      </div>
    );
  }

  // Calculate overview metrics
  const activeCount = bookings.filter((b) => b.deal.status === "OPEN").length;
  const unlockedCount = bookings.filter((b) => b.deal.status === "UNLOCKED").length;
  const expiredCount = bookings.filter((b) => b.deal.status === "EXPIRED" || b.deal.status === "CANCELLED").length;
  const totalPotentialSavings = bookings
    .filter((b) => b.paymentStatus === "PAID" && (b.deal.status === "OPEN" || b.deal.status === "UNLOCKED"))
    .reduce((sum, b) => sum + (b.deal.savings || 0), 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Buyer Portal</span>
          <h1 className="text-3xl font-black text-navy-900 tracking-tight">
            Welcome back, {user?.name || "Buyer"}
          </h1>
          <p className="text-xs text-gray-500">
            Registered Mobile: +91 {user?.phone} • Manage your collective automotive orders
          </p>
        </div>

        <Link
          href="/deals"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 hover:bg-blue-600 text-white rounded-xl text-xs font-bold shadow-sm transition self-start sm:self-auto"
        >
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>Explore More Deals</span>
        </Link>
      </div>

      {actionMessage && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-2 ${
            actionMessage.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {actionMessage.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{actionMessage.text}</span>
        </div>
      )}

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-gray-500 font-bold uppercase">
            <span>Active Deals</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-black text-navy-900">{activeCount}</div>
          <p className="text-[11px] text-gray-400">Campaigns currently forming</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-emerald-700 font-bold uppercase">
            <span>Unlocked Deals</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-emerald-600">{unlockedCount}</div>
          <p className="text-[11px] text-gray-400">Target reached, ready for delivery</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between text-xs text-rose-700 font-bold uppercase">
            <span>Expired / Closed</span>
            <Clock className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-3xl font-black text-navy-900">{expiredCount}</div>
          <p className="text-[11px] text-gray-400">Eligible for 100% refund</p>
        </div>

        <div className="p-5 rounded-2xl bg-gradient-to-br from-navy-950 to-navy-900 text-white shadow-md space-y-2">
          <div className="flex items-center justify-between text-xs text-gray-300 font-bold uppercase">
            <span>Total Potential Savings</span>
            <TrendingDown className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-400">
            {formatINR(totalPotentialSavings)}
          </div>
          <p className="text-[11px] text-gray-400">Across active & unlocked deals</p>
        </div>
      </div>

      {/* MY DEALS LIST */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-extrabold text-navy-900">My Joined Group Deals</h2>
          <span className="text-xs text-gray-500 font-semibold">{bookings.length} Bookings Total</span>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-gray-200 animate-pulse" />
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-gray-200 space-y-4">
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <Car className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-navy-900">You haven't joined any group deals yet</h3>
            <p className="text-xs text-gray-500 max-w-md mx-auto">
              Browse available car deals in your city, pool with fellow buyers, and save up to ₹1,00,000 on your next car.
            </p>
            <Link
              href="/deals"
              className="inline-block px-6 py-3 bg-navy-900 text-white rounded-xl text-xs font-bold hover:bg-blue-600 transition"
            >
              Browse Active Deals
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {bookings.map((booking) => {
              const deal = booking.deal;
              const isDealUnlocked = deal.status === "UNLOCKED";
              const isDealExpired = deal.status === "EXPIRED" || deal.status === "CANCELLED";
              const isRefunded =
                booking.paymentStatus === "REFUNDED" || booking.refund?.status === "REFUNDED";
              const isRefundFailed = !isRefunded && booking.refund?.status === "REFUND_FAILED";
              const isRefundProcessing =
                !isRefunded &&
                !isRefundFailed &&
                (booking.paymentStatus === "REFUND_PROCESSING" || booking.refund?.status === "REFUND_PROCESSING");
              const isRefundRequested =
                !isRefunded &&
                !isRefundFailed &&
                !isRefundProcessing &&
                (booking.paymentStatus === "REFUND_REQUESTED" || booking.refund?.status === "REFUND_REQUESTED");
              const inPriceChangeWindow =
                booking.paymentStatus === "PAID" &&
                Boolean(booking.priceChangeRefundUntil) &&
                new Date(booking.priceChangeRefundUntil) >= new Date();
              const isRefundEligible =
                booking.paymentStatus === "REFUND_ELIGIBLE" ||
                (isDealExpired && booking.paymentStatus === "PAID") ||
                inPriceChangeWindow;
              const showRefundArea =
                isDealExpired ||
                isRefundEligible ||
                isRefundRequested ||
                isRefundProcessing ||
                isRefundFailed ||
                isRefunded;

              return (
                <div
                  key={booking.id}
                  className="p-6 rounded-3xl bg-white border border-gray-200 shadow-sm hover:shadow-md transition space-y-5"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    {/* Car Image + Details */}
                    <div className="flex items-start gap-4">
                      <div className="relative w-28 h-20 rounded-xl overflow-hidden bg-gray-100 shrink-0 border border-gray-200">
                        <Image
                          src={deal.car.imageUrl}
                          alt={deal.car.model}
                          fill
                          sizes="112px"
                          className="object-cover"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-gray-100 text-gray-700 px-2 py-0.5 rounded">
                            {deal.car.brand?.name}
                          </span>
                          <span className="flex items-center gap-1 text-[11px] font-bold text-blue-600">
                            <MapPin className="w-3 h-3" />
                            {deal.city.name}
                          </span>
                        </div>

                        <h3 className="text-lg font-extrabold text-navy-900">{deal.car.model}</h3>
                        <p className="text-xs text-gray-500">{deal.car.variant}</p>
                      </div>
                    </div>

                    {/* Status Badge */}
                    <div className="flex items-center gap-2 self-start">
                      {isDealUnlocked ? (
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Deal Unlocked</span>
                        </span>
                      ) : isDealExpired ? (
                        <span className="px-3 py-1 bg-rose-100 text-rose-800 text-xs font-bold rounded-full flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                          <span>Campaign Ended</span>
                        </span>
                      ) : (
                        <span className="px-3 py-1 bg-blue-100 text-blue-800 text-xs font-bold rounded-full flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-blue-600" />
                          <span>Group Forming</span>
                        </span>
                      )}

                      <Link
                        href={`/deals/${deal.id}`}
                        className="p-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-gray-600 transition"
                        title="View deal page"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>

                  {/* Pricing & Progress Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-gray-100 text-xs">
                    {/* Column 1: Financials */}
                    <div className="space-y-1.5 p-3.5 rounded-xl bg-gray-50 border border-gray-200/60">
                      <div className="text-[10px] uppercase font-bold text-gray-400">Booking Summary</div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Deposit Paid:</span>
                        <span className="font-extrabold text-navy-900">{formatINR(booking.amountPaid)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Target Group Price:</span>
                        <span className="font-extrabold text-navy-900">{formatINR(deal.groupPrice)}</span>
                      </div>
                      <div className="flex justify-between text-savings-dark font-bold">
                        <span>Your Group Savings:</span>
                        <span>{formatINR(deal.savings)}</span>
                      </div>
                    </div>

                    {/* Column 2: Dealership & Receipt */}
                    <div className="space-y-1.5 p-3.5 rounded-xl bg-gray-50 border border-gray-200/60">
                      <div className="text-[10px] uppercase font-bold text-gray-400">Showroom Details</div>
                      <div className="font-bold text-gray-800 line-clamp-1">{deal.dealer.showroomName}</div>
                      <div className="text-gray-500 line-clamp-1">{deal.dealer.address}</div>
                      <div className="text-gray-500 text-[11px] pt-0.5">
                        Payment Ref: <span className="font-mono text-gray-700">{booking.razorpayPaymentId || "Verified"}</span>
                      </div>
                    </div>

                    {/* Column 3: Campaign Progress */}
                    <div className="space-y-2 p-3.5 rounded-xl bg-gray-50 border border-gray-200/60">
                      <div className="text-[10px] uppercase font-bold text-gray-400">Target Achievement</div>
                      <DealProgressBar
                        joinedCount={deal.joinedCount}
                        targetBuyers={deal.targetBuyers}
                        status={deal.status}
                        size="sm"
                      />
                    </div>
                  </div>

                  {/* Unlocked Deal Purchase Instructions */}
                  {isDealUnlocked && (
                    <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-2">
                      <div className="font-extrabold text-emerald-900 flex items-center gap-1.5 text-sm">
                        <ShieldCheck className="w-4 h-4 text-emerald-700" />
                        <span>Next Step: Complete Purchase at Authorized Dealership</span>
                      </div>
                      <p className="text-emerald-800 leading-relaxed">
                        This group deal has officially achieved its target of {deal.targetBuyers} verified buyers! Your booking record has been shared with <strong>{deal.dealer.showroomName}</strong>. Show your booking confirmation receipt below when visiting the showroom to finalize your color selection, physical inspection, remaining payment, and registration.
                      </p>
                    </div>
                  )}

                  {/* Refund Workflow Area */}
                  {showRefundArea && (
                    <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="font-extrabold text-amber-900 flex items-center gap-1.5">
                          <AlertCircle className="w-4 h-4 text-amber-700" />
                          <span>
                            {inPriceChangeWindow ? "Price Increase Refund Option" : "100% Refund Available"}
                          </span>
                        </div>
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-200/80 text-amber-900">
                          {isRefunded
                            ? "REFUNDED"
                            : isRefundFailed
                            ? "RETRYING"
                            : isRefundRequested || isRefundProcessing
                            ? "PROCESSING"
                            : "REFUND ELIGIBLE"}
                        </span>
                      </div>

                      {inPriceChangeWindow ? (
                        <p className="text-amber-900 font-semibold leading-relaxed">
                          The price changed. You can request a full refund until{" "}
                          {new Date(booking.priceChangeRefundUntil).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                          .
                        </p>
                      ) : (
                        <p className="text-amber-800 leading-relaxed">
                          {isDealExpired
                            ? `This campaign ended without reaching the required buyer count. In accordance with GroupCar's buyer safety guarantee, your deposit of ${formatINR(booking.amountPaid)} is eligible for a full refund without any cancellation deductions.`
                            : `Your booking deposit of ${formatINR(booking.amountPaid)} is eligible for a full refund without any cancellation deductions.`}
                        </p>
                      )}

                      {isRefunded ? (
                        <div className="p-2.5 rounded-xl bg-white border border-emerald-200 text-emerald-800 font-bold flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>
                            Refund completed to your original payment method. Ref:{" "}
                            <span className="font-mono">{booking.refund?.providerRefundId || "PROCESSED"}</span>
                          </span>
                        </div>
                      ) : isRefundFailed ? (
                        <div className="p-2.5 rounded-xl bg-white border border-rose-300 text-rose-800 font-semibold">
                          Refund failed, we are retrying
                        </div>
                      ) : isRefundRequested || isRefundProcessing ? (
                        <div className="p-2.5 rounded-xl bg-white border border-amber-300 text-amber-800 font-medium">
                          Your refund request has been received and is being processed by GroupCar operations.
                        </div>
                      ) : (
                        <div>
                          {activeRefundBookingId === booking.id ? (
                            <div className="space-y-2 pt-2">
                              <input
                                type="text"
                                placeholder="Reason for refund (optional)"
                                value={refundReason}
                                onChange={(e) => setRefundReason(e.target.value)}
                                className="w-full px-3 py-2 bg-white border border-amber-300 rounded-xl text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleRequestRefund(booking.id)}
                                  disabled={refundSubmitting}
                                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition disabled:opacity-50"
                                >
                                  {refundSubmitting ? "Submitting..." : "Confirm & Submit Refund Request"}
                                </button>
                                <button
                                  onClick={() => setActiveRefundBookingId(null)}
                                  className="px-3 py-2 text-gray-600 hover:text-gray-900 text-xs font-semibold"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => setActiveRefundBookingId(booking.id)}
                              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition"
                            >
                              Request Immediate Refund ({formatINR(booking.amountPaid)})
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Duplicate / Excess Payment Refund Status */}
                  {Array.isArray(booking.excessPayments) && booking.excessPayments.length > 0 && (
                    <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs space-y-1.5">
                      <div className="font-bold text-navy-900">Duplicate Payment Refund Status</div>
                      {booking.excessPayments.map((ep: any) => (
                        <div key={ep.id} className="flex items-center justify-between text-gray-700">
                          <span>
                            Extra charge ({formatINR(ep.amount)}) • Ref:{" "}
                            <span className="font-mono">{ep.providerPaymentId}</span>
                          </span>
                          <span className="font-bold">
                            {ep.status === "REFUNDED"
                              ? `Refunded (${ep.providerRefundId || "Done"})`
                              : ep.status === "REFUND_FAILED"
                              ? "Refund failed, we are retrying"
                              : "Queued for refund"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
