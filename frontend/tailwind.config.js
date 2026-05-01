/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: "#0b0d10",
          panel: "#12151a",
          elev: "#171b22",
        },
        border: { DEFAULT: "#232830" },
        fg: {
          DEFAULT: "#e6e9ee",
          muted: "#8a93a3",
          dim: "#5b6473",
        },
        accent: {
          DEFAULT: "#6ee7b7",
          contrast: "#063b2b",
        },
        warn: { DEFAULT: "#f59e0b" },
        danger: { DEFAULT: "#f87171" },
      },
      fontFamily: {
        sans: ['"Inter"', "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
    },
  },
  plugins: [],
};
