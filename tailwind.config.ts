import type { Config } from "tailwindcss";

export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        blush: { 50: "#FDF7F6", 100: "#FAEDEB", 200: "#F4DAD6", 300: "#EBC2BC", 400: "#DFA49C" },
        rose: { gold: "#B76E79", deep: "#9A5560", light: "#D4A0A7" },
        champagne: { 50: "#FBF7F0", 100: "#F7EFE2", 200: "#EFDFC5", 300: "#E3CBA4", 400: "#C9A97A" },
        ink: { DEFAULT: "#151214", soft: "#2A2427", muted: "#6B6064" },
      },
      fontFamily: {
        serif: ["var(--font-serif)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(21,18,20,0.04), 0 8px 24px -12px rgba(183,110,121,0.18)",
      },
    },
  },
  plugins: [],
} satisfies Config;
