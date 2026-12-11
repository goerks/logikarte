import { markerGrid } from '../core/codes';

/** Ein Marker als SVG in Millimetern. `size` = Kante des schwarzen Quadrats; der weisse Ruherand liegt aussen. */
export function Marker({ id, x, y, size }: { id: number; x: number; y: number; size: number }) {
  const c = size / 8;
  const grid = markerGrid(id);
  const cells = [];
  for (let gy = 0; gy < 8; gy++)
    for (let gx = 0; gx < 8; gx++)
      if (grid[gy][gx]) cells.push(<rect key={`${gx}-${gy}`} x={x + gx * c} y={y + gy * c} width={c + 0.02} height={c + 0.02} />);
  return (
    <g class="marker" data-marker={id}>
      <rect x={x - c} y={y - c} width={size + 2 * c} height={size + 2 * c} fill="#fff" />
      <g fill="#000">{cells}</g>
    </g>
  );
}
