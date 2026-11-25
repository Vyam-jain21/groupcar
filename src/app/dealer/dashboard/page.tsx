"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { formatINR } from "@/lib/currency";
import { DealProgressBar } from "@/components/deals/DealProgressBar";
import {
  Building2,
  Car,
  Users,
  CheckCircle2,
  Clock,
  Send,
  FileSpreadsheet,
  AlertCircle,
  ShieldAlert,
  Loader2,
  Lock,
  Phone,
  Eye,
  X,
} from "lucide-react";

export default function DealerDashboardPage() {
  const { user } = useAuth();

  const [deals, setDeals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Quotation Submission Modal State
  const [quotationModalDeal, setQuotationModalDeal] = useState<any | null>(null);
  const [proposedPrice, setProposedPrice] = useState("");
  const [validityDays, setValidityDays] = useState("14");
  const [vehiclesCovered, setVehiclesCovered] = useState("20");
  const [includedBenefits, setIncludedBenefits] = useState("");
  const [terms, setTerms] = useState("");
  const [submittingQuotation, setSubmittingQuotation] = useState(false);

  // Buyer List Modal State
  const [buyerModalDealId, setBuyerModalDealId] = useState<string | null>(null);
  const [buyerListData, setBuyerListData] = useState<any | null>(null);
  const [loadingBuyers, setLoadingBuyers] = useState(false);

  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchDealerDeals = async () => {
    try {
      const res = await fetch("/api/dealer/deals");
      const data = await res.json();
      if (res.ok && data.success && data.deals) {
        setDeals(data.deals);
      }
    } catch (err) {
      console.error("Failed to load dealer deals", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDealerDeals();
  }, []);

  const handleOpenQuotation = (deal: any) => {
    setQuotationModalDeal(deal);
    setProposedPrice(deal.dealerProposedPrice ? String(deal.dealerProposedPrice) : String(deal.groupPrice));
    setIncludedBenefits("Free 3-Year 24x7 RSA, Teflon Polish Coating, 7D Floor Mats");
    setTerms("Vehicles allocated strictly within 21 days from physical showroom booking.");
  };

  const handleSubmitQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quotationModalDeal) return;

    setSubmittingQuotation(true);
    setNotice(null);

    try {
      const res = await fetch("/api/dealer/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dealId: quotationModalDeal.id,
          proposedPrice: Number(proposedPrice),
          offerValidityDays: Number(validityDays),
          vehiclesCovered: Number(vehiclesCovered),
          includedBenefits,
          terms,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setNotice({
          type: "success",
          text: "Showroom quotation submitted successfully! Awaiting Admin verification.",
        });
        setQuotationModalDeal(null);
        fetchDealerDeals();
      } else {
        setNotice({ type: "error", text: data.message || "Failed to submit quotation." });
      }
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "An error occurred" });
    } finally {
      setSubmittingQuotation(false);
    }
  };

  const handleViewBuyers = async (dealId: string) => {
    setBuyerModalDealId(dealId);
    setLoadingBuyers(true);
    setBuyerListData(null);

    try {
      const res = await fetch(`/api/dealer/buyers?dealId=${dealId}`);
      const data = await res.json();
      if (res.ok && data.success) {
        setBuyerListData(data);
      } else {
        setNotice({
          type: "error",
          text: data.message || "Could not retrieve buyer details.",
        });
        setBuyerModalDealId(null);
      }
    } catch (err: any) {
      setNotice({ type: "error", text: err.message || "An error occurred" });
      setBuyerModalDealId(null);
    } finally {
      setLoadingBuyers(false);
    }
  };

  // Metrics
  const activeDeals = deals.filter((d) => d.status === "OPEN").length;
  const totalInterestedBuyers = deals.reduce((sum, d) => sum + (d.joinedCount || 0), 0);
  const unlockedDeals = deals.filter((d) => d.status === "UNLOCKED").length;
  const pendingQuotations = deals.filter(
    (d) => d.quotations && d.quotations.some((q: any) => q.status === "PENDING")
  ).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-600">
              Dealership Portal
            </span>
            <span className="text-[10px] bg-purple-100 text-purple-800 font-extrabold px-2 py-0.5 rounded">
              Verified Partner
            </span>
          </div>
          <h1 className="text-3xl font-black text-navy-900 tracking-tight">Showroom Deal Management</h1>
          <p className="text-xs text-gray-500">
            View allocated car campaigns, submit official group quotations and manage unlocked buyer allotments
          </p>
        </div>

        <div className="p-3 bg-white rounded-2xl border border-gray-200 shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center font-bold">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="text-xs">
            <div className="font-extrabold text-navy-900">{user?.name || "Dealership Representative"}</div>
            <div className="text-gray-500">Role: {user?.role}</div>
          </div>
        </div>
      </div>

      {notice && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-2 ${
            notice.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {notice.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1">
          <div className="flex justify-between text-xs text-gray-400 font-bold uppercase">
            <span>Assigned Campaigns</span>
            <Car className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-3xl font-black text-navy-900">{deals.length}</div>
          <p className="text-[11px] text-gray-400">Total models linked to showroom</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1">
          <div className="flex justify-between text-xs text-blue-600 font-bold uppercase">
            <span>Verified Buyers</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-3xl font-black text-navy-900">{totalInterestedBuyers}</div>
          <p className="text-[11px] text-gray-400">Paid refundable deposit holders</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1">
          <div className="flex justify-between text-xs text-emerald-600 font-bold uppercase">
            <span>Unlocked Deals</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-black text-emerald-600">{unlockedDeals}</div>
          <p className="text-[11px] text-gray-400">Target reached, buyer data unlocked</p>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1">
          <div className="flex justify-between text-xs text-amber-600 font-bold uppercase">
            <span>Pending Quotations</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-3xl font-black text-amber-600">{pendingQuotations}</div>
          <p className="text-[11px] text-gray-400">Under admin price review</p>
        </div>
      </div>

      {/* DEALS TABLE */}
      <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden space-y-4">
        <div className="p-6 pb-2 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-navy-900">Assigned Showroom Campaigns</h2>
          <span className="text-xs text-gray-500 font-medium">All group campaigns in your territory</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-50 border-y border-gray-100 text-gray-400 uppercase font-bold text-[10px] tracking-wider">
              <tr>
                <th className="py-3.5 px-6">Model & Variant</th>
                <th className="py-3.5 px-4">City</th>
                <th className="py-3.5 px-4">Buyer Progress</th>
                <th className="py-3.5 px-4">Standard vs Group Price</th>
                <th className="py-3.5 px-4">Campaign Status</th>
                <th className="py-3.5 px-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-400">
                    Loading showroom deals...
                  </td>
                </tr>
              ) : deals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-gray-400">
                    No active deals assigned to your showroom.
                  </td>
                </tr>
              ) : (
                deals.map((deal) => {
                  const isUnlocked = deal.status === "UNLOCKED";
                  const latestQuotation = deal.quotations && deal.quotations[0];

                  return (
                    <tr key={deal.id} className="hover:bg-gray-50/60 transition">
                      {/* Model */}
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="relative w-12 h-10 rounded-lg overflow-hidden bg-gray-100 shrink-0">
                            <Image
                              src={deal.car.imageUrl}
                              alt={deal.car.model}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          </div>
                          <div>
                            <div className="font-extrabold text-gray-900">{deal.car.model}</div>
                            <div className="text-[11px] text-gray-500 line-clamp-1">{deal.car.variant}</div>
                          </div>
                        </div>
                      </td>

                      {/* City */}
                      <td className="py-4 px-4 font-bold text-gray-800">{deal.city.name}</td>

                      {/* Progress */}
                      <td className="py-4 px-4 min-w-[160px]">
                        <DealProgressBar
                          joinedCount={deal.joinedCount}
                          targetBuyers={deal.targetBuyers}
                          status={deal.status}
                          size="sm"
                        />
                      </td>

                      {/* Prices */}
                      <td className="py-4 px-4">
                        <div className="font-extrabold text-navy-900">{formatINR(deal.groupPrice)}</div>
                        <div className="text-[11px] text-gray-400 line-through">
                          {formatINR(deal.normalPrice)}
                        </div>
                        {latestQuotation && (
                          <div className="text-[10px] text-purple-700 font-bold mt-0.5">
                            Quoted: {formatINR(latestQuotation.proposedPrice)} ({latestQuotation.status})
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4">
                        {isUnlocked ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                            UNLOCKED
                          </span>
                        ) : deal.status === "OPEN" ? (
                          <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold">
                            FORMING
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-bold">
                            {deal.status}
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-6 text-right space-x-2">
                        {isUnlocked ? (
                          <button
                            onClick={() => handleViewBuyers(deal.id)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-xs transition inline-flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Allotment List</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => handleOpenQuotation(deal)}
                            className="px-3 py-1.5 bg-navy-900 hover:bg-blue-600 text-white rounded-xl font-bold text-xs shadow-xs transition inline-flex items-center gap-1.5"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Submit Quotation</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* QUOTATION SUBMISSION MODAL */}
      {quotationModalDeal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 overflow-hidden space-y-5">
            <button
              onClick={() => setQuotationModalDeal(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-purple-50 text-purple-700 rounded-xl">
                <Send className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-navy-900">Submit Dealership Quotation</h3>
                <p className="text-xs text-gray-500">
                  {quotationModalDeal.car.model} in {quotationModalDeal.city.name}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitQuotation} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1 uppercase tracking-wider">
                  Proposed Group Price (₹ Ex-Showroom)
                </label>
                <input
                  type="number"
                  value={proposedPrice}
                  onChange={(e) => setProposedPrice(e.target.value)}
                  required
                  placeholder="950000"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-black text-navy-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <span className="text-[11px] text-gray-400 mt-1 block">
                  Standard Price: {formatINR(quotationModalDeal.normalPrice)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1 uppercase tracking-wider">
                    Vehicles Covered
                  </label>
                  <input
                    type="number"
                    value={vehiclesCovered}
                    onChange={(e) => setVehiclesCovered(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1 uppercase tracking-wider">
                    Offer Validity (Days)
                  </label>
                  <input
                    type="number"
                    value={validityDays}
                    onChange={(e) => setValidityDays(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold text-gray-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1 uppercase tracking-wider">
                  Included Dealer Benefits / Free Accessories
                </label>
                <input
                  type="text"
                  value={includedBenefits}
                  onChange={(e) => setIncludedBenefits(e.target.value)}
                  placeholder="e.g. Free 3-year RSA, Mats, Teflon"
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1 uppercase tracking-wider">
                  Additional Terms & Delivery Commitment
                </label>
                <textarea
                  rows={2}
                  value={terms}
                  onChange={(e) => setTerms(e.target.value)}
                  placeholder="Terms regarding vehicle allocation timeframe..."
                  className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800"
                />
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-[11px] text-blue-900 leading-relaxed">
                <strong>Showroom Governance:</strong> Per platform rules, GroupCar administration will review this quotation before it replaces the customer-facing indicative price.
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setQuotationModalDeal(null)}
                  className="px-4 py-2.5 border border-gray-300 rounded-xl text-gray-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingQuotation}
                  className="px-6 py-2.5 bg-navy-900 hover:bg-blue-600 text-white rounded-xl font-bold shadow-md transition disabled:opacity-60"
                >
                  {submittingQuotation ? "Submitting Quotation..." : "Submit Official Offer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BUYER LIST MODAL (FOR UNLOCKED DEALS ONLY) */}
      {buyerModalDealId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl p-6 overflow-hidden space-y-4">
            <button
              onClick={() => {
                setBuyerModalDealId(null);
                setBuyerListData(null);
              }}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-extrabold px-2 py-0.5 rounded">
                  AUTHORIZED RELEASE
                </span>
                <span className="text-xs text-gray-500 font-bold">Deal Target Reached</span>
              </div>
              <h3 className="text-lg font-black text-navy-900 mt-1">Confirmed Buyer Allotment List</h3>
              <p className="text-xs text-gray-500">
                {buyerListData?.deal?.carModel} ({buyerListData?.deal?.variant}) in {buyerListData?.deal?.cityName}
              </p>
            </div>

            {loadingBuyers ? (
              <div className="py-12 text-center text-gray-400">Loading authorized buyer records...</div>
            ) : buyerListData?.buyers?.length > 0 ? (
              <div className="overflow-x-auto max-h-80 border border-gray-200 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-400 uppercase font-bold text-[10px] tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Customer Name</th>
                      <th className="py-2.5 px-3">Mobile Contact</th>
                      <th className="py-2.5 px-3">Deposit Status</th>
                      <th className="py-2.5 px-3">Purchase Readiness</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {buyerListData.buyers.map((b: any) => (
                      <tr key={b.bookingId} className="hover:bg-gray-50">
                        <td className="py-2.5 px-3 font-bold text-gray-400">{b.sequence}</td>
                        <td className="py-2.5 px-3 font-extrabold text-navy-900">{b.customerName}</td>
                        <td className="py-2.5 px-3 font-mono text-gray-800">+91 {b.phone}</td>
                        <td className="py-2.5 px-3 text-emerald-600 font-bold">
                          {formatINR(b.bookingAmount)} Paid
                        </td>
                        <td className="py-2.5 px-3 text-gray-600">{b.purchaseReadiness}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-8 text-center text-gray-500">No buyer records available.</div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => {
                  setBuyerModalDealId(null);
                  setBuyerListData(null);
                }}
                className="px-5 py-2.5 bg-navy-900 text-white rounded-xl font-bold text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
