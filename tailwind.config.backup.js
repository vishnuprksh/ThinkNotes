/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
        "./components/**/*.{js,ts,jsx,tsx}",
        "./App.tsx",
    ],
    darkMode: 'class',
    theme: {
        extend: {
            colors: {
                'brand-bg': '#fafafa',         // Light gray background (Paper-like)
                'brand-surface': '#ffffff',    // Pure white surface
                'brand-pdfBg': '#f4f4f5',      // Zinc-100
                'brand-primary': '#6366f1',    // Indigo-500 (Primary Action)
                'brand-secondary': '#8b5cf6',  // Violet-500 (Secondary Action)
                'brand-teal': '#18181b',       // Zinc-950 (Primary Text)
                'brand-grey': '#71717a',       // Zinc-500 (Secondary Text)
                'brand-lightGrey': '#e4e4e7',  // Zinc-200 (Borders)
                'brand-cream': '#ffffff',
                'brand-sky': '#3b82f6',        // Blue-500 (Focus/Active)
                'brand-coral': '#f43f5e',      // Rose-500 (Destructive/Important)
                'brand-peach': '#fef3c7',      // Amber-100 (Highlights)
                'brand-darkRed': '#be123c',    // Rose-700
            },
            fontFamily: {
                sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
                serif: ['Merriweather', 'Georgia', 'serif'],
            },
            boxShadow: {
                'sm': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
                'DEFAULT': '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
                'md': '0 6px 10px -2px rgb(0 0 0 / 0.1), 0 3px 6px -3px rgb(0 0 0 / 0.1)',
                'lg': '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
                'inner': 'inset 0 2px 4px 0 rgb(0 0 0 / 0.05)',
            },
            animation: {
                'fade-in': 'fadeIn 0.3s ease-in-out',
                'slide-up': 'slideUp 0.4s ease-out',
                'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
            },
        },
        keyframes: {
            fadeIn: {
                '0%': { opacity: '0' },
                '100%': { opacity: '1' },
            },
            slideUp: {
                '0%': { transform: 'translateY(10px)', opacity: '0' },
                '100%': { transform: 'translateY(0)', opacity: '1' },
            }
        }
    },
    plugins: [],
}
