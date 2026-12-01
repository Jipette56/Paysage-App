// Géométrie plane en mètres : polygones, distances, générateur pseudo-aléatoire.
import type { Point } from './types';

export function aire(poly: Point[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

export function perimetre(poly: Point[]): number {
  let p = 0;
  for (let i = 0; i < poly.length; i++) {
    p += distance(poly[i], poly[(i + 1) % poly.length]);
  }
  return p;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export interface Boite {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  largeur: number;
  hauteur: number;
}

export function boite(points: Point[]): Boite {
  if (points.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, largeur: 0, hauteur: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, largeur: maxX - minX, hauteur: maxY - minY };
}

export function centre(poly: Point[]): Point {
  const b = boite(poly);
  return { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 };
}

/** Le point est-il à l'intérieur du polygone ? (lancer de rayon) */
export function dansPolygone(p: Point, poly: Point[]): boolean {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      dedans = !dedans;
    }
  }
  return dedans;
}

function distanceSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return distance(p, a);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Point du contour le plus proche de p. */
export function plusProcheDuBord(p: Point, poly: Point[]): Point {
  let meilleur = poly[0] ?? p;
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l2 = dx * dx + dy * dy;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    const q = { x: a.x + t * dx, y: a.y + t * dy };
    const v = Math.hypot(p.x - q.x, p.y - q.y);
    if (v < d) {
      d = v;
      meilleur = q;
    }
  }
  return meilleur;
}

/** Distance du point au bord le plus proche du polygone. */
export function distanceAuBord(p: Point, poly: Point[]): number {
  let d = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const v = distanceSegment(p, poly[i], poly[(i + 1) % poly.length]);
    if (v < d) d = v;
  }
  return d;
}

export function rectangle(longueur: number, largeur: number): Point[] {
  return [
    { x: 0, y: 0 },
    { x: longueur, y: 0 },
    { x: longueur, y: largeur },
    { x: 0, y: largeur },
  ];
}

export function ellipse(longueur: number, largeur: number, n = 36): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push({
      x: arrondi(longueur / 2 + (Math.cos(a) * longueur) / 2, 3),
      y: arrondi(largeur / 2 + (Math.sin(a) * largeur) / 2, 3),
    });
  }
  return pts;
}

/** Forme « haricot », fréquente pour un massif en îlot. */
export function haricot(longueur: number, largeur: number, n = 40): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    // Sur la moitié haute, le bord rentre au milieu : c'est le creux du haricot.
    const creux = Math.sin(a) > 0 ? 1 - 0.6 * Math.sin(a) * Math.sin(a) : 1;
    pts.push({
      x: longueur / 2 + (Math.cos(a) * longueur) / 2,
      y: -(Math.sin(a) * creux) / 2,
    });
  }
  // Le creux réduit la hauteur : on remet la forme à la largeur demandée.
  const b = boite(pts);
  const k = b.hauteur > 0 ? largeur / b.hauteur : 1;
  return pts.map((p) => ({ x: arrondi(p.x, 3), y: arrondi((p.y - b.minY) * k, 3) }));
}

export function arrondi(n: number, decimales = 2): number {
  const f = Math.pow(10, decimales);
  return Math.round(n * f) / f;
}

/** Générateur pseudo-aléatoire déterministe (mulberry32) : même graine, même plan. */
export function aleatoire(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function identifiant(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
