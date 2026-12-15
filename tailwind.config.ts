import type { Config } from "tailwindcss";

// Warna utama memakai CSS variable (lihat :root dan html.app-dark di app/globals.css):
// mode terang = #025B95, mode gelap tetap biru muda #00C0FF. Ungu/indigo ikut palet yang sama.
const v = (n: number) => `rgb(var(--c-${n}) / <alpha-value>)`;
const scale = { 50: v(50), 100: v(100), 200: v(200), 300: v(300), 400: v(400), 500: v(500), 600: v(600), 700: v(700), 800: v(800), 900: v(900), 950: v(900) };

export default {
  // lib/ ikut dipindai: kelas warna juga didefinisikan di sana (mis. lib/bdk-ui/*, status peserta).
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        violet: scale, purple: scale, indigo: scale, fuchsia: scale,
        brand: scale,
        primary: { DEFAULT: v(600), 50: v(50), 100: v(100), 600: v(600), 700: v(700) },
        sky2: { 400: v(400), 500: v(500) },
        canvas: "#EEF2F7",
        ink: { DEFAULT: "#111318", 700: "#2A2E37", 500: "#5B6170" },
      },
      fontFamily: { sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(16,24,40,.03), 0 4px 14px -6px rgba(16,24,40,.08)", soft: "0 8px 30px -12px rgba(1,50,90,.25)" },
      borderRadius: { xl2: "1.125rem" },
      keyframes: { wave: { "0%,100%": { transform: "rotate(0deg)" }, "15%": { transform: "rotate(16deg)" }, "30%": { transform: "rotate(-8deg)" }, "45%": { transform: "rotate(14deg)" }, "60%": { transform: "rotate(-4deg)" }, "75%": { transform: "rotate(10deg)" } } },
    },
  },
  plugins: [],
} satisfies Config;
