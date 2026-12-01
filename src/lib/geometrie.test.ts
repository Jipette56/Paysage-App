import { describe, expect, it } from 'vitest';
import { aire, aleatoire, boite, dansPolygone, distanceAuBord, ellipse, haricot, perimetre, rectangle } from './geometrie';

describe('géométrie', () => {
  it('mesure un rectangle', () => {
    const r = rectangle(6, 3);
    expect(aire(r)).toBeCloseTo(18);
    expect(perimetre(r)).toBeCloseTo(18);
  });

  it("approche l'aire d'une ellipse", () => {
    expect(aire(ellipse(4, 2, 72))).toBeCloseTo(Math.PI * 2 * 1, 1);
  });

  it('dessine un haricot aux dimensions demandées', () => {
    const h = haricot(6, 3);
    const b = boite(h);
    expect(b.largeur).toBeCloseTo(6, 2);
    expect(b.hauteur).toBeCloseTo(3, 2);
    expect(aire(h)).toBeGreaterThan(6);
    expect(aire(h)).toBeLessThan(18);
  });

  it('sait si un point est dans le polygone', () => {
    const l = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 4 },
      { x: 0, y: 4 },
    ];
    expect(dansPolygone({ x: 0.5, y: 3 }, l)).toBe(true);
    expect(dansPolygone({ x: 3, y: 3 }, l)).toBe(false);
    expect(distanceAuBord({ x: 0.5, y: 3 }, l)).toBeCloseTo(0.5);
  });

  it('donne la même suite pour la même graine', () => {
    const a = aleatoire(42);
    const b = aleatoire(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
