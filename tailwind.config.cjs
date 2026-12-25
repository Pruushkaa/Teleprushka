/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './index.html',
        './music.html',
        './src/**/*.{js,jsx}',
        './assets/js/**/*.js'
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ['"Space Grotesk"', 'sans-serif'],
                mono: ['"JetBrains Mono"', 'monospace']
            },
            colors: {
                archive: {
                    bg: '#F4F0EA',
                    orange: '#FF5722',
                    lime: '#CCFF00',
                    cyan: '#00E5FF',
                    violet: '#B388FF',
                    dark: '#121212'
                }
            },
            gridTemplateColumns: {
                '24': 'repeat(24, minmax(0, 1fr))'
            }
        }
    },
    safelist: [
        // Runtime/state & animation utilities
        'animate-ping',
        'animate-pulse',
        'animate-bounce',
        'animate-spin',
        'hidden',
        'line-through',
        'opacity-70',
        'line-clamp-2',
        // Brand colors, badges & gradients (incl. dynamic/HTML-string templates)
        'bg-[#FF5722]',
        'bg-[#CCFF00]',
        'bg-[#00E5FF]',
        'bg-[#B388FF]',
        'bg-[#A855F7]',
        'bg-[#14B8A6]',
        'bg-[#FB7185]',
        'bg-[#F4F0EA]',
        'bg-[#121215]',
        'bg-[#141416]',
        'bg-[#18191E]',
        'text-[#FF5722]',
        'text-[#CCFF00]',
        'text-[#00E5FF]',
        'text-[#B388FF]',
        'border-[#FF5722]',
        'border-[#CCFF00]',
        'border-[#00E5FF]',
        'from-[#A855F7]/15',
        'via-[#14B8A6]/10',
        'to-transparent',
        'grid-cols-24',
        { pattern: /^(bg|text|border)-archive-(bg|orange|lime|cyan|violet|dark)$/ }
    ],
    plugins: []
};
