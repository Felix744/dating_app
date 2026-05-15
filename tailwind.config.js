/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#6b38d4',
          container: '#8455ef',
          fixed: '#e9ddff',
        },
        secondary: {
          DEFAULT: '#a43073',
          container: '#fc79bd',
        },
        tertiary: {
          DEFAULT: '#00685c',
          container: '#008375',
        },
        background: '#f9f9ff',
        surface: {
          DEFAULT: '#ffffff',
          variant: '#dce2f3',
          dim: '#d3daea',
        },
        on: {
          surface: '#151c27',
          background: '#151c27',
          surfaceVariant: '#494454',
        },
        outline: '#7b7486',
      },
      fontFamily: {
        plus: ["PlusJakartaSans", "sans-serif"],
        inter: ["Inter", "sans-serif"],
      },
    },
  },
  plugins: [],
};
