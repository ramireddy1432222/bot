/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // 'class' avoids a NativeWind 4 web crash ("Cannot manually set color scheme") with 'media'.
  darkMode: 'class',
  theme: {
    // Same breakpoints as MUI (xs 0, sm 600, md 900, lg 1200, xl 1536),
    // so sizes ported from the web app's `sx` props line up.
    screens: { sm: '600px', md: '900px', lg: '1200px', xl: '1536px' },
    extend: {
      colors: {
        primary: '#203f9b',
        brand: '#3473d1',
        link: '#2774bd',
        danger: '#c62828',
        field: '#fbfbfb',
        label: '#626b7a',
      },
      boxShadow: {
        card: '0 12px 24px rgba(24, 56, 117, 0.16)',
        'card-slate': '0 12px 24px rgba(40, 59, 55, 0.18)',
        button: '0 8px 12px rgba(25, 53, 116, 0.22)',
        'button-soft': '0 8px 12px rgba(25, 53, 116, 0.2)',
        menu: '0 8px 24px rgba(15, 23, 42, 0.18)',
      },
      // Android elevation paired with each boxShadow key above.
      elevation: {
        card: 8,
        'card-slate': 8,
        button: 5,
        'button-soft': 5,
        menu: 6,
      },
    },
  },
  plugins: [],
};
