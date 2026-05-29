import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "rgb(var(--color-ink) / <alpha-value>)",
        steel: "rgb(var(--color-steel) / <alpha-value>)",
        signal: "rgb(var(--color-signal) / <alpha-value>)",
        petrol: "rgb(var(--color-petrol) / <alpha-value>)",
        leaf: "rgb(var(--color-leaf) / <alpha-value>)",
        warm: "rgb(var(--color-warm) / <alpha-value>)",
        background: "rgb(var(--color-background) / <alpha-value>)",
        surface: "rgb(var(--color-surface) / <alpha-value>)",
        "surface-low": "rgb(var(--color-surface-low) / <alpha-value>)",
        "surface-mid": "rgb(var(--color-surface-mid) / <alpha-value>)",
        "surface-high": "rgb(var(--color-surface-high) / <alpha-value>)",
        "outline-soft": "rgba(255,255,255,0.12)",
        "primary-container": "rgb(var(--color-primary-container) / <alpha-value>)"
      },
      boxShadow: {
        soft: "0 18px 45px rgba(0, 0, 0, 0.28)",
        lift: "0 20px 55px rgba(0, 0, 0, 0.42)",
        glow: "0 0 26px rgba(186, 195, 255, 0.22)"
      },
      borderRadius: {
        card: "8px"
      },
      fontFamily: {
        sans: ["Inter", "Arial", "Helvetica", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"]
      }
    }
  },
  plugins: [require("@tailwindcss/forms")]
};

export default config;
