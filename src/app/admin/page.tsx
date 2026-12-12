"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { formatINR } from "@/lib/currency";
import {
  ShieldAlert,
  Users,
  Building2,
  Car,
  TrendingDown,
  Layers,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  Search,
  DollarSign,
  FileCheck,
  RotateCcw,
  Plus,
  X,
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from "recharts";

export default function AdminDashboardPage() {
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<
    "ANALYTICS" | "DEALS" | "DEALERS" | "QUOTATIONS" | "REFUNDS" | "AUDIT"
  >("ANALYTICS");

  const [analytics, setAnalytics] = useState<any>(null);
  const [deals, setDeals] = useState<any[]>([]);
  const [dealers, setDealers] = useState<any[]>([]);
  const [refunds, setRefunds] = useState<any[]>([]);
  const [excessPayments, setExcessPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create Deal Modal
  const [createDealOpen, setCreateDealOpen] = useState(false);
  const [carsList, setCarsList] = useState<any[]>([]);
  const [citiesList, setCitiesList] = useState<any[]>([]);
  const [newDealCarId, setNewDealCarId] = useState("");
  const [newDealDealerId, setNewDealDealerId] = useState("");
  const [newDealCityId, setNewDealCityId] = useState("");
  const [newDealNormalPrice, setNewDealNormalPrice] = useState("");
  const [newDealGroupPrice, setNewDealGroupPrice] = useState("");
  const [newDealTargetBuyers, setNewDealTargetBuyers] = useState("20");
  const [newDealBookingAmount, setNewDealBookingAmount] = useState("5000");

  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchAdminData = async () => {
    try {
      const [analyticsRes, dealsRes, dealersRes, refundsRes, citiesRes, carsRes] =
        await Promise.all([
          fetch("/api/admin/analytics"),
          fetch("/api/admin/deals"),
          fetch("/api/admin/dealers"),
          fetch("/api/admin/refunds"),
          fetch("/api/cities"),
          fetch("/api/admin/cars"),
        ]);

      const analyticsData = await analyticsRes.json();
      const dealsData = await dealsRes.json();
      const dealersData = await dealersRes.json();
      const refundsData = await refundsRes.json();
      const citiesData = await citiesRes.json();
      const carsData = await carsRes.json();

      if (analyticsData.success) setAnalytics(analyticsData);
      if (dealsData.success) setDeals(dealsData.deals);
      if (dealersData.success) setDealers(dealersData.dealers);
      if (refundsData.success) {
        setRefunds(refundsData.refunds || []);
        setExcessPayments(refundsData.excessPayments || []);
      }
      if (citiesData.success) setCitiesList(citiesData.cities);

      if (carsData.success && carsData.brands) {
        // Flatten cars
        const flattenedCars: any[] = [];
        carsData.brands.forEach((b: any) => {
          b.cars.forEach((c: any) => {
            flattenedCars.push({ ...c, brandName: b.name });
          });
        });
        setCarsList(flattenedCars);
      }
    } catch (err) {
      console.error("Admin data loading error", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  // Handle Quotation Approval
  const handleQuotationAction = async (quotationId: string, action: "APPROVE" | "REJECT") => {
    try {
      const res = await fetch("/api/admin/quotations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quotationId, action }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: "success",
          text: `Quotation ${action === "APPROVE" ? "Approved & Group Price Updated!" : "Rejected."}`,
        });
        fetchAdminData();
      } else {
        setFeedback({ type: "error", text: data.message || "Failed action." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  // Handle Dealer Status (Approve / Suspend)
  const handleDealerStatus = async (dealerId: string, approvalStatus: string) => {
    try {
      const res = await fetch("/api/admin/dealers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dealerId, approvalStatus }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: "success", text: `Dealer status set to ${approvalStatus}` });
        fetchAdminData();
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  // Handle Process Refund (standard or excess payment)
  const handleProcessRefund = async (refundId: string) => {
    try {
      const res = await fetch("/api/admin/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refundId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: "success",
          text: data.reconciled
            ? `Refund reconciled with existing gateway refund! Ref: ${data.refundId}`
            : `Refund executed successfully via gateway! Ref: ${data.refundId}`,
        });
        fetchAdminData();
      } else {
        setFeedback({ type: "error", text: data.message || "Failed to process refund." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  const handleProcessExcessRefund = async (excessPaymentId: string) => {
    try {
      const res = await fetch("/api/admin/refunds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excessPaymentId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({
          type: "success",
          text: data.reconciled
            ? `Duplicate payment refund reconciled! Ref: ${data.refundId}`
            : `Duplicate payment refund executed! Ref: ${data.refundId}`,
        });
        fetchAdminData();
      } else {
        setFeedback({ type: "error", text: data.message || "Failed to process excess refund." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  // Handle Create Deal
  const handleCreateDealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/deals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carId: newDealCarId,
          dealerId: newDealDealerId,
          cityId: newDealCityId,
          normalPrice: Number(newDealNormalPrice),
          groupPrice: Number(newDealGroupPrice),
          targetBuyers: Number(newDealTargetBuyers),
          bookingAmount: Number(newDealBookingAmount),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setFeedback({ type: "success", text: "New group deal launched successfully!" });
        setCreateDealOpen(false);
        fetchAdminData();
      } else {
        setFeedback({ type: "error", text: data.message || "Could not create deal." });
      }
    } catch (err: any) {
      setFeedback({ type: "error", text: err.message });
    }
  };

  if (user?.role !== "ADMIN" && !loading) {
    return (
      <div className="max-w-md mx-auto my-20 p-8 bg-white rounded-3xl border border-gray-200 shadow-xl text-center space-y-4">
        <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto" />
        <h2 className="text-2xl font-black text-navy-900">Admin Control Panel Restricted</h2>
        <p className="text-xs text-gray-500">
          This portal requires administrator authorization. Use the Quick Role Switcher or log in with phone 9999999999.
        </p>
        <Link
          href="/login?redirect=/admin"
          className="inline-block px-6 py-3 bg-navy-900 text-white rounded-xl text-xs font-bold"
        >
          Admin Login
        </Link>
      </div>
    );
  }

  const COLORS = ["#102A56", "#2563EB", "#16A34A", "#F59E0B", "#8B5CF6"];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-red-600">
              Platform Administration
            </span>
            <span className="text-[10px] bg-red-100 text-red-800 font-extrabold px-2 py-0.5 rounded">
              Super Admin Mode
            </span>
          </div>
          <h1 className="text-3xl font-black text-navy-900 tracking-tight">GroupCar Control Center</h1>
          <p className="text-xs text-gray-500">
            System health, financial ledger, dealership oversight and transactional audit logging
          </p>
        </div>

        <button
          onClick={() => setCreateDealOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-navy-900 hover:bg-blue-600 text-white rounded-xl text-xs font-bold shadow-md transition self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Launch New Group Deal</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs flex items-center gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {feedback.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-gray-200 gap-2 overflow-x-auto text-xs font-bold">
        {[
          { key: "ANALYTICS", label: "Overview & Analytics" },
          { key: "DEALS", label: `Deals (${deals.length})` },
          { key: "DEALERS", label: `Dealers (${dealers.length})` },
          { key: "QUOTATIONS", label: "Quotation Approvals" },
          { key: "REFUNDS", label: `Refunds (${refunds.length + excessPayments.length})` },
          { key: "AUDIT", label: "Audit Trails" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`pb-3 px-3 transition whitespace-nowrap border-b-2 ${
              activeTab === tab.key
                ? "border-navy-900 text-navy-900 font-extrabold"
                : "border-transparent text-gray-500 hover:text-gray-900"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: ANALYTICS */}
      {activeTab === "ANALYTICS" && analytics && (
        <div className="space-y-8 animate-in fade-in">
          {/* Key Stat Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1">
              <span className="text-[10px] uppercase font-bold text-gray-400">Registered Buyers</span>
              <div className="text-3xl font-black text-navy-900">{analytics.stats.totalBuyers}</div>
              <p className="text-[11px] text-gray-400">Verified retail accounts</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1">
              <span className="text-[10px] uppercase font-bold text-gray-400">Partner Dealerships</span>
              <div className="text-3xl font-black text-navy-900">{analytics.stats.totalDealers}</div>
              <p className="text-[11px] text-gray-400">Showrooms in Rohtak & Delhi</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1">
              <span className="text-[10px] uppercase font-bold text-emerald-600">Total Booking Collections</span>
              <div className="text-2xl sm:text-3xl font-black text-emerald-600">
                {formatINR(analytics.stats.totalCollections)}
              </div>
              <p className="text-[11px] text-gray-400">Held in escrow test account</p>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-1">
              <span className="text-[10px] uppercase font-bold text-blue-600">Deal Outcomes</span>
              <div className="text-xl font-black text-navy-900 flex items-center gap-2">
                <span className="text-emerald-600">{analytics.stats.unlockedDeals} Unlocked</span>
                <span>/</span>
                <span className="text-blue-600">{analytics.stats.activeDeals} Active</span>
              </div>
              <p className="text-[11px] text-gray-400">{analytics.stats.expiredDeals} campaigns expired</p>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Daily Booking Volume Bar Chart */}
            <div className="lg:col-span-8 p-6 rounded-3xl bg-white border border-gray-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-navy-900">Daily Booking Volume</h3>
                  <p className="text-xs text-gray-400">Deposit collections over current campaign cycle</p>
                </div>
                <span className="text-xs bg-blue-50 text-blue-700 font-bold px-2 py-0.5 rounded">
                  7-Day Trend
                </span>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip
                      formatter={(val: any) => [`${val} Bookings`, "Volume"]}
                      contentStyle={{ borderRadius: 12, fontSize: 12 }}
                    />
                    <Bar dataKey="bookings" fill="#102A56" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Brand Distribution Pie Chart */}
            <div className="lg:col-span-4 p-6 rounded-3xl bg-white border border-gray-200 shadow-xs space-y-4">
              <h3 className="text-base font-extrabold text-navy-900">Brand Coverage</h3>
              <p className="text-xs text-gray-400">Distribution across automakers</p>

              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.brandBreakdown}
                      dataKey="models"
                      nameKey="brand"
                      cx="50%"
                      cy="50%"
                      outerRadius={70}
                      label
                    >
                      {analytics.brandBreakdown.map((entry: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-1 text-xs">
                {analytics.brandBreakdown.map((b: any, i: number) => (
                  <div key={b.brand} className="flex justify-between items-center text-gray-600">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: COLORS[i % COLORS.length] }}
                      />
                      <span>{b.brand}</span>
                    </span>
                    <span className="font-bold text-gray-900">{b.models} models</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DEALS */}
      {activeTab === "DEALS" && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden space-y-4 animate-in fade-in">
          <div className="p-6 pb-2 flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-navy-900">All Platform Group Deals</h2>
            <button
              onClick={() => setCreateDealOpen(true)}
              className="px-3.5 py-1.5 bg-navy-900 text-white rounded-xl text-xs font-bold"
            >
              + Create Deal
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 uppercase text-gray-400 font-bold text-[10px]">
                <tr>
                  <th className="py-3 px-6">Model</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Target / Joined</th>
                  <th className="py-3 px-4">Group Price</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {deals.map((deal) => (
                  <tr key={deal.id} className="hover:bg-gray-50">
                    <td className="py-3 px-6 font-bold text-navy-900">{deal.car?.model}</td>
                    <td className="py-3 px-4">{deal.city?.name}</td>
                    <td className="py-3 px-4">
                      {deal.bookings?.filter((b: any) => b.paymentStatus === "PAID").length} / {deal.targetBuyers}
                    </td>
                    <td className="py-3 px-4 font-bold">{formatINR(deal.groupPrice)}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded font-bold text-[10px] bg-blue-100 text-blue-800">
                        {deal.status}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-right space-x-1">
                      <Link
                        href={`/deals/${deal.id}`}
                        className="px-2.5 py-1 bg-gray-100 hover:bg-gray-200 rounded text-gray-700 font-bold"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: DEALERS */}
      {activeTab === "DEALERS" && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden space-y-4 animate-in fade-in">
          <div className="p-6 pb-2">
            <h2 className="text-lg font-extrabold text-navy-900">Dealership Management & Approvals</h2>
            <p className="text-xs text-gray-500">Authorize or suspend local dealership accounts</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 uppercase text-gray-400 font-bold text-[10px]">
                <tr>
                  <th className="py-3 px-6">Showroom Name</th>
                  <th className="py-3 px-4">Representative</th>
                  <th className="py-3 px-4">City</th>
                  <th className="py-3 px-4">Approval Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {dealers.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50">
                    <td className="py-3.5 px-6 font-extrabold text-navy-900">{d.showroomName}</td>
                    <td className="py-3.5 px-4">
                      {d.name} (+91 {d.phone})
                    </td>
                    <td className="py-3.5 px-4 font-semibold">{d.city?.name}</td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                          d.approvalStatus === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {d.approvalStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-6 text-right space-x-2">
                      {d.approvalStatus === "APPROVED" ? (
                        <button
                          onClick={() => handleDealerStatus(d.id, "SUSPENDED")}
                          className="px-2.5 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded font-bold"
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          onClick={() => handleDealerStatus(d.id, "APPROVED")}
                          className="px-2.5 py-1 bg-emerald-600 text-white hover:bg-emerald-700 rounded font-bold"
                        >
                          Approve
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: QUOTATION APPROVALS */}
      {activeTab === "QUOTATIONS" && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs p-6 space-y-4 animate-in fade-in">
          <div>
            <h2 className="text-lg font-extrabold text-navy-900">Showroom Quotations Review</h2>
            <p className="text-xs text-gray-500">
              Rule 5: Dealership proposed group rates require Admin approval before setting final consumer prices
            </p>
          </div>

          <div className="space-y-4">
            {deals
              .flatMap((d) =>
                (d.quotations || []).map((q: any) => ({
                  ...q,
                  dealCar: d.car?.model,
                  dealCity: d.city?.name,
                  dealerName: d.dealer?.showroomName,
                }))
              )
              .map((q) => (
                <div
                  key={q.id}
                  className="p-5 rounded-2xl border border-gray-200 bg-gray-50/50 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-navy-900">{q.dealCar}</span>
                      <span className="text-gray-500">({q.dealCity})</span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          q.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : q.status === "REJECTED"
                            ? "bg-rose-100 text-rose-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {q.status}
                      </span>
                    </div>
                    <div className="text-gray-600">Showroom: {q.dealerName}</div>
                    <div className="font-black text-blue-700 text-sm">
                      Proposed Price: {formatINR(q.proposedPrice)} ({q.vehiclesCovered} units)
                    </div>
                    {q.includedBenefits && (
                      <div className="text-gray-500 text-[11px]">Benefits: {q.includedBenefits}</div>
                    )}
                  </div>

                  {q.status === "PENDING" && (
                    <div className="flex items-center gap-2 self-start md:self-auto">
                      <button
                        onClick={() => handleQuotationAction(q.id, "APPROVE")}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs"
                      >
                        Approve & Apply Group Price
                      </button>
                      <button
                        onClick={() => handleQuotationAction(q.id, "REJECT")}
                        className="px-3 py-2 bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold rounded-xl"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* TAB 5: REFUNDS */}
      {activeTab === "REFUNDS" && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden space-y-4 animate-in fade-in">
          <div className="p-6 pb-2">
            <h2 className="text-lg font-extrabold text-navy-900">Refund Processing & Auditing</h2>
            <p className="text-xs text-gray-500">
              Rule 8: Process eligible refunds back to the customer's original payment method via Razorpay Gateway
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 uppercase text-gray-400 font-bold text-[10px]">
                <tr>
                  <th className="py-3 px-6">Buyer</th>
                  <th className="py-3 px-4">Deal</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {refunds.map((r) => {
                  const isRefunded = r.status === "REFUNDED";
                  const isFailed = r.status === "REFUND_FAILED";
                  const isProcessing = r.status === "REFUND_PROCESSING";
                  const isStaleProcessing =
                    isProcessing && r.updatedAt && Date.now() - new Date(r.updatedAt).getTime() > 10 * 60 * 1000;
                  const canProcess = !isRefunded && (!isProcessing || isStaleProcessing);

                  return (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="py-3.5 px-6 font-bold text-gray-900">
                        {r.booking?.user?.name}
                        <div className="text-[10px] text-gray-400 font-normal">
                          +91 {r.booking?.user?.phone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-medium">
                        {r.booking?.deal?.car?.model} ({r.booking?.deal?.city?.name})
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-navy-900">{formatINR(r.amount)}</td>
                      <td className="py-3.5 px-4 text-gray-500 max-w-xs line-clamp-1">{r.reason}</td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                            isRefunded
                              ? "bg-emerald-100 text-emerald-800"
                              : isFailed
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right">
                        {canProcess && (
                          <button
                            onClick={() => handleProcessRefund(r.id)}
                            className={`px-3 py-1.5 text-white rounded-xl font-bold shadow-xs transition ${
                              isFailed || isStaleProcessing
                                ? "bg-rose-600 hover:bg-rose-700"
                                : "bg-emerald-600 hover:bg-emerald-700"
                            }`}
                          >
                            {isFailed || isStaleProcessing ? "Retry Refund" : "Process Refund"}
                          </button>
                        )}
                        {isProcessing && !isStaleProcessing && (
                          <span className="text-[11px] font-semibold text-amber-700">Processing...</span>
                        )}
                        {isRefunded && (
                          <span className="text-[11px] font-mono text-gray-400">
                            {r.providerRefundId}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Duplicate / Excess Payment Refunds */}
          <div className="border-t border-gray-200 pt-4">
            <div className="px-6 pb-2">
              <h3 className="text-sm font-extrabold text-navy-900">
                Duplicate / Excess Payment Refunds ({excessPayments.length})
              </h3>
              <p className="text-xs text-gray-500">
                Extra payments captured on already-paid bookings that must be refunded to buyers
              </p>
            </div>
            {excessPayments.length === 0 ? (
              <div className="px-6 pb-6 text-xs text-gray-400">No duplicate/excess payments recorded.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 uppercase text-gray-400 font-bold text-[10px]">
                    <tr>
                      <th className="py-3 px-6">Buyer</th>
                      <th className="py-3 px-4">Deal</th>
                      <th className="py-3 px-4">Payment ID</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {excessPayments.map((ep) => {
                      const isRefunded = ep.status === "REFUNDED";
                      const isFailed = ep.status === "REFUND_FAILED";
                      const isProcessing = ep.status === "REFUND_PROCESSING";
                      const isStaleProcessing =
                        isProcessing && ep.updatedAt && Date.now() - new Date(ep.updatedAt).getTime() > 10 * 60 * 1000;
                      const canProcess = !isRefunded && (!isProcessing || isStaleProcessing);

                      return (
                        <tr key={ep.id} className="hover:bg-gray-50">
                          <td className="py-3.5 px-6 font-bold text-gray-900">
                            {ep.booking?.user?.name}
                            <div className="text-[10px] text-gray-400 font-normal">
                              +91 {ep.booking?.user?.phone}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-medium">
                            {ep.booking?.deal?.car?.model} ({ep.booking?.deal?.city?.name})
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-gray-600">{ep.providerPaymentId}</td>
                          <td className="py-3.5 px-4 font-extrabold text-navy-900">{formatINR(ep.amount)}</td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2 py-0.5 rounded font-extrabold text-[10px] ${
                                isRefunded
                                  ? "bg-emerald-100 text-emerald-800"
                                  : isFailed
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                              }`}
                            >
                              {ep.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-6 text-right">
                            {canProcess && (
                              <button
                                onClick={() => handleProcessExcessRefund(ep.id)}
                                className={`px-3 py-1.5 text-white rounded-xl font-bold shadow-xs transition ${
                                  isFailed || isStaleProcessing
                                    ? "bg-rose-600 hover:bg-rose-700"
                                    : "bg-emerald-600 hover:bg-emerald-700"
                                }`}
                              >
                                {isFailed || isStaleProcessing ? "Retry Refund" : "Process Refund"}
                              </button>
                            )}
                            {isProcessing && !isStaleProcessing && (
                              <span className="text-[11px] font-semibold text-amber-700">Processing...</span>
                            )}
                            {isRefunded && (
                              <span className="text-[11px] font-mono text-gray-400">{ep.providerRefundId}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT */}
      {activeTab === "AUDIT" && analytics && (
        <div className="bg-white rounded-3xl border border-gray-200 shadow-xs p-6 space-y-4 animate-in fade-in">
          <div>
            <h2 className="text-lg font-extrabold text-navy-900">System Audit Trails</h2>
            <p className="text-xs text-gray-500">Immutable records of all critical business transactions</p>
          </div>

          <div className="space-y-3">
            {analytics.recentAuditLogs?.map((log: any) => (
              <div
                key={log.id}
                className="p-3.5 rounded-xl bg-gray-50 border border-gray-200/80 text-xs flex items-center justify-between"
              >
                <div>
                  <div className="font-extrabold text-navy-900">{log.action}</div>
                  <div className="text-[11px] text-gray-500">
                    Entity: {log.entityType} ({log.entityId.substring(0, 10)})
                  </div>
                </div>
                <div className="text-right text-[11px] text-gray-400">
                  <div>{log.actor?.name || "System"}</div>
                  <div>{new Date(log.createdAt).toLocaleTimeString()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CREATE DEAL MODAL */}
      {createDealOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 overflow-hidden space-y-5">
            <button
              onClick={() => setCreateDealOpen(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                <Plus className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-navy-900">Launch New Group Deal</h3>
                <p className="text-xs text-gray-500">Set car, dealer, city, and target threshold</p>
              </div>
            </div>

            <form onSubmit={handleCreateDealSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Select Car Model</label>
                <select
                  value={newDealCarId}
                  onChange={(e) => {
                    setNewDealCarId(e.target.value);
                    const car = carsList.find((c) => c.id === e.target.value);
                    if (car) {
                      setNewDealNormalPrice(String(car.basePrice));
                      setNewDealGroupPrice(String(car.basePrice - 50000));
                    }
                  }}
                  required
                  className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                >
                  <option value="">-- Choose Car --</option>
                  {carsList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.brandName} {c.model} - {c.variant}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">City</label>
                  <select
                    value={newDealCityId}
                    onChange={(e) => setNewDealCityId(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  >
                    <option value="">-- Choose City --</option>
                    {citiesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">Assigned Dealership</label>
                  <select
                    value={newDealDealerId}
                    onChange={(e) => setNewDealDealerId(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  >
                    <option value="">-- Choose Dealer --</option>
                    {dealers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.showroomName}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Standard Price (₹)</label>
                  <input
                    type="number"
                    value={newDealNormalPrice}
                    onChange={(e) => setNewDealNormalPrice(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Indicative Group Price (₹)</label>
                  <input
                    type="number"
                    value={newDealGroupPrice}
                    onChange={(e) => setNewDealGroupPrice(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Target Buyers Needed</label>
                  <input
                    type="number"
                    value={newDealTargetBuyers}
                    onChange={(e) => setNewDealTargetBuyers(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Deposit Amount (₹)</label>
                  <input
                    type="number"
                    value={newDealBookingAmount}
                    onChange={(e) => setNewDealBookingAmount(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCreateDealOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-navy-900 text-white rounded-xl font-bold"
                >
                  Launch Deal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
