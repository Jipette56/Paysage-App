// Exemples chiffrés de référence pour les calculateurs.
import { describe, expect, it } from 'vitest';
import { DEFAUTS_PLANTATION, calculerPlantation } from './Plantation';
import { DEFAUTS_PAILLAGE, calculerPaillage } from './Paillage';
import { DEFAUTS_DENSITE, calculerDensite } from './Densite';
import { DEFAUTS_TERRASSEMENT, calculerTerrassement } from './Terrassement';
import { DEFAUTS_GAZON, calculerGazon } from './Gazon';
import { DEFAUTS_BETON, calculerBeton } from './Beton';
import { calculerTva } from './Tva';
import { calculerTransport } from './Transport';
import { calculerEscalier } from './Escalier';

describe('calculateurs', () => {
  it('plantation : 20 m² à 40 cm en quinconce', () => {
    const s = calculerPlantation({ ...DEFAUTS_PLANTATION, surface: 20, mode: 'distance', distance: 40, disposition: 'quinconce', perte: 5, prixUnitaire: 3.2 });
    expect(s.densite).toBeCloseTo(7.2169, 3);
    expect(s.plantsNets).toBe(145);
    expect(s.plantsACommander).toBe(152);
    expect(s.budget).toBeCloseTo(486.4, 2);
  });

  it('plantation : la maille carrée demande moins de plants', () => {
    const s = calculerPlantation({ ...DEFAUTS_PLANTATION, surface: 20, mode: 'distance', distance: 40, disposition: 'carre', perte: 5 });
    expect(s.plantsNets).toBe(125);
    expect(s.plantsACommander).toBe(132);
  });

  it('paillage : 50 m² sur 7 cm', () => {
    const s = calculerPaillage({ ...DEFAUTS_PAILLAGE, surface: 50, epaisseur: 7, materiau: 'ecorce', densite: 0.25, prixM3: 65 });
    expect(s.volume).toBeCloseTo(3.5);
    expect(s.sacs50).toBe(70);
    expect(s.bigBags).toBe(4);
    expect(s.prix).toBeCloseTo(227.5);
  });

  it('densité : 10 t de grave', () => {
    const s = calculerDensite({ ...DEFAUTS_DENSITE, materiau: 'grave', densite: 1.8, quantite: 10, unite: 't', prix: 25, basePrix: 'tonne' });
    expect(s.m3).toBeCloseTo(5.5556, 3);
    expect(s.prixM3).toBeCloseTo(45);
    expect(s.cout).toBeCloseTo(250);
  });

  it('terrassement : 10 × 4 m sur 30 cm', () => {
    const s = calculerTerrassement({ ...DEFAUTS_TERRASSEMENT, longueur: 10, largeur: 4, profondeur: 30, foisonnement: 1.25, capaciteCamion: 8 });
    expect(s.volumeEnPlace).toBeCloseTo(12);
    expect(s.volumeFoisonne).toBeCloseTo(15);
    expect(s.rotations).toBe(2);
  });

  it('gazon : 200 m² en semis à 35 g/m²', () => {
    const s = calculerGazon({ ...DEFAUTS_GAZON, surface: 200, mode: 'semis', dose: 35, sacKg: 10 });
    expect(s.semencesKg).toBeCloseTo(7);
    expect(s.sacsSemence).toBe(1);
  });

  it('gazon : 200 m² en rouleaux avec 5 % de chutes', () => {
    const s = calculerGazon({ ...DEFAUTS_GAZON, surface: 200, mode: 'rouleaux', perte: 5 });
    expect(s.rouleaux).toBe(210);
    expect(s.palettes).toBe(5);
  });

  it('béton : dalle de 4 × 3 m en 12 cm', () => {
    const s = calculerBeton({ ...DEFAUTS_BETON, mode: 'dalle', longueur: 4, largeur: 3, epaisseur: 12, marge: 5, rendement25: 12 });
    expect(s.volumeNet).toBeCloseTo(1.44);
    expect(s.volume).toBeCloseTo(1.512);
    expect(s.sacs25).toBe(126);
    expect(s.sacs35).toBe(90);
  });

  it('TVA : de TTC vers HT à 10 %', () => {
    const s = calculerTva({ sens: 'ttc', montant: 1200, taux: '10', deuxParties: 'non', montant2: 0, taux2: '20' });
    expect(s.ht).toBeCloseTo(1090.91, 2);
    expect(s.tva).toBeCloseTo(109.09, 2);
    expect(s.ttc).toBeCloseTo(1200, 2);
  });

  it('transport : 10 t à 25 km en fourgon benne', () => {
    const s = calculerTransport({ distance: 25, mode: 'tonnes', quantite: 10, densite: 1.5, vehicule: 'fourgon', chargeUtile: 1, volumeUtile: 2, conso: 11, vitesse: 50, manutention: 30, journee: 7, prixCarburant: 1.45, tauxHoraire: 40 });
    expect(s.voyages).toBe(10);
    expect(s.km).toBe(500);
    expect(s.heures).toBeCloseTo(15);
    expect(s.coutTotal).toBeCloseTo(679.75, 2);
  });

  it('escalier : 90 cm à monter', () => {
    const s = calculerEscalier({ hauteur: 90, reculement: 0, marchesForcees: 0, largeur: 120, materiau: 'beton' });
    expect(s.marches).toBe(6);
    expect(s.hauteurMarche).toBeCloseTo(15);
    expect(s.giron).toBeCloseTo(34);
    expect(s.verdict).toBe('confortable');
  });
});
