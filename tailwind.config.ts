import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#102B35",
        mint: "#B7F1C9",
        offwhite: "#F4F5F0",
        orange: "#F2A65A",
      },
      fontFamily: { sans: ["system-ui", "ui-sans-serif", "Segoe UI", "Roboto", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
