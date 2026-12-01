import { describe, expect, it } from 'vitest';
import type { ModeRepartition, Plante } from './types';
import { effectifs, espacement, genererPlan } from './placement';
import { dansPolygone, rectangle } from './geometrie';

const fiche = (id: string, largeur: number, hauteur: number, role: Plante['role']): Plante => ({
  id,
  nomLatin: id,
  nomCommun: id,
  type: role === 'structure' ? 'arbuste' : 'vivace',
  hauteur,
  largeur,
  rusticite: -15,
  expositions: ['soleil'],
  sols: ['frais'],
  persistance: 'caduc',
  floraison: [6],
  couleurFleur: '#aa66cc',
  couleurFeuillage: '#557755',
  styles: ['naturaliste'],
  haie: role === 'structure',
  contenance: 2,
  prixAchat: 5,
  role,
  entretien: '',
});

const arbuste = fiche('arbuste', 120, 150, 'structure');
const vivace = fiche('vivace', 50, 60, 'masse');
const tapis = fiche('tapis', 40, 15, 'couvre-sol');
const especes = [
  { plante: arbuste, part: 25 },
  { plante: vivace, part: 50 },
  { plante: tapis, part: 25 },
];

describe('effectifs', () => {
  it("déduit le nombre de plants de la surface et de l'encombrement", () => {
    // Vivace de 50 cm : un plant tous les 40 cm, soit 6,25 au m².
    expect(espacement(vivace)).toBeCloseTo(0.4);
    expect(effectifs([{ plante: vivace, part: 1 }], 16, 1)).toEqual([100]);
  });

  it('plante plus serré quand la densité monte', () => {
    const [normal] = effectifs([{ plante: vivace, part: 1 }], 16, 1);
    const [serre] = effectifs([{ plante: vivace, part: 1 }], 16, 1.5);
    expect(serre).toBe(Math.round(normal * 1.5));
  });
});

describe('plan de massif', () => {
  const forme = rectangle(8, 4);
  const modes: ModeRepartition[] = ['groupes', 'aleatoire', 'etage', 'ilot', 'rubans'];

  it.each(modes)('place toutes les plantes dans le massif en mode %s', (mode) => {
    const plan = genererPlan({ forme, especes, mode, densite: 1, orientation: 0, graine: 3 });
    const attendu = effectifs(especes, 32, 1).reduce((s, n) => s + n, 0);
    expect(plan).toHaveLength(attendu);
    for (const p of plan) {
      expect(dansPolygone({ x: p.x, y: p.y }, forme)).toBe(true);
    }
  });

  it('est reproductible pour une même graine', () => {
    const d = { forme, especes, mode: 'groupes' as const, densite: 1, orientation: 0 };
    expect(genererPlan({ ...d, graine: 5 })).toEqual(genererPlan({ ...d, graine: 5 }));
    expect(genererPlan({ ...d, graine: 5 })).not.toEqual(genererPlan({ ...d, graine: 6 }));
  });

  it('écarte les plantes : peu de sujets se chevauchent fortement', () => {
    const plan = genererPlan({ forme, especes, mode: 'aleatoire', densite: 1, orientation: 0, graine: 1 });
    const rayon = new Map(especes.map((e) => [e.plante.id, espacement(e.plante) / 2]));
    let serres = 0;
    for (let i = 0; i < plan.length; i++) {
      for (let j = i + 1; j < plan.length; j++) {
        const mini = (rayon.get(plan[i].planteId)! + rayon.get(plan[j].planteId)!) * 0.6;
        if (Math.hypot(plan[i].x - plan[j].x, plan[i].y - plan[j].y) < mini) serres++;
      }
    }
    expect(serres / plan.length).toBeLessThan(0.1);
  });

  it('met les plantes hautes au fond en mode étagé', () => {
    const plan = genererPlan({ forme, especes, mode: 'etage', densite: 1, orientation: 0, graine: 2 });
    const moyenneY = (id: string) => {
      const ys = plan.filter((p) => p.planteId === id).map((p) => p.y);
      return ys.reduce((s, y) => s + y, 0) / ys.length;
    };
    // Le fond est en haut du plan : y plus petit pour l'arbuste que pour le tapis.
    expect(moyenneY('arbuste')).toBeLessThan(moyenneY('vivace'));
    expect(moyenneY('vivace')).toBeLessThan(moyenneY('tapis'));
  });
});

describe('plan de haie', () => {
  const haie = { type: 'champetre' as const, longueur: 20, largeurBande: 1, rangs: 1 as const, espacement: 0.8 };
  const demande = {
    forme: rectangle(20, 1),
    especes: [
      { plante: arbuste, part: 2 },
      { plante: vivace, part: 1 },
    ],
    mode: 'lineaire' as const,
    densite: 1,
    orientation: 0,
    graine: 1,
  };

  it('pose un plant à chaque pas, centré sur la longueur', () => {
    const plan = genererPlan({ ...demande, haie });
    expect(plan).toHaveLength(25);
    expect(plan[0].x).toBeCloseTo(0.4);
    expect(plan[24].x).toBeCloseTo(19.6);
    expect(plan.every((p) => p.y === 0.5)).toBe(true);
  });

  it('respecte les proportions du motif', () => {
    const plan = genererPlan({ ...demande, haie: { ...haie, longueur: 24 } });
    const arbustes = plan.filter((p) => p.planteId === 'arbuste').length;
    expect(plan).toHaveLength(30);
    expect(arbustes).toBe(20);
  });

  it('décale le second rang en quinconce', () => {
    const plan = genererPlan({ ...demande, haie: { ...haie, rangs: 2 } });
    expect(plan).toHaveLength(50);
    expect(plan[1].x - plan[0].x).toBeCloseTo(0.4);
    expect(plan[1].y).toBeGreaterThan(plan[0].y);
  });
});
