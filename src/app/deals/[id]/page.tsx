"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { formatINR, formatCompactINR } from "@/lib/currency";
import { DealProgressBar } from "@/components/deals/DealProgressBar";
import { DealCountdown } from "@/components/deals/DealCountdown";
import { WhatsAppShareButton } from "@/components/deals/WhatsAppShareButton";
import { JoinDealModal } from "@/components/deals/JoinDealModal";
import { useAuth } from "@/context/AuthContext";
import {
  ShieldCheck,
  Building2,
  Users,
  MapPin,
  Fuel,
  Gauge,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Car,
  FileText,
  HelpCircle,
  ArrowRight,
  Sparkles,
  PhoneCall,
  Lock,
} from "lucide-react";

export default function DealDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const dealId = params?.id as string;

  const [deal, setDeal] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string>("");
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);

  const fetchDeal = async () => {
    if (!dealId) return;
    try {
      const res = await fetch(`/api/deals/${dealId}`);
      const data = await res.json();
      if (res.ok && data.success && data.deal) {
        setDeal(data.deal);
        if (data.deal.gallery && data.deal.gallery.length > 0) {
          setSelectedImage(data.deal.gallery[0]);
        } else {
          setSelectedImage(data.deal.car.imageUrl);
        }
      } else {
        setError(data.message || "Failed to find deal.");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeal();
  }, [dealId]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8 animate-pulse">
        <div className="h-8 bg-gray-200 rounded w-1/3" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 h-96 bg-gray-200 rounded-2xl" />
          <div className="lg:col-span-4 h-96 bg-gray-200 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !deal) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-black text-navy-900">Deal Not Found</h2>
        <p className="text-xs text-gray-500">{error || "The requested deal could not be loaded."}</p>
        <Link
          href="/deals"
          className="inline-flex items-center gap-2 px-6 py-3 bg-navy-900 text-white rounded-xl text-xs font-bold"
        >
          <span>Browse Available Deals</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const isUnlocked = deal.status === "UNLOCKED";
  const isExpired = deal.status === "EXPIRED";
  const userBooking = deal.userBooking;
  const priceBreakdown = deal.priceBreakdown;
  const approvedQuotation = deal.quotations && deal.quotations.length > 0 ? deal.quotations[0] : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Breadcrumb & Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-200">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          <Link href="/" className="hover:text-blue-600">Home</Link>
          <span>/</span>
          <Link href="/deals" className="hover:text-blue-600">Explore Deals</Link>
          <span>/</span>
          <span className="font-bold text-navy-900">{deal.car.model}</span>
        </div>

        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-xs font-bold px-3 py-1 bg-white border border-gray-200 rounded-full text-gray-700 shadow-xs">
            <MapPin className="w-3.5 h-3.5 text-blue-600" />
            {deal.city.name}, {deal.city.state}
          </span>
          <WhatsAppShareButton
            dealId={deal.id}
            carName={deal.car.model}
            cityName={deal.city.name}
            variant="outline"
          />
        </div>
      </div>

      {/* Main Grid: Gallery + Pricing Box */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left Column: Image Gallery & Specs */}
        <div className="lg:col-span-7 space-y-8">
          {/* Main Large Display Image */}
          <div className="space-y-3">
            <div className="relative h-80 sm:h-96 w-full rounded-2xl overflow-hidden bg-gray-100 border border-gray-200 shadow-md">
              <Image
                src={selectedImage || deal.car.imageUrl}
                alt={deal.car.model}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 700px"
                className="object-cover"
              />

              {/* Status Badge */}
              <div className="absolute top-4 left-4">
                {isUnlocked ? (
                  <span className="px-3 py-1 bg-emerald-600 text-white font-black text-xs rounded-full shadow-md uppercase tracking-wider flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Deal Unlocked ({deal.targetBuyers}/{deal.targetBuyers} Buyers)
                  </span>
                ) : isExpired ? (
                  <span className="px-3 py-1 bg-rose-600 text-white font-black text-xs rounded-full shadow-md uppercase tracking-wider">
                    Campaign Expired
                  </span>
                ) : (
                  <span className="px-3 py-1 bg-blue-600 text-white font-black text-xs rounded-full shadow-md uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Live Group Buying Deal
                  </span>
                )}
              </div>
            </div>

            {/* Gallery Thumbnails */}
            {deal.gallery && deal.gallery.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {deal.gallery.map((imgUrl: string, idx: number) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(imgUrl)}
                    className={`relative w-24 h-16 rounded-xl overflow-hidden border-2 shrink-0 transition ${
                      selectedImage === imgUrl ? "border-blue-600 shadow-sm" : "border-gray-200 opacity-70 hover:opacity-100"
                    }`}
                  >
                    <Image src={imgUrl} alt={`Thumbnail ${idx}`} fill sizes="96px" className="object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Key Specs Overview */}
          <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-navy-900">Vehicle Highlights</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 block font-medium">Fuel Type</span>
                <span className="font-bold text-gray-800 text-sm flex items-center gap-1 mt-0.5">
                  <Fuel className="w-4 h-4 text-emerald-600" />
                  {deal.car.fuelType}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 block font-medium">Transmission</span>
                <span className="font-bold text-gray-800 text-sm flex items-center gap-1 mt-0.5">
                  <Gauge className="w-4 h-4 text-blue-600" />
                  {deal.car.transmission}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 block font-medium">Seating</span>
                <span className="font-bold text-gray-800 text-sm mt-0.5 block">
                  {deal.car.seatingCapacity} Passengers
                </span>
              </div>
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 block font-medium">Engine</span>
                <span className="font-bold text-gray-800 text-xs mt-0.5 block line-clamp-1">
                  {deal.car.engine || "Standard Engine"}
                </span>
              </div>
            </div>

            {deal.car.colors && (
              <div className="pt-2 text-xs">
                <span className="text-gray-500 font-semibold">Available Colors: </span>
                <span className="text-gray-800 font-medium">{deal.car.colors}</span>
              </div>
            )}
          </div>

          {/* Full Specifications Section */}
          <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-navy-900">Technical Specifications</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {deal.specifications &&
                Object.entries(deal.specifications).map(([key, val]: any) => (
                  <div key={key} className="flex justify-between py-2 border-b border-gray-100">
                    <span className="text-gray-500 capitalize">{key.replace(/([A-Z])/g, " $1")}</span>
                    <span className="font-bold text-gray-800 text-right">{String(val)}</span>
                  </div>
                ))}
            </div>
          </div>

          {/* Dealership Partner Details */}
          <div className="p-6 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <Building2 className="w-5 h-5 text-blue-600" />
              <h3 className="text-base font-extrabold text-navy-900">Partner Dealership</h3>
            </div>
            <div className="space-y-1 text-xs">
              <div className="font-bold text-sm text-gray-900">{deal.dealer.showroomName}</div>
              <div className="text-gray-600">{deal.dealer.address}</div>
              <div className="text-gray-500 pt-1 flex items-center gap-2">
                <PhoneCall className="w-3.5 h-3.5 text-blue-600" />
                <span>Showroom Helpline: {deal.dealer.phone}</span>
              </div>
            </div>
            {approvedQuotation && (
              <div className="mt-3 p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 text-xs space-y-1">
                <div className="font-bold text-blue-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                  <span>Dealer Confirmed Perks Included:</span>
                </div>
                <p className="text-blue-800">{approvedQuotation.includedBenefits}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Dynamic Price Box & Booking Action */}
        <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
          <div className="p-6 sm:p-7 rounded-3xl bg-white border border-gray-200 shadow-xl space-y-6">
            {/* Header info */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-gray-500 uppercase tracking-wider">
                <span>{deal.car.brand?.name}</span>
                <span className="text-blue-600 font-bold">{deal.city.name} Group</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-navy-900 mt-1">{deal.car.model}</h1>
              <p className="text-xs text-gray-600 mt-0.5">{deal.car.variant}</p>
            </div>

            {/* Price Highlights Box */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-navy-950 to-navy-900 text-white space-y-3 shadow-md">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                    Indicative Group Price
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-2xl sm:text-3xl font-black text-white">
                      {formatINR(deal.groupPrice)}
                    </span>
                    <span className="text-xs text-gray-400 line-through">
                      {formatINR(deal.normalPrice)}
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                    Total Savings
                  </span>
                  <div className="text-base sm:text-lg font-black text-emerald-400">
                    Save {formatINR(deal.savings)}
                  </div>
                  <span className="text-[10px] text-gray-300">({deal.savingsPercent}% off ex-showroom)</span>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                <span className="text-gray-300 font-medium">Refundable Booking Deposit:</span>
                <span className="font-black text-white text-sm">{formatINR(deal.bookingAmount)}</span>
              </div>
            </div>

            {/* Group Progress Tracker */}
            <div className="space-y-3 p-4 rounded-2xl bg-gray-50 border border-gray-200/80">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-navy-900">Campaign Progress</span>
                <DealCountdown deadline={deal.deadline} />
              </div>

              <DealProgressBar
                joinedCount={deal.joinedCount}
                targetBuyers={deal.targetBuyers}
                status={deal.status}
                size="lg"
              />
            </div>

            {/* Comprehensive Indian Price Breakdown Table */}
            {priceBreakdown && (
              <div className="space-y-2 text-xs border-t border-gray-100 pt-4">
                <div className="font-extrabold text-navy-900 flex items-center justify-between">
                  <span>Price Breakdown & Showroom Balance</span>
                  <span className="text-[10px] text-gray-500 font-normal">State RTO & Insurance Included</span>
                </div>

                <div className="space-y-1.5 pt-1 text-gray-600">
                  <div className="flex justify-between">
                    <span>Standard Ex-Showroom Price:</span>
                    <span className="font-semibold text-gray-800">{formatINR(priceBreakdown.exShowroom)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated RTO Registration (~8%):</span>
                    <span className="font-semibold text-gray-800">{formatINR(priceBreakdown.rtoCharges)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Estimated 1+3 Yr Comprehensive Insurance:</span>
                    <span className="font-semibold text-gray-800">{formatINR(priceBreakdown.insuranceEstimate)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Mandatory Fastag & Standard Kit:</span>
                    <span className="font-semibold text-gray-800">{formatINR(priceBreakdown.fastagAccessories)}</span>
                  </div>

                  <div className="flex justify-between text-savings-dark font-bold pt-1 border-t border-gray-100">
                    <span>GroupCar Bulk Discount:</span>
                    <span>- {formatINR(priceBreakdown.groupDiscount)}</span>
                  </div>

                  <div className="flex justify-between font-extrabold text-navy-900 text-sm pt-1 border-t border-gray-200">
                    <span>Estimated On-Road Total:</span>
                    <span>{formatINR(priceBreakdown.discountedOnRoad)}</span>
                  </div>

                  <div className="flex justify-between text-blue-600 font-bold pt-1">
                    <span>Refundable Deposit Paid to GroupCar:</span>
                    <span>{formatINR(priceBreakdown.bookingAmount)}</span>
                  </div>

                  <div className="flex justify-between font-extrabold text-gray-900 pt-1 border-t border-gray-200 bg-gray-50 p-2 rounded-lg">
                    <span>Remaining Balance (Pay Directly to Dealer):</span>
                    <span className="font-black text-navy-900">{formatINR(priceBreakdown.payableToDealer)}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Action CTA Button */}
            <div className="space-y-3 pt-2">
              {userBooking && userBooking.paymentStatus === "PAID" ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-2">
                  <div className="flex items-center justify-center gap-1.5 font-extrabold text-emerald-800 text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>You Have Joined This Deal!</span>
                  </div>
                  <p className="text-xs text-emerald-700">
                    Your deposit of {formatINR(userBooking.amountPaid)} is confirmed. Transaction Ref:{" "}
                    <span className="font-mono">{userBooking.razorpayPaymentId}</span>
                  </p>
                  <Link
                    href="/dashboard"
                    className="inline-block mt-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition"
                  >
                    View In Buyer Dashboard
                  </Link>
                </div>
              ) : isUnlocked ? (
                <div className="space-y-2">
                  <div className="p-3 bg-savings-light border border-savings rounded-xl text-center text-xs font-bold text-savings-dark">
                    🎉 Deal Unlocked! New buyers can still join before allotment closes.
                  </div>
                  <button
                    onClick={() => setIsJoinModalOpen(true)}
                    className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-2xl shadow-lg shadow-emerald-600/30 transition flex items-center justify-center gap-2"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Join Unlocked Deal (Pay {formatINR(deal.bookingAmount)})</span>
                  </button>
                </div>
              ) : isExpired ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-1">
                  <div className="font-bold text-rose-800 text-xs">Campaign Deadline Passed</div>
                  <p className="text-[11px] text-rose-600">This group deal is no longer accepting new bookings.</p>
                </div>
              ) : (
                <button
                  onClick={() => setIsJoinModalOpen(true)}
                  className="w-full py-4 bg-navy-900 hover:bg-blue-600 text-white font-black text-sm rounded-2xl shadow-xl shadow-navy-900/20 transition flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4" />
                  <span>Join This Group Deal ({formatINR(deal.bookingAmount)} Deposit)</span>
                </button>
              )}

              {/* Legal Mandated Disclaimer */}
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 text-[11px] text-gray-500 leading-relaxed flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <p>
                  <strong>Notice:</strong> Group pricing is subject to written dealership confirmation. The full vehicle payment is made directly to the authorized dealership. GroupCar only collects the specified refundable booking deposit.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Join Deal Modal */}
      <JoinDealModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        deal={deal}
        onSuccess={() => {
          fetchDeal();
        }}
      />
    </div>
  );
}
