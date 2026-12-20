// Fit Rostivo to the original eight-position wordmark and align the moving crescent to its first O.
export const LOGO_LETTERS = [
  'M0 0H49Q86 0 86 32Q86 55 63 62L90 100H68L43 65H18V100H0ZM18 16V50H48Q68 50 68 33Q68 16 48 16Z',
  'M224 83L237 70Q250 85 274 85Q297 85 297 72Q297 61 273 58L256 55Q227 51 227 28Q227 -1 270 -1Q297 -1 312 15L300 28Q288 15 269 15Q246 15 246 27Q246 36 268 39L286 42Q316 47 316 70Q316 101 273 101Q240 101 224 83Z',
  'M333 0H429V17H390V100H372V17H333Z',
  'M456 0H475V100H456Z',
  'M501 0H521L553 79L585 0H605L563 100H542Z',
  'M678 -1A51 51 0 1 0 678 101A51 51 0 1 0 678 -1ZM678 16A33 34 0 1 1 678 84A33 34 0 1 1 678 16Z',
];
export const LOGO_MOON = 'M70.5 3.2A52 52 0 1 0 98.5 29.5A41 41 0 1 1 70.5 3.2Z';
export const LOGO_MOON_AT = 'translate(105.4 0)';
export const LOGO_BOX = '0 0 730 100';
export const Logo = () => (
  <svg
    viewBox={LOGO_BOX}
    aria-hidden="true"
    className="h-logo w-auto overflow-visible"
    fill="currentColor"
  >
    <path d={LOGO_LETTERS.join('')} fillRule="evenodd" />
    <g transform={LOGO_MOON_AT}>
      <path
        d={LOGO_MOON}
        className="origin-[50px_50px] text-signal transition-transform duration-[var(--duration-normal)] ease-entrance group-hover/logo:-rotate-30 group-focus-visible/logo:-rotate-30"
      />
    </g>
  </svg>
);
