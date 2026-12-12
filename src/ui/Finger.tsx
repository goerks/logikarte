/** Leuchtender Zeigefinger; die Fingerspitze sitzt oben links (bei 14/0). */
export function Finger() {
  const hand = (
    <g>
      <rect x="9" y="2" width="11" height="30" rx="5.5" />
      <rect x="18" y="17" width="10" height="17" rx="5" />
      <rect x="26" y="20" width="10" height="16" rx="5" />
      <rect x="34" y="24" width="9" height="14" rx="4.5" />
      <path d="M9 30c-4-3-8-1-6 4l6 10c3 6 8 9 16 9h6c8 0 12-6 12-12V30H9z" />
    </g>
  );
  return (
    <span class="finger" aria-hidden="true">
      <svg viewBox="0 -2 48 58">
        <g fill="#1d1a3a" stroke="#1d1a3a" stroke-width="6" stroke-linejoin="round">{hand}</g>
        <g fill="#fff">{hand}</g>
        <path d="M14 8v6" stroke="#f1ecdc" stroke-width="3" stroke-linecap="round" />
      </svg>
    </span>
  );
}
