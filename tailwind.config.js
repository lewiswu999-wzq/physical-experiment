/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'SFMono-Regular', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 40px rgba(34, 211, 238, 0.14)',
        violet: '0 0 34px rgba(139, 92, 246, 0.16)',
      },
      animation: {
        'slow-pulse': 'slowPulse 4s ease-in-out infinite',
        scan: 'scan 3.2s linear infinite',
        float: 'float 6s ease-in-out infinite',
      },
      keyframes: {
        slowPulse: {
          '0%, 100%': { opacity: '0.72' },
          '50%': { opacity: '1' },
        },
        scan: {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(520%)' },
        },
        float: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0)' },
          '50%': { transform: 'translate3d(0, -8px, 0)' },
        },
      },
    },
  },
  plugins: [],
};
