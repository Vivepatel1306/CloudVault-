import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#182230",
        muted: "#667085",
        line: "#e8ebf0",
        canvas: "#f7f8fa",
        brand: "#625bf6",
      },
      boxShadow: {
        panel: "0 1px 3px rgba(16, 24, 40, .05), 0 1px 2px rgba(16, 24, 40, .03)",
      },
    },
  },
  plugins: [],
};

export default config;
