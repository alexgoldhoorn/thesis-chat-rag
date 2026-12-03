import type { Config } from "tailwindcss";
import typography from "@tailwindcss/typography";

// Tokens follow alex.goldhoorn.net (style/style.css :root), so the chat reads
// as part of the site. #2170CD carries white text at AA (5.0:1).
const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#2170CD",
        "primary-dark": "#19559B",
        "text-dark": "#2C3E50",
        muted: "#5B636B",
        "page-bg": "#f5f7fa",
        line: "#dfe5ec",
        control: "#8A939C",
      },
      fontFamily: {
        sans: ["-apple-system", "BlinkMacSystemFont", "'Segoe UI'", "Roboto", "'Helvetica Neue'", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [typography],
};
export default config;
