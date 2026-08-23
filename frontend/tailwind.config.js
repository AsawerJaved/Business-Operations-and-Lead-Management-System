/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        // Core token system — see README "Design system" section.
        ink: "#1B2430",
        "ink-soft": "#5B6472",
        canvas: "#F7F8FA",
        surface: "#FFFFFF",
        border: "#E3E7EC",
        primary: {
          DEFAULT: "#2F5D62",
          dark: "#1F4448",
          light: "#E7EFEE",
        },
        accent: {
          DEFAULT: "#5B7FDB",
          light: "#EAEFFC",
        },
        success: {
          DEFAULT: "#3F9D6F",
          light: "#E6F5ED",
        },
        warning: {
          DEFAULT: "#D98E2B",
          light: "#FBF0DF",
        },
        danger: {
          DEFAULT: "#C75450",
          light: "#FBEAE9",
        },
        slate: {
          DEFAULT: "#8891A6",
          light: "#EEF0F4",
        },
      },
      fontFamily: {
        display: ["Sora", "ui-sans-serif", "system-ui", "sans-serif"],
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      borderRadius: {
        card: "12px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(27, 36, 48, 0.04), 0 1px 8px rgba(27, 36, 48, 0.04)",
        popover: "0 8px 24px rgba(27, 36, 48, 0.12)",
      },
    },
  },
  plugins: [],
};
