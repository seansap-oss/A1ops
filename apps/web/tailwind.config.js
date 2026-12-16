/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        steel: {
          950: "#0B0E13",
          900: "#12161E",
          800: "#1B212C",
          700: "#283140",
        },
        ambercore: "#FFB300",
      },
    },
  },
  plugins: [],
};
