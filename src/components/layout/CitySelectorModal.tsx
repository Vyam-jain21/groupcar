"use client";

import React from "react";
import { useCity } from "@/context/CityContext";
import { MapPin, X, Check } from "lucide-react";

export function CitySelectorModal() {
  const { isCityModalOpen, setIsCityModalOpen, cities, selectedCity, setSelectedCity } = useCity();

  if (!isCityModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 overflow-hidden">
        <button
          onClick={() => setIsCityModalOpen(false)}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 transition"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 mb-2">
          <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">Select Your City</h3>
            <p className="text-xs text-gray-500">Group deals are organized with authorized dealers in your city</p>
          </div>
        </div>

        <div className="mt-5 space-y-2">
          {cities.map((city) => {
            const isSelected = selectedCity?.id === city.id;
            return (
              <button
                key={city.id}
                onClick={() => {
                  setSelectedCity(city);
                  setIsCityModalOpen(false);
                }}
                className={`w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition ${
                  isSelected
                    ? "border-blue-600 bg-blue-50/50 text-blue-900 font-medium ring-1 ring-blue-600"
                    : "border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-800"
                }`}
              >
                <div>
                  <div className="font-semibold text-sm">{city.name}</div>
                  <div className="text-xs text-gray-500">{city.state}</div>
                </div>
                <div className="flex items-center gap-2">
                  {typeof city.activeDealsCount === "number" && (
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full font-medium">
                      {city.activeDealsCount} live {city.activeDealsCount === 1 ? "deal" : "deals"}
                    </span>
                  )}
                  {isSelected && <Check className="w-4 h-4 text-blue-600" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 pt-4 border-t border-gray-100 text-center">
          <p className="text-xs text-gray-500">
            More cities across Haryana, Delhi NCR and Uttar Pradesh launching soon!
          </p>
        </div>
      </div>
    </div>
  );
}
