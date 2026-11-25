"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { formatINR, formatCompactINR } from "@/lib/currency";
import { DealProgressBar } from "./DealProgressBar";
import { DealCountdown } from "./DealCountdown";
import { WhatsAppShareButton } from "./WhatsAppShareButton";
import { MapPin, Fuel, Gauge, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";

interface DealCardProps {
  deal: {
    id: string;
    normalPrice: number;
    groupPrice: number;
    savings: number;
    savingsPercent: number;
    targetBuyers: number;
    joinedCount: number;
    progressPercent: number;
    deadline: string | Date;
    status: string;
    isFeatured?: boolean;
    car: {
      model: string;
      variant: string;
      fuelType: string;
      transmission: string;
      imageUrl: string;
      brand?: { name: string };
    };
    city: {
      name: string;
      state: string;
    };
    dealer?: {
      showroomName: string;
    };
  };
}

export function DealCard({ deal }: DealCardProps) {
  const isUnlocked = deal.status === "UNLOCKED";
  const isExpired = deal.status === "EXPIRED";

  return (
    <div className="group relative bg-white rounded-2xl border border-gray-200 shadow-premium hover:shadow-premium-hover transition-all duration-300 flex flex-col overflow-hidden">
      {/* Top Banner Badges */}
      <div className="relative h-52 w-full bg-gray-100 overflow-hidden">
        <Image
          src={deal.car.imageUrl}
          alt={`${deal.car.model} in ${deal.city.name}`}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover group-hover:scale-105 transition-transform duration-500"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
          <div className="flex items-center gap-1.5">
            <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[11px] font-bold text-gray-800 shadow-xs pointer-events-auto">
              <MapPin className="w-3 h-3 text-blue-600" />
              {deal.city.name}
            </span>

            {deal.isFeatured && (
              <span className="flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-xs">
                <Sparkles className="w-3 h-3" />
                Featured
              </span>
            )}
          </div>

          <div className="pointer-events-auto">
            {isUnlocked ? (
              <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold tracking-wide shadow-sm animate-pulse-subtle">
                Deal Unlocked
              </span>
            ) : isExpired ? (
              <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold shadow-sm">
                Expired
              </span>
            ) : (
              <span className="px-2.5 py-1 rounded-full bg-blue-600 text-white text-[11px] font-bold shadow-sm">
                Live Group
              </span>
            )}
          </div>
        </div>

        {/* Bottom Bar inside image */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-xs">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-md font-medium text-[11px] flex items-center gap-1">
              <Fuel className="w-3 h-3 text-emerald-400" />
              {deal.car.fuelType}
            </span>
            <span className="px-2 py-0.5 rounded bg-black/60 backdrop-blur-md font-medium text-[11px] flex items-center gap-1">
              <Gauge className="w-3 h-3 text-blue-400" />
              {deal.car.transmission}
            </span>
          </div>

          <DealCountdown deadline={deal.deadline} compact />
        </div>
      </div>

      {/* Card Content */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          {/* Brand & Model */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {deal.car.brand?.name || "Verified Brand"}
              </p>
              <h3 className="text-lg font-extrabold text-navy-900 group-hover:text-blue-600 transition">
                {deal.car.model}
              </h3>
            </div>
            <WhatsAppShareButton
              dealId={deal.id}
              carName={deal.car.model}
              cityName={deal.city.name}
              variant="icon"
            />
          </div>

          <p className="text-xs text-gray-600 line-clamp-1 mt-0.5">{deal.car.variant}</p>

          {/* Pricing Grid */}
          <div className="mt-4 p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold text-gray-400 block tracking-wider">
                Group Price (Indicative)
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-lg font-black text-navy-900">{formatINR(deal.groupPrice)}</span>
                <span className="text-xs text-gray-400 line-through">{formatINR(deal.normalPrice)}</span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-savings-dark block tracking-wider">
                Group Savings
              </span>
              <span className="text-sm font-extrabold text-savings-dark bg-savings-light px-2 py-0.5 rounded-md">
                Save {formatINR(deal.savings)} ({deal.savingsPercent}%)
              </span>
            </div>
          </div>
        </div>

        {/* Progress Tracker */}
        <div className="space-y-3 pt-1">
          <DealProgressBar
            joinedCount={deal.joinedCount}
            targetBuyers={deal.targetBuyers}
            status={deal.status}
            size="sm"
          />

          <div className="flex items-center justify-between pt-2 border-t border-gray-100">
            <div className="flex items-center gap-1 text-[11px] text-gray-500 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
              <span>₹5,000 Refundable Deposit</span>
            </div>

            <Link
              href={`/deals/${deal.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-navy-900 hover:bg-blue-600 shadow-sm transition"
            >
              <span>View Deal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
