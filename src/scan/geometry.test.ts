import { describe, expect, it } from 'vitest';
import { apply, homography, invert, multiply, quadCenter, solve, type Point } from './geometry';

const close = (a: Point, b: Point, eps = 1e-6) => {
  expect(Math.abs(a[0] - b[0])).toBeLessThan(eps);
  expect(Math.abs(a[1] - b[1])).toBeLessThan(eps);
};

// Eine «echte» perspektivische Abbildung als Referenz
const H0 = [1.2, 0.3, 40, -0.2, 0.9, 25, 0.0008, -0.0005, 1];
const src: Point[] = [[17, 17], [280, 17], [280, 193], [17, 193]];

describe('Homographie', () => {
  it('löst ein lineares System', () => {
    expect(solve([[2, 1], [1, 3]], [3, 5])!.map((v) => Math.round(v * 1e9) / 1e9)).toEqual([0.8, 1.4]);
    expect(solve([[1, 2], [2, 4]], [1, 2])).toBeNull();
  });

  it('aus 4 Punktpaaren bildet die Punkte exakt ab und trifft auch Zwischenpunkte', () => {
    const dst = src.map((p) => apply(H0, p));
    const H = homography(src, dst)!;
    src.forEach((p, i) => close(apply(H, p), dst[i]));
    for (const p of [[150, 100], [30, 180], [250, 40]] as Point[]) close(apply(H, p), apply(H0, p), 1e-6);
  });

  it('mit mehr Punkten (kleinste Quadrate) gleich wie mit 4 exakten', () => {
    const more: Point[] = [...src, [120, 148], [100, 60], [200, 150]];
    const H = homography(more, more.map((p) => apply(H0, p)))!;
    close(apply(H, [150, 100]), apply(H0, [150, 100]), 1e-6);
  });

  it('Inverse bildet zurück; Produkt ist die Identität', () => {
    const inv = invert(H0)!;
    for (const p of src) close(apply(inv, apply(H0, p)), p, 1e-9);
    const I = multiply(H0, inv).map((v) => v / multiply(H0, inv)[8]);
    I.forEach((v, i) => expect(Math.abs(v - [1, 0, 0, 0, 1, 0, 0, 0, 1][i])).toBeLessThan(1e-9));
  });

  it('entartete Punkte (drei auf einer Linie) ergeben null', () => {
    expect(homography([[0, 0], [1, 1], [2, 2], [5, 0]], [[0, 0], [1, 0], [2, 0], [0, 1]])).toBeNull();
  });

  it('Mittelpunkt eines perspektivischen Vierecks = Bild des Quadratmittelpunkts', () => {
    const sq: Point[] = [[10, 10], [24, 10], [24, 24], [10, 24]];
    close(quadCenter(sq.map((p) => apply(H0, p))), apply(H0, [17, 17]), 1e-9);
  });
});
