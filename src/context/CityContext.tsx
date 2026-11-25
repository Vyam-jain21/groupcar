"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { CitySummary } from "@/types";

interface CityContextType {
  selectedCity: CitySummary | null;
  cities: CitySummary[];
  setSelectedCity: (city: CitySummary) => void;
  isCityModalOpen: boolean;
  setIsCityModalOpen: (open: boolean) => void;
  loading: boolean;
}

const CityContext = createContext<CityContextType | undefined>(undefined);

export function CityProvider({ children }: { children: React.ReactNode }) {
  const [cities, setCities] = useState<CitySummary[]>([]);
  const [selectedCity, setSelectedCityState] = useState<CitySummary | null>(null);
  const [isCityModalOpen, setIsCityModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCities() {
      try {
        const res = await fetch("/api/cities");
        const data = await res.json();
        if (data.success && data.cities?.length) {
          setCities(data.cities);

          // Check saved preference
          const savedSlug = localStorage.getItem("groupcar_preferred_city");
          const found = data.cities.find((c: CitySummary) => c.slug === savedSlug);
          if (found) {
            setSelectedCityState(found);
          } else {
            // Default to Rohtak or Delhi
            setSelectedCityState(data.cities[0]);
          }
        }
      } catch (err) {
        console.error("Failed to fetch cities", err);
      } finally {
        setLoading(false);
      }
    }
    fetchCities();
  }, []);

  const setSelectedCity = (city: CitySummary) => {
    setSelectedCityState(city);
    localStorage.setItem("groupcar_preferred_city", city.slug);
  };

  return (
    <CityContext.Provider
      value={{
        selectedCity,
        cities,
        setSelectedCity,
        isCityModalOpen,
        setIsCityModalOpen,
        loading,
      }}
    >
      {children}
    </CityContext.Provider>
  );
}

export function useCity() {
  const context = useContext(CityContext);
  if (!context) {
    throw new Error("useCity must be used within a CityProvider");
  }
  return context;
}
