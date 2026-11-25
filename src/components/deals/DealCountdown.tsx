"use client";

import React, { useState, useEffect } from "react";
import { Clock, AlertCircle } from "lucide-react";

interface DealCountdownProps {
  deadline: string | Date;
  compact?: boolean;
}

export function DealCountdown({ deadline, compact = false }: DealCountdownProps) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false });

  useEffect(() => {
    function calculateTime() {
      const target = new Date(deadline).getTime();
      const now = new Date().getTime();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft({ days, hours, minutes, seconds, isExpired: false });
    }

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [deadline]);

  if (timeLeft.isExpired) {
    return (
      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-md">
        <AlertCircle className="w-3.5 h-3.5" />
        <span>Campaign Closed</span>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-1 rounded-md">
        <Clock className="w-3.5 h-3.5 text-blue-600" />
        <span>
          {timeLeft.days > 0 ? `${timeLeft.days}d ` : ""}
          {timeLeft.hours}h {timeLeft.minutes}m left
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-center">
      <div className="bg-navy-900 text-white rounded-lg px-2.5 py-1.5 min-w-[48px]">
        <div className="text-base font-extrabold">{timeLeft.days}</div>
        <div className="text-[9px] uppercase font-bold text-gray-300">Days</div>
      </div>
      <span className="text-gray-400 font-bold">:</span>
      <div className="bg-navy-900 text-white rounded-lg px-2.5 py-1.5 min-w-[48px]">
        <div className="text-base font-extrabold">{timeLeft.hours}</div>
        <div className="text-[9px] uppercase font-bold text-gray-300">Hours</div>
      </div>
      <span className="text-gray-400 font-bold">:</span>
      <div className="bg-navy-900 text-white rounded-lg px-2.5 py-1.5 min-w-[48px]">
        <div className="text-base font-extrabold">{timeLeft.minutes}</div>
        <div className="text-[9px] uppercase font-bold text-gray-300">Mins</div>
      </div>
      <span className="text-gray-400 font-bold">:</span>
      <div className="bg-navy-900 text-white rounded-lg px-2.5 py-1.5 min-w-[48px]">
        <div className="text-base font-extrabold">{timeLeft.seconds}</div>
        <div className="text-[9px] uppercase font-bold text-gray-300">Secs</div>
      </div>
    </div>
  );
}
