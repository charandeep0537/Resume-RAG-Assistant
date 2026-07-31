/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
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
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        // Custom brand colors
        brand: {
          50: "hsl(240, 100%, 97%)",
          100: "hsl(240, 96%, 93%)",
          200: "hsl(240, 94%, 87%)",
          300: "hsl(240, 90%, 78%)",
          400: "hsl(240, 84%, 67%)",
          500: "hsl(240, 76%, 58%)",
          600: "hsl(240, 70%, 50%)",
          700: "hsl(240, 64%, 42%)",
          800: "hsl(240, 58%, 34%)",
          900: "hsl(240, 52%, 26%)",
          950: "hsl(240, 46%, 16%)",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
      keyframes: {
        "accordion-down": { from: { height: 0 }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: 0 } },
        "slide-in-right": { from: { transform: "translateX(100%)", opacity: 0 }, to: { transform: "translateX(0)", opacity: 1 } },
        "slide-up": { from: { transform: "translateY(20px)", opacity: 0 }, to: { transform: "translateY(0)", opacity: 1 } },
        "fade-in": { from: { opacity: 0 }, to: { opacity: 1 } },
        pulse: { "0%, 100%": { opacity: 1 }, "50%": { opacity: 0.5 } },
        shimmer: { from: { backgroundPosition: "-200% 0" }, to: { backgroundPosition: "200% 0" } },
        "typing-blink": { "0%, 100%": { borderColor: "transparent" }, "50%": { borderColor: "currentColor" } },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "slide-in-right": "slide-in-right 0.3s ease-out",
        "slide-up": "slide-up 0.3s ease-out",
        "fade-in": "fade-in 0.2s ease-out",
        shimmer: "shimmer 2s linear infinite",
        "typing-blink": "typing-blink 1s ease-in-out infinite",
      },
      backgroundImage: {
        "gradient-brand": "linear-gradient(135deg, hsl(240, 76%, 58%) 0%, hsl(280, 70%, 55%) 100%)",
        "gradient-dark": "linear-gradient(135deg, hsl(240, 20%, 8%) 0%, hsl(240, 18%, 12%) 100%)",
        "gradient-card": "linear-gradient(135deg, hsl(240, 10%, 14%) 0%, hsl(240, 8%, 18%) 100%)",
        "shimmer-bg": "linear-gradient(90deg, transparent 25%, rgba(255,255,255,0.05) 50%, transparent 75%)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
