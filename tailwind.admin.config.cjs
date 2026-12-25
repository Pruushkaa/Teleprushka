/** @type {import('tailwindcss').Config} */
module.exports = {
    content: [
        './local_admin/index.html'
    ],
    theme: {
        extend: {
            fontFamily: {
                mono: ['"JetBrains Mono"', 'monospace'],
                display: ['"Space Grotesk"', 'sans-serif'],
                sans: ['"Space Grotesk"', 'sans-serif']
            },
            colors: {
                brand: {
                    orange: '#FF5722',
                    lime: '#CCFF00',
                    cyan: '#00E5FF',
                    violet: '#B388FF',
                    dark: '#0D0E12',
                    card: '#15171E',
                    border: '#232631'
                }
            }
        }
    },
    safelist: [
        'hidden',
        'active',
        'animate-pulse',
        'animate-spin',
        'border-[#CCFF00]',
        'border-[#00E5FF]',
        'bg-[#15171E]',
        'bg-[#FF5722]',
        'bg-[#CCFF00]',
        'bg-yellow-400',
        'text-white',
        'text-black',
        'text-[#FF5722]',
        'text-yellow-400',
        'text-[#CCFF00]',
        'text-[#00E5FF]',
        'line-through',
        'opacity-60',
        'col-span-full'
    ],
    plugins: []
};
