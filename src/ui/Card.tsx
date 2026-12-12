import type { CardKind } from '../core/types';

export const CARD_LABEL: Record<CardKind, string> = { move: 'vor', turnL: 'links', turnR: 'rechts', pick: 'sammeln', jump: 'hüpfen' };

/** Kartenname im Satz: «Die Sammel-Karte gibt es …», «Keine Links-Karte mehr übrig.» */
export const CARD_NAME: Record<CardKind, string> = { move: 'Vorwärts-Karte', turnL: 'Links-Karte', turnR: 'Rechts-Karte', pick: 'Sammel-Karte', jump: 'Hüpf-Karte' };
/** Mehrzahl: «2 Links-Karten» */
export const cardNames = (k: CardKind, n: number) => (n === 1 ? `1 ${CARD_NAME[k]}` : `${n} ${CARD_NAME[k]}n`);

/**
 * Kartenfarben, eine Quelle für App, Einführung und Druck (gleich wie --move usw. in styles.css).
 * Hüpfen ist laubgrün: weit weg von Blau, Orange, Violett und Rot und dunkler als Orange,
 * damit es auch bei Farbschwäche absticht. Die Bedeutung trägt aber immer das Symbol.
 */
export const CARD_COLOR: Record<CardKind, string> = { move: '#118ab2', turnL: '#ff8c42', turnR: '#7b5cd6', pick: '#ef476f', jump: '#4a8f22' };

export const ICON: Record<CardKind, preact.JSX.Element> = {
  move: <path d="M24 40V9M11 22 24 9l13 13" />,
  turnL: <path d="M34 41V27a11 11 0 0 0-11-11H11m8-9-9 9 9 9" />,
  turnR: <path d="M14 41V27a11 11 0 0 1 11-11h12m-8-9 9 9-9 9" />,
  // Sammeln: ein Korb mit Henkel (generisch, damit später auch anderes gesammelt werden kann; Marker 11 bleibt)
  pick: (
    <g>
      <path d="M13 21c0-13 22-13 22 0" />
      <path d="M5 21h38l-5.2 18.6a3.4 3.4 0 0 1-3.3 2.4h-21a3.4 3.4 0 0 1-3.3-2.4z" fill="#fff" stroke="none" />
      <path d="M16.5 27.5l1.2 9M24 27.5v9M31.5 27.5l-1.2 9" stroke="#ef476f" stroke-width="3.4" />
    </g>
  ),
  // Hüpfen: Bogenpfeil über ein Hindernis (kleiner Hügel unten in der Mitte)
  jump: (
    <g>
      <path d="M17.5 44a6.5 6.5 0 0 1 13 0z" fill="#fff" stroke="none" />
      <path d="M6 41C7 15 37 9 41 35M32.5 29.5 41 36.5l4.5-9.5" />
    </g>
  )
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
