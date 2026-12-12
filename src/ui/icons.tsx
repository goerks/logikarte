const P = { fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
export const IconBack = () => <svg viewBox="0 0 24 24" {...P}><path d="M15 5l-7 7 7 7" /></svg>;
export const IconPlay = () => <svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>;
export const IconUndo = () => <svg viewBox="0 0 24 24" {...P}><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>;
export const IconClear = () => <svg viewBox="0 0 24 24" {...P}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>;
export const IconSpeak = () => <svg viewBox="0 0 24 24" {...P}><path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>;
export const IconRetry = () => <svg viewBox="0 0 24 24" {...P}><path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5" /></svg>;
export const IconStar = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" class={on ? 'star on' : 'star'}>
    <path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" stroke-width="1.6" stroke-linejoin="round" />
  </svg>
);
export function Stars({ n, size = 'm' }: { n: number; size?: 's' | 'm' | 'l' }) {
  return <span class={`stars ${size}`} aria-label={`${n} von 3 Sternen`}>{[1, 2, 3].map((i) => <IconStar key={i} on={i <= n} />)}</span>;
}
export const IconCamera = () => (
  <svg viewBox="0 0 24 24" {...P}><path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h3L9 4.5h6L16.5 7h3A1.5 1.5 0 0 1 21 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z" /><circle cx="12" cy="13.5" r="3.8" /></svg>
);
export const IconImage = () => (
  <svg viewBox="0 0 24 24" {...P}><rect x="3" y="4.5" width="18" height="15" rx="2" /><circle cx="8.5" cy="9.5" r="1.8" /><path d="m21 16-5-5-8.5 8.5" /></svg>
);
/** Anleitung: Sprechblase mit Fragezeichen. */
export const IconGuide = () => (
  <svg viewBox="0 0 24 24" {...P}><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v10a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.5V17h-1A1.5 1.5 0 0 1 4 15.5z" /><path d="M9.8 8.6a2.3 2.3 0 1 1 3 2.2c-.6.2-.8.7-.8 1.3" /><circle cx="12" cy="14.4" r=".4" /></svg>
);
/** Drucker (Druck-Bildschirm). */
export const IconPrint = () => (
  <svg viewBox="0 0 24 24" {...P}><path d="M7 9V3.5h10V9M7 17H4.5A1.5 1.5 0 0 1 3 15.5v-5A1.5 1.5 0 0 1 4.5 9h15a1.5 1.5 0 0 1 1.5 1.5v5a1.5 1.5 0 0 1-1.5 1.5H17" /><path d="M7 14h10v6.5H7z" /></svg>
);
