/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        void:    '#0f0f11',
        surface: '#141416',
        card:    '#1a1a1d',
        lift:    '#1f1f23',
        rim:     '#252529',
        accent: {
          DEFAULT: '#f59e0b',
          dim:     '#d97706',
          ghost:   'rgba(245,158,11,0.12)',
        },
        ink: {
          DEFAULT: '#f0ede8',
          mid:     '#8a8a94',
          faint:   '#4a4a52',
        },
        prio: {
          high:       '#ef4444',
          'high-bg':  'rgba(239,68,68,0.12)',
          mid:        '#f59e0b',
          'mid-bg':   'rgba(245,158,11,0.12)',
          low:        '#10b981',
          'low-bg':   'rgba(16,185,129,0.12)',
        },
      },
      fontFamily: {
        display: ['Syne', 'sans-serif'],
        mono:    ['"JetBrains Mono"', 'monospace'],
        sans:    ['Syne', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 0 1px rgba(245,158,11,0.4)',
      },
      keyframes: {
        'slide-up': {
          '0%':   { transform: 'translateY(12px)', opacity: '0' },
          '100%': { transform: 'translateY(0)',    opacity: '1' },
        },
        'slide-in-left': {
          '0%':   { transform: 'translateX(-16px)', opacity: '0' },
          '100%': { transform: 'translateX(0)',     opacity: '1' },
        },
        'fade-in': {
          '0%':   { opacity: '0' },
          '100%': { opacity: '1' },
        },
      },
      animation: {
        'slide-up':       'slide-up 0.25s ease-out both',
        'slide-in-left':  'slide-in-left 0.25s ease-out both',
        'fade-in':        'fade-in 0.2s ease-out both',
      },
    },
  },
  plugins: [],
};
