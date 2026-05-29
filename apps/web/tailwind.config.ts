import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111827",
        steel: "#334155",
        signal: "#F7C948",
        petrol: "#0E7490",
        leaf: "#15803D",
        warm: "#FFFBEB"
      },
      boxShadow: {
        soft: "0 18px 45px rgba(15, 23, 42, 0.10)",
        lift: "0 14px 35px rgba(15, 23, 42, 0.16)"
      },
      borderRadius: {
        card: "8px"
      }
    }
  },
  plugins: [require("@tailwindcss/forms")]
};

export default config;
