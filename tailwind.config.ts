import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EEF1FD", 100: "#DCE3FA", 200: "#BBC8F5", 300: "#92A6EF",
          400: "#6B84E8", 500: "#365ADD", 600: "#365ADD", 700: "#2F49B8",
          800: "#1A3E8A", 900: "#1B376F",
        },
        primary: { DEFAULT: "#365ADD", 50: "#EEF1FD", 100: "#DCE3FA", 600: "#365ADD", 700: "#2F49B8" },
        sky2: { 400: "#6B84E8", 500: "#365ADD" },
        canvas: "#EEF2F7",
        ink: { DEFAULT: "#111318", 700: "#2A2E37", 500: "#5B6170" },
      },
      fontFamily: { sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(16,24,40,.03), 0 4px 14px -6px rgba(16,24,40,.08)", soft: "0 8px 30px -12px rgba(30,60,120,.25)" },
      borderRadius: { xl2: "1.125rem" },
      keyframes: { wave: { "0%,100%": { transform: "rotate(0deg)" }, "15%": { transform: "rotate(16deg)" }, "30%": { transform: "rotate(-8deg)" }, "45%": { transform: "rotate(14deg)" }, "60%": { transform: "rotate(-4deg)" }, "75%": { transform: "rotate(10deg)" } } },
    },
  },
  plugins: [],
} satisfies Config;
