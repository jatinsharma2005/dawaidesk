import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F7F6F2',
        surface: '#FFFFFF',
        subtle: '#EFEEE8',
        ink: '#252622',
        'ink-secondary': '#444640',
        'ink-muted': '#777870',
        line: '#E5E3DC',
        'line-strong': '#D1CEC4',
        status: {
          ok: '#2F5D46',
          'ok-bg': '#ECF3EE',
          'ok-border': '#C9DDD0',
          warn: '#7D541B',
          'warn-bg': '#FBF5E8',
          'warn-border': '#E7D5B3',
          danger: '#8C2F2B',
          'danger-bg': '#FBEFEE',
          'danger-border': '#E8C6C4',
        },
      },
      fontFamily: {
        sans: ['"Public Sans Variable"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        serif: ['"Newsreader Variable"', 'Georgia', 'Cambria', 'serif'],
      },
      borderRadius: {
        DEFAULT: '6px',
        sm: '4px',
        md: '6px',
        lg: '8px',
      },
      maxWidth: {
        site: '1160px',
      },
    },
  },
  plugins: [],
};

export default config;
