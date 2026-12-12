"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { formatINR } from "@/lib/currency";
import {
  X,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Lock,
  CreditCard,
  Building2,
  Info,
} from "lucide-react";

interface JoinDealModalProps {
  isOpen: boolean;
  onClose: () => void;
  deal: {
    id: string;
    normalPrice: number;
    groupPrice: number;
    savings: number;
    bookingAmount: number;
    targetBuyers: number;
    joinedCount: number;
    status: string;
    isTestMode?: boolean;
    car: {
      model: string;
      variant: string;
    };
    city: {
      name: string;
    };
    dealer?: {
      showroomName: string;
    };
  };
  onSuccess?: () => void;
}

export function JoinDealModal({ isOpen, onClose, deal, onSuccess }: JoinDealModalProps) {
  const router = useRouter();
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverTestMode, setServerTestMode] = useState<boolean | null>(null);
  const [successData, setSuccessData] = useState<{
    bookingId: string;
    paymentId: string;
    isUnlocked: boolean;
  } | null>(null);

  const isTestMode = serverTestMode ?? Boolean(deal.isTestMode);

  if (!isOpen) return null;

  // Step 1: Handle Initiate Booking
  const handleInitiatePayment = async () => {
    if (!user) {
      router.push(`/login?redirect=/deals/${deal.id}`);
      return;
    }

    if (!consent) {
      setError("Please check the consent box to proceed with the booking.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dealId: deal.id, consent: true }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Could not initialize booking.");
      }

      if (typeof data.isTestMode === "boolean") {
        setServerTestMode(data.isTestMode);
      }

      // Check if Razorpay credentials are real and window.Razorpay is available
      const hasRealRazorpay =
        data.keyId &&
        data.keyId !== "rzp_test_dummy_key_id" &&
        !data.isSimulated &&
        typeof window !== "undefined" &&
        (window as any).Razorpay;

      if (hasRealRazorpay) {
        // Open live Razorpay modal
        const options = {
          key: data.keyId,
          amount: data.amount,
          currency: data.currency,
          name: "GroupCar Technologies",
          description: `Refundable Booking Deposit for ${deal.car.model}`,
          order_id: data.orderId,
          prefill: {
            name: user.name,
            contact: user.phone,
            email: user.email || "",
          },
          theme: { color: "#102A56" },
          handler: async function (response: any) {
            // Server-side signature verification
            await verifyPayment({
              bookingId: data.bookingId,
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            });
          },
          modal: {
            ondismiss: function () {
              setLoading(false);
            },
          },
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.open();
      } else {
        // Automatic development simulator fallback
        await simulateDevPayment(data.bookingId, data.orderId);
      }
    } catch (err: any) {
      setError(err.message || "An error occurred while creating your booking.");
      setLoading(false);
    }
  };

  // Step 2: Server-side payment verification
  const verifyPayment = async (payload: {
    bookingId: string;
    orderId: string;
    paymentId: string;
    signature: string;
  }) => {
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Payment verification failed.");
      }

      setSuccessData({
        bookingId: data.bookingId,
        paymentId: payload.paymentId,
        isUnlocked: data.isUnlocked,
      });

      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "Payment verification failed.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2b: Dev Simulator
  const simulateDevPayment = async (bookingId: string, orderId: string) => {
    try {
      const res = await fetch("/api/payments/simulate-dev", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, orderId }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Dev simulator failed.");
      }

      setSuccessData({
        bookingId: data.bookingId,
        paymentId: data.paymentId,
        isUnlocked: data.isUnlocked,
      });

      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "Simulation error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 overflow-hidden">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 transition"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {successData ? (
          // SUCCESS STATE
          <div className="py-6 text-center space-y-4 animate-in zoom-in-95">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-1">
              <h3 className="text-2xl font-black text-navy-900">Booking Confirmed!</h3>
              <p className="text-xs text-gray-600">
                You have successfully joined the group deal for <strong>{deal.car.model}</strong> in {deal.city.name}.
              </p>
            </div>

            {successData.isUnlocked && (
              <div className="p-3 bg-savings-light border border-savings rounded-xl text-xs font-bold text-savings-dark">
                🎉 Congratulations! Your booking reached the required buyer target and unlocked the official group discount!
              </div>
            )}

            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-left space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-500">Transaction ID:</span>
                <span className="font-mono font-bold text-gray-800">{successData.paymentId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Deposit Amount Paid:</span>
                <span className="font-bold text-emerald-600">{formatINR(deal.bookingAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Deposit Refundability:</span>
                <span className="font-bold text-gray-800">100% Refundable</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Dealership:</span>
                <span className="font-medium text-gray-800">{deal.dealer?.showroomName || "Authorized Showroom"}</span>
              </div>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                onClick={() => {
                  onClose();
                  router.push("/dashboard");
                }}
                className="flex-1 py-3 bg-navy-900 hover:bg-blue-600 text-white font-bold text-xs rounded-xl shadow-md transition"
              >
                Go to My Dashboard
              </button>
              <button
                onClick={onClose}
                className="py-3 px-5 border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold text-xs rounded-xl transition"
              >
                Stay on Page
              </button>
            </div>
          </div>
        ) : (
          // BOOKING SUMMARY & CHECKOUT FORM
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                <CreditCard className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-navy-900">Join Group Buying Deal</h3>
                <p className="text-xs text-gray-500">Pay refundable deposit to lock in your group discount</p>
              </div>
            </div>

            {/* Deal Overview Box */}
            <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
              <div className="flex justify-between items-start">
                <div>
                  <h4 className="font-extrabold text-sm text-navy-900">{deal.car.model}</h4>
                  <p className="text-xs text-gray-500">{deal.car.variant}</p>
                </div>
                <span className="text-xs font-bold bg-blue-100 text-blue-800 px-2 py-0.5 rounded">
                  {deal.city.name}
                </span>
              </div>

              <div className="pt-2 border-t border-gray-200/60 grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-gray-400 block text-[10px] uppercase font-bold">Standard Price</span>
                  <span className="font-semibold text-gray-600 line-through">{formatINR(deal.normalPrice)}</span>
                </div>
                <div>
                  <span className="text-savings-dark block text-[10px] uppercase font-bold">Indicative Group Price</span>
                  <span className="font-extrabold text-navy-900">{formatINR(deal.groupPrice)}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-gray-200/60 flex justify-between items-center text-xs">
                <span className="font-bold text-gray-700">Refundable Booking Deposit:</span>
                <span className="text-base font-black text-blue-600">{formatINR(deal.bookingAmount)}</span>
              </div>
            </div>

            {/* Key Consumer Safeguards */}
            <div className="space-y-2 text-xs text-gray-600">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>100% Refundable Deposit:</strong> If the group target ({deal.targetBuyers} buyers) is not reached before deadline, your full deposit is instantly refundable.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Building2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Dealership Direct:</strong> Vehicle delivery, remaining balance, and registration take place directly at {deal.dealer?.showroomName || "the authorized dealership"}.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Single Booking Policy:</strong> Only one vehicle booking per verified buyer per group deal is permitted.
                </span>
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Payment Mode Notice */}
            {isTestMode ? (
              <div className="p-2.5 rounded-lg bg-amber-50/80 border border-amber-200/70 text-[11px] text-amber-800">
                <span className="font-bold">Test Sandbox:</span> Payments run in Razorpay Test / Dev mode. No real money will be charged.
              </div>
            ) : (
              <div className="p-2.5 rounded-lg bg-emerald-50/80 border border-emerald-200/70 text-[11px] text-emerald-900">
                <span className="font-bold">Live Payment:</span> Your deposit of {formatINR(deal.bookingAmount)} will be charged now and is 100% refundable if the deal does not reach its target.
              </div>
            )}

            {/* Buyer Consent Checkbox */}
            <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-gray-800">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 h-4 w-4 shrink-0"
                />
                <span>
                  I agree to share my name and phone number with the dealership if this deal unlocks.
                </span>
              </label>
            </div>

            {/* CTA Buttons */}
            <div className="pt-1 flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="py-3 px-5 border border-gray-300 hover:bg-gray-50 text-gray-700 font-bold text-xs rounded-xl transition"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleInitiatePayment}
                disabled={loading || !consent}
                className="flex-1 py-3 bg-navy-900 hover:bg-blue-600 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processing Secure Booking...</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Pay {formatINR(deal.bookingAmount)} & Join Group</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
