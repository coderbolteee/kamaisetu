/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#14213D",
        profit: "#20C997",
        loss: "#E63946",
        caution: "#F4A261",
        surface: "#F4F6F8",
      },
      fontFamily: {
        display: ['"Anek Devanagari"', "sans-serif"],
        sans: ['"Mukta"', "sans-serif"],
      },
    },
  },
  plugins: [],
};
