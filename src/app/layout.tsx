import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { CityProvider } from "@/context/CityContext";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { CitySelectorModal } from "@/components/layout/CitySelectorModal";

export const metadata: Metadata = {
  title: "GroupCar — India's Group Car Buying Platform | Buy Together. Save Together.",
  description:
    "Join verified buyers in your city, unlock special negotiated dealership discounts on new cars, and save big on top brands like Tata, Hyundai, Maruti Suzuki, Mahindra, and Kia.",
  keywords: [
    "group car buying India",
    "car discount Rohtak",
    "car group buy Delhi",
    "car deals",
    "Tata Nexon discount",
    "Hyundai Creta group buy",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script src="https://checkout.razorpay.com/v1/checkout.js" async />
      </head>
      <body className="min-h-screen flex flex-col font-sans bg-[#F8FAFC] text-[#172033]">
        <AuthProvider>
          <CityProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <CitySelectorModal />
          </CityProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
