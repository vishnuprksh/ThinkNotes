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
                brand: {
                    bg: '#fafafa',         // Light gray background (Paper-like)
                    surface: '#ffffff',    // Pure white surface
                    pdfBg: '#f4f4f5',      // Zinc-100
                    teal: '#18181b',       // Zinc-950 (Primary Text)
                    grey: '#71717a',       // Zinc-500 (Secondary Text)
                    lightGrey: '#e4e4e7',  // Zinc-200 (Borders)
                    cream: '#ffffff',
                    sky: '#3b82f6',        // Blue-500 (Focus/Active)
                    coral: '#f43f5e',      // Rose-500 (Destructive/Important)
                    peach: '#fef3c7',      // Amber-100 (Highlights)
                    darkRed: '#be123c',    // Rose-700
                }
            },
            fontFamily: {
                sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
                serif: ['Merriweather', 'Georgia', 'serif'],
            },
            boxShadow: {
                'sm': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
                'DEFAULT': '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
            }
        }
    },
    plugins: [],
}
