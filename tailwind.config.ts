import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#f0f4f9",
          100: "#dbe4f1",
          200: "#bccde4",
          300: "#92b0d3",
          400: "#638ebf",
          500: "#4372ab",
          600: "#325a91",
          700: "#284976",
          800: "#1b3558",
          900: "#102A56", // Brand Primary
          950: "#091731",
        },
        brand: {
          navy: "#102A56",
          blue: "#2563EB",
          green: "#16A34A",
          dark: "#172033",
          bg: "#F8FAFC",
        },
        savings: {
          DEFAULT: "#16A34A",
          dark: "#15803d",
          light: "#dcfce7",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        premium: "0 10px 30px -10px rgba(16, 42, 86, 0.08)",
        "premium-hover": "0 20px 40px -15px rgba(16, 42, 86, 0.16)",
      },
    },
  },
  plugins: [],
};

export default config;
