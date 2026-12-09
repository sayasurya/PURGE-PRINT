/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        border: "hsl(var(--border))",
        brand: {
          cream: "#EFE8DD",
          "cream-light": "#F7F4EE",
          "cream-dark": "#E2D9CC",
          teal: "#76ABAE",
          "teal-light": "#92BFC1",
          "teal-dark": "#5B8D90",
          "teal-subtle": "rgba(118, 171, 174, 0.12)",
          charcoal: "#303841",
          "charcoal-dark": "#222831",
          "charcoal-light": "#3C454F",
          "charcoal-surface": "#283038",
          accent: "#FF5722",
          "accent-hover": "#E64A19",
          "accent-light": "#FF7A50",
          "accent-subtle": "rgba(255, 87, 34, 0.12)",
        },
        counter: {
          bg: "var(--counter-bg)",
          surface: "var(--counter-surface)",
          ink: "var(--counter-ink)",
          border: "var(--counter-border)",
          accent: "var(--counter-accent)",
        },
      },
      borderRadius: {
        lg: `var(--radius)`,
        md: `calc(var(--radius) - 2px)`,
        sm: `calc(var(--radius) - 4px)`,
      },
      fontFamily: {
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        display: [
          '"Space Grotesk"',
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
}
