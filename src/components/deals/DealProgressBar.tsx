import React from "react";
import { Users, CheckCircle2 } from "lucide-react";

interface DealProgressBarProps {
  joinedCount: number;
  targetBuyers: number;
  status: string;
  size?: "sm" | "md" | "lg";
}

export function DealProgressBar({
  joinedCount,
  targetBuyers,
  status,
  size = "md",
}: DealProgressBarProps) {
  const percent = Math.min(100, Math.round((joinedCount / targetBuyers) * 100));
  const remaining = Math.max(0, targetBuyers - joinedCount);
  const isUnlocked = status === "UNLOCKED" || percent >= 100;

  const heightClass = size === "sm" ? "h-2" : size === "lg" ? "h-3.5" : "h-2.5";

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <div className="flex items-center gap-1.5 font-bold text-gray-800">
          {isUnlocked ? (
            <span className="flex items-center gap-1 text-savings-dark font-extrabold">
              <CheckCircle2 className="w-3.5 h-3.5 text-savings" />
              Target Reached ({joinedCount}/{targetBuyers})
            </span>
          ) : (
            <span className="flex items-center gap-1 text-gray-700">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              <strong className="text-navy-900 font-extrabold">{joinedCount}</strong> / {targetBuyers} buyers joined
            </span>
          )}
        </div>
        <span
          className={`font-extrabold text-[11px] px-2 py-0.5 rounded-full ${
            isUnlocked
              ? "bg-savings-light text-savings-dark"
              : percent > 75
              ? "bg-blue-100 text-blue-800"
              : "bg-gray-100 text-gray-700"
          }`}
        >
          {percent}%
        </span>
      </div>

      {/* Progress track */}
      <div className={`w-full bg-gray-100 rounded-full overflow-hidden ${heightClass} p-0.5 border border-gray-200/80`}>
        <div
          className={`h-full rounded-full transition-all duration-500 ${
            isUnlocked
              ? "bg-gradient-to-r from-savings to-emerald-500"
              : "bg-gradient-to-r from-blue-600 to-indigo-600"
          }`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-[11px] text-gray-500 font-medium">
        {isUnlocked ? (
          <span className="text-savings-dark font-semibold">Deal Unlocked at confirmed showroom tariff</span>
        ) : (
          <span>
            <strong className="text-navy-900">{remaining} more</strong> {remaining === 1 ? "buyer" : "buyers"} needed to unlock
          </span>
        )}
      </div>
    </div>
  );
}
