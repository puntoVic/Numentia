/** La cabeza de la máquina, tan alta como la letra y del color del texto. Para el menú: «3 🤖 5». */
export const Robot = () => (
  <svg viewBox="0 0 90 74" fill="currentColor" aria-hidden="true">
    <path d="M45 16V6" stroke="currentColor" strokeWidth="5" />
    <circle cx="45" cy="6" r="6" fill="var(--oro)" />
    <rect x="4" y="14" width="82" height="58" rx="16" />
    <rect x="14" y="26" width="62" height="34" rx="13" fill="#fff" />
    <g fill="var(--tinta)">
      <circle cx="32" cy="40" r="5" />
      <circle cx="58" cy="40" r="5" />
    </g>
    <path d="M37 50h16" stroke="var(--tinta)" strokeWidth="4" strokeLinecap="round" />
  </svg>
);
