import type { CardKind, Program, Stmt } from './types';

/** Ein Buchstabe pro Karte, für Lösungen in Level-Dateien und Tests. */
export const CODE: Record<CardKind, string> = { move: 'F', turnL: 'L', turnR: 'R', pick: 'P', jump: 'J' };
const FROM_CODE: Record<string, CardKind> = { F: 'move', L: 'turnL', R: 'turnR', P: 'pick', J: 'jump' };

export function cardToStmt(card: CardKind, src: number): Stmt {
  switch (card) {
    case 'move': return { op: 'move', src };
    case 'turnL': return { op: 'turn', dir: 'L', src };
    case 'turnR': return { op: 'turn', dir: 'R', src };
    case 'pick': return { op: 'act', what: 'pick', src };
    case 'jump': return { op: 'jump', src };
  }
}

/** Eine Reihe gelegter Karten (Programmleiste) wird zu einem Programm. */
export function cardsToProgram(cards: CardKind[]): Program {
  return { main: cards.map(cardToStmt), fns: {} };
}

export function fromCode(code: string): CardKind[] {
  return [...code.replace(/\s/g, '')].map((c) => {
    const k = FROM_CODE[c];
    if (!k) throw new Error(`Unbekannter Kartencode «${c}»`);
    return k;
  });
}
