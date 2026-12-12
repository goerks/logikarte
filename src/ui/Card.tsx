import type { CardKind } from '../core/types';

export const CARD_LABEL: Record<CardKind, string> = { move: 'vor', turnL: 'links', turnR: 'rechts', pick: 'Apfel', jump: 'hüpfen' /* M3d-Platzhalter (Kern): App-Rolle ersetzt */ };

export const ICON: Record<CardKind, preact.JSX.Element> = {
  move: <path d="M24 40V9M11 22 24 9l13 13" />,
  turnL: <path d="M34 41V27a11 11 0 0 0-11-11H11m8-9-9 9 9 9" />,
  turnR: <path d="M14 41V27a11 11 0 0 1 11-11h12m-8-9 9 9-9 9" />,
  pick: (
    <g>
      <path d="M24 17c-5-4-14-2-14 8 0 9 7 17 14 14 7 3 14-5 14-14 0-10-9-12-14-8z" fill="#fff" stroke="none" />
      <path d="M24 17c0-4 2-8 6-9" />
    </g>
  ),
  jump: <path d="M8 38c4-22 28-22 32 0m-7-6 7 6 3-9" /> /* M3d-Platzhalter (Kern): App-Rolle ersetzt */
};

export function CardIcon({ kind }: { kind: CardKind }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round">
      {ICON[kind]}
    </svg>
  );
}

/** Eine Karte, so wie sie später auch gedruckt wird: Farbe plus Symbol. */
export function Card({ kind, label = true }: { kind: CardKind; label?: boolean }) {
  return (
    <span class={`card ${kind}`}>
      <CardIcon kind={kind} />
      {label && <span class="lbl">{CARD_LABEL[kind]}</span>}
    </span>
  );
}
