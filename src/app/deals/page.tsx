"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { DealCard } from "@/components/deals/DealCard";
import { useCity } from "@/context/CityContext";
import {
  Filter,
  SlidersHorizontal,
  RotateCcw,
  Search,
  Sparkles,
  Car,
  ChevronDown,
} from "lucide-react";

function DealsContent() {
  const searchParams = useSearchParams();
  const { cities } = useCity();

  const [deals, setDeals] = useState<any[]>([]);
  const [brandsList, setBrandsList] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  // Filters state
  const [city, setCity] = useState(searchParams.get("city") || "all");
  const [brand, setBrand] = useState(searchParams.get("brand") || "all");
  const [fuelType, setFuelType] = useState(searchParams.get("fuelType") || "all");
  const [transmission, setTransmission] = useState(searchParams.get("transmission") || "all");
  const [status, setStatus] = useState(searchParams.get("status") || "all");
  const [sortBy, setSortBy] = useState("savings_desc");
  const [budgetRange, setBudgetRange] = useState(searchParams.get("budget") || "all");

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  useEffect(() => {
    async function loadBrands() {
      try {
        const res = await fetch("/api/brands");
        const data = await res.json();
        if (data.success && Array.isArray(data.brands)) {
          setBrandsList(data.brands);
          setBrand((prev) => {
            if (prev === "all") return prev;
            const byName = data.brands.find((b: { id: string; name: string }) => b.name === prev);
            return byName ? byName.id : prev;
          });
        }
      } catch (err) {
        console.error("Error fetching brands:", err);
      }
    }
    loadBrands();
  }, []);

  useEffect(() => {
    async function fetchFilteredDeals() {
      setLoading(true);
      try {
        const query = new URLSearchParams();
        if (city !== "all") query.set("city", city);
        if (brand !== "all") query.set("brand", brand);
        if (fuelType !== "all") query.set("fuelType", fuelType);
        if (transmission !== "all") query.set("transmission", transmission);
        if (status !== "all") query.set("status", status);
        if (sortBy) query.set("sortBy", sortBy);

        if (budgetRange === "under_10") {
          query.set("maxPrice", "1000000");
        } else if (budgetRange === "10_15") {
          query.set("minPrice", "1000000");
          query.set("maxPrice", "1500000");
        } else if (budgetRange === "15_20") {
          query.set("minPrice", "1500000");
          query.set("maxPrice", "2000000");
        } else if (budgetRange === "above_20") {
          query.set("minPrice", "2000000");
        }

        const res = await fetch(`/api/deals?${query.toString()}`);
        const data = await res.json();
        if (data.success) {
          setDeals(data.deals || []);
        }
      } catch (err) {
        console.error("Error fetching deals:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchFilteredDeals();
  }, [city, brand, fuelType, transmission, status, sortBy, budgetRange]);

  const handleResetFilters = () => {
    setCity("all");
    setBrand("all");
    setFuelType("all");
    setTransmission("all");
    setStatus("all");
    setSortBy("savings_desc");
    setBudgetRange("all");
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-gray-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-blue-600">
              Direct Dealership Groups
            </span>
            <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
              Verified Offers
            </span>
          </div>
          <h1 className="text-3xl font-black text-navy-900 tracking-tight">Explore Group Deals</h1>
          <p className="text-xs text-gray-500">
            Pool orders with nearby car buyers and unlock maximum showroom discounts
          </p>
        </div>

        {/* Sorting Dropdown */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
            className="md:hidden flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-xl text-xs font-bold text-gray-700 bg-white"
          >
            <Filter className="w-4 h-4 text-blue-600" />
            <span>Filters</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 font-semibold hidden sm:inline">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-white border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold text-navy-900 focus:outline-none focus:ring-2 focus:ring-blue-600 transition shadow-xs"
            >
              <option value="savings_desc">Highest Savings (₹)</option>
              <option value="price_asc">Lowest Group Price</option>
              <option value="popular">Most Popular (Progress %)</option>
              <option value="ending_soon">Ending Soonest</option>
              <option value="newest">Recently Added</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Grid: Sidebar + Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-8 items-start">
        {/* Left Filter Sidebar */}
        <div
          className={`space-y-6 bg-white p-5 rounded-2xl border border-gray-200 shadow-xs md:block ${
            mobileFilterOpen ? "block" : "hidden"
          }`}
        >
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-navy-900" />
              <span className="font-extrabold text-sm text-navy-900">Filter Deals</span>
            </div>
            <button
              onClick={handleResetFilters}
              className="text-xs text-blue-600 hover:text-navy-900 font-semibold flex items-center gap-1 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          {/* City Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
              City
            </label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
            >
              <option value="all">All Cities</option>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.state})
                </option>
              ))}
            </select>
          </div>

          {/* Brand Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
              Brand
            </label>
            <select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
            >
              <option value="all">All Brands</option>
              {brandsList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {/* Deal Status Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
              Deal Status
            </label>
            <div className="space-y-1.5">
              {[
                { label: "All Statuses", val: "all" },
                { label: "Live / Forming Groups", val: "OPEN" },
                { label: "Unlocked (Target Reached)", val: "UNLOCKED" },
                { label: "Closed / Expired", val: "EXPIRED" },
              ].map((st) => (
                <label
                  key={st.val}
                  className="flex items-center gap-2 text-xs text-gray-700 font-medium cursor-pointer hover:text-navy-900"
                >
                  <input
                    type="radio"
                    name="deal_status"
                    checked={status === st.val}
                    onChange={() => setStatus(st.val)}
                    className="text-blue-600 focus:ring-blue-500 rounded"
                  />
                  <span>{st.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Budget Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
              Price Range
            </label>
            <select
              value={budgetRange}
              onChange={(e) => setBudgetRange(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
            >
              <option value="all">All Budgets</option>
              <option value="under_10">Under ₹10 Lakh</option>
              <option value="10_15">₹10 Lakh – ₹15 Lakh</option>
              <option value="15_20">₹15 Lakh – ₹20 Lakh</option>
              <option value="above_20">Above ₹20 Lakh</option>
            </select>
          </div>

          {/* Fuel Type */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
              Fuel Type
            </label>
            <select
              value={fuelType}
              onChange={(e) => setFuelType(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
            >
              <option value="all">Any Fuel</option>
              <option value="PETROL">Petrol</option>
              <option value="DIESEL">Diesel</option>
              <option value="ELECTRIC">Electric</option>
              <option value="HYBRID">Hybrid</option>
            </select>
          </div>

          {/* Transmission */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-gray-700 block uppercase tracking-wider">
              Transmission
            </label>
            <select
              value={transmission}
              onChange={(e) => setTransmission(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
            >
              <option value="all">Any Transmission</option>
              <option value="MANUAL">Manual</option>
              <option value="AUTOMATIC">Automatic</option>
            </select>
          </div>
        </div>

        {/* Right Deals Grid */}
        <div className="md:col-span-3 space-y-6">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>
              Showing <strong className="text-navy-900">{deals.length}</strong> group{" "}
              {deals.length === 1 ? "deal" : "deals"}
            </span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-96 rounded-2xl bg-gray-200 animate-pulse" />
              ))}
            </div>
          ) : deals.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-2xl border border-gray-200 space-y-3">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto text-gray-400">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-base font-extrabold text-navy-900">No matching deals found</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                Try loosening your filters or switching your city to view available group campaigns.
              </p>
              <button
                onClick={handleResetFilters}
                className="mt-2 px-4 py-2 bg-navy-900 text-white text-xs font-bold rounded-xl"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 gap-6">
              {deals.map((deal) => (
                <DealCard key={deal.id} deal={deal} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ExploreDealsPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs">Loading GroupCar deals...</div>}>
      <DealsContent />
    </Suspense>
  );
}
