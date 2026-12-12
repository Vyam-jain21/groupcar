"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCity } from "@/context/CityContext";
import { DealCard } from "@/components/deals/DealCard";
import {
  Car,
  Search,
  ShieldCheck,
  TrendingDown,
  Users2,
  Building,
  CheckCircle,
  HelpCircle,
  ArrowRight,
  Sparkles,
  ChevronRight,
} from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const { cities, selectedCity } = useCity();

  // Search widget state
  const [searchCity, setSearchCity] = useState("all");
  const [searchBrand, setSearchBrand] = useState("all");
  const [searchBudget, setSearchBudget] = useState("all");

  const [featuredDeals, setFeaturedDeals] = useState<any[]>([]);
  const [unlockedDeals, setUnlockedDeals] = useState<any[]>([]);
  const [brandsList, setBrandsList] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  // Sync search widget with selectedCity if available
  useEffect(() => {
    if (selectedCity) {
      setSearchCity(selectedCity.id);
    }
  }, [selectedCity]);

  useEffect(() => {
    async function loadDeals() {
      try {
        const res = await fetch("/api/deals");
        const data = await res.json();
        if (data.success && data.deals) {
          const featured = data.deals.filter((d: any) => d.isFeatured || d.status === "OPEN").slice(0, 3);
          const unlocked = data.deals.filter((d: any) => d.status === "UNLOCKED").slice(0, 2);
          setFeaturedDeals(featured);
          setUnlockedDeals(unlocked);
        }
      } catch (err) {
        console.error("Failed to load featured deals", err);
      } finally {
        setLoading(false);
      }
    }
    loadDeals();
    fetch("/api/brands")
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.brands)) {
          setBrandsList(data.brands);
        }
      })
      .catch(() => {});
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = new URLSearchParams();
    if (searchCity && searchCity !== "all") query.set("city", searchCity);
    if (searchBrand && searchBrand !== "all") query.set("brand", searchBrand);
    if (searchBudget && searchBudget !== "all") query.set("budget", searchBudget);
    router.push(`/deals?${query.toString()}`);
  };

  const brands = [
    { name: "Tata", models: "Nexon, Harrier, Safari", query: "Tata" },
    { name: "Hyundai", models: "Creta, Venue, Verna", query: "Hyundai" },
    { name: "Maruti Suzuki", models: "Brezza, Grand Vitara, Baleno", query: "Maruti Suzuki" },
    { name: "Mahindra", models: "XUV 3XO, Thar, Scorpio-N", query: "Mahindra" },
    { name: "Kia", models: "Seltos, Sonet, Carens", query: "Kia" },
  ];

  const faqs = [
    {
      q: "How does GroupCar unlock discounts on brand-new cars?",
      a: "Car dealerships offer volume-based incentives to large corporate buyers. GroupCar pools verified retail buyers in the same city interested in the same vehicle. When our group reaches the agreed target (e.g., 15 or 20 buyers), the dealership extends bulk commercial discounts directly to each member.",
    },
    {
      q: "Where do I take physical delivery and complete registration?",
      a: "GroupCar is a facilitator, not a dealership. Your vehicle purchase invoice, RTO registration, state taxes, insurance, warranty, and physical delivery are handled directly at the authorized brand dealership in your city.",
    },
    {
      q: "Is my ₹5,000 booking deposit refundable?",
      a: "Yes, 100% fully refundable. If a group deal does not reach its target buyer count before the deadline, your deposit is automatically refunded to your original payment method. No deductions, no hidden cancellation charges.",
    },
    {
      q: "Can I choose my preferred car color and accessories?",
      a: "Yes! The group discount applies to the vehicle's ex-showroom tariff. When the deal unlocks and you finalize paperwork at the dealership, you choose your preferred color, factory accessories, insurance package, and payment method (cash/loan).",
    },
    {
      q: "Are the displayed group prices guaranteed?",
      a: "Displayed prices are marked as indicative group targets based on preliminary showroom discussions until authorized dealership management signs an official binding quotation. Once approved by our team, the offer becomes locked for all group members.",
    },
  ];

  return (
    <div className="flex flex-col">
      {/* HERO SECTION */}
      <section className="relative bg-gradient-to-b from-navy-950 via-navy-900 to-navy-900 text-white overflow-hidden pt-12 pb-24 lg:pt-20 lg:pb-32">
        {/* Subtle background glow */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-300 text-xs font-bold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                <span>India's Pioneer Group Car Buying Marketplace</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight">
                Your Dream Car. <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-sky-300 to-emerald-400">
                  A Better Price.
                </span>{" "}
                Together.
              </h1>

              <p className="text-base sm:text-lg text-gray-300 max-w-2xl font-normal leading-relaxed">
                Join verified buyers in your city, pool your purchasing power, and unlock exclusive bulk discounts
                negotiated directly with authorized dealerships.
              </p>

              <div className="flex flex-col sm:flex-row items-center gap-4 justify-center lg:justify-start pt-2">
                <Link
                  href="/deals"
                  className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-sm shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2"
                >
                  <span>Explore Group Deals</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/how-it-works"
                  className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm border border-white/20 transition flex items-center justify-center"
                >
                  How It Works
                </Link>
              </div>

              {/* Trust Indicators */}
              <div className="pt-6 grid grid-cols-3 gap-4 border-t border-white/10 text-xs">
                <div>
                  <div className="font-extrabold text-white text-lg">₹50,000+</div>
                  <div className="text-gray-400 text-[11px]">Avg. Member Savings</div>
                </div>
                <div>
                  <div className="font-extrabold text-emerald-400 text-lg">100%</div>
                  <div className="text-gray-400 text-[11px]">Refundable Deposit</div>
                </div>
                <div>
                  <div className="font-extrabold text-white text-lg">Direct</div>
                  <div className="text-gray-400 text-[11px]">Authorized Dealership</div>
                </div>
              </div>
            </div>

            {/* Right Hero Image Card */}
            <div className="lg:col-span-5 relative">
              <div className="relative rounded-2xl overflow-hidden border border-white/20 shadow-2xl bg-navy-800/80">
                <div className="relative h-72 sm:h-80 w-full">
                  <Image
                    src="https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=1000&q=80"
                    alt="Premium Hyundai Creta in Dealership"
                    fill
                    priority
                    sizes="(max-width: 768px) 100vw, 500px"
                    className="object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-transparent to-transparent" />
                </div>

                {/* Floating Deal Preview Badge */}
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-2.5 py-0.5 rounded-full font-bold">
                      Recently Unlocked in Delhi
                    </span>
                    <span className="text-gray-400 font-medium">15/15 Buyers</span>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-white">Hyundai Creta SX (O)</h3>
                    <p className="text-xs text-gray-400">Apex Hyundai Plaza, South Delhi</p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                    <div>
                      <span className="text-gray-400 block text-[10px]">Confirmed Price</span>
                      <span className="font-black text-white text-base">₹15,75,000</span>
                    </div>
                    <div className="text-right">
                      <span className="text-emerald-400 block text-[10px] font-bold">Total Group Savings</span>
                      <span className="font-extrabold text-emerald-400 text-sm">₹75,000 / Buyer</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* SEARCH COMPONENT WIDGET */}
          <div className="mt-14 p-4 sm:p-5 rounded-2xl bg-white text-gray-900 shadow-2xl border border-gray-100 max-w-5xl mx-auto -mb-36 relative z-20">
            <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
              {/* City */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                  01. Select City
                </label>
                <select
                  value={searchCity}
                  onChange={(e) => setSearchCity(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
                >
                  <option value="all">All Cities</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.state})
                    </option>
                  ))}
                </select>
              </div>

              {/* Brand */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                  02. Select Brand
                </label>
                <select
                  value={searchBrand}
                  onChange={(e) => setSearchBrand(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
                >
                  <option value="all">All Brands</option>
                  {brandsList.length > 0 ? (
                    brandsList.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="Tata">Tata Motors</option>
                      <option value="Hyundai">Hyundai</option>
                      <option value="Maruti Suzuki">Maruti Suzuki</option>
                      <option value="Mahindra">Mahindra</option>
                      <option value="Kia">Kia Motors</option>
                    </>
                  )}
                </select>
              </div>

              {/* Budget */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5 uppercase tracking-wider">
                  03. Budget
                </label>
                <select
                  value={searchBudget}
                  onChange={(e) => setSearchBudget(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
                >
                  <option value="all">Any Budget</option>
                  <option value="under_10">Under ₹10 Lakh</option>
                  <option value="10_15">₹10 Lakh – ₹15 Lakh</option>
                  <option value="15_20">₹15 Lakh – ₹20 Lakh</option>
                  <option value="above_20">Above ₹20 Lakh</option>
                </select>
              </div>

              {/* Submit CTA */}
              <div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-5 bg-navy-900 hover:bg-blue-600 text-white font-extrabold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2 h-[42px]"
                >
                  <Search className="w-4 h-4" />
                  <span>Find Group Deals</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS (3 STEPS) */}
      <section className="pt-44 pb-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto space-y-3 mb-16">
            <span className="text-xs font-extrabold uppercase text-blue-600 tracking-wider">
              Simple 3-Step Process
            </span>
            <h2 className="text-3xl font-black text-navy-900 tracking-tight sm:text-4xl">
              How GroupCar Works
            </h2>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              We aggregate individual retail buyers into organized high-volume buying groups to unlock institutional pricing.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Step 1 */}
            <div className="relative p-7 rounded-2xl border border-gray-200 bg-gray-50/50 hover:bg-white hover:shadow-premium transition space-y-4">
              <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-black text-lg">
                01
              </div>
              <h3 className="text-lg font-extrabold text-navy-900">JOIN A GROUP</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Choose your favourite car model and join fellow verified car buyers in your city with a refundable ₹5,000 deposit.
              </p>
              <div className="pt-2 text-xs text-blue-600 font-semibold flex items-center gap-1">
                <span>Select City & Variant</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Step 2 */}
            <div className="relative p-7 rounded-2xl border border-gray-200 bg-gray-50/50 hover:bg-white hover:shadow-premium transition space-y-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black text-lg">
                02
              </div>
              <h3 className="text-lg font-extrabold text-navy-900">UNLOCK THE PRICE</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                When enough buyers join the group (e.g. 15 or 20 buyers), the campaign locks in the authorized dealer's special group price.
              </p>
              <div className="pt-2 text-xs text-emerald-600 font-semibold flex items-center gap-1">
                <span>Direct Showroom Quotation</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </div>

            {/* Step 3 */}
            <div className="relative p-7 rounded-2xl border border-gray-200 bg-gray-50/50 hover:bg-white hover:shadow-premium transition space-y-4">
              <div className="w-12 h-12 rounded-xl bg-navy-900 text-white flex items-center justify-center font-black text-lg">
                03
              </div>
              <h3 className="text-lg font-extrabold text-navy-900">BUY AND SAVE</h3>
              <p className="text-xs text-gray-600 leading-relaxed">
                Complete your car purchase, registration and vehicle handover directly with the authorized dealership at the negotiated group price.
              </p>
              <div className="pt-2 text-xs text-navy-900 font-semibold flex items-center gap-1">
                <span>Direct Dealership Invoicing</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED LIVE DEALS */}
      <section className="py-20 bg-gray-50 border-y border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="text-xs font-bold uppercase text-blue-600 tracking-wider">
                Active Campaigns in {selectedCity?.name || "India"}
              </span>
              <h2 className="text-3xl font-black text-navy-900 tracking-tight">
                Featured Group Deals
              </h2>
              <p className="text-xs text-gray-500">
                Live buyer groups currently forming in your region with authorized dealerships
              </p>
            </div>

            <Link
              href="/deals"
              className="inline-flex items-center gap-2 text-xs font-extrabold text-blue-600 hover:text-navy-900 transition"
            >
              <span>View All Available Deals</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-96 rounded-2xl bg-gray-200 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {featuredDeals.map((deal) => (
                <DealCard key={deal.id} deal={deal} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* POPULAR BRANDS */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center space-y-1">
            <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Automakers</span>
            <h3 className="text-2xl font-black text-navy-900">Popular Car Brands</h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {brands.map((b) => (
              <Link
                key={b.name}
                href={`/deals?brand=${encodeURIComponent(b.name)}`}
                className="p-5 rounded-2xl border border-gray-200 hover:border-blue-600 hover:shadow-premium bg-gray-50/50 hover:bg-white transition text-center space-y-2 group"
              >
                <div className="w-12 h-12 mx-auto rounded-full bg-white shadow-xs border border-gray-100 flex items-center justify-center font-black text-navy-900 group-hover:bg-blue-600 group-hover:text-white transition">
                  {b.name.charAt(0)}
                </div>
                <div className="font-extrabold text-sm text-navy-900">{b.name}</div>
                <div className="text-[11px] text-gray-500 line-clamp-1">{b.models}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* VALUE PROPOSITION: WHY GROUPCAR? */}
      <section className="py-20 bg-navy-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl mx-auto text-center space-y-3">
            <span className="text-xs font-bold uppercase text-blue-400 tracking-wider">Value Proposition</span>
            <h2 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
              Why Buy Your Next Car With GroupCar?
            </h2>
            <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
              Traditional car buying involves solitary haggling and uncertain showroom pricing. We replace the stress with collective bargaining power and full institutional transparency.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
                <TrendingDown className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white">Guaranteed Group Rates</h4>
              <p className="text-xs text-gray-300 leading-relaxed">
                Unlock ₹40,000 to ₹1,20,000 in bulk corporate discounts negotiated directly with local authorized dealer principals.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white">100% Refundable Deposits</h4>
              <p className="text-xs text-gray-300 leading-relaxed">
                If the group does not reach its target buyer count before deadline, your ₹5,000 booking fee is returned in full without hesitation.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
                <Building className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white">Authorized Showrooms Only</h4>
              <p className="text-xs text-gray-300 leading-relaxed">
                Direct vehicle delivery, manufacturer warranty, state RTO registration and original tax invoices straight from authorized dealerships.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white/5 border border-white/10 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Users2 className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-white">Zero Broker Markups</h4>
              <p className="text-xs text-gray-300 leading-relaxed">
                We are a technology marketplace connecting buyers to authorized dealers. We do not sell cars or add hidden broker commissions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* DEALER PARTNERSHIP BANNER */}
      <section className="py-16 bg-gradient-to-r from-blue-700 to-navy-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8 p-8 sm:p-12 rounded-3xl bg-white/10 border border-white/20 backdrop-blur-md">
            <div className="space-y-3 max-w-2xl text-center lg:text-left">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-200">
                For Authorized Automobile Dealerships
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-white">
                Partner with GroupCar to Sell More Inventory in Batches
              </h3>
              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                Connect directly with verified, deposit-backed car buyers in Rohtak, Delhi NCR and surrounding cities. Reduce customer acquisition costs and clear variant allocations fast.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              <Link
                href="/for-dealers"
                className="px-6 py-3.5 rounded-xl bg-white text-navy-900 font-extrabold text-xs hover:bg-gray-100 shadow-lg transition text-center"
              >
                Showroom Partner Registration
              </Link>
              <Link
                href="/login"
                className="px-6 py-3.5 rounded-xl bg-navy-950/70 text-white font-bold text-xs hover:bg-navy-950 border border-white/20 transition text-center"
              >
                Dealer Portal Login
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ SECTION */}
      <section className="py-20 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-2">
            <span className="text-xs font-bold uppercase text-blue-600 tracking-wider">Got Questions?</span>
            <h2 className="text-3xl font-black text-navy-900 tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-xs text-gray-500">
              Clear answers regarding our group-buying campaigns, showroom handovers and financial safety
            </p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <div key={idx} className="p-5 rounded-2xl border border-gray-200 bg-gray-50/40 space-y-2">
                <div className="flex items-start gap-3">
                  <HelpCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                  <h4 className="text-sm font-extrabold text-navy-900">{faq.q}</h4>
                </div>
                <p className="text-xs text-gray-600 pl-8 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
