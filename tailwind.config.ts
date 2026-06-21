import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#17211b",
        muted: "#5d6b62",
        paper: "#f5f7f4"
      }
    }
  },
  plugins: []
};

export default config;
