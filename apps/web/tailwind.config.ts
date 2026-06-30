import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/app/**/*.{js,ts,jsx,tsx}", "./src/components/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f4f8ff",
          100: "#dbe9ff",
          500: "#1f67ff",
          700: "#1342a9"
        },
        canvas: "#020617",
        surface: {
          DEFAULT: "rgba(15, 23, 42, 0.6)",
          solid: "#0f172a"
        },
        accent: {
          primary: "#6366f1",
          secondary: "#06b6d4",
          active: "#34d399"
        }
      },
      borderRadius: {
        card: "1rem",
        input: "0.75rem"
      }
    }
  },
  plugins: []
};

export default config;
