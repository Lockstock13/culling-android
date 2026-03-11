/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        background: '#121212',
        surface: '#1e1e1e',
        primary: '#3b82f6',
        'primary-hover': '#2563eb',
        border: '#333333',
        text: '#ffffff',
        'text-muted': '#a1a1aa',
      },
    },
  },
  plugins: [],
}
