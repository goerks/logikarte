/**
 * Pip, der Igel, aus der Vogelperspektive wie das ganze Spielfeld. Er blickt nach rechts (Osten);
 * die Bühne dreht ihn. Die helle, spitze Schnauze mit der schwarzen Nase zeigt immer klar die Richtung.
 * Gesammelte Äpfel trägt er auf den Stacheln, wie im Bilderbuch.
 */

const BROWN = '#6b4a32', LIGHT = '#8f6a4a', SKIN = '#f6dcb6', INK = '#1d1a3a', PINK = '#ffb0a3';

function spikes(cx: number, cy: number, r1: number, r2: number, a0: number, a1: number, n: number) {
  const pts: string[] = [];
  for (let i = 0; i <= n * 2; i++) {
    const a = ((a0 + ((a1 - a0) * i) / (n * 2)) * Math.PI) / 180;
    const r = i % 2 ? r2 : r1;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function Apple({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="7.5" fill="#ef476f" stroke={INK} stroke-width="1.5" />
      <path d={`M${x} ${y - 7}q1-4 4-5`} stroke={INK} stroke-width="1.6" fill="none" stroke-linecap="round" />
      <path d={`M${x + 2} ${y - 9}q5-4 8-1q-4 4-8 1z`} fill="#3fa34d" />
    </g>
  );
}

export function Pip({ apples = 0 }: { apples?: number }) {
  return (
    <g transform="scale(.88)">
      <ellipse class="pipshadow" cx="2" cy="5" rx="40" ry="32" fill="rgba(0,0,0,.2)" />
      <g fill="#4a3020">
        <ellipse cx="16" cy="-27" rx="6" ry="4.5" /><ellipse cx="16" cy="27" rx="6" ry="4.5" />
        <ellipse cx="-22" cy="-27" rx="6" ry="4.5" /><ellipse cx="-22" cy="27" rx="6" ry="4.5" />
      </g>
      <polygon points={spikes(-6, 0, 27, 43, 55, 305, 14)} fill={BROWN} stroke={INK} stroke-width="2" stroke-linejoin="round" />
      <ellipse cx="-6" cy="0" rx="29" ry="26" fill={BROWN} />
      <polygon points={spikes(-6, 0, 16, 26, 70, 290, 11)} fill={LIGHT} />
      <circle cx="12" cy="-19" r="6.5" fill={SKIN} stroke={INK} stroke-width="2" />
      <circle cx="12" cy="19" r="6.5" fill={SKIN} stroke={INK} stroke-width="2" />
      <circle cx="12" cy="-19" r="2.8" fill={PINK} /><circle cx="12" cy="19" r="2.8" fill={PINK} />
      <path d="M6 -19 C24 -19 42 -7 49 0 C42 7 24 19 6 19 C0 10 0 -10 6 -19 Z" fill={SKIN} stroke={INK} stroke-width="2" stroke-linejoin="round" />
      <circle cx="49" cy="0" r="6" fill={INK} />
      <circle cx="50.5" cy="-1.8" r="1.6" fill="#fff" />
      <circle cx="25" cy="-8.5" r="4" fill={INK} /><circle cx="25" cy="8.5" r="4" fill={INK} />
      <circle cx="26.3" cy="-9.6" r="1.3" fill="#fff" /><circle cx="26.3" cy="7.4" r="1.3" fill="#fff" />
      {[[-16, -10], [-20, 12], [-2, 2]].slice(0, apples).map(([x, y], i) => <Apple key={i} x={x} y={y} />)}
    </g>
  );
}
