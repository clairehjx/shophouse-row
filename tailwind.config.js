/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // The colours of Bubble Tea Rush: warm paper, teal and red
      colors: {
        ink: '#3a2430', inksoft: '#6e5648', paper: '#fdf1d8', cream: '#f7e6c4', parch: '#e6cda0', field: '#f3dcb0',
        peach: '#bf3f27', teal: '#245f59', butter: '#ffd98a', rose: '#a32a14', sage: '#17603a', sun: '#8a5a10', skyhi: '#cfe3d8', sky: '#a8cfc4', wood: '#a9764f',
      },
      fontFamily: { pixel: ['"Jersey 15"', '"M PLUS Rounded 1c"', 'sans-serif'], body: ['"M PLUS Rounded 1c"', 'ui-rounded', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
